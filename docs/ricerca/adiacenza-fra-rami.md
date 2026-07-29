# Adiacenza fra rami: chiudere il grafo senza lavoro manuale

Misure raccolte risolvendo [14 — Cosa risponde il tool su una tratta che non sa collegare](https://github.com/matteobadini/autostrade/issues/14).

Il vincolo posto dall'utente: **niente lavoro manuale, solo AFK, senza perdere precisione.** Tutto quanto segue è verificato con `curl` e calcolato sui dati, non stimato.

## 1. Il punto di partenza era mal descritto

Il [13](https://github.com/matteobadini/autostrade/issues/13) aveva lasciato l'adiacenza all'11,2% delle coppie ordinate di caselli. Non era un problema di dati **incoerenti** ma di dati **assenti**: i 13 nodi / 15 archi noti non erano letti da nessuna fonte, erano un residuo raccolto per caso — nodi che in *un* singolo snapshot di `previsioni.json` erano comparsi su due rami diversi.

Scomposizione del residuo, sui 487 caselli del perimetro (236 682 coppie ordinate):

| classe | quota |
|---|---|
| stesso ramo (nessuna adiacenza richiesta) | 6,3 % |
| collegate dai 15 archi noti | 4,8 % |
| stessa strada, ramo diverso, non collegate | 2,6 % |
| strade diverse, non collegate | 86,2 % |

**33 dei 50 rami del perimetro erano isolati** (nessun arco noto), il grafo aveva **40 componenti**. In particolare `A01/A01` stava in una componente separata da `A14/A14`, e `A14/R14` (Bologna Casalecchio, raccordo A1–A14) era isolato: **Bologna/Cesena→Firenze non si risolveva.**

Contro-intuitivo e misurato: attaccare ogni ramo minore al principale della sua strada costa 31 archi e porta l'11,2 % al **15,3 %**. Quello che conta è la connessione *fra* strade, non dentro.

## 2. `viabilita.autostrade.it/json/kpi/tdp_YYYY_M.json` — ASPI **pubblica** la topologia

Trovato dal sub-agente enumerando l'intero bundle Angular del sito; report separato in [`caccia-topologia-aspi.md`](caccia-topologia-aspi.md). Verificato in prima persona: `HTTP 200`, `application/json`, 667 512 byte, nessuna auth, **961 record**.

Ogni record è un **arco elementare** con la progressiva di entrambi gli estremi:

```json
{"c_unv_pnt_da": 2495, "c_unv_pnt_a": 266, "c_str": "A01", "c_ram": "A01",
 "n_prg_km_ini": 37.8, "n_prg_km_fin": 49.7, "t_des": "CASALPUSTERL. - BASSO LODIGIANO", ...}
```

Derivando nodo → insieme di `((strada, ramo), km)`:

- **472 nodi posizionati**, **59 rami**, **71 nodi su ≥2 rami** (cioè allacciamenti con il km su ciascun ramo).
- **Tutti i 50 rami del perimetro** sono toccati da almeno un arco cross-ramo. Nessun ramo isolato.

Verifica sul caso di cui conoscevamo già la verità — il nodo `296`, allacciamento A13/A14:

```
296 -> [(('A13','A13'), 0.0), (('A14','A14'), 14.4)]
```

**Esatto**, coincide con il valore che il [04](https://github.com/matteobadini/autostrade/issues/4) aveva dedotto a mano dai `locpri`/`locsec`. Il dato non va interpolato né stimato: la chilometratura è quella ufficiale ASPI.

Il file è **statico** (il sub-agente ha verificato che `corsie_2025_7`, `corsie_2026_1` e `corsie_2026_7` hanno gli stessi 597 archi), quindi si scarica una volta e si versiona nel repo — nessuna dipendenza a runtime, nessun costo di esercizio, e il fatto che non sia un contratto pubblico non è un rischio di disponibilità.

Due limiti dichiarati: **non ha CORS** (va letto lato server, che è dove stiamo già), e copre 32/35 rami e 161/178 nodi di `previsioni.json` — mancano `A05`, `A56`, `SS9`, che non toccano l'A14.

## 3. Copertura risultante: 11,2 % → 36,2 %, ma la cifra aggregata inganna

Con l'adiacenza da `kpi/tdp` il grafo dei rami del perimetro ha **16 componenti**, e due sono grandi:

| componente | caselli | rami del perimetro |
|---|---|---|
| **centro-sud** | 235 | A01 (+D02, D18, D19, F03, R05, R08, R28, R43, R49, VAR), A11, A13 (+D13, D23), **A14 (+D14, D94, R14)**, A16, A30, T06 (+R01) |
| **nord-ovest** | 173 | A04 (+R20), A07, A08, A09, A10 (+R24), A12, A26 (+D26, D36), SC1 |
| 14 isole | 79 in totale | A05, A56, A27(+R64), A23, A08/D08, A11/D11, e 9 rami con un solo casello |

| ipotesi | copertura |
|---|---|
| oggi, dai 15 archi raccolti per caso | 11,2 % |
| adiacenza da `kpi/tdp` | **36,2 %** |
| dentro la sola componente centro-sud | 23,2 % |
| unendo le due componenti grandi con **un** arco a Milano | **70,2 %** |

**La componente centro-sud contiene tutti i viaggi plausibili di questo utente**: la tratta abituale, Bologna→Firenze e →Milano (A1), →Napoli (A16), →Ravenna (D14), e il raccordo di Casalecchio (R14) che prima era un'isola. Il 23,2 % di coppie è quasi il 100 % delle coppie che verranno chieste.

Il buco più grande è **un solo arco**, intorno a Milano fra `A01`/`T06` e `A04`/`A08`/`SC1`: da solo porta 36,2 % → 70,2 %.

## 4. OpenStreetMap come riempi-buchi: funziona, con 0,23 km di errore e un'autodiagnosi

Serve solo se si vogliono chiudere i 15 archi che restano. L'idea che lo rende compatibile con «senza perdere precisione»: **a OSM non si chiede il chilometro.** Si chiede solo *dove*, lungo il ramo, sta l'innesto; il km si ottiene ancorandolo ai caselli di cui conosciamo il `n_prg_km` ufficiale. La chilometratura resta ASPI.

**Rilevamento degli innesti.** Query Overpass su bbox (quella nazionale va in 504; `overpass.kumi.systems` risponde dove `overpass-api.de` no). I `motorway_link` non portano il `ref` delle strade che collegano, quindi filtrare per `ref` li perde: va preso tutto `motorway|motorway_link` nella bbox e cercati i **grappoli di rampe connesse che toccano ≥2 `ref` di tronco**. Sulla bbox di Bologna: 797 way, 373 rampe, 62 grappoli, **12 con ≥2 `ref`** — fra cui `['A13','A14']` e `['A1','A14']`, cioè esattamente i due archi che mancavano.

**Chilometratura per ancoraggio.** Grafo sui punti della geometria del solo tronco (haversine come peso), Dijkstra dal nodo più vicino all'innesto, distanza in rete verso ogni casello con km ufficiale noto. Le rampe **vanno escluse** dal grafo: incluse, il cammino minimo taglia attraverso gli svincoli e l'errore triplica (dispersione 2,6 km invece di 0,48).

Allacciamento A13/A14, verità ufficiale **A14 km 14,4**:

| ancora | km ufficiale | distanza in rete | km stimato |
|---|---|---|---|
| Bologna Borgo Panigale | 4,8 | 9,43 | 14,23 |
| Bologna Fiera | 15,5 | 1,60 | 13,90 |
| Bologna San Lazzaro | 22,2 | 7,82 | 14,38 |

Dispersione fra le tre ancore **0,48 km**, media **14,17** ⇒ **errore 0,23 km**. Ripetuto sulla carreggiata opposta: 14,10, errore 0,30 km. Ampiamente dentro il ~5 km di sovra-riporto che il [04](https://github.com/matteobadini/autostrade/issues/4) già tollera.

**Il metodo sa quando sbaglia — ed è la parte che conta.** Sull'allacciamento A1/A14 le ancore *non* concordano: dispersione **8,3 km** invece di 0,48. La causa è strutturale e generalizza: lì l'A1 si innesta sul raccordo **R14**, e OSM marca A14 e R14 con lo stesso `ref=A14` — **i rami di ASPI sono più fini dei `ref` di OSM.** Quindi la dispersione fra ancore è un **cancello di validazione**: sotto soglia l'arco entra, sopra viene scartato e l'adiacenza resta ignota. Un arco sbagliato produrrebbe segmenti sbagliati e quindi **sotto-riporto**, che il 04 vieta; il cancello converte quel rischio in un'assenza dichiarata.

## 5. Vie escluse, con la ragione

- **Geometria dei soli caselli** (senza le polilinee OSM): bocciata sui 15 archi noti come banco di prova. Distanza minima casello-casello mediana **2,85 km**, massima **11,94** (A14↔A16: l'allacciamento c'è, il casello più vicino sull'A16 è a 12 km). Soglia 1 km ⇒ cattura 3/15; soglia 12 km ⇒ cattura 11/15 ma tira dentro **74 coppie nuove**, quasi tutte false (in Italia due autostrade si sfiorano a 12 km continuamente). I caselli non stanno sugli innesti.
- **Calcolatore percorso/pedaggio ASPI**: non esiste. Verificato dal sub-agente — 5 path plausibili 404, host `percorso.`/`pedaggio.`/`myway.autostrade.it` inesistenti, `autostrade-gis/percorso.do` dismesso, `tariffe.json` dà €/km ma non i km.
- **AINOP** (Archivio Informatico Nazionale Opere Pubbliche): non serve come fonte ma **convalida** `kpi/tdp` — `nome_opera` usa le stesse stringhe carattere per carattere (`ALL.A14/A13`), quindi il grafo del sito non è un artefatto web ma la scomposizione depositata per obbligo di legge. Attenzione: **CC BY-NC**.
- **Grafo ANAS** (144 MB scaricati): nessuna chilometrica, autostrade in concessione assenti. **Grafo ISTAT**: non esiste, ISTAT usa OSM. **dati.gov.it**: solo aggregati e grafi regionali. **`highway=milestone` su OSM**: zero sui bbox testati.
- **Accumulare snapshot di `previsioni.json`** nel tempo: allarga il grafo senza garanzie e senza chiuderlo. Superata da `kpi/tdp`, che dà 71 allacciamenti in una lettura.
- **Scrivere gli archi a mano**: 18 archi portavano al 74,4 %, 49 al 100 %. Respinta dal vincolo dell'utente (solo AFK) e non più necessaria.

## 6. Cosa resta da fare, e cosa resta comunque aperto

Da fare, tutto AFK: derivare l'adiacenza da `kpi/tdp` e versionarla nella tabella caselli; opzionalmente chiudere i 15 archi residui via OSM con il cancello di validazione, dando priorità a quello di Milano che vale 34 punti di copertura.

Resta comunque aperto — e non lo chiude nessuna fonte — il comportamento del tool sulle tratte che restano irrisolvibili: i **79 caselli** sulle 14 isole, più le tratte che escono dal perimetro (Bologna→Trentino, A22 non ASPI), che il [05](https://github.com/matteobadini/autostrade/issues/5) ha già deciso di trattare con un involucro di copertura parziale.
