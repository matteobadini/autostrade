# Conteggio dei gesti: dall'app chiusa alla risposta

> **Esito, 2026-07-28: il ticket è chiuso senza eseguire queste corse.** L'utente ha
> osservato che il **connettore resta acceso** — aggiunto da web, già attivo su
> mobile, usabile in una chat nuova — e ha dichiarato i secondi non interessanti.
> Con la riaccensione per conversazione esclusa, i gesti ricorrenti sono quelli di un
> normale messaggio in chat e il confronto non è più fra numeri vicini: la scelta del
> canale del [03](https://github.com/matteobadini/autostrade/issues/3) regge. Le celle qui sotto restano
> **vuote di proposito**, come protocollo pronto se un giorno servisse il numero
> esatto. Lettura dei fatti nell'`## Answer` del
> [ticket 15](https://github.com/matteobadini/autostrade/issues/15).

Scheda di raccolta per [Quanti gesti servono davvero](https://github.com/matteobadini/autostrade/issues/15).
È un ticket **task, HITL**: nessun agente può toccare il telefono, quindi qui c'è
tutto ciò che si poteva preparare senza — protocollo, definizioni, banco di prova
verificato, cronometro lato server — e restano da riempire i numeri.

Il ticket dice: *«Se i tocchi ricorrenti superano quelli di oggi, la risposta è un
verdetto sul canale e va riportata come tale, non ammorbidita.»* La scheda è fatta
per rendere quel verdetto **difficile da ammorbidire**: le celle sono numeri, non
impressioni.

## Cosa è già misurato, senza telefono

Rileggendo il log del [ticket 10](https://github.com/matteobadini/autostrade/issues/10) col
cronometro (`node cronometro.mjs ../campioni/esito-ui-mobile-2026-07-28.jsonl`),
la **sessione 4 è quella su iPhone** e dà il tratto macchina già fatto:

| tratto | misurato su iOS |
|---|---|
| primo contatto col server → `tool_chiamato` | **1,16 s** |
| primo contatto col server → card connessa | **3,83 s** |
| card connessa → tocco locale sul bottone | 1,83 s (gesto umano, non costo di sistema) |

Il primo evento della sessione è l'istante in cui Claude comincia a parlare col
server, cioè **subito dopo l'invio della domanda**: non l'apertura dell'app. Quindi
il tratto mancante è **apertura app → invio**, ed è l'unico che va cronometrato a mano.

**Conseguenza sul budget.** Il target delle Notes è ~10 s. Il lato macchina ne
consuma ~4 (e su un server vero, non su un tunnel ngrok verso un laptop, il [07](https://github.com/matteobadini/autostrade/issues/7)
ha misurato che il `fetch()` verso ASPI aggiunge 0,23 s mediani). Restano **~6 s**
per aprire l'app, aprire una conversazione nuova, scrivere e inviare. Se
l'apertura+scrittura non ci sta, il target va rinegoziato — ed è un fatto sul
canale, non un dettaglio di misura.

## Definizione di «gesto», da usare identica sui due lati

Il confronto vale solo se le due colonne si contano con lo stesso metro. Il numero
di titolo è **tocchi discreti + atti di input**, e le altre due colonne si annotano
a parte perché sono continue e non confrontabili una a una:

- **tocco discreto** — un tap che fa avanzare verso la risposta: icona dell'app,
  bottone, voce di menu, toggle, campo di testo, invio, «Allow».
- **atto di input** — scrivere o dettare la domanda conta **1**, indipendentemente
  dai caratteri. (Annota a parte i caratteri battuti: 40 caratteri sulla tastiera di
  un iPhone non sono un tap.)
- **scroll** — annotato a parte, non nel totale.
- **una-tantum vs ricorrente** — il «Always allow» della prima volta, e la
  registrazione del connettore da desktop, sono **una-tantum**: fuori dal totale.
  Nel confronto entrano **solo i ricorrenti**.

## Le quattro prove

Tre corse sul canale nuovo più una sulla baseline. **A** e **B** vanno di seguito,
a pochi minuti; **C** a qualche ora; **D** quando capita, sullo stesso telefono.

### A — corsa a freddo, conversazione nuova

App Claude **chiusa del tutto** (swipe via dall'app switcher, non in background).

| passo | tocchi | note |
|---|---|---|
| aprire l'app | | |
| arrivare a una conversazione nuova | | l'app riapre sull'ultima o su una nuova? |
| accendere il connettore (`+` → Connectors → toggle) | | **è servito?** ← la domanda del ticket |
| toccare il campo di testo | | serve, o la tastiera è già su? |
| scrivere/dettare la domanda | | atto di input = 1; caratteri: |
| inviare | | |
| prompt di autorizzazione | | **una-tantum** se «Always allow» |
| **totale ricorrenti** | | |
| **totale una-tantum** | | |

Cronometro: apertura app → **invio** = ______ s · apertura app → **risposta letta**
= ______ s (il tratto invio→card lo misura `cronometro.mjs`, non serve a mano)

### B — seconda conversazione nuova, subito dopo

Stessa app **già aperta** (è il caso reale: il telefono in mano al casello).
Serve a rispondere alla parte 2 del ticket — **il connettore va riabilitato a ogni
conversazione?** — separandola dalla persistenza fra sessioni.

| | risposta |
|---|---|
| il connettore era già acceso? | sì / no |
| tocchi ricorrenti | |
| apertura conversazione → risposta letta | ______ s |

### C — a qualche ora di distanza

Con il tunnel **rimasto su** (vedi «Trappola del tunnel»). Risponde a: il connettore
sopravvive alla chiusura dell'app / al passare del tempo?

| | risposta |
|---|---|
| il connettore era ancora presente in lista? | sì / no |
| era ancora **acceso**? | sì / no |
| tocchi ricorrenti | |

### D — baseline: la stessa domanda sul sito ASPI, dallo stesso telefono

Non fidarsi del «6-7 gesti» di charting: è una stima, e un verdetto misurato contro
una stima non regge. Dal browser **chiuso**, fino a leggere se la tratta abituale
(Bologna → Cesena Nord) è toccata da chiusure stanotte.

| | risposta |
|---|---|
| tocchi discreti + atti di input | |
| scroll | |
| secondi, browser chiuso → verdetto letto | |
| è stata trovata la risposta, o si è rinunciato? | |

## Come si esegue

```sh
cd .scratch/chiusure-a14/assets/prova-mcp-ui
node build.mjs && node server.mjs     # verificato il 2026-07-28: initialize risponde
```

In un secondo terminale, il tunnel — è il passo che espone una porta locale su
internet, quindi lo lancia una persona, non un agente:

```sh
ngrok http 3001        # oppure: cloudflared tunnel --url http://localhost:3001
```

Poi da **Claude web o desktop** (i connettori si aggiungono solo da lì):
`Settings > Connectors > Add custom connector`, URL `https://<tunnel>/mcp`, auth
**none**, e **preview URL disattivate** se il dialog le offre — vincolo scritto dal
[09](https://github.com/matteobadini/autostrade/issues/9). Nel dialog, **guarda se esiste la
sezione «Request headers»**: è il punto 6 della checklist del ticket, lasciato
aperto dal [10](https://github.com/matteobadini/autostrade/issues/10).

Sul telefono la domanda è *«mostra la card di prova»*. La card si connette **da
sola** e scrive il proprio contesto host su `esito.jsonl`: non serve toccare nulla
perché la corsa sia registrata.

A fine prove:

```sh
node cronometro.mjs          # timeline con i delta, una sezione per sessione
```

**Trappola del tunnel.** L'URL di ngrok cambia a ogni riavvio, e un URL nuovo
obbliga a **ri-registrare il connettore** — che è un costo una-tantum, ma se cade
fra **B** e **C** confonde «il connettore si è spento» con «il connettore non
esiste più perché l'ho cancellato io». Quindi: tunnel su e intoccato fra le corse,
oppure C si annota come non conclusiva. La corsa **B**, che è quella che risponde
alla domanda del ticket, sta invece dentro pochi minuti e non corre questo rischio.

**Igiene.** Il server è authless e il tunnel è pubblico finché è su: chiudilo
quando hai finito. `esito.jsonl` è gitignored; il log del ticket 10 è già al sicuro
in [`dati/campioni/esito-ui-mobile-2026-07-28.jsonl`](../../dati/campioni/esito-ui-mobile-2026-07-28.jsonl),
quindi il log vivo si può azzerare senza perdere nulla.
