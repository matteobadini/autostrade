# Quale canale primario: connettore Claude, App ChatGPT, o bot

Type: grilling
Status: resolved
Blocked by: 01

## Question

Alla luce di cosa le piattaforme permettono davvero, si decide il canale primario della spec — e quanto la spec deve restare neutrale rispetto al canale.

Da chiudere:

- **Quale canale è il primario**: connettore MCP su Claude (dove l'utente ha la subscription), App/GPT su ChatGPT (dove è su free tier), o il ritorno al piano originale di un bot Telegram con LLM via API.
- **Se il ribaltamento architetturale regge.** L'ipotesi era che usare un LLM già in tasca elimini insieme il costo dell'API, l'hosting del bot e il layer di comprensione del linguaggio. Se la ricerca dice che i connettori personali non funzionano da mobile, o richiedono un piano che l'utente non ha, l'ipotesi cade e Telegram torna in gioco — con la conseguenza di dover ridiscutere comprensione del linguaggio e costo dell'inferenza.
- **Quanto neutrale deve essere il servizio dati.** La raccomandazione in charting era: neutrale dove è gratis, senza astrazioni inventate per canali ipotetici. Va deciso dove cade concretamente il confine.
- **I rischi accettati del canale scelto.** In particolare, con un LLM come canale: il modello decide se invocare lo strumento e quanto ragionare, quindi la latenza è variabile e l'invocazione non è garantita. Va deciso se è tollerabile contro il budget di ~10 secondi, e cosa si fa se non lo è.

## Answer

### 1. Canale: connettore MCP custom su Claude, **unico**, non "primario"

Il ribaltamento architetturale regge. La ricerca 01 ha verificato che con i piani posseduti esiste un solo percorso che rispetti il vincolo mobile, e quello si prende: **server MCP remoto proprio, Streamable HTTP, authless, aggiunto una volta da claude.ai o Claude Desktop, usato dall'app iOS/Android**.

Non è "primario tra tanti": è l'unico canale della spec. La dipendenza da un prodotto di consumo — nessuno SLA, nessuna deprecation policy, il servizio muore se muore la subscription — è **accettata consapevolmente**, per una ragione precisa: il *costo di uscita* è basso. Se Anthropic chiude la porta si perde il canale, non il lavoro. La fatica vera (la `GET` sul JSON ASPI, la normalizzazione, il filtro sulla tratta) sopravvive intatta a un cambio di canale.

La subscription Claude è aziendale e già pagata per altri motivi, quindi il costo marginale è zero — ed è l'unica configurazione che dà **linguaggio naturale e costo zero insieme** (vedi il dilemma al punto 3).

### 2. Neutralità del canale: **libreria pura + guscio sottile**, nessuna astrazione

Il servizio è un **servizio di dominio**, non un wrapper generico su ASPI. L'unità è la domanda dell'utente («la mia tratta è toccata?»), non il dato grezzo: l'intelligenza — ordine dei caselli, `c_dir`, `indisponibilita[]` — sta dentro e non esce mai. Il wrapper generico è stato scartato perché è genericità *non* gratuita: paga superficie e casi limite oggi per un riuso che sarebbe comunque mediato dalla stessa libreria, e sposta il ragionamento nel canale, cioè nella parte che non sopravvive.

**La neutralità si ottiene non astraendo.** Nessuna interfaccia `Channel`, nessun adapter, nessun provider pluggabile. Il ragionamento che chiude la questione: il secondo canale ipotizzato non è "un altro Telegram" ma un'app nativa con UI arbitraria — la cosa più lontana possibile da un tool MCP. Qualunque astrazione scritta oggi sarebbe modellata sul canale sbagliato e verrebbe buttata comunque.

Al suo posto, un vincolo strutturale che va nella spec:

> Il progetto ha una **`core/` pura** — fetch, parse, normalizza, filtra, restituisce oggetti — e un **guscio MCP sottile** che la espone come uno o due tool.
> Regola di verifica meccanica: **`core/` non importa mai l'SDK MCP e non produce mai testo destinato a una chat.**

Corollario che vincola il ticket 08: se `core/` non produce prosa, il verdetto in linguaggio naturale lo compone per forza il modello.

**Un solo deployable, niente monorepo.** Un `core/` importato dal guscio dà la stessa identica linea di separazione di due workspace, verificabile con la stessa regola, a costo zero. Il monorepo si ripaga quando esiste un secondo deployable; il secondo deployable sarebbe l'app nativa, che è fuori scope.

### 3. Fuori scope: l'app nativa

Emersa durante il grilling come visione (monorepo a tre pezzi, app Expo con chat generativa tipo v0, notifiche push, gestione dei rimborsi ASPI per ritardi oltre i 60 minuti). **Ruled out of scope**, con l'accordo esplicito dell'utente. Le ragioni, in ordine di peso:

- **Un'app non installata è più frizione, non meno.** Il valore del canale Claude non è Claude: è che è già sulla home screen perché usato ogni giorno per altro. Un'app monofunzione aperta 1-2 volte a settimana finisce sepolta. Il canale "già in tasca" è la parte portante dell'idea.
- **Riporta dentro il costo che il ribaltamento aveva eliminato.** Dilemma senza terza via: *con* LLM proprio si pagano i token e — più grave — il server smette di poter essere authless perché custodisce una chiave che vale soldi, il che trascina il ticket 09 verso OAuth; *senza* LLM si perde la premessa «il linguaggio naturale è un requisito, incluso comporre una risposta ragionata».
- **La distribuzione a sé stessi costa più del progetto**: TestFlight con build che scadono a 90 giorni, o 99 $/anno di Apple Developer Program più review, contro il vincolo "costo di esercizio zero".
- **L'interfaccia generativa esiste già gratis**: la ricerca 01 ha verificato MCP Apps su Claude mobile (inline card, carousel, fullscreen, WebView nativa, variabili di stile del host). Lo stesso mestiere senza App Store e senza LLM da pagare — ed è esattamente ciò che il ticket 08 può decidere di usare.

Il posto giusto per l'app è **dopo** due mesi d'uso reale, che rispondono a una domanda oggi non rispondibile: il bisogno regge, e la UI in Claude basta o sta stretta. In quel caso l'app importa la stessa `core/` e parte da metà strada.

### 4. Rischi accettati

**Latenza variabile — accettata senza mitigazioni.** Il servizio è veloce e lo si sa già (una `GET` su 80 KB gzipped più un `filter`, contro 300 s di timeout concesso); la variabilità è tutta nel modello, ~5-15 s per un turno con una tool call. Il metro delle Notes sono i 60-90 secondi e i 6-7 gesti di oggi: anche il caso lento li batte largamente. I «~10 secondi» sono un bersaglio, non uno SLA.

**Non-invocazione del tool — rischio accettato, non progettato contro.** Il modello può rispondere sui cantieri dell'A14 inventandoseli, con tono sicuro. Decisione dell'utente, e la ragione è buona: *questo rischio esiste con qualunque connettore*, è ambientale al canale e non è un difetto introdotto da questa spec. **Nessun Project Claude dedicato** — struttura non necessaria, esplicitamente rifiutata.

Restano solo le due mitigazioni che non sono struttura:

- **La descrizione del tool è un artefatto di spec**, scritta parola per parola nel documento e non lasciata all'agente implementatore. È l'unico timone sull'invocazione, e va comunque scritta.
- **La citazione verbatim di `t_des_it` diventa il rilevatore di allucinazioni.** La premessa «la risposta cita sempre il cantiere grezzo» smette di essere una cortesia: se la risposta non porta con sé il testo grezzo della fonte, il tool non è stato chiamato — e si vede a colpo d'occhio.

**Connettore da riabilitare a ogni conversazione — da verificare.** La ricerca 01 ha rilevato che i connettori si accendono dal `+` → Connectors *per conversazione*. Se fosse vero a ogni apertura, mangerebbe metà del vantaggio in gesti. È un fatto di prodotto che si chiude guardando, e per accordo è stato **agganciato al ticket 10**, che è già una sessione col telefono in mano, invece di diventare un ticket proprio.
