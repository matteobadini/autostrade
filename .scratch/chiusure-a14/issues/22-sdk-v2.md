# Restare su SDK v1 o migrare a v2

Type: research
Status: resolved

## Question

Emerso risolvendo il [20](20-verifica-della-spec.md), cercando il tooling ufficiale di test: **l'SDK
MCP ha una v2**, e la v1 su cui questa mappa ha deciso e misurato non è più la versione corrente della
storia Workers.

Fatti verificati su npm il 28/07/2026, non riferiti:

| pacchetto | versione |
| --- | --- |
| `@modelcontextprotocol/sdk` | **1.30.0** (`latest`) |
| `@modelcontextprotocol/client` | **2.0.0** (`latest`) |
| `@modelcontextprotocol/inspector` | **2.0.0** (`v1-latest` 1.0.1) |
| `@modelcontextprotocol/ext-apps` | 1.7.5 |
| `@modelcontextprotocol/conformance` | 0.1.16 |

Il [12](12-stack-e-framework.md) ha deciso **SDK ufficiale v1 + `WebStandardStreamableHTTPServerTransport`**
su fatti misurati (nessun `node:` importato ⇒ `nodejs_compat` non serve; stateless nativo con
`sessionIdGenerator: undefined`; `McpAgent` escluso perché porterebbe Durable Objects per sessioni che
il [10](10-verifica-ui-su-telefono.md) ha dimostrato non esistere), e il [18](18-deploy-di-prova.md) e
il [19](19-verifica-account-reale.md) hanno **misurato quella scelta sull'edge vero**: startup 48-61 ms,
CPU a freddo 6-7 ms col riscaldamento, `initialize` in SSE, 404 pulito su `/.well-known`, la card che
rende su iPhone.

Secondo la ricerca del 20 — **non verificato a mano, e questo ticket deve verificarlo** — in v2 il punto
d'ingresso per i runtime web-standard è **`createMcpHandler`**, che restituisce la forma `{ fetch }` che
Workers si aspetta, e `WebStandardStreamableHTTPServerTransport` non è più nominato nella pagina dei
runtime web-standard. Inoltre la guida ufficiale di testing indica come pattern il **`fetch` iniettato
nel client** (`StreamableHTTPClientTransport` con `fetch: (url, init) => handler.fetch(...)`), che
servirebbe i test in-process senza Miniflare e senza il parsing a mano del prefisso SSE che il banco del
12 fa oggi; e dichiara `InMemoryTransport.createLinkedPair` legato alle istanze «2025-era».

**Perché è un ticket e non una nota.** La destinazione vieta le assunzioni non verificate: una spec che
dice a un insieme di agenti AFK «usa v1» senza che nessuno abbia guardato è esattamente il muro che le
Notes descrivono. E la scelta ha conseguenze **misurabili** che il 18/19 hanno già pagato una volta —
startup, CPU a freddo, forma della risposta, `/.well-known` — quindi migrare non è un `pnpm up`.

Da decidere, in quest'ordine:

1. **Che cos'è la v2 davvero**, verificato guardando: `createMcpHandler` esiste e sostituisce il
   transport web-standard? La v1 è in manutenzione, deprecata, o semplicemente parallela? Esiste una
   guida di migrazione? Che ne è di `@modelcontextprotocol/ext-apps` (1.7.5), da cui dipende tutta la
   card — è compatibile con v2 o vive nel mondo v1?
2. **Il costo del cambio contro il costo del restare.** Restare ha un costo che cresce in silenzio
   (`initialize` è già cambiato una volta nel 2026, e la sessione del 20 ha visto che il protocollo si
   muove); cambiare rimette in dubbio ciò che il 18/19 hanno *misurato*, che è la valuta più costosa di
   questa mappa.
3. **Se si migra, cosa va rimisurato** e cosa no. Attenzione: il [20](20-verifica-della-spec.md) ha
   **abolito il banco della CPU a freddo** (nessun test di performance, trigger «1102 osservato»), quindi
   una migrazione **non avrebbe più il banco che aveva il 19** per accorgersi di una regressione sul
   freddo. Se questo ticket decide di migrare, deve decidere anche se quel banco torna **una volta sola**
   per il confronto v1/v2 — cioè può riaprire una decisione appena presa.
4. Come ricaduta gratuita: la suite di conformità (0.1.16) permette di confrontare le due versioni
   **sullo stesso terreno** invece che a impressioni, e il seam del lettore deciso dal 20 la fa girare
   offline.

Vincolo: qualunque esito, il [21](21-confezionamento-della-spec.md) deve poter scrivere **una** versione
nella spec. Questo ticket lo blocca.

## Answer

**Si resta su v1: `@modelcontextprotocol/sdk@^1.30.0` + `@modelcontextprotocol/ext-apps@^1.7.5`.**
È la versione unica che il [21](21-confezionamento-della-spec.md) scrive nella spec. Misure, comandi e
citazioni verbatim in [`assets/sdk-v2.md`](../assets/sdk-v2.md); probe in
[`assets/prova-sdk-v2/`](../assets/prova-sdk-v2/).

### 1. La v2 è un cambio di pacchetto, e il ticket ne conosceva metà

Non è una nuova versione di `sdk`: sono pacchetti nuovi — `@modelcontextprotocol/server`,
`/client`, `/core`, tutti **2.0.0** — e **`server` non era nella tabella del ticket**, che è il
pacchetto che ci riguarda. Due date decidono da sole:

- **v1 1.30.0 è uscita sei ore prima di v2.0.0**, lo stesso 27/07. La v1 non è abbandonata.
- **v2.0.0 stabile ha ~32 ore.** Zero storia di campo.

Stato dichiarato, verbatim dal README (verificato sul raw, non riassunto), e va letto **per intero**
perché la prima metà è meno comoda della seconda: *«**v2 is the stable release line**, released
alongside the 2026-07-28 spec. v1.x continues to receive bug fixes and security updates for at least
6 months after v2's release.»* ⇒ la v2 **è** la linea stabile, non un ramo parallelo; la v1 è in
**manutenzione**, pavimento **≥ 2027-01-27** — ma manutenzione non è parità. Nessun `deprecated` su
npm, **nessuna guida di migrazione**.

**Il «costo che cresce in silenzio» che il ticket sospettava ha un nome, ed è misurato: la revisione
di protocollo.** `LATEST_PROTOCOL_VERSION` **coincide** fra le due (`2025-11-25`), ma la v2 conosce
una revisione che la v1 non implementa: nei suoi `.d.mts` la **`2026-07-28`** compare come *protocol
revision* che porta `requestState`, il discriminatore `resultType` con `input_required`, `tasks/get`
e `server/discover` — e la v2 modella **due ere di wire** esplicitamente (tipo `ProtocolEra`,
`classifyInboundRequest`, `legacyStatelessFallback`, *«a 2026-07-28 peer»* contro *«a 2025-era
peer»*). Quindi **la v1 è ferma all'era 2025 e non guadagnerà quelle feature**: tetto reale, scritto
e non addolcito. Non morde **questo** servizio per due ragioni verificabili — **tutto ciò che sta
oltre quel tetto è già fuori scope** (un solo tool stateless, sessioni che il
[10](10-verifica-ui-su-telefono.md) ha misurato **non esistere**), e la **negoziazione è
retrocompatibile**, con Claude osservato negoziare l'era **2025** nel 10 e nel
[19](19-verifica-account-reale.md). Questo **affila il trigger 2** invece di ribaltare la decisione,
e in modo coerente col §4: il giorno in cui il tetto conterà, il fallimento è **rumoroso**
(`UnsupportedProtocolVersionError`), non un silenzio.

**Due premesse del ticket corrette, entrambe guardando.** `createMcpHandler` **esiste** ✓, ma
`WebStandardStreamableHTTPServerTransport` **non è stato rimosso dalla v2** — è ancora esportato: il
20 riferiva che «non è più nominato nella pagina dei runtime web-standard», che è vero come fatto
*documentale* e falso come fatto *d'API*. La v2 **aggiunge** (`createMcpHandler`,
`PerRequestHTTPServerTransport`), non toglie ciò su cui il [12](12-stack-e-framework.md) ha deciso.
E Workers è **di prima classe** in v2 dove in v1 era incidentale: condizione d'export **`workerd`**
esplicita più un entry point **`./validators/cf-worker`**.

### 2. Il vincolo che decide non era nel ticket: la card è inchiodata alla v1

La domanda «c'è un modo migliore della `ext-apps` in v2?» ha una risposta netta e misurata:
**no, e la v2 non ne ha nessuno**. Nei `.d.mts` di `server@2.0.0`: `resourceUri` **0** hit,
`mcp-app` **0**, `ui://` **0**, `RESOURCE_MIME_TYPE` **0**, `registerAppTool` **0**; i dieci
`*_META_KEY` esportati non includono `ui`. MCP Apps vive in `ext-apps` o non vive.

E `ext-apps` **vive nel mondo v1**, per tre fatti di durezza crescente: **nessuna 2.x** fra 32
versioni, nemmeno una prerelease; peer `@modelcontextprotocol/sdk` **`^1.29.0` da aprile**, 1.7.5
compresa — pubblicata **quattro giorni prima** che la v2 esistesse; e la v1 è dipendenza di
**runtime**, non di tipi, provato togliendola dall'albero (`ERR_MODULE_NOT_FOUND` da
`ext-apps/dist/src/server/index.js`), perché importa **sottopercorsi profondi**
(`sdk/types.js`, `sdk/shared/protocol.js`, `sdk/server/mcp.js`, `sdk/server/zod-compat.js`, …) che
nella `exports` map della v2 **non esistono**.

⇒ **non esiste un percorso «puro v2» che conservi la card.** Le opzioni sono tre, non due: restare;
v2 spedendo **due SDK**; v2 riscrivendo a mano il meta della card e buttando `ext-apps`. La terza è
respinta dallo stesso argomento con cui il [12](12-stack-e-framework.md) ha respinto l'handler
scritto a mano — *rimetterebbe in dubbio ciò che il [10](10-verifica-ui-su-telefono.md) ha appena
verificato* — e qui pesa di più, perché ciò che il 10 ha verificato costa **un umano e un iPhone**.

### 3. Il costo del cambio è più basso del previsto, e non basta

Detto per intero, perché è il rovescio della decisione presa. Il ponte v2 + `ext-apps`
**funziona**: `registerAppTool` accetta un `McpServer` v2 perché è **duck-typed**, e tutti gli
osservabili che la mappa ha pagato per misurare tornano **identici** — `initialize` 200 in **SSE**,
capabilities uguali a quelle del 12, `_meta.ui.resourceUri` in **entrambe le forme**, mime
**`text/html;profile=mcp-app`**. E pesa **meno**: a bundler e opzioni uguali, **124 773 B gzip
contro 146 751 B**, il **15 % in meno pur portando due SDK**, perché la v1 trascina **66 moduli di
`ajv`** che la v2 rende opt-in.

Quindi la ragione del restare **non** è «migrare è caro». È l'asimmetria del §4.

### 4. Il criterio è quello del [09](09-superficie-pubblica-e-auth.md): come fallisce ciascuna opzione

*Il fallimento rumoroso conserva l'opzione, quello silenzioso la distrugge.*

- **Restare fallisce rumorosamente e con preavviso**: l'EOL della v1 è annunciato, datato e a ≥ 6
  mesi; `ext-apps` continua a puntare lì; niente si rompe di soppiatto. Il costo è **noto e futuro**.
- **Migrare adesso fallisce silenziosamente**: un major di 32 ore, in un albero a **due SDK**, dove
  `ext-apps` si innesta su un `McpServer` v2 **contro cui non è mai stato testato** — nessuna delle
  due parti dichiara di supportare l'altra, funziona *per duck-typing*, che è la definizione di un
  contratto non promesso. E il §6 dell'asset dichiara il limite di questa ricerca: il probe è girato
  **su Node, non su `workerd`, e non sull'iPhone**.

Se quel ponte si incrina — propagazione di `_meta`, `zod-compat`, elicitation — si incrina **nella
card sul telefono**, cioè esattamente dove il [20](20-verifica-della-spec.md) ha deciso che il
cancello **non** arriva: `pnpm check` è **locale** e AFK, e il collaudo sull'iPhone nasce scritto
`NON ESEGUITO`. Sarebbe un **sotto-riporto di verifica**: rischio spostato nel punto cieco.

Il secondo colpo è del ticket stesso (punto 3): migrare vorrebbe **rimisurare startup e CPU a
freddo**, ma il 20 ha **abolito quel banco** — trigger «un 1102 osservato», niente test di
performance, e *«non esiste un banco locale onesto»* perché in locale lo startup costa 5 ms invece
di ~15. Quindi migrare significa **riaprire una decisione appena presa**, o volare ciechi sull'unico
vincolo che ha quasi morso (18 ms nel [18](18-deploy-di-prova.md), 15 ms nel
[19](19-verifica-account-reale.md), contro un tetto di 10). Per un servizio **personale** a 1-2
invocazioni a settimana, la novità è rischio senza contropartita.

### 5. Il costo del restare, scritto: `preloadSchemas`

Non è zero, ed è una cosa sola. La v2 esporta **`preloadSchemas()`**, il cui doc comment descrive
*parola per parola* la scoperta più costosa e controintuitiva di questa mappa — *«module evaluation
(isolate-based edge/serverless runtimes), where deferring construction would move it into the first
request of every fresh isolate»*, con `preloadSchemas(); // module scope — runs during isolate
warm-up`. È esattamente ciò che il [19](19-verifica-account-reale.md) ha trovato **misurando e
contro la propria ipotesi**: si **ingrassa** il global scope, non si dimagrisce.

Il 19 lo ha implementato come **cinque righe che costruiscono un server e un transport e li buttano
via**; il 20 ha misurato che **lo startup non sorveglia il riscaldamento** (`base` 46-80 ms contro
`eager` 51-58, sovrapposti) e ha dovuto difenderle con **un commento sul posto**, dichiarando che
«ciò che le cancella è chi le legge come codice morto». La v2 sostituirebbe quella riga fragile con
una **funzione che si autodocumenta**. `preloadSchemas` **non esiste in v1** (verificato assente da
`dist/esm` di 1.30.0), quindi il rimedio resta il nostro.

Conclusione onesta: **restiamo pagando una riga fragile**, e il pagamento era **già stato fatto e
misurato** dal 19. Non si compra con una migrazione un problema che è già risolto.

### 6. Consegne al [21](21-confezionamento-della-spec.md), e trigger di riapertura

La spec scrive **una** versione: `@modelcontextprotocol/sdk@^1.30.0` + `ext-apps@^1.7.5`, e
**`zod@^4`** (la v1 accetta `^3.25 || ^4`; il banco del 12 è già su 4.4.3 — si fissa il 4 perché è
ciò che è stato misurato). Due obblighi per l'AFK, entrambi contro fallimenti silenziosi:

- **Le versioni si fissano, non si allargano.** Un `pnpm up` che portasse dentro un `ext-apps` 2.x
  cambierebbe generazione **senza dirlo**; il lockfile è parte della spec.
- **Il riscaldamento del global scope resta col suo commento** e il commento cita ora anche
  `preloadSchemas` come suo successore, così chi migra sa cosa cancellare *e con cosa*.

**Trigger di riapertura**, nella forma «1027»/«1102» già usata dalla mappa — nessuno dei tre è una
data, tutti sono osservazioni:

1. **`ext-apps` pubblica una 2.x** (o un peer che ammette `@modelcontextprotocol/server`). È il
   trigger vero: fa cadere il vincolo del §2 e rende la migrazione un porting normale.
2. **La v1 riceve un avviso di EOL datato**, o passa il pavimento dei ≥ 6 mesi (**2027-01-27**)
   senza che la 1.x veda più rilasci.
3. **Un CVE sulla v1** senza backport.

Alla riapertura non si riparte da zero: questo ticket lascia già misurato che il ponte regge sui
quattro osservabili di protocollo e che pesa il 15 % in meno — e la **suite di conformità**
(`@modelcontextprotocol/conformance`, `latest` 0.1.16 ma ramo vivo su `alpha` 0.2.0-alpha.10) è lo
strumento con cui confrontare le due generazioni **sullo stesso terreno** invece che a impressioni,
offline grazie al seam del lettore del 20. **Non eseguita qui**, perché la decisione si è fermata
prima, sul vincolo strutturale del §2. Segno collaterale che le due generazioni convivono per
disegno: l'Inspector pubblica **`latest` 2.0.0 e `v1-latest` 1.0.1** in parallelo.
