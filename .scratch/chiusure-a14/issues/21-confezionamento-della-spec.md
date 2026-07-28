# In che forma la spec viene consegnata agli agenti AFK

Type: grilling
Status: resolved
Blocked by: 20, 22

## Question

Graduato dalla fog risolvendo il [19](19-verifica-account-reale.md). È **l'ultimo ticket della mappa**:
la destinazione è una spec che un insieme di agenti AFK possa implementare one-shot senza prendere
decisioni di prodotto o architettura, e qui si decide che oggetto è.

Il contenuto esiste già, sparso in diciannove ticket risolti e nei loro asset. Il problema non è
scriverlo ma **la forma**, e tre domande la fissano.

1. **Un documento o molti, e cosa contengono.** La mappa non è la spec: le voci di *Decisions so far*
   sono indici con la motivazione dentro, e un agente AFK non ha bisogno del *perché* di ogni scelta
   quanto del *cosa* — ma le motivazioni sono anche ciò che impedisce di «migliorare» una decisione
   scambiandola per arbitraria (il [12](12-stack-e-framework.md) esclude `McpAgent` *dai fatti*, non per
   gusto). Da decidere quanto perché sopravvive, e dove.
2. **Come si suddivide in unità parallelizzabili**, se si suddivide. I confini candidati sono già
   disegnati dalle decisioni e non da un'astrazione inventata: `core/` puro contro guscio MCP
   ([03](03-canale-primario.md), con il `noRestrictedImports` del [12](12-stack-e-framework.md) come
   guardia meccanica), la tabella caselli e il grafo di adiacenza come **asset già costruiti** e non da
   rifare ([13](13-tabella-caselli.md), [16](16-costruire-grafo-adiacenza.md)), la card
   ([08](08-forma-della-risposta.md)), le sentinelle ([11](11-fallimento-silenzioso.md)). Da decidere se
   quei confini sono anche confini di *lavoro*, o se la parallelizzazione costa più di quanto rende su
   un progetto di questa dimensione.
3. **Cosa la spec dichiara come già fatto**, e come lo consegna: gli asset versionati
   (`assets/tabella-caselli.json` con dentro copertura e componenti residue), l'implementazione di
   riferimento del guscio ([`assets/verifica-account-reale/definitivo/`](../assets/verifica-account-reale/definitivo/),
   che gira sull'edge vero), la `description` e le `instructions` parola per parola
   ([17](17-descrizione-del-tool.md)), e i fatti operativi del [19](19-verifica-account-reale.md) §11
   (URL, `compatibility_date`, piano, CPU, riscaldamento). Un agente che rifà uno di questi da zero ha
   già perso, quindi la spec deve rendere **più facile riusarli che ricostruirli**.

Da tenere presente: la `fixture.ts` del [19](19-verifica-account-reale.md) **non è `core/`** e non va
consegnata come se lo fosse — è servita a mettere una stringa davanti al modello.

## Answer

Due delle tre domande del ticket **si dissolvono invece di essere risolte**, e la ragione è la stessa: il
consumatore della spec non era ipotetico. Questo repo porta già `to-spec`, `to-tickets` e `implement`,
cioè una pipeline con un formato atteso — quindi «che oggetto è la spec» non era una domanda di design ma
una da *guardare*. La forma della consegna è la forma che quella pipeline sa leggere, e il ticket 21 non
inventa nulla.

### 1. La consegna è a tre livelli, ciascuno con un consumatore diverso

Il contenuto esiste sparso in ventidue ticket, e la tentazione era di comprimerlo in un documento. Invece:

| livello | dove | cosa porta | chi lo legge |
| --- | --- | --- | --- |
| **il cosa** | `.scratch/chiusure-a14/PRD.md` | decisioni operative, contratti, campi, vincoli | `to-tickets`, poi `implement` |
| **il perché** | `docs/adr/0001`–`0010` | la motivazione delle scelte che *sembrano sbagliate* | ogni skill, **automaticamente** |
| **la misura** | i 22 ticket risolti + `assets/` | i numeri che hanno deciso | chi vuole riaprire una decisione |

Il livello centrale è la scoperta del ticket, e non l'ho inventato: `docs/agents/domain.md` mette
**`docs/adr/` nel pre-read obbligatorio** di ogni skill di ingegneria di questo repo — *«Before exploring,
read these: `CONTEXT.md`, `docs/adr/`»* — quindi un ADR **raggiunge l'agente che implementa senza che il
PRD debba trasportarlo**. E `ADR-FORMAT.md` fornisce il filtro esatto per *quanto* perché sopravvive, sotto
forma di tre test congiunti (difficile da invertire, **sorprendente senza contesto**, esito di un vero
trade-off) e di una voce che è letteralmente la preoccupazione di questo ticket: *«Deliberate deviations
from the obvious path… These stop the next engineer from "fixing" something that was deliberate.»*

Regalo che rende il livello **meccanico e non solo documentale**: domain.md prescrive *«Flag ADR conflicts
— if your output contradicts an existing ADR, surface it explicitly rather than silently overriding»*.
Cioè un agente che vuole passare all'SDK v2 **è tenuto a dichiarare il conflitto** invece di eseguirlo. È
la guardia anti-miglioramento che il ticket cercava, già cablata nel repo, a costo zero.

**Nessuna prosa motivazionale nel PRD.** Il suo template non ha una sezione per essa, e riempirla
triplicherebbe la lunghezza del documento fino a non farlo leggere — che è esattamente il modo in cui la
consegna fallisce.

### 2. I dieci ADR, e perché questi

Scritti, in `docs/adr/`. Sono quasi tutti casi in cui **il codice, letto senza contesto, sembra un errore**
— che è il test 2 di ADR-FORMAT usato come criterio di selezione:

1. [Sovra-riportare è accettabile, sotto-riportare no](../../../docs/adr/0001-sovra-riportare-e-accettabile-sotto-riportare-no.md) — non una decisione ma il **principio**; 4, 5, 6 e 3 ne discendono e lo citano.
2. [`core/` pura, un solo deployable, nessuna astrazione di canale](../../../docs/adr/0002-core-pura-un-solo-deployable.md) — il `noRestrictedImports` **non è rumore di lint, è l'architettura**.
3. [Il feed si legge a ogni domanda](../../../docs/adr/0003-il-feed-si-legge-a-ogni-domanda.md) — ogni agente vorrà aggiungere una cache; la ragione è **correttezza**, non costo.
4. [L'aritmetica in `core/`, la prosa al modello](../../../docs/adr/0004-aritmetica-in-core-prosa-al-modello.md) — con la dimostrazione `4.8→9.0` contro `4.8→25.0`.
5. [Lettura non credibile ⇒ errore MCP senza payload](../../../docs/adr/0005-lettura-non-credibile-errore-mcp-senza-payload.md) — l'opzione ovvia (lista vuota + campo di stato) è quella respinta.
6. [Adiacenza ignota, e il cancello che scarta archi utili](../../../docs/adr/0006-adiacenza-ignota-e-cancello-di-validazione.md) — l'arco di Milano da 34 punti va rifiutato *di proposito*.
7. [Endpoint authless, difeso dal recupero](../../../docs/adr/0007-endpoint-authless-difeso-dal-recupero.md) — con `preview_urls: false` dentro.
8. [Il global scope si ingrassa, non si dimagrisce](../../../docs/adr/0008-il-global-scope-si-ingrassa-non-si-dimagrisce.md) — il più importante dei dieci.
9. [SDK MCP v1 e non v2](../../../docs/adr/0009-sdk-mcp-v1-e-non-v2.md) — verrà ri-proposto, e il conflict-flagging lo intercetta.
10. [Un solo seam: il lettore come parametro obbligatorio](../../../docs/adr/0010-un-solo-seam-il-lettore-come-parametro.md) — con il collaudo `NON ESEGUITO` e «il cancello è locale».

Piegati nel genitore invece di avere un ADR proprio, perché da soli fallirebbero il test «difficile da
invertire»: `preview_urls: false` (in 7), il collaudo e il cancello locale (in 10). Restano nel PRD e non
in un ADR il **canale** ([03](03-canale-primario.md)) e l'**hosting** ([06](06-hosting-a-costo-zero.md)):
sono difficili da invertire e sono veri trade-off, ma **non sono sorprendenti** — nessuno leggerà
`wrangler.jsonc` chiedendosi «perché mai Workers?». Falliscono il test 2, che è il test che qui fa il
lavoro.

**Trovato scrivendo l'ADR-0008, e la mappa non lo diceva**: la riga `if (!RISCALDAMENTO) return 500` non è
un controllo difensivo inutile — è ciò che tiene `RISCALDAMENTO` **referenziato**, quindi non eliminabile
dal bundler né segnalabile come inutilizzato. È la riga che un agente cancellerebbe per prima, e
cancellandola disfa la misura del [19](19-verifica-account-reale.md) **senza che nulla diventi rosso**.
Scritta nell'ADR come portante.

### 3. La suddivisione non è una decisione di questa mappa

`to-tickets` esiste, e il suo unico mestiere è spezzare una spec in tracer bullet verticali, ciascuno
dimensionato su **una finestra di contesto fresca**, con gli archi di bloccaggio. Al suo step 4
**interroga l'utente** sulla granularità: è HITL. Quindi «un insieme di agenti AFK» non ha mai potuto
significare che gli agenti si dividono il lavoro da soli, e la domanda 2 del ticket non va risposta qui —
va **girata a `to-tickets`**, in una sessione con l'utente presente.

Con una conseguenza sui confini che il ticket proponeva: `core/` contro guscio, gli asset, la card, le
sentinelle sono **confini di modulo**. Prenderli per confini di lavoro produrrebbe fette **orizzontali**,
che è ciò che `to-tickets` vieta per costruzione. Il primo tracer bullet verticale naturale qui è
«risponde sulla tratta di default leggendo il feed vero, senza gruppi e senza sentinelle» — attraversa già
tool, `core/` e card.

### 4. Vincoli di consegna, da rispettare quando si lanciano le skill

Non sono consigli: ognuno è un modo documentato di sbagliare in silenzio.

- **`to-tickets` va detto dove scrivere.** Il suo testo prescrive `.scratch/<slug>/issues/<NN>-<slug>.md`
  **«numbered from `01`»**: sullo slug `chiusure-a14` quei file sono i ticket di questa mappa, e
  `01-capacita-piattaforme-conversazionali.md` verrebbe **sovrascritto**. I ticket di build vanno **in coda
  dal `23`**, nella stessa `issues/`. La convivenza è sicura perché i due vocabolari non si toccano: i
  ticket di build nascono `Status: ready-for-agent` e senza riga `Type:`, mentre la frontiera di wayfinder
  cerca `Status: open`.
- **Il divieto di percorsi e snippet di `to-spec` va sospeso in una direzione sola.** La regola —
  *«Do NOT include specific file paths or code snippets. They may end up being outdated very quickly»* —
  ha una premessa che qui vale a metà. I percorsi che puntano **indietro nel record** (`.scratch/…`) non
  invecchieranno mai, perché il record è congelato, e sono **il meccanismo di consegna** di ciò che è già
  fatto: senza di essi la domanda 3 non ha risposta. I percorsi che puntano **avanti nell'artefatto**
  (`src/core/rilevanza.ts`) invecchieranno come dice la regola, e restano vietati.
- **Il prodotto nasce alla radice del repo** — `src/`, `package.json`, `wrangler.jsonc`, `biome.json`,
  `tsconfig*.json` accanto a `CONTEXT.md`, `docs/` e `.scratch/`. Scelta dell'utente, con la prospettiva
  esplicita di diventare un monorepo in futuro; una sottodirectory `servizio/` avrebbe reso inutili le
  esclusioni qui sotto, ed è la via non presa.
- **Quattro esclusioni, non tre**, e vanno scritte come **restrizioni** dove si può, perché un `exclude`
  in Vitest **sostituisce** i default invece di aggiungersi:
  - `biome.json` → `!.scratch` in `files.includes` (`useIgnoreFile` non salva: `.scratch/` è committata);
  - Vitest → `include` ristretto a `test/**`, mai un `exclude`. Senza questo raccoglie
    `.scratch/…/prova-stack/test/*.test.ts` col config sbagliato, e **un agente non ha modo di capire che
    quei test non sono suoi** — il più insidioso dei quattro;
  - `tsconfig.json` e `tsconfig.ui.json` → `include: ["src", "test"]`, altrimenti typecheck-ano `.scratch/`
    contro `node_modules` che lì non esistono;
  - `.gitignore` → **`/src/**/*.generated.ts` ancorato**, non `*.generated.ts`. Questa va nella direzione
    opposta alle altre tre: la forma non ancorata farebbe **saltare a `git add`** i `card.generated.ts` del
    record congelato.

### 5. Cosa la spec dichiara come già fatto

**Misurato guardando, e cambia l'istruzione**: l'albero di prodotto non esiste in nessuno dei due
prototipi, **è la loro unione**. `verifica-account-reale/definitivo/` ha il guscio che gira sull'edge vero
ma **nessun** `package.json`, `biome.json`, `tsconfig`, test; `prova-stack/` ha tutta la toolchain ma un
guscio più vecchio. Un agente a cui si dice «parti da `definitivo/`» **ricostruisce la toolchain da zero**,
che è il fallimento che la domanda 3 vuole impedire.

**Da copiare, e non da rifare:**

| da | cosa |
| --- | --- |
| `assets/verifica-account-reale/definitivo/src/index.ts` | il guscio verificato in produzione, **incluso il blocco `RISCALDAMENTO`** |
| `assets/verifica-account-reale/definitivo/src/testo.ts` | `DESCRIZIONE_TOOL` e `ISTRUZIONI_SERVER` **parola per parola** — già stati davanti al modello, non riscrivere |
| `assets/verifica-account-reale/definitivo/wrangler.jsonc` | `compatibility_date`, `preview_urls: false` |
| `assets/prova-stack/{package.json,biome.json,tsconfig.json,tsconfig.ui.json,pnpm-workspace.yaml}` | toolchain, **incluso il `noRestrictedImports` su `src/core/**`** e l'`allowBuilds` senza cui `workerd` non si installa |
| `assets/prova-stack/scripts/build-ui.mjs` | la card come **stringa esportata** da un `.generated.ts` |
| `assets/tabella-caselli.json` + `assets/costruisci-tabella-caselli.py` | 683 caselli, 85 rami, 77 archi, copertura e componenti **scritte dentro**; il generatore serve perché `kpi/tdp` **non è statico** |

**Riferimenti di design, da reimplementare e non da copiare:**
`assets/prototipo-risposta/card.html` (7,8 KB, il disegno della card) e `bozze-risposta.md` (le forme
della prosa).

**File-trappola: sembrano fatti e non lo sono.** Il ticket ne nominava uno; sono cinque.

- `definitivo/src/fixture.ts` (2.361 B) — involucro O3 cablato a mano. **Non è `core/`**, ed è importato da
  `index.ts`: quell'import è il punto in cui `core/` va innestata.
- `definitivo/src/core/rilevanza.ts` (888 B) e l'omonimo in `prova-stack` — **stub**. Chi copia `src/` in
  blocco crede che `core/` sia fatto.
- `definitivo/src/ui/card.ts` (328 B) — scrive *«card di prova»*. Il disegno vero è in
  `prototipo-risposta/card.html`.
- `definitivo/src/mcp/errori.ts` (20 B) — praticamente vuoto.
- `riscaldamento-index.ts`, `lazy-index.ts`, `prova-mcp-ui/` — varianti di misura e banco della UI, non
  prodotto.

### 6. Il substrato

`git init` in questo repo, e tutto resta markdown locale: issue, PRD, ADR, asset, nella stessa directory.
Questo **dissolve** la domanda che aveva aperto la sessione — se gli asset dovessero viaggiare in un repo
nuovo o essere linkati — perché ogni percorso della mappa risolve e non si duplica nulla. Nessun remoto per
ora. `node_modules/` dei due prototipi esclusi; i campioni grezzi **sì**, inclusi i ~15 MB di
`campioni/osm/tronchi/` che il [16](16-costruire-grafo-adiacenza.md) ha pagato in congestione Overpass e
che rigenerare non è affidabile.

Un'obiezione che avevo alzato e che va ritirata perché era sbagliata: questa forma **non** contraddice il
rifiuto del monorepo del [12](12-stack-e-framework.md). Quel ticket respinge il monorepo
*multi-deployable*, e la sua ragione è *«ciò che rende `core/` riutilizzabile non è `packages/core` ma non
importare l'SDK»*. Una `.scratch/` di record accanto a un deployable singolo non è un monorepo, e questa
scelta non paga nulla.

### Il passo successivo, e chi lo fa

`/to-spec` → `PRD.md` in `.scratch/chiusure-a14/`; poi `/to-tickets` → ticket di build **da 23** in
`issues/`; poi l'implementazione. Li lancia l'utente. Questa mappa si ferma qui: non resta nulla da
decidere prima che qualcuno vada e faccia la cosa.
