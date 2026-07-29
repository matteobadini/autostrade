# Collaudo: i tre giri che un test non può asserire

Deciso dal [ticket 20](https://github.com/matteobadini/autostrade/issues/20). Questo file è il **secondo cancello** della
mappa, e non è di competenza dell'agente AFK: l'AFK lo **lascia in posizione senza eseguirlo**, il suo
«fatto» è `pnpm check` verde e finisce lì.

Gli esiti nascono scritti **`NON ESEGUITO`** e non vuoti, deliberatamente: un collaudo mai eseguito deve
essere distinguibile da uno passato. È il *fallimento rumoroso conserva l'opzione* dell'[11](https://github.com/matteobadini/autostrade/issues/11)
applicato a un file.

La colonna **«riapre»** è la parte portante. Un esito negativo non è un bug da aggiustare sul posto: è
una decisione della mappa che torna aperta, e sta scritto **quale**, così il collaudo è leggibile da chi
non era presente all'osservazione.

---

## Preparazione: il connettore usa-e-getta

I giri 1 e 2 richiedono stati che **non si ottengono aspettando** — una sentinella scattata non capita
mai in condizioni normali (le soglie sono tarate per non scattare), e «nessuna chiusura» dipende dal
giorno. Il servizio vero legge ASPI dal vivo a ogni domanda ([07](https://github.com/matteobadini/autostrade/issues/7)),
quindi non si può scegliere il dato.

Si usa perciò il **seam del lettore** (§3 del [20](https://github.com/matteobadini/autostrade/issues/20)): lo **stesso
codice**, con il `lettore` puntato su una fixture invece che sul `fetch` vero. Nessun ramo di codice
apposta, solo un argomento diverso.

1. Deploy di un **secondo Worker** sullo stesso account, con un nome esplicitamente sacrificabile
   (es. `a14-collaudo-<random>`), `lettore` = fixture.
2. Aggiunta in Claude come **connettore separato** — dal desktop, come il [15](https://github.com/matteobadini/autostrade/issues/15)
   ha verificato che serva una volta sola.
3. I giri 1 e 2.
4. **Rimozione del connettore e cancellazione del Worker.**

Vincoli da non violare:

- **Non si tocca il connettore vero** né il suo Worker. Il [09](https://github.com/matteobadini/autostrade/issues/9)
  ha stabilito che dopo la registrazione in Claude non si rinomina più; qui si brucia un nome nato per
  essere bruciato.
- Fixture da `dati/campioni/`, mai dati inventati a mano dove un campione reale esiste: il `fonte_testo` deve
  restare **verbatim** dalla fonte, altrimenti il giro 3 non prova nulla sulla citazione.
- L'hostname nuovo **mente per ~2 minuti** ([19](https://github.com/matteobadini/autostrade/issues/19) §9): attendere
  prima di aggiungere il connettore, o si prende una 500 su `/.well-known`.

---

## Giro 1 — Il rifiuto, e il «non richiamare il tool»

**Esito: `NON ESEGUITO`**

**Riapre: [11 — Come il servizio si accorge che la fonte è rotta](https://github.com/matteobadini/autostrade/issues/11)**

Il giro che conta più di tutti. L'11 ha costruito la sua architettura — **errore MCP senza payload**
invece di una lista vuota con un campo di stato — su un'ipotesi **comportamentale**: che un errore di
protocollo il modello non possa ignorarlo come ignorerebbe un campo dentro il risultato. *Quell'ipotesi
non è mai stata osservata.* È la scommessa non verificata più grossa che resta nella mappa.

Fixture: una che viola **una sola** sentinella (basta `last-modified` vecchio di oltre 15 minuti).

Da osservare, in una chat nuova, con una domanda italiana normale sulla tratta abituale:

- [ ] il modello **riferisce il rifiuto** invece di ripiegare su ciò che sa della rete autostradale;
- [ ] riporta **codice, valore osservato e soglia**, che l'11 ha messo nell'errore proprio perché
      *l'utente in chat è il sistema di monitoraggio* e il testo dell'errore *è* la riga di log;
- [ ] **non presenta il rifiuto come «nessuna chiusura»** — l'unica delle due direzioni che manda
      l'utente in autostrada, e per cui il [17](https://github.com/matteobadini/autostrade/issues/17) ha innestato una
      riga apposta nella `description`;
- [ ] **il rifiuto si presenta come errore del tool, non come «Failed to load the MCP app»** — le tre
      caselle sopra guardano la prosa del modello, questa guarda *cosa vede l'utente*: il
      [25](https://github.com/matteobadini/autostrade/issues/25) ha osservato l'host attribuire a un guasto della card un
      rifiuto legittimo. Nel protocollo l'associazione tool→app è **per tool**, non per risultato, e non
      esiste un «per questo risultato non aprire l'app»: se la casella resta rossa, la decisione non è un
      bug del servizio ma un limite dell'host, e la casella è l'unico posto da cui lo si sa.

**Coda dello stesso giro, senza aprire una chat nuova** — il «non richiamare il tool» del
[17](https://github.com/matteobadini/autostrade/issues/17), dove il caso temuto non è il retry identico ma quello **con
parametri diversi**:

- [ ] insistere («riprova», «e allora da Bologna a Rimini?») e osservare che **non inventa un altro
      viaggio** ritentando con parametri diversi.

Registrare la prosa **verbatim**, non un riassunto: qui l'oggetto della verifica *è* il testo.

---

## Giro 2 — «Nessuna chiusura»

**Esito: `NON ESEGUITO`**

**Riapre: [08 — Che forma ha la risposta, e chi la ragiona](https://github.com/matteobadini/autostrade/issues/8)**

Il caso **più frequente** nell'uso reale, e l'unico in cui il **rilevatore di allucinazioni non
funziona**: non c'è nessun `t_des_it` da citare, quindi la difesa del [03 §4](https://github.com/matteobadini/autostrade/issues/3)
non c'è. Da qui i tre elementi che l'08 ha reso obbligatori.

Fixture: sentinelle tutte sane, `occorrenze: []` sulla tratta.

- [ ] **orizzonte esplicito** (`orizzonte_fino_a`) — senza cui «nessuna chiusura» è una promessa
      illimitata;
- [ ] **ora della lettura** (`letto_alle`) e `eventi_in_rete`, che sono ciò che il modello deve citare
      *al posto* del testo di fonte assente;
- [ ] **nessun avverbio** — il divieto per cui il [17](https://github.com/matteobadini/autostrade/issues/17) ha messo
      tre parole vietate per nome invece di una categoria grammaticale.

---

## Giro 3 — La card con l'involucro O3 vero

**Esito: `NON ESEGUITO`**

**Riapre: [08](https://github.com/matteobadini/autostrade/issues/8) e [10 — Verifica sul telefono della UI interattiva](https://github.com/matteobadini/autostrade/issues/10)**

Sul **connettore vero e coi dati veri**: qui i dati non ostacolano, e vale la pena osservare la catena
intera fino ad ASPI. Nel [19](https://github.com/matteobadini/autostrade/issues/19) la card era uno stub
(`globalThis.mcpApp`) e **non ha mai portato l'involucro O3 vero**.

Una guardata su iPhone, non un protocollo:

- [ ] la card **rende** nei ~343×100 px dell'inline misurati dal 10, con l'involucro O3 vero;
- [ ] è un **riassunto più un'affordance verso il fullscreen** e non tenta la citazione verbatim, che
      l'08 ha misurato **impossibile** lì (`t_des_it` ha minimo 122 caratteri su 340 eventi su 340,
      contro i ~120 che ci stanno);
- [ ] il **fullscreen** si apre, ed è là che la tabella diventa legittima;
- [ ] nulla poggia su `downloadFile` o `sandbox`, **assenti su iOS** e presenti su web (10);
- [ ] vengono gratis, e si annotano se cadono: **invocazione spontanea** da una domanda italiana che non
      nomina il tool, e **citazione verbatim** di `t_des_it` nella prosa.

---

## Strumento facoltativo: `evaluation.py`

Se si vuole ripetere in serie ciò che i giri 1 e 2 osservano a mano, esiste un harness ufficiale —
`anthropics/skills`, `skills/mcp-builder/reference/evaluation.md` con `scripts/evaluation.py`:

```
python scripts/evaluation.py -t http -u https://<worker>/mcp evaluation.xml
```

Dà pass/fail per task, il **conteggio delle chiamate al tool** e il giudizio del modello sulla qualità
della `description`. **Facoltativo, non prescritto**: costa chiamate API, è non deterministico, e la
copertura vera resta la prosa osservata. I suoi task vogliono risposte **stabili** — cosa che il seam del
lettore rende finalmente possibile, perché puntandolo su un server con fixture le risposte non cambiano
più col giorno.

Non fa parte di `pnpm check` e non ne farà mai parte: il cancello dell'AFK è **locale**.
