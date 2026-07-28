# Quale stack e quali librerie

Type: grilling
Status: resolved
Blocked by: 07, 08

## Question

Graduato dalla fog **Stack e framework di implementazione** dopo [06 — Dove gira il servizio](06-hosting-a-costo-zero.md), che ha rimosso l'ultimo vincolo mancante e insieme metà della domanda: **il linguaggio non è più una scelta.** Runtime `workerd` su Cloudflare Workers ⇒ TypeScript/JavaScript.

Resta da decidere *come* ci si scrive dentro, cioè le ultime cose che un agente AFK non deve poter scegliere da sé.

Da chiudere:

- **Quale libreria per il guscio MCP.** Tre candidati con conseguenze diverse: la classe `McpAgent` dell'Agents SDK di Cloudflare (sessioni stateful, si appoggia ai Durable Objects), l'SDK MCP TypeScript ufficiale, o un handler Streamable HTTP minimale. La scelta è legata alla successiva.
- **Stateful o stateless.** Un server MCP stateless non ha bisogno di Durable Objects affatto — meno superficie, meno binding, meno da capire. Va verificato se qualcosa in [08 — Che forma ha la risposta](08-forma-della-risposta.md) *richiede* sessione (in particolare le MCP Apps UI, se scelte).
- **La toolchain se serve una UI.** Se 08 sceglie MCP Apps, il progetto deve produrre e servire un bundle HTML come resource: è un secondo artefatto di build accanto al Worker, e va deciso con cosa si costruisce.
- **Layout del progetto**, che rende meccanicamente verificabile la regola già fissata in [03 — Quale canale primario](03-canale-primario.md): `core/` non importa mai l'SDK MCP e non produce mai testo da chat. Un solo deployable, niente monorepo. Da fissare: struttura delle cartelle e come si verifica la regola (lint rule? test? convenzione?).
- **`wrangler.jsonc`**: compatibility date, `nodejs_compat` sì/no, e quali binding servono davvero — dipende da cosa [07 — Quando leggiamo la fonte](07-freschezza-dei-dati.md) decide su KV e Cron Triggers.
- **Come si testa**, dato che i campioni grezzi in `assets/campioni/` sono già in repo e possono fare da fixture.

I vincoli di piattaforma da rispettare (10 ms di CPU, 128 MB, 50 subrequest, hostname immutabile, filtro per accesso ai campi e non per `JSON.stringify`) sono già tabellati in [`assets/hosting-costo-zero.md`](../assets/hosting-costo-zero.md) §5: non vanno ri-decisi, vanno recepiti.

## Answer

**Il ticket si è quasi tutto risolto in fatti, non in preferenze** — e il fatto che l'ha
collassato è che **l'SDK MCP ufficiale ha già un transport per `workerd`**:
`WebStandardStreamableHTTPServerTransport`, di cui la versione Node è un wrapper sottile
su `@hono/node-server`. Il suo d.ts porta un esempio intitolato *Cloudflare Workers usage*
e il percorso web-standard **non importa un solo `node:`** (sole dipendenze `content-type`
e `zod`, JS puro). Da qui la decisione, che non è più fra tre candidati ma fra uno e due
scarti motivati: **SDK ufficiale + transport web-standard, stateless**, `nodejs_compat`
**non serve**, `McpAgent` è escluso *dai fatti* — porterebbe Durable Objects per gestire
sessioni che il [10](10-verifica-ui-su-telefono.md) ha dimostrato non esistere — e
l'handler scritto a mano rimetterebbe in dubbio ciò che il 10 ha appena verificato
(`registerAppTool`, `_meta.ui.resourceUri`, mime `text/html;profile=mcp-app` vengono
dall'SDK).

**Non è un'asserzione: è girato.** Banco in [`assets/prova-stack/`](../assets/prova-stack/),
misure in [`assets/stack-e-toolchain.md`](../assets/stack-e-toolchain.md). Su `wrangler dev`
con `workerd` 1.20260722.1 e **zero flag**: `initialize` dichiara tools+resources,
`tools/list` emette `_meta.ui.resourceUri` in entrambe le forme, `tools/call` attraversa
una `core/` pura, `resources/read` restituisce il mime esatto, e `/.well-known/...`
risponde **404 pulito** come il 10 esige.

### Le decisioni

1. **Guscio**: `@modelcontextprotocol/sdk` (≥1.30) + `@modelcontextprotocol/ext-apps`,
   `WebStandardStreamableHTTPServerTransport` con `sessionIdGenerator: undefined`.
   **Un server e un transport per richiesta**, nessuna sessione, nessun binding, nessun
   Durable Object, un solo deployable.
2. **HTML della card**: `esbuild` genera `src/ui/card.generated.ts` che **esporta la
   stringa HTML** (opzione B). Scartata l'opzione «modulo Text di wrangler con `rules`»
   perché sarebbe un'altra assunzione di piattaforma da verificare senza comprare nulla;
   scartata la card scritta a mano senza SDK client perché il 10 ha misurato che
   `downloadFile` e `sandbox` **mancano su iOS** ⇒ la UI *deve* fare feature-detect, ed è
   la variante **con** l'SDK quella provata su iPhone.
3. **Niente monorepo.** Questione sollevata in sede (spazio per un'app Expo futura), e
   risposta *no, per ora*: l'app nativa è **fuori scope** e quella riga della mappa esclude
   già *«il monorepo multi-deployable»*. Ciò che rende `core/` riutilizzabile non è stare in
   `packages/core` ma **non importare l'SDK e non produrre prosa**; se la regola tiene, la
   migrazione è un `git mv`, e se non tiene il monorepo non salva nulla. Le Notes hanno il
   metro: *genericità solo se gratuita* — e il workspace costa decisioni che un agente AFK
   sbaglia.
4. **Toolchain**: **pnpm** (`packageManager` fissato), **Biome** per lint+format,
   **Vitest** per tutto, `pnpm check` = `build:ui && typecheck && lint && test` come
   comando unico. Tipi del runtime **generati** con `pnpm wrangler types`, non installati.
5. **Purezza di `core/` verificata da Biome, non da un test.** Qui ho **rivisto** la
   raccomandazione fatta durante il grilling: avevo proposto un test che cammina gli import
   perché «ESLint è un secondo toolchain», ma con Biome già in casa quell'argomento cade, e
   `noRestrictedImports` (stabile da 1.6, `patterns` da 2.2) esprime il confine in modo
   **dichiarativo**, indicando la riga colpevole. **L'enforcement è stato provato con tre
   violazioni deliberate** — pacchetto nudo, `../ui/`, `../mcp/` — tutte intercettate, e
   **zero falsi positivi** su `src/index.ts` che importa lo stesso SDK legittimamente.
6. **Due `tsconfig`**, scoperto compilando: `src/ui/` è browser (`lib: dom`), il Worker è
   workerd; uno solo fallisce con `TS2584: Cannot find name 'document'`.

### Layout fissato

```
wrangler.jsonc  biome.json  pnpm-workspace.yaml  tsconfig.json  tsconfig.ui.json
src/index.ts            guscio: fetch, 404 fuori da /mcp, transport, registrazione tool
src/mcp/                schema zod, descrizione del tool (→ 17), errori MCP (→ 11)
src/ui/card.ts          sorgente card + card.generated.ts (generato, gitignored)
src/core/               puro: feed, tratta, rilevanza, sentinelle + dati/
test/                   unità su core (fuori da workerd) + integrazione (createTestHarness)
scripts/build-ui.mjs
```

### `wrangler.jsonc`

`main: src/index.ts`, `compatibility_date` datata al deploy, **nessun flag di
compatibilità**, **nessun binding** (il [07](07-freschezza-dei-dati.md) ha escluso storage e
cron), `workers_dev: true`, **`preview_urls: false`** (vincolo del
[09](09-superficie-pubblica-e-auth.md)), `observability.enabled: true`.

### Numeri che entrano nella spec

- **Bundle 1263 KiB / gzip 209 KiB**, ~7% del tetto Free da 3 MiB: `zod` non è un problema.
- **CPU del guscio: 5 ms la prima richiesta, ≤ 1 ms le successive** (`performance.now()`
  dentro l'isolate, che `workerd` arrotonda a 1 ms). Sommato agli **1,2 ms** del
  [06](06-hosting-a-costo-zero.md), la prima invocazione in un isolate nuovo sta a
  **~6-7 ms sui 10**: margine **~1,5×**, non l'8× che il 06 attribuiva al solo lavoro sui
  dati. Correzione utile, non un blocco — ma vieta di aggiungere lavoro O(payload) nel guscio.
- **`pnpm check` intero in 1,73 s**; suite 5 test in **601 ms**, integrazione su Miniflare
  inclusa. È questo numero che chiude la domanda bun-vs-vitest: su 0,6 s il guadagno di bun
  è rumore, mentre il costo sarebbe un'assunzione non verificata (`createTestHarness`
  **richiede Node.js** e ha deprecato `unstable_dev`/`unstable_startWorker`; bun test non è
  documentato da Cloudflare).

### Trappole che un agente AFK sbaglierebbe in silenzio

- **pnpm 11 blocca i postinstall**: senza `allowBuilds: { esbuild: true, workerd: true }` in
  `pnpm-workspace.yaml` il binario di workerd non si installa e `wrangler dev` non parte.
  `onlyBuiltDependencies` in `package.json` è **ignorato**. E `minimumReleaseAge` mette in
  quarantena le versioni appena pubblicate. Nota: **`pnpm-workspace.yaml` esiste anche senza
  workspace** — è il config di pnpm, non la dichiarazione di un monorepo.
- **Biome non legge `.gitignore` di default** (serve `vcs.useIgnoreFile`) e
  `linter.rules.recommended` è **deprecato** in favore di `preset`.
- **Le risposte del transport escono in SSE** (`event: message\ndata: …`) perché
  `enableJsonResponse` è a default `false`: un test che fa `JSON.parse` sul corpo nudo fallisce.
- **`createTestHarness`** vuole `{ workers: [{ configPath }] }`, non `{ configPath }`.

### Residuo dichiarato

**Non c'è stato un deploy reale**, quindi restano non verificati il **limite di CPU allo
startup** (valutazione dei moduli top-level con SDK + zod) e il comportamento effettivo di
`preview_urls: false` — wrangler ha *accettato* le chiavi, ma accettare non è applicare.
Ticket nuovo: [Deploy di prova e misura dello startup](18-deploy-di-prova.md).
