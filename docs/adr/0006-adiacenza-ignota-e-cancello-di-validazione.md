# Adiacenza ignota ⇒ errore, e il cancello di validazione scarta di proposito archi utili

Il grafo di adiacenza fra rami copre il **75,4 %** delle coppie ordinate di caselli. Sul residuo — 65
caselli su 12 isole, più il fuori perimetro — il tool restituisce un **errore MCP senza payload**, terzo
caso della tassonomia di [ADR-0005](0005-lettura-non-credibile-errore-mcp-senza-payload.md): non una
risposta parziale sui segmenti che sa collegare, e non una variante di copertura parziale. La differenza
con quest'ultima è una sola, e basta: la copertura parziale porta *un risultato* qualificato, l'adiacenza
ignota non ne ha nessuno da portare.

Il pezzo che un agente cercherà di «sistemare» è il **cancello di validazione a 2,0 km**, che scarta archi
derivati da OpenStreetMap quando le ancore divergono troppo — e che ha scartato **l'arco di Milano da 34
punti di copertura** (dispersione 2,83 km). Rifiutarlo è il comportamento corretto, non una limitazione:
lì l'A4 corre accanto ai propri rami di tangenziale, tutti `ref=A4` in OSM, e accettare l'arco vorrebbe
dire **scommettere su quale ramo sia l'innesto** — sbagliando, un **sotto-riporto** silenzioso, che
[ADR-0001](0001-sovra-riportare-e-accettabile-sotto-riportare-no.md) vieta. Il costo di ogni rifiuto è
un'adiacenza ignota, che il servizio sa già dichiarare.

## Consequences

- Il cancello ha funzionato in **entrambe** le direzioni, e questo è ciò che lo rende affidabile:
  accettati due archi utili con dispersione **0,42–0,90 km**, respinti Milano (2,83) e Napoli. **Nessun
  arco cade fra 0,9 e 2,0**, quindi la soglia **non è un parametro delicato** e ritoccarla non compra
  copertura.
- Il limite di OSM è il **rilevamento, non la precisione**: un innesto si riconosce da un grappolo di
  rampe che tocca ≥2 `ref` **distinti**, quindi gli innesti fra rami **della stessa strada** non vengono
  mai proposti — invisibili, non scartati. È la forma di 8 delle 12 isole residue e **non si chiude con
  altro lavoro AFK**.
- La cifra aggregata inganna in senso favorevole: il 75,4 % è quasi il 100 % delle coppie che verranno
  chieste davvero. La componente grande (422 caselli, 41 rami) contiene la tratta abituale,
  Bologna→Firenze, Bologna→Venezia, Cesena→Torino.
- Il grafo è un **asset versionato** con la copertura e le componenti residue **scritte dentro come
  numeri**, così il confine è ispezionabile e non implicito.
- `kpi/tdp` **non è statico** come si era creduto: gli allacciamenti sì, ma la chilometratura si sposta (6
  nodi su 71, fino a 0,8 km). Va riscaricato insieme alla tabella, e la versione registrata.
- L'estensione di un tratto chiuso **non si ricava dalla coppia di caselli**, verificato due volte: si
  orienta `kmrel` con `c_dir`. E i toponimi si leggono da **`t_des_ram`**, non da `t_des_str`, che su una
  diramazione nomina l'autostrada madre e dà la risposta **invertita**.

Misure: [Cosa risponde il tool su una tratta che non sa collegare](../../.scratch/chiusure-a14/issues/14-tratte-non-collegabili.md),
[Costruire il grafo di adiacenza](../../.scratch/chiusure-a14/issues/16-costruire-grafo-adiacenza.md).
