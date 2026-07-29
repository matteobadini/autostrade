# Dove gira il servizio, a costo zero e in piedi da solo

Confronto dei free tier, verificato con fonti primarie datate il **27/07/2026**.
Risolve il ticket [06-hosting-a-costo-zero](https://github.com/matteobadini/autostrade/issues/6).

Rapporti grezzi per famiglia di piattaforme in [`ricerca-hosting/`](hosting/); il benchmark del parse è [`ricerca-hosting/bench-parse.mjs`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/ricerca-hosting/bench-parse.mjs).

---

## Risposta in una riga

**Cloudflare Workers**, su hostname `*.workers.dev`, piano Free, senza carta di credito. Piano B: **Google Cloud Run**.

È l'unica piattaforma che soddisfa i cinque requisiti duri con documentazione di prima parte su ognuno, *e* l'unica in cui il cold start — la voce che entra direttamente nel budget di frizione — è strutturalmente assente invece di essere "probabilmente accettabile".

---

## 1. I requisiti, ricavati dai ticket bloccanti

Non sono desiderata: sono vincoli già fissati, e la ricerca li ha usati come filtro.

| # | Requisito | Da dove viene |
|---|---|---|
| 1 | Endpoint **HTTPS pubblico con hostname stabile** su sottodominio gratuito della piattaforma | [01](https://github.com/matteobadini/autostrade/issues/1): la URL si registra **una volta** in Claude; e `ui.domain` delle MCP Apps è `sha256(serverUrl)`, quindi la URL è portante due volte. Se cambia, si rompe il connettore *e* la UI |
| 2 | **MCP Streamable HTTP**: POST che risponde `application/json` o SSE; nessun cap di durata che spezzi lo stream | [03](https://github.com/matteobadini/autostrade/issues/3) |
| 3 | **Authless**, read-only, nessun segreto da custodire | [03](https://github.com/matteobadini/autostrade/issues/3) |
| 4 | Una `fetch()` HTTPS in uscita verso host terzo + `JSON.parse` + filtro in memoria. **Nessun browser headless** | [02](https://github.com/matteobadini/autostrade/issues/2) |
| 5 | **Costo ricorrente zero a tempo indefinito**, carta di credito preferibilmente non richiesta | Notes della mappa |

E il profilo d'uso che riordina le priorità: **un utente, 1-2 invocazioni a settimana.**

Questo ribalta il criterio abituale. Le quote (richieste/mese, banda, invocazioni) sono **irrilevanti** — qualunque free tier le regge di tre ordini di grandezza. Contano solo tre cose, e sono tutte e tre modi di morire:

- **Il cold start**, perché il servizio è *sempre* freddo. Non c'è nessun traffico che tenga caldo un container: ogni singola domanda dell'utente paga il primo colpo.
- **La sospensione o cancellazione per inattività**, che è il modo più probabile in cui questa cosa muore in silenzio tra sei mesi.
- **Le clausole di licenza**, perché la subscription Claude è aziendale.

---

## 2. Il confronto

| Piattaforma | Free vero e indefinito? | Carta? | Dorme / cancella per inattività? | Cold start | Hostname stabile gratis | SSE | Cron gratis | Storage gratis |
|---|---|---|---|---|---|---|---|---|
| **Cloudflare Workers** | **sì** | **no** | **nessuna policy documentata** | **~0** (isolate pre-caricato sul ClientHello TLS) | `*.workers.dev` | sì | sì (Cron Triggers) | KV 1 GB, D1 5 GB, R2 10 GB, Durable Objects |
| Deno Deploy | sì | non verificato | **sì — disabilita a 30 gg, cancella a 37** | non dichiarato | `*.deno.dev` | sì | `Deno.cron()` | KV 1 GiB |
| Google Cloud Run | sì (perpetuo) | **sì, account di fatturazione** | nessuna policy documentata | secondi (non quantificato da fonte primaria) | `*.run.app` | sì (timeout fino a 3600 s) | Cloud Scheduler | — |
| AWS Lambda + Function URL | sì (perpetuo) ma vedi nota | sì, per non chiudere l'account | **l'account "Free Plan" si autochiude a 6 mesi** | non quantificato | URL della Function | sì (`RESPONSE_STREAM`) | EventBridge | — |
| Netlify Free | sì | no | nessuna policy, ma clausola discrezionale ampia | non dichiarato | `*.netlify.app` | Functions sì | Scheduled Functions | Blobs |
| Vercel Hobby | sì | no | nessuna policy | non dichiarato | `*.vercel.app` | sì | Cron (limitato) | Blob, Edge Config |
| Val Town | sì | no | nessuna policy trovata | «no cold starts, sub-50ms» (dichiarato) | sì | sì | sì | blob + sqlite |
| Render Free | sì | no | **dorme a 15 min** | **30-60 s documentati** | `*.onrender.com` | sì | no | no (niente disco) |
| Koyeb Free | sì | non verificato | dorme a 1 h | 1-5 s (dal blog Koyeb) | sì | non verificato | non verificato |
| Fly.io | **no** — free tier chiuso ai nuovi | sì | n/a | n/a | | | | |
| Railway | **no** — solo trial a credito | sì | n/a | n/a | | | | |
| Hugging Face Spaces | **no** — gli Space Docker richiedono PRO | | | | | | | |
| Oracle Always Free VM | sì | sì | **sì — reclama le istanze sotto il 20% di utilizzo** | n/a | **no** (solo IP, nessun hostname gestito) | | | |

---

## 3. Perché Cloudflare Workers

### Il cold start non esiste, e non per fortuna

Le altre piattaforme si difendono dal cold start tenendo caldo un container — cioè esattamente ciò che 1-2 richieste a settimana non fanno. Workers non ha il problema: gli isolate V8 non sono container, e Cloudflare documenta che l'isolate viene **pre-caricato al `ClientHello` TLS**, quindi i ~5 ms di avvio si nascondono dentro l'handshake, sotto il RTT di rete ([blog Cloudflare](https://blog.cloudflare.com/eliminating-cold-starts-with-cloudflare-workers/)).

È l'unico caso in cui il primo colpo costa quanto il centesimo. Su Render, per confronto, il primo colpo costa **30-60 secondi documentati** — da solo mangia sei volte il budget di frizione e riporta il servizio a essere peggio della UI che stiamo scappando.

### Nessuna policy di cancellazione per inattività

Cercata su docs, changelog, ToS e forum: **non esiste**. È un'assenza di prova, non una prova di assenza, e va registrata come tale — ma il confronto è con piattaforme che hanno una policy *esplicita e ostile*:

- **Deno Deploy** disabilita le revisioni senza traffico da 30 giorni e le **cancella dopo altri 7** ([changelog](https://docs.deno.com/deploy/changelog/)). A 1-2 viaggi a settimana non scatta di norma, ma **basta una vacanza di cinque settimane** e il servizio è morto. È letteralmente il fallimento silenzioso che il ticket chiedeva di escludere.
- **Oracle** reclama le istanze always-free il cui 95° percentile di utilizzo su 7 giorni resta sotto il 20%. Un servizio interrogato due volte a settimana lo trippa con certezza.
- **Render** e **Koyeb** dormono per progetto, non per policy: è il cold start, non la cancellazione. Ma con 30-60 s di risveglio è lo stesso esito pratico.

### Costo zero verificato, senza carta

«Start building for free — no credit card required» ([cloudflare.com/plans](https://www.cloudflare.com/plans/)). Nessuna clausola di uso non commerciale trovata sul piano Workers Free — il che è il discriminante contro Vercel (§4).

Il carico è a tre ordini di grandezza dai limiti: 100.000 richieste/giorno contro ~2 a settimana.

### Il vincolo davvero stretto — 10 ms di CPU — è stato misurato, non stimato

Il piano Free dà **10 ms di CPU time per invocazione** ([limits](https://developers.cloudflare.com/workers/platform/limits/)). Non è il wall-clock: l'attesa sulla `fetch()` non conta, quindi la latenza di rete verso ASPI è gratis. Ma il `JSON.parse` di 1,06 MB conta tutto, e su un budget di 10 ms era l'unico rischio capace di squalificare la piattaforma.

Misurato su V8 (Node 24) con il campione reale da 1.063.950 byte, 387 eventi:

| Operazione | Tempo CPU |
|---|---|
| `JSON.parse` dell'intero feed | **~1,0 ms** (mediana; 1,8 ms al primo giro) |
| filtro su campi (`c_str`/`t_str`) sui 387 eventi | **~0,03 ms** |
| gunzip degli 82 KB, se mai servisse a mano | 0,64 ms |

**Totale realistico ~1,2 ms su 10 disponibili: un fattore 8 di margine.** Il rischio è chiuso.

Due precisazioni che diventano vincoli di spec:

- Il filtro va fatto **per accesso ai campi**. Un `JSON.stringify` per evento come scorciatoia di ricerca testuale costa ~1,0 ms invece di 0,03 — trenta volte tanto, e brucia il margine per niente.
- La `fetch()` di Workers decomprime da sé: il gunzip manuale non è nel percorso.

### MCP è un percorso di prima parte, non un adattamento

Cloudflare ha una guida dedicata «Build a Remote MCP server» che copre **esplicitamente il caso authless su Streamable HTTP**, con template a un comando (`remote-mcp-server-authless`) ([docs](https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/)). È l'unica piattaforma esaminata dove il percorso esatto che ci serve — remoto, Streamable HTTP, senza auth — è quello documentato dal vendor.

---

## 4. Chi è stato escluso, e perché

**Vercel Hobby — squalificato dalla licenza, malgrado la migliore DX.** Ha la tooling MCP più matura (`mcp-handler`, quick-start authless, test con MCP Inspector), e sarebbe stata la scelta ovvia. Ma le [Fair Use Guidelines](https://vercel.com/docs/limits/fair-use-guidelines) (lette 27/07/2026) dicono:

> «Hobby teams are restricted to non-commercial personal use only... Commercial usage is defined as any Deployment that is used for the purpose of financial gain of **anyone** involved in **any part of the production** of the project, including a paid employee or consultant writing the code.»

Un dipendente che scrive il codice è nominato per esteso nella definizione. Con una subscription Claude aziendale e un tool costruito da un dipendente, questa non è una zona grigia in cui scommettere l'unico endpoint del servizio: è precisamente il caso che la clausola descrive. Netlify dice l'opposto in modo altrettanto esplicito («you can deploy commercial projects»), ma non ha documentazione MCP di prima parte e nessun dato ufficiale sul cold start.

**AWS Lambda — trappola sull'account, non sul servizio.** Il tier always-free è perpetuo e le Function URL con `AuthType: NONE` darebbero l'endpoint giusto con streaming. Ma il flusso di iscrizione attuale è un «Free Plan» che **autochiude l'account a 6 mesi** o all'esaurimento dei crediti: per sopravvivere serve convertirlo (resta a 0 $, ma vuole una carta). Un requisito di manutenzione con una scadenza è l'opposto di «in piedi da solo».

**Google Cloud Run — il piano B, non il piano A.** Quote perpetue enormi (2M richieste, 360k GiB-s, 180k vCPU-s al mese), `min-instances=0` gratis da fermo, URL `*.run.app` stabile con `--allow-unauthenticated`, timeout fino a 3600 s. Perde su due punti: pretende un account di fatturazione con metodo di pagamento anche per non spendere mai nulla, e paga un cold start di container che nessuna fonte primaria quantifica — su un servizio sempre freddo, un'incognita nel percorso critico.

**Fly.io, Railway, Hugging Face Spaces — non hanno un free tier applicabile.** Fly ha chiuso il free tier ai nuovi utenti; Railway offre solo un trial a credito; su HF gli Space Docker (i soli capaci di ospitare un server HTTP arbitrario) richiedono PRO.

---

## 5. I vincoli che la spec deve rispettare

Questi sono l'output operativo del ticket: entrano nella spec come dati, non come raccomandazioni.

| Vincolo | Valore | Conseguenza |
|---|---|---|
| Runtime | `workerd`, isolate V8 | **Il linguaggio è TypeScript/JavaScript.** Non è più una scelta aperta |
| CPU per invocazione | 10 ms | Margine misurato 8×. Vietato: `JSON.stringify` del feed o per-evento, crypto sull'intero payload, qualunque lavoro O(payload) evitabile |
| Memoria | 128 MB per isolate | Ampia: il working set misurato è nell'ordine delle decine di MB |
| Wall clock | nessun limite documentato per Worker su HTTP, finché il client resta connesso | SSE dello Streamable HTTP non è a rischio di troncamento |
| Subrequest | 50 per invocazione (Free) | Ne serve **una** |
| API Node | disponibili solo via flag `nodejs_compat` (automatico con compat date ≥ 2025-09-01) | Preferire API web standard; se l'SDK MCP pretende built-in Node, il flag va messo in `wrangler.jsonc` esplicitamente |
| Hostname | `<worker>.<subdominio-account>.workers.dev`, gratuito e automatico | **Non rinominare mai il Worker né il sottodominio dell'account dopo la registrazione in Claude**: sono le due azioni che cambiano la URL, e la URL è portante anche per `ui.domain` |
| Cron Triggers | inclusi nel Free (intervallo minimo 1 min, ~5 trigger — *verifica debole*) | Uno snapshot schedulato è **possibile** a costo zero |
| Storage | KV 1 GB (100k letture/gg, 1k scritture/gg), D1 5 GB, R2 10 GB, Durable Objects SQLite senza addebito storage sul Free | Uno snapshot persistente è **possibile** a costo zero |
| Durable Objects | sul piano Free dal 07/04/2025, solo SQLite-backed | Rilevante perché la classe `McpAgent` di Cloudflare (sessioni MCP stateful) ci si appoggia. Un server MCP **stateless** non ne ha bisogno affatto |

**Nota per [Quando leggiamo la fonte](https://github.com/matteobadini/autostrade/issues/7):** l'hosting **non forza** la strategia di freschezza. Sia il fetch a ogni domanda (una subrequest su 50, ~1,2 ms di CPU) sia lo snapshot schedulato (Cron Triggers + KV, entrambi gratis) stanno dentro il free tier. La decisione resta libera e va presa sul merito — latenza, robustezza, fallimento silenzioso — non sul costo. Attenzione a un solo numero: **1.000 scritture KV al giorno** significa che un cron più frequente di ~ogni 90 secondi non ci sta, il che è comunque più fitto della rigenerazione a 60 s della fonte.

---

## 6. Incertezze residue

Registrate perché le Notes della mappa vietano le assunzioni non verificate.

1. **Nessuna policy Cloudflare di cancellazione per inattività — cercata, non trovata.** Assenza di documentazione, non garanzia. È il rischio residuo principale, ed è mitigato dal fatto che il ripristino costerebbe un `wrangler deploy`.
2. **Cron Triggers: intervallo minimo di 1 minuto e ~5 trigger per account Free** vengono da un aggregatore, non da una pagina Cloudflare citata direttamente. Da riverificare *solo se* il ticket 07 scegliesse lo snapshot schedulato.
3. **Nessun tetto di banda documentato** sul Free per Workers (a differenza di Deno, che dichiara 20 GB/mese). Irrilevante a questo volume.
4. **Durata massima di uno stream SSE su Workers**: nessun documento ufficiale trovato; solo discussione di forum sugli errori 524, che riguarda origin dietro la CDN, non i Worker. La pagina dei limiti dice esplicitamente che non c'è cap finché il client resta connesso.
5. **Il benchmark del parse è su Node 24, non su `workerd`.** Stesso motore V8, e il margine è 8×, quindi la conclusione tiene largamente; ma il numero esatto su Workers non è misurato.
6. **`*.workers.dev` è documentato da Cloudflare come «a Free website... intended for personal or hobby projects that aren't business-critical»**, con raccomandazione di dominio custom «for production». Non è una clausola di uso commerciale, è un consiglio di affidabilità — e per un tool personale è accettato. Se un giorno il servizio dovesse diventare business-critical, la porta d'uscita è un dominio custom, che però **cambia la URL** e va quindi fatto *prima* di registrare il connettore, non dopo.
