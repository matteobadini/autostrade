# Freschezza dei dati: misure sul campo

Asset del ticket [07 — Quando leggiamo la fonte](https://github.com/matteobadini/autostrade/issues/7).

Tutte le misure sono su `viabilita.autostrade.it/json/previsioni.json`, confrontando lo snapshot
salvato `campioni/previsioni-2026-07-27.json` (27/07/2026 21:20 CEST) con una lettura dal vivo del
**28/07/2026 12:20 UTC** — cioè a **15 ore di distanza**. Script in `ricerca-freschezza/`.

## 1. La fonte, dal vivo

```
HTTP/2 200 · time_total 0.307 s · 71 054 byte (gzip) · content-type application/json
last-modified: Tue, 28 Jul 2026 12:19:36 GMT     (49 s prima della richiesta)
etag: W/"5f62eb7bead086205f115e3de662becf"        (weak)
server: cloudflare · cf-cache-status: DYNAMIC
x-amz-id-2 / x-amz-request-id / x-amz-meta-title: previsioni
```

Fatti nuovi rispetto a [`fonte-dati-aspi.md`](fonte-dati-aspi.md) §2:

- **Nessun header `Cache-Control`, `max-age` o `Expires`.** La fonte non dichiara alcuna TTL: qualunque
  politica di cache è nostra e solo nostra.
- **`cf-cache-status: DYNAMIC`** — Cloudflare sta davanti a un bucket S3 ma *non* cachea questo oggetto.
  Ogni nostra richiesta arriva all'origine. Non c'è una CDN a proteggerci, né a rallentarci.
- L'`ETag` è **weak** (`W/`). Irrilevante per `If-None-Match`, che funziona comunque, ma va notato:
  non è un hash dei byte su cui fare affidamento come identità.
- Latenza confermata a **0,31 s** da rete domestica, coerente con lo ~0,3 s già misurato.

## 2. Quanto cambia l'informazione a monte

Questa era la seconda domanda del ticket, e la risposta smentisce l'ipotesi che la conteneva
(«se la lista cambia una volta al giorno, uno snapshot notturno è ampiamente sufficiente»).

In **15 ore**, su 387 eventi di partenza:

| | n |
|---|---|
| eventi vecchi → nuovi | 387 → 340 |
| `c_ele` rimossi | 58 — di cui **51 semplicemente scaduti** (`d_sto` passato) |
| `c_ele` **svaniti senza scadere** = *cancellazioni* | **7**, di cui **4 su A14** per notti future (29/07, 31/07) |
| `c_ele` aggiunti | 11 — di cui **8 iniziano entro 48 h**, **6 su A14**, tutti con id `20260728_*` (creati oggi) |
| comuni con modifica **sostanziale** | **25 / 329** — campi `d_sta`, `indisponibilita`, `t_des_it`, `n_km_ini` |

Note su singoli campi:

- `imm` cambia su **79** eventi comuni, sempre `"0"` → `"1"`. È un flag, non un contenuto: va
  **escluso** da qualunque confronto che voglia rilevare un cambiamento reale.
- `d_agg` (epoch ms, popolato **387/387** e **340/340**) è il timestamp per-chiusura di ultimo
  aggiornamento. Non era documentato in `fonte-dati-aspi.md`. È il rilevatore di cambiamento
  naturale a livello di evento.
- `n_km_ini` è cambiato su 5 eventi A01: **anche la posizione viene corretta a posteriori**, non solo
  gli orari.
- `n_ver` resta `0` su tutti gli eventi in entrambe le letture: campo versione non usato dalla fonte.

## 3. Il costo di uno snapshot stantio — il numero che decide

Per ogni evento che **inizia entro 48 ore** (180 nel feed dal vivo), quanti sono stati pubblicati o
modificati *dopo* uno snapshot di età T? Sono esattamente gli eventi su cui uno snapshot di quell'età
risponderebbe con dati sbagliati o non risponderebbe affatto.

| età dello snapshot | eventi imminenti sbagliati/mancanti | su A14+A13 |
|---|---|---|
| 1 h | 6 / 180 (3 %) | — |
| 6 h | 12 / 180 (7 %) | 4 / 32 |
| 12 h | 13 / 180 (7 %) | 4 / 32 |
| **24 h** | **32 / 180 (18 %)** | **6 / 32** |
| 48 h | 35 / 180 (19 %) | 6 / 32 |

E la distribuzione del **preavviso** (da `d_agg` a `d_sta`):

```
min 9,0 h · p10 35,0 h · p25 148,6 h · p50 177,0 h · p75 226,0 h · max 370,8 h
preavviso < 24 h:  21 / 340
preavviso < 48 h:  34 / 340
preavviso negativo: 0 / 340
```

Letture:

- Il preavviso **mediano è di 7 giorni** — la gran parte dei lavori è pubblicata con largo anticipo,
  come l'intuizione del ticket suggeriva.
- Ma il **minimo è 9,0 ore**, e **21 chiusure su 340 escono con meno di 24 ore di preavviso**. Una
  chiusura pubblicata alle 11:00 per la notte stessa alle 21:00 è dentro il regime normale della fonte.
- Uno **snapshot notturno** — l'ipotesi che il ticket dava per «ampiamente sufficiente» — è
  precisamente il caso peggiore: alle 21:00 ha 17-18 ore e **non vede la chiusura pubblicata quella
  mattina per quella notte**. Nel campione, **6 chiusure su 32 su A14/A13**.
- Il preavviso non è mai negativo: la fonte non ritocca una chiusura dopo che è iniziata. Non serve
  rileggere per gli eventi già in corso.

**Questo trasforma la scelta da questione di costo a questione di correttezza.** Il principio fissato
nel [ticket 04](https://github.com/matteobadini/autostrade/issues/4) — «sovra-riportare è l'errore
accettabile, sotto-riportare no» — squalifica lo snapshot periodico a qualunque cadenza che non sia
essa stessa quasi-continua. Le cancellazioni (4 su A14 in 15 h) fanno sovra-riportare: tollerabile.
Le pubblicazioni tardive fanno **sotto-riportare**: vietato.

## 4. Il costo del fetch-on-demand — perché non c'è compromesso

Il ticket presentava un trade-off «latenza percepita, robustezza, costo». Sui primi due lati non c'è
gara, e il terzo è nullo:

- **CPU**: la contabilità di Workers **non conta l'attesa su `fetch()`**
  ([`hosting-costo-zero.md`](hosting-costo-zero.md) §5). I 0,3 s di rete sono **gratis** rispetto al
  budget di 10 ms. Si spende solo parse + pipeline: ~1,2 ms misurati, fattore 8 di margine.
- **Subrequest**: 1 su 50 disponibili nel Free.
- **Richieste**: ~2 a settimana contro 100 000/giorno.
- **Storage**: nessuno.

**Latenza, misurata** (28/07/2026, 8+8 richieste da rete domestica):

| | mediana | min | max |
|---|---|---|---|
| `GET` completo (gzip, ~71 KB) | **0,23 s** | 0,198 s | 0,359 s |
| `GET` condizionale `If-None-Match` → 304, 0 byte | **0,16 s** | 0,146 s | 0,188 s |

Quindi: rivalidare invece di riscaricare fa risparmiare **0,07 s**; una cache che *evita* del tutto la
richiesta fa risparmiare **0,23 s**. Entrambi dentro un budget di ~10 s dominato dai 2-8 s di
inferenza del modello: la `fetch()` è il **3-10 %** dell'attesa, ed è la parte che rende la risposta
corretta.

*Caveat sull'`ETag`*: l'`ETag` restituito dipende dall'`Accept-Encoding` (con gzip è **weak**,
`W/"…"`; senza gzip è strong e ha un valore diverso). Chi implementa un conditional GET deve mandare
sempre lo stesso `Accept-Encoding` con cui ha ottenuto l'`ETag`. Nella prova incrociata la fonte si è
comportata in modo permissivo (304 anche con `ETag` preso da una `HEAD` senza gzip), ma non è una
garanzia su cui costruire.

L'unica cosa che uno snapshot compra è **rispondere quando la fonte è giù** — e quella si ottiene
senza cron (§5).

## 5. La cache, e il last-known-good senza job schedulato

Due meccanismi distinti, spesso confusi:

**Cache di coalescenza (dedup di conversazione).** Una singola conversazione può invocare il tool più
volte in un minuto. La fonte si rigenera **ogni 60 s esatti**: una TTL di 60 s è il valore
naturalmente corretto — non perde nulla di osservabile e collassa le invocazioni ripetute.

⚠️ **Errata (28/07/2026, dal [ticket 09](https://github.com/matteobadini/autostrade/issues/9)):** questo
paragrafo affermava che `caches.default` e `fetch(url, { cf: { cacheTtl } })` sono **non operativi sui
sottodomini `workers.dev`**. **È falso secondo i docs attuali**
([runtime-apis/cache](https://developers.cloudflare.com/workers/runtime-apis/cache/), agg. 06/07/2026):
`workers.dev` non è tra gli ambienti in cui la Cache API è no-op — quelli sono l'editor del dashboard e
le preview del Playground, più i Worker dietro Cloudflare Access. Di `workers.dev` la pagina dice solo
che la query string entra nella cache key per default.

**La decisione del ticket 07 non cambia**, perché non poggiava su questo: la coalescenza si fa comunque
con una **variabile module-global nell'isolate**, che funziona ovunque e costa zero — la Cache API
sarebbe un'alternativa disponibile, non necessaria. Da notare l'onestà
della conseguenza: a 1-2 domande a settimana l'isolate è **freddo quasi ogni volta**, quindi questa
cache colpisce raramente. È una micro-ottimizzazione gratuita, **non una parte portante** — e non va
scritta nella spec come se lo fosse.

**Perché non ha senso inseguire la cadenza della fonte.** Domanda posta durante il ticket: si può
aggiornare con la stessa frequenza della fonte (60 s) restando nel Free tier? Sì, ma non con KV, e non
serve:

| vincolo Free | 1 cron/60 s = 1 440/giorno | esito |
|---|---|---|
| Cron Triggers, intervallo minimo | 1 min — siamo esattamente al pavimento | ✓ |
| richieste Worker, 100 000/giorno | 1 440 | ✓ |
| **scritture KV, 1 000/giorno** | **1 440** | **✗** |
| R2, ~1 M operazioni classe A/mese | ~43 200/mese | ✓ *(da verificare)* |
| D1, ~100 k righe scritte/giorno | 1 440 | ✓ *(da verificare)* |

Il Free tier **non è il vincolo stringente**: basta usare R2 o D1 invece di KV. Il vincolo vero è
doppio, e nessuno dei due è una quota:

1. **Uno snapshot a 60 s è più stantio dell'on-demand, non più fresco.** L'on-demand legge nel momento
   in cui si chiede: la stantiezza è **zero per costruzione**. Inseguire la fonte compra **zero
   correttezza** — compra solo i 0,23 s di latenza e il fallback in caso di guasto.
2. **Carico su un endpoint di terzi.** On-demand: **~8 fetch al mese**. Cron a 60 s: **~43 200 al mese
   e ~3 GB/mese** scaricati da ASPI per rispondere a ~8 domande, cioè **il 99,98 % del traffico
   sprecato** — contro un endpoint pubblico, non documentato e non autenticato che
   [`fonte-dati-aspi.md`](fonte-dati-aspi.md) §7 classifica già a rischio **medio** di cambiare sotto
   di noi. Il modo più rapido di farsi notare e bloccare.

**Last-known-good (robustezza).** Non richiede un Cron Trigger. Basta lo **write-through**: a ogni
lettura riuscita si scrive la copia buona; quando la fonte è irraggiungibile si serve quella,
dichiarandone l'età. Costa **~2 scritture a settimana** contro le 1 000/giorno del Free tier di KV —
tre ordini di grandezza di margine — e, non avendo cron, **non dipende dalla verifica debole** sui
Cron Triggers segnalata in [`hosting-costo-zero.md`](hosting-costo-zero.md) §5, che resta così non
necessaria.

Questa è la variante che il ticket non contemplava: non «on-demand *o* snapshot», ma **on-demand con
snapshot come rete di sicurezza**, dove lo snapshot è un effetto collaterale delle letture riuscite e
non un secondo percorso di esecuzione da mantenere.

**La forma del compromesso, in una riga.** *Istantaneo ⇒ pre-caricato ⇒ stantio fino al periodo di
caricamento.* Non c'è scappatoia furba: non si può servire un dato fresco istantaneamente senza già
possederlo, e non si può già possederlo senza un pull schedulato, i cui dati sono per definizione
vecchi fino a un periodo. L'unica leva è il periodo — e il periodo è limitato dal budget di
correttezza (§3), non dalle quote (§5).

Corollario che smonta l'intuizione «cache per un'ora o due»: a 1-2 domande **a settimana**, una TTL
lunga ha un **hit rate quasi nullo**. Le domande ripetute si addensano *dentro una conversazione* — a
secondi di distanza, non distribuite su un'ora. Una TTL di 60 s le cattura già tutte; allungarla a
un'ora non cattura praticamente nulla in più e si prende in cambio la stantiezza. Comprerebbe ~niente
al prezzo della correttezza.

## 6. Rilevatori di dato non credibile, ricavati dalle misure

Numeri utilizzabili come soglie da [ticket 11](https://github.com/matteobadini/autostrade/issues/11):

- **`last-modified` avanza ogni 60 s esatti anche a contenuto invariato.** Un `last-modified` vecchio
  di più di pochi minuti significa che la pipeline di ASPI si è fermata, indipendentemente dal
  contenuto. È il segnale di liveness più economico che abbiamo (una `HEAD` da 0 byte).
- **Conteggio eventi**: 387 → 340 in 15 h, cioè il regime normale è **qualche centinaio**. Uno zero, o
  un crollo di un ordine di grandezza, è un allarme — e va distinto da «zero *sulla tua tratta*».
- **`d_agg` massimo** nel feed: nella lettura dal vivo era a ~2 minuti dal fetch. Un massimo di `d_agg`
  vecchio di giorni è un feed congelato anche se `last-modified` avanza.

## 7. Cosa resta non misurato

- Il parse è misurato su **Node 24, non su `workerd`**, e sulla sola `filter` piatta: la pipeline
  completa (esplosione di `indisponibilita[]` in occorrenze, fuso `Europe/Rome`, risoluzione dei
  segmenti, lookup sui caselli) non è misurata. Il margine è 8×, ma il numero esatto no.
- La latenza (mediana 0,23 s, max 0,36 s su 8 richieste) è da **rete domestica, non da un Worker
  sull'edge Cloudflare**, e 8 campioni non danno un p95. Dall'edge è ragionevole aspettarsi *meno*,
  non più, ma non è misurato.
- ~~**La Cache API su `workers.dev`**: la non-disponibilità è nota dalla documentazione Cloudflare~~ —
  **risolta e smentita** il 28/07/2026 dal [ticket 09](https://github.com/matteobadini/autostrade/issues/9):
  i docs non dicono questo. Vedi l'errata in §5. Resta irrilevante alla decisione (la coalescenza si fa
  module-global).
- **I limiti Free di R2 e D1** (~1 M operazioni classe A/mese, ~100 k righe scritte/giorno) vengono
  dalla conoscenza generale, **non da una pagina Cloudflare citata**, e
  [`hosting-costo-zero.md`](hosting-costo-zero.md) §5 esplicitamente non li aveva stabiliti. Servono
  solo se un ticket futuro rimette in discussione l'on-demand: la decisione attuale non li usa.
- La churn è misurata su **un solo intervallo di 15 ore**. Le percentuali della tabella §3 sono un
  ordine di grandezza, non una statistica: il fatto strutturale che regge è il **preavviso minimo di
  9 ore**, che non dipende dalla dimensione del campione nello stesso modo.
- `d_agg` è dedotto, non documentato: il nome e il significato sono un'inferenza da 727 valori
  coerenti su due letture, non una garanzia della fonte.
