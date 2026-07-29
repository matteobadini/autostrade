# SDK v1 contro v2: cosa è stato guardato, non riferito

Asset di [Restare su SDK v1 o migrare a v2](https://github.com/matteobadini/autostrade/issues/22). Ogni riga qui viene da un
comando eseguito il **2026-07-28**, contro il registry npm e contro i pacchetti installati.
Script in [`prova-sdk-v2/`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prova-sdk-v2/).

## 1. Che cos'è la v2: un cambio di pacchetto, non di versione

La v2 **non è** una nuova versione di `@modelcontextprotocol/sdk`. Sono **pacchetti nuovi**,
e il ticket ne conosceva solo metà — `@modelcontextprotocol/server` non era nella sua tabella:

| pacchetto | `latest` | pubblicato |
|---|---|---|
| `@modelcontextprotocol/sdk` (v1, monolite) | **1.30.0** | 2026-07-27 **17:56** |
| `@modelcontextprotocol/server` (v2) | **2.0.0** | 2026-07-27 **23:55** |
| `@modelcontextprotocol/client` (v2) | **2.0.0** | 2026-07-27 23:55 |
| `@modelcontextprotocol/core` (v2, schemi zod) | **2.0.0** | 2026-07-27 23:55 |
| `@modelcontextprotocol/ext-apps` | 1.7.5 | 2026-07-23 |

Due date che decidono da sole metà del ticket:

- **v1 1.30.0 è uscita sei ore prima di v2.0.0**, lo stesso giorno. Non è un pacchetto abbandonato.
- **v2.0.0 stabile ha ~32 ore** al momento di questa decisione. Zero storia di campo.

Stato dichiarato della v1, dal README del repo `modelcontextprotocol/typescript-sdk`, verbatim e
verificato sul raw (non riassunto):

> **v2 is the stable release line**, released alongside the 2026-07-28 spec. v1.x continues to
> receive bug fixes and security updates for at least 6 months after v2's release.

Va letta per intero, perché dice **due** cose e la prima è meno comoda della seconda: la v2 **è la
linea stabile**, non un ramo parallelo. La v1 è quindi in **manutenzione**, con un pavimento a
**≥ 2027-01-27** — ma manutenzione non è parità. Nessun campo `deprecated` su npm per `sdk@1.30.0`,
nessun avviso di supersessione nel pacchetto, e **nessuna guida di migrazione** dedicata: la
documentazione v2 vive sotto `/v2/` e parte da un tutorial, non da un percorso di porting.

## 1-bis. Il costo che cresce in silenzio, reso concreto: le due ere del protocollo

Il ticket sospettava che restare avesse «un costo che cresce in silenzio». Misurato, quel costo ha
un nome: **la revisione di protocollo**.

| pacchetto | `LATEST_PROTOCOL_VERSION` | `DEFAULT_NEGOTIATED` |
|---|---|---|
| `sdk@1.30.0` (v1) | **2025-11-25** (più un `DRAFT-2026-v1`) | 2025-03-26 |
| `server@2.0.0` (v2) | **2025-11-25** | — |

La costante coincide, ma la v2 **conosce una revisione che la v1 non implementa**: nei suoi `.d.mts`
la `2026-07-28` compare come *«protocol revision»* che porta `requestState` (con codec HMAC opt-in),
il discriminatore `resultType` con `input_required`, `tasks/get` e `server/discover`. La v2 modella
esplicitamente **due ere di wire** — esporta un tipo `ProtocolEra`, un `classifyInboundRequest`, un
`legacyStatelessFallback`, e distingue *«a 2026-07-28 peer»* da *«a 2025-era peer»*.

⇒ **La v1 è ferma all'era 2025 e non guadagnerà le feature della 2026-07-28.** È un tetto reale, e
va scritto invece di essere addolcito. Due ragioni per cui **non morde questo servizio**, entrambe
verificabili e non congetturali:

1. **Tutto ciò che sta oltre quel tetto è già fuori scope in questa mappa.** Task, discovery,
   elicitation, `input_required`, sampling, `requestState`: il servizio è **un solo tool stateless**
   con un payload sincrono. Il [10](https://github.com/matteobadini/autostrade/issues/10) ha misurato che le
   sessioni **non esistono** e il [12](https://github.com/matteobadini/autostrade/issues/12) che lo stateless è nativo.
2. **La negoziazione è retrocompatibile per disegno** e i client scelgono una versione comune: nelle
   osservazioni del 10 e del [19](https://github.com/matteobadini/autostrade/issues/19) Claude ha negoziato l'era
   **2025**, non la 2026-07-28.

Questo **affila il trigger 2** del ticket invece di ribaltare la decisione: il momento in cui il
tetto conterà è quello in cui un client di Claude pretenderà la 2026-07-28 — che sarebbe un
fallimento **rumoroso** (`UnsupportedProtocolVersionError`, non un silenzio), coerente con il
criterio del §4 del ticket.

## 2. `createMcpHandler` esiste — e il transport della v1 **non** è stato rimosso

Verificato importandolo, non leggendolo:

```
createMcpHandler: function | preloadSchemas: function
WebStandardStreamableHTTPServerTransport: function | PerRequestHTTPServerTransport: function
```

**Correzione alla premessa del ticket.** Il 20 riferiva che in v2
`WebStandardStreamableHTTPServerTransport` «non è più nominato nella pagina dei runtime web-standard».
Vero come fatto **documentale**, falso come fatto **d'API**: la classe è ancora esportata dalla v2.
La v2 aggiunge `createMcpHandler` (che restituisce la forma `{ fetch }`) e
`PerRequestHTTPServerTransport`; non toglie ciò su cui il 12 ha deciso.

Workers è **di prima classe** in v2, dove in v1 era incidentale: la `exports` map di
`@modelcontextprotocol/server` porta una condizione **`workerd`** esplicita su `./_shims` e un
entry point **`./validators/cf-worker`**. In v1 l'equivalente era un peer opzionale
(`@cfworker/json-schema`) e un esempio nel d.ts.

## 3. `preloadSchemas()`: la v2 ha reso API la scoperta più costosa di questa mappa

È il ritrovamento che più conta, e nessuno lo aveva previsto. Dal doc comment di
`preloadSchemas` in `@modelcontextprotocol/server@2.0.0`, verbatim:

> module evaluation (isolate-based edge/serverless runtimes), where deferring construction would
> move it into the first request of every fresh isolate
>
> ```ts
> preloadSchemas(); // module scope — runs during isolate warm-up
> ```
>
> On Node CLIs and other process-per-invocation runtimes, prefer the lazy default — there,
> module-scope construction is pure added boot latency.

È **parola per parola** ciò che il [19](https://github.com/matteobadini/autostrade/issues/19) ha scoperto
*misurando* e contro la propria ipotesi di partenza: lo startup non è addebitato al budget per
richiesta, quindi la via è **ingrassare** il global scope, non dimagrirlo. Il 19 lo ha implementato
come **cinque righe che costruiscono un server e un transport e li buttano via**, e il
[20](https://github.com/matteobadini/autostrade/issues/20) ha dovuto difenderle con un **commento sul posto**, avendo
misurato che lo startup non sorveglia il riscaldamento (`base` 46-80 ms contro `eager` 51-58 ms,
sovrapposti) — cioè una riga che *nessun test protegge* e che «ciò che la cancella è chi la legge
come codice morto».

La v2 sostituisce quella riga fragile con **una chiamata di funzione che si autodocumenta**.
`preloadSchemas` **non esiste in v1** (verificato: assente da `dist/esm` di 1.30.0), e nemmeno
`createMcpHandler` né `PerRequestHTTPServerTransport`. È l'**unico costo reale del restare**.

## 4. Il vincolo che decide: la card è inchiodata alla v1

Tre fatti, in ordine di durezza.

**a) La v2 non ha nessuna superficie MCP Apps.** Contati gli hit nei `.d.mts` di
`@modelcontextprotocol/server@2.0.0`:

| cercato | hit |
|---|---|
| `resourceUri` | **0** |
| `mcp-app` | **0** |
| `ui://` | **0** |
| `RESOURCE_MIME_TYPE` | **0** |
| `registerAppTool` | **0** |

I `*_META_KEY` esportati dalla v2 sono dieci e nessuno è `ui`. Quindi **la v2 non sostituisce
`ext-apps`**: MCP Apps vive in quel pacchetto o non vive.

**b) `ext-apps` non ha una release v2 e non l'ha mai avuta.** 32 versioni pubblicate, **nessuna 2.x**,
nessuna prerelease. Il peer su `@modelcontextprotocol/sdk` è **`^1.29.0` da aprile**, 1.7.5 compresa —
pubblicata **quattro giorni prima** che la v2 stabile esistesse.

**c) La v1 è una dipendenza di *runtime*, non solo di tipi.** Provato togliendo il pacchetto
dall'albero:

```
FAILED -> ERR_MODULE_NOT_FOUND : Cannot find package '@modelcontextprotocol/sdk'
          imported from .../ext-apps/dist/src/server/index.js
```

`ext-apps/server` importa **sottopercorsi profondi** della v1 (`sdk/types.js`,
`sdk/shared/protocol.js`, `sdk/shared/transport.js`, `sdk/server/mcp.js`, `sdk/server/zod-compat.js`,
`sdk/client/index.js`) che nella `exports` map della v2 **non esistono**. E `npm i server@2 ext-apps@1.7.5`
**tira dentro la v1 da sé** per soddisfare il peer (osservato: `sdk` 1.30.0 installata senza chiederla).

⇒ **Non esiste un percorso «puro v2» che conservi la card.** Le opzioni vere sono tre, non due:
restare su v1; portare il server a v2 e spedire **due SDK**; oppure v2 riscrivendo a mano il meta
della card e buttando `ext-apps`.

## 5. Misurato: v2 + `ext-apps` funziona, e pesa **meno** della v1 sola

Contro l'attesa. Il probe end-to-end ([`prova-sdk-v2/e2e.mjs`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prova-sdk-v2/e2e.mjs)) monta un
server **v2** con `createMcpHandler` e gli registra la card con `registerAppTool`/`registerAppResource`
di **ext-apps 1.7.5**. `registerAppTool` accetta un `McpServer` v2 perché è **duck-typed**
(verificato: `V2McpServer === V1McpServer` ⇒ `false`, e nessuna delle due istanze fa eccezione).
Tutti gli osservabili che la mappa ha pagato per misurare tornano identici:

| chiamata | esito con v2 + ext-apps |
|---|---|
| `initialize` | 200, `content-type: text/event-stream` (**SSE**, come il 12) |
| capabilities | `{"resources":{"listChanged":true},"tools":{"listChanged":true}}` — identiche al 12 |
| `tools/list` | `_meta` in **entrambe le forme**: `{"ui":{"resourceUri":…},"ui/resourceUri":…}` |
| `tools/call` | payload attraverso `core/` |
| `resources/read` | mime **`text/html;profile=mcp-app`**, esatto |

E il peso, **stesso bundler e stesse opzioni** per le due varianti
([`prova-sdk-v2/varianti/`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prova-sdk-v2/varianti/), esbuild 0.28.1, `--minify`,
`--conditions=workerd,worker,browser`, `--main-fields=module,main`):

| variante | gzip | moduli v1 | moduli v2 | moduli `ajv` |
|---|---|---|---|---|
| v1 + ext-apps | 146 751 B | 17 | 0 | **66** |
| **v2 + ext-apps** | **124 773 B** | 5 | 9 | **0** |

**La v2 è il 15 % più piccola pur portando due SDK**, perché la v1 trascina **66 moduli di `ajv`**
per la validazione JSON-schema e la v2 la rende opt-in (`./validators/ajv`). I 5 moduli v1 che
`ext-apps` tira dentro sono tipi e `Protocol`, non il validatore.

⚠️ Questi numeri **non sono confrontabili con i 209 KB** del [12](https://github.com/matteobadini/autostrade/issues/12):
quelli sono `wrangler deploy --dry-run` sul banco vero, questi esbuild a mano su un albero npm.
Confrontabili **fra loro**, che è ciò che serviva.

## 6. Limite dichiarato di questa ricerca

Il probe del §5 è girato **su Node, non su `workerd`**, e **non sull'iPhone**. Dice che l'innesto
v2 + ext-apps non è strutturalmente impossibile e che i quattro osservabili di protocollo tornano;
**non** dice che la card renda nell'app Claude con un server v2. Quella è la verifica che costa un
umano e un telefono — il [10](https://github.com/matteobadini/autostrade/issues/10) — e non è stata rifatta.

## 7. Il tooling di confronto esiste, e non è stato usato

`@modelcontextprotocol/conformance` è a **0.1.16** `latest` con **0.2.0-alpha.10** su tag `alpha`
(la 0.1.16 risale al 2026-03-30: il ramo vivo è l'alpha). `@modelcontextprotocol/inspector` è a
**2.0.0** `latest` con **`v1-latest` 1.0.1** — cioè l'Inspector ha **versioni parallele per le due
generazioni**, che è un altro segno che le due vivono affiancate e non in successione.

La suite di conformità permetterebbe di confrontare v1 e v2 **sullo stesso terreno** invece che a
impressioni, e col seam del lettore del [20](https://github.com/matteobadini/autostrade/issues/20) girerebbe offline.
**Non eseguita**, perché la decisione non è arrivata a dipendere da quel confronto: si è fermata
prima, sul vincolo strutturale del §4. Resta lo strumento da usare **al momento della migrazione**.
