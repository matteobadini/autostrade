# Quanta rete copriamo

Type: grilling
Status: resolved
Blocked by: 02

## Question

Il perimetro geografico del servizio: solo Bologna–Cesena, tutta l'A14, o tutta la rete di Autostrade per l'Italia.

La premessa fissata in charting è "genericità solo se gratuita": la coppia di caselli dell'utente è di fatto fissa, ma non c'è ragione di limitarsi se coprire di più non costa nulla. Questo ticket verifica se quella condizione è soddisfatta, ora che si sa come la fonte è organizzata.

Da chiudere:

- **Se la fonte espone i dati per tratta, per autostrada o per rete**, e quindi se coprire più dell'A14 comporta lavoro aggiuntivo reale (più richieste, più parsing, più normalizzazione di nomi di caselli) o è un effetto collaterale gratuito.
- **Il perimetro dichiarato nella spec**, e cosa succede a una domanda fuori perimetro: risposta esplicita "non copro questa tratta" oppure tentativo silenzioso. La prima è preferibile — un silenzio ambiguo su un'informazione operativa è un difetto.
- **Il default.** Se il servizio ha una tratta preimpostata, e se sì come viene espressa e sovrascritta.

## Nota da 04 (modello della chiusura)

Aggiunta risolvendo [Come rappresentiamo una chiusura programmata](04-modello-della-chiusura-programmata.md), che ha spostato il baricentro di questo ticket. Tre cose:

1. **Il multi-ramo non è più opzionale.** La tratta è una lista di segmenti `(ramo, km_da, km_a)`, e la tratta abituale dell'utente tocca **due strade**: Arcoveggio è un casello dell'**A13** (`345`), non dell'A14. Quindi il perimetro minimo non è "l'A14".
2. **La domanda "quanta rete" è diventata "quanto estendere la tabella caselli".** Il filtro sul feed resta gratis come il 02 aveva accertato, ma il modello richiede una tabella casello→`(ramo, km)` più l'adiacenza fra rami, e **quella non è gratis**: nessun dataset ASPI la regala, va derivata e in parte corretta a mano. È l'unico costo che scala con la copertura. Vedi [Costruire la tabella dei caselli, dei rami e dei gruppi](13-tabella-caselli.md), che questo ticket blocca.
3. **Il default è già deciso, il perimetro no.** Il 04 ha fissato `da: "Bologna"` (gruppo) → `a: "Cesena Nord"`, con la direzione derivata dall'ordine. Il terzo punto di questo ticket è quindi chiuso; restano il perimetro e il comportamento fuori perimetro.

## Answer

Il ticket è stato risolto da una **scoperta che ne ha cambiato la domanda**: la tabella caselli non va costruita, ASPI la pubblica. Il perimetro è quindi **tutta la rete su cui ASPI pubblica chiusure**, e fuori perimetro il servizio **risponde parzialmente dichiarando dove smette di vedere**.

### 1. Il quinto endpoint: `caselli.json`

`https://viabilita.autostrade.it/json/caselli.json` — verificato con `curl` il 27/07/2026: **HTTP 200, `application/json`, 707 789 byte, nessuna autenticazione**, `last-modified` dello stesso giorno. Non era fra i quattro endpoint trovati dal [02](02-cosa-pubblica-autostrade.md). Campione in [`campioni/caselli-2026-07-27.json`](../assets/campioni/caselli-2026-07-27.json).

**641 record, e tutti e 641 hanno `c_str` e `n_prg_km` popolati.** Più `c_ram` e `n_prg_ram` per il multi-ramo, un flag `aspi: S/N` (334 `S`, 307 `N`), e `c_unv_pnt` come chiave — la stessa già usata ovunque nel modello.

Il caso di prova è quello peggiore che avevamo:

```
1021  Bologna Borgo Panigale   A14   km 4.8    aspi:S
 297  Bologna San Lazzaro      A14   km 22.2   aspi:S
  59  Cesena Nord              A14   km 93.6   aspi:S
 345  Bologna Arcoveggio       A13   km 0.6    aspi:S
```

**Arcoveggio ha una chilometrica ufficiale.** Il [04 §3](04-modello-della-chiusura-programmata.md) aveva concluso «Arcoveggio non ha km in nessun dataset ASPI, va fissato a mano» e aveva scelto di sovra-coprire lo spur A13 come `km 0.0 → 3.0`. Era una conclusione corretta sui dati allora noti e **ora è superata**: A13 km 0.6, dato di prima parte. Vedi la nota di correzione in coda al 04.

Cade con essa tutta l'aritmetica del costo su cui il ticket era impostato: niente derivazione dai feed cantieri, niente spread di ±5 km fra osservazioni ripetute, niente 200-300 righe da verificare a occhio per estendere alla rete. **Un file in più, un join su `c_unv_pnt`, fine** — e il costo non scala con la copertura.

### 2. Il perimetro: tutte le strade presenti nel feed chiusure

Poiché la tabella è gratis e il filtro sul feed lo era già, **non c'è più nessuna ragione di limitarsi all'A14**. Il perimetro dichiarato è **l'insieme delle strade su cui `previsioni.json` pubblica eventi**: 21 nello snapshot — `A01 A04 A05 A07 A08 A09 A10 A11 A12 A13 A14 A16 A23 A26 A27 A30 A56 S16 SC1 SS9 T06`.

Questo è il perimetro *interessante* e non solo quello *possibile*: l'utente ha dichiarato Milano e Roma fra le destinazioni ricorrenti, ed entrambe sono **A1** — la strada con più cantieri di tutto il feed (73 eventi nello snapshot, contro i 38 dell'A14). Il perimetro esteso non è genericità speculativa: copre due dei tre viaggi extra-pendolari dichiarati.

**Il confine è il feed, non il flag `aspi`.** Misurato: 3 strade compaiono negli eventi senza essere marcate `aspi: S` in tabella (`A05`, `S16`, `SS9`), e 1 è marcata `S` ma non compare nel feed (`SP3`). Il flag è un indizio utile per spiegare *perché* qualcosa è fuori, non la definizione di dentro/fuori. La regola operativa è: **se una strada compare nel feed chiusure, è coperta; altrimenti no** — determinabile a runtime, senza lista cablata che invecchia.

### 3. Fuori perimetro: risposta parziale con confine dichiarato

Decisione dell'utente, su una tratta reale: Bologna→Trentino è A1 fino a Modena (coperta) e poi **A22 del Brennero, che non è ASPI** — concessionaria diversa, feed diverso, assente da `previsioni.json`.

Il servizio **non rifiuta in blocco**: risponde sul tratto che conosce e **dichiara esplicitamente dove smette di vedere** («copro fino all'Allacciamento A1/A22 di Modena, oltre non ho dati»). Due ragioni:

- Il pezzo coperto è quello che conta di più — sul viaggio verso nord l'A1 è la strada più densa di cantieri del feed. Rifiutare butterebbe l'informazione utile insieme a quella mancante.
- È la stessa direzione d'errore scelta tre volte nel 04: **sovra-avvisare sì, sotto-avvisare mai.**

Il vincolo che rende la scelta accettabile, e che va nella spec come requisito duro: **un "nessuna chiusura prevista" non deve mai poter uscire non qualificato su una tratta parzialmente coperta.** La copertura parziale è un fatto strutturato nell'involucro della risposta, non una frase che l'LLM può decidere di non riportare — stessa logica delle sentinelle del [11](11-fallimento-silenzioso.md), e il [08](08-forma-della-risposta.md) dovrà renderla visibile.

### 4. Il limite onesto: la tabella copre i caselli, non gli allacciamenti

Misurato sullo snapshot, e va scritto perché il [13](13-tabella-caselli.md) ci inciampa: dei **185 caselli referenziati da `previsioni.json`, 43 non sono in `caselli.json`**. Fra questi ci sono `296` (Allacciamento A13/A14) e `605` (Allacciamento A16/A14). La tabella contiene solo **4 record con "Allacciamento" nel nome**.

`caselli.json` è un'anagrafica di **stazioni di esazione** — i punti dove si entra e si esce, cioè esattamente quelli che l'utente nomina — non di **nodi della rete**. Quindi:

- La metà **casello** del problema è risolta al 100% e gratis, per tutta la rete.
- La metà **adiacenza fra rami** — dove l'A14 incontra l'A13, dove l'A1 incontra l'A22 — resta da costruire con il metodo del 04: i `locpri`/`locsec` di `previsioni.json`, che per `296` davano km 14.4. È un grafo piccolo: **41 coppie `(strada, ramo)` ASPI**, e servono solo gli allacciamenti fra rami effettivamente attraversabili.

Questo è l'unico residuo di lavoro non gratuito, ed è **costante rispetto alla copertura scelta** (un grafo di 41 nodi lo si fa una volta), non proporzionale. Resta nel 13, che va riscritto di conseguenza.

### 5. Cosa questo fissa per i ticket a valle

- **[13 — tabella caselli](13-tabella-caselli.md)**: premessa svuotata per metà. Non è più «derivare e correggere a mano una tabella casello→(ramo, km)» ma «joinare `caselli.json` + costruire il grafo di adiacenza dei rami + definire i gruppi/alias». Riscritto.
- **[08 — forma della risposta](08-forma-della-risposta.md)**: eredita un requisito nuovo — la copertura parziale va resa visibile, non affidata alla prosa del modello.
- **[11 — fallimento silenzioso](11-fallimento-silenzioso.md)**: `caselli.json` è una **quinta dipendenza di rete**, con un proprio `last-modified`. Se sparisce, la risoluzione dei nomi muore prima del filtro. Rientra nella politica di quel ticket.
- **[04](04-modello-della-chiusura-programmata.md) §3**: corretto in coda — Arcoveggio non è più un caso a mano, e lo spur `A13 0.0→3.0` non è più necessario.
- **Descrizione del tool MCP** (fog): guadagna un elemento — il tool deve poter dire «tratta fuori perimetro» e «parzialmente coperta» in modo strutturato.
