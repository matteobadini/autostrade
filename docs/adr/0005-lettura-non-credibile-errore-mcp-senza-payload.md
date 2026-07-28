# Una lettura non credibile produce un errore MCP senza payload, non una lista vuota con un campo di stato

Quando una delle tre sentinelle scatta, il tool restituisce un **errore MCP privo di payload**. Non
restituisce mai una risposta di successo con `occorrenze: []` accompagnata da un campo tipo
`stato: "fonte_non_disponibile"` — che è l'opzione ovvia, ed è quella respinta.

La ragione è strutturale: quel design metterebbe nel payload **la stessa `occorrenze: []` che significa
«buona notizia»**, per poi chiedere al modello di non crederci — costruisce la trappola e poi domanda per
favore di non caderci. È già accettato che il modello possa **non invocare** il tool; può ignorare un
campo dentro il risultato con la stessa facilità. Con l'errore MCP i tre casi — *nessuna chiusura*,
*chiusure trovate*, *non posso leggere* — si separano **strutturalmente** e non per convenzione.

## Consequences

- **Tre sentinelle in OR**, non in AND, come impone
  [ADR-0001](0001-sovra-riportare-e-accettabile-sotto-riportare-no.md): `last-modified` **> 15 min**,
  conteggio eventi **< 20**, massimo `d_agg` **> 7 giorni**.
- Le soglie non sono arrotondamenti. **15 min** perché la `fetch()` di un Worker passa per la cache di
  Cloudflare e a filo dei 60 s scatterebbe su una copia legittima. **20 e non «metà di 387»** perché la
  sospensione stagionale dei cantieri è un motivo legittimo di crollo, e una soglia alta produrrebbe
  **muti d'agosto**. **7 giorni** perché quella sentinella deve cogliere solo il fossile riservito e
  sopravvivere a Ferragosto.
- **`d_agg` degrada, non accusa**: è un campo dedotto e non documentato dalla fonte, quindi se sparisse in
  OR ucciderebbe il servizio per sempre. Assente ⇒ *non disponibile*, **non** *violata*.
- L'errore porta **codice, valore osservato, soglia, e «riprovare non aiuta»**, perché a questa scala
  **l'utente in chat *è* il sistema di monitoraggio** e il testo dell'errore *è* la riga di log: i log di
  Workers nessuno li aprirà. Il numero grezzo è ciò che rende l'errore difficile da **edulcorare** tanto
  quanto l'errore MCP lo rende difficile da **ignorare**, ed è l'unico modo di distinguere «ASPI è giù» da
  «il nostro codice è rotto».
- **Una sola `GET`**: la `HEAD` preliminare apparteneva al mondo dello snapshot, che
  [ADR-0003](0003-il-feed-si-legge-a-ogni-domanda.md) ha eliminato.
- «Fonte spostata» **non ha una politica propria**: il caso insidioso — 200, JSON valido, **campi
  rinominati** — cade nella sentinella del conteggio, che è quindi anche il **rilevatore di deriva dello
  schema**.
- `core/` possiede i **tre predicati puri** e restituisce un verdetto strutturato; il guscio possiede I/O e
  prosa. Altrimenti i tre numeri più incerti del progetto finirebbero nella parte non testabile.
- Confidenza dichiarata: i 15 min poggiano su un fatto strutturale, **20 e 7 giorni sono congetture su 15
  ore di campione**, adottate «per partire» — da cui l'obbligo di **registrare i tre valori osservati a
  ogni invocazione**.

Misure: [Come il servizio si accorge che la fonte è rotta](../../.scratch/chiusure-a14/issues/11-fallimento-silenzioso.md).
