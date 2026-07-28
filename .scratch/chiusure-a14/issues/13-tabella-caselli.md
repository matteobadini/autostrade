# Costruire la tabella dei caselli, dei rami e dei gruppi

Type: task
Status: resolved
Blocked by: 05

## Question

Graduato da [Come rappresentiamo una chiusura programmata](04-modello-della-chiusura-programmata.md), che ha deciso la **tratta come lista di segmenti** e ha reso questa tabella l'unico artefatto della spec con un costo di costruzione reale.

**Riscritto dopo [Quanta rete copriamo](05-copertura-geografica.md), che ha svuotato metà del ticket.** La premessa originale — «nessun dataset ASPI regala la tabella, va derivata dai feed cantieri e corretta a mano» — **è falsa**: ASPI pubblica `caselli.json`, 641 record con `c_str`, `c_ram` e `n_prg_km` popolati al 100%, e Arcoveggio ci sta dentro a A13 km 0.6. Sparisce la derivazione statistica, sparisce lo spread da riconciliare, spariscono le correzioni a mano sui km dei caselli.

Non c'è nulla da decidere: c'è da produrre l'asset e da vedere dove si rompe. Il risultato è un JSON allegato alla spec, che l'agente AFK incorpora invece di riderivare.

**Estensione fissata dal 05**: tutte le strade su cui `previsioni.json` pubblica eventi — 21 nello snapshot. Poiché la fonte è di prima parte, l'estensione non cambia il costo: si joina tutto.

### Cosa produrre

1. **I caselli** — join diretto di [`campioni/caselli-2026-07-27.json`](../assets/campioni/caselli-2026-07-27.json) su `c_unv_pnt`, tenendo `description`, `c_str`, `c_ram`, `n_prg_km`, `n_prg_ram`, `aspi`. **Un solo km ufficiale, non più `km_min`/`km_stimato`/`km_max`**: il triplo intervallo esisteva solo perché la derivazione dai cantieri era rumorosa, e non serve più.
2. **L'adiacenza fra rami** — questo è il **residuo di lavoro vero**, ed è tutto ciò che resta di manuale. `caselli.json` è un'anagrafica di stazioni di esazione, non di nodi di rete: contiene solo 4 record con "Allacciamento" nel nome, e **43 dei 185 caselli referenziati da `previsioni.json` non vi compaiono**, fra cui `296` (Allacciamento A13/A14) e `605` (Allacciamento A16/A14). Gli allacciamenti vanno quindi ricavati con il metodo del 04 — i `locpri`/`locsec` di `previsioni.json`, che per `296` danno km 14.4 sull'A14 e 0.0 sull'A13. Grafo piccolo e **di dimensione costante rispetto alla copertura**: 41 coppie `(strada, ramo)` ASPI in tutto.
3. **I gruppi**, come dati e non come codice. Noto: `"Bologna"` = {Borgo Panigale `1021`, San Lazzaro `297`, Arcoveggio `345`}.
4. **La marcatura di copertura**, che il 05 ha reso necessaria: per ogni casello, se la sua strada compare nel feed chiusure. È ciò su cui si appoggia la risposta parziale con confine dichiarato. **Determinata a runtime dal feed, non cablata** — il flag `aspi` della tabella non coincide col perimetro (3 strade nel feed non sono marcate `S`, 1 marcata `S` non compare nel feed).

### Cosa va verificato mentre si costruisce

Sono i modi in cui questa tabella può rendere sbagliata una risposta, e vanno guardati adesso perché a valle diventano invisibili:

- **I 43 referenziati mancanti.** Quali sono, quanti sono allacciamenti e quanti no, e se qualcuno di essi è un punto in cui un utente entra o esce davvero. Un casello referenziato da un evento ma assente dall'anagrafica è un evento che non sappiamo collocare.
- **Collisioni di nome** dentro l'estensione scelta. Ne sono note tre (`311`/`59` "Cesena"/"Cesena Nord"; `1021`/`37` due "Bologna Borgo Panigale"; `367` con due nomi diversi in due dataset). Serve la lista completa: ognuna è un punto in cui la risoluzione nome→codice deve fallire rumorosamente invece di indovinare. **Su tutta la rete le collisioni saranno più numerose che sulla sola A14** — è l'unico modo in cui l'estensione del perimetro costa qualcosa, e va misurato.
- **Coerenza fra `n_prg_km` ufficiale e i km degli eventi** su qualche decina di casi. La tabella e il feed devono usare lo stesso datum; se su qualche ramo non lo fanno, i segmenti non intersecano gli eventi.
- **Il verso di crescita del km su ogni ramo**, da cui il 04 fa derivare il senso di marcia. Va confermato ramo per ramo, non assunto.

## Answer

L'asset esiste: [`assets/tabella-caselli.json`](../assets/tabella-caselli.json) — **683 caselli, tutti con una posizione `(strada, ramo, km)`**, più i rami, l'adiacenza, i gruppi e le ambiguità misurate. Rigenerabile con [`assets/costruisci-tabella-caselli.py`](../assets/costruisci-tabella-caselli.py); provato end-to-end da [`assets/verifica-tratta.py`](../assets/verifica-tratta.py), che risolve una tratta in segmenti e la incrocia con lo snapshot.

306 KB grezzi, **38 KB gzipped** — 11 KB se si tengono i soli campi che servono a `core/`. Irrilevante contro i limiti di bundle fissati dal [06](06-hosting-a-costo-zero.md).

### 1. Il buco residuo si è chiuso: zero caselli senza posizione

Il ticket dava per residuo «43 codici referenziati e non collocabili». Sono tutti collocati, da due sorgenti che il ticket non aveva messo in conto:

- **`caselliStimaCode.json` copre 42 dei 43** con nome canonico e un tipo di nodo (`c_tip_pnt`): 19 `NC`, 11 `NA` (allacciamenti), 10 `SL`, 2 `NS`. Solo `3915` («VITERBO») manca da entrambi i dataset. Non dà `ramo`/`km`, ma dà **identità e natura del nodo**, che era metà del problema: «quanti sono allacciamenti e quanti no» si legge da un campo invece di indovinarlo dal nome.
- **Il feed colloca i propri riferimenti.** 36 dei 43 compaiono come `c_unv_pnt_pri` in almeno un evento, e lì `(c_str, c_ram, n_km_ini)` **è** la posizione del casello primario — verificato sotto. I 7 restanti compaiono solo come `sec`, e si collocano con la regola del `kmrel` (§3).

Quindi la tabella distingue la **provenienza** della posizione: `anagrafica` (640), `eventi_pri` (36), `eventi_sec` (7). Le ultime due sono buone quanto la prima sul datum, ma vivono solo finché un evento le nomina: sono da rileggere a ogni snapshot, non da congelare.

Fra i 43 ci sono nodi che **un utente usa davvero**, non solo allacciamenti: i sei svincoli dell'A56 (Pozzuoli, Cuma, Via Campana, Italia 90, Secondigliano-Aeroporto, Doganella) sono uscite urbane assenti dall'anagrafica. Fuori dalla tratta abituale, ma dimostrano che il buco non era decorativo.

### 2. `n_prg_ram` e `n_prg_str` non sono ordinali — non usarli

Il ticket chiedeva di tenerli. Sono **codici di raggruppamento, non progressivi**: `n_prg_ram` vale `10` per otto caselli consecutivi dell'A14 e ha valori duplicati su 54 rami su 80. Chi li legge come «indice del casello lungo il ramo» ottiene un ordinamento sbagliato in silenzio. **L'ordine si prende solo da `n_prg_km`.** Sono esclusi dalla tabella.

### 3. Il datum è condiviso, e la geometria del tratto chiuso è deterministica

Le due verifiche che il ticket chiedeva, con i numeri:

**Coerenza km.** Su 232 confronti fra `n_km_ini` dell'evento e `n_prg_km` del casello `pri`: **mediana della differenza 0.0 km, 98% entro 0.15 km**. Tabella e feed usano lo stesso datum — i segmenti intersecano gli eventi. Tre soli scarti oltre 1 km (Chiusi-Chianciano +7.7, Campegine −4.9, Sesto Calende +1.5), tutti spiegati da §3.1. Tre eventi hanno il `pri` su un `(strada, ramo)` diverso da quello dell'anagrafica (`2459` Sasso Marconi, `120`, `307`): sono nodi che stanno su due rami, non errori.

**3.1 — `n_km_ini` + `kmrel` battono la coppia di caselli.** Su 69 `Tratto Chiuso` con entrambi i caselli in anagrafica, `kmrel` coincide con la distanza fra i due caselli in 62 casi; nei 7 restanti **il tratto chiuso è un pezzo interno alla coppia nominata** (Parma km 110.4 → Campegine km 124.4, ma chiusi solo 9.1 km: 110.4–119.5). Chi ricava l'estensione dalla coppia di caselli sovra-riporta fino a ~5 km; chi la ricava da `n_km_ini` + `kmrel` è preciso. Dato il principio «sovra-riportare è l'errore accettabile» nessuno dei due è pericoloso, ma il secondo è gratis.

**3.2 — il verso di `kmrel` si legge da `c_dir`, senza eccezioni.** Su 95 `Tratto Chiuso` in cui il `sec` è verificabile:

| `c_dir` | intervallo chiuso | casi |
|---|---|---|
| `P` | `[n_km_ini − kmrel, n_km_ini]` | 41 / 41 |
| `N` | `[n_km_ini, n_km_ini + kmrel]` | 54 / 54 |

Zero controesempi, e **nessun `Tratto Chiuso` ha `c_dir = B`** (131 eventi: 70 `N`, 61 `P`) — quindi il caso ambiguo non si presenta, ma va gestito comunque perché la sua assenza è un fatto di questo snapshot. Il valore della regola: l'estensione si calcola **senza dipendere dal `sec`**, che manca in 34 casi su 129 o sta su un altro ramo.

**3.3 — il verso di crescita del km è confermato, e si legge dal nome.** Su tutti i **42 rami con ≥3 caselli, senza eccezioni**, il km cresce dal primo al secondo toponimo di `t_des_str`: A14 BOLOGNA-TARANTO ⇒ km 0 a Bologna (Borgo Panigale 4.8 → Taranto 743.4); A13 BOLOGNA-PADOVA ⇒ Arcoveggio 0.6 → Padova 112.4. Combinato con `c_dir = P` = km crescenti (§3.2), il senso non va mai assunto. I 38 rami con 1-2 caselli non sono verificabili per estremi — sono diramazioni e raccordi corti, e la tabella li marca `verso_verificato: false`.

### 4. Le collisioni di nome sono **meno** di quanto il ticket temeva, e sono di un'altra specie

La previsione era «su tutta la rete le collisioni saranno più numerose che sulla sola A14, ed è l'unico modo in cui l'estensione del perimetro costa qualcosa». **Misurato: non costa quasi nulla.**

- **Omonimi esatti nell'anagrafica: 5 su 635 nomi** (`Binasco`, `Capodichino`, `Origgio`, `Uboldo`, `Villanova`) — nessuno sulla tratta abituale.
- **Nomi diversi per lo stesso codice fra i due dataset: 1 su 616** (`275`). Il caso `367` citato in charting non è una discordanza fra anagrafiche: `caselli.json` e `caselliStimaCode.json` lo chiamano entrambi «Fornace Zarattini». È **il feed** a scriverlo «Ravenna».
- Anche i tre casi noti si sgonfiano: `1021`/`37` «Bologna Borgo Panigale» non collidono nell'anagrafica perché **`37` non c'è** (esiste solo nella directory, senza posizione); `59` «Cesena Nord» e `311` «Cesena» hanno nomi diversi — `311` è A14 km 99.7, sei km oltre.

Il rischio vero è un altro, ed è due cose distinte:

**4a. I prefissi. 42 coppie, 11 nomi coinvolti** — `"Cesena"` è prefisso di `"Cesena Nord"`, `"Aosta"` di `"Aosta Est"`, `"Gallarate"` di `"Gallarate Nord"`, `"Genova"` di `"Genova Bolzaneto"`. Qui una risoluzione nome→codice per prefisso o fuzzy **indovina e sbaglia in silenzio**, ed è esattamente il caso dell'utente. La risoluzione deve essere per uguaglianza esatta sul nome normalizzato, e fallire rumorosamente altrimenti.

**4b. Le etichette del feed sono lossy, e questo è nuovo.** `locpri`/`locsec` non sono i nomi dell'anagrafica: sono abbreviazioni scritte a mano, e **7 di esse mappano su più codici**. `"Bologna"` come `locpri` indica quattro nodi diversi (`79`, `120`, `303`, `1024`), nessuno dei quali è un casello di Bologna; `"Genova"` ne indica quattro; `"Napoli"`, `"Monza"`, `"Capodichino"`, `"Ravenna"`, `"Tarvisio"` altrettanto. **Conseguenza per la spec: `locpri`/`locsec` sono testo da mostrare, mai identità.** L'identità è `c_unv_pnt`, e il nome da mostrare accanto va preso dalla tabella, non dal feed. La tabella conserva le etichette osservate in `etichette_feed` proprio per rendere lo scarto ispezionabile.

### 5. L'adiacenza fra rami **non si chiude**, e la sua dimensione è misurata

Questo è il residuo vero, e il ticket ne sottostimava la portata. Il metodo previsto — ricavare gli allacciamenti dai `locpri`/`locsec` degli eventi — **funziona solo dove una chiusura è capitata su quel nodo**. Nello snapshot: **13 nodi multi-ramo, 15 archi**, contro 50 rami nel perimetro.

Conseguenza, contando le coppie ordinate di caselli nel perimetro (487 caselli, 21 strade):

| Tratte risolvibili in segmenti | % |
|---|---|
| stesso ramo (nessuna adiacenza richiesta) | 6,3 % |
| con l'adiacenza nota (15 archi) | **11,2 %** |
| non risolvibili | **88,8 %** |

40 componenti connesse, di cui 36 sono rami isolati. La più grande è `A04/A04 · A04/R03 · A08/A08 · A08/D08 · A26/A26 · SC1/SC1`.

Tre cose vanno dette con precisione, perché il numero da solo spaventa più del dovuto:

1. **La tratta dell'utente sta nell'11,2 %.** Il nodo `296` Allacciamento A13/A14 è nell'adiacenza (A13 km 0.0 ↔ A14 km 14.4), quindi Arcoveggio→Cesena Nord si risolve. Anche il caso peggiore della mappa passa.
2. **Le tre strade più popolose sono monoramo**: A01/A01 (65 caselli), A04/A04 (61), A14/A14 (60). Le tratte plausibili di un utente reale sono in larghissima parte intra-ramo, e la statistica sulle coppie pesa allo stesso modo Ventimiglia→Tarvisio.
3. **Le altre tre vie per l'adiacenza sono tutte parziali.** `caselli.json` non ha campi di topologia (`locs`/`locsDis` sono località vicine, `tollingIntersections` sono punti di geometria del piazzale). Dei 109 nodi `NA`/`NS` della directory, **solo 11 nominano due strade in modo parsabile** («Allacciamento T06/ A13» sì, «Bivio A8/D08 Diramazione Gallarate Gattico» sì, «Loc. Aglio Km 255» no). Accumulare snapshot nel tempo allarga il grafo ma non lo chiude e non dà garanzie.

**Nessuna via chiude il grafo a costo zero.** Il che non blocca la spec, ma sposta una decisione: cosa fa il tool sull'88,8 %. La tabella espone `adiacenza.candidati_non_risolti` (170 nodi) perché il confine sia ispezionabile invece che implicito. La decisione è un ticket nuovo, non un dettaglio implementativo — vedi §7.

### 6. Il senso è **per segmento**, non per tratta — correzione al 04

Emerso costruendo, e verificato: la tratta Arcoveggio→Cesena Nord si risolve in

```
segmento A13/A13  km 0.6 -> 0.0   (decrescente)
segmento A14/A14  km 14.4 -> 93.6 (crescente)
```

Un solo viaggio, **due sensi opposti**. Il [04](04-modello-della-chiusura-programmata.md) dice che il senso si deriva dall'ordine della coppia della tratta; su tratta multi-ramo va derivato **dall'ordine dentro ogni segmento**, e il filtro su `c_dir` va applicato segmento per segmento. Un senso unico per tratta scarterebbe la chiusura reale che c'è sul primo segmento: nello snapshot, `Allacciamento Chiuso` a A13 km 0.0 ha `c_dir = N` — la si vede solo trattando il segmento A13 come decrescente. È l'errore di direzione che le Notes della mappa temono, in una forma che il 04 non copriva.

`CONTEXT.md` aggiornato: voci **Segmento**, **Senso**, **Casello**, più **Estensione di un tratto chiuso**.

### 7. Prova di accettazione

`verifica-tratta.py` su `Bologna` (gruppo) → `Cesena Nord`, contro lo snapshot del 27/07:

- **Borgo Panigale→Cesena Nord**: 6 chiusure. Le stesse della verifica §8 di [`fonte-dati-aspi.md`](../assets/fonte-dati-aspi.md) **meno una**: l'area di servizio La Pioppa Ovest, km 2.3, che è **prima** del casello di partenza. Il filtro grezzo `0 ≤ km ≤ 100` della ricerca la includeva; la tabella la esclude correttamente. La tabella non aggiunge solo copertura: **toglie falsi positivi**.
- **Arcoveggio→Cesena Nord**: 6 chiusure, fra cui l'`Allacciamento Chiuso` sull'A13 che solo il percorso multi-ramo vede.
- Il risultato è l'**intersezione geometrica grezza**: la rilevanza (entrata solo se è il proprio `da`, uscita solo se il proprio `a`) resta filtro di `core/` come deciso dal 04, e serve — nell'output compaiono `Uscita Chiusa` a San Lazzaro su una tratta che a San Lazzaro non esce.

### 8. Cosa questo lascia a valle

- **[08 — forma della risposta](08-forma-della-risposta.md)**: la tabella dà nome canonico, km e tipo di nodo per ogni casello citabile. E impone una cosa: il nome mostrato viene dalla tabella, non da `locpri` (§4b).
- **[12 — stack](12-stack-e-framework.md)**: 38 KB gzipped di dati statici da incorporare nel bundle, più la scelta se tenere la tabella intera o la variante snella da 11 KB.
- **Ticket nuovo** — cosa fa il tool quando i due caselli stanno su rami non collegabili (§5): rifiuto strutturato, o risposta parziale sui segmenti che sa risolvere.
