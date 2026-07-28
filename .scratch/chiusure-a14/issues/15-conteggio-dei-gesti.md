# Quanti gesti servono davvero, dall'app chiusa alla risposta

Type: task
Status: resolved
Blocked by: 10

## Question

Le Notes della mappa mettono un numero al centro di tutto: oggi la risposta costa **~60-90 secondi e 6-7 gesti** attraverso il sito ASPI, e il target è **~10 secondi in un'app già aperta**. Ogni decisione va giudicata contro quel metro — ma **il metro del canale scelto non è mai stato misurato**.

[Verifica sul telefono della UI interattiva](10-verifica-ui-su-telefono.md) ha chiuso il rendering (sì, la card rende su iOS) ma ha lasciato scoperto proprio il punto 6 della sua checklist. La domanda sopravvive intera, in due parti:

1. **Quanti tocchi**, dall'app Claude chiusa alla risposta sullo schermo, su una **conversazione nuova**? Da confrontare con i 6-7 di oggi.
2. **Il connettore va riabilitato a ogni conversazione?** La [ricerca 01](01-capacita-piattaforme-conversazionali.md) ha rilevato che i connettori si accendono dal `+` → Connectors *per conversazione*. Se fosse così a ogni apertura, mangerebbe metà del vantaggio in gesti su cui poggia l'intera premessa della frizione.

Conta perché è l'unica verifica che può **smentire la scelta del canale** fatta in [Quale canale primario](03-canale-primario.md). Se la risposta è "8 tocchi e devi riaccendere il connettore ogni volta", il servizio funziona e non risolve il problema per cui esiste — e la decisione va riaperta, non aggirata. Sapere che rende bene non serve a nulla se arrivarci costa più di oggi.

Non è una decisione: è lavoro manuale che ne può invalidare una. Si chiude contando.

Il banco di prova del [10](10-verifica-ui-su-telefono.md) basta e **potrebbe essere ancora registrato** su questo account: [`assets/prova-mcp-ui/`](../assets/prova-mcp-ui/), con `node build.mjs && node server.mjs` più un tunnel. Non serve il servizio vero — serve un connettore custom qualsiasi che risponda.

**Checklist:**

1. Chiudere del tutto l'app Claude sul telefono (non solo metterla in background).
2. Riaprirla e **contare ogni tocco** fino alla risposta del tool, su una conversazione **nuova**: apertura app, eventuale nuova conversazione, eventuale `+` → Connectors → toggle, scrittura o dettatura della domanda, invio, eventuale prompt di autorizzazione.
3. Annotare separatamente i tocchi **una-tantum** (il "Always allow" della prima volta) da quelli **ricorrenti**: solo i secondi entrano nel confronto con i 6-7 di oggi.
4. Cronometrare a parte il **tempo** dall'apertura alla risposta letta, per il confronto con i ~60-90 secondi.
5. Ripetere una seconda volta a distanza di qualche ora, per vedere se il connettore resta acceso o va riattivato.
6. Nel passaggio, il punto 5 rimasto aperto del [10](10-verifica-ui-su-telefono.md): la sezione "Request headers" (`static_headers`) è visibile nel dialog "Add custom connector" di questo account?

**Risposta attesa**: due numeri — tocchi ricorrenti e secondi — più un sì/no sulla riabilitazione per conversazione. Se i tocchi ricorrenti superano quelli di oggi, la risposta è un verdetto sul canale e va riportata come tale, non ammorbidita.

## Comments

**2026-07-28 — preparata la metà AFK; il conteggio resta da fare col telefono in mano.**
Il ticket resta `claimed`: nessuna cella è riempita, ma chi lo riprende non deve
preparare nulla. Scheda di raccolta in [`assets/conteggio-dei-gesti.md`](../assets/conteggio-dei-gesti.md).

Fatto senza telefono:

1. **Banco rimesso in piedi e verificato** — `node build.mjs` rigenera `card.html`
   (389,6 KB) e `card-min.html` (5,1 KB), `initialize` risponde in locale via `curl`.
   Il log del [10](10-verifica-ui-su-telefono.md) è identico riga per riga a
   [`assets/campioni/esito-ui-mobile-2026-07-28.jsonl`](../assets/campioni/esito-ui-mobile-2026-07-28.jsonl),
   quindi `esito.jsonl` è stato **azzerato**: la prossima corsa parte da un log pulito
   e le sessioni non si confondono con quelle di ieri.
2. **`cronometro.mjs`** — legge `esito.jsonl` (o un log archiviato passato come
   argomento), raggruppa in sessioni con stacco > 90 s e stampa la timeline con i
   delta. Serve a togliere dal cronometro a mano tutto il tratto che il server vede.
3. **Un numero già estratto dal log del 10, che nessuno aveva letto**: la sessione su
   iPhone dà **1,16 s** dal primo contatto col server a `tool_chiamato` e **3,83 s**
   alla card connessa. Il primo evento della sessione è l'istante subito dopo
   l'**invio** della domanda, non l'apertura dell'app — quindi il tratto mancante è
   solo *apertura → invio*, e sul target di ~10 s delle Notes restano **~6 s** per
   aprire l'app, aprire una conversazione nuova, scrivere e inviare.

Due scelte di metodo, che cambiano cosa il ticket potrà concludere:

- **Corsa B aggiunta, e separa le due domande.** La checklist del ticket prevede una
  ripetizione «a qualche ora di distanza» (punto 5), che però risponde alla
  *persistenza fra sessioni*, non alla domanda della parte 2 — «il connettore va
  riabilitato a ogni **conversazione**?». Quella si misura con una seconda
  conversazione nuova **subito dopo**, ad app già aperta. Che è anche il caso d'uso
  reale. Le due corse restano distinte: B risponde al ticket, C alla persistenza.
- **Aggiunta la corsa D, la baseline.** Il «6-7 gesti e 60-90 s» delle Notes è una
  stima di charting, mai contata. Il ticket chiede un confronto e prevede che il
  risultato possa **smentire la scelta del canale**: un verdetto misurato contro una
  stima ricordata non regge quel peso, quindi la baseline ASPI va contata sullo stesso
  telefono e con la stessa definizione di gesto. Costa ~90 s e rende il confronto
  difendibile.

Non fatto, e perché: **il tunnel**. Espone una porta locale su internet — in sessione
sul [10](10-verifica-ui-su-telefono.md) era già stato negato a un agente — e comunque
va tenuto su *durante* i tocchi sul telefono, che nessun agente può fare. Registrata
in scheda la trappola che ne deriva: l'URL ngrok cambia a ogni riavvio e un URL nuovo
obbliga a ri-registrare il connettore, il che fra B e C confonde «il connettore si è
spento» con «l'ho cancellato io».

## Answer

**Il connettore non va riabilitato: resta acceso.** Aggiunto da web, era **già
attivo su mobile** senza toccare nulla, e una **chat nuova lo usa** così com'è.
Osservato direttamente dall'utente sul proprio telefono, 2026-07-28.

È la risposta alla parte 2, ed è quella che contava: il ticket esisteva per la
possibilità di **smentire la scelta del canale** fatta in [Quale canale primario](03-canale-primario.md),
e lo scenario che l'avrebbe smentita era *«8 tocchi e devi riaccendere il connettore
ogni volta»*. La riaccensione per conversazione — rilevata come sospetto dalla
[ricerca 01](01-capacita-piattaforme-conversazionali.md), che aveva visto i connettori
accendersi dal `+` → Connectors *per conversazione* — **non esiste**. Il [03](03-canale-primario.md)
non si riapre.

Con la riaccensione fuori, i **gesti ricorrenti collassano nel percorso ordinario di
qualunque messaggio in chat**: aprire l'app, chat nuova, campo di testo, invio.
Nessun passo di configurazione, nessun menu, nessun toggle — cioè **nessun gesto che
il canale aggiunga di suo**. Il confronto con i 6-7 di oggi non ha più bisogno di un
conteggio esatto per essere deciso, perché non è più fra due numeri vicini: da un
lato navigare una UI ostile, dall'altro mandare un messaggio. La condizione di
verdetto negativo del ticket — *«se i tocchi ricorrenti superano quelli di oggi»* —
**non è soddisfatta**.

Detto con precisione su cosa è osservato e cosa no: **osservata** la persistenza del
connettore; **non contato** il numero esatto di tocchi, e **non cronometrati** i
secondi — l'utente li ha dichiarati non interessanti, quindi le corse **A/B/C/D**
della [scheda](../assets/conteggio-dei-gesti.md) non sono state eseguite come
protocollo. Chi in futuro volesse il numero esatto trova scheda e banco pronti; ma
non è un residuo che blocchi qualcosa, perché nessuna decisione della mappa dipende
dal quarto tocco.

**Il tratto macchina, invece, è misurato** — ricavato dal log del [10](10-verifica-ui-su-telefono.md)
con `assets/prova-mcp-ui/cronometro.mjs`, non da una corsa nuova: sulla sessione
iPhone, **1,16 s** dal primo contatto col server a `tool_chiamato` e **3,83 s** alla
card connessa. Poiché il primo evento della sessione cade **subito dopo l'invio**
(il [10](10-verifica-ui-su-telefono.md) ha già mostrato che gli handshake sono ~4-7 e
non uno, quindi il burst non segna l'apertura dell'app), il tratto *invio → risposta
sullo schermo* costa **~4 s** e lascia **~6 s** dei ~10 s delle Notes al tratto umano
*apertura → invio*. Il numero non è un vincolo raggiunto, è un budget: il [07](07-freschezza-dei-dati.md)
ha misurato che il `fetch()` verso ASPI aggiunge 0,23 s mediani, e i 2-8 s del modello
dominano comunque. Utile alla spec come **riferimento**, non come soglia da difendere.

### Punto 6: la sezione «Request headers» — la domanda muore senza decisione appesa

Non osservata, e **non va riportata avanti**: `static_headers` serve a mandare header
fissi a un server che li richieda, e il [09](09-superficie-pubblica-e-auth.md) ha
scelto **authless puro (`none`)**, respingendo esplicitamente ogni forma di segreto
condiviso e di allowlist. Nessun consumatore, quindi nessuna decisione dipende dalla
risposta. Chiusa come non pertinente, non come residuo — se un giorno il 09 si
riapre (il suo trigger è **un Error 1027 osservato**), la domanda torna insieme a lui.
