# Stack e toolchain: cosa è stato provato, non ragionato

Asset di [Quale stack e quali librerie](https://github.com/matteobadini/autostrade/issues/12). Ogni numero
qui viene da un comando eseguito il **2026-07-28**, non da documentazione letta.
Il banco di prova è [`prova-stack/`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prova-stack/): un Worker minimo che espone un
tool MCP, una resource `ui://`, una `core/` pura e la suite di verifica.

## 1. Il fatto che ha collassato metà del ticket

L'SDK MCP TypeScript **1.30.0** contiene `WebStandardStreamableHTTPServerTransport`.
Il commento in testa a `dist/esm/server/streamableHttp.js` dice:

> This is a thin wrapper around `WebStandardStreamableHTTPServerTransport` that provides
> compatibility with Node.js HTTP server (IncomingMessage/ServerResponse).
> For web-standard environments (Cloudflare Workers, Deno, Bun), use
> `WebStandardStreamableHTTPServerTransport` directly.

e il d.ts del transport porta un esempio intitolato **`Cloudflare Workers usage`**.
Grep sul percorso web-standard (`webStandardStreamableHttp.js`, `mcp.js`, `shared/*`):
**zero import `node:`**, sole dipendenze esterne `content-type` e `zod`, entrambe JS puro.
`@modelcontextprotocol/ext-apps/server`: zero `node:`, React è peer **opzionale**.

Conseguenza: il candidato «handler Streamable HTTP scritto a mano» non compra nulla, e
`McpAgent` dell'Agents SDK è escluso dai fatti — porterebbe Durable Objects per gestire
sessioni che il [ticket 10](https://github.com/matteobadini/autostrade/issues/10) ha dimostrato non esistere.
Lo stateless è nativo: `sessionIdGenerator: undefined` ⇒ *"session management is disabled
(stateless mode)"*.

## 2. Girato su `workerd`, senza `nodejs_compat`

`wrangler dev` 4.114.0, `workerd` 1.20260722.1, `compatibility_date: 2026-07-01`,
**nessun flag di compatibilità**, nessun binding. Tutte le risposte sono arrivate:

| Chiamata | Esito osservato |
|---|---|
| `initialize` | `capabilities: { resources: {listChanged}, tools: {listChanged} }` |
| `tools/list` | `_meta.ui.resourceUri` **in entrambe le forme**, annidata e piatta deprecata |
| `tools/call` | payload prodotto passando per `core/` (filtro su segmento) |
| `resources/read` | mime **`text/html;profile=mcp-app`**, HTML inline completo |
| `GET /.well-known/oauth-authorization-server` | **404** pulito, come richiede il [10](https://github.com/matteobadini/autostrade/issues/10) |

Le risposte escono come **SSE** (`event: message\ndata: …`) perché `enableJsonResponse`
è a default `false`; il [06](https://github.com/matteobadini/autostrade/issues/6) ha già verificato che
non c'è limite di wall clock finché il client resta connesso, quindi non è un problema —
ma chi scrive i test deve spogliare il prefisso SSE, non fare `JSON.parse` sul corpo nudo.

## 3. Peso e CPU

- **Bundle**: `wrangler deploy --dry-run` ⇒ `Total Upload: 1263.24 KiB / gzip: 209.24 KiB`.
  Il tetto Free è 3 MiB compressi: siamo al **~7%**. `zod` non è un problema di spazio.
- **CPU del guscio**, misurata con `performance.now()` *dentro* l'isolate su 12
  `tools/call` consecutivi: **prima richiesta 5 ms, tutte le successive ≤ 1 ms**
  (creazione server + `connect` + `handleRequest`).

  ⚠️ Due cautele. `workerd` **arrotonda `performance.now()` a 1 ms** (mitigazione Spectre),
  quindi «≤ 1 ms» è il fondo scala, non una misura fine. E soprattutto: sommando i
  **1,2 ms** di parse+filtro misurati dal [06](https://github.com/matteobadini/autostrade/issues/6), la
  prima invocazione in un isolate nuovo sta intorno a **6-7 ms sui 10 disponibili** —
  margine **~1,5×**, non l'8× che il 06 aveva calcolato sul solo lavoro dei dati. In
  regime, invece, il margine dell'8× regge. Chi implementa non deve aggiungere lavoro
  O(payload) nel guscio.

## 4. Le trappole di pnpm 11 (tre, tutte fatali in one-shot)

1. **I postinstall sono bloccati**: `ERR_PNPM_IGNORED_BUILDS` su `esbuild` e `workerd`.
   Senza approvazione il binario di workerd non viene installato e `wrangler dev` non parte.
2. L'approvazione **non** si scrive con `onlyBuiltDependencies` in `package.json` (ignorato),
   ma come mappa **`allowBuilds:`** in `pnpm-workspace.yaml` — che pnpm genera da sé con
   placeholder `set this to true or false`.
3. **`minimumReleaseAge`**: pnpm 11 mette in quarantena le versioni troppo fresche e
   aggiunge da sé un `minimumReleaseAgeExclude` (osservato su `@modelcontextprotocol/sdk@1.30.0`).
   Un lockfile che «rifiuta» la versione appena pubblicata dell'SDK ha questa causa.

`pnpm-workspace.yaml` esiste quindi **anche senza workspace**: è il file di configurazione
di pnpm, non la dichiarazione di un monorepo.

## 5. Due `tsconfig`, non uno

Scoperto compilando: `src/ui/` è codice **browser** (`document` ⇒ `lib: ["dom"]`) e
`src/index.ts` è codice **workerd** (`worker-configuration.d.ts` generato da
`pnpm wrangler types`). Un solo `tsconfig` non tipa entrambi: `tsc` fallisce con
`TS2584: Cannot find name 'document'`. Quindi `tsconfig.json` (worker, `exclude: ["src/ui"]`)
più `tsconfig.ui.json` (`lib: es2022+dom`, `types: []`), e `typecheck` ne esegue **due**.

I tipi del runtime **non** si installano come pacchetto: si generano con `pnpm wrangler types`
in `worker-configuration.d.ts` (gitignored).

## 6. Il confine di `core/` è verificato da Biome, e la verifica è stata provata

`noRestrictedImports` è stabile dalla **v1.6**; l'opzione `patterns` con glob in stile
gitignore c'è dalla **v2.2** (qui Biome 2.5.5). Con un `overrides` limitato a `src/core/**`:

```json
{ "group": ["@modelcontextprotocol/**", "**/mcp/**", "**/ui/**", "cloudflare:*"],
  "message": "core/ resta puro: …" }
```

**Provata con tre violazioni deliberate**, tutte intercettate sulla riga esatta e col
messaggio custom: pacchetto nudo (`@modelcontextprotocol/sdk/server/mcp.js`), risalita
verso la UI (`../ui/card.generated.js`), risalita verso il guscio (`../mcp/errori.js`).
E **nessun falso positivo**: `src/index.ts` importa lo stesso SDK e non viene segnalato,
perché l'override è per cartella.

Due inciampi di configurazione da recepire:

- **Biome non legge `.gitignore` di default** e lintava i bundle temporanei di wrangler in
  `.wrangler/tmp/`. Serve `vcs: { enabled: true, clientKind: "git", useIgnoreFile: true }`
  più esclusioni esplicite per `**/*.generated.ts`, `worker-configuration.d.ts`, `dist/**`.
- **`linter.rules.recommended` è deprecato**: si scrive `"rules": { "preset": "recommended" }`.

## 7. Test: Vitest, e il numero che chiude la questione della velocità

- `@cloudflare/vitest-pool-workers` richiede **Vitest ≥ 4.1** e fa girare i test *dentro* workerd.
- **`createTestHarness()` di wrangler** (che ha **deprecato** `unstable_dev` e
  `unstable_startWorker`) è *runner-agnostic* ma **richiede Node.js**: *"starts one or more
  Workers for integration tests from any Node.js test runner"*. Bun test non è documentato
  da nessuna parte di Cloudflare.
- Firma reale, verificata perché la prima ipotesi era sbagliata: **non** `{ configPath }` al
  primo livello ma `createTestHarness({ workers: [{ configPath: "./wrangler.jsonc" }] })`.
- **Misura**: 5 test — 2 unità su `core/` fuori da workerd + 3 di integrazione su Miniflare
  (`initialize`, `tools/call` end-to-end, 404 su `/.well-known`) — in **601 ms** totali,
  di cui 174 ms di test. `pnpm check` intero (build UI + 2 typecheck + Biome + test) in
  **1,73 s** wall.

Il guadagno teorico di bun su una suite da 0,6 s è rumore; il costo sarebbe
un'assunzione di piattaforma non verificata (node-compat di bun sotto `createTestHarness`)
proprio nel punto dove il servizio incontra il runtime — che le Notes della mappa vietano.

## 8. Quello che resta non verificato

Una sola cosa, e va detta: **non c'è stato un deploy reale**. Non è verificato il
**limite di CPU allo startup** (il tempo di valutazione dei moduli top-level, che con
SDK + zod non è banale) né che `preview_urls: false` e `workers_dev: true` si comportino
in produzione come dichiarato — `wrangler` ha accettato le chiavi, ma accettare non è
applicare. È il ticket [Deploy di prova e misura dello startup](https://github.com/matteobadini/autostrade/issues/18).
