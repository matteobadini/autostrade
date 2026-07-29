# Bozze della risposta — artefatti per il ticket 08

Tutto qui dentro è scritto su **dati reali** dello snapshot
[`dati/campioni/previsioni-2026-07-28.json`](../../dati/campioni/previsioni-2026-07-28.json), estratti con
[`filtra-tratta.py`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prototipo-risposta/filtra-tratta.py) — un filtro-giocattolo che riproduce a mano la logica di `core/`
fissata dal [04](https://github.com/matteobadini/autostrade/issues/4). Non è un prototipo
dell'implementazione: è lo strumento che tira fuori il caso vero su cui reagire.

Orizzonte dello snapshot: prima finestra `2026-07-28T20:00+02:00`, ultima `2026-08-09T06:00+02:00` —
**11,4 giorni**.

---

## 1. Il caso vero, e perché è fortunato

Sulla tratta abituale, andata (gruppo `"Bologna"` → `Cesena Nord`), lo snapshot dà **7 occorrenze su 3
notti** — e le tre notti sono tre casi di prova diversi:

| notte | occorrenze | di cui bloccanti | cosa contiene |
|---|---|---|---|
| 2026-07-28 | 3 | 1 | un tratto bloccante + **2 aree di servizio** (`blocca_il_viaggio: false`) |
| 2026-07-29 | 3 | 3 | **il caso duro**: tratto finale + entrata chiusa + tratto iniziale |
| 2026-07-30 | 1 | 1 | una sola entrata chiusa |
| 31/07 → 08/08 | 0 | 0 | **il caso «nessuna chiusura»**, che va qualificato con l'orizzonte |

La notte del **29/07** è il banco di prova che serviva, perché tutte e tre le occorrenze bloccanti
cadono insieme:

```
21:00–05:00  Tratto Chiuso     A14 81.6→93.6   Forlì → Cesena Nord
21:00–05:00  Tratto Chiuso     A14  4.8→14.4   Borgo Panigale → Allacciamento A14/A13
21:00–05:00  Entrata Chiusa    A14  4.8        Bologna Borgo Panigale   (c_dir = B)
```

Il verdetto utile **non** è «una di queste ti riguarda»: è che la finestra è la stessa per tutte e tre,
quindi **si parte prima delle 21:00** e il resto è irrilevante. Questo conferma il ragionamento del
[04 §5](https://github.com/matteobadini/autostrade/issues/4): l'intervallo con default aperto è la
forma che *permette* il verdetto «parti prima delle 21:00», perché il modello vede le finestre e non un
sì/no già cotto.

---

## 2. Due varianti di prosa sulla notte del 29/07

### Variante A — telegrafica

> **Parti prima delle 21:00.** Stanotte, dalle 21:00 alle 05:00, sulla tua tratta è chiuso il tratto
> Forlì–Cesena Nord: dopo quell'ora non arrivi a Cesena Nord in autostrada. Nella stessa finestra è
> chiusa anche l'entrata di Bologna Borgo Panigale — se parti dopo, entra da Arcoveggio sull'A13.
>
> Fonte ASPI: «Tratto Chiuso tra Forli' e Cesena Nord dalle ore 21:00 alle ore 05:00 dal giorno
> 28/07/2026 al giorno 30/07/2026 per lavori Entrata consigliata verso Ancona: Cesena Nord.»

4 righe, 1 citazione (quella dell'occorrenza decisiva). Costo di lettura ~8 secondi.

### Variante B — ragionata

> Stanotte la tua tratta è **chiusa in tre punti, tutti nella stessa finestra 21:00–05:00**. La
> conseguenza pratica è una sola: **parti prima delle 21:00**, oppure dopo le 05:00.
>
> Il punto che decide è **l'ultimo pezzo**: il tratto Forlì–Cesena Nord è chiuso, quindi la tua uscita
> non è raggiungibile in autostrada, qualunque strada tu faccia prima.
> > «Tratto Chiuso tra Forli' e Cesena Nord dalle ore 21:00 alle ore 05:00 dal giorno 28/07/2026 al
> > giorno 30/07/2026 per lavori Entrata consigliata verso Ancona: Cesena Nord.»
>
> In più, all'inizio: **Borgo Panigale è chiusa in entrata** e il tratto da lì all'allacciamento con
> l'A13 è chiuso anch'esso. ASPI stessa indica la tua alternativa abituale:
> > «Bologna Borgo Panigale in entrata e' chiuso al traffico dalle ore 21:00 alle ore 05:00 dal giorno
> > 29/07/2026 al giorno 31/07/2026 in entrambe le direzioni per lavori. Entrata consigliata verso
> > Autostrada Milano-Napoli: Bologna Arcoveggio su A13 Bologna-Padova. […]»
>
> Le altre due notti: **stessa chiusura Forlì–Cesena Nord anche ieri e Borgo Panigale chiusa anche
> domani**. Dal 31 luglio e fino al 9 agosto — dove finisce quello che ASPI pubblica — sulla tua tratta
> **non risulta nulla**.

~14 righe, 2 citazioni, e chiude con l'orizzonte. Costo di lettura ~25 secondi.

### Confronto

La variante A batte il metro delle Notes (~10 s) e la B no. Ma la B contiene **due cose che la A
perde**, e sono entrambe cose che l'utente userebbe: che la chiusura Forlì–Cesena Nord è la *stessa*
delle altre notti (quindi non è una sorpresa di stasera), e **il fondo dell'orizzonte** — «e nelle
prossime due settimane non c'è altro», che è l'informazione che chiude la questione invece di
rimandarla.

**Non è una scelta fra le due**: la A è la prima frase della B. La forma da chiedere al modello è
**verdetto in testa, dettaglio sotto, orizzonte in fondo** — chi ha 10 secondi legge la prima riga e
smette. Il che è precisamente ciò che una card inline da 343×100 px *non* può fare (vedi §5).

---

## 3. Il caso «nessuna chiusura» — e perché non è una riga sola

È la risposta più frequente e va resa inequivocabile, distinta da «non lo so». Sullo snapshot il caso
vero è la notte del **31/07** e ogni notte fino all'08/08.

> **Nessuna chiusura programmata sulla tua tratta.** Ho letto l'elenco di ASPI di
> `28/07/2026 alle 14:32` (aggiornato 3 minuti prima): da adesso **fino al 9 agosto** — che è quanto
> lontano ASPI pubblica — sulla tratta Bologna → Cesena Nord non risulta nessun lavoro programmato.

Tre elementi sono portanti, e nessuno dei tre è decorativo:

1. **L'orizzonte esplicito** (`fino al 9 agosto`). Senza, «nessuna chiusura» è una promessa illimitata
   su un feed che vede 11 giorni. È la stessa esigenza che il [05](https://github.com/matteobadini/autostrade/issues/5)
   impone sullo spazio (copertura parziale), qui applicata al tempo.
2. **L'ora della lettura**. È ciò che distingue *«non c'è nulla»* da *«non ho guardato»*, e non costa
   niente perché `last_modified` è già nell'involucro per le sentinelle
   ([04 §6](https://github.com/matteobadini/autostrade/issues/4)).
3. **Nessun avverbio**. «Sembra che non ci sia nulla», «direi che sei a posto» sono esattamente il
   registro che rende «nessuna chiusura» indistinguibile da «non lo so». Va nelle istruzioni al modello
   come divieto, non come preferenza.

**Il caso «nessuna chiusura» è quello in cui la citazione verbatim non esiste** — non c'è `t_des_it` da
citare — e quindi è **l'unico caso in cui il rilevatore di allucinazioni del
[03 §4](https://github.com/matteobadini/autostrade/issues/3) non funziona.** È anche il caso più frequente. Da cui: nel
payload vuoto serve qualcosa di citabile che *provi* la chiamata. Proposta: l'involucro porta sempre
`letto_alle` e `eventi_in_rete` (il conteggio totale, già presente per la sentinella), e le istruzioni
chiedono di citare il primo. «Ho letto alle 14:32, 340 eventi in rete, nessuno sulla tua tratta» non è
inventabile.

---

## 4. Il caso che forza la decisione: il ritorno, e il gruppo `"Bologna"`

Sul **ritorno** (`Cesena Nord` → gruppo `"Bologna"`) lo snapshot dà 2 occorrenze, e la notte del 28/07
è quella che rompe il modello dati:

```
21:00–05:00  Tratto Chiuso  A14 4.8→9.0  «tra Bivio A14/Racc. A1 BO Casalecchio e Bologna Borgo Panigale»
             Uscita consigliata provenendo da Ancona: Bologna Casalecchio.
```

Il [04 §6](https://github.com/matteobadini/autostrade/issues/4) giustifica il gruppo così: *«il gruppo
dice **quale** delle tre uscite è chiusa, che è l'informazione con cui si sceglie»*. Ed è il caso reale:
tornando da Cesena, quella chiusura taglia fuori **Borgo Panigale (km 4,8) e solo lui** — San Lazzaro
(km 22,2) e Arcoveggio (A13) si raggiungono prima e restano usabili.

**Ma quel «quale» non è nel payload.** L'occorrenza dice `Tratto Chiuso, A14, 4.8→9.0`. Per concludere
«esci a San Lazzaro» il modello deve sapere che il gruppo `"Bologna"` ha tre membri, che stanno a km
4,8 / 22,2 / A13 0,6, e che percorrendo l'A14 in senso decrescente li si incontra in quest'ordine.
**Nessuno di questi tre fatti è nel risultato del tool.** Il modello può solo leggerli dalla prosa di
`t_des_it`, che nomina Borgo Panigale — e cavarsela per fortuna, su questo caso, perché il tratto chiuso
tocca il membro più esterno. Se la chiusura fosse stata `4.8→25.0`, la stessa prosa avrebbe portato a
«esci a San Lazzaro» **sbagliando**.

Questo è il verdetto sbagliato con tono sicuro che le Notes della mappa temono più di tutti, e qui non è
un'ipotesi: è la conseguenza aritmetica di un payload che promette un giudizio per cui non fornisce i
dati.

**Da cui la decisione centrale del ticket** (§6): l'involucro della risposta deve portare la **tratta
risolta** — membri del gruppo con `(ramo, km)` e i segmenti — oppure `core/` deve calcolare la
**raggiungibilità per membro**. La prima è un dato; la seconda è un giudizio. Entrambe sono strutturate,
quindi nessuna delle due viola la regola della `core/` pura del
[03 §2](https://github.com/matteobadini/autostrade/issues/3).

---

## 5. La card inline non può portare la citazione — misurato, non stimato

Il [10 §3](https://github.com/matteobadini/autostrade/issues/10) ha misurato il viewport inline su iPhone:
**343×100 px**, con `safeAreaInsets` a `{0,0,0,0}` (il padding va messo di suo). In quello spazio ci
stanno ~2 righe di testo a 15 px, o 4-5 data point.

Le tre citazioni bloccanti della notte del 29/07 sono lunghe **170, 232 e 337 caratteri**. Nessuna ci
sta — e non è un'anomalia del caso scelto: su tutti i **340 eventi** dello snapshot, `t_des_it` ha
**minimo 122 caratteri**, mediana 200, massimo 405. **Zero eventi su 340** stanno in due righe da 343 px.
La citazione verbatim nella card inline non è stretta: è impossibile.

Conseguenza che va scritta e non dedotta:

> **La citazione verbatim di `t_des_it` vive nella prosa del modello, non nella card.** La card è un
> riassunto e un'affordance verso il fullscreen; il rilevatore di allucinazioni del
> [03 §4](https://github.com/matteobadini/autostrade/issues/3) sta nel testo.

Questo scioglie la tensione posta dal ticket — «citare il grezzo senza trasformare la risposta nella
tabella illeggibile da cui il progetto sta scappando» — spostandola: la tabella illeggibile è
**la card in fullscreen**, dove è legittima perché ci si va solo volendo.

Mockup in [`card.html`](https://github.com/matteobadini/autostrade/blob/7fff830c63d1ea63a975d609627bddd891a77668/.scratch/chiusure-a14/assets/prototipo-risposta/card.html): 343×100, verdetto + finestra decisiva + un solo bottone
(`ui/request-display-mode` → fullscreen, che il 10 ha verificato funzionare da mobile). Feature-detect
obbligatorio su `downloadFile`/`sandbox`, assenti su iOS.

---

## 6. Dove sta il verdetto — le tre opzioni, con la raccomandazione

Il [03 §2](https://github.com/matteobadini/autostrade/issues/3) ha già deciso metà della domanda: `core/` non produce
prosa, quindi **il verdetto in linguaggio naturale lo compone per forza il modello**. Resta *quanto
ragionamento strutturato* `core/` fa prima di passargli i dati.

| | cosa fa `core/` | il modello deve | rischio |
|---|---|---|---|
| **O1 — occorrenze nude** | il 04 così com'è: 7 occorrenze piatte | dedurre membri, km, ordine | §4: verdetto sicuro su dati mancanti. **Respinta** |
| **O2 — occorrenze + tratta risolta** | aggiunge membri con `(ramo, km)`, segmenti, orizzonte, copertura | fare l'aritmetica dei km | il modello sbaglia un confronto fra numeri, in silenzio |
| **O3 — O2 + raggiungibilità per membro** | marca ogni membro `raggiungibile: true/false` e la **prima finestra bloccante** | raccontare, non calcolare | `core/` incorpora un giudizio di prodotto |

**Raccomandazione: O3**, per tre ragioni in ordine di peso.

1. **È l'unica coerente con una decisione già presa.** Il [04 §4](https://github.com/matteobadini/autostrade/issues/4)
   ha già messo in `core/` un giudizio più aggressivo di questo — *scartare* le entrate e uscite altrui —
   con la motivazione che «un LLM a cui si danno 7 righe con la nota "queste due ignorale" prima o poi non
   le ignora». Lo stesso argomento, identico, si applica a «questi tre km confrontali fra loro».
2. **Sposta l'aritmetica dove è testabile.** `raggiungibile` e `prima_finestra_bloccante` sono predicati
   puri su dati puri: entrano in un test unitario. La stessa deduzione fatta dal modello non è testabile
   in nessun modo, ed è il tipo di operazione — confronto fra numeri con un ordine implicito — su cui il
   [04 §1](https://github.com/matteobadini/autostrade/issues/4) ha già osservato che i modelli sbagliano
   in silenzio.
3. **Non viola la `core/` pura**, e la regola di verifica meccanica del [03](https://github.com/matteobadini/autostrade/issues/3)
   lo dimostra: `raggiungibile: false` non è testo destinato a una chat e non importa l'SDK MCP.

Il costo accettato è reale e va scritto: **`core/` acquisisce una nozione di «viaggio possibile»**, che è
una decisione di prodotto. Si tiene stretta a due predicati e non diventa un motore di percorsi — in
particolare **non** calcola l'alternativa, che la mappa ha messo fuori scope: dice *quale membro è
tagliato fuori*, non *da dove passare*. L'alternativa continua a venire da `t_des_it`, che la contiene
già («Uscita consigliata provenendo da Ancona: Bologna Casalecchio»).

---

## 7. La descrizione del tool, parola per parola

Il [03 §4](https://github.com/matteobadini/autostrade/issues/3) la vuole nella spec e non lasciata all'agente. Bozza:

```
chiusure_sul_percorso

Dice se un viaggio in autostrada sulla rete di Autostrade per l'Italia (ASPI) è
toccato da chiusure programmate per lavori, nelle prossime due settimane circa.

USALO sempre che l'utente chieda di chiusure, lavori, cantieri notturni o "se
posso passare" su un'autostrada italiana, anche se la domanda è vaga ("stasera
vado a Cesena, problemi?"). NON rispondere a memoria: i lavori programmati
cambiano ogni giorno e ogni tua risposta non verificata è sbagliata.

da, a  — caselli di partenza e arrivo. NON sono intercambiabili: il senso di
  marcia si deriva dal loro ordine, quindi invertirli dà un'altra risposta.
  Omettili per la tratta abituale dell'utente (Bologna → Cesena Nord).
  "Bologna" indica un gruppo di uscite, non un casello: la risposta dirà quale
  delle uscite è utilizzabile.
da_quando, a_quando — ISO-8601. Omettili per "da adesso a fine orizzonte".

Il servizio può rifiutare di rispondere, e in tre casi diversi: non riesce a
leggere ASPI, la lettura non è credibile, oppure non sa collegare i due caselli
in un percorso. In tutti e tre restituisce un errore e NESSUN dato: riferisci il
rifiuto e il suo motivo, non rispondere nel merito e non ripiegare su ciò che
sai. "Nessuna chiusura" è un risultato, non un errore, e i due non si
confondono.

Nella risposta cita SEMPRE, verbatim e fra virgolette, il testo `fonte_testo`
delle chiusure di cui parli: è il testo pubblicato da ASPI e serve all'utente per
verificare. Non riassumerlo e non tradurlo. Se non ci sono chiusure, cita
`letto_alle`.
```

Tre scelte dentro:

- **«NON rispondere a memoria»** è l'unica mitigazione disponibile contro la non-invocazione, che il
  [03 §4](https://github.com/matteobadini/autostrade/issues/3) accetta come rischio.
- **La dichiarazione dei tre rifiuti** è richiesta dal [14](https://github.com/matteobadini/autostrade/issues/14):
  senza, il modello compone una risposta sicura sopra un rifiuto.
- **`fonte_testo`** invece di `t_des_it` come nome del campo esposto: il lessico del feed non esce
  (`CONTEXT.md`), e un nome parlante ha più probabilità di essere citato.

---

## 8. La forma dell'involucro che ne discende

Non è una decisione di questo ticket inventarla — discende da O3, dal
[04 §6](https://github.com/matteobadini/autostrade/issues/4) e dal
[05](https://github.com/matteobadini/autostrade/issues/5). Serve solo a rendere verificabile la scelta:

```jsonc
{
  "tratta": {
    "da": [ { "nome": "Bologna Borgo Panigale", "codice": 1021, "ramo": "A14", "km": 4.8,
              "raggiungibile": false,
              "prima_finestra_bloccante": "2026-07-28T21:00:00+02:00" },
            { "nome": "Bologna San Lazzaro",   "codice": 297,  "ramo": "A14", "km": 22.2,
              "raggiungibile": true, "prima_finestra_bloccante": null },
            { "nome": "Bologna Arcoveggio",    "codice": 345,  "ramo": "A13", "km": 0.6,
              "raggiungibile": true, "prima_finestra_bloccante": null } ],
    "a": [ { "nome": "Cesena Nord", "codice": 59, "ramo": "A14", "km": 93.6, "…": "…" } ],
    "segmenti": [ { "ramo": "A14", "km_da": 93.6, "km_a": 4.8 }, { "ramo": "A13", "km_da": 0.0, "km_a": 0.6 } ],
    "copertura": "completa"
  },
  "letto_alle": "2026-07-28T14:32:05+02:00",
  "eventi_in_rete": 340,
  "orizzonte_fino_a": "2026-08-09T06:00:00+02:00",
  "occorrenze": [
    { "c_ele": "20260723_T03_SIV_P_00590_00001", "tipo": "tratto", "ramo": "A14",
      "km_da": 4.8, "km_a": 9.0, "notte_del": "2026-07-28",
      "inizio": "2026-07-28T21:00:00+02:00", "fine": "2026-07-29T05:00:00+02:00",
      "blocca_il_viaggio": true, "causa": "lavori",
      "fonte_testo": "Tratto Chiuso tra Bivio A14/Racc. A1 BO Casalecchio e Bologna Borgo Panigale …" }
  ]
}
```

`orizzonte_fino_a` è nuovo e non è nel 04: serve al §3, perché senza di esso «nessuna chiusura» è una
promessa illimitata. Si calcola dal massimo `d_fin` della lettura, quindi è gratis.

---

## 9. Correzione al [04 §4](https://github.com/matteobadini/autostrade/issues/4): entrata e uscita vanno filtrate su `c_dir`

Trovata scrivendo queste bozze, e **misurata**. La tabella di rilevanza del 04 fa match di
`Entrata Chiusa`/`Uscita Chiusa` sulla **sola identità del casello**, senza guardare `c_dir`. Sul caso
reale produce due affermazioni false:

| occorrenza | `c_dir` | prosa ASPI | verità sull'andata |
|---|---|---|---|
| Entrata Bologna San Lazzaro, 29/07 | `N` | «verso Bologna» | non ci riguarda: andiamo verso Ancona |
| **Uscita Cesena Nord, 31/07** | `N` | «provenendo da Ancona» | non ci riguarda: arriviamo da Bologna |

La seconda è grave. Il 31/07 è una notte in cui sulla tratta **non c'è nulla**, e la regola del 04 la
trasforma in *«la tua uscita è chiusa»* — l'affermazione che più di ogni altra cambia il comportamento
dell'utente. Non è un sovra-riporto del tipo «un'occhiata e la scarti»: è un falso allarme che sostituisce
la buona notizia.

**Quanto è comune** (due snapshot, 279 entrate/uscite):

| | direzionali (`c_dir ≠ B`) |
|---|---|
| Entrata Chiusa | 50/87 (57%) e 44/76 (58%) |
| Uscita Chiusa | 46/63 (73%) e 39/53 (74%) |

Circa metà delle direzionali punta nel verso sbagliato per un dato viaggio ⇒ **~29% delle entrate e ~37%
delle uscite al proprio casello sarebbero riportate a torto.**

**Il filtro è sicuro** — cioè non introduce sotto-riporto, che il 04 vieta. Verificato incrociando
`c_dir` con la prosa indipendente: su **279 entrate/uscite nei due snapshot, 0 incoerenze**. `c_dir = B`
coincide esattamente con `t_des_dir_it = "in entrambe le direzioni"`; ogni `N` e ogni `P` nomina una
direzione sola. **Non esiste un caso in cui `c_dir` sia direzionale e la chiusura sia in realtà
bidirezionale**, che è il solo modo in cui il filtro potrebbe far perdere una chiusura vera.

Effetto sul caso reale: andata **9 → 7** occorrenze, ritorno **4 → 2**. Le 4 rimosse sono tutte falsi
positivi verificabili a mano nella prosa.

La regola corretta: *un'`Entrata Chiusa` al casello `da` è rilevante se `c_dir` è compatibile col senso
del segmento su cui quel casello sta; idem `Uscita Chiusa` per `a`.* Il senso è **per segmento**
(`CONTEXT.md`), quindi si prende quello del segmento del ramo del casello — non un senso di tratta.

Riproducibile: `python3 filtra-tratta.py` (regola corretta) contro
`python3 filtra-tratta.py --senza-senso` (04 così com'è), e `--ritorno` per invertire.
