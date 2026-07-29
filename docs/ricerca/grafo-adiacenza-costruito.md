# Il grafo di adiacenza, costruito

Esito del ticket [16 — Costruire il grafo di adiacenza fra rami](https://github.com/matteobadini/autostrade/issues/16).
Il [14](https://github.com/matteobadini/autostrade/issues/14) aveva trovato e misurato le fonti; qui diventano asset
versionati, con la copertura registrata come numero e il confine ispezionabile.

Tutto quanto segue è ricalcolato dagli script allegati, non riportato dal 14.

## 1. L'adiacenza ufficiale: `kpi/tdp` regge le attese, alla cifra

Snapshot versionato in [`dati/campioni/topologia-tdp-2026_7-2026-07-28.json`](../../dati/campioni/topologia-tdp-2026_7-2026-07-28.json)
(`viabilita.autostrade.it/json/kpi/tdp_2026_7.json`, 667 512 byte, 961 record, nessuna auth).

Derivando nodo → insieme di `((strada, ramo), km)` dagli `n_prg_km_ini`/`n_prg_km_fin`:

| grandezza | atteso dal 14 | misurato |
|---|---|---|
| nodi posizionati | 472 | **472** |
| rami | 59 | **59** |
| nodi su ≥2 rami (allacciamenti) | 71 | **71** |
| nodo `296` | A13 km 0.0 ↔ A14 km 14.4 | **A13 0.0 ↔ A14 14.4** |

Il test di regressione del ticket passa esatto. Nessun nodo ha due km diversi sullo stesso ramo
(0 casi su 472), quindi la posizione di un nodo su un ramo è univoca e non va mediata.

### La staticità del file va qualificata

Il 14 dichiarava il file statico. Confrontando `tdp_2025_7`, `tdp_2026_1` e `tdp_2026_7`:

- **gli allacciamenti sono gli stessi**: identici i 71 codici di nodo in tutte e tre le versioni;
- **la chilometratura no**: 6 dei 71 si spostano fra una versione e l'altra, al massimo di **0,8 km**
  (nodo `70133`: A01 km 254.67 → 255.45; nodo `382`: A11/R11 km 5.5 → 6.3).

Irrilevante alla scala che conta — il [04](https://github.com/matteobadini/autostrade/issues/4) tollera
già un allargamento di ~5 km — ma va scritto, perché "statico" suggerisce di non riscaricarlo mai:
va riscaricato quando si rigenera la tabella, e la versione usata va registrata nell'asset. Lo è.

## 2. Copertura: 11,2 % → 36,8 % con la sola fonte ASPI, **75,4 %** col residuo OSM

Perimetro come nel 13 e nel 14 — le strade presenti negli eventi dello snapshot, **non** il flag
`aspi`: 53 rami, **487 caselli**, 236 682 coppie ordinate.

| adiacenza | archi | componenti | copertura |
|---|---|---|---|
| solo i 15 archi raccolti dal feed (stato del 13) | 15 | 40 | **11,2 %** |
| solo `kpi/tdp` | 70 | 19 | 29,9 % |
| `kpi/tdp` + feed | 75 | 15 | **36,8 %** |
| `kpi/tdp` + feed + i 2 archi OSM che passano il cancello | 77 | 13 | **75,4 %** |

L'11,2 % di partenza è riprodotto alla cifra, quindi le due misure sono confrontabili.
Il 14 stimava 36,2 % e 16 componenti: lo scarto è di arrotondamento sul perimetro, non di sostanza.

**Il feed non è ridondante**: dei suoi 15 archi, 10 sono anche in `kpi/tdp` e **5 no**. Vanno tenuti
entrambi, con `kpi_tdp` prioritario nel dedup perché porta il km ufficiale invece di dedurlo.

Le due componenti grandi restano quelle che il 14 aveva descritto:

| componente | caselli | rami |
|---|---|---|
| centro-sud | **235** | 25 — A01 (+D02, D18, D19, F03, R05, R08, R28, R43, R49, VAR), A11, A13 (+D13, D23), **A14 (+D14, D94, R14)**, A16, A30, S16, SS9, T06 (+R01) |
| nord-ovest | **177** | 14 — A04 (+R03, R20), A07, A08 (+D08), A09, A10 (+R24), A12, A26 (+D26, D36), SC1 |
| 13 isole | 75 | A05, A56, A23, A27 (+R64), A12/A92, A11/D11, e 7 rami con un solo casello |

La tratta abituale, Bologna→Firenze, →Milano, →Napoli, →Ravenna e il raccordo di Casalecchio stanno
tutti nella componente centro-sud.

Chiusi i due archi del §4, le due componenti grandi diventano **una da 422 caselli e 41 rami**, e
restano **12 isole** per **65 caselli**. Il 75,4 % non è un miglioramento marginale del 36,8 %: è la
differenza fra «metà delle tratte plausibili non si risolve» e «si risolvono tutte quelle dentro la
rete ASPI continua». Bologna→Venezia e Cesena→Torino, che prima non si risolvevano, ora sì.

## 3. Il buco più grande non è a Milano: è a Padova

Correzione al 14, che dava priorità assoluta all'arco di Milano. Misurando la distanza minima fra
caselli di componenti diverse, le due componenti grandi si avvicinano a **Padova a 3,6 km**
(Padova Industriale su A13 ↔ Padova Est su A04), contro i **17,2 km** di Milano
(Allacciamento R05/Tangenziale ↔ Milano Tangenziale Nord Ovest).

È lo stesso guadagno — un arco solo che unisce 235 e 177 caselli — su un innesto più corto e più
pulito: A13 **termina** dentro A4, mentre a Milano il 14 aveva già misurato che OSM confonde i rami.

La previsione si è avverata nel modo più netto possibile: **l'arco di Padova passa il cancello,
quello di Milano viene scartato da esso** (§4). Il valore misurato è anche più alto del tetto che il
14 attribuiva all'arco di Milano — **75,4 % contro 70,2 %** — perché Padova unisce le due componenti
grandi *e* Mestre porta dentro A27, che a Milano non sarebbe entrata.

## 4. Il metodo OSM, e dove è cieco per costruzione

Implementato in [`chiudi-archi-osm.py`](../../dati/chiudi-archi-osm.py) esattamente come il 14 lo aveva
validato: grappoli di `motorway_link` connessi che toccano ≥2 `ref` di tronco; chilometratura per
ancoraggio ai `n_prg_km` ufficiali con Dijkstra sulla geometria del **solo tronco**; cancello di
dispersione. Due scostamenti operativi, entrambi forzati dalla misura:

- **Riferimento lineare invece di somma con segno.** Le ancore stanno su *entrambi* i lati
  dell'innesto, e `u()` (distanza in rete dall'innesto) non distingue i due lati. Si cerca il
  km d'innesto che minimizza la dispersione fra le due letture possibili di ogni ancora. Sul caso
  noto A13/A14 riproduce il risultato del 14.
- **Una query nazionale per `ref`, non un corridoio per innesto.** Le bbox-corridoio andavano in
  504 ripetuti (Overpass sotto carico); `way[highway=motorway][ref~A<n>]` su tutta l'Italia costa
  ~65 s e ~2 000 way, una volta per strada e riusata da tutti i suoi innesti. L'ancoraggio resta
  però **locale** — si usano le 5 ancore più vicine in rete — perché su 400 km la polilinea OSM
  accumula scarto rispetto alla progressiva ufficiale e gonfierebbe la dispersione.

### Cosa il cancello ha accettato, con i numeri

Soglia **2,0 km**, scelta fra i due riferimenti misurati dal 14 (0,48 km su un arco buono, 8,3 km su
uno dove OSM confonde due rami), con ≥3 ancore. Su 9 regioni e 20 grappoli candidati:

| arco | km ancorati | dispersione | esito |
|---|---|---|---|
| A04 ↔ A13 (Padova) | A04 364,75 · A13 116,36 | 0,75 · 0,63 | **accettato** |
| A04 ↔ A27 (Mestre) | A04 402,02 · A27 6,30 | 0,42 · 0,51 | **accettato** |
| A08 ↔ A09 (Milano) | A08 10,62 · A09 11,03 | 0,61 · 0,90 | accettato, ma **già in `kpi/tdp`** |

Tutte le dispersioni stanno fra 0,42 e 0,90 km, cioè nell'intorno dello 0,48 misurato dal 14: gli
archi che passano lo fanno con largo margine, non a filo di soglia. **Nessun arco è stato accettato
fra 0,9 e 2,0 km**, quindi la soglia esatta non è un parametro delicato — spostarla a 1,5 o a 2,5 non
cambierebbe il risultato.

Il cancello ha respinto due volte, e **entrambe le volte per la ragione che il 14 aveva previsto**:

- **Milano, A04: dispersione 2,83 km.** È l'innesto che valeva 34 punti di copertura, e viene
  scartato — è il caso della conflazione: A4 in Milano corre accanto ai suoi rami di tangenziale
  (`R10`, `R03`, `R20`), che OSM marca con lo stesso `ref`, e le ancore si separano. Accettarlo
  alzando la soglia significherebbe scommettere su quale ramo sia l'innesto: se si sbaglia,
  segmenti sbagliati e **sotto-riporto**. Il costo del rifiuto è invece un'**adiacenza ignota**, che
  il tool sa già dichiarare. Non è un difetto del metodo: è il metodo che funziona.
- **Napoli, A01: due rami ambigui.** `A01/A01` (0,71 km) e `A01/VAR` (1,11 km) passano *entrambi* il
  cancello, e la differenza non è netta — non si può dire su quale ramo cada l'innesto, quindi non
  si scrive nessun arco. Regola implementata: fra due rami che passano, si accetta il migliore solo
  se l'altro disperde almeno il doppio.

### Il cieco per costruzione

Il 14 aveva registrato che **i rami di ASPI sono più fini dei `ref` di OSM** come problema di
*validazione* (A14 e R14 sotto lo stesso `ref` ⇒ ancore discordi ⇒ arco scartato). Misurando, è
prima di tutto un problema di **rilevamento**: un grappolo di rampe si qualifica come innesto solo
se tocca ≥2 `ref` **distinti**, quindi gli innesti fra due rami *della stessa strada* sono
invisibili al metodo — non scartati dal cancello, mai proposti.

È esattamente la forma di quasi tutte le isole residue: `A05/R29` dentro A05, `A12/R69` dentro A12,
`A14/R88` dentro A14, `A11/D11` dentro A11, `A12/D12`, `A12/R59`. Le regioni scaricate su quei punti
danno **0 grappoli** con ≥2 strade del perimetro — aosta e bari lo confermano a zero.

Non è un difetto dell'implementazione ed è meglio così: quelle adiacenze restano **ignote**, caso
che il [14](https://github.com/matteobadini/autostrade/issues/14) ha già deciso come trattare (errore MCP, nessun
payload). Un arco inventato lì produrrebbe segmenti sbagliati e quindi **sotto-riporto**, vietato.

## 5. Le tre garanzie del 13, riverificate

[`verifica-garanzie.py`](../../dati/verifica-garanzie.py) le ricalcola invece di asserirle. Tutte e tre tengono,
due con una precisazione.

**G1 — datum condiviso.** `n_km_ini` dell'evento contro `n_prg_km` del casello PRI: **232 confronti,
mediana 0,000 km, 97,8 % entro 0,15 km**. Identico al 13.

**G2 — verso di crescita del km.** 42 rami con ≥3 caselli, **zero controesempi**. Due precisazioni:

- Il km è un riferimento lineare coerente su **41 rami su 42**. L'unica eccezione è `SPV/SPV`
  (span 93,1 km, catena fra caselli consecutivi-per-km 161 km, distanza diretta 0,7 km: coordinate
  incoerenti), ed è **fuori perimetro** — SPV non compare fra le strade del feed.
- **La regola del 13 leggeva i toponimi dal campo sbagliato.** Diceva «il km cresce dal primo al
  secondo toponimo di `t_des_str`», ma su una diramazione `t_des_str` nomina l'autostrada madre:
  per `A01/D19` vale `"A1 MILANO-NAPOLI"`, che non dice nulla del ramo e dà la risposta **invertita**.
  I toponimi del ramo stanno in **`t_des_ram`** (`"D19 DIRAMAZIONE ROMA SUD"`,
  `"D11 DIRAMAZIONE LUCCA-VIAREGGIO"`), che va preferito. Con `t_des_ram`: 21 rami confermati, **0
  smentiti**, 21 non decidibili dai nomi (il toponimo non corrisponde a nessun casello).

**G3 — estensione del tratto chiuso.** La regola orientata da `c_dir` è confermata su **69 casi
provabili su 69**. Attenzione a *cosa* si verifica: la garanzia è che `c_dir` **orienti**
l'intervallo, cioè che l'estremo lontano cada dal lato del casello secondario — non che vi arrivi.
Misurato: `kmrel` **non eccede mai** la distanza fra i due caselli nominati (0 casi su 69) ed è più
corto in **7**, fino a **7,7 km**. Cioè il tratto chiuso è un pezzo *interno* alla coppia nominata:
conferma indipendente della riga di `CONTEXT.md` che vieta di ricavare l'estensione dalla coppia di
caselli. Zero `c_dir = B` fra i tratti chiusi.

## 6. Cosa resta, come numero

Nella tabella rigenerata, sotto `copertura`: percentuale, componenti con i loro rami, e archi per
fonte. `adiacenza.candidati_non_risolti` scende da **170 a 124**.

Residuo dichiarato, non implicito — **12 isole, 65 caselli su 487**:

| isola | caselli | perché resta fuori |
|---|---|---|
| `A05/A05` | 19 | regione `santhia` non scaricata (A05 ↔ A04) |
| `A56/A56` | 17 | grappolo trovato, ma il lato A01 è **ambiguo** fra A01 e A01/VAR |
| `A12/A92` | 10 | regione `roma-nord` non scaricata |
| `A23/A23` | 10 | regione `palmanova` non scaricata (A23 ↔ A04) |
| `A11/D11` | 2 | innesto **fra rami della stessa strada**: invisibile al metodo (§4) |
| `A04/R10`, `A12/D12`, `A12/R59`, `A14/R88`, `A05/R29`, `A12/R69`, `A05/R04` | 1 ciascuno | stessa ragione, più «un solo casello» ⇒ nessuna ancora |
Le **4 regioni non scaricate** — `livorno`, `santhia`, `palmanova`, `roma-nord` — sono ferme per
congestione di Overpass, non per un limite del metodo: valgono le tre isole più popolose (A05, A23,
A12/A92, 39 caselli) e si aggiungono con

```sh
python3 scarica-osm.py livorno santhia palmanova roma-nord && python3 chiudi-archi-osm.py > archi-osm.json
```

Il resto del residuo **non si chiude con più lavoro AFK**: è la cecità strutturale del §4, e la
decisione su cosa risponde il tool lì è già presa dal 14.

## 7. Come si rigenera

```sh
python3 scarica-osm.py                         # bbox degli innesti candidati -> campioni/osm/
python3 chiudi-archi-osm.py > archi-osm.json   # innesti + ancoraggio + cancello
python3 costruisci-tabella-caselli.py 2026-07-27 > tabella-caselli.json
python3 verifica-garanzie.py                   # esce 0 se le tre garanzie tengono
python3 verifica-tratta.py                     # prova end-to-end sulla tratta abituale
```

`archi-osm.json` è **opzionale**: se manca, la tabella si costruisce con la sola adiacenza ASPI e le
adiacenze mancanti restano ignote. Overpass non è mai una dipendenza di build — le risposte sono in
cache sotto `dati/campioni/osm/`.
