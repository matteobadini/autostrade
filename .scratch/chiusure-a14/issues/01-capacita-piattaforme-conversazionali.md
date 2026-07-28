# Cosa permettono davvero Claude e ChatGPT come canale, da mobile

Type: research
Status: resolved

## Question

L'intero ribaltamento architetturale — usare un LLM già in tasca come canale invece di costruire un bot e pagare un'API — è appeso a fatti di piattaforma non verificati. Questo ticket li verifica, per **entrambe** le piattaforme, con un vincolo non negoziabile: **l'uso reale deve funzionare dall'app mobile**, perché il bisogno nasce poco prima di partire. Un connettore che gira solo da desktop non risolve il problema.

Da accertare, con fonti primarie e datate:

**Lato Claude** (l'utente ha una subscription attiva):

- Si può collegare un connettore MCP remoto personale, e con quale piano?
- Il connettore è utilizzabile **dall'app mobile**, o solo da web/desktop?
- Quali trasporti sono supportati (HTTP streamable, SSE) e quali requisiti impone al server?
- Cosa serve in fase di connessione: OAuth obbligatorio, o basta un token/URL segreto?
- Esiste un modo per un connettore di **renderizzare UI interattiva o strutturata** nella conversazione (artifact, MCP-UI o equivalente), e funziona da mobile?

**Lato ChatGPT** (l'utente è su free tier):

- Creare e usare una App / GPT personalizzato con Action richiede un piano a pagamento?
- Le App in ChatGPT possono renderizzare componenti UI custom, e con quali vincoli (Apps SDK, distribuzione, approvazione)?
- L'uso è possibile da app mobile?
- Che forma deve avere il backend (schema OpenAPI, MCP, autenticazione)?

**Output atteso**: un markdown di confronto in `.scratch/chiusure-a14/assets/`, con una riga per capacità × piattaforma, ciascuna marcata come **verificata da fonte** o **incerta**, e un verdetto esplicito su quali percorsi sono praticabili con i piani che l'utente possiede oggi. Non deve raccomandare il canale — quella è la decisione di un altro ticket.

## Answer

Documento completo: [assets/01-capacita-piattaforme-conversazionali.md](../assets/01-capacita-piattaforme-conversazionali.md) — tabella capacità × piattaforma, ogni riga marcata verificata/incerta, con fonti primarie datate al 27/07/2026.

**Con i piani che l'utente possiede oggi, esiste un solo percorso praticabile che rispetti il vincolo mobile: connettore MCP remoto custom su Claude.** Non è una raccomandazione di canale — è la constatazione di cosa è aperto. La scelta resta a [Quale canale primario: connettore Claude, App ChatGPT, o bot](03-canale-primario.md).

**Claude — aperto e verificato in ogni passaggio del percorso:**

- Connettore custom disponibile su Free/Pro/Max/Team/Enterprise. Su piano individuale a pagamento **l'utente lo aggiunge da sé**: `Settings > Connectors > Add custom connector` → URL. Nessun admin, nessuna review, nessuna directory.
- **Uso da app mobile: verificato.** «connectors must be added via web or desktop before they appear on mobile» — setup una volta da desktop, poi funziona su iOS/Android. Aggiungere *da* mobile è beta: pianificare il setup da desktop.
- Trasporto: **Streamable HTTP** (SSE legacy in deprecazione). Server HTTPS pubblico, raggiungibile dall'egress Anthropic `160.79.104.0/21`. Limiti: ~150k caratteri per risultato tool, timeout 300 s — irrilevanti alla nostra scala.
- **OAuth non è obbligatorio**: auth `none` (server authless) è esplicitamente supportata. Trattandosi di dati pubblici di Autostrade, è tecnicamente sufficiente.
- **UI interattiva in conversazione: verificata su mobile**, via MCP Apps (inline card, carousel, fullscreen; WebView nativa su mobile, iframe sandboxed su web), su tutti i piani. Nessun gate di approvazione documentato.

**ChatGPT — chiuso, e non solo per il free tier:**

- Collegare un server MCP proprio richiede il **developer mode**, «Available to Pro, Plus, Business, Enterprise, and Education accounts **on the web**». Escluso dal free tier **e web-only** — cioè violerebbe il vincolo mobile anche pagando.
- Creare un GPT con Action richiede un piano a pagamento (alta confidenza; `help.openai.com` risponde 403 a fetch automatizzati, quindi non verificato per lettura diretta).
- L'unico percorso mobile sarebbe pubblicare un'app nella directory: developer verification, privacy policy, account demo, review OpenAI. Fuori scala per uno strumento personale.
- Possibile **blocco geografico UE** sulle App in ChatGPT — fonte primaria di ott 2025, non ridatabile. Se confermato chiuderebbe anche il ramo "usare un'app pubblicata".

**Tre fatti che vincolano i ticket a valle:**

1. Il **bearer token statico** (`static_headers`) esiste ma è **beta a rollout controllato, "contact Anthropic for early access"**, con testo che suggerisce Team/Enterprise: **non assumerlo disponibile**. Token in query string è esplicitamente sconsigliato (vietato dalla spec MCP). Restano authless o OAuth completo → nuovo ticket [Come proteggiamo l'endpoint pubblico](09-superficie-pubblica-e-auth.md).
2. Il rendering di **MCP Apps UI da un connettore custom non in Directory** non è affermato da nessuna frase primaria — è fortemente implicato ma va provato → nuovo ticket [Verifica sul telefono della UI interattiva](10-verifica-ui-su-telefono.md), che blocca la forma della risposta.
3. "Apps SDK" lato OpenAI è ora **"Plugins"** (`developers.openai.com/plugins`, changelog attivo al 21/07/2026): la terminologia nei documenti più vecchi è obsoleta.

Il percorso Claude **non dipende** dalla parte meno certa: la risposta in linguaggio naturale basta da sé, la UI interattiva è un extra.
