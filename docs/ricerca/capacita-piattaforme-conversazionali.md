# Cosa permettono davvero Claude e ChatGPT come canale, da mobile

Ricerca svolta il **27 luglio 2026**. Solo fonti primarie: `support.claude.com`, `claude.com/docs`, `claude.com/blog`, `platform.claude.com` per Anthropic; `developers.openai.com`, `openai.com/index`, `help.openai.com` per OpenAI. Nessun blog di terzi, nessun forum.

Vincolo di riferimento: **l'uso reale deve funzionare dall'app mobile (iOS/Android)**. Piani posseduti dall'utente: **Claude a pagamento**, **ChatGPT free**.

Due avvertenze metodologiche, prima di tutto:

1. **`help.openai.com` risponde `403` a fetch automatizzati.** Alcune affermazioni sul lato ChatGPT sono ricavate da snippet di ricerca che citano l'Help Center OpenAI senza che io abbia potuto leggere la pagina integrale e vederne la data di aggiornamento. Sono marcate **incerta** e raccolte nella sezione finale. Le affermazioni ChatGPT che sono invece **verificate** provengono da `developers.openai.com`, che è raggiungibile.
2. **Un fatto potenzialmente decisivo per il lato ChatGPT non è stato confermabile con una fonte datata recente**: la disponibilità delle App in ChatGPT nell'area UE/SEE. Vedi "Cosa resta incerto".

---

## Tabella di confronto

### Claude (piano a pagamento — Pro/Max)

| Capacità | Esito | Fonte |
|---|---|---|
| Aggiungere un connettore MCP remoto personale ("custom connector") | **verificata** — disponibile su piani Free, Pro, Max, Team, Enterprise; Free limitato a 1 connettore custom | [support.claude.com 11175166](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) · [support.claude.com 11176164](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities) |
| Un individuo (non admin) può aggiungerlo da sé | **verificata** — sì su Free/Pro/Max via `Settings > Connectors > Add custom connector`. Su Team/Enterprise solo gli Owner da `Admin settings` | [claude.com/docs/connectors/custom/remote-mcp](https://claude.com/docs/connectors/custom/remote-mcp) |
| **Usare** il connettore custom **dall'app mobile** | **verificata** — «connectors must be added via web or desktop before they appear on mobile»: il connettore aggiunto da web/desktop *appare e funziona* su mobile | [claude.com/docs/connectors/building/mcp-apps/design-guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines) · [claude.com/docs/connectors/overview](https://claude.com/docs/connectors/overview) |
| **Aggiungere** un connettore dall'app mobile | **verificata come beta** — «Installing connectors on mobile is currently in beta—Claude Desktop and web remain the primary path for custom connectors» | [support.claude.com 11176164](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities) |
| Trasporti supportati | **verificata** — Streamable HTTP e HTTP+SSE legacy; SSE in deprecazione | [claude.com/docs/connectors/building](https://claude.com/docs/connectors/building/index) |
| OAuth obbligatorio? | **verificata** — **no**: `none` (authless server) è un tipo di auth "Supported" | [claude.com/docs/connectors/building/authentication](https://claude.com/docs/connectors/building/authentication) |
| Bearer token / API key statico | **verificata come beta** — tipo `static_headers`, «Request header authentication is in beta… contact Anthropic for early access» | [claude.com/docs/connectors/custom/remote-mcp](https://claude.com/docs/connectors/custom/remote-mcp) · [authentication](https://claude.com/docs/connectors/building/authentication) |
| Token nella URL (`?token=`) | **verificata come sconsigliata** — «not recommended… the MCP authorization specification explicitly prohibits access tokens in the URI query string» (tecnicamente funzionerebbe, non è supportato come pattern) | [authentication](https://claude.com/docs/connectors/building/authentication) |
| UI interattiva/strutturata in conversazione | **verificata** — MCP Apps: «MCP Apps allow MCP servers to display interactive UI elements… render charts, maps, forms» | [claude.com/docs/connectors/overview](https://claude.com/docs/connectors/overview) · [blog 26 gen 2026](https://claude.com/blog/interactive-tools-in-claude) |
| UI interattiva **su mobile** | **verificata** — «Available in Claude on mobile, web and desktop for Free, Pro, Max, Team, Enterprise plans»; le design guidelines hanno una sezione mobile dedicata (WebView nativa, safe area insets) | [blog 26 gen 2026](https://claude.com/blog/interactive-tools-in-claude) · [support.claude.com 13454812 (agg. 25 mar 2026)](https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude) · [design-guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines) |
| UI interattiva richiede approvazione/Directory? | **incerta** — nessuna fonte dice che serva; l'help center elenca solo connettori di Directory con badge "Interactive", ma i docs descrivono il test di MCP Apps propri senza gate di approvazione | vedi sezione finale |

### ChatGPT (piano free)

| Capacità | Esito | Fonte |
|---|---|---|
| Creare un GPT personalizzato (con Action) da free tier | **incerta, ma quasi certamente NO** — l'Help Center risulta dire che la creazione di GPT richiede un piano a pagamento; pagina non leggibile direttamente (403) | vedi sezione finale |
| Collegare un server MCP proprio a ChatGPT (developer mode) | **verificata — NON su free** — «Available to Pro, Plus, Business, Enterprise, and Education accounts **on the web**» | [developers.openai.com/api/docs/guides/developer-mode](https://developers.openai.com/api/docs/guides/developer-mode) |
| Developer mode / aggiunta MCP da **mobile** | **verificata — NO** — developer mode è «on the web»; tutta la documentazione di connessione e test passa da `chatgpt.com` | [developer-mode](https://developers.openai.com/api/docs/guides/developer-mode) · [plugins/deploy/connect-chatgpt](https://developers.openai.com/plugins/deploy/connect-chatgpt) · [plugins/quickstart](https://developers.openai.com/plugins/quickstart) |
| **Usare** App/plugin pubblicati, da mobile, in free tier | **incerta** — risulta «available to all logged-in ChatGPT users… on Free, Go, Plus and Pro plans», ma con esclusione di UE/SEE/CH/UK | vedi sezione finale |
| App in ChatGPT possono renderizzare UI custom | **verificata** — display modes: inline card, inline carousel, fullscreen, picture-in-picture; con riferimenti espliciti al rendering mobile (SF Pro su iOS, sans-serif su Android) | [plugins/concepts/ui-guidelines](https://developers.openai.com/plugins/concepts/ui-guidelines) |
| Forma del backend | **verificata** — server MCP con endpoint HTTP streamable, tipicamente `/mcp`, su HTTPS pubblico; no tunnel temporanei per la pubblicazione. Le vecchie GPT Actions usano invece uno schema OpenAPI | [plugins/build/mcp-server](https://developers.openai.com/plugins/build/mcp-server) · [api/docs/actions/introduction](https://developers.openai.com/api/docs/actions/introduction) |
| Auth richiesta lato backend | **verificata** — no-auth ammesso: «Many plugin MCP servers can operate in a read-only, anonymous mode»; altrimenti OAuth 2.1 + PKCE S256 | [plugins/build/auth](https://developers.openai.com/plugins/build/auth) |
| App private / non listate | **verificata solo in forma "workspace/desktop"** — esistono marketplace locali/personali (`~/.agents/plugins/marketplace.json`) e condivisione dentro il workspace, ma sono meccanismi di **ChatGPT desktop/Codex**, non mobile | [plugins](https://developers.openai.com/plugins) · [plugins/build/plugins](https://developers.openai.com/plugins/build/plugins) |
| Pubblicazione pubblica | **verificata** — richiede review: test approfondito, privacy policy, account demo con credenziali, **developer verification obbligatoria** | [apps-sdk/app-submission-guidelines](https://developers.openai.com/apps-sdk/app-submission-guidelines) |

---

## Dettaglio: Claude

### Piani e chi può aggiungere un connettore

Testo letterale dall'help center ([articolo 11175166](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), riportato come «Updated this week» al 27/07/2026, e [11176164](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities), «Over 2 weeks ago»):

> «Custom connectors using remote MCP are available on Claude, Cowork, and Claude Desktop for users on Free, Pro, Max, Team, and Enterprise plans.»
> «Free users are limited to one custom connector.»

La distinzione individuo vs organizzazione è nei docs ([claude.com/docs/connectors/custom/remote-mcp](https://claude.com/docs/connectors/custom/remote-mcp)):

- **Free, Pro, Max**: l'utente stesso va in `Settings > Connectors` → `Add custom connector` → incolla la URL del server MCP remoto → opzionalmente OAuth Client ID/Secret in Advanced settings → `Add`.
- **Team, Enterprise**: solo gli **Owner** possono aggiungere il connettore da `Admin settings > Connectors`; i membri poi lo trovano con l'etichetta "Custom" e fanno `Connect`.

Con una subscription Pro/Max individuale l'utente è nel primo caso: **può aggiungere il connettore da sé, senza admin e senza limite di 1**.

I connettori si abilitano/disabilitano **per conversazione** dal pulsante `+` → "Connectors".

### Mobile — il punto critico

Tre fonti primarie convergono.

1. [claude.com/docs/connectors/overview](https://claude.com/docs/connectors/overview), sezione "Platform availability":
   > «**Claude Mobile** — Remote MCP access»

   (nota: la frase introduttiva di quell'elenco parla di «Prebuilt integrations and directory connectors», quindi da sola non chiude il caso per un connettore custom.)

2. [design guidelines MCP Apps](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines), sezione "Mobile guidelines" — questa è la conferma decisiva, perché parla dei connettori in generale:
   > «On mobile, Claude renders apps in a native WebView (WKWebView on iOS, WebView on Android) rather than a sandboxed iframe. Current mobile-only constraints: no camera/mic/location access, and **connectors must be added via web or desktop before they appear on mobile**.»

   La frase implica esattamente il modello di cui abbiamo bisogno: aggiungi da web/desktop una volta, **usi da mobile per sempre**.

3. [support.claude.com 11176164](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities):
   > «Installing connectors on mobile is currently in beta—Claude Desktop and web remain the primary path for custom connectors.»

   Quindi anche *aggiungere* da mobile sta arrivando (beta), ma non ci serve.

**Conclusione mobile Claude: uso da app mobile verificato; setup una volta da web/desktop.**

### Trasporti e requisiti al server

Da [claude.com/docs/connectors/building](https://claude.com/docs/connectors/building/index):

> «Claude supports both Streamable HTTP and the legacy HTTP+SSE transport. The legacy HTTP+SSE transport is being deprecated in favor of Streamable HTTP.»

Feature di protocollo supportate: **tools, prompts, resources**; risultati tool testuali e immagine; resources testuali e binarie. **Non** supportati: resource subscriptions, sampling, capability draft/avanzate.

Vincoli tecnici dichiarati:

| Vincolo | Limite |
|---|---|
| Dimensione max risultato tool (Claude.ai/Desktop) | ~150.000 caratteri |
| Timeout (Claude.ai/Desktop) | 300 s |
| Trasporto | Streamable HTTP (HTTP+SSE legacy in deprecazione) |

Il server deve essere **raggiungibile via HTTPS dalla rete pubblica**: la connessione parte dall'infrastruttura cloud di Anthropic, non dal dispositivo. Range di egress dichiarato: `160.79.104.0/21` ([authentication](https://claude.com/docs/connectors/building/authentication), sezione "Network reference"). Rilevante per il ticket "autenticazione e superficie pubblica" della mappa: se si volesse una allowlist IP, questo è l'unico range da aprire.

### Autenticazione in fase di connessione

Tabella letterale da [claude.com/docs/connectors/building/authentication](https://claude.com/docs/connectors/building/authentication):

| Tipo | Descrizione | Disponibilità |
|---|---|---|
| `oauth_dcr` | OAuth 2.0 con Dynamic Client Registration | Supported out of the box |
| `oauth_cimd` | OAuth 2.0 con Client ID Metadata Document | Supported out of the box |
| `oauth_anthropic_creds` | OAuth 2.0 con credenziali client detenute da Anthropic | Contattare `mcp-review@anthropic.com` |
| `custom_connection` | URL o credenziali fornite al momento della connessione | Contattare `mcp-review@anthropic.com` |
| `static_headers` | Credenziale fissa (API key o bearer token) inserita come request header quando si aggiunge il connettore | **Beta** |
| `none` | **Nessuna autenticazione (authless server)** | **Supported.** (una modalità partial-auth opzionale è sperimentale) |

Tre conseguenze pratiche:

- **OAuth non è obbligatorio.** Un server authless è un tipo di auth di prima classe. Per un tool personale read-only questa è la strada a frizione zero.
- **Bearer token / API key funziona ma è in beta a rollout controllato**: «Request header authentication is in beta. This feature is being slowly rolled out to customers; contact Anthropic for early access.» Non va assunto disponibile su un account Pro individuale. Claude accetta solo header da una allowlist (`authorization`, `x-api-key`, `x-auth-token`, …), max 4 header, e invia il valore **esattamente** come inserito (per `Authorization` va scritto `Bearer <token>`, spazio incluso).
- **Il "URL segreto" è esplicitamente sconsigliato**: «Tokens or API keys passed in the connector URL (for example, `?token=`, `?apiKey=`, or `?userToken=` query parameters) are **not recommended**… The MCP authorization specification explicitly prohibits access tokens in the URI query string.» Non è però dichiarato *bloccato*.

Nota utile: un `client_credentials` machine-to-machine puro **non è supportato** — «Every connection requires user consent».

Se si scegliesse OAuth, il redirect URI da registrare per tutte le superfici hosted (web, Desktop, **mobile**, Cowork) è `https://claude.ai/api/mcp/auth_callback`; PKCE S256 obbligatorio; timeout 10 s su discovery/registration/token, 30 s sul refresh.

### UI interattiva: MCP Apps

- **Cos'è**: [claude.com/docs/connectors/overview](https://claude.com/docs/connectors/overview) — «MCP Apps allow MCP servers to display interactive UI elements in conversational MCP clients. Rather than only returning text, an MCP App can render charts, maps, forms, and other visual components directly in the chat.»
- **Annuncio datato**: [claude.com/blog/interactive-tools-in-claude](https://claude.com/blog/interactive-tools-in-claude), **26 gennaio 2026** — «Available in Claude on mobile, web and desktop for Free, Pro, Max, Team, Enterprise plans. Also now available on Claude Cowork.»
- **Help center**: [articolo 13454812](https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude), aggiornato **25 marzo 2026** — «Interactive connectors are available for all users on Claude, Cowork, Claude Desktop, and Claude for iOS/Android.» Limitazioni citate: acquisti tramite connettori interattivi di terzi non supportati; esecuzione in iframe sandboxed con policy strette.
- **Release notes Claude apps**, **25 marzo 2026** — «The Claude mobile app can now connect to fully interactive apps. Pull up live charts, sketch diagrams, and build shareable assets, all rendered visually right in your conversation.» ([release notes](https://support.claude.com/en/articles/12138966-release-notes))

Specifiche tecniche rilevanti (da [design-guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines) e [cross-compatibility](https://claude.com/docs/connectors/building/mcp-apps/cross-compatibility)):

- Display modes dichiarati via `appCapabilities.availableDisplayModes` in `ui/initialize`: `inline`, `fullscreen`, `pip`.
- **Inline card**: altezza auto-fit, **max 2 azioni**, **max 4-5 data point**, nessun drill-in, nessun menu/popover. Su mobile: full-width, tap target ≥ 44pt.
- Su mobile la conversazione possiede lo scroll verticale: un inline app non può avere scroll verticale interno (va richiesto `fullscreen`). Gesti orizzontali e tap funzionano.
- CSP: tutti gli origin esterni sono **bloccati per default**; si dichiarano per resource `ui://` via `_meta.ui.csp` (`connectDomains`, `resourceDomains`, `baseUriDomains`). `frameDomains` è «currently restricted in Claude pending security review».
- Variabili di stile del host (colori, tipografia, radius) fornite come CSS custom properties; light e dark mode obbligatori.
- Su Claude il `Resource._meta.ui.domain` va calcolato come `sha256(serverUrl)[0:32] + ".claudemcpcontent.com"` — cioè **derivato dalla URL del proprio server**, senza registrazione presso Anthropic. È un indizio forte che non serva essere in Directory.
- MCP Apps è cross-platform: lo stesso codice può girare in Claude e ChatGPT (`registerAppTool()` / `registerAppResource()`, `App.connect()` senza transport esplicito).
- Il flusso di test descritto è: aggiungi il server → «Claude will prompt you for permission to display the App. Click "Always allow", and you'll see the MCP App render inline in the conversation.» Nessun passaggio di approvazione da parte di Anthropic.

### Adiacenze verificate

- **Local MCP / developer mode Claude**: esiste (`Settings > Developer` in Claude Desktop, `claude_desktop_config.json`, MCP Bundles/MCPB) ma è **Desktop e Claude Code soltanto** — «Desktop and Claude Code—not on web or mobile» ([support.claude.com 11725091](https://support.claude.com/en/articles/11725091-when-to-use-desktop-and-web-connectors), aggiornato **15 aprile 2026**). Irrilevante per il nostro vincolo mobile.
- **Directory**: la submission è opzionale e serve alla distribuzione, non all'uso personale. Accetta solo server MCP remoti, URL `https://`, trasporto streamable HTTP o SSE. Non serve per un tool personale.
- **MCP connector dell'API Messages** ([platform.claude.com](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector)) è una cosa diversa: serve a un'applicazione che chiama l'API, non all'app Claude. Non pertinente.

---

## Dettaglio: ChatGPT

### Terminologia: "Apps SDK" è diventato "Plugins"

Fatto rilevante e recente. La documentazione OpenAI vive ora su `developers.openai.com/plugins` con il claim «Extend ChatGPT and Codex with reusable skills and connections to external services. Publish once to the universal plugin directory». Il changelog ([developers.openai.com/plugins/changelog](https://developers.openai.com/plugins/changelog)) mostra continuità dall'Apps SDK ai Plugins, con voci fino al **21 luglio 2026** («Legacy tool visibility metadata deprecated», `_meta["openai/visibility"]` → `_meta.ui.visibility`). Da uno snippet di ricerca sull'Help Center: la app directory sarebbe stata migrata nella Plugin directory il **9 luglio 2026** (non verificato direttamente).

Un plugin è composto da tre pezzi: **skills** (istruzioni/script/risorse riusabili), **MCP server** (le connessioni esterne), **package** che li unisce.

### Cosa richiede un piano a pagamento

Il gate duro e **verificato da fonte primaria leggibile** è il developer mode. Da [developers.openai.com/api/docs/guides/developer-mode](https://developers.openai.com/api/docs/guides/developer-mode):

> «Available to Pro, Plus, Business, Enterprise, and Education accounts **on the web**.»

Free non è nell'elenco. E il developer mode è **il** prerequisito per collegare un proprio server MCP: da [plugins/quickstart](https://developers.openai.com/plugins/quickstart) e [plugins/deploy/connect-chatgpt](https://developers.openai.com/plugins/deploy/connect-chatgpt):

> «Open Settings → Security and login and turn on **Developer mode**.»
> «Add the server via ChatGPT Plugins by entering a name, description, and the public MCP server URL.»
> «Developer mode availability can depend on account and workspace policy.»

Quindi: **da ChatGPT free non è possibile collegare un server MCP proprio.** Questo è verificato.

Sui **GPT personalizzati con Action**: la creazione richiede un piano a pagamento. Non ho potuto leggere direttamente l'articolo dell'Help Center (`403`); gli snippet di ricerca dell'Help Center OpenAI riportano che la creazione di GPT è disponibile a Pro, Plus, Team, Enterprise, Edu e che il free tier può **usare** GPT esistenti ma non crearne. Lo marco **incerto per mancanza di lettura diretta**, ma converge con il gate del developer mode e con l'annuncio originale dei GPT. Le GPT Actions restano comunque tecnicamente vive: schema **OpenAPI** (JSON o YAML), auth `None` / `API key` / `OAuth` ([developers.openai.com/api/docs/actions/introduction](https://developers.openai.com/api/docs/actions/introduction)).

### Cosa può fare un utente free

Solo **usare** app/plugin già pubblicati e approvati — e con un possibile blocco geografico. Vedi "Cosa resta incerto".

Non può: creare un GPT, attivare il developer mode, aggiungere un server MCP proprio, installare un plugin non pubblicato.

### Rendering di UI custom

Verificato da [plugins/concepts/ui-guidelines](https://developers.openai.com/plugins/concepts/ui-guidelines). Display modes:

- **Inline card** — «lightweight, single-purpose widgets embedded directly in conversation»; max 2 azioni primarie; no nested scrolling, no deep navigation.
- **Inline carousel** — «3–8 items per carousel for readability».
- **Fullscreen** — il composer di sistema resta sovrapposto.
- **Picture-in-Picture** — «a persistent floating window inside ChatGPT optimized for ongoing or live sessions».

Riferimenti espliciti al mobile: «ChatGPT uses platform-native system fonts (SF Pro on iOS, a sans-serif font on Android)»; una figura didascalizzata «Example apps in the ChatGPT mobile interface»; vincoli di layout basati su «the height of the mobile display area». La UI custom quindi **si renderizza su mobile** — per app installate.

Il changelog conferma che MCP Apps è lo standard condiviso: **22 febbraio 2026** «MCP Apps compatibility — Full compatibility achieved»; **28 maggio 2026** «MCP Apps host style variables»; **12 giugno 2026** «App permission controls in ChatGPT».

### Forma del backend

Da [plugins/build/mcp-server](https://developers.openai.com/plugins/build/mcp-server):

- Server **MCP** con endpoint **streamable HTTP**, tipicamente su `/mcp`.
- Deve essere deployato su un endpoint pubblico prima della submission pubblica; **no tunnel temporanei, no endpoint locali**.
- SDK ufficiali MCP (TypeScript, Python). Nessuna menzione di OpenAPI in questo percorso: OpenAPI appartiene al vecchio mondo delle GPT Actions.
- La UI è **opzionale**: «It does not need to return custom UI», «Build the tools first».

Auth, da [plugins/build/auth](https://developers.openai.com/plugins/build/auth) (spec version `2025-11-25`):

- **No-auth ammesso**: «Many plugin MCP servers can operate in a read-only, anonymous mode, but anything that exposes customer-specific data or write actions should authenticate users.»
- Altrimenti OAuth 2.1 authorization-code + PKCE S256; ChatGPT allega `Authorization: Bearer …` alle richieste MCP successive.
- ChatGPT presenta un **certificato client gestito da OpenAI** (mTLS) nelle connessioni TLS al server MCP — utile per verificare la provenienza.
- URL segrete: «not recommended».

### Distribuzione: pubblico, privato, personale

- **Pubblico**: submission con review. Da [apps-sdk/app-submission-guidelines](https://developers.openai.com/apps-sdk/app-submission-guidelines) — scopo chiaro, test estensivo di server/tool/UI, nomi di tool descrittivi, **privacy policy obbligatoria**, **account demo con credenziali** se c'è auth, **developer verification obbligatoria**. Directory universale condivisa tra ChatGPT e Codex.
- **Privato/personale**: esistono marketplace locali — `$REPO_ROOT/.agents/plugins/marketplace.json`, `~/.agents/plugins/marketplace.json` — e condivisione dentro il workspace («Shared with you»). Ma sono meccanismi letti dalla **ChatGPT desktop app** / Codex. Non è documentato alcun percorso equivalente su mobile.
- **Developer mode**: percorso di test personale, ma web-only e a pagamento.

Non esiste, in nessuna fonte primaria trovata, un percorso "app privata usabile da mobile senza review".

---

## Verdetto: cosa è praticabile OGGI con i piani che l'utente possiede

### Claude a pagamento (Pro/Max) — praticabile

Il percorso è aperto ed è verificato in ogni passaggio:

1. **Server MCP remoto** proprio, su HTTPS pubblico, trasporto **Streamable HTTP**, raggiungibile dal range `160.79.104.0/21`.
2. **Senza autenticazione** (`none`) è supportato e sufficiente. Nessun OAuth da implementare, nessuna app da registrare, nessuna review.
3. **Aggiunta una volta** da claude.ai o Claude Desktop: `Settings > Connectors > Add custom connector` → URL. Nessun admin coinvolto su piano individuale, nessun limite di 1 connettore (quello è solo per Free).
4. **Uso dall'app mobile iOS/Android**: verificato. Il connettore aggiunto da web/desktop appare su mobile.
5. **UI interattiva su mobile**: verificata, via MCP Apps, con inline card / carousel / fullscreen. Nessun gate di approvazione documentato. Ma per il nostro caso d'uso la risposta testuale in linguaggio naturale basta, e la UI è un extra opzionale — quindi il percorso non dipende dalla parte meno certa.

Caveat da tenere presenti, non bloccanti:

- Il bearer token statico (`static_headers`) è **beta a rollout controllato**: non assumerlo disponibile. Se serve protezione, le opzioni realistiche sono: server authless con dati non sensibili (è il nostro caso: dati pubblici di Autostrade), oppure OAuth completo, oppure — sconsigliato dai docs — un path/URL non indovinabile.
- Il rendering dell'UI *specifica di un connettore custom non in Directory* non è affermato in modo esplicito da nessuna singola frase; è fortemente implicato (calcolo locale del `ui.domain`, prompt "Always allow", flusso di test documentato). Va provato.
- Aggiungere connettori **da** mobile è beta: pianificare il setup da desktop.

### ChatGPT free — non praticabile

Nessuno dei percorsi che ci servono è aperto:

- **Non si può collegare un server MCP proprio**: developer mode è limitato a Pro/Plus/Business/Enterprise/Edu e solo **su web**. Verificato.
- **Non si può creare un GPT con Action**: richiede piano a pagamento (alta confidenza, lettura diretta non possibile).
- **Anche pagando, il developer mode è web-only**: violerebbe il vincolo mobile a prescindere dal piano.
- L'unico percorso mobile su ChatGPT sarebbe **pubblicare un'app nella directory**, che comporta developer verification, privacy policy, review OpenAI, e in ogni caso il piano a pagamento per svilupparla e testarla. Fuori scala per uno strumento personale.
- In aggiunta, potrebbe esserci un **blocco geografico UE** sulle App in ChatGPT (vedi sotto). Se confermato, chiuderebbe anche il ramo "usare un'app pubblicata".

**Sintesi**: con i piani posseduti, esiste **un solo** percorso tecnicamente praticabile che soddisfi il vincolo mobile — il connettore MCP remoto custom su Claude. Il lato ChatGPT è chiuso dal free tier, e resterebbe chiuso per il mobile anche passando a un piano a pagamento. (Non è una raccomandazione di canale: è la constatazione di cosa è aperto.)

---

## Cosa resta incerto

| Punto aperto | Perché è incerto | Cosa lo risolverebbe |
|---|---|---|
| **Un connettore custom (non in Directory) renderizza MCP Apps UI su mobile?** | Nessuna frase primaria lo afferma per i connettori custom. L'[help center 13454812](https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude) elenca solo partner di Directory (Amplitude, Asana, Box, Canva, Clay, Figma, Hex, Slack) e dice «Look for the Interactive badge in the Connectors Directory». Ma i docs sviluppatore descrivono il test di MCP Apps propri, calcolano il `ui.domain` localmente e menzionano un prompt "Always allow" — nessun gate. | **Provarlo sul telefono**: un server MCP minimale che restituisce una resource `ui://` e verificare se la card appare nell'app iOS/Android. È il test che chiude la questione in 20 minuti. |
| **Piani ChatGPT che possono creare un GPT** | `help.openai.com` risponde `403` a fetch automatizzato. Ho solo snippet di ricerca che citano l'Help Center (Pro, Plus, Team, Enterprise, Edu), senza data di aggiornamento. | Aprire a mano [help.openai.com/en/articles/8554397-creating-a-custom-gpt](https://help.openai.com/en/articles/8554397-creating-a-custom-gpt) da browser. Non cambia il verdetto: il developer mode è già verificato come non-free e web-only. |
| **App in ChatGPT disponibili in UE/SEE?** | Snippet dell'Help Center e dell'annuncio riportano «available to all logged-in ChatGPT users **outside of** the European Economic Area, Switzerland, and the United Kingdom on Free, Go, Plus and Pro plans» e «OpenAI expects to bring apps to EU users soon». L'annuncio originale è di **ottobre 2025** — vecchio 9 mesi. La menzione del piano "Go" suggerisce testo più recente, ma non ho una data. | Aprire a mano [help.openai.com/en/articles/11487775-apps-in-chatgpt](https://help.openai.com/en/articles/11487775-apps-in-chatgpt) e guardarne la data; oppure aprire `chatgpt.com/apps` da un account italiano e vedere se la directory esiste. |
| **`static_headers` (bearer token) disponibile su un account Pro individuale?** | I docs lo danno «in beta… being slowly rolled out to customers; contact Anthropic for early access» e la descrizione parla di «an organization administrator», che suggerisce Team/Enterprise. | Guardare se la sezione "Request headers" appare nel dialog "Add custom connector" del proprio account. |
| **Data esatta di aggiornamento degli articoli help center Claude** | Intercom mostra date relative («Updated this week», «Over 2 weeks ago») invece di date assolute su alcuni articoli. Quelli con data certa: 13454812 → 25 mar 2026; 11725091 → 15 apr 2026; 11503834 → 15 apr 2026. | Nulla di critico: i due articoli con data relativa risultano aggiornati entro luglio 2026, cioè attuali. |
| **Limite di dimensione risultato tool su mobile** | I docs danno ~150.000 caratteri e 300 s di timeout per «Claude.ai/Desktop». Non c'è una riga separata per mobile. | Presumibilmente identico (stessa infrastruttura server-side), ma non affermato. Irrilevante alla nostra scala di dati. |

---

## Indice delle fonti

**Anthropic / Claude**

- [Get started with custom connectors using remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) — help center, «Updated this week» al 27/07/2026
- [Use connectors to extend Claude's capabilities](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities) — help center, «Over 2 weeks ago»
- [Use interactive connectors in Claude](https://support.claude.com/en/articles/13454812-use-interactive-connectors-in-claude) — help center, agg. **25 mar 2026**
- [When to use desktop and web connectors](https://support.claude.com/en/articles/11725091-when-to-use-desktop-and-web-connectors) — help center, agg. **15 apr 2026**
- [Build custom connectors via remote MCP servers](https://support.claude.com/en/articles/11503834-build-custom-connectors-via-remote-mcp-servers) — help center, **15 apr 2026** (ora solo un rimando ai docs)
- [Release notes Claude apps](https://support.claude.com/en/articles/12138966-release-notes) — voci rilevanti: 25 mar 2026 (interactive apps su mobile), 12 gen 2026 (Cowork + MCP), 3 set 2025 (app iOS/Android)
- [Connectors overview](https://claude.com/docs/connectors/overview) — docs
- [Third party connectors with remote MCP](https://claude.com/docs/connectors/custom/remote-mcp) — docs
- [Building custom connectors](https://claude.com/docs/connectors/building/index) — docs (trasporti, limiti)
- [Authentication for connectors](https://claude.com/docs/connectors/building/authentication) — docs (tabella tipi di auth, egress IP)
- [MCP Apps: get started](https://claude.com/docs/connectors/building/mcp-apps/getting-started) — docs
- [MCP Apps: design guidelines](https://claude.com/docs/connectors/building/mcp-apps/design-guidelines) — docs (sezione mobile, CSP, display modes)
- [MCP Apps: cross-platform compatibility](https://claude.com/docs/connectors/building/mcp-apps/cross-compatibility) — docs (calcolo `ui.domain`)
- [Interactive connectors and MCP Apps](https://claude.com/blog/interactive-tools-in-claude) — blog, **26 gen 2026**
- [MCP connector (Messages API)](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector) — non pertinente, citato per distinguerlo

**OpenAI / ChatGPT**

- [ChatGPT Developer mode](https://developers.openai.com/api/docs/guides/developer-mode) — piani e web-only
- [Plugins (hub)](https://developers.openai.com/plugins)
- [Plugins changelog](https://developers.openai.com/plugins/changelog) — ultima voce **21 lug 2026**
- [Build an MCP server](https://developers.openai.com/plugins/build/mcp-server)
- [Authenticate users](https://developers.openai.com/plugins/build/auth) — spec `2025-11-25`
- [Connect and test your plugin](https://developers.openai.com/plugins/deploy/connect-chatgpt)
- [Quickstart](https://developers.openai.com/plugins/quickstart)
- [UI guidelines](https://developers.openai.com/plugins/concepts/ui-guidelines)
- [App submission guidelines](https://developers.openai.com/apps-sdk/app-submission-guidelines)
- [GPT Actions](https://developers.openai.com/api/docs/actions/introduction)
- [Introducing apps in ChatGPT and the new Apps SDK](https://openai.com/index/introducing-apps-in-chatgpt/) — **ott 2025**, fonte del vincolo UE (non rileggibile: 403)
- `help.openai.com` — non raggiungibile via fetch automatizzato (`403`); tutte le affermazioni che ne dipendono sono marcate incerte
