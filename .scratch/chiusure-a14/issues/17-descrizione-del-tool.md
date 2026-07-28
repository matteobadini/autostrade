# La descrizione del tool e le istruzioni al modello

Type: grilling
Status: resolved
Blocked by: 08

## Question

Il testo esatto della descrizione di `chiusure_sul_percorso`, e le istruzioni che governano come il modello compone la risposta. Da consegnare **parola per parola** nella spec.

Non è un dettaglio implementativo, ed è l'unico ticket della mappa il cui deliverable è *letteralmente* una stringa. Tre decisioni già prese lo rendono portante:

- Il [03 §4](03-canale-primario.md) accetta la **non-invocazione del tool** come rischio e nomina la descrizione come **l'unico timone** su di essa: nessun Project dedicato, nessuna struttura, solo questo testo.
- Il [08](08-forma-della-risposta.md) ha stabilito che **il verdetto in prosa lo compone il modello** — quindi la qualità della risposta *è* la qualità di queste istruzioni, non del payload.
- Il [14](14-tratte-non-collegabili.md) impone che la descrizione **dichiari** che il servizio può non saper collegare due caselli, o il modello comporrà una risposta sicura sopra un rifiuto.

Una **bozza completa esiste** — [§7 di `bozze-risposta.md`](../assets/prototipo-risposta/bozze-risposta.md) — e va usata come punto di partenza, non riscritta da zero. Ma non è approvata, ed è stata scritta *prima* che l'involucro O3 fosse deciso.

Da chiudere:

- **Rileggere la bozza parola per parola** con l'utente. È l'unico modo di chiudere questo ticket: non c'è niente da misurare, solo da decidere se il testo dice quello che deve.
- **Incorporare l'involucro O3.** La bozza descrive un payload di occorrenze; ora l'involucro porta anche la tratta risolta con `raggiungibile` e `prima_finestra_bloccante` per membro. Va deciso **quanto** di questo la descrizione deve spiegare: descrivere i campi al modello aiuta l'uso corretto ma allunga il testo, e un testo lungo è un testo che il modello pesa meno.
- **I tre rifiuti**, che il [11](11-fallimento-silenzioso.md) e il [14](14-tratte-non-collegabili.md) hanno reso distinti (fonte illeggibile · lettura non credibile · adiacenza ignota): come si nominano nella descrizione perché il modello riferisca il rifiuto invece di ripiegare su ciò che sa.
- **Le istruzioni sulla prosa**: verdetto in testa / dettaglio sotto / orizzonte in fondo, il **divieto di avverbi** sul caso «nessuna chiusura», e l'obbligo di citare `fonte_testo` verbatim — o `letto_alle` quando non c'è nulla da citare, che il [08 §5](08-forma-della-risposta.md) ha identificato come il buco del rilevatore di allucinazioni.
- **Dove vivono le istruzioni.** La descrizione del tool è il solo canale garantito, ma MCP ha anche `instructions` sul server e i testi per-resource. Va deciso cosa sta dove, sapendo che il [10](10-verifica-ui-su-telefono.md) ha misurato **sette `initialize` da quattro identità** per conversazione: non è detto che tutte leggano le stesse cose.
- **La lingua.** Il [10 §3](10-verifica-ui-su-telefono.md) ha trovato che `locale` dice `en-IT` e **non** va usato per decidere la lingua. Va deciso se la descrizione è in italiano o in inglese, e se impone la lingua della risposta.

**Risposta attesa**: il testo finale, in blocco, pronto da copiare nella spec — più una riga per ogni scelta non ovvia fatta scrivendolo.

## Answer

**Il testo definitivo è in [`assets/descrizione-del-tool.md`](../assets/descrizione-del-tool.md)** — §1 la
`description` (2 428 caratteri), §2 le `instructions` del server, §5 una riga per ogni scelta non ovvia.
Questa è la sintesi; il file è la fonte.

### 1. Due case, non tre — e la terza è stata scartata dopo essere stata raccomandata

Alla domanda «dove vivono le istruzioni» la risposta è **`description` per tutto ciò che è portante,
`instructions` del server come duplicato dichiarato non portante, niente nel risultato del tool**.

Il percorso conta più della conclusione, perché è l'unico punto del ticket in cui una raccomandazione è
stata **ribaltata guardando**. L'idea attraente era dividere per *quando* l'istruzione serve — invocazione
e rifiuti nella `description`, regole di prosa nel **risultato**, dove arrivano al momento di comporre e
possono essere **condizionali** (l'obbligo di citare `letto_alle` compare solo quando `occorrenze` è
vuota). Scioglieva la tensione che il ticket dichiara — «un testo lungo è un testo che il modello pesa
meno» — invece di bilanciarla.

Le direttive dentro un risultato di tool sono però **tool poisoning** classificato
([OWASP](https://owasp.org/www-community/attacks/MCP_Tool_Poisoning),
[Aptible](https://www.aptible.com/mcp-security/mcp-prompt-injection)), e la ragione non è formale ma
nostra: *«tool descriptions are reviewed once, when the agent first connects. Tool responses go straight
into the LLM context with no equivalent check»*, e il modello «may fail to distinguish between passive
data and active instructions». Il nostro risultato **contiene testo di terzi da citare verbatim** —
`fonte_testo` — e il rilevatore di allucinazioni del [03 §4](03-canale-primario.md) poggia interamente
sul fatto che quel campo sia trattato come **dato da riportare**. Mettere nello stesso risultato del testo
che *comanda* erode il confine da cui dipende la difesa. In più, un blocco marcato «non mostrare questo
testo all'utente» ha la forma esatta di un payload di poisoning: plausibile che le difese dell'host lo
ignorino, cioè che semplicemente non funzioni.

**La condizionalità non si perde: la porta il dato invece dell'istruzione.** `occorrenze: []`,
`blocca_il_viaggio`, `copertura`, `orizzonte_fino_a` sono già nell'involucro O3, e la `description`
enumera cosa fare in ciascuno dei quattro casi. È il principio che il [08](08-forma-della-risposta.md)
aveva già scritto per la copertura parziale: *un fatto strutturato nell'involucro, non una frase lasciata
al modello*. La stessa regola, applicata due volte.

Le `instructions` del server portano **il solo blocco `COME COMPORRE LA RISPOSTA`**, dalla stessa costante
nel codice — non due stringhe che dicono la stessa cosa e divergono. Non ci va nulla di portante, perché
il [10](10-verifica-ui-su-telefono.md) ha misurato sette `initialize` da quattro identità e **quale di
esse passi `instructions` al modello non è verificato**: le Notes vietano di assumerlo. È anche la
convenzione documentata, che chiede l'inverso di ciò che si potrebbe credere — *le istruzioni integrano,
non sostituiscono: se un client le ignora, ogni tool deve restare usabile dalla sola `description`*
([Google Cloud](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/custom-mcp-server/writing-mcp-server-descriptions)).

### 2. Nessun dizionario dei campi

L'involucro O3 ha nomi parlanti e italiani: documentarli costa **su ogni conversazione** per informazione
che il payload porta di suo, ed è la parte che **divergerebbe per prima**. I quattro campi la cui
semantica il nome non porta (`orizzonte_fino_a`, `copertura`, `blocca_il_viaggio`, `raggiungibile`) non
hanno bisogno di una definizione ma di un **obbligo**, quindi scendono fra le regole di prosa — dove
possono essere legati al caso in cui valgono. L'unica nozione dell'involucro che *deve* stare nella
`description` è il **gruppo**, la sola che il modello deve capire **prima** di chiamare.

### 3. La lingua: italiano, come scommessa dichiarata

Il primo mestiere di questa stringa non è farsi obbedire ma **farsi invocare** — il
[03 §4](03-canale-primario.md) la nomina «l'unico timone» sulla non-invocazione — e l'invocazione è un
match contro le parole dell'**utente**, che sono italiane: «chiusure», «lavori», «cantieri notturni».
Una descrizione inglese chiede al modello di attraversare una lingua proprio dove il rischio è che non
attraversi nulla. Il misto è la peggiore delle tre: paga l'attraversamento **e** perde la coerenza con i
nomi dei campi, che `CONTEXT.md` ha già fissato in italiano.

Il costo è reale e scritto: sull'*instruction following* puro (il divieto di avverbi, il «NON rispondere
a memoria») l'inglese è marginalmente più affidabile. Quindi è una **scommessa, non una prova**, presa
sapendolo. *Trigger di riapertura: la prima violazione osservata di un divieto in uso reale — la lingua è
la prima variabile da ribaltare, e ribaltarla costa una traduzione della stringa.* E la clausola
«Rispondi in italiano» non è ridondanza: il [10 §3](10-verifica-ui-su-telefono.md) ha trovato
`locale: "en-IT"`, quindi la lingua non si legge dall'host — una descrizione italiana la suggerisce, non
la garantisce.

### 4. I tre rifiuti: tre divieti, non uno

Nominati per significato, senza i codici (che stanno nel messaggio d'errore col valore osservato e la
soglia, dove il [11](11-fallimento-silenzioso.md) li ha messi — e dove la
[guida Anthropic](https://www.anthropic.com/engineering/writing-tools-for-agents) li vuole: messaggi
d'errore fatti a prompt, «rather than opaque error codes or tracebacks»). Alla bozza sono stati aggiunti
due divieti, entrambi contro fallimenti che quella lasciava possibili:

- **«Non richiamare il tool.»** Un errore MCP invita al retry, che è invisibile all'utente e
  dimostrabilmente inutile: l'adiacenza ignota è deterministica sullo stesso input, e sulle altre due la
  lettura è in cache module-global 60 s mentre la sentinella dei 15 min guarda un `last-modified` che non
  si muove. Ma il caso temuto è il retry **con parametri diversi** — l'adiacenza ignota su Bologna→Bolzano
  invita a ritentare con un casello più vicino, cioè a **inventare un altro viaggio** e presentarne la
  risposta come se fosse quello chiesto.
- **«Un rifiuto NON è "nessuna chiusura".»** La bozza aveva già la frase inversa. Non sono la stessa cosa
  detta due volte: quella protegge dal falso allarme, questa dal **rifiuto raccontato come buona
  notizia** — la sola delle due direzioni che manda l'utente in autostrada.

Più «né dedurre dai nomi dei caselli», perché sotto adiacenza ignota il modello ha in mano due nomi di
città e la tentazione di ragionarci sopra è esattamente ciò che il payload gli nega.

### 5. La lunghezza: nessun tetto rotto, e il taglio è stato un riordino

**2 428 caratteri.** L'unico tetto **duro documentato** su una `description` è **10 004 caratteri**, oltre
cui il client tronca con un warning, e riguarda Amazon Q CLI / AWS RTS, non il protocollo
([notion-mcp-server #145](https://github.com/makenotion/notion-mcp-server/issues/145)): siamo al **24 %**.
MCP non fissa limiti; le [design guidelines AWS](https://raw.githubusercontent.com/awslabs/mcp/main/DESIGN_GUIDELINES.md)
sono esplicite solo sul **nome** (64 caratteri, ne usiamo 21). I **1 024 caratteri** che si trovano
cercando riguardano le **Skill** di Claude Code, non le `description` MCP — importarli qui sarebbe il
vincolo di un altro meccanismo. I tetti che *esistono* stanno a valle e sui **risultati** (~150 000
caratteri su Claude Desktop, 25 000 token in Claude Code), stessa distinzione che il
[10](10-verifica-ui-su-telefono.md) aveva fissato sulla resource `ui://`.

La best practice che invece **stavamo** rompendo non era la lunghezza ma l'**ordine**: gli agenti possono
non leggere tutta la descrizione ([Merge](https://www.merge.dev/blog/mcp-tool-description)), e la riga più
importante di tutte — «USALO ogni volta che…» — stava nel secondo paragrafo, dopo una frase su cosa il
tool restituisce. Ordine sbagliato per un tool il cui unico rischio nominato è la non-invocazione.
Corretto: 2 645 → 2 428 caratteri (−8 %) front-loando l'«USALO» e asciugando parametri e condizionali,
**senza tagliare nulla** del blocco sui rifiuti né della citazione verbatim. La «tassa di token» delle
descrizioni è un argomento contro server con trenta tool; qui il tool è **uno**, e tagliare informazione
corretta per un limite che non ci riguarda sarebbe cargo cult. Ordine dei tagli, se un giorno servissero:
prima il blocco dei parametri (il caso dominante li omette entrambi), poi «non dedurre nulla dai nomi dei
caselli».

### 6. Altre due scelte piccole e verificabili

**«nei prossimi dieci giorni circa»** dove la bozza diceva «due settimane»: l'orizzonte misurato è **11,4
giorni** ([08](08-forma-della-risposta.md)), e la descrizione è il posto sbagliato per arrotondare verso
l'alto una promessa che il feed non mantiene — il numero vero arriva nel risultato con
`orizzonte_fino_a`. **Il divieto di avverbi porta gli esempi** («sembra», «direi», «dovrebbe»): un
divieto astratto su una categoria grammaticale è più facile da aggirare in buona fede di tre parole
vietate per nome. E resta legato al **solo** caso vuoto, dove il [08 §3](08-forma-della-risposta.md)
l'ha motivato: con chiusure gli avverbi sono innocui, perché c'è una citazione verbatim da verificare a
occhio.

### Residuo dichiarato

**Nessuna verifica in uso reale.** Il testo non è mai stato messo davanti al modello: che l'«USALO» basti
contro la non-invocazione, e che i divieti in italiano tengano, resta congettura — la stessa che il
[03 §4](03-canale-primario.md) aveva già accettato come rischio. La verifica non è un ticket a sé: cade
dentro il [18](18-deploy-di-prova.md), che è il primo momento in cui esiste un connettore vivo, e dentro
la fog «come si verifica la spec».

