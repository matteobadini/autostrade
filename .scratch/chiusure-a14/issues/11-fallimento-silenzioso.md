# Come il servizio si accorge che la fonte è rotta, e cosa risponde

Type: grilling
Status: resolved
Blocked by: 07

## Question

Graduato dalla fog **Fallimento silenzioso** dopo [02 — Cosa pubblica davvero Autostrade](02-cosa-pubblica-autostrade.md), che ha reso il problema preciso: il feed può restituire **zero eventi restando sintatticamente valido**, e un "nessuna chiusura prevista" falso è peggio di un errore — l'utente parte tranquillo e trova l'autostrada chiusa.

Il *meccanismo* di rilevamento non è più una domanda aperta: il ticket 02 ha verificato due sentinelle che la fonte regala gratis.

- **`Last-Modified` avanza ogni 60 secondi esatti anche a contenuto invariato** → segnale di liveness indipendente dai dati. Se è vecchio di ore, la pipeline ASPI è ferma.
- **Il conteggio totale degli eventi di rete** (387 nello snapshot di riferimento) → un totale a zero o crollato di un ordine di grandezza è un allarme, ed è indipendente dal filtro sull'A14 (che può legittimamente dare zero risultati).

Entrambe si leggono con una `HEAD`/`GET` che costa quasi nulla.

Resta da decidere la **politica**, e dipende dalla strategia di freschezza scelta in [07](07-freschezza-dei-dati.md):

- **Quali soglie.** Quanto vecchio deve essere `Last-Modified` per far scattare l'allarme? Quanto in basso deve andare il conteggio? Vanno fissate come numeri nella spec, non lasciate al giudizio di chi implementa.
- **Distinguere i tre casi.** "Zero chiusure sulla tua tratta" (buona notizia), "non riesco a leggere la fonte" (guasto), "ho letto ma i dati non sono credibili" (guasto silenzioso). Sono tre risposte diverse e il servizio deve saperle separare.
- **Chi comunica il dubbio.** Se il canale è un LLM (ticket 01/03), il servizio può restituire un campo di stato e lasciare che il modello lo verbalizzi — ma allora bisogna impedire che il modello lo ignori o lo edulcori. Il fallback è che il servizio stesso rifiuti di rispondere.
- **Se serve un dato di riserva.** Con uno snapshot (esito possibile di 07) si può servire l'ultimo dato buono dichiarandone l'età; con il fetch-on-demand no. La scelta di 07 decide se questa opzione esiste.
- **Il caso "fonte spostata".** Il ticket 02 valuta a probabilità *media* che l'URL cambi, essendo un dettaglio implementativo del sito e non un contratto pubblico. Un 404 è rumoroso e facile; va solo deciso che non degradi mai in "nessuna chiusura".

## Answer

Risolto in grilling il 28/07/2026. La politica è **rifiutare di rispondere, rumorosamente e con i numeri
in mano** — non «rispondere con un avvertimento».

### 1. Forma del fallimento: errore MCP, mai un payload

Quando una sentinella scatta, il tool restituisce un **errore MCP** (`isError`), senza payload di dati.
Non restituisce **mai** `occorrenze: []` accompagnato da un campo di stato.

Questa è la decisione portante, e non è estetica. L'alternativa scartata — risultato normale con
`stato: "fonte_non_credibile"` — mette nel payload **la stessa lista vuota che significa «buona
notizia»** e poi chiede al modello di non crederci: costruisce la trappola e domanda per favore di non
caderci. Il [03](03-canale-primario.md) ha già accettato come rischio noto che il modello possa **non
invocare** il tool; un modello che ignora un tool può ignorare altrettanto bene un campo dentro il
risultato. È la stessa asimmetria che ha deciso il [09](09-superficie-pubblica-e-auth.md): *il
fallimento rumoroso conserva l'opzione, quello silenzioso la distrugge.*

Sotto questa forma, i **tre casi** che il ticket chiedeva di separare si separano **strutturalmente**,
non per convenzione: «zero chiusure sulla tua tratta» è l'unico dei tre che esce come risultato.

Prezzo accettato: si perde la risposta parziale («non so leggere ora, ma ieri sera non c'era nulla»).
Il [07](07-freschezza-dei-dati.md) l'aveva già eliminata (nessuno snapshot, nessuno storage), quindi il
prezzo era in gran parte già pagato.

### 2. Le tre sentinelle, in OR

Tutte e tre valutate; **una qualsiasi che scatta basta** a produrre l'errore.

L'OR — non l'AND — è imposto dal principio del [04](04-modello-della-chiusura-programmata.md):
*sovra-riportare è l'errore accettabile, sotto-riportare no.* Un falso allarme costa un servizio muto
per una domanda, con l'utente che ripiega sul sito ASPI — cioè esattamente il costo che aveva prima di
noi. Un falso negativo lo manda in autostrada. I due errori non sono commensurabili.

Le tre non sono ridondanti: coprono guasti disgiunti.

| Sentinella | Soglia | Guasto che coglie da sola |
|---|---|---|
| Età di `last-modified` | **> 15 minuti** | CDN o pipeline ASPI ferma |
| Conteggio eventi di rete | **< 20** | pipeline viva che pubblica il vuoto; **e deriva dello schema** |
| Massimo `d_agg` nel feed | **> 7 giorni** | feed fossile riservito, invisibile alle altre due |

**`d_agg` degrada, non accusa.** È un campo **dedotto e non documentato** (asset freschezza §7:
inferenza da 727 valori coerenti, non una garanzia della fonte). Se un giorno sparisse o cambiasse
semantica, in OR farebbe scattare l'allarme **per sempre** — servizio morto in permanenza per un campo
che non ci ha mai promesso niente. Quindi: `d_agg` mancante o non parsabile su tutti gli eventi ⇒
sentinella **non disponibile**, non violata. Presente ⇒ vale in pieno.

### 3. Perché i numeri stanno dove stanno

**15 minuti.** Cadenza misurata di `last-modified`: 60 s esatti. Quindici minuti sono 15 cicli mancati.
La soglia non può stare a filo dei 60 s perché **il `fetch()` di un Worker passa per la cache di
Cloudflare** secondo il `Cache-Control` dell'origine: possiamo ricevere legittimamente una copia con
`last-modified` già vecchio di decine di secondi. Confronto contro l'orologio del Worker — è così che è
stata fatta la misura di riferimento nell'asset (`last-modified` 49 s prima della richiesta).

**20 eventi, non «metà di 387».** Il regime osservato è 340-387, ma poggia su **un solo campione di
15 ore a fine luglio**, e la **sospensione stagionale dei cantieri** (esodo, ponti) è un motivo
legittimo perché il conteggio crolli. Una soglia a metà del regime produrrebbe muti d'agosto. Venti
eventi su ~3.000 km e 21 strade non è «quest'anno si lavora poco»: è la pipeline che pubblica il vuoto.
Lo zero è incluso e certo.

**7 giorni.** Volutamente larghissimo contro i ~2 minuti osservati, perché questa sentinella **non deve
cogliere i guasti rapidi** — li prendono le altre due — ma deve sopravvivere al caso legittimo peggiore:
un ponte lungo o Ferragosto in cui per quattro o cinque giorni nessuno aggiorna niente. Ha un rinforzo
strutturale: l'orizzonte del feed è ~12 giorni, quindi un feed congelato oltre quella soglia vede
**scadere il proprio contenuto** e fa scattare la sentinella del conteggio da sé. Le due si coprono a
vicenda nella zona di mezzo.

**Confidenza dichiarata, e obbligo di misura.** I 15 minuti poggiano su un fatto strutturale (la
cadenza a 60 s) e sono la soglia di cui fidarsi. **20 e 7 giorni sono congetture ancorate a 15 ore di
campione**, adottate «per partire». Perciò la spec impone che ogni invocazione **registri i tre valori
osservati** — non per monitoraggio, che a ~8 domande al mese non esisterà, ma perché dopo una stagione
i due numeri incerti si correggano con dati invece che con un'altra congettura.

### 4. Il testo dell'errore porta i numeri grezzi

Perché a questa scala **l'utente in chat *è* il sistema di monitoraggio**, e il testo dell'errore *è*
la riga di log. I log di Workers esistono e nessuno li aprirà mai: quella è l'unica superficie di
diagnosi che verrà davvero letta. È il completamento di ciò che il [09](09-superficie-pubblica-e-auth.md)
ha comprato — diagnosticabilità invece di prevenzione.

L'errore contiene quindi: **codice macchina**, **sentinella violata**, **valore osservato**, **soglia**,
e la riga **«riprovare non aiuta»**. In sostanza: *«Non posso rispondere: il feed di ASPI risulta fermo
da 3 h 41 min (ultimo aggiornamento 08:12, soglia 15 min). Riprovare non aiuta.»*

Tre ragioni:

1. **Distingue «ASPI è giù» da «il nostro codice è rotto»** — l'unica diagnosi che conta, e che una
   frase generica rende impossibile.
2. **Il numero grezzo resiste alla parafrasi.** Stessa leva della citazione verbatim di `t_des_it`: un
   modello che riscrive una frase tende comunque a riportare una cifra. Il numero è ciò che rende
   l'errore difficile da **edulcorare**, tanto quanto §1 lo rende difficile da **ignorare**.
3. **«Riprovare non aiuta» è portante**, non cortesia: le tre condizioni persistono per minuti od ore, e
   senza quella riga il modello può entrare in un giro di ritentativi e trasformare un guasto rumoroso
   in un'attesa muta.

Prezzo accettato: rumore tecnico in un canale di consumo. Capita **solo quando il servizio è rotto**, e
in quel momento sapere *cosa* è rotto vale più dell'eleganza. Il multi-utente, dove questo prezzo
cambierebbe segno, è fuori scope sulla mappa.

### 5. Conseguenze derivate

- **Una sola `GET`, nessuna `HEAD` preliminare.** La `HEAD` da 0 byte proposta dal
  [02](02-cosa-pubblica-autostrade.md) apparteneva al mondo dello snapshot. Sotto il fetch-on-demand del
  [07](07-freschezza-dei-dati.md) le tre sentinelle si leggono **sulla risposta che stiamo già
  scaricando**; una `HEAD` in più raddoppierebbe i round-trip per informazione già in mano.
- **«Fonte spostata» non ha bisogno di politica propria.** Non-200 ⇒ errore. 200 con HTML al posto del
  JSON ⇒ parse fallito ⇒ errore. E il caso insidioso — **200, JSON valido, campi rinominati** — produce
  zero eventi dopo il parse, quindi lo prende la sentinella del conteggio. *Il conteggio è anche il
  rilevatore di deriva dello schema*, ruolo in più rispetto a quello per cui era stato scelto.
- **I fallimenti non entrano nella cache module-global.** Solo una lettura riuscita **e credibile** viene
  memorizzata: un errore in cache prolungherebbe l'outage oltre la sua fine, e a 0,23 s di latenza non
  c'è nulla da risparmiare. Corollario coerente col 07: cache scaduta + fetch fallito ⇒ il valore scaduto
  **non** viene servito. È il dato di riserva che il 07 ha escluso.

### 6. Confine `core/` / guscio

- **`core/` possiede tutti e tre i predicati**, come funzioni pure, e restituisce un **verdetto
  strutturato**: quale sentinella è violata, valore osservato, soglia.
- **Il guscio possiede I/O e prosa**: fa la `GET`, estrae `last-modified` e il corpo, li passa a `core/`,
  e traduce il verdetto nell'errore MCP in italiano.

Imposto dal [03](03-canale-primario.md) (`core/` non importa mai l'SDK MCP e non produce mai prosa da
chat): se `core/` restituisse la frase, la `core/` non sarebbe più il **ponte** verso l'app nativa che il
03 ha messo fuori scope ma tenuto vivo. E se il guscio ospitasse le soglie, i **tre numeri più incerti
della spec** finirebbero nella parte non testabile del sistema — mentre come funzioni pure si verificano
con tre casi di test e nessun mock di rete, che è esattamente ciò che servirà per correggere il 20 e i
7 giorni.

### 7. Cosa questo ticket non decide

Il caso «zero chiusure sulla tua tratta» — la buona notizia — resta governato dal
[05](05-copertura-geografica.md) (un «nessuna chiusura» non esce mai non qualificato su una tratta
parzialmente coperta) e dal [14](14-tratte-non-collegabili.md) (tratta che non si sa collegare). Qui si
separa soltanto il **guasto** dalla **non-notizia**, e §1 lo fa per costruzione.
