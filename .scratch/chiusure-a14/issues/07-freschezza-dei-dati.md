# Quando leggiamo la fonte

Type: grilling
Status: resolved
Blocked by: 02, 06

## Question

La strategia di freschezza: il servizio interroga la fonte a ogni domanda, o mantiene uno snapshot aggiornato periodicamente?

È un compromesso a tre lati — latenza percepita, robustezza, costo — e i due ticket che bloccano questo forniscono i numeri: quanto è pesante leggere la fonte, e cosa il free tier permette in termini di esecuzione schedulata e storage.

Da chiudere:

- **On-demand o snapshot.** L'on-demand è sempre fresco e non ha bisogno di storage, ma paga l'intera lettura della fonte dentro il budget di ~10 secondi e fallisce insieme alla fonte. Lo snapshot è istantaneo e regge un'interruzione della fonte, ma introduce storage, un job schedulato e la possibilità di servire dati stantii.
- **Con quale frequenza cambia l'informazione a monte.** I lavori programmati sono per definizione pubblicati in anticipo: se la lista cambia una volta al giorno, uno snapshot notturno è ampiamente sufficiente e l'on-demand è spreco.
- **Cosa si risponde quando la fonte non è raggiungibile.** Un dato stantio dichiarato come tale è utile; un "nessuna chiusura prevista" derivato da un errore è dannoso. La spec deve rendere impossibile il secondo caso.
- **Se serve una cache**, dove vive e con quale scadenza.

## Answer

**Fetch on-demand a ogni domanda. Nessuno snapshot, nessun job schedulato, nessuno storage.** Più una
cache di coalescenza da 60 s che è una micro-ottimizzazione, non una parte portante. Quando la fonte
non è raggiungibile il servizio **dichiara di non poter leggere la fonte e non risponde nel merito**.

Misure, script e tabelle in [`assets/freschezza-dei-dati.md`](../assets/freschezza-dei-dati.md).

### 1. La premessa del ticket era sbagliata, e questo decide tutto

Il ticket ipotizzava: «se la lista cambia una volta al giorno, uno snapshot notturno è ampiamente
sufficiente e l'on-demand è spreco». **Misurato su 15 ore reali** (campione 27/07 21:20 vs lettura dal
vivo 28/07 12:20): 11 chiusure aggiunte (6 su A14, tutte create quel giorno), 7 cancellate senza
scadere (4 su A14, per notti future), 25 su 329 modificate nella sostanza (`d_sta`,
`indisponibilita`, `t_des_it`, e perfino `n_km_ini`).

Il numero che chiude la questione è il **preavviso** fra pubblicazione (`d_agg`) e inizio (`d_sta`):
mediana 7 giorni, ma **minimo 9,0 ore**, con **21 chiusure su 340 pubblicate con meno di 24 ore di
preavviso**. Una chiusura pubblicata alle 11:00 per la notte stessa alle 21:00 è dentro il regime
normale della fonte.

Quindi lo **snapshot notturno è nel suo caso peggiore proprio quando lo si usa**: alle 21:00 ha 17-18
ore e non vede ciò che è stato pubblicato quella mattina per quella notte. Modellato sugli eventi che
iniziano entro 48 h, uno snapshot di 24 h è sbagliato o muto sul **18 % della rete e su 6 chiusure su
32 di A14/A13**.

**Questo sposta la decisione da costo a correttezza.** Le cancellazioni fanno *sovra*-riportare
(tollerabile per il [04](04-modello-della-chiusura-programmata.md)); le pubblicazioni tardive fanno
**sotto-riportare**, che il [04](04-modello-della-chiusura-programmata.md) vieta. Non è una preferenza
architetturale: è il principio già fissato della mappa applicato a un numero misurato.

### 2. E non c'è nulla da pagare in cambio

- **CPU**: Workers non conta l'attesa su `fetch()`, quindi i 0,23 s di rete sono **gratis** rispetto ai
  10 ms di budget. Si spendono ~1,2 ms di parse, fattore 8 di margine.
- **Latenza misurata**: `GET` completo mediana **0,23 s** (min 0,198, max 0,359 su 8 prove);
  condizionale 304 mediana 0,16 s. Dentro un budget di ~10 s dominato da 2-8 s di inferenza del
  modello, la fetch è il **3-10 %** dell'attesa.
- **Quote**: 1 subrequest su 50, ~8 richieste al mese contro 100 000/giorno.
- **Storage**: zero. **Parti in movimento**: zero.

### 3. Perché non inseguire la cadenza della fonte (60 s), pur potendo

Domanda esplicita emersa nel grilling. Un cron a 60 s (1 440 pull/giorno) **sta nel Free tier ma non
con KV**: 1 440 scritture/giorno contro un limite di 1 000. Con R2 (~43 200 op/mese) o D1 (1 440
righe/giorno) le quote tornano. *Il Free tier non è il vincolo stringente.* I vincoli veri sono due,
e nessuno è una quota:

1. **Uno snapshot a 60 s è più stantio dell'on-demand, non più fresco.** L'on-demand legge nell'istante
   della domanda: stantiezza **zero per costruzione**. Inseguire la fonte compra **zero correttezza**.
2. **Carico su un endpoint di terzi**: ~43 200 fetch/mese e ~3 GB/mese da ASPI per rispondere a ~8
   domande — **99,98 % di traffico sprecato** contro un endpoint pubblico non documentato già
   classificato a rischio **medio** di cambiare sotto di noi. È il modo più rapido di farsi bloccare.
   L'on-demand è ciò che rende vera la premessa «sono l'unico utente, non sovraccarico nessuno».

### 4. La forma del compromesso, per i ticket futuri

*Istantaneo ⇒ pre-caricato ⇒ stantio fino al periodo di caricamento.* Non esiste scappatoia: non si
serve un dato fresco istantaneamente senza già possederlo, e non si possiede senza un pull schedulato,
i cui dati sono vecchi fino a un periodo. L'unica leva è il periodo, limitato dal budget di
correttezza (§1), non dalle quote.

Corollario che smonta la variante «cache per un'ora o due»: a 1-2 domande **a settimana** una TTL lunga
ha **hit rate quasi nullo**, perché le ripetizioni si addensano *dentro una conversazione* (secondi),
non su un'ora. Una TTL di 60 s le cattura già tutte; allungarla non compra nulla e si prende la
stantiezza.

### 5. La cache: 60 s, module-global, e non è portante

TTL **60 s**, che è esattamente il periodo di rigenerazione della fonte: non perde nulla di osservabile
e collassa le invocazioni ripetute dentro una conversazione.

Si usa una **variabile module-global nell'isolate**. ⚠️ **Errata (28/07/2026, dal
[09](09-superficie-pubblica-e-auth.md)):** questa risposta diceva «non con la Cache API, documentata
come non operativa sui sottodomini `workers.dev`». **I docs non dicono questo** — vedi
[`assets/freschezza-dei-dati.md`](../assets/freschezza-dei-dati.md) §5. La module-global resta la
scelta, ma perché basta, non perché la Cache API sia preclusa. Conseguenza da dichiarare con onestà nella spec: a
questa frequenza d'uso l'isolate è **freddo quasi ogni volta**, quindi la cache colpisce raramente. È
gratuita e va messa, ma **non è una parte portante** e non va specificata come se lo fosse.

### 6. Fonte non raggiungibile: si rifiuta di rispondere

Deciso con l'utente. **Nessun last-known-good, nessuno storage.** Il servizio distingue e dichiara «non
riesco a leggere la fonte»; non risponde nel merito.

Il write-through in KV era tecnicamente quasi gratis (~8 scritture/mese contro 1 000/giorno) e non
richiedeva cron, ma è stato scartato per due ragioni: aggiunge un binding di storage e obbliga ogni
risposta a portarsi dietro un'età, contro il «genericità solo se gratuita» delle Notes; e soprattutto
**dato il preavviso minimo di 9 ore, una copia stantia servita durante un guasto può essa stessa
sotto-riportare** — commetterebbe l'errore vietato esattamente quando ci si appoggia ad essa. Un
rifiuto onesto è più utile di un dato vecchio ben confezionato.

Reversibile a costo basso se il [11](11-fallimento-silenzioso.md) trova un argomento migliore.

### 7. Soglie e sentinelle consegnate al ticket 11

- **`last-modified` avanza ogni 60 s esatti anche a contenuto invariato**; l'**`ETag` cambia solo se i
  byte cambiano**. Quindi: `last-modified` = liveness, `ETag` = cambiamento. Un `last-modified` vecchio
  di più di pochi minuti ⇒ la pipeline ASPI è ferma ⇒ **non dire «nessuna chiusura»**.
- **Conteggio eventi**: regime normale qualche centinaio (387 → 340 in 15 h). Uno zero o un crollo di un
  ordine di grandezza è un allarme, da tenere distinto da «zero *sulla tua tratta*».
- **`d_agg` massimo** nel feed: era a ~2 minuti dal fetch. Un massimo vecchio di giorni è un feed
  congelato anche se `last-modified` avanza.
- La fonte **non ritocca mai una chiusura dopo che è iniziata** (preavviso negativo: 0 su 340).

### 8. Fatti nuovi sulla fonte, non presenti nel ticket 02

- **Nessun header `Cache-Control`/`max-age`/`Expires`**: qualunque politica di cache è solo nostra.
- **`cf-cache-status: DYNAMIC`**: Cloudflare sta davanti a un bucket S3 ma **non cachea** l'oggetto.
  Ogni richiesta arriva all'origine — nessuna CDN a proteggerci né a rallentarci.
- **`d_agg`** (epoch ms, popolato 387/387 e 340/340) è il timestamp per-chiusura di ultimo
  aggiornamento, **non documentato nel [02](02-cosa-pubblica-autostrade.md)**. È il rilevatore di
  cambiamento a livello di evento, e regge tutte le misure di §1. Dedotto, non garantito dalla fonte.
- **`imm` cambia su 79 eventi in 15 h, sempre `"0"` → `"1"`**: è un flag, non contenuto. Va **escluso**
  da qualunque confronto che voglia rilevare un cambiamento reale.
- **`n_ver` resta `0`** su tutti gli eventi in entrambe le letture: campo versione non usato.
- L'**`ETag` dipende dall'`Accept-Encoding`** (weak con gzip, strong e diverso senza). Chi implementa un
  conditional GET deve mandare sempre lo stesso `Accept-Encoding` con cui l'ha ottenuto.
- Nuovo campione salvato: [`assets/campioni/previsioni-2026-07-28.json`](../assets/campioni/previsioni-2026-07-28.json).
