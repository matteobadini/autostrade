# Cosa risponde il tool su una tratta che non sa collegare

Type: grilling
Status: resolved
Blocked by: 13

## Question

Surfacciato da [Costruire la tabella dei caselli](13-tabella-caselli.md), che ha misurato il residuo invece di stimarlo: l'**adiacenza fra rami** non si chiude, e nessuna delle vie disponibili la chiude a costo zero.

Il numero: 13 nodi multi-ramo e 15 archi ricavabili da uno snapshot, contro 50 rami nel perimetro ⇒ **l'11,2% delle coppie ordinate di caselli si risolve in segmenti, l'88,8% no**. La tratta abituale dell'utente sta dentro l'11,2% (il nodo `296` A13/A14 c'è), e le tre strade più popolose sono monoramo — ma il caso «non so collegare questi due caselli» è reale e non eliminabile.

Non è una domanda di implementazione: è la stessa classe di decisione della **copertura parziale** fissata da [Quanta rete copriamo](05-copertura-geografica.md), e quella decisione ha già un vincolo duro — *un «nessuna chiusura prevista» non deve mai poter uscire non qualificato*. Qui il vincolo va esteso a un caso che il 05 non copriva: non «vedo la strada ma non tutta», bensì «conosco entrambi i caselli ma non so che percorso li unisce».

Da chiudere:

- **Cosa restituisce `chiusure_sul_percorso` quando la coppia non è collegabile.** Un rifiuto strutturato che nomina i due rami e dice che l'adiacenza è ignota? O una risposta parziale sui segmenti che sa risolvere (i due tratti terminali, senza il mezzo)? Il secondo caso è pericoloso: mostra chiusure vere lasciando credere che siano tutte.
- **Se sia un terzo stato o un caso di copertura parziale.** Il 05 ha già un involucro strutturato per «dove smetto di vedere». `adiacenza ignota` ci sta dentro come variante, o è un fatto diverso che merita un campo proprio? Da decidere prima che la [forma della risposta](08-forma-della-risposta.md) si irrigidisca, perché è l'involucro a doverlo portare.
- **Se valga la pena allargare il grafo a mano, e fin dove.** Le tre vie parziali sono note e misurate: 11 dei 109 nodi `NA`/`NS` della directory nominano due strade in modo parsabile; accumulare snapshot allarga senza garanzie; la lista a mano è di dimensione costante ma va scritta. La domanda è quanto grafo serve *a questo utente* — forse solo l'intorno di Bologna — contro il principio «genericità solo se gratuita», che qui **non** è soddisfatto.
- **Se la degradazione debba essere visibile nella descrizione del tool.** Un modello che non sa che il servizio può non saper collegare due caselli comporrà una risposta sicura su un rifiuto.

## Answer

**La premessa del ticket era sbagliata, e per due volte.** Non era «l'adiacenza non si chiude a costo zero» ma «non l'abbiamo cercata dove sta»: ASPI **pubblica** la topologia. E la domanda «cosa risponde il tool» non era la prima da fare — prima andava ridotto il buco, poi deciso cosa fare del residuo. Misure, script e vie escluse in [`assets/adiacenza-fra-rami.md`](../assets/adiacenza-fra-rami.md); la caccia agli endpoint in [`assets/caccia-topologia-aspi.md`](../assets/caccia-topologia-aspi.md).

### 1. Dati assenti, non incoerenti — e questo indirizza la ricerca

L'11,2 % del [13](13-tabella-caselli.md) non veniva da una fonte letta male: i 15 archi erano un **residuo raccolto per caso**, nodi comparsi su due rami diversi in *un* singolo snapshot di `previsioni.json`. Non c'era niente da riconciliare, c'era un grafo da procurarsi. Conseguenza: la via giusta è cercare una fonte, non correggere la nostra.

Scomposizione del residuo (487 caselli nel perimetro, 236 682 coppie ordinate): stesso ramo 6,3 %, collegate 4,8 %, **stessa strada ramo diverso non collegate 2,6 %**, **strade diverse 86,2 %**. **33 dei 50 rami erano isole**, 40 componenti. `A01/A01` era in una componente separata da `A14/A14` e `A14/R14` (Casalecchio) era isolato: **Bologna/Cesena→Firenze non si risolveva** — il primo viaggio che l'utente chiederebbe dopo quello abituale, che il ticket dava per coperto («le tre strade più popolose sono monoramo»: vero solo se entrambi i caselli stanno sull'A1).

Contro-intuitivo e misurato: attaccare ogni ramo minore al principale della sua strada costa **31 archi** e porta l'11,2 % al **15,3 %**. La connessione *dentro* una strada non vale niente; conta quella *fra* strade. Chi avesse iniziato «pulendo per strada» avrebbe speso il grosso del lavoro sul 4 % di guadagno.

### 2. `kpi/tdp` — la topologia è pubblica, statica e ufficiale

`https://viabilita.autostrade.it/json/kpi/tdp_YYYY_M.json` — verificato in prima persona: `HTTP 200`, `application/json`, 667 512 byte, nessuna auth, **961 record**. Ogni record è un **arco elementare** con `c_unv_pnt_da`/`c_unv_pnt_a`, `c_str`, `c_ram`, `n_prg_km_ini`, `n_prg_km_fin`.

Derivando nodo → `((strada, ramo), km)`: **472 nodi posizionati, 59 rami, 71 nodi su ≥2 rami**, cioè allacciamenti con il km su ciascun ramo. Il caso di cui conoscevamo la verità:

```
296 -> [(('A13','A13'), 0.0), (('A14','A14'), 14.4)]
```

**Esatto**, identico al valore che il [04](04-modello-della-chiusura-programmata.md) aveva dedotto a mano dai `locpri`/`locsec`. Niente interpolazione: è la chilometratura ufficiale ASPI, quindi **il vincolo «senza perdere precisione» è soddisfatto in senso stretto**, non approssimato.

**È statico** (`corsie_2025_7`, `corsie_2026_1`, `corsie_2026_7` hanno gli stessi 597 archi) ⇒ si scarica una volta e si **versiona nel repo**. Questo lo rende immune ai due rischi che altrove pesano: non è un contratto pubblico, ma a snapshot versionato non può rompersi a runtime; e **non ha CORS**, irrilevante perché siamo lato server. Copre 32/35 rami e 161/178 nodi di `previsioni.json` — mancano `A05`, `A56`, `SS9`, che non toccano l'A14.

Era invisibile alla sonda del 13 per due ragioni cumulative: sta in una **sottodirectory** (`/json/kpi/`) e il nome contiene la data con formato `YYYY_M` **senza zero di padding** (`2026-07` e `202607` danno 404). Trovato enumerando l'intero bundle Angular del sito (12 chunk eager + 77 lazy) ed estraendo i `getJson(...)` — che è ora la lista **chiusa** di ciò che ASPI serve. *Lezione per i ticket futuri: la sonda a dizionario ha un falso negativo strutturale, e l'enumerazione del bundle è la tecnica che lo elimina.*

### 3. Copertura: 11,2 % → 36,2 %, ma la cifra aggregata inganna

Tutti i **50 rami del perimetro** ora hanno almeno un arco cross-ramo (prima 33 erano isole). Il grafo resta però in **16 componenti**, due grandi:

| componente | caselli | rami del perimetro |
|---|---|---|
| centro-sud | 235 | A01 (+D02, D18, D19, F03, R05, R08, R28, R43, R49, VAR), A11, A13 (+D13, D23), **A14 (+D14, D94, R14)**, A16, A30, T06 (+R01) |
| nord-ovest | 173 | A04 (+R20), A07, A08, A09, A10 (+R24), A12, A26 (+D26, D36), SC1 |
| 14 isole | 79 | A05, A56, A27 (+R64), A23, A08/D08, A11/D11, e 9 rami con un solo casello |

| ipotesi | copertura |
|---|---|
| oggi (15 archi per caso) | 11,2 % |
| adiacenza da `kpi/tdp` | **36,2 %** |
| dentro la sola componente centro-sud | 23,2 % |
| unendo le due grandi con **un** arco a Milano | **70,2 %** |

**Il 23,2 % è quasi il 100 % delle coppie che verranno chieste**: la componente centro-sud contiene la tratta abituale, Bologna→Firenze, →Milano, →Napoli, →Ravenna, e il raccordo di Casalecchio che prima era un'isola. Il buco più grande è **un solo arco**, a Milano fra `A01`/`T06` e `A04`/`A08`/`SC1`, e vale 34 punti di copertura da solo.

### 4. OSM chiude i 15 archi residui senza costare precisione, e sa quando sbaglia

Serve solo per il residuo. L'idea che lo rende compatibile col vincolo: **a OSM non si chiede il chilometro**, si chiede solo *dove* sta l'innesto; il km si ancora ai caselli di cui abbiamo il `n_prg_km` ufficiale.

Rilevamento: i `motorway_link` **non portano il `ref`** delle strade che collegano, quindi filtrare per `ref` li perde — va preso tutto `motorway|motorway_link` nella bbox e cercati i **grappoli di rampe connesse che toccano ≥2 `ref` di tronco**. Su Bologna: 797 way, 373 rampe, 62 grappoli, 12 con ≥2 `ref`, fra cui `['A13','A14']` e `['A1','A14']` — **esattamente i due archi che mancavano**.

Chilometratura per ancoraggio (Dijkstra sulla geometria del solo tronco, **rampe escluse** — incluse, il cammino taglia gli svincoli e la dispersione triplica da 0,48 a 2,6 km). Sul caso con verità nota, A14 km 14,4: tre ancore danno **14,23 / 13,90 / 14,38**, dispersione **0,48 km**, media 14,17 ⇒ **errore 0,23 km**; sulla carreggiata opposta 14,10, errore 0,30. Dentro il ~5 km di sovra-riporto che il 04 già tollera.

**La parte portante non è la precisione ma l'autodiagnosi.** Sull'allacciamento A1/A14 le ancore divergono di **8,3 km** invece di 0,48, e la causa generalizza: lì l'A1 si innesta sul raccordo **R14**, e OSM marca A14 e R14 con lo stesso `ref=A14` — **i rami di ASPI sono più fini dei `ref` di OSM**. La dispersione fra ancore è quindi un **cancello di validazione**: sotto soglia l'arco entra, sopra viene scartato e l'adiacenza resta *ignota*. Necessario, non ornamentale: un arco sbagliato produce segmenti sbagliati e quindi **sotto-riporto**, che il 04 vieta — il cancello converte quel rischio in un'assenza dichiarata, che il tool sa già gestire (§5).

### 5. La decisione richiesta: rifiuto strutturato, non copertura parziale

Sul residuo — i 79 caselli sulle isole, più le tratte fuori perimetro — il tool restituisce un **errore MCP senza payload**, con dentro i numeri: i due caselli con il loro `(ramo, km)` e «adiacenza fra `A14/A14` e `A27/A27` non nota».

**Non** è una variante della **copertura parziale** del [05](05-copertura-geografica.md), e la differenza è una sola: la copertura parziale porta **un risultato** (vedo l'A1, non vedo l'A22, ecco le chiusure sull'A1); l'adiacenza ignota **non ha risultato da portare** — senza segmenti non c'è niente da filtrare. È quindi il **terzo caso della tassonomia del [11](11-fallimento-silenzioso.md)**, accanto a *lettura non credibile* e *fonte illeggibile*, con codice proprio.

Le due alternative, respinte con la ragione:

- **Risposta parziale sui segmenti terminali** — mostra chiusure vere facendo credere che siano tutte: **sotto-riporto**, vietato dal 04. È l'opzione peggiore delle tre, non una via di mezzo.
- **Sovra-riporto su tutte le chiusure delle strade toccate** — sembrava pretesa dal *sovra-riportare è l'errore accettabile* del 04, e va respinta esplicitamente perché è la trappola più plausibile: il 04 autorizza a **allargare** un tratto di ~5 km, non a restituire due autostrade intere. Un sovra-riporto che seppellisce il segnale non è dello stesso tipo di uno che lo allarga.

Il rifiuto è accettabile con l'argomento del 11: l'utente torna al costo che aveva **prima di noi** — 60-90 secondi sul sito ASPI — e lo fa su una tratta che non è la sua.

**Va nella descrizione del tool**: un modello che non sa che il servizio può non saper collegare due caselli comporrà una risposta sicura sopra un rifiuto. Vincolo per la [descrizione del tool](../map.md) e per il [08](08-forma-della-risposta.md).

### 6. Vie escluse, per non riaprirle

Calcolatore percorso/pedaggio ASPI: **non esiste** (5 path plausibili 404, host `percorso.`/`pedaggio.`/`myway.autostrade.it` inesistenti, `autostrade-gis/percorso.do` dismesso, `tariffe.json` dà €/km ma non i km). Geometria dei soli caselli: **bocciata sul banco di prova dei 15 archi noti** — distanza minima casello-casello mediana 2,85 km, massima 11,94 (A14↔A16); soglia 1 km cattura 3/15, soglia 12 km cattura 11/15 ma tira dentro 74 coppie false. Grafo ANAS: 144 MB, nessuna chilometrica, concessioni assenti. Grafo ISTAT: non esiste (ISTAT usa OSM). `dati.gov.it`: solo aggregati e grafi regionali. `highway=milestone` su OSM: zero sui bbox testati. Accumulare snapshot di `previsioni.json`: superato, `kpi/tdp` dà 71 allacciamenti in una lettura. **Scrivere gli archi a mano** (18 archi → 74,4 %, 49 → 100 %): respinta dal vincolo «solo AFK» e non più necessaria.

**AINOP non serve come fonte ma convalida `kpi/tdp`**: `nome_opera` usa le stesse stringhe carattere per carattere (`ALL.A14/A13`, `BOLOGNA ARCOV.`), quindi quel grafo non è un artefatto del sito web ma la **scomposizione che ASPI deposita per obbligo di legge**. Il CSV non ha né km né coordinate (`[NULL]`), ed è **CC BY-NC** — citabile come conferma, non riusabile.

### 7. Ricadute

- **Ticket nuovo [16](16-costruire-grafo-adiacenza.md)** (task, AFK): derivare l'adiacenza da `kpi/tdp`, versionarla, e chiudere i residui via OSM col cancello di validazione, priorità all'arco di Milano.
- **[CONTEXT.md](../../../CONTEXT.md), voce *Adiacenza*: corretta.** Diceva «è il residuo aperto della spec, **non un dato pubblicato**» — falso. È pubblicata, e il residuo è di natura diversa (frammentazione in componenti, non assenza di fonte).
- **[13](13-tabella-caselli.md)**: il suo «residuo vero che non si chiude» è ridimensionato. La tabella va rigenerata includendo `kpi/tdp`.
- **[05](05-copertura-geografica.md)**: confermato che il suo involucro di copertura parziale **non** copre questo caso; sono due fatti distinti nella risposta.
- **[02](02-cosa-pubblica-autostrade.md)**: la lista degli endpoint ASPI non era completa. Ora lo è, per enumerazione del bundle.
