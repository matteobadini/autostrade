# Come proteggiamo l'endpoint pubblico

Type: grilling
Status: resolved
Blocked by: 03

## Question

Il servizio espone un endpoint HTTPS pubblico. Va deciso se e come proteggerlo — e la ricerca sulle piattaforme ha ristretto le opzioni a un insieme concreto, il che rende la domanda ora decidibile.

Quello che [la ricerca sulle capacità delle piattaforme](01-capacita-piattaforme-conversazionali.md) ha fissato, nel caso del connettore MCP su Claude:

- **Authless (`none`) è supportato.** Nessun OAuth da implementare, niente da registrare.
- **Il bearer token statico (`static_headers`) non è assumibile**: beta a rollout controllato, "contact Anthropic for early access", con testo che suggerisce Team/Enterprise.
- **Il token in query string è esplicitamente sconsigliato** dai docs, perché la spec MCP lo vieta.
- **OAuth 2.1 completo** è supportato ma è lavoro reale, e va giudicato contro il fatto che qui c'è un solo utente.
- Le richieste di Claude arrivano dall'egress `160.79.104.0/21`.

Da chiudere:

- **Se serve protezione.** I dati sono pubblici e già sul sito di Autostrade: il rischio non è la confidenzialità, è l'abuso della risorsa — qualcuno che trova l'endpoint e lo martella, bruciando i limiti del free tier scelto in [Dove gira il servizio](06-hosting-a-costo-zero.md). Va deciso se questo rischio è reale a questa scala o se è preoccupazione a vuoto.
- **Quale forma prende, se serve.** Le candidate realistiche: authless puro; authless su un path non indovinabile; allowlist dell'egress IP di Anthropic; rate limiting; OAuth completo. Va scelta e motivata contro il costo di implementazione — l'implementazione la faranno agenti AFK one-shot, quindi ogni pezzo di complessità qui è un pezzo che può andare storto.
- **Il rischio dell'allowlist per IP.** È attraente perché costa poco, ma lega la spec a un range che Anthropic può cambiare, e il fallimento sarebbe silenzioso e incomprensibile. Va deciso se accettarlo, e con quale nota nella spec.
- **Cosa scrive la spec** su questo punto, in forma abbastanza precisa da non lasciare la decisione all'implementatore.

## Answer

**Authless puro (`none`), nessuna protezione attiva** — nessuna allowlist per IP, nessun rate limiting,
nessun OAuth, nessun token. La protezione non è *rinviata per pigrizia*: è **sostituita da un piano di
recupero**, perché a questa scala l'unica cosa che vale la pena comprare non è la prevenzione, è la
diagnosticabilità.

Fonti primarie lette il **28/07/2026**, in massima parte con data di aggiornamento su
`developers.cloudflare.com` entro gli ultimi quattro mesi. Le due verifiche di supporto sono riassunte
nel §3 (le difese disponibili e i loro limiti) e nel §4 (quanto vale l'hostname come segreto), e le
misure del §4 sono state prese con query dirette a crt.sh, DNS, urlscan.io e Wayback, non lette da
terzi.

### 1. La domanda «se serve protezione» era mal posta: contava il raggio, e si è misurato

Il ticket presumeva che il rischio fosse «bruciare i limiti del free tier». Il limite vero è più
brutto di come lo si immaginava, e poi si è sgonfiato:

> «**Accounts** on the Workers Free plan have a daily request limit of 100,000 requests, resetting at
> midnight UTC. When a Worker exceeds this limit, Cloudflare returns **Error 1027**.»
> — [workers/platform/limits](https://developers.cloudflare.com/workers/platform/limits/), agg. 05/07/2026

Due fatti dentro questa riga, entrambi documentati:

- Il tetto è **per account, non per Worker**. Un solo Worker abusato porta giù *ogni* Worker
  dell'account.
- Il blocco dura **fino a mezzanotte UTC**, e si ripara da sé. Non c'è danno permanente, non c'è
  addebito: sul Free non esiste overage da pagare, esiste solo il muro.

E la stessa pagina toglie l'unica difesa strutturale che si potesse sperare: «Workers scale
automatically across the Cloudflare global network. **There is no general limit on requests per
second.**» Cioè un abuso brucia 100.000 richieste in minuti, non in giorni.

**Il raggio è stato poi verificato con l'utente: sull'account Cloudflare non c'è nient'altro, né è
previsto.** Quindi il caso peggiore reale non è «la mia infrastruttura giù», è **«questo servizio muto
fino a mezzanotte UTC»** — un fallimento contenuto, rumoroso e a scadenza. È questo che rende la
protezione discrezionale invece che obbligatoria, ed è il motivo per cui il §6 fissa l'account
monouso come **vincolo scritto** e non come osservazione: quel presupposto è l'unico pezzo di questa
decisione che l'utente può invalidare per distrazione.

### 2. Il criterio che decide: quale fallimento si preferisce possedere

Non «quanto è probabile l'abuso» — non è stimabile — ma **come fallisce ciascuna opzione quando
fallisce**.

| Opzione | Come fallisce quando sbaglia | Rumoroso? | Reversibile? |
|---|---|---|---|
| **Authless puro** | solo per abuso reale: servizio muto fino a mezzanotte UTC | **sì** | **da sé** |
| Allowlist IP | il range cambia → Claude prende 403; l'utente vede «il tool è fallito» | **no** | sì, ma solo dopo aver capito |
| Rate limiting | falso positivo per-colo → il tool a volte non risponde | **no** | sì, se lo si collega alla causa |
| OAuth 2.1 | token scaduto/discovery rotta → riconnessione opaca | parzialmente | sì |

L'asimmetria è tutta qui: **il fallimento rumoroso conserva l'opzione, quello silenzioso la
distrugge.** Con authless, se l'abuso arriva lo si vede, si sa perché, e la protezione si aggiunge
*allora* — misurata su un abuso reale invece che immaginato. Con l'allowlist, il giorno che il range
cambia non si scopre niente: si eredita un tool che «a volte non funziona», mesi dopo aver dimenticato
di aver messo un'allowlist, e precisamente nel momento del bisogno.

È lo stesso errore che il [modello della chiusura](04-modello-della-chiusura-programmata.md) vieta —
**sotto-riportare** — spostato dai dati all'infrastruttura: un servizio che tace per una protezione
mal tarata è indistinguibile, per l'utente, da un servizio che dice «nessuna chiusura».

Il secondo argomento è specifico di questa mappa: **l'implementazione la fa un agente AFK one-shot.**
Ogni meccanismo di protezione è codice che può sbagliare in modo invisibile, su un percorso che nessun
test end-to-end esercita (nessuno prova «cosa succede quando Anthropic cambia il range»). La
complessità qui non è pagata in tempo, è pagata in rischio di guasto silenzioso.

### 3. Le opzioni scartate, e perché — una per una

Nessuna è stata scartata «perché authless è più semplice». Ognuna ha un motivo proprio, e tre sono
scartate da un fatto verificato, non da un giudizio.

**Bearer token statico (`static_headers`) — non assumibile, confermato.** Resta come lo aveva letto il
[01](01-capacita-piattaforme-conversazionali.md): «Request header authentication is in beta. This
feature is being slowly rolled out to customers; contact Anthropic for early access»
([connectors/building/authentication](https://claude.com/docs/connectors/building/authentication)).
Metterlo nella spec significherebbe scrivere un requisito che potrebbe non esistere sull'account
dell'utente — esattamente l'assunzione non verificata che le Notes della mappa vietano.

**Token in query string — sconsigliato dai docs e dalla spec MCP.** «The MCP authorization
specification explicitly prohibits access tokens in the URI query string» (stessa pagina). Da non
scrivere in una spec.

**OAuth 2.1 completo — sproporzionato, e non fa nemmeno la cosa giusta.** È supportato out of the box
(`oauth_dcr`, `oauth_cimd`) e sarebbe lavoro reale: PKCE S256, redirect su
`https://claude.ai/api/mcp/auth_callback`, timeout di 10 s su discovery/registration/token. Per **un
utente** e **dati pubblici** il rapporto è assurdo, ma il punto vero è un altro: OAuth protegge la
*confidenzialità*, e qui non c'è confidenzialità da proteggere. Contro l'abuso di quota è la difesa
giusta per il motivo sbagliato, al prezzo massimo.

**Cloudflare Access — l'unica difesa di zona che funzionerebbe su `workers.dev`, ed è chiusa da due
fatti.** È documentata come disponibile proprio lì: «You can use Cloudflare Access to require visitors
to authenticate before accessing your `workers.dev` URL»
([workers/configuration/routing/workers-dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/),
agg. 03/07/2026). Ma un client MCP headless non può fare un login interattivo: servirebbe un service
token via header, cioè `static_headers`, cioè la beta non assumibile. E in più, documentato: «For
Workers fronted by Cloudflare Access, the Cache API is not currently available»
([runtime-apis/cache](https://developers.cloudflare.com/workers/runtime-apis/cache/), agg. 06/07/2026).

**WAF custom rules, Rate Limiting rules, Bot Fight Mode — nessuna superficie su cui configurarle.**
Sono prodotti **di zona** («filtering requests **to a zone**»), e la zona `workers.dev` non è
dell'utente: non esiste un dashboard di zona su cui creare la regola. ⚠️ Questa è un'**inferenza dal
modello di configurazione**, non una frase dei docs: nessuna pagina Cloudflare dice «il WAF non è
disponibile su workers.dev». Il precedente documentato più vicino riguarda un altro prodotto Rules:
«Transform Rules require your Worker to be on a route on a zone you control. **They are not available
for Workers served on `*.workers.dev` domains**»
([gradual-deployments/version-affinity](https://developers.cloudflare.com/workers/versions-and-deployments/gradual-deployments/version-affinity/),
agg. 03/07/2026). Da non citare come se coprisse il WAF. *Nota di scala, comunque decisiva: il piano
Free consente **1 sola** rate limiting rule, con periodo di conteggio **10 s** e mitigazione **10 s**,
chiave **solo IP** — non fermerebbe un abuso distribuito nemmeno se la zona fosse nostra.*

**Rate limiting dentro il Worker — l'opzione più insidiosa, ed è quella con l'argomento più forte
contro.** Esiste un binding GA, quindi tecnicamente disponibile
([runtime-apis/bindings/rate-limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/),
agg. 23/04/2026). Ma i suoi stessi docs lo demoliscono per questo uso:

- «Rate limits that you define and enforce in your Worker are **local to the Cloudflare location** that
  your Worker runs in» — un abuso distribuito su N colo ottiene N volte il limite.
- «the Rate Limiting API is **permissive, eventually consistent**, and intentionally designed to **not
  be used as an accurate accounting system**».
- «It is **not recommended to use IP addresses**… since these can be shared by many users» — e la
  chiave alternativa, essendoci un solo utente legittimo, è una chiave globale: **chi martella
  throttla anche l'utente**, cioè il rate limiter *produce* il fallimento da cui dovrebbe proteggere.
- «Rate limiting bindings are **not currently visible in the Cloudflare dashboard**» — quindi quando
  scatta a vuoto, non c'è dove guardare.
- Il periodo è vincolato a **10 o 60 s**, e ⚠️ la **disponibilità sul piano Free non è verificabile**:
  quella pagina non ha tabella di piano. Sarebbe una seconda assunzione non verificata nella spec.

**Allowlist dell'egress IP di Anthropic — respinta, ed è il punto su cui il ticket chiedeva
esplicitamente una decisione.** Il range è confermato: «Anthropic's outbound traffic to your server
originates from `160.79.104.0/21`»
([connectors/building/authentication](https://claude.com/docs/connectors/building/authentication)), e
la pagina canonica aggiunge «These addresses will not change without notice»
([platform.claude.com/docs/en/api/ip-addresses](https://platform.claude.com/docs/en/api/ip-addresses)).
**Ma la stessa pagina elenca una sezione «Phased out IP addresses» con cinque `/32` dismessi**: il
range *è già cambiato* in passato. «Not without notice» è una promessa di preavviso a chi legge gli
annunci, non di immutabilità — e questo servizio esiste proprio per *non* dover leggere niente. Tre
aggravanti: **non esiste un feed machine-readable** del range (solo prosa HTML, nessun equivalente di
`ip-ranges.json`), quindi nulla si aggiorna da sé; il fallimento è **silenzioso e non attribuibile**;
e l'allowlist **non autentica**, restringe soltanto — il range è pubblico, e chi volesse abusare
dell'endpoint da dentro l'infrastruttura Anthropic (cioè: chiunque con un account Claude e la URL)
passerebbe l'allowlist senza sforzo.

Vale la pena registrare cosa *non* c'è, perché chiude la questione: **Claude non offre nessun altro
segnale di provenienza verificabile.** Niente User-Agent documentato, niente mTLS, nessun header
firmato — l'IP è l'unico segnale esistente, e non è un segreto. (Per contrasto, ChatGPT presenta un
certificato client mTLS gestito da OpenAI; ma ChatGPT era già fuori dal [03](03-canale-primario.md).)

**Il toggle fail-open / fail-closed della rotta — non è una leva.** I docs lo offrono («Fail open:
Bypasses the Worker… Fail closed: Returns a Cloudflare 1027 error page»), ma allo sfondamento della
quota il client MCP prende comunque un errore non-MCP in entrambi i casi. Non c'è niente da scegliere.
⚠️ Lo **status code HTTP** dell'Error 1027 non è documentato da nessuna pagina Cloudflare — quindi il
[11](11-fallimento-silenzioso.md) non deve trattare un codice specifico come un segnale su cui contare.

### 4. Quanto vale l'hostname come segreto debole — misurato, non supposto

Il ticket elencava «authless su un path non indovinabile» fra le candidate. Verificato il 28/07/2026 con
query dirette a crt.sh, DNS e una connessione TLS a un Worker pubblico reale. **Metà dell'hostname non
è segreta e non lo sarà mai; l'altra metà sì.**

**Cloudflare emette un certificato per *account*, non per Worker.** Il certificato servito oggi da un
Worker pubblico reale:

```
subject:        CN=invoice.workers.dev
subjectAltName: *.invoice.workers.dev  (host "generate.invoice.workers.dev" matched)
issuer:         C=US; O=Google Trust Services; CN=WE1   ·   emesso 19/07/2026
```

Conseguenza, confermata su scala: in una pagina da 5.000 record di crt.sh per `%.workers.dev` si
contano **4.982 wildcard `*.<sub>.workers.dev`** e **un solo** hostname completo
`<worker>.<sub>.workers.dev` — e quell'unico non è di Cloudflare, è un utente che nel 2019 ha puntato
un proprio client ACME sul suo Worker. **Il sottodominio dell'account è pubblico in Certificate
Transparency dal momento del deploy, per sempre. Il nome del Worker non entra in CT.**

**Il sottodominio dell'account è anche denso da dizionario:** su 230 parole comuni di 4-9 lettere
provate a livello DNS, **47 sono account registrati e vivi — il 20,4 %**, in meno di un secondo. Non è
un segreto in nessun senso utile.

**Ma la scoperta passiva non raggiunge un Worker mai linkato.** Misurato: Wayback CDX **33.493**
hostname `workers.dev` distinti, RapidDNS ne dichiara **32.761**, urlscan.io ≥ **10.000** (2.659
hostname distinti su ~3.000 righe paginate, di cui il 93 % submit via API), le feed di phishing
**4.416**. Nessuno di questi insiemi contiene altro che **URL che qualcuno ha linkato, condiviso,
sottomesso o fatto crawlare** — e su GitHub non esiste alcun enumeratore dedicato a workers.dev
(ricerche per `workers.dev enumeration|scanner|bruteforce`: **0 repo**). L'abuso di massa documentato
sulla piattaforma (2.447 incidenti nel 2023 → 4.999 nel 2024, +104 %) è **phishing ospitato su**
workers.dev, non scansione **del** namespace.

**Contro un attaccante mirato, invece, il nome non regge**: l'enumerazione è in due stadi — sweep DNS
gratuito per trovare gli account (gli account inesistenti danno NXDOMAIN, mentre dentro un account
vivo esiste un wildcard DNS che risponde a qualunque nome), poi **una richiesta HTTP per tentativo** su
un oracolo che distingue perfettamente i due casi: un nome sbagliato restituisce un corpo fisso di 17
byte, `error code: 1042`, un nome giusto la risposta del Worker. Cloudflare non documenta alcuna
contromisura, e la pagina dei limiti dice «There is no general limit on requests per second».
⚠️ Il comportamento 1042 è **osservato da un solo punto di vista, non un contratto documentato**.

**Verdetto:** l'hostname vale **contro la scoperta opportunistica e nulla contro un attaccante
mirato**. Che è esattamente il profilo di minaccia di questo servizio — non c'è nessuno che ce l'abbia
con noi; c'è, eventualmente, traffico che inciampa. Quindi la riga si scrive, ma **come igiene e non
come difesa**, e con l'entropia messa dove ancora conta: **nel nome del Worker**, perché il
sottodominio dell'account è già pubblico.

**E Claude non è un vettore di fuga**, verificato sui docs: i connettori custom **non** appaiono in
`claude.ai/directory` (solo quelli verificati); le conversazioni condivise **non** includono i dati
delle chiamate MCP («the raw data retrieved from MCP tool calls remains hidden in the shared
snapshot»); la telemetria raccoglie «MCP servers connected (types and count, **not specific
URLs/paths**)». Il vettore di fuga reale documentato è un `.mcp.json` committato in git — **non
applicabile qui**, perché il connettore si aggiunge dalla UI di Claude e la URL non finisce in nessun
file del repo. *Da tenere presente per la spec: la URL del servizio non va scritta nel repo.*

**Obiezione considerata e respinta.** La ricerca su questo punto concludeva da sé che «la mossa corretta
è un bearer header o OAuth sul Worker, o Cloudflare Access davanti», appoggiandosi alla posizione
scritta di Anthropic: «A credential in a URL is a security vulnerability». Non si applica, per due
motivi. Primo, le tre alternative sono **già chiuse** dal §3 e non da una preferenza: `static_headers`
è beta non assumibile, Access richiede un login che un client headless non può fare, OAuth è
sproporzionato. Secondo e più importante: **quella frase parla di credenziali nella URL, e qui non c'è
nessuna credenziale** — né nella URL né altrove. L'hostname non *autorizza* l'accesso a qualcosa di
riservato: i dati sono gli stessi che ASPI pubblica in chiaro. L'unica cosa in gioco è la quota di
richieste, e per quella l'hostname è una riduzione di traffico opportunistico, non un controllo di
accesso. Confondere le due cose porterebbe a pagare un prezzo di confidenzialità per un problema di
disponibilità.

### 5. Cosa scrive la spec

In forma prescrittiva, perché l'implementatore è un agente AFK one-shot che non deve decidere niente
qui.

1. **Il server MCP è authless.** Tipo di auth del connettore: `none`. Nessun controllo su header, IP,
   token o origine della richiesta. **Nessun ramo di codice condizionale sull'autenticazione** — la sua
   assenza è la specifica, non un TODO.
2. **Read-only.** Nessun tool che scriva, nessuno stato mutabile per-utente, nessun segreto nel Worker
   (la fonte ASPI è a sua volta non autenticata — [02](02-cosa-pubblica-autostrade.md)). Questo è ciò
   che rende l'assenza di auth difendibile: **non c'è niente da rubare e niente da corrompere.**
3. **Nome del Worker con entropia, sottodominio dell'account irrilevante.** Il §4 misura che il
   sottodominio è pubblico in CT per sempre e denso da dizionario, mentre il nome del Worker non entra
   in CT: **tutta l'entropia disponibile sta nel nome**, che si sceglie una volta comunque, a costo
   zero. Un suffisso casuale (i vincoli documentati sono: alfanumerici e trattini, ≤ 63 caratteri per
   `workers.dev`, non può iniziare o finire con un trattino). Da scrivere nella spec **come igiene, non
   come difesa** — nessun ramo di codice dipende da questo, e la spec deve dirlo per non far credere a
   un implementatore che l'obscurity sia il meccanismo di sicurezza. **La URL non va scritta in nessun
   file del repo.**
4. **Preview URL disabilitate — e questo non è igiene, è portante.** Cloudflare serve anche
   `<versione-o-alias>-<worker>.<sub>.workers.dev`, authless. Due fatti documentati che lo rendono
   serio: «Preview URLs are enabled by default when `workers_dev` is enabled» e «If Preview URLs have
   been enabled, they are public and available immediately after version creation»
   ([configuration/previews](https://developers.cloudflare.com/workers/configuration/previews/)). E
   soprattutto: le preview **per alias/branch hanno entropia quasi nulla** — `staging-<worker>`,
   `main-<worker>` — quindi chi conosce il nome del Worker ottiene gratis altri bersagli indovinabili,
   annullando il punto 3. Cloudflare stessa ha stretto questo default per un motivo di sicurezza
   (changelog 23/10/2025: la preview URL «would still be live even if you had disabled your Worker's
   `workers.dev` route», esponendo il Worker «to the public Internet»). ⚠️ I docs sono in tensione su
   quale sia il default oggi (una pagina dice «enabled by default», il changelog del 17/09/2025 dice
   «now default to opt-in»): **la spec non deve fidarsi del default, deve scrivere l'opt-out
   esplicito.**
5. **Attenzione documentata alla rotta `workers.dev`:** «If you disable your `workers.dev` route in the
   Cloudflare dashboard but do not update your Worker's Wrangler file with `workers_dev = false`, the
   `workers.dev` route will be **re-enabled the next time you deploy**». Qualunque scelta su quelle
   rotte va scritta in `wrangler.jsonc`, non fatta a mano dal dashboard, o il deploy successivo la
   annulla in silenzio.
6. **Nessuna dipendenza da WAF, Access, rate limiting o binding di rate limiting.** Elencati nella spec
   come **esplicitamente esclusi con motivo**, così che un agente zelante non li «aggiunga per
   sicurezza» — sarebbe la peggiore delle regressioni, perché introdurrebbe un guasto silenzioso in
   nome della robustezza.

### 6. Il piano di recupero — che è dove la decisione porta il suo peso

Sostituisce la protezione, e va nella spec con la stessa forza.

- **Rotazione dell'endpoint come rimedio all'abuso — e il §4 dice che funziona.** Se l'endpoint viene
  trovato e martellato, si **rinomina il Worker**: nuovo hostname, e un minuto da desktop per
  ri-aggiungere il connettore in Claude. La verifica su Certificate Transparency era il rischio vero
  qui — se CT pubblicasse gli hostname completi, un nome nuovo sarebbe riscoperto subito e la rotazione
  non rimedierebbe nulla. **Non li pubblica**: CT vede solo il wildcard di account, quindi un nome
  nuovo torna davvero non scoperto. È questo che rende difendibile tenere la URL come segreto debole —
  **non la forza del segreto, ma la banalità del recupero.** Esiste anche una **seconda leva più
  forte**, documentata: il **sottodominio dell'account** è a sua volta modificabile (dashboard
  *Workers & Pages → Change* accanto a *Your subdomain*, o `PUT
  /accounts/{account_id}/workers/subdomain`) — cioè si può ritirare anche la metà pubblicata in CT.
  Costa poco perché il deployable è uno solo. Costo da dichiarare, perché non è zero: cambiare la URL
  rompe `ui.domain` e obbliga a riconcedere i permessi della UI interattiva. Accettato.
- **Account Cloudflare monouso, come vincolo e non come osservazione.** Oggi l'account non ospita
  altro, ed è *l'unica ragione* per cui il caso peggiore è contenuto. Il giorno che ci finisce
  qualcos'altro, il raggio si allarga in silenzio e niente lo ricorda. Scritto nella spec, quel giorno
  c'è una riga da rileggere. **Se quel vincolo cade, questa decisione va riaperta.**
- **Trigger di escalation dichiarato.** «Authless *per ora*» ha una condizione di uscita precisa: **un
  Error 1027 osservato**, cioè un abuso reale e non immaginato. Solo allora, e nell'ordine: rotazione
  dell'hostname (costo ~1 minuto, nessun codice); se ricorre, rate limiting nel Worker con chiave
  globale, accettandone consapevolmente il difetto del §3; l'allowlist per IP resta l'ultima, mai la
  prima. Fino a quel giorno **non si scrive codice di protezione.**

### 7. Vincoli consegnati ad altri ticket

- **Al [11 — Come il servizio si accorge che la fonte è rotta](11-fallimento-silenzioso.md):**
  l'intero branch authless poggia sul fatto che i guasti siano **rumorosi**. Quindi il servizio non
  deve *mai* rispondere «nessuna chiusura» quando in realtà non ha potuto leggere — che il 11 già
  vietava per la fonte ASPI, e che qui si estende a un secondo modo di rompersi: **il Worker stesso
  bloccato dalla quota.** Il 11 deve anche sapere che lo status code dell'Error 1027 **non è
  documentato**, quindi non è un segnale su cui costruire un ramo.
- **Al [12 — Quale stack e quali librerie](12-stack-e-framework.md):** nessuna libreria di auth,
  nessun middleware di autenticazione, nessuna dipendenza per rate limiting o sessioni. Nota
  collegata: un server MCP **stateless** non ha bisogno di Durable Objects, cioè della classe
  `McpAgent` di Cloudflare — che è il modo più facile di trascinare dentro stato inutile.

### 8. Errata trovata risolvendo questo ticket

Non riguarda questo ticket ma è emersa dalla stessa verifica, e le Notes della mappa vietano di
lasciarla lì: il [07](07-freschezza-dei-dati.md) affermava che **la Cache API non opera sui
sottodomini `workers.dev`**. **È falso secondo i docs attuali**
([runtime-apis/cache](https://developers.cloudflare.com/workers/runtime-apis/cache/), agg. 06/07/2026):
gli ambienti in cui è no-op sono l'editor del dashboard, le preview del Playground e i Worker dietro
Cloudflare Access — non `workers.dev`, di cui la pagina dice soltanto che la query string entra nella
cache key per default. La decisione del 07 **non cambia** (la coalescenza si fa con una variabile
module-global, che basta), ma il motivo scritto era sbagliato. Corretto in
[`assets/freschezza-dei-dati.md`](../assets/freschezza-dei-dati.md) §5 e nel 07 stesso.

**Precisazione su `ui.domain`**, che il [06](06-hosting-a-costo-zero.md) §1 dava come `sha256(serverUrl)`.
La formula esatta, da
[modelcontextprotocol.io/extensions/apps](https://modelcontextprotocol.io/extensions/apps), è lo SHA-256
della URL del server **troncato a 32 caratteri** e usato come sottodominio:
`${hash}.claudemcpcontent.com`. La conseguenza per il 06 non cambia (**cambiare la URL cambia
`ui.domain`**), ma se ne aggiunge una piccola, rilevante qui: essendo un hash di un input a bassa
entropia, **è un oracolo verificabile** — chi possedesse l'hash e una lista di hostname candidati
potrebbe confermare la URL offline. Nessuna fonte mostra quell'hash comparire in un luogo pubblico, e
questo non cambia la decisione: è registrato perché è un modo in più in cui la metà «segreta»
dell'hostname può smettere di esserlo.

### 9. Incertezze residue

Registrate perché le Notes vietano le assunzioni non verificate — nessuna delle tre cambia la
decisione, e questo va detto: tutte e tre riguardano opzioni **scartate**.

1. **Che WAF custom rules, Rate Limiting rules e Bot Fight Mode siano indisponibili su `workers.dev`**
   è **inferito** dal modello di configurazione di zona e dal precedente documentato delle Transform
   Rules, non affermato da nessuna pagina Cloudflare. Irrilevante: sono scartate anche nel caso fossero
   disponibili (1 regola, chiave IP, finestra 10 s sul Free).
2. **La disponibilità del binding di rate limiting sul piano Free** non è verificabile dai docs. Da
   riverificare **solo** se il trigger di escalation del §6 scatta davvero.
3. **Lo status code HTTP dell'Error 1027** non è documentato. Consegnato al 11 come cosa su cui *non*
   contare.
4. **L'oracolo `error code: 1042`** sui nomi di Worker inesistenti è **osservato da un solo punto di
   vista**, non un contratto documentato (la pagina `error-1042` non esiste sui docs Cloudflare). Non
   cambia il verdetto del §4 — anche se il comportamento cambiasse, l'enumerazione resterebbe possibile
   per altra via, e la spec non ci appoggia niente.
5. **Il default attuale delle Preview URL** è ambiguo tra due pagine Cloudflare (§5 punto 4). Gestito
   nel modo giusto: la spec scrive l'opt-out esplicito e non si fida del default.
6. **Il tasso di indicizzazione di `workers.dev` sui motori di ricerca** non è misurabile
   (Bing e DDG bloccano lo scraping). Verificato però che le risposte `workers.dev` **non portano un
   `x-robots-tag` di default** e che i docs Cloudflare chiedono di aggiungerlo a mano per escludere
   l'indicizzazione — quindi «non indicizzato» non è un default su cui contare, ed è un motivo in più
   per non linkare mai la URL da nessuna parte.
