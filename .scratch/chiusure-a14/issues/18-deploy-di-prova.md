# Deploy di prova e misura dello startup

Type: task
Status: resolved
Blocked by: 12

## Question

Aperto dal residuo dichiarato di [Quale stack e quali librerie](12-stack-e-framework.md):
il banco [`assets/prova-stack/`](../assets/prova-stack/) ha provato che il guscio MCP gira
su `workerd` in locale, ma **non è mai stato deployato**. Restano tre cose che solo un
deploy reale può dire, e che le Notes della mappa vietano di dare per buone perché
«wrangler ha accettato la chiave» non è «Cloudflare la applica».

Da misurare, con l'account Cloudflare monouso che il
[09](09-superficie-pubblica-e-auth.md) ha già messo come vincolo scritto:

- **Il limite di CPU allo startup.** La valutazione dei moduli top-level con SDK MCP +
  `zod` non è banale, e `wrangler deploy` **rifiuta** un Worker che sfora. Il dry-run non
  lo misura. È il solo modo di fallimento che renderebbe inutilizzabile la decisione 1 del 12.
- **`preview_urls: false` in produzione.** Il 09 l'ha reso un vincolo portante (le preview
  per alias hanno entropia quasi nulla): va verificato che nessuna URL di preview esista,
  non che la chiave sia sintatticamente valida.
- **La prima invocazione a freddo, dal telefono.** In locale la prima richiesta costa 5 ms
  di CPU contro ≤ 1 ms in regime, che sommati agli 1,2 ms del
  [06](06-hosting-a-costo-zero.md) lasciano ~1,5× di margine sui 10 ms. Da confermare su
  Workers vero, dove il numero è visibile in `observability`.

Da registrare come fatti per gli agenti AFK: URL definitiva del Worker, `compatibility_date`
usata, e i valori osservati di startup time e CPU per invocazione.

Nota di igiene già decisa dal 09, da rispettare qui: **entropia nel nome del Worker**, e
**mai rinominare** Worker o sottodominio dopo la registrazione in Claude.

## Answer

**Il deploy è avvenuto, senza login e senza carta**, e ha risposto a uno dei tre punti in modo
definitivo, a un secondo con un numero che **smentisce il [12](12-stack-e-framework.md)**, e al terzo
non ha potuto rispondere per una ragione strutturale. Misure, tabelle e grezzo in
[`assets/deploy-di-prova.md`](../assets/deploy-di-prova.md).

### 0. La premessa «serve l'account» era falsa

`wrangler deploy --temporary` crea un account temporaneo risolvendo un proof-of-work: nessun login,
nessun browser, nessuna carta. Quindi il ticket non era HITL come sembrava, e non è stato consegnato
all'utente come checklist. Account `Sly Cow` (`sly-cow-53d.workers.dev`) **non reclamato** e i due
Worker **cancellati** a fine misura: nessuno stato permanente, e — cosa che conta per il
[09](09-superficie-pubblica-e-auth.md) — **nessun nome bruciato**, quindi il vincolo «mai rinominare
dopo la registrazione in Claude» arriva intatto al deploy vero.

Il prezzo di questa scorciatoia è **un solo fatto**, e va detto subito perché contamina il §3: il
**piano** di un account temporaneo non è ispezionabile.

### 1. Il limite di CPU allo startup: cancello passato, decisione 1 del 12 salva

`wrangler deploy` applica il limite lato server (1 s per il global scope; a sforare rifiuta con
`Script startup exceeded CPU time limit`, errore 10021). Tre deploy su tre accettati: **57, 61, 48 ms**
di *Worker Startup Time*. SDK MCP ufficiale + `ext-apps` + `zod` valutati al top-level costano ~5% del
limite. **È il modo di fallimento che avrebbe reso inutilizzabile la decisione 1 del 12, e non esiste.**

Verificato insieme che il guscio funziona **sull'edge vero e non solo su Miniflare**: `initialize`
200 in SSE, `tools/list` con `_meta.ui.resourceUri` in entrambe le forme, `tools/call` che attraversa
`core/`, e **404 pulito su `/.well-known`** — il requisito che il [10](10-verifica-ui-su-telefono.md)
aveva imposto e che finora era provato solo in locale. Latenza Italia→MXP **0,08 s** a caldo, 0,24 s a
freddo: irrilevante contro i 2-8 s del modello, il budget del [15](15-conteggio-dei-gesti.md) tiene.

### 2. CPU per invocazione: il 12 sottostimava il caso freddo di 3,6×

33 invocazioni lette con `wrangler tail`: **p50 3 ms**, p90 4-5 ms — a caldo *meglio* del previsto.
Ma tre eventi escono a **10, 15 e 18 ms**, e il 18 non è rumore: è la **prima richiesta dopo un deploy
di versione nuova**, cioè un isolate garantito freddo, cercato di proposito. Contro il tetto Free di
**10 ms per richiesta**, il caso freddo sta **1,5-1,8× sopra**, col solo guscio, prima degli ~1,2 ms di
parse + filtro del [06](06-hosting-a-costo-zero.md).

**Correzione al 12**: «~1,5× di margine a freddo» era misurato in locale, dove lo startup costa 5 ms
invece di ~15. Il margine a freddo non è 1,5×, è **negativo**.

Tutti e 33 gli eventi sono `ok`: **nessun Error 1102**, nemmeno a 18 ms. Le due spiegazioni — la
flessibilità che i docs concedono a chi sfora «**infrequently**», o un account temporaneo non su Free —
**non sono distinguibili da qui**, e la prima è quella che inquieta: a 1-2 invocazioni a settimana
**ogni invocazione è fredda**, quindi non sforeremmo «di rado», sforeremmo *sempre*. È l'unico numero
della mappa che può riaprire il [06](06-hosting-a-costo-zero.md), e va osservato su Free vero →
[19](19-verifica-account-reale.md).

### 3. `preview_urls: false`: il test giusto, inconcludente per costruzione

Il ticket chiedeva di verificare **l'effetto**, non la sintassi, quindi il test è stato costruito come
coppia: un gemello con `preview_urls: true`. Entrambe le URL versionate
(`<VERSION_PREFIX>-<WORKER>.<SUB>.workers.dev`, formato confermato dai docs) tornano **1042** —
identiche. Sull'account temporaneo le preview URL **non sono provviste in nessuno dei due casi**:
potere discriminante zero, e il `false` non è verificato. Da rifare sull'account reale
→ [19](19-verifica-account-reale.md). Dai docs, un dato che rende il `false` esplicito **necessario e
non decorativo**: omesso, `preview_urls` **eredita `workers_dev`**, cioè `true` nel nostro caso.

### 4. Cosa resta, e perché non è un fallimento del ticket

Non osservati: **URL definitiva** sull'account monouso, `preview_urls` con potere discriminante, e la
**prima chiamata a freddo dal telefono** dentro Claude. Tutti e tre richiedono un `wrangler login` che
solo l'utente può fare, più l'iPhone: sono il [19](19-verifica-account-reale.md), che è bloccato
dall'utente e non dalla tecnica. Il ticket 18 ha però chiuso ciò per cui esisteva — il cancello di
startup — e ha **prodotto la domanda giusta** al posto di quella che si era proposto: non «quanto
margine abbiamo sui 10 ms» ma «**il tetto dei 10 ms viene applicato all'isolate freddo, che per noi è
la norma?**».
