# Il feed si legge a ogni domanda: nessuno snapshot, nessun cron, nessuno storage

Il servizio scarica `viabilita.autostrade.it/json/previsioni.json` **a ogni invocazione del tool** e non
tiene alcuna copia persistente: nessun cron, nessun KV, nessun D1, nessun R2. Sembra la scelta ingenua —
un'infrastruttura senza cache che rilegge 80 KB per rispondere a otto domande al mese — e un agente che
la vede vorrà «ottimizzarla». **Non è una decisione di costo: è una decisione di correttezza**, e la
premessa opposta è stata misurata e smentita.

L'idea che «se la fonte cambia una volta al giorno basta uno snapshot notturno» è falsa perché il numero
che conta non è la cadenza dei cambi ma il **preavviso** pubblicazione→inizio: minimo osservato **9,0
ore**, e **21 chiusure su 340 pubblicate a meno di 24 ore** dall'inizio. Uno snapshot notturno è quindi
nel suo caso peggiore esattamente quando serve, e risulta sbagliato o muto sul **18 % degli eventi
imminenti** (6 su 32 su A14/A13) — cioè fa **sotto-riportare**, che
[ADR-0001](0001-sovra-riportare-e-accettabile-sotto-riportare-no.md) vieta.

## Consequences

- Non c'è nulla da pagare in cambio: Cloudflare Workers **non addebita l'attesa su `fetch()`**, e la
  latenza misurata è **0,23 s** mediana — il 3-10 % di un'attesa già dominata dai 2-8 s del modello.
- La `fetch()` va agganciata alla **chiamata del tool**, non all'handshake: l'host apre sette
  `initialize` per conversazione, e agganciarla lì moltiplicherebbe in silenzio le letture verso ASPI.
- Quando la fonte è giù il servizio **dichiara di non poter leggere e non risponde nel merito** — vedi
  [ADR-0005](0005-lettura-non-credibile-errore-mcp-senza-payload.md). Non esiste dato di riserva: un
  valore scaduto **non** viene servito.
- Esiste una cache da 60 s in una **variabile module-global**. È una micro-ottimizzazione che a questa
  frequenza d'uso colpisce raramente, **non è parte portante**, e i fallimenti non vi entrano mai.
- Principio da ricordare prima di proporre uno snapshot: *istantaneo ⇒ pre-caricato ⇒ stantio fino al
  periodo di caricamento*, senza scappatoie. Inseguire la fonte a 60 s **starebbe** nel free tier, ed è
  stato scartato perché uno snapshot a 60 s è **più stantio dell'on-demand, non più fresco**.

Misure: [Quando leggiamo la fonte](../../.scratch/chiusure-a14/issues/07-freschezza-dei-dati.md),
[`assets/freschezza-dei-dati.md`](../../.scratch/chiusure-a14/assets/freschezza-dei-dati.md).
