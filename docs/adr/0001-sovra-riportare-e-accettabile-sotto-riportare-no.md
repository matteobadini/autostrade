# Sovra-riportare è accettabile, sotto-riportare no

Il servizio risponde a «il mio viaggio in A14 è toccato da chiusure programmate?», e i suoi due errori
non sono simmetrici: segnalare una chiusura che non riguarda il viaggio costa all'utente trenta secondi
di lettura, mentre tacerne una che lo riguarda lo manda in autostrada dentro un cantiere. Decidiamo
quindi che **ogni dubbio si risolve allargando**, mai restringendo — e questa asimmetria, non l'eleganza
né la precisione, è il criterio che decide ogni caso limite del dominio.

Non è una linea guida generica: è la premessa da cui discendono per deduzione le decisioni registrate in
[ADR-0004](0004-aritmetica-in-core-prosa-al-modello.md),
[ADR-0005](0005-lettura-non-credibile-errore-mcp-senza-payload.md),
[ADR-0006](0006-adiacenza-ignota-e-cancello-di-validazione.md) e
[ADR-0003](0003-il-feed-si-legge-a-ogni-domanda.md). Quando una di quelle sembra troppo cauta, la
domanda giusta non è «si può ammorbidire?» ma «l'asimmetria è cambiata?».

## Consequences

- Un tratto chiuso si **allarga** fino ai caselli che lo contengono (~5 km), non si restringe alla
  chilometratura esatta.
- Le tre sentinelle di [ADR-0005](0005-lettura-non-credibile-errore-mcp-senza-payload.md) sono in **OR**
  e non in AND: un falso allarme costa un servizio muto per una domanda, cioè il costo che l'utente
  aveva *prima* di noi.
- Un sovra-riporto che **seppellisce** il segnale non è dello stesso tipo di uno che lo allarga, e resta
  vietato: restituire due autostrade intere invece di un tratto non è prudenza, è rumore.
- Il caso «nessuna chiusura» è il più frequente **e** il più pericoloso, perché è l'unico in cui non
  esiste testo della fonte da citare — vedi
  [ADR-0004](0004-aritmetica-in-core-prosa-al-modello.md).

Misura e derivazione: [Come rappresentiamo una chiusura programmata](../../.scratch/chiusure-a14/issues/04-modello-della-chiusura-programmata.md).
