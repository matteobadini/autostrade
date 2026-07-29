# Una città non è un estremo: il round-trip di disambiguazione è la via prevista

Quando l'utente nomina una città invece di un casello — «oggi devo andare a Milano» — il servizio
**rifiuta** con `casello_non_risolto` e consegna i candidati vicini, il modello chiede all'utente quale
intende, e richiama col nome esatto. Quel giro costa un rifiuto, una domanda e ~9 secondi, e **lo
accettiamo**: non è un difetto da eliminare, è il modo in cui una domanda sotto-specificata diventa
rispondibile. Una città nuda non è un estremo di tratta.

È la decisione meno intuitiva del percorso caldo, perché il costo è visibile e le due scorciatoie
sembrano gratuite. Lo sono entrambe solo finché non si guarda cosa comprano.

## Considered Options

**Un gruppo «Milano».** Il meccanismo dei gruppi è già generico — `risolviEstremo` itera su ogni chiave di
`tabella.gruppi` — quindi sarebbe stato **zero righe di codice**, solo un'entrata in
`tabella-caselli.json`. Ed è sbagliato: la tratta verso un gruppo è l'**unione** dei percorsi verso i
membri, e «Milano» sono 7 caselli su **cinque strade** — A01 (Milano Sud), A08 (Milano Nord), A07 (Milano
Ovest), A04 (Milano Est, Milano Ghisolfa, e Milano Tangenziale Nord Ovest sul ramo `R10`) e `SC1` (Milano
Viale Certosa). L'unione da Bologna verso tutti e sette è il sovra-riporto che
[ADR-0001](0001-sovra-riportare-e-accettabile-sotto-riportare-no.md) vieta **per nome** nelle sue
Consequences: *«restituire due autostrade intere invece di un tratto non è prudenza, è rumore»*. Un gruppo
esiste perché l'utente non sa ancora dove uscirà; chi va a Milano lo sa. Stessa forma, bisogni opposti.

**Avvertire il modello in anticipo, così che chieda prima di chiamare.** Una riga in `DESCRIZIONE_TOOL`
del tipo «una città non è un casello, chiedi quale uscita» toglierebbe il round-trip. Toglierebbe con esso
**l'elenco dei candidati**, che è l'unica cosa che rende la domanda rispondibile: il modello non ha la
tabella dei 683 caselli, quindi chiederebbe alla cieca e produrrebbe le opzioni dalla propria memoria —
ciò che la stessa `description` vieta due volte (*«NON rispondere a memoria»*, *«non dedurre nulla dai nomi
dei caselli»*). E l'utente che dice «Milano» in genere **non sa** se vuole Milano Sud o Milano Ghisolfa.
Nel giro registrato del 29/07 le quattro opzioni offerte venivano da `candidatiVicini`, non dal modello:
comportamento corretto, che una riga «chiedi prima» avrebbe rotto.

## Consequences

- **`casello_non_risolto` è il rifiuto più probabile del servizio**, non un caso di coda: su 40 nomi di
  città plausibili come destinazione, **20 non risolvono** e 5 non esistono sulla rete ASPI sotto quel
  nome. Più la città è grande, più è probabile che fallisca — Roma ha 4 caselli suffissati, Firenze 6,
  Bologna 12. La sezione «SE IL SERVIZIO RIFIUTA» della `description` deve quindi descrivere quel ramo
  come **percorso a due passi** e non come vicolo cieco, e vincolare il modello a usare **solo** i nomi
  presenti in `candidati`. Consegnato alla
  [26](https://github.com/matteobadini/autostrade/issues/26).
- **I ~9 secondi non sono il termine dominante** e non giustificano da soli un intervento: nel giro
  cronometrato sono 9 su 72, mentre 32 sono il tool-search del client
  ([28](https://github.com/matteobadini/autostrade/issues/28)).
- **Il modo silenzioso di fallire è il grave, non quello rumoroso.** «Milano» rifiuta ad alta voce e finisce
  bene; i 28 nomi nudi con fratelli suffissati risolvono senza rifiuto e senza domanda, e possono
  sotto-riportare. È aperto nella [29](https://github.com/matteobadini/autostrade/issues/29), e la sua
  soluzione probabile — rifiutare come `ambiguo` — **aggiunge** rifiuti dove questo ADR ne accetta uno:
  le due pressioni sono coerenti, non opposte, perché entrambe preferiscono una domanda a una scelta fatta
  al posto dell'utente.
- Il criterio per aggiungere un gruppo resta **uscite abituali di questo utente**, non «toponimo con più
  caselli». La voce **Gruppo** di `CONTEXT.md` non si estende e non si sdoppia.

Derivazione: [«Milano» non è un gruppo](https://github.com/matteobadini/autostrade/issues/27).
