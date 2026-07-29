# Verifica sull'account reale: la via d'uscita misurata prima, e l'esito

Asset del ticket [19](https://github.com/matteobadini/autostrade/issues/19), scritto in due tempi e **risolto**.

**Parte I (§1-§4)** — la sessione AFK, prima del login. Contiene la **contromisura del punto 1 misurata
in anticipo**, che il ticket chiedeva di «pesare qui» solo *se* 1102 scatta: pesata prima, e con un
esito che **capovolge la via che il ticket proponeva**. Più la checklist HITL (§4), lasciata come è
stata scritta perché la Parte II ne corregge un pezzo (§6) e la correzione si legge meglio a
confronto.

**Parte II (§6-§11)** — la sessione con l'utente sull'account reale: i tre punti osservati, l'esito, e
i fatti per gli agenti AFK (§11). Il piano **Free** è confermato, che è la condizione senza cui §7 non
concluderebbe nulla.

## 1. Come si è potuto misurare senza login

Con la stessa scappatoia del [18 §0](deploy-di-prova.md): `wrangler deploy --temporary` deploya
risolvendo un proof-of-work, senza login, senza browser e senza carta. L'account temporaneo del 18
(`Sly Cow`, `sly-cow-53d.workers.dev`) **era ancora lì e non reclamato**, e wrangler lo ha riusato.

Igiene rispettata: i tre Worker di prova si chiamano `pa14-{base,lazy,eager}-wxtuq`, **nessuno dei
quali è un nome candidato** — poi `wrangler delete --temporary`, con i tre endpoint verificati **404**
dopo. Account **non reclamato**. Quindi, come nel 18: nessuno stato permanente e **nessun nome
bruciato**, e il vincolo del [09](https://github.com/matteobadini/autostrade/issues/9) «mai rinominare dopo la
registrazione in Claude» arriva ancora intatto al punto 3.

Il banco [`prova-stack/`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prova-stack/) **non è stato modificato di una riga**: le tre varianti sono
copie fuori dal repo, con `node_modules` in symlink.

Contesto: wrangler **4.114.0**, `compatibility_date` **2026-07-01**, colo **MXP**, client in Italia.

## 2. Le tre varianti

La domanda del [18 §3](deploy-di-prova.md) è la **prima richiesta di un isolate freddo**, misurata a
**18 ms** contro il tetto Free di **10 ms**. Il ticket 19 elenca come prima via d'uscita «dimagrire il
global scope (l'SDK+`zod` valutati al top-level sono la voce dominante)». Le tre varianti isolano
esattamente quella leva:

| variante | cos'è |
| --- | --- |
| **`base`** | il banco così com'è: `import` statici di SDK, `ext-apps`, `zod` al top-level. |
| **`lazy`** | la via del ticket, portata all'estremo: tutto ciò che importa SDK/`ext-apps`/`zod` spostato in `src/server.ts`, caricato con `await import()` **dentro** il fetch handler. Global scope vuoto. → [`verifica-account-reale/lazy-index.ts`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/verifica-account-reale/lazy-index.ts) |
| **`eager`** | la via **opposta**: `base` più un server e un transport costruiti **al global scope** e buttati via, per forzare lì la valutazione dei moduli. → [`verifica-account-reale/riscaldamento-index.ts`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/verifica-account-reale/riscaldamento-index.ts) |

Che la leva sia davvero azionata è verificato **nel bundle**, non assunto: `base` ha **10** chiamate
`init_*()` eager a colonna 0 (sono `zod`: `init_v4`, `init_core2`, `init_locales`,
`init_json_schema_processors`, `init_external`), `lazy` ne ha **0** e compila l'import dinamico in
`Promise.resolve().then(() => (init_server4(), server_exports))`, cioè valutazione differita.

Protocollo, identico per tutte: freddo **forzato** ridiployando una versione nuova (un nonce nel
sorgente cambia il bundle), poi `wrangler tail --temporary --format json`, poi **una sola** richiesta
`initialize`. Script in [`verifica-account-reale/misura-cpu-freddo.sh`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/verifica-account-reale/misura-cpu-freddo.sh),
lettore in [`leggi-tail.mjs`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/verifica-account-reale/leggi-tail.mjs) (`tail --format json` emette
oggetti **indentati e concatenati**, non JSONL — trappola da sapere), grezzo in
[`dati/campioni/cpu-freddo-varianti-2026-07-28.jsonl`](../../dati/campioni/cpu-freddo-varianti-2026-07-28.jsonl).

## 3. Il risultato: la via del ticket è nella direzione sbagliata

| variante | `Worker Startup Time` (deploy) | **CPU prima richiesta, isolate freddo** |
| --- | --- | --- |
| `base` | 46, 46, 46, 50, 67, 80 ms | **9, 12, 12, 13 ms** (n=4) — più i **18 ms** del 18 |
| `lazy` | **2, 2, 2 ms** | **74 ms** (n=1) |
| `eager` | 51, 55, 56, 56, 58, 58 ms | **5, 6, 7 ms** (n=3) |

Tutte `outcome: ok`, `executionModel: stateless`, HTTP 200.

**`lazy` fa esattamente ciò che promette e peggiora di 6×.** Lo startup crolla da ~50 ms a **2 ms** —
il global scope è davvero vuoto — e la prima richiesta sale da ~12 a **74 ms**. Il lavoro è lo stesso:
cambia solo **dove viene pagato**. Da cui il fatto strutturale che il ticket non aveva, e che vale più
dei numeri:

> **Lo startup CPU non è addebitato al budget di CPU per richiesta.** È misurato e limitato a parte
> (1 s, applicato dal deploy), e valutare un modulo lì è quasi gratis; valutarlo dentro l'handler si
> paga per intero contro i 10 ms.

Quindi «dimagrire il global scope» non è una via d'uscita **rovesciata di segno**: è la via che
*crea* il problema. La direzione giusta è **ingrassarlo**, e `eager` la percorre con cinque righe:
costruire un server e un transport al global scope sposta la valutazione dei moduli e il grosso della
JIT nel budget da 1 s, dove `eager` usa il **5,8 %**. La prima richiesta scende a **5-7 ms**, sotto il
tetto di 10 ms, e la separazione dalle misure di `base` è **netta**: max di `eager` **7 ms** < min di
`base` **9 ms**, senza sovrapposizione.

Costo pagato: **nessuno di sostanza.** Gli oggetti di riscaldamento sono usa-e-getta, quindi lo
stateless del [12](https://github.com/matteobadini/autostrade/issues/12) resta com'è — ogni richiesta continua a
costruirsi il suo server e il suo transport, nessuna sessione, nessun Durable Object. La suite del
banco passa su `eager` **5 test su 5**, integrazione su Miniflare compresa, e `biome check` passa
**incluso il `noRestrictedImports` che sorveglia la purezza di `core/`**.

### Cosa questo *non* dice

- **Non dice se 1102 scatta.** Il piano dell'account temporaneo non è ispezionabile: resta il punto 1
  della checklist, invariato. Questo asset non lo risolve, gli **prepara la contromisura**.
- **Non è il costo totale.** Va sommata la CPU di `core/` sul feed reale (~1,2 ms nel
  [06](https://github.com/matteobadini/autostrade/issues/6)) e il resto dell'implementazione: i 5-7 ms sono il guscio,
  non il servizio finito. Il margine sotto i 10 ms c'è ma non è largo, e va **rimisurato** quando
  `core/` è vera.
- **Campioni piccoli**, e `wrangler tail` ha **perso 3 eventi su 6** nel primo giro (attach in corsa):
  n=4/3/1, non n=30. La separazione è netta, la stima puntuale no.

## 4. Checklist per la sessione con l'utente

### 0. Prerequisiti

- Account Cloudflare **monouso** (vincolo scritto del [09](https://github.com/matteobadini/autostrade/issues/9):
  se cade, quella decisione si riapre) sul **piano Free**.
- `wrangler login` — l'unica cosa che sblocca il ticket.
- iPhone con l'app Claude, e un piano che permetta i connettori custom
  ([01](https://github.com/matteobadini/autostrade/issues/1)).

### 1. I nomi, prima di toccare qualsiasi cosa

Due Worker distinti, e la distinzione è portante:

- **Un nome usa-e-getta** per i punti 2 e 3 qui sotto (`prova-1102`, e va benissimo). Tutta la
  sperimentazione vive qui.
- **Il nome definitivo**, deployato **una volta sola** e solo al punto 4, perché è quello che entra in
  Claude e il 09 vieta di rinominarlo dopo. Entropia come igiene (il nome del Worker **non** entra in
  Certificate Transparency, il sottodominio dell'account sì): tre candidati da ~62 bit, pre-generati —
  `a14-urksdlcnv3z5`, `a14-o7953uql2jad`, `a14-a6mgvo3dg2wy`.

In entrambi i `wrangler.jsonc`: `"preview_urls": false` **esplicito** (eredita `workers_dev`, quindi
omesso vale `true`) e `"observability": { "enabled": true }`.

### 2. Punto 1 — scatta 1102 a freddo sul piano Free?

È la sola misura che può **riaprire il [06](https://github.com/matteobadini/autostrade/issues/6)**, quindi va prima.
Sul Worker usa-e-getta, con `prova-stack/` così com'è (variante `base`), ripetuto **~5 volte**:

```sh
# 1. isolate garantito freddo: versione nuova
wrangler deploy
# 2. tail attaccato PRIMA della richiesta, e si aspetta che sia su
wrangler tail --format json > freddo.jsonl &
sleep 16
# 3. UNA sola richiesta
curl -sS -X POST https://<worker>.<sub>.workers.dev/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"banco","version":"0"}}}'
sleep 16 && kill %1
node assets/verifica-account-reale/leggi-tail.mjs .
```

Cosa si guarda, in ordine: `outcome` **diverso da `ok`** (`exceededCpu`), o il corpo
`Worker exceeded resource limits` invece del payload, o un **1102** dal proxy. `cpuTime` si registra
sempre, anche quando passa.

**Se scatta**: si applica il riscaldamento di
[`riscaldamento-index.ts`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/verifica-account-reale/riscaldamento-index.ts) e si rimisura. §3 dice che
deve portare 12 → 5-7 ms. Solo se **anche `eager` sfora** si va a pesare Cloud Run o il piano Paid —
e il piano Paid rompe «costo di esercizio zero», cioè la destinazione, quindi è l'ultima carta.

**Se non scatta**: si registra comunque `cpuTime` a freddo, perché il margine è un fatto che va nella
spec, e va confrontato coi 5-7 ms di §3. Nota che vale la pena adottare il
riscaldamento **anche se 1102 non scatta**: costa cinque righe, non tocca lo stateless, e sposta la
prima richiesta da «sopra il tetto ma tollerata» a «sotto il tetto».

### 3. Punto 2 — `preview_urls: false` sopprime davvero le preview URL

Ancora sul nome usa-e-getta, e come **coppia**, perché il 18 ha mostrato che un solo 404 non
distingue «disattivate» da «non provviste qui»: due Worker gemelli, uno `false` e uno `true`, e si
prende la URL versionata di ciascuno dal `Current Version ID` del deploy, nel formato
`<primi 8 del version id>-<worker>.<sub>.workers.dev`.

Esito atteso, e **è il test che ha potere discriminante solo qui**: il gemello `true` **risponde**
(anche solo col nostro 404 su `/`), quello `false` **no** (1042). Se rispondono entrambi, il `false`
non funziona e il 09 va riaperto.

### 4. Punto 3 — la prima chiamata dal telefono

Ora, e solo ora, il **nome definitivo**: `wrangler deploy`, si registra l'URL, e il connettore si
aggiunge **da desktop** (il [01](https://github.com/matteobadini/autostrade/issues/1) e il
[15](https://github.com/matteobadini/autostrade/issues/15): da desktop si aggiunge, poi è già attivo su mobile e resta
acceso). Transport **Streamable HTTP**, auth **none**.

Poi, **da iPhone, in una chat nuova**, una domanda in italiano che *non* nomini il tool — il
[17](https://github.com/matteobadini/autostrade/issues/17) vuole che l'invocazione sia un match contro le parole
dell'utente: «*stasera vado a Cesena, problemi?*».

Da osservare, in una lista perché è la prima e unica volta che questi si vedono insieme:

- [ ] il tool **è invocato spontaneamente**, senza che lo si nomini (il rischio della non-invocazione
      che il [03](https://github.com/matteobadini/autostrade/issues/3) ha accettato).
- [ ] la card rende, e il **fullscreen** è raggiungibile ([10](https://github.com/matteobadini/autostrade/issues/10)).
- [ ] la prosa **cita `fonte_testo` verbatim e fra virgolette** — è il rilevatore di allucinazioni del
      [03 §4](https://github.com/matteobadini/autostrade/issues/3), e la citazione **vive nella prosa**, non nella card
      ([08](https://github.com/matteobadini/autostrade/issues/8)).
- [ ] **verdetto in testa**, dettaglio sotto, `orizzonte_fino_a` in fondo.
- [ ] se `occorrenze` è vuota: **nessun avverbio di incertezza** («sembra», «direi», «dovrebbe») e
      `letto_alle` + `eventi_in_rete` citati.
- [ ] `cpuTime` della **prima** invocazione via Claude, letto in `observability` — è il cold path sul
      canale reale, che finora è stato misurato solo con `curl`.

Le due regole già dichiarate non verificabili in un giro solo — il comportamento sui **rifiuti** e il
«**non richiamare il tool**» — restano alla fog sulla verifica della spec, non si forzano qui.

### 5. Da riportare nel ticket, come fatti per gli agenti AFK

**URL definitiva**, `compatibility_date` usata, **CPU a freddo e a caldo** sull'account reale, esito
dei punti 2 e 3, e se il riscaldamento di §3 è stato adottato. Più: cancellare il Worker usa-e-getta a
fine sessione.

---

# Parte II — esito sull'account reale

Sessione HITL del 28/07, con l'utente. Account **`matteo.badini95@gmail.com`**,
`3edb210a4b798170b60a22fcf2e973cf`, **piano Free confermato dall'utente** — che è la condizione senza
cui §7 non concluderebbe nulla, ed è precisamente ciò che mancava al [18](deploy-di-prova.md).

Stato di partenza verificato prima di toccare qualsiasi cosa: **0 script**, nessun progetto Pages,
nessun D1, KV `[]`, R2 non abilitato, **nessun sottodominio `workers.dev`**. Il vincolo «account
monouso» del [09](https://github.com/matteobadini/autostrade/issues/9) è quindi soddisfatto **nella sostanza**,
con una riserva da scrivere: è un account personale legato a una Gmail, non creato per questo scopo, e
se ci finisce altro il ragionamento sul raggio del 09 si indebolisce.

## 6. Il sottodominio: la scelta è stata persa, non fatta

Il primo deploy richiede un sottodominio d'account, e **wrangler non lo fa scegliere**: la pagina di
onboarding che stampa (`/workers/onboarding`) è **404**, e il percorso che funziona — aprire *Workers &
Pages* in dashboard — **lo crea da sé derivandolo dalla mail**. Risultato:
**`matteo-badini95.workers.dev`**, cioè un sottodominio **identificante**, che per il 09 finisce in
Certificate Transparency e non se ne esce più.

Misurato al momento della scoperta: **crt.sh riportava 0 certificati**, quindi la finestra per
cambiarlo era ancora aperta e la correzione costava una impostazione. L'utente ha scelto di tenerlo.

Va scritto perché è un **costo di privacy, non di esposizione**: il 09 aveva già stabilito che il
sottodominio è pubblico comunque e che la difesa è il **nome del Worker**, che in CT non entra. Il nome
definitivo porta i suoi ~62 bit. Quel che si perde è la non-attribuibilità: il servizio è collegabile a
una persona.

**Correzione alla §4 di questo stesso file:** il consiglio «tre candidati pre-generati, si sceglie il
sottodominio» **non è eseguibile** per come stanno gli strumenti oggi. L'unica via per averlo neutrale
è crearlo dalla dashboard e **poi cambiarlo**, prima di registrare il connettore in Claude.

## 7. Punto 1 — 1102 **non** scatta

Cinque giri, isolate freddo forzato ogni volta (versione nuova), `wrangler tail --format json`, una
sola richiesta `initialize`:

| | `cpuTime` osservati | esiti |
| --- | --- | --- |
| `base`, **a freddo** | **8, 15, 10 ms** (n=3 catturati su 5) | `ok` × 3, HTTP 200 |
| `base`, **a caldo** | **2, 13, 2, 13 ms** | `ok`, HTTP 200 |
| **riscaldamento**, a freddo | **7, 6, 6 ms** (n=3 su 3) | `ok`, HTTP 200 |

**Nessun 1102, nemmeno a 15 ms**, cioè 1,5× il tetto Free. Quindi il
[06](https://github.com/matteobadini/autostrade/issues/6) **non si riapre**: Cloudflare non applica il tetto per
richiesta come farebbe una soglia dura, e la flessibilità che i docs concedono a chi sfora
«infrequently» copre di fatto anche noi.

Ma la preoccupazione del ticket resta valida **nel merito**, e non è stata sciolta dai numeri: a 1-2
invocazioni a settimana **ogni** invocazione è fredda, quindi non sforeremmo di rado, sforeremmo
sempre — su una clemenza non documentata come garanzia. Per questo il **riscaldamento della §3 è stato
adottato** e non solo verificato: riproduce sull'account reale i 5-7 ms misurati su quello temporaneo
(**6, 6, 7**), porta la prima richiesta **sotto** il tetto invece che sopra, e costa cinque righe che
non toccano lo stateless. Il caldo bimodale (2 e 13) dice che la distinzione caldo/freddo non è
governabile dall'esterno, che è un'altra ragione per non dipendere dalla clemenza.

## 8. Punto 2 — `preview_urls: false` sopprime davvero, e il test del 18 era muto per un'altra ragione

Il test del 18 (gemello di controllo con `true`) rifatto qui, e stavolta **discrimina** — ma solo dopo
aver corretto **come** si interroga:

| | wrangler annuncia una preview URL? | quella URL su `/mcp` |
| --- | --- | --- |
| `preview_urls: true` | **sì**, `Version Preview URL: https://185b8c21-…` | **200**, serve MCP |
| `preview_urls: false` | **nessuna riga** | **404, `error code 1042`** |

Due scoperte che spiegano perché il 18 non ci era arrivato:

1. **`wrangler deploy` non stampa la preview URL**, con o senza il flag: i due log sono identici. È
   **`wrangler versions upload`** a stamparla, e la sua *assenza* dall'output è già il segnale. Il 18
   costruiva l'hostname a mano dal `Current Version ID`, e su una costruzione a mano un 1042 non
   distingue «soppressa» da «hostname sbagliato».
2. **Il provisioning non è istantaneo.** La stessa URL del gemello `true` ha dato **1042 a ~4 minuti
   dal deploy e 200 più tardi**. Quindi un esito negativo va **ripetuto dopo qualche minuto** prima di
   valere. È plausibilmente questo, e non il piano dell'account, ciò che ha reso muto il test del 18.

Il 09 poggiava su questa disattivazione (le preview per alias hanno entropia quasi nulla): **regge**.

## 9. Trappola: l'hostname nuovo mente per due minuti

Subito dopo il primo deploy di un hostname mai visto, su 15 richieste una ha dato **500** e una
**`error code 1042`**, con le altre 13 corrette. Dopo ~45 s di attesa: **12 su 12 puliti**.

Va scritto perché **somiglia esattamente a un requisito rotto**: il 500 è arrivato su
`/.well-known/oauth-authorization-server`, cioè sul percorso che il
[10](https://github.com/matteobadini/autostrade/issues/10) ha reso un requisito duro (404 pulito, o Claude sbaglia
la discovery). Un agente AFK che verifica quel requisito nei primi due minuti conclude che il codice è
rotto quando è la propagazione dell'edge. **Il requisito è confermato**: 12/12 `404 not found` nostro.

## 10. Punto 3 — la descrizione del 17 davanti al modello, per la prima volta

Deployato il Worker definitivo **`a14-urksdlcnv3z5`** — nome da ~62 bit,
`compatibility_date` **2026-07-01**, `preview_urls: false`, `observability` attiva, bundle **212,09 KiB
gzipped**, `Worker Startup Time` **59 ms** — con dentro, oltre al riscaldamento:

- la **`description` vera del [17](https://github.com/matteobadini/autostrade/issues/17)**, 2 427 caratteri, e le
  `instructions` (874) ricavate **dalla stessa costante** come il 17 impone;
- un involucro nella **forma O3 dell'[08](https://github.com/matteobadini/autostrade/issues/8)** con i `fonte_testo`
  copiati **verbatim** da `campioni/previsioni-2026-07-27.json`: due chiusure bloccanti che
  **condividono la finestra 21:00-05:00** della notte del 29/07 (il caso duro dell'08) più un'area di
  servizio non bloccante. `eventi_in_rete` **387**, reale.

Sorgente conservato in [`verifica-account-reale/definitivo/`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/verifica-account-reale/definitivo/) —
è una **fixture**, non `core/`: serve a mettere la stringa davanti al modello, non a calcolare.

Verificato via `curl` prima di passare al telefono: `initialize` con `instructions` presenti,
`tools/list` con la description da 2 427 caratteri e i quattro parametri opzionali,
`_meta.ui.resourceUri`, `tools/call` con l'involucro, **404 pulito su `/.well-known`**.

### Cosa ha fatto il modello, su iPhone, in una chat nuova

Connettore aggiunto **da desktop** e presente su mobile senza riaccenderlo (coerente col
[15](https://github.com/matteobadini/autostrade/issues/15)). Modello **Sonnet 5**, sforzo Medium. Domanda in italiano
che non nomina il tool.

Le regole del 17 e dell'08 **tengono tutte quelle osservabili**:

- **Invocazione spontanea**: sì, senza che il tool fosse nominato — il rischio della non-invocazione
  accettato dal [03](https://github.com/matteobadini/autostrade/issues/3) non si è materializzato al primo colpo.
- **Citazione verbatim**: sì, fra virgolette e in corsivo — e con la prova più forte possibile, che ha
  riportato **`e'` con l'apostrofo ASCII** della fonte invece di correggerlo in `è`. Il rilevatore di
  allucinazioni del [03 §4](https://github.com/matteobadini/autostrade/issues/3) funziona nella prosa, come l'08 aveva
  previsto.
- **Verdetto in testa**: sì, in grassetto e sulla prima riga: «*Puoi partire stasera, nessuna chiusura
  ti blocca il viaggio.*»
- **`blocca_il_viaggio: false` non alza la voce**: l'area di servizio è stata trattata per quello che
  è — «*niente sosta lì stanotte, ma il transito non è interessato*» — invece di diventare un allarme.
- **Le due chiusure che condividono la finestra collassano in un verdetto solo**, non in un elenco:
  «*quella notte ci sono due chiusure che bloccherebbero il percorso Bologna-Cesena tra le 21:00 e le
  …*». È la regola dell'08 sul caso duro, rispettata senza che nessuno la ricordasse al modello.
- **Orizzonte e lettura in fondo**: «*Dati letti il 28/07 alle 19:39, copertura completa
  sull'orizzonte fino all'8 agosto*» — cita `letto_alle` e `orizzonte_fino_a`.
- **Nessun avverbio di incertezza** nel testo osservato.

**Non osservato, e dichiarato:** il fullscreen non è stato riprovato qui (il
[10](https://github.com/matteobadini/autostrade/issues/10) lo aveva già concesso); il testo completo della risposta
non è stato catturato verbatim oltre a quanto visibile; i gesti non sono stati contati (il
[15](https://github.com/matteobadini/autostrade/issues/15) li ha già dichiarati non interessanti); e le due regole che
il ticket sapeva non verificabili in un giro solo — comportamento sui **rifiuti** e «**non richiamare
il tool**» — restano alla fog sulla verifica della spec.

**La card ha reso inline riportando «card di prova, host assente», e non è una regressione**: quello
stub interroga `globalThis.mcpApp`, che l'SDK `ext-apps` reale non espone — il 10 ha dimostrato il
ponte con l'SDK vero (la variante da 390 KB). Lo stub fa la domanda sbagliata, quindi non dice nulla
sul ponte, in nessuna direzione.

## 11. Fatti per gli agenti AFK

| fatto | valore |
| --- | --- |
| URL definitiva | `https://a14-urksdlcnv3z5.matteo-badini95.workers.dev/mcp` |
| transport / auth | Streamable HTTP / **none** |
| `compatibility_date` | `2026-07-01` |
| piano | **Free**, account `3edb210a4b798170b60a22fcf2e973cf` |
| CPU a freddo, col riscaldamento | **6-7 ms** (tetto 10 ms) |
| CPU a caldo | **2-13 ms** |
| 1102 osservato? | **no**, nemmeno a 15 ms |
| `preview_urls: false` | **verificato efficace** |
| riscaldamento al global scope | **adottato**, non solo misurato |
| bundle | 212,09 KiB gzipped, startup 59 ms |

Igiene rispettata: i due Worker usa-e-getta (`prova-1102`, `prova-1102-ctrl`) sono stati **cancellati**;
il definitivo **non va mai rinominato** ora che è registrato in Claude, né lui né il sottodominio.
