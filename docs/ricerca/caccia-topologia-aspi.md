# Caccia alla topologia della rete ASPI — trovata

Ricerca di una fonte che pubblichi **l'adiacenza fra rami autostradali**: quale ramo si innesta in quale, e a che progressiva chilometrica.

Verificato con `curl` il **28/07/2026**. Estende [`fonte-dati-aspi.md`](fonte-dati-aspi.md), di cui **chiude il buco residuo** («l'adiacenza fra rami va ancora ricavata dai `locpri`/`locsec` degli eventi»).

---

## Risposta in una riga

**La topologia esiste, è pubblica, non autenticata, e sta sullo stesso `baseurl`** — in una sottodirectory (`kpi/`) che il report precedente non aveva esplorato:

```
GET https://viabilita.autostrade.it/json/kpi/tdp_2026_7.json      # 667 KB
GET https://viabilita.autostrade.it/json/kpi/corsie_2026_7.json   # 193 KB
```

Ogni record è un **arco elementare della rete**: coppia di nodi consecutivi con la progressiva chilometrica di entrambi gli estremi.

```json
{"c_unv_pnt_da": 296, "c_unv_pnt_a": 345, "c_ram": "A13",
 "n_prg_km_ini": 0.0, "n_prg_km_fin": 0.6, "t_des": "ALL.A14/A13 - BOLOGNA ARCOV.", ...}
```

Il nodo `296` compare su **due** rami. Il caso esatto chiesto dal ticket:

```
296  ALL.A14/A13   ->   A13 km 0.0   <->   A14 km 14.4
```

**Dal dato, non per inferenza.** In totale: **472 nodi posizionati, 495 archi, 59 rami, 71 allacciamenti cross-ramo.**

Reperti salvati: [`dati/campioni/nodi-rete-aspi-2026-07-28.json`](../../dati/campioni/nodi-rete-aspi-2026-07-28.json), [`dati/campioni/archi-rete-aspi-2026-07-28.json`](../../dati/campioni/archi-rete-aspi-2026-07-28.json), [`dati/campioni/allacciamenti-aspi-2026-07-28.json`](../../dati/campioni/allacciamenti-aspi-2026-07-28.json).

---

## 1. Come è stata trovata

Non con un dizionario di nomi: con **l'enumerazione completa del data layer**. Ho scaricato l'intero bundle Angular — 12 chunk eager + 77 chunk lazy risolti ricorsivamente dagli `import("./chunk-XXXX.js")`, tutti HTTP 200 — e ho estratto tutti i call site:

```bash
curl -s https://viabilita.autostrade.it/it/viabilita/previsioni     # <script>/<link>
curl -s https://viabilita.autostrade.it/main-6YZBZ7ET.js            # + tutti i chunk
grep -ohE 'getJson[A-Za-z]*\([^)]{0,80}' *.js | sort -u
```

Da cui la **lista chiusa** di ciò che l'app ASPI consuma:

```
adps  adss  altoImpatto  autostrade  autostradeOrdinanze  autotrasporto
cantieri  cantieri_imm  caselli  caselliStimaCode  colonnine  conforto
divieti  divietiSorpasso  eventi  meteo  obbligoCatene  ordinanze
previsioni  province  regioni  sintesi  sintesi3  tariffe  tendenza
ultimiMonitoraggi  webcams
kpi/tdp_<YYYY_M>            <-- QUI
kpi/corsie_<YYYY_M>         <-- QUI
indisponibilita_piste_<X>   mappeNeve (altro host)
```

Le due voci `kpi/` erano invisibili a una sonda a dizionario per due motivi: **sono in una sottodirectory** (terzo argomento di `getJson(nome, cache, prefisso)`), e **il nome contiene la data**. Il formato della chiave è nel bundle:

```js
convertDateFormat(e){ return e.getFullYear()+"_"+parseInt(e.getMonth()+1+"",10) }
getTdpByMonthYear(e){ return super.getJson(`tdp_${e}`, !0, "kpi/") }
getPisteByMonthYear(t){ return super.getJson(`corsie_${t}`, !0, "kpi/") }
```

Cioè `2026_7`, **senza zero di padding** — `2026-07`, `202607`, `07-2026` danno tutti 404. È l'unico motivo per cui la prima sonda a dizionario aveva fallito.

Le pagine che le usano: `/it/viabilita/tempi-percorrenza-kpi` e `/it/viabilita/chiusura-piste`. Sono **KPI di servizio pubblicati per obbligo di concessione** (tempi di percorrenza e disponibilità corsie per tratta elementare), non un prodotto dati — ma per costruirli ASPI ha dovuto pubblicare la scomposizione della rete in tratte, cioè il grafo.

---

## 2. Cosa contiene, esattamente

### `kpi/tdp_<YYYY_M>.json` — il superset

| Proprietà | Valore |
|---|---|
| HTTP | **200**, `application/json` |
| Dimensione | 667 512 byte |
| Autenticazione | **nessuna** |
| `ETag` + `Last-Modified` | sì (conditional GET possibile) |
| `Access-Control-Allow-Origin` | **assente** su questo path (a differenza di `previsioni.json`) → non chiamabile da browser cross-origin |
| Record | 961 |
| Nodi distinti | **472** |
| Rami | **59** |

Campi: `c_unv_pnt_da`, `c_unv_pnt_a`, `n_prg_km_ini`, `n_prg_km_fin`, `c_str`, `c_ram`, `c_ver_per`, `t_des`, `t_des_str`, `t_des_ram`, `t_des_dir`, `n_ann`, `n_mes`, `kpiTdpMetricaList` (velocità medie — irrilevante qui, ma è il 90 % del peso).

### `kpi/corsie_<YYYY_M>.json` — sottoinsieme

597 record, 344 nodi, 30 rami. **Tutti i suoi nodi sono già in `tdp`**; `tdp` ne aggiunge 128 e 29 rami (`T06`, `R01`, `R13`, `SC1`, `A52`, i rami `F0x` di Napoli…). Campi identici meno le metriche, più `n_dis_cor` (% disponibilità corsie).

**Conclusione operativa: basta `tdp`.** `corsie` serve solo come controprova.

### La topologia è stabile nel tempo

Il nome contiene il mese, ma il grafo non cambia:

```
corsie_2026_7  -> 200, 597 record, 597 archi distinti
corsie_2026_1  -> 200, 597 record, 597 archi distinti
corsie_2025_7  -> 200, 597 record, 597 archi distinti
```

Cambiano solo le metriche. **Il grafo si scarica una volta e si versiona come dato statico** — non serve rifetcharlo con le chiusure.

### Ogni arco è presente nei due sensi

`c_ver_per` (`D`/`S`) sdoppia ogni tratta. Nota: **il `t_des` NON segue l'ordine `da`/`a`** — per il segmento `296→345` e per il suo inverso `345→296` il testo resta identico (`"ALL.A14/A13 - BOLOGNA ARCOV."`). Chi vuole i nomi dei nodi deve **intersecare** gli insiemi di nomi su tutti gli archi che toccano il nodo: così **414/472 nodi ottengono un nome univoco**, e i 58 restanti restano con nomi candidati (nodi di grado alto, dove l'intersezione non discrimina).

---

## 3. Gli allacciamenti: 71 nodi cross-ramo

Un nodo che compare con `c_ram` diversi **è** un allacciamento, e i suoi km sono le facce dello stesso innesto. Estratti tutti:

| Nodo | Nome | Adiacenza |
|---|---|---|
| `296` | ALL.A14/A13 | **A13 km 0.0 ↔ A14 km 14.4** |
| `295` | ALL.A14/RAC.CAS | A14 km 9.0 ↔ R14 km 5.0 |
| `303` | ALL.A1/RAC.CAS. | A01 km 195.3 ↔ R14 km 0.0 |
| `292` | ALL. A1/A14 N. | A01 km 188.8 ↔ A14 km 0.0 |
| `300` | AL. A14/DIR. RA | A14 km 56.7 ↔ D14 km 0.0 |
| `297` | (BO S. Lazzaro) | A14 km 22.2 ↔ T06 km 22.2 |
| `1021` | (BO Borgo Panigale) | A14 km 4.8 ↔ R01 km 0.0 |
| `345` | BOLOGNA ARCOV. | A13 km 0.6 ↔ R13 km 0.6 |
| `605` | ALL. A16/A14 | A14 km 602.7 ↔ A16 km 172.5 |
| `609` | (Bari) | A14 km 672.2 ↔ D94 km 672.2 |
| `2838` | ALL.A14/SS7 | A14 km 736.74 ↔ R74 km 0.0 |
| `1027` | ALL.A26/A4 | A26 km 128.5 ↔ A04 km 72.4 |
| `208` | ALL. A8/A9 | A08 km 10.7 ↔ A09 km 10.7 |
| `472` | ALL. A10/A26 | A10 km 12.6 ↔ A26 km 0.0 |
| `70132` / `70133` / `70134` | ALL.A1/VDV (Variante di Valico) | A01 km 220.4 ↔ VAR km 0.0 · A01 km 255.45 ↔ R79 km 255.45 ↔ VAR km 32.97 · A01 km 262.2 ↔ R79 km 262.2 |
| … | | altri 55, in [`dati/campioni/allacciamenti-aspi-2026-07-28.json`](../../dati/campioni/allacciamenti-aspi-2026-07-28.json) |

**Il grafo intorno a Bologna esce completo**: A1↔A14 (292, 303), A14↔raccordo Casalecchio (295), A14↔A13 (296), A13↔complanare (345), A14↔D14 Ravenna (300), A14↔T06/R01 (297, 1021, 1024).

E la catena A14 Bologna→Cesena in ordine, con i km:

```
292 ALL.A1/A14 0.0 - 1021 BO B.PANIG 4.8 - 295 ALL.A14/RAC.CAS 9.0 - 296 ALL.A14/A13 14.4
 - 2467 BO FIERA 15.5 - 297 BO S.LAZZ. 22.2 - 1076 CASTEL S.PIETRO 38.2 - 299 IMOLA 50.1
 - 300 AL.A14/DIR.RA 56.7 - 302 FAENZA 64.5 - 309 FORLI' 81.6 - 59 CESENA NORD 93.6
 - 311 CESENA 99.7 - 2821 VALLE RUBICONE 110.069 - 313 RIMINI NORD 117.3 - ...
```

---

## 4. Copertura e limiti

Incrociato con lo snapshot di `previsioni.json` del 28/07/2026:

| Metrica | Valore |
|---|---|
| Rami citati da `previsioni.json` | 35 |
| … coperti dal grafo `kpi` | **32** |
| … mancanti | `A05` (Aosta–Monte Bianco, `aspi:false`), `A56` (Tangenziale di Napoli), `SS9` |
| Nodi (`c_unv_pnt_pri`/`_sec`) citati da `previsioni.json` | 178 |
| … presenti nel grafo `kpi` | **161** (90 %) |
| … assenti | 17 |

Limiti da tenere presenti:

- **Non è il grafo delle carreggiate**: è la scomposizione in *tratte elementari fra punti di esazione/nodo*. Non ci sono corsie, rampe, geometrie, né lat/lon.
- **Nessuna garanzia di contratto**: come `previsioni.json`, è un dettaglio implementativo del sito, non un'API documentata. Vale lo stesso rischio «l'URL cambia: media» del report precedente. Il grafo però è statico → **snapshottarlo nel repo azzera il rischio a runtime**.
- **Nessun CORS** su `kpi/`: va fetchato lato server.
- Il 10 % di nodi mancanti sta su rami minori (A05, A56, SS9) e non tocca l'A14.

---

## 5. Endpoint provati: esito reale

### 5a. Dizionario su `/json/`: ~75 nomi, **tutti 404** `text/html`

Fallback SPA di CloudFront, ~350 byte:

`rete` `rami` `ramo` `rete_rami` `elenco_rami` `elencoRami` `elencoStrade` `elencoCaselli` `strade`
`tratte` `tratti` `tronchi` `tronco` `nodi` `nodo` `allacciamenti` `allacciamento` `innesti` `bivi` `bivio`
`grafo` `topologia` `network` `graph` `nodes` `edges` `links` `junctions` `roads` `archi` `adiacenze`
`svincoli` `segmenti` `elementi` `elementiStradali` `tratteElementari` `percorsi` `percorso` `route`
`routes` `itinerario` `calcolaPercorso` `calcolapercorso` `pedaggi` `pedaggio` `pedaggioTratte`
`tratteTariffarie` `tratteTariffa` `tariffeTratte` `tariffe_tratte` `tariffeCaselli` `toll` `tolls`
`distanze` `distance` `matrice` `matriceDistanze` `matrix` `chilometriche` `chilometri` `progressive`
`pk` `km` `capotratte` `stazioni` `varchi` `entrate` `uscite` `barriere` `aree` `areeServizio` `punti`
`puntiNotevoli` `pntNotevoli` `pnt` `uds` `localita` `localizzazioni` `anagrafica` `anagrafiche`
`pertinenze` `caselliRami` `caselliAutostrade` `reteStradale` `rete_stradale` `ramiStrade`
`strade_rami` `conforme`

**Lezione**: il dizionario era la strategia sbagliata. Ha funzionato l'enumerazione del bundle.

### 5b. Listing del bucket: negato

`?list-type=2&prefix=json/`, `?prefix=json/` e `/json/` restituiscono tutti **HTTP 200 con l'HTML della SPA** (102 860 byte), non XML S3. CloudFront intercetta.

### 5c. Endpoint nuovi trovati (200), oltre a `kpi/`

| Endpoint | Byte | Contenuto | Rilevanza |
|---|---|---|---|
| **`adss.json`** | 2 463 339 | 381 aree di servizio con `c_ram`+`n_prg_km` e **nodo precedente/successivo** (`daDes`/`daDtx`/`daType`, `aaDes`/`aaDtx`/`aaType`, `c_unv_pnt_pri`/`_sec`). `daType`/`aaType = NC` marca i nodi di allacciamento | ⭐ Fonte indipendente per **nomi e codici** dei nodi che `caselli.json` non ha. Utile come controprova del grafo `kpi` |
| **`adps.json`** | 74 119 | aree di parcheggio, stessa forma | ⭐ come sopra |
| `eventi.json` | ~90 000 | eventi di traffico **in corso**, stessa forma di `previsioni.json` | Seconda sorgente per la regola del §6 |
| `autostrade.json` | 5 236 | 33 strade: `codice`, `descrizione`, `n_prg_str`, `aspi` | Anagrafica **strade** (non rami). Etichette |
| `ordinanze.json` | 1 985 843 | ordinanze `CHI`/`LAV`/`LIM` con `listaCantieri[].lst_grn[]` | ❌ km = estremi di cantiere, vedi §6b |
| `colonnine.json` | 145 575 | colonnine di ricarica, con `km` e `traE` | Marginale |
| `autostradeOrdinanze.json` · `obbligoCatene.json` · `webcams.json` · `province.json` · `regioni.json` | — | anagrafiche/servizi | No |
| `ultimiMonitoraggi.json` | 1 648 754 | opere d'arte: `descrizioneStrada`, `codiceTronco`, **lat/lon ma nessun km** | No |
| `sintesi.json` · `sintesi3.json` · `tendenza.json` | 5 298 / 3 510 / 1 623 | **bollettini meteo in prosa** (non "sintesi della rete") | No |
| `tariffe.json` | 66 303 | `tariffeUnitarieSocieta[]`: tariffa **€/km** per società e classe. **Nessuna coppia di caselli, nessuna distanza** | ❌ smentisce l'ipotesi «le tabelle pedaggio contengono coppie di caselli e distanze» |

`caselli.json` **non contiene** i nodi di allacciamento: cercati `292`, `296`, `300`, `303`, `541`, `546`, `605`, `904`, `995` → **nessuno presente**. Conferma l'errata del report precedente; ora il buco è colmato da `kpi/tdp`.

### 5d. Altri host

| Host / path | Esito |
|---|---|
| `api.autostrade.it/` | **404** `application/json`. Gateway vivo; l'unico path noto dal bundle è il `DBService` delle ordinanze |
| `brd.autostrade.it/brd-api/brd/external/` | **403** senza auth. Basic auth `WWW` + password in chiaro nel bundle. **Non interrogato**: serve solo l'archivio ordinanze (`?dIniVal=&dFinVal=&cTipi=`), cioè documenti — e usare credenziali estratte da un bundle è fuori perimetro |
| `d27zlgkawwz6vy.cloudfront.net/sitoaspi-prod/*` | **403** su `/`, `rete`, `caselli`, `percorso`, `pedaggio`, `tratte`. Non enumerabile |
| `percorso.` / `pedaggio.` / `myway.` / `mobile.` / `gis.autostrade.it` | **nessuna risoluzione (codice 000)**. Non esistono |
| `www.autostrade.it/autostrade-gis/percorso.do` | **301** verso pagina generica. Legacy dismesso |

---

## 6. Calcolatore di percorso / pedaggio: non esiste

Era l'ipotesi alternativa (`casello A → casello B` ⇒ km ⇒ adiacenza). **Verificato: non c'è.**

- **Menu completo di `www.autostrade.it/it/home`** (215 KB di HTML Liferay): estratti tutti gli `href="/it/..."`. Nessuna voce di calcolo percorso o pedaggio. La sezione *Pedaggio* è solo informativa (classi, metodi di pagamento, rimborsi, mancato pagamento).
- **Path plausibili, tutti 404**: `/it/percorso`, `/it/calcola-percorso`, `/it/pianifica-il-viaggio`, `/en/route`, `/it/il-pedaggio/calcola-il-pedaggio`.
- **`/it/servizi-al-cliente/pedaggio/come-si-calcola-il-pedaggio`** (200): spiega la formula `km × tariffa unitaria`. **Nessuna tabella di distanze, nessun PDF di matrice pedaggi, nessun link a un calcolatore.** Conferma che una tabella km casello-a-casello esiste internamente, ma non è pubblicata *come tale* — di fatto è `kpi/tdp`, sommando gli archi.
- **`tariffe.json`** dà solo le tariffe €/km: l'altro fattore della moltiplicazione, non i km.
- **Gli unici iframe di app nella homepage** sono `.../box-parti-adesso` e `.../box-programma-partenza`. Il nome suggerisce un pianificatore, ma il chunk (`chunk-4TGUC2CZ.js`) **non contiene alcuna URL HTTP** e importa solo i servizi che leggono i `.json` noti: sono box di traffico/meteo, non un router.
- `robots.txt` di `www.autostrade.it`: un solo `Disallow: /static/procurement/` (invariato).

**Verdetto: nessuna API di calcolo percorso o pedaggio ASPI, in nessuna forma.** Non serve più: `kpi/tdp` dà la stessa informazione in forma migliore (grafo, non risposte punto-a-punto).

---

## 7. Il piano B, ora superfluo ma verificato

Prima di trovare `kpi/`, avevo verificato una via di derivazione dai feed. La riporto perché resta **il fallback se `kpi/` sparisce**, e perché contiene una regola non documentata utile in sé.

### 7a. Regola: `n_km_ini` è la progressiva di `c_unv_pnt_pri`

In `previsioni.json` / `eventi.json`, `n_km_ini` non è "l'inizio del tratto" ma **la progressiva del nodo `c_unv_pnt_pri` sul ramo `c_ram`**. Test: tutte le triple `(c_unv_pnt_pri, c_ram, n_km_ini)` contro `(c_unv_pnt, c_ram, n_prg_km)` di `caselli.json`, tolleranza 0,35 km:

```
match: 111    mismatch: 3    nodo assente da caselli.json: 82
```

**111/114.** I 3 scarti sono di 1–5 km (`2564`/A01, `415`/A01, `42`/D08), plausibilmente barriera vs. svincolo. Gli 82 assenti sono il valore: nodi che `caselli.json` non conosce e di cui il feed dà la posizione. Controprova:

```bash
curl -s https://viabilita.autostrade.it/json/previsioni.json \
| jq -r '.events[]|select(.c_unv_pnt_pri==296)|"\(.locpri) \(.c_ram) km=\(.n_km_ini) kmrel=\(.kmrel) -> \(.locsec)"'
# Allacciamento A14/A13 A14 km=14.4 kmrel=9.6 -> Bologna Borgo Panigale
```

`14.4 − 9.6 = 4.8` = Borgo Panigale in `caselli.json`; e `14.4` coincide **esattamente** con il grafo `kpi`. Le due derivazioni si confermano a vicenda.

### 7b. `cantieri.json` e `ordinanze.json` NON valgono per questo

Stesso test su `(c_unv_pnt, n_prg_km_ini)` e `(c_unv_pnt_fin, n_prg_km_fin)` di `cantieri.json`, `cantieri_imm.json`, `ordinanze.json`, tolleranza 0,5 km:

```
coppie distinte: 1428   match: 201   mismatch: 947   assenti: 280
```

**Da scartare.** Lì i km sono gli estremi del cantiere, non le posizioni dei nodi (scarti fino a 7 km: `408`/A11 dato 23.1 vs. reale 16.8). Irrigidisce la nota già presente in `fonte-dati-aspi.md` sulla «via n. 2».

### 7c. Resa del piano B

Da un solo snapshot: 679 nodi posizionati, **12** adiacenze cross-ramo (contro le 71 di `kpi/`), e `296` con il solo lato A14. Il piano B avrebbe richiesto **settimane di accumulo di snapshot** per convergere. `kpi/tdp` lo rende inutile: una `GET`, e il grafo è completo e statico.

---

## 8. Fonti open data italiane

**Nessuna fonte pubblica ufficiale italiana pubblica il grafo autostradale con le chilometriche sui nodi di allacciamento.** Nessuna batte `kpi/tdp`. Ma una — AINOP — **conferma indipendentemente la topologia**, e questo vale più di quanto sembri (§8a).

| Fonte | Verdetto | Perché |
|---|---|---|
| **AINOP** (MIT) | **⭐ parzialmente usabile — topologia sì, km no** | Vedi §8a. Dump CSV scaricabile senza registrazione, 2 249 tratte autostradali, adiacenza codificata nei nomi. **Zero campi di progressiva**, `coordinate_geografiche` = `[NULL]` sulle tratte. Licenza **CC BY-NC** (più restrittiva del resto) |
| **Grafo stradale ISTAT** | **non usabile — non esiste** | Le *Basi territoriali* contengono solo sezioni di censimento, località e confini amministrativi. ISTAT non pubblica un grafo stradale proprio: per gli indicatori di accessibilità **usa OpenStreetMap** (sua nota metodologica). La premessa della domanda era errata |
| **OpenData MIT/MIMS** | **non usabile** | `Gestione rete autostradale` (2014, CC-BY-4.0): colonne `Nome tratta stradale, Società di gestione, Km in esercizio, Km in gestione…` → solo **lunghezze concessorie** (`A1 Milano-Napoli / 759,3`). Zero topologia, zero progressive. OpenCantieri: **HTTP 503** al test, e comunque monitoraggio spesa |
| **ANAS "Grafo Strade"** | **non usabile** (verificato scaricando 144 MB) | `GrafoANAS_dic2015.zip`, HTTP 200, 144 316 430 byte, 36 625 record. Schema DBF reale: `OBJECTID, COD_STRA, COM_SIGLA, SECONDONOM, COD_COM, AMM, COD_INT, SHAPE_LEN`. **Nessuna progressiva, nessun `ref` tipo A14**; è un grafo di *intersezioni* ANAS. Le **autostrade in concessione (A13/A14) non ci sono**. I km appaiono solo come testo libero (`... SS7 KM 713+500`). ANAS pubblica in tutto **2 dataset** |
| **dati.gov.it** | **non usabile** | Interrogata l'API CKAN. `grafo stradale` → 90 risultati, tutti **regionali/comunali** (Marche, Toscana, grafi comunali in PNG/WMS). `rete autostradale` → 17, solo tabelle aggregate ANSFISA/ART: il CSV *Rete autostradale italiana per concedente* è di **127 byte, 4 righe**. `caselli` → 5, solo layer di pianificazione. *Viabilità 1:100.000 - Autostrade* → **risorsa con URL vuoto**, dato IGM al 1993 |
| **Regioni (Emilia-Romagna)** | **non usabile per lo scopo** | Geoportale ER, layer `DBTR2008 - Strada (STR_GLI)`: CC BY 4.0, ma **"No download"** dal catalogo (solo WMS + estrazione via servizio). La specifica attributi `DBTR_STR_spec.pdf` è **404** → non verificato se contenga progressive. In ogni caso copre le strade di competenza regionale/provinciale, **non le autostrade in concessione ASPI**: non è autoritativa su A14/A13 |
| **OpenStreetMap** | **parzialmente usabile — non autoritativa** | Adiacenza ricavabile (nodi condivisi + `highway=motorway_junction`); `relation/1283714` = A13, filtrando su `network=IT:A-road` (il solo `ref=A13` è ambiguo: 19+ relazioni omonime nel mondo). Ma le **milestone sono a macchia di leopardo**: bbox Bologna → 20 nodi `highway=milestone` su A13, **zero su A14**; bbox Cesena–Rimini → **zero milestone A14**. La chilometrica si potrebbe solo **interpolare** dalla geometria, e la progressiva ufficiale **non è** la lunghezza geometrica. Licenza **ODbL** (share-alike) |
| **INSPIRE TN-RoadTransportNetwork / TEN-T** | **non usabile** | Il tema esiste nel registro RNDT italiano, ma non risulta alcun dataset nazionale armonizzato TN-RO scaricabile per le autostrade: ciò che finisce in RNDT sono i dataset regionali già visti. TENtec/EuroRoads sono a scala di corridoio europeo, senza progressive per ramo |
| **CCISS come NAP** (Reg. UE 962/2015) | **da approfondire se serve una fonte *ufficiale*** | È l'unico canale che per definizione normativa localizza gli eventi **per chilometrica sui rami** in DATEX II. Ma: il NAP verificato è **solo trasporto pubblico** (NeTEx/SIRI), nessun grafo stradale; il profilo DATEX Italia su GitHub contiene **schemi, non location table** (verificato). L'accesso al feed RTTI/SRTI stradale **non è stato verificato** — probabile registrazione/convenzione. Coerente con quanto già scritto in `fonte-dati-aspi.md` §6 |
| Documenti VIA/progettuali ASPI (`va.mite.gov.it`) | non usabile come dataset | Contengono progressive **ufficiali e puntuali** (es. terza corsia A13: da Bologna Arcoveggio km 0+871 a Ferrara Sud km 33+738), ma in **PDF, per progetto**. Utili solo come controprova a mano |

### 8a. AINOP conferma la topologia — e conferma il *vocabolario*

Questo è il risultato interessante della parte open data. **Scaricato e ispezionato in prima persona.** Il resource URL va preso dall'API CKAN (quello "leggibile" del catalogo dà 404):

```bash
curl -s "https://dati.mit.gov.it/catalog/api/3/action/package_show?id=elenco-opere-pubbliche-censite-su-portale-ainop" \
| jq -r '.result.resources[]|select(.format=="CSV" and (.url|test("stradali-tratte")))|.url'
# -> .../resource/<uuid>/download/infrastrutture-stradali-tratte-e-altre-tipologie.csv
```

HTTP **200**, `text/csv`, **3 409 024 byte**, 12 554 righe, ISO-8859 + CRLF, `;` come separatore. Nessuna autenticazione. Header reale:

```
codice_iop;conferente;data_creazione;tipologia_infrastruttura;nome_infrastruttura;tipologia_opera;
nome_opera;anno_entrata_esercizio;ellissoide;sistema_di_riferimento;coordinate_geografiche;
regione;provincia;comune;ente_concedente;concessionario;ente_vigilante;codice_cup
```

**Nessuna colonna chilometrica** (verificato sull'header), e `coordinate_geografiche` = `[NULL]` su tutte le tratte. **2 249 righe `AUTOSTRADA`.**

Ma per le tratte `CORPO_STRADALE` il campo `nome_opera` ha la forma `NODO_A --> NODO_B`. Le 8 righe che contengono `A14/A13`, estratte letteralmente:

```
BOLOGNA-PADOVA ;  ALL.A14/A13 --> BOLOGNA ARCOV.     BOLOGNA ARCOV. --> ALL.A14/A13
BOLOGNA-TARANTO;  ALL.A14/A13 --> ALL.A14/RAC.CAS    ALL.A14/RAC.CAS --> ALL.A14/A13
BOLOGNA-TARANTO;  ALL.A14/A13 --> BOLOGNA FIERA      BOLOGNA FIERA --> ALL.A14/A13
BOLOGNA-TARANTO;  ALL.A14/A13 --> BOLOGNA S.LAZZ.    BOLOGNA S.LAZZ. --> ALL.A14/A13
```

**Sono le stesse stringhe, carattere per carattere, dei `t_des` di `kpi/tdp`** — `ALL.A14/A13`, `BOLOGNA ARCOV.`, `BOLOGNA FIERA`, `BOLOGNA S.LAZZ.`, `ALL.A14/RAC.CAS`, `ALTEDO`, `BOLOGNA INTERP.`. I nodi corrispondenti nel grafo `kpi`: `296`, `345`, `2467`, `297`, `295`. Il nodo `ALL.A14/A13` **compare su entrambi i rami** (`BOLOGNA-PADOVA` e `BOLOGNA-TARANTO`): l'adiacenza A13/A14 è attestata da una fonte istituzionale.

Tre conseguenze concrete:

1. **`kpi/tdp` non è un artefatto del sito web**: è la stessa scomposizione della rete che ASPI deposita in AINOP come conferente ufficiale. Il grafo ha una controparte **istituzionale, pubblicata per obbligo di legge**.
2. **La topologia è verificabile in modo indipendente** con una fonte citabile: AINOP conferma *quali* nodi confinano; `kpi/tdp` aggiunge *a che km*. Chi contestasse il grafo va rimandato ad AINOP.
3. Esiste anche un'**API AINOP pubblica non documentata** (verificata, HTTP 200 senza auth): `https://ainop.mit.gov.it/servizi/api/v1/public/opere/{codiceIop}` — gli endpoint non-`public` danno 401. Esempio: `GET .../public/opere/STAU0A01CS8YATR631` → `{"infrastruttura":"MILANO-NAPOLI A01", "opera":"ALL. A1/A14 N. --> MODENA SUD 101002", "coordinateInizio":null}`. Utile come riferimento; **non dà km**.

**Attenzione licenza**: AINOP è **CC BY-NC**. Va bene per verificare, non per farne un derivato commerciale — ed è un motivo in più per tenere `kpi/tdp` come sorgente operativa.

### 8b. Cosa *non* esiste, verificato

Non esiste alcun dataset pubblico italiano che dica in forma strutturata «A13 km 0.0 si innesta su A14 km 14.4». Le progressive ufficiali vivono nel **Catasto delle Strade dei concessionari**, che non è pubblicato. `kpi/tdp` **è** una finestra su quel catasto — la sola pubblica che ho trovato.

---

## 9. Verdetto e cosa fissa

1. **La topologia c'è**: `https://viabilita.autostrade.it/json/kpi/tdp_<YYYY>_<M>.json` (senza padding sul mese). 472 nodi, 495 archi, 59 rami, 71 allacciamenti cross-ramo, con progressive esatte su entrambi i lati. **Statico**: si scarica una volta e si versiona.
2. **`A13 km 0.0 ↔ A14 km 14.4` (nodo 296) è dato verificato**, non inferenza.
3. **Nessun calcolatore percorso/pedaggio ASPI** e nessun endpoint di grafo con nome esplicito. La sonda a dizionario (~75 nomi) è stata inutile; **l'enumerazione del bundle** ha risolto.
4. **Attenzione ai km di `cantieri.json`/`ordinanze.json`**: sono estremi di cantiere, non posizioni di nodo (947 mismatch su 1428). Non usarli per posizionare nodi.
5. Nuovi endpoint utili come controprova: `adss.json` e `adps.json` (nomi e codici dei nodi `NC`, ordinamento locale lungo il ramo).
6. **Nessuna fonte open data italiana batte `kpi/tdp`**, ma **AINOP lo convalida**: stesso vocabolario di nodi, deposito ufficiale di ASPI come conferente, scaricabile senza registrazione — solo senza chilometriche, e in **CC BY-NC**. Le progressive vivono nel Catasto delle Strade dei concessionari, non pubblicato: `kpi/tdp` è la sola finestra pubblica su di esso che abbia trovato.
7. Se un giorno servisse una fonte *formalmente* ufficiale con le chilometriche, l'unica pista non esaurita è il **feed stradale RTTI/SRTI del CCISS come NAP** (Reg. UE 962/2015) — non verificato, probabile convenzione. Coerente con il verdetto già dato in `fonte-dati-aspi.md` §6.

### Riproducibilità

```bash
# il grafo
curl -s "https://viabilita.autostrade.it/json/kpi/tdp_2026_7.json" \
| jq -r '.[] | "\(.c_ram)\t\(.n_prg_km_ini)->\(.n_prg_km_fin)\t\(.c_unv_pnt_da)->\(.c_unv_pnt_a)\t\(.t_des)"' \
| sort -u

# gli allacciamenti: nodi che compaiono su piu' di un ramo
curl -s "https://viabilita.autostrade.it/json/kpi/tdp_2026_7.json" \
| jq -r '[.[] | {n:.c_unv_pnt_da, r:.c_ram, k:.n_prg_km_ini},
                {n:.c_unv_pnt_a,  r:.c_ram, k:.n_prg_km_fin}]
         | group_by(.n) | map({nodo:.[0].n, pos:(map({r,k})|unique)})
         | map(select((.pos|map(.r)|unique|length) > 1))
         | .[] | "\(.nodo)  \(.pos|map("\(.r) km \(.k)")|join("  <->  "))"'

# l'A14 in ordine, da Bologna
curl -s "https://viabilita.autostrade.it/json/kpi/tdp_2026_7.json" \
| jq -r '.[]|select(.c_ram=="A14")|"\(.n_prg_km_ini)\t\(.c_unv_pnt_da)->\(.c_unv_pnt_a)\t\(.t_des)"' \
| sort -n -u | head -20
```

Se `kpi/` sparisce: si ri-deriva l'elenco degli endpoint dal bundle (§1), oppure si ricade sul piano B (§7).
