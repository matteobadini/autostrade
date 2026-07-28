# Verifica sul telefono della UI interattiva

Type: task
Status: resolved
Blocked by: 03

## Question

L'unica incertezza rimasta da [la ricerca sulle capacità delle piattaforme](01-capacita-piattaforme-conversazionali.md) che cambia una decisione a valle: **un connettore custom, non presente nella Connectors Directory, renderizza MCP Apps UI nell'app mobile?**

Nessuna fonte primaria lo afferma per i connettori custom — l'help center elenca solo partner di Directory con badge "Interactive". È fortemente implicato dai docs sviluppatore (il `ui.domain` è calcolato localmente da hash della URL del server, il flusso descrive un prompt "Always allow", nessun gate di approvazione è documentato), ma implicato non è verificato. È esattamente il tipo di assunzione che le Notes della mappa vietano.

Conta perché [Che forma ha la risposta, e chi la ragiona](08-forma-della-risposta.md) ha due esiti diversi a seconda della risposta: con UI strutturata, mostrare i cantieri grezzi accanto al verdetto è gratuito e visivo; senza, tutto deve stare in prosa.

Non è una decisione: è lavoro manuale che sblocca una decisione. Si chiude guardando.

**Checklist:**

1. Mettere in piedi un server MCP minimale su un endpoint HTTPS pubblico raggiungibile — throwaway, non il servizio vero. Un tool che restituisce una resource `ui://` con un HTML banale ("ciao" e un bottone che cambia colore) è sufficiente.
2. Aggiungerlo come connettore custom da Claude web o desktop (`Settings > Connectors > Add custom connector`), authless.
3. Invocare il tool **dall'app Claude su telefono** e guardare cosa appare: la card interattiva, oppure il testo grezzo di fallback.
4. Se appare, notare quale display mode funziona (inline card, fullscreen) e se c'è un prompt di autorizzazione una-tantum.
5. Nel passaggio, verificare anche i due punti minori aperti: se la sezione "Request headers" (`static_headers`) è visibile nel dialog "Add custom connector" di questo account, e confermare che il connettore aggiunto da desktop appaia effettivamente su mobile.
6. **Aggiunto da [Quale canale primario](03-canale-primario.md).** Verificare se il connettore va **riabilitato a ogni conversazione**. La ricerca 01 ha rilevato che i connettori si accendono dal `+` → Connectors *per conversazione*; se fosse così a ogni apertura, mangerebbe metà del vantaggio in gesti su cui poggia l'intera premessa della frizione. Contare i tocchi reali dall'apertura dell'app alla risposta, su una conversazione nuova.

**Risposta attesa**: sì/no sul rendering UI da mobile per un connettore custom, più i fatti raccolti ai punti 4, 5 e 6, che entrano nella spec come vincoli verificati. Il conteggio dei gesti del punto 6 è il numero da confrontare con i 6-7 gesti di oggi.

## Answer

**Sì, e senza asterischi: un connettore custom rende MCP Apps UI nell'app Claude su iPhone.** La prova non è un racconto — la card ha rimandato al server il proprio contesto host da dentro l'app:

```json
{ "platform": "mobile", "hostInfo": { "name": "claude-ios", "version": "1.260716.0" },
  "deviceCapabilities": { "touch": true, "hover": false }, "displayMode": "inline" }
```

Log completo in [`assets/campioni/esito-ui-mobile-2026-07-28.jsonl`](../assets/campioni/esito-ui-mobile-2026-07-28.jsonl) (42 righe, web e mobile nella stessa sessione). Con questo cade l'ultima assunzione non verificata della [ricerca 01](01-capacita-piattaforme-conversazionali.md), e [Che forma ha la risposta](08-forma-della-risposta.md) può contare sulla UI strutturata invece di ripiegare sulla prosa.

**Tutti e tre i livelli di interattività funzionano da mobile**, non solo il rendering: il tocco locale (cambio colore), il **round-trip verso il server** (`tocco_confermato` è partito dal telefono e sta nel log) e il **passaggio a fullscreen concesso** (`ui/request-display-mode` → `{"mode":"fullscreen"}`, con `displayMode` che nell'evento successivo risulta effettivamente `fullscreen`). Nessun gate di Directory, nessun badge "Interactive" richiesto.

### 1. La variante da 390 KB è quella che ha reso — su entrambe

Il dubbio che ha motivato la seconda card si chiude in senso rassicurante: **`card.html` con l'SDK reale (389,6 KB inline) ha reso sia su web sia su iOS**. `card-min.html` non è mai stata letta da un dispositivo. Quindi **nessun tetto pratico alla dimensione di una resource `ui://` sotto i ~390 KB**, e l'implementazione può usare l'SDK ufficiale senza contorsioni per dimagrire il bundle. Il limite dei ~150.000 caratteri documentato per i *risultati dei tool* non si applica alle resource.

### 2. Le capability dell'host **differiscono fra web e mobile** — misurate

Questo è il fatto meno prevedibile e il più vincolante per il [08](08-forma-della-risposta.md) e il [12](12-stack-e-framework.md):

| capability | web | mobile (iOS) |
|---|---|---|
| `serverTools`, `serverResources`, `openLinks`, `logging`, `updateModelContext` | sì | sì |
| `downloadFile` | **sì** | **no** |
| `sandbox` | **sì** | **no** |
| `message` | solo `text` | `text` **+ `image`** |

Conseguenza operativa: **la UI va feature-detected, non assunta.** Qualunque cosa poggi su `downloadFile` (esportare le chiusure, salvare un file) funziona sul desktop e **sparisce sul telefono**, che è il canale primario. Da trattare come vincolo scritto, non come dettaglio.

### 3. Numeri di layout, contro-intuitivi

- **`safeAreaInsets` è `{0,0,0,0}` su mobile e `{12,12,12,12}` su web** — l'opposto di quanto suggeriscono le design guidelines, che dedicano al tema una sezione mobile. Non ci si può appoggiare per il padding: va messo di suo.
- **Viewport inline su iPhone: 343×100 px** (contro 719×150 su web). È lo spazio reale per la risposta, e conferma la regola «max 2 azioni, 4-5 data point» come limite fisico, non stilistico.
- In fullscreen il viewport riportato è `0×0` **nell'istante subito dopo il cambio modo**: misurarlo lì è una race, va riletto dopo un frame.
- **`locale` non dice la lingua dell'utente**: web `en-US`, mobile `en-IT`, con `timeZone: "Europe/Rome"` su entrambi. Per un servizio che risponde in italiano, la lingua va decisa dal servizio (o dalla conversazione), **non** letta da `locale`.

### 4. Claude sonda `/.well-known` anche su un server authless — e questo smentisce i docs

Prima di ogni `initialize`, tre GET, con `python-httpx/0.28.1` e `clientInfo: {"name":"Anthropic"}`:

```
GET /.well-known/oauth-protected-resource/mcp
GET /.well-known/oauth-protected-resource
GET /.well-known/oauth-authorization-server
```

La documentazione descrive la discovery OAuth come **innescata da un 401**, che qui non arriva mai: la sonda è invece **incondizionata**. Nel banco di prova ha funzionato perché Express risponde 404 di default. **Vincolo per l'implementazione:** il Worker deve rispondere **404 pulito** su quei tre percorsi — un 500, un timeout o un catch-all che restituisce l'endpoint MCP rischia di far fallire la registrazione del connettore, e sarebbe un guasto in fase di setup, difficile da leggere. Nota per il [09](09-superficie-pubblica-e-auth.md): non cambia la decisione authless, ma aggiunge tre percorsi alla superficie pubblica che qualcuno sonderà comunque.

### 5. Un `initialize` per conversazione è falso: **sette** handshake, da quattro identità

Il server ha visto quattro `clientInfo` distinti, tutti con UA `Claude-User` tranne il prober:

`Anthropic` (python-httpx, la sonda OAuth) · `Anthropic/Toolbox` · `Anthropic/ClaudeAI` · `claude-ai/0.1.0`

**Conferma che lo stateless è la scelta giusta** e aggiunge un vincolo: qualunque effetto collaterale agganciato a `initialize` — un `fetch()` della fonte, un contatore, un log — si **moltiplica per ~4-7**, non per uno. Rilevante per [Quando leggiamo la fonte](07-freschezza-dei-dati.md): il fetch on-demand va agganciato alla **chiamata del tool**, non all'handshake, altrimenti il conteggio delle letture verso ASPI si moltiplica silenziosamente.

Il client dichiara l'estensione come `{"io.modelcontextprotocol/ui":{"mimeTypes":["text/html;profile=mcp-app"]}}` — il mime type è confermato **dai due lati**.

### 6. Cosa resta non osservato

Il punto 5 della checklist (sezione "Request headers" nel dialog) e il **punto 6 (conteggio dei gesti, e se il connettore va riabilitato a ogni conversazione)** non sono stati riportati e **non si derivano dal log**: due burst di `initialize` a 14:17 e 14:20 dicono che ci sono state due sessioni, non se sia servito un tocco per riaccendere il connettore. Il conteggio dei gesti è il numero che regge la premessa della frizione di tutta la mappa, quindi non si perde: diventa [Quanti gesti servono davvero, dall'app chiusa alla risposta](15-conteggio-dei-gesti.md).

Nota sul metodo: `req.ip` è risultato `127.0.0.1` per ogni richiesta, perché il tunnel ngrok termina in locale. L'IP di origine di Anthropic non è osservabile così — servirebbe `X-Forwarded-For`. Non intacca il [09](09-superficie-pubblica-e-auth.md), che respinge l'allowlist per IP su altre basi, ma chiude la porta a raccogliere quel dato da questo banco.

## Comments

**2026-07-28 — il punto 1 è fatto; restano solo i passaggi che richiedono il telefono.** Il ticket torna `open` di proposito: non è risolto, ma la metà AFK non va rifatta. Chi lo riprende parte da [`assets/prova-mcp-ui/README.md`](../assets/prova-mcp-ui/README.md).

Il banco di prova esiste in [`assets/prova-mcp-ui/`](../assets/prova-mcp-ui/): server MCP stateless su Streamable HTTP, authless, un tool che restituisce una resource `ui://`. **Verificato con `curl` in locale** — `initialize` risponde, `tools/list` espone `_meta.ui.resourceUri` nelle due forme, `resources/read` restituisce il mime type esatto `text/html;profile=mcp-app` (**non** `text/html+skybridge`, che è la stringa OpenAI), e il round-trip card→server scrive su `esito.jsonl`. Quindi se la card non rendesse sul telefono, non sarebbe per un errore di protocollo.

Tre scelte fatte nel costruirlo, che cambiano cosa il ticket potrà concludere:

1. **La card riporta al server il proprio contesto host** (`platform`, `deviceCapabilities.touch`, `safeAreaInsets`, `hostInfo`, viewport) chiamando un tool `registra_esito` con `_meta.ui.visibility: ["app"]`. Un record `platform: "mobile"` in `esito.jsonl` **è** la risposta al ticket, in forma verificabile invece che aneddotica — e arriva da solo, senza toccare nulla.
2. **Due varianti della card**, ~390 KB con l'SDK reale e ~5 KB con l'handshake scritto a mano. Il bundle grosso è tale perché l'SDK tira dentro `zod` e la CSP di default vieta il CDN; nessun documento dichiara un tetto alla dimensione di una resource `ui://`. Senza la variante leggera, un mancato rendering sarebbe **inconcludente** — «connettori custom no» e «resource troppo grossa» darebbero lo stesso schermo.
3. **Il log traccia ogni richiesta**, con `percorso` e `ua`: cade dentro gratis se Claude sonda `/.well-known` su un server authless — i docs dicono che la discovery OAuth parte da un 401, che qui non arriva mai. Fatto utile al [09](09-superficie-pubblica-e-auth.md).

Trovato risolvendo il punto 1, e da tenere per l'implementazione: `_meta.ui.domain` **non** va impostato (`sha256(url)[0:32] + ".claudemcpcontent.com"`, calcolato a mano, non derivato dall'SDK) — serve solo a chi fa OAuth dentro la card, e sbagliarlo **blocca** il rendering con `ui.domain mismatch`. Idem `getUiCapability()`, che non dichiara nulla ma **legge** l'estensione dichiarata dal client.

Non fatto, e perché: **il tunnel non è stato avviato** — esporre una porta locale su internet è stata negata in sessione, ed è comunque un gesto che va accompagnato dai tocchi sul telefono, che nessun agente può fare. I punti 2-6 della checklist restano interi.
