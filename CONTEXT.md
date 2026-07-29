# CONTEXT

Repo a contesto singolo. Questo file è il glossario del dominio: **usa questi termini, evita i sinonimi elencati come da evitare.**

Il dominio è in italiano — la fonte dati, i nomi dei luoghi e la lingua della risposta all'utente lo sono. Il codice segue: i termini di dominio restano in italiano anche negli identificatori.

## Glossario

Fissato risolvendo [Come rappresentiamo una chiusura programmata](https://github.com/matteobadini/autostrade/issues/4).

### Chiusura

Un provvedimento di chiusura programmata su una strada di Autostrade per l'Italia. Identità: `c_ele` del feed, stabile fra letture successive. Corrisponde a un `event` di `previsioni.json`.

Una chiusura ha un **tipo** e si svolge su una o più **notti**.

> **Da evitare: "cantiere"** per indicare una chiusura. In ASPI un *cantiere* è un oggetto diverso e reale — i restringimenti di lunga durata di `cantieri.json` — messo fuori scope da [Cosa pubblica davvero Autostrade](https://github.com/matteobadini/autostrade/issues/2). Usare la stessa parola per due dataset diversi porta a leggere il file sbagliato.
>
> **Da evitare: "evento"** — è il lessico del feed, non il nostro.

### Occorrenza

La coppia **(chiusura × notte)**: una chiusura che dura tre notti produce tre occorrenze. È **l'unità che `core/` restituisce**: piatta, con una sola **finestra**, e con `c_ele` a ricucire le occorrenze della stessa chiusura.

Nasce dall'esplosione di `indisponibilita[]`, che è il solo posto dove stanno le finestre reali — `d_sta`/`d_sto` sono l'inviluppo esterno e leggerli come intervallo continuo produce falsi positivi grossolani.

### Finestra

L'intervallo concreto in cui una chiusura è attiva: `inizio` e `fine` come istanti assoluti, esposti in **ISO-8601 con offset esplicito** (`2026-07-28T21:00:00+02:00`). Deriva da `d_ini`/`d_fin` di una `indisponibilita`.

Gli epoch ms del feed sono istanti assoluti: convertire formattando su `Europe/Rome` con una libreria di timezone vera, mai con un offset fisso.

> **Da evitare: "indisponibilità"** — lessico del feed.

### Notte

La notte a cui una finestra appartiene, **identificata dalla data in cui la finestra inizia** (campo `notte_del`). Una finestra `mar 21:00 → mer 05:00` è `notte_del: 2026-07-28`.

Esiste per togliere l'ambiguità della mezzanotte: le finestre reali attraversano quasi sempre le 24:00, e ragionare per data di calendario è arbitrario.

### Tipo

La natura della chiusura, da `t_des_fra_it`, che il feed fornisce già come tassonomia:

`tratto` · `entrata` · `uscita` · `allacciamento` · `area di servizio` · `deviazione`

Il tipo decide la **rilevanza**, non solo la presentazione: un'`entrata` conta solo se è il proprio `da`, un'`uscita` solo se è il proprio `a` — **e in entrambi i casi solo se il `senso` è compatibile**.

Il casello giusto non basta: **il 58% delle entrate e il 74% delle uscite sono direzionali** (`c_dir ≠ B`), quindi metà di esse riguarda il verso opposto a quello di marcia. Ignorare `c_dir` su entrata e uscita produce l'affermazione «la tua uscita è chiusa» su una notte in cui la tratta è libera — non un sovra-riporto benigno ma un falso allarme che rimpiazza la buona notizia. Il filtro è sicuro (`c_dir` direzionale non nasconde mai una chiusura bidirezionale: 0 incoerenze su 279 casi). Misurato lavorando a [Che forma ha la risposta](https://github.com/matteobadini/autostrade/issues/8), come correzione al [04](https://github.com/matteobadini/autostrade/issues/4) §4.

### Estensione

L'intervallo di km che una **chiusura** occupa sul suo **ramo**. Per i tipi diversi da `tratto` è un punto (`kmrel` vale 0). Per un `tratto` si ricava da `n_km_ini` e `kmrel`, **orientati da `c_dir`**:

| `c_dir` | estensione |
|---|---|
| `P` | `[n_km_ini − kmrel, n_km_ini]` |
| `N` | `[n_km_ini, n_km_ini + kmrel]` |

Verificato su 95 casi, zero controesempi; nessun `tratto` con `c_dir = B` nello snapshot, ma il caso va gestito.

**Non ricavare l'estensione dalla coppia di caselli**: in 7 casi su 69 il tratto chiuso è un pezzo *interno* alla coppia nominata (Parma km 110.4 → Campegine km 124.4, chiusi solo 110.4–119.5), e la coppia sovra-riporta fino a ~5 km.

### Casello

Un punto della rete: caselli veri, barriere e **allacciamenti** (che nella directory ASPI hanno tipo `NC`).

**L'identità è il codice numerico `c_unv_pnt`. I nomi sono etichette, ambigue per costruzione** — "Cesena" (`311`) e "Cesena Nord" (`59`) sono caselli distinti; "Bologna Borgo Panigale" esiste come `1021` e come `37`; il codice `367` è "Ravenna" in `previsioni.json` e "Fornace Zarattini" nella directory. Ogni confronto avviene su codice; la risoluzione nome→codice avviene una volta sola, all'ingresso della query, dove può fallire rumorosamente.

**Posizione ufficiale**: `caselli.json` dà `c_str`, `c_ram` e `n_prg_km` per 641 caselli, popolati al 100%. È la sorgente della posizione — non si deriva più dai feed cantieri. È però un'anagrafica di *stazioni di esazione*: i 43 codici referenziati dagli eventi che vi mancano si collocano dal feed stesso, dove il codice compare come `c_unv_pnt_pri` — `(c_str, c_ram, n_km_ini)` **è** la posizione del casello primario. Un casello ha quindi una **provenienza** della posizione (`anagrafica` · `eventi_pri` · `eventi_sec`): le due derivate valgono quanto la prima sul datum, ma esistono solo finché un evento le nomina.

**`n_prg_ram` e `n_prg_str` non sono ordinali** ma codici di raggruppamento (valori duplicati su 54 rami su 80). L'ordine dei caselli si prende **solo da `n_prg_km`**.

**Il nome da mostrare viene dalla tabella, non dal feed.** `locpri`/`locsec` sono etichette scritte a mano e lossy: 7 di esse mappano su più codici — `"Bologna"` come `locpri` indica quattro nodi diversi, nessuno dei quali è un casello di Bologna. Sono testo da mostrare solo come citazione, mai identità.

**La risoluzione nome→codice è per uguaglianza esatta sul nome normalizzato.** Gli omonimi esatti sono pochi (5 su 635), ma **42 coppie di nomi sono in relazione di prefisso** ("Cesena" ⊂ "Cesena Nord", "Aosta" ⊂ "Aosta Est"): un match per prefisso o fuzzy sbaglia in silenzio proprio sul caso dell'utente.

**L'uguaglianza esatta ha però il punto cieco simmetrico: un nome nudo che *esiste*.** Sulla tabella attuale (683 caselli, 676 nomi distinti, 7 duplicati) **28 caselli hanno un nome che risolve e che è al tempo stesso prefisso del nome di altri caselli** — `Genova` (A07) accanto a Genova Ovest, Pegli, Pra', Est, Nervi, Bolzaneto, Aeroporto su tre autostrade; `Cesena` (A14 km 99.7) accanto a `Cesena Nord` (km 93.6), che è la destinazione abituale del servizio. Per questi il nome nudo non rifiuta: **sceglie un punto in silenzio**, e il segno dell'errore dipende dalla direzione di marcia — Bologna → "Cesena" contiene Cesena Nord e sovra-riporta, Ancona → "Cesena" lo esclude e **sotto-riporta**. Aperto in [Un nome nudo che risolve sceglie in silenzio](https://github.com/matteobadini/autostrade/issues/29): finché non è deciso, i 28 nomi sono un rischio noto e non una garanzia.

> **Da evitare: "stazione"** — ambiguo tra casello e area di servizio.

### Gruppo

Un alias che denota un **insieme** di caselli, e non esiste nella fonte: è nostro. `"Bologna"` denota le uscite abituali dell'utente (Borgo Panigale, San Lazzaro, Arcoveggio).

Una **tratta** verso un gruppo è l'**unione** dei percorsi verso i suoi membri. Serve al caso reale in cui non si sa ancora dove si uscirà: il servizio dice *quale* delle uscite è chiusa.

**Un gruppo non è un alias di città, e una città non è un gruppo.** Le due cose hanno la stessa forma — un nome che denota più caselli — ma bisogni opposti: un gruppo esiste perché l'utente *non sa ancora* dove uscirà, mentre chi va a Milano lo sa e semplicemente non l'ha detto. Su una città l'unione non è prudenza ma rumore: "Milano" sono 7 caselli su cinque strade (A01, A04, A07, A08, `SC1`), cioè il sovra-riporto che [ADR-0001](docs/adr/0001-sovra-riportare-e-accettabile-sotto-riportare-no.md) vieta per nome. **Una città nuda non è un estremo di tratta: è un input sotto-specificato, e risolve in una domanda** — vedi [ADR-0011](docs/adr/0011-una-citta-non-e-un-estremo.md). Il criterio per aggiungere un gruppo resta quindi ristretto: *uscite abituali di questo utente*, non *toponimo con più caselli*. Chiuso in [«Milano» non è un gruppo](https://github.com/matteobadini/autostrade/issues/27).

### Ramo

Il tronco su cui il chilometraggio è progressivo, da `c_ram`: `A14` (linea principale), `D14` (diramazione per Ravenna), `R14` (raccordo A1-A14 Casalecchio), `A13`, …

**Il km è progressivo sul ramo, non sulla strada.** Confrontare km fra rami diversi è un errore: Bagnacavallo "km 13.5" è su D14, non a 13 km da Bologna.

### Segmento

Una tripla `(ramo, km_da, km_a)`: un pezzo di **tratta** su un solo ramo. Nostro, non esiste nella fonte.

**L'ordine dentro il segmento porta il senso**: `km_da > km_a` ⇒ decrescente. Non è una convenzione di comodo — è il solo posto dove il senso è rappresentato.

### Adiacenza

La relazione fra due **rami** che si innestano l'uno nell'altro in un **casello** di tipo allacciamento, con un km su ciascun ramo (`296`: A13 km 0.0 ↔ A14 km 14.4). Serve a risolvere una **tratta** multi-ramo in **segmenti**.

**È un dato pubblicato.** `viabilita.autostrade.it/json/kpi/tdp_YYYY_M.json` (attenzione: `YYYY_M`, **senza zero di padding**) elenca gli **archi elementari** della rete con la progressiva di entrambi gli estremi: 472 nodi posizionati, 59 rami, **71 nodi su ≥2 rami**. Il nodo `296` ne esce come `A13 km 0.0 ↔ A14 km 14.4`, cioè la chilometratura ufficiale, non una stima. Il file è **statico** ⇒ si versiona nel repo, nessuna lettura a runtime. Fissato risolvendo [Cosa risponde il tool su una tratta che non sa collegare](https://github.com/matteobadini/autostrade/issues/14).

**Il grafo è costruito, e la copertura è un numero scritto nell'asset**: `adiacenza.archi` in [`tabella-caselli.json`](src/core/dati/tabella-caselli.json) porta **77 archi** da tre fonti — `kpi_tdp` (70, con il km ufficiale), `feed` (5 che `kpi/tdp` non ha) e `osm` (2) — e `copertura` registra **75,4%** delle coppie ordinate, da 11,2%. Il grafo resta in **13 componenti**: una da **422 caselli e 41 rami**, più 12 isole per 65 caselli. Fissato risolvendo [Costruire il grafo di adiacenza fra rami](https://github.com/matteobadini/autostrade/issues/16).

Gli archi che `kpi/tdp` non copre si chiudono da OpenStreetMap **chiedendogli solo dove sta l'innesto e mai il km**, che si ancora ai `n_prg_km` ufficiali — con un **cancello di validazione** obbligatorio: se le ancore divergono oltre soglia l'arco si scarta, perché un arco sbagliato produce **sotto-riporto**. Misurato: le dispersioni accettate stanno fra **0,42 e 0,90 km** e nessuna cade fra 0,9 e la soglia di 2,0, quindi la soglia non è un parametro delicato; il cancello ha respinto l'innesto di Milano a **2,83 km** — l'arco che da solo valeva 34 punti di copertura — perché lì A4 corre accanto ai propri rami di tangenziale, tutti `ref=A4` in OSM.

**Il limite di OSM è il rilevamento, non la precisione.** I rami di ASPI sono più fini dei `ref` di OSM (A14 e R14 condividono `ref=A14`), e poiché un innesto si riconosce da un grappolo di rampe che tocca **≥2 `ref` distinti**, gli innesti fra due rami **della stessa strada** non vengono mai proposti — invisibili, non scartati. È la forma di 8 delle 12 isole residue, e non si chiude con altro lavoro AFK: lì l'adiacenza resta **ignota**, che è la scelta giusta e non un ripiego.

### Tratta

Il viaggio dell'utente: una coppia **ordinata** di caselli o gruppi (`da`, `a`), risolta in una **lista di segmenti** — quindi eventualmente su più rami e più strade. La tratta abituale tocca A14 e A13.

L'ordine è portante: `da` e `a` non sono intercambiabili, perché da essi si deriva il **senso**.

### Senso

La direzione di marcia: `crescente` · `decrescente` · `entrambi`, da `c_dir` (`P`/`N`/`B`).

**Non è mai un parametro**: si deriva dall'ordine. `da` a km minore di `a` ⇒ `crescente` ⇒ si accettano gli eventi `c_dir ∈ {P, B}`.

**Il senso è per segmento, non per tratta.** Su tratta multi-ramo un solo viaggio ha sensi opposti su segmenti diversi: Arcoveggio→Cesena Nord è `A13 0.6 → 0.0` (decrescente) più `A14 14.4 → 93.6` (crescente). Il filtro su `c_dir` si applica segmento per segmento; un senso unico per tratta scarterebbe chiusure reali del primo segmento.

**`c_dir = P` significa km crescenti** sul ramo. Verificato sui 42 rami con ≥3 caselli, zero controesempi: il km cresce dal primo al secondo toponimo del nome del ramo (A14 BOLOGNA-TARANTO ⇒ km 0 a Bologna).

**I toponimi vanno letti da `t_des_ram`, non da `t_des_str`.** Correzione al [13](https://github.com/matteobadini/autostrade/issues/13) misurata riverificando le sue garanzie nel [16](https://github.com/matteobadini/autostrade/issues/16): su una **diramazione** `t_des_str` nomina l'autostrada madre e non il ramo — per `A01/D19` vale `"A1 MILANO-NAPOLI"`, che non dice nulla di quel ramo e dà la risposta **invertita** (il km cresce da San Cesareo 5.0 a Torrenova 15.9). Il nome del ramo sta in `t_des_ram` (`"D19 DIRAMAZIONE ROMA SUD"`, `"D11 DIRAMAZIONE LUCCA-VIAREGGIO"`). Con `t_des_ram` la regola è confermata su 21 rami e smentita su nessuno; sui restanti 21 il toponimo non corrisponde a nessun casello e la regola non è decidibile dai nomi — in quel caso il verso si legge dai km dei caselli, che ci sono sempre.

I valori sono agganciati al **km del ramo**, non a una città, perché `P` significa una geografia diversa su ogni strada — e un termine geografico si romperebbe in silenzio appena la tratta esce dall'A14.

> **Da evitare: `t_des_dir_it`** come fonte della direzione. È testo libero e incoerente: sull'A14 assume 11 valori distinti per 3 direzioni. `c_dir` è l'unico campo affidabile.

### Perimetro

L'insieme delle strade su cui il servizio vede le chiusure: **quelle presenti in `previsioni.json`** — 21 nello snapshot. Fissato risolvendo [Quanta rete copriamo](https://github.com/matteobadini/autostrade/issues/5).

**Si determina dal feed, non dal flag `aspi` di `caselli.json`**: i due non coincidono (`A05`, `S16`, `SS9` compaiono negli eventi senza essere marcate `S`; `SP3` è marcata `S` ma non compare). Leggerlo dal feed evita una lista cablata che invecchia.

### Copertura parziale

Lo stato di una **tratta** che entra ed esce dal **perimetro** — tipicamente perché prosegue su una concessionaria diversa da ASPI (Bologna→Trentino: A1 coperta, A22 no).

Il servizio **risponde comunque** sul tratto che vede, e dichiara dove smette di vedere. È un **fatto strutturato nell'involucro della risposta**, non una frase lasciata al modello: un «nessuna chiusura prevista» non deve mai poter uscire non qualificato su una tratta parzialmente coperta.

### Sentinella

Un predicato puro su una **lettura** della fonte che decide se quella lettura è **credibile**, indipendentemente da cosa contenga sulla tratta chiesta. Sono tre, in OR, con le soglie fissate risolvendo [Come il servizio si accorge che la fonte è rotta](https://github.com/matteobadini/autostrade/issues/11): età di `last-modified` **> 15 min**, conteggio eventi di rete **< 20**, massimo `d_agg` **> 7 giorni**.

Una sentinella **non disponibile** (il caso di `d_agg`, campo dedotto e non documentato) non è una sentinella **violata**.

### Lettura non credibile

Una lettura sintatticamente valida di cui una **sentinella** nega la credibilità. Non è una **risposta**: il tool restituisce un **errore MCP** senza payload, così che un `occorrenze: []` non possa mai coesistere con il dubbio.

Distinta da due vicini con cui è facile confonderla: «**nessuna chiusura sulla tratta**» (buona notizia, unico dei tre casi che esce come risultato) e «**non riesco a leggere la fonte**» (guasto duro — non-200 o parse fallito — che produce lo stesso errore ma con codice diverso).

### Adiacenza ignota

Lo stato di una **tratta** i cui due caselli sono entrambi noti ma che non si risolve in **segmenti**, perché fra i loro **rami** non esiste un cammino nell'**adiacenza**. Fissato risolvendo [Cosa risponde il tool su una tratta che non sa collegare](https://github.com/matteobadini/autostrade/issues/14).

Come la **lettura non credibile**, produce un **errore MCP senza payload** — con codice proprio, e con i due caselli, i loro `(ramo, km)` e i due rami non collegabili nel messaggio.

**Non è copertura parziale**, ed è l'unica distinzione che conta: la copertura parziale porta **un risultato** (le chiusure sul tratto visibile, più la dichiarazione di dove si smette di vedere); l'adiacenza ignota **non ha risultato da portare**, perché senza segmenti non c'è niente da filtrare. Rispondere sui segmenti terminali che si sanno risolvere è **sotto-riporto**, vietato.

## Campi della fonte da non usare

- **`n_km_fin`** — vale `0.0` in tutti i 387 eventi dello snapshot. Campo morto. L'estensione si ricava da `n_km_ini` + `kmrel`.
- **`t_des_dir_it`** — vedi sopra.
- **`c_dir` di `cantieri.json`** — codifica **diversa** (`D`/`S`, destra/sinistra) da quella di `previsioni.json` (`P`/`N`/`B`). Non intercambiabili.
