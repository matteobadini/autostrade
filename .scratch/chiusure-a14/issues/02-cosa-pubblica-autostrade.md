# Cosa pubblica davvero Autostrade per l'Italia sui lavori programmati

Type: research
Status: resolved

## Question

La spec assume che i dati sui cantieri programmati siano ottenibili a macchina. Va verificato, e va capito in che forma — perché la forma decide il modello dei dati, l'hosting e metà dello stack.

Da accertare:

- **Dove** vive l'informazione sui lavori programmati sul sito di Autostrade per l'Italia, e come è organizzata (per tratta? per data? per direzione?).
- **Come è servita**: HTML statico, HTML generato da JavaScript, o esiste un endpoint JSON interno che la pagina consuma? Quest'ultimo caso cambia tutto: elimina lo scraping e probabilmente la necessità di un browser headless.
- **Quale finestra temporale** copre l'informazione pubblicata: giorni, settimane? E con quale granularità sono espresse le finestre orarie e le eventuali ricorrenze ("tutte le notti da lunedì a venerdì")?
- **Quali campi** sono effettivamente presenti per ogni cantiere: tratto, caselli, direzione di marcia, tipo di chiusura (tratto / entrata / uscita / stazione), orari, note.
- **Se la copertura è per tratta o per rete** — cioè se ottenere tutta l'A14, o tutta la rete ASPI, costa più che ottenere solo Bologna–Cesena.
- **Fonti alternative o migliori**: CCISS, dati aperti del MIT, feed DATEX II, o altri aggregatori che pubblichino gli stessi cantieri in forma già strutturata. Una fonte ufficiale strutturata batterebbe qualunque scraping.
- **Vincoli d'uso**: `robots.txt`, termini di servizio, rate limiting osservabile. Serve a sapere se l'accesso automatico a bassa frequenza è legittimo.

**Output atteso**: un markdown in `.scratch/chiusure-a14/assets/` con l'inventario delle fonti trovate, un esempio reale di payload o di markup per ciascuna, e una valutazione di robustezza (quanto è probabile che si rompa). Include almeno un campione grezzo salvato, che servirà come dato di esempio per i ticket successivi.

## Answer

**Report completo**: [`assets/fonte-dati-aspi.md`](../assets/fonte-dati-aspi.md).
**Campioni grezzi**: [`assets/campioni/`](../assets/campioni/) — snapshot integrale del 27/07/2026, sottoinsieme A14, directory caselli, ordinamento caselli A14 derivato.

Verificato con richieste reali il 27/07/2026, ~21:00 CEST.

### L'assunzione del ticket regge, e meglio del previsto

I dati sono ottenibili a macchina da un **endpoint JSON pubblico, non autenticato, già strutturato**:

```
GET https://viabilita.autostrade.it/json/previsioni.json
```

387 eventi su tutta la rete ASPI, 1.06 MB (**80 KB gzipped**), `application/json`, nessuna API key, nessun User-Agent richiesto, `Access-Control-Allow-Origin: *`, ~0.3 s di risposta, nessun rate limiting osservato. **Niente scraping e niente browser headless.**

Percorso: `www.autostrade.it/it/previsioni` (Liferay, zero dati server-side) → `<iframe>` verso la SPA Angular su `viabilita.autostrade.it` → il JSON. L'URL è stato ricavato dalla config in chiaro nel bundle minificato (`baseurl` + nome + `.json`); il metodo per ri-derivarlo è documentato nel report.

### Cosa contiene, punto per punto sulle domande del ticket

- **Organizzazione**: **un solo file monolitico per tutta la rete**. Non esiste endpoint per tratta → filtrare l'A14 è un `filter()` locale. **Coprire tutta la rete costa esattamente come coprire Bologna–Cesena.**
- **Finestra temporale**: ~**12,4 giorni** avanti (forward-looking). Ampiamente sufficiente per un utente che decide il giorno stesso.
- **Ricorrenze**: nel campo `indisponibilita[]`, una finestra concreta per giorno. **`d_sta`/`d_sto` sono solo l'inviluppo esterno** — leggerli come intervallo continuo dice "chiuso 32 ore filate" dove la realtà è "21:00–05:00 per due notti". È la trappola principale del modello dei dati.
- **Tipo di chiusura**: la tassonomia cercata dal ticket arriva gratis in `t_des_fra_it` — Tratto Chiuso (131), Entrata Chiusa (87), Area di Servizio Chiusa (73), Uscita Chiusa (63), Allacciamento Chiuso (30), Deviazione (3).
- **Campi**: strada + ramo (`c_str`/`c_ram`), km progressivo, direzione, coppia di caselli con codice univoco, causa, coordinate, `comunicato` stampa integrale, e `t_des_it` = **prosa italiana già formata, che include il consiglio di casello alternativo**.
- **Direzione**: usare **solo `c_dir`** (`P` verso Taranto / `N` verso Bologna / `B` entrambe). `t_des_dir_it` è testo libero con 11 valori distinti per 3 direzioni: inutilizzabile.
- **Campi da ignorare**: `n_km_fin` è `0.0` in tutti i 387 eventi (morto). `locsec` manca in 13/387.
- **Vincoli d'uso**: `robots.txt` di `autostrade.it` vieta solo `/static/procurement/`; `viabilita.autostrade.it` non ha `robots.txt`. CORS `*`. Accesso automatico a bassa frequenza legittimo; non ho trovato divieto esplicito di riuso, il che non è un via libera formale — resta uso personale, non ridistribuzione.

### Fonti alternative: nessuna è migliore

CCISS è dietro **SSO/registrazione** (canale B2B). DATEX II è scambio fra centri di controllo per accordo, non pubblicazione aperta, e sarebbe XML pesante per zero informazione in più. MIT/OpenCantieri riguarda l'avanzamento delle opere pubbliche, granularità sbagliata. Le ordinanze ASPI sono **PDF**: autorevoli, orizzonte più lungo, ma documenti e non dati. **La fonte ufficiale strutturata è quella che l'app di ASPI stessa consuma.**

### Verifica end-to-end

`c_ram == "A14"` ∧ `n_km_ini ≤ 100` ∧ `c_dir ∈ {P,B}` → **7 chiusure** Bologna→Cesena nei prossimi giorni, incluso un Tratto Chiuso di 12 km fra Cesena Nord e Forlì per due notti consecutive 21:00–05:00. Una `GET`, un `filter`, un'espansione di `indisponibilita[]`.

### Rischio, e le due sentinelle

Il rischio non è il parsing (nomenclatura legacy da mainframe, non si rinomina) ma **l'URL**, che è un dettaglio implementativo del sito e non un contratto pubblico: probabilità media di spostarsi, ~10 minuti per ri-derivarlo.

Il rischio *vero* è il **feed vuoto o troncato**: zero eventi è sintatticamente valido e produce un "nessuna chiusura prevista" falso. Il feed regala due sentinelle:
- **`Last-Modified` avanza ogni 60 s esatti anche a contenuto invariato** → segnale di *liveness* indipendente dai dati; se è vecchio di ore la pipeline ASPI è ferma.
- **`ETag` cambia solo a byte cambiati** → è l'unico da usare per il conditional GET (che risponde **304 con 0 byte**), altrimenti con `If-Modified-Since` si riscarica 1 MB al minuto per nulla.

### Un buco, con tre vie d'uscita

`caselliStimaCode.json` (1175 caselli) risolve i codici in nomi e coordinate ma **non dà strada né km**, quindi non ordina i caselli lungo l'A14. Vie, in ordine di solidità: (1) filtrare per `n_km_ini` dentro `c_ram: "A14"` — non serve alcun ordinamento, usa solo campi del feed; (2) derivare l'ordine dalle coppie `(c_unv_pnt, km)` presenti in `cantieri.json`/`cantieri_imm.json` — 57 caselli A14, ordine affidabile, km approssimato (salvato come asset); (3) fissare a mano i due caselli dell'utente.

**L'identità del casello è `c_unv_pnt`, non il nome**: `367` è "Ravenna" nel feed chiusure ma "Fornace Zarattini" nella directory; "Bologna Borgo Panigale" esiste due volte; **"Cesena Nord" (59) e "Cesena" (311) sono caselli distinti** e quello dell'utente va disambiguato.

### Nota sui feed omonimi

`cantieri.json` (66) e `cantieri_imm.json` (378) **non sono chiusure**: sono cantieri di lunga durata con restringimenti di corsia e fasce di coda previste su ~90 giorni. L'orizzonte a 90 giorni visibile nella UI *Cantieri previsti* riguarda quelli, non le chiusure. La fonte per questa mappa è `previsioni.json`.
