# PRD — Chiusure programmate A14 senza frizione

Status: ready-for-agent

Sintesi del **cosa**, per `to-tickets` e poi `implement`. Il **perché** delle scelte che sembrano
sbagliate sta in `docs/adr/0001`–`0010`, che ogni skill di ingegneria di questo repo legge come
pre-read obbligatorio (`docs/agents/domain.md`) — quindi qui non si ripete la motivazione, si linka.
La **misura** che ha deciso ogni punto sta nei 22 ticket risolti in `.scratch/chiusure-a14/issues/` e
nei loro asset. Il vocabolario di dominio è in `CONTEXT.md` e **non è negoziabile**: i termini
italiani (chiusura, occorrenza, finestra, notte, tipo, estensione, casello, gruppo, ramo, segmento,
adiacenza, tratta, senso, perimetro, copertura parziale, sentinella, lettura non credibile, adiacenza
ignota) valgono anche negli identificatori.

> **Se una decisione qui sotto sembra arbitraria o migliorabile, è quasi sempre coperta da un ADR e
> misurata.** `docs/agents/domain.md` prescrive di *dichiarare* il conflitto con un ADR invece di
> scavalcarlo in silenzio. Vale in particolare per: aggiungere una cache o uno snapshot (ADR-0003),
> aggiungere autenticazione o rate limiting (ADR-0007), cancellare il blocco di riscaldamento al
> global scope (ADR-0008), migrare all'SDK MCP v2 (ADR-0009), dare un default al `lettore`
> (ADR-0010), ammorbidire un caso limite «per non essere troppo cauti» (ADR-0001).

---

## Problem Statement

L'utente viaggia in A14 fra Bologna e Cesena una o due volte a settimana, spesso di sera, e decide
il giorno stesso. L'informazione che gli serve — «ci sono chiusure programmate per lavori sul mio
percorso stanotte?» — **esiste già ed è pubblica** sul sito di Autostrade per l'Italia, ma per
arrivarci servono ~60-90 secondi e 6-7 gesti attraverso una UI ostile, dove poi va letta una tabella
di tutta la rete e filtrata a occhio per tratta, direzione e fascia oraria.

**Il problema è la frizione, non l'informazione.** Il costo di consultare la fonte è alto abbastanza
che si finisce per non consultarla, e si parte scoprendo la chiusura sul posto. Ogni decisione di
questo servizio va giudicata contro un metro: la risposta deve arrivare in ~10 secondi, da un'app che
l'utente ha già aperta, senza costo di esercizio.

L'errore che il servizio non può commettere è specifico: **dire «nessuna chiusura» quando invece
c'è**, con tono sicuro. Un falso positivo costa trenta secondi di lettura; un falso negativo manda
l'utente in autostrada dentro un cantiere.

## Solution

Un **server MCP** — un solo tool, `chiusure_sul_percorso` — registrato come connettore custom
nell'app **Claude**, quindi interrogabile in italiano dal telefono in una chat normale. Il servizio
legge il feed pubblico di ASPI a ogni domanda, calcola quali chiusure toccano davvero la tratta
(direzione compresa), e restituisce un involucro strutturato che il modello racconta in prosa
italiana, citando **verbatim** il testo pubblicato da ASPI come prova verificabile.

- **Costo di esercizio zero**: Cloudflare Workers su `*.workers.dev`, piano Free, nessuno storage,
  nessun cron, nessun LLM a pagamento (il modello è quello che l'utente ha già in tasca).
- **La verifica è nella risposta**: ogni chiusura di cui il modello parla porta con sé il testo
  grezzo della fonte, che l'utente controlla a occhio. È il rilevatore di allucinazioni del progetto.
- **Il servizio rifiuta invece di indovinare**: se la fonte non è leggibile, se la lettura non è
  credibile, o se non sa collegare i due caselli, restituisce un **errore senza dati** con i numeri
  in mano — mai una lista vuota, che è indistinguibile dalla buona notizia.

Il canale è **uno** e non c'è astrazione di canale: il valore riutilizzabile è una `core/` pura che
non importa mai l'SDK MCP e non produce mai prosa da chat (ADR-0002).

---

## User Stories

### Il caso dominante

1. Come utente in partenza da Bologna verso Cesena, voglio chiedere in italiano «stasera vado a
   Cesena, problemi?» dall'app Claude, così che ottengo la risposta senza aprire il sito di ASPI.
2. Come utente, voglio che il tool venga invocato anche quando la mia domanda è vaga e non lo nomina,
   così che non devo sapere che esiste un connettore.
3. Come utente, voglio che omettere tutti i parametri valga la mia tratta abituale
   (Bologna → Cesena Nord), così che il caso più frequente non costi nessuna precisazione.
4. Come utente, voglio leggere il verdetto nella **prima riga** («parti prima delle 21:00»), così che
   se ho dieci secondi mi fermo lì.
5. Come utente, voglio il dettaglio sotto il verdetto e l'orizzonte in fondo, così che se ho più
   tempo capisco anche *perché* e *fino a quando* vale.
6. Come utente, voglio che quando più chiusure condividono la stessa finestra oraria il verdetto lo
   dica **una volta sola**, così che non leggo tre volte «dopo le 21:00».
7. Come utente, voglio la citazione verbatim del testo pubblicato da ASPI per ogni chiusura citata,
   così che posso verificare a occhio un verdetto composto da un modello.
8. Come utente, voglio che il testo di ASPI non sia riassunto, tradotto né corretto, così che la
   citazione valga come prova e non come parafrasi.
9. Come utente che rientra da Cesena, voglio fare la stessa domanda a parametri invertiti, così che
   il ritorno non ha una sintassi propria.

### Il senso di marcia

10. Come utente, voglio che il servizio derivi il senso di marcia dall'ordine dei due caselli, così
    che non devo dichiararlo e non può essere sbagliato.
11. Come utente in viaggio verso Ancona, non voglio vedere le chiusure che riguardano la carreggiata
    opposta, così che le righe che leggo sono tutte mie.
12. Come utente, voglio che una «uscita chiusa» al mio casello di arrivo mi venga segnalata solo se
    riguarda il verso da cui arrivo, così che una notte libera non mi arrivi come allarme.
13. Come utente su una tratta che tocca due strade, voglio che il senso sia valutato **per ogni
    segmento**, così che una chiusura sul primo pezzo del viaggio non venga scartata perché lì si
    percorre il ramo in senso opposto.

### Il gruppo di uscite

14. Come utente che rientra e non sa ancora dove uscirà, voglio chiedere `"Bologna"` e ricevere
    **quale** delle mie uscite abituali è chiusa, così che scelgo con l'informazione in mano.
15. Come utente, voglio che il servizio — e non il modello — calcoli quale uscita resta
    raggiungibile, così che il confronto fra chilometri non dipenda dalla fortuna.
16. Come utente, voglio sapere quale uscita è tagliata fuori **senza** che il servizio mi inventi un
    percorso alternativo, così che non ricevo navigazione travestita da informazione.
17. Come utente, voglio che l'alternativa consigliata — quando c'è — arrivi dalla citazione di ASPI,
    che la contiene già, così che nessuno la calcoli per me.

### Il tempo

18. Come utente, voglio che una chiusura che dura tre notti mi arrivi come **tre righe con una
    finestra ciascuna**, così che non devo dedurre le notti da un intervallo di 32 ore.
19. Come utente, voglio che una finestra 21:00 → 05:00 sia etichettata con la notte in cui
    **comincia**, così che «martedì notte» non sia ambiguo.
20. Come utente, voglio gli orari come istanti con il fuso esplicito, così che nessuno li converta e
    li sfasi di un'ora fra estate e inverno.
21. Come utente, voglio poter restringere l'interrogazione a un intervallo di tempo, così che posso
    chiedere di una notte precisa.
22. Come utente, voglio che omettere l'intervallo significhi «da adesso a fine orizzonte», così che
    nel caso comune nessuno faccia aritmetica sulle date.
23. Come utente, voglio che la risposta dichiari **fino a quando** il servizio vede, così che
    «nessuna chiusura» non sia una promessa illimitata.

### La buona notizia

24. Come utente, voglio che «nessuna chiusura sulla tua tratta» sia detto **secco**, senza «sembra»,
    «direi», «dovrebbe», così che non lo confondo con «non lo so».
25. Come utente, voglio che la buona notizia porti l'ora della lettura e il numero di chiusure
    presenti in rete, così che sia evidente che qualcuno ha davvero guardato.
26. Come utente, voglio che un'area di servizio chiusa non mi venga raccontata alzando la voce, così
    che «il viaggio si fa» resta il messaggio.
27. Come utente, voglio comunque sapere se un'area di servizio sul mio percorso è chiusa, così che
    decido se fare il pieno prima.

### Il rifiuto

28. Come utente, voglio che il servizio dichiari di non poter leggere la fonte invece di rispondere
    nel merito, così che non parto tranquillo su un'informazione che non esiste.
29. Come utente, voglio che una lettura sospetta (fonte ferma, feed quasi vuoto, dati fossili)
    produca un rifiuto e non un «nessuna chiusura», così che il guasto silenzioso non mi raggiunga.
30. Come utente, voglio che il rifiuto porti **codice, valore osservato e soglia**, così che capisco
    se è rotta ASPI o è rotto il servizio.
31. Come utente, voglio che il rifiuto dica che **riprovare non aiuta**, così che il modello non
    entri in un giro di tentativi trasformando un guasto rumoroso in un'attesa muta.
32. Come utente, voglio che il modello riferisca il rifiuto e **non ripieghi** su ciò che sa della
    rete autostradale, così che non riceva una risposta inventata con tono sicuro.
33. Come utente, voglio che un rifiuto non venga mai raccontato come «nessuna chiusura», così che la
    direzione d'errore che mi manda in autostrada non sia possibile.
34. Come utente che insiste dopo un rifiuto, voglio che il servizio non venga richiamato con
    parametri diversi, così che non mi venga risposto su un viaggio che non ho chiesto.

### Fuori dalla tratta abituale

35. Come utente, voglio poter chiedere di una tratta qualsiasi sulla rete su cui ASPI pubblica
    chiusure, così che il servizio non sia inchiodato a due caselli.
36. Come utente che chiede una tratta che esce dal perimetro (Bologna → Trentino), voglio la risposta
    sul pezzo che il servizio vede **più la dichiarazione di dove smette di vedere**, così che non
    interpreti un silenzio parziale come via libera.
37. Come utente, voglio che su una tratta parzialmente coperta un «nessuna chiusura» non esca mai non
    qualificato, così che il limite sia esplicito e non implicito.
38. Come utente che chiede due caselli che il servizio non sa collegare, voglio un rifiuto esplicito
    con i due caselli e i due rami nel messaggio, così che capisco che il limite è la topologia e non
    l'assenza di chiusure.
39. Come utente, **non** voglio una risposta parziale sui soli segmenti che il servizio sa risolvere,
    così che non mi arrivi un sotto-riporto travestito da via di mezzo.
40. Come utente, voglio che un nome di casello ambiguo o sconosciuto fallisca rumorosamente
    all'ingresso della query, con i candidati vicini, così che non venga risolto per somiglianza sul
    casello sbagliato.

### La card

41. Come utente su iPhone, voglio una card compatta accanto alla prosa, così che colgo la forma della
    risposta a colpo d'occhio.
42. Come utente, voglio che la card sia un **riassunto più un'affordance verso il fullscreen**, così
    che la tabella densa la incontro solo se ci vado volendo.
43. Come utente, voglio che nulla nella card dipenda da capability assenti su iOS, così che il canale
    primario non sia quello degradato.

### Chi implementa e chi mantiene

44. Come agente AFK che implementa, voglio un cancello locale unico (`pnpm check`) che non dipenda
    dall'uptime di terzi, così che un rosso significhi sempre «ho rotto il codice».
45. Come agente AFK, voglio che gli asset già costruiti (tabella caselli, grafo di adiacenza,
    descrizione del tool, guscio verificato, toolchain) siano **più facili da riusare che da
    rifare**, così che non ricostruisco da zero ciò che è già misurato.
46. Come agente AFK, voglio sapere quali file del record **sembrano fatti e non lo sono**, così che
    non li copio credendoli prodotto.
47. Come manutentore, voglio che il servizio registri i tre valori osservati delle sentinelle a ogni
    invocazione, così che dopo una stagione le due soglie congetturali si correggano con dati.
48. Come manutentore, voglio che le soglie congetturali siano asserite in **un solo** test etichettato
    come tale, così che ritararle sia una riga in diff e non una suite che diventa rossa.
49. Come manutentore, voglio che la purezza di `core/` sia imposta dal linter e non da una
    convenzione, così che il ponte verso un canale futuro non si rompa in silenzio.
50. Come manutentore, voglio un registro di collaudo che nasce scritto `NON ESEGUITO`, così che un
    collaudo mai eseguito sia distinguibile da uno passato.

---

## Implementation Decisions

### 1. Perimetro architetturale

- **Un solo deployable**: un Worker Cloudflare, nessun monorepo, nessun `packages/core`, nessun
  binding, nessun Durable Object, nessuno storage, nessun cron. (ADR-0002, ADR-0003)
- **`core/` è pura**: non importa mai l'SDK MCP, mai il guscio, mai API di piattaforma, e **non
  produce mai prosa da chat**. La regola è imposta da Biome (`noRestrictedImports` con `overrides` su
  `src/core/**`), provata con tre violazioni deliberate. **Non è rumore di lint: è l'architettura.**
- **Nessuna astrazione di canale**: nessuna interfaccia `Channel`, nessun adattatore. La neutralità
  è la regola negativa sopra, non un'astrazione inventata per canali che potrebbero non arrivare.
- **Il guscio possiede I/O e prosa**; `core/` possiede aritmetica e giudizio. Il confine è quello che
  rende testabili i numeri più incerti del progetto.
- Layout fissato: `src/index.ts` (guscio: `fetch`, routing, transport, registrazione tool),
  `src/mcp/` (schema zod, testo, errori MCP), `src/ui/` (sorgente card + `.generated.ts`),
  `src/core/` (feed, tratta, rilevanza, sentinelle, e i dati versionati), `test/`, `scripts/`.
  Il **prodotto nasce alla radice del repo**, accanto a `CONTEXT.md`, `docs/` e `.scratch/`.

### 2. Fonte dati e lettura

- Fonte unica: `GET https://viabilita.autostrade.it/json/previsioni.json` — pubblica, senza auth,
  ~80 KB gzipped, tutta la rete ASPI, orizzonte misurato **11,4 giorni**, rigenerata ogni 60 s.
- **Si legge a ogni invocazione del tool.** Nessuno snapshot, nessun cron, nessuna copia persistente.
  È una decisione di **correttezza** e non di costo: il preavviso pubblicazione→inizio ha minimo
  misurato 9,0 ore e 21 chiusure su 340 sono pubblicate a meno di 24 ore. (ADR-0003)
- **Una sola `GET`**, nessuna `HEAD` preliminare: le sentinelle si leggono sulla risposta che si sta
  già scaricando.
- La `fetch()` è agganciata alla **chiamata del tool**, non all'handshake: l'host apre sette
  `initialize` per conversazione, e agganciarla lì moltiplicherebbe in silenzio le letture.
- Esiste una cache da **60 s in una variabile module-global**. È una micro-ottimizzazione dichiarata
  **non portante**; i fallimenti non vi entrano mai, e un valore scaduto non viene **mai** servito.
- Nessun dato di riserva. Fonte non leggibile ⇒ rifiuto (§8).

### 3. Modello dei dati

Il vocabolario normativo è in `CONTEXT.md`. In sintesi operativa:

- **L'unità restituita è l'occorrenza** = (chiusura × notte), **piatta**, una finestra per riga.
  Nasce dall'esplosione di `indisponibilita[]`, che è il **solo** posto dove stanno le finestre reali:
  `d_sta`/`d_sto` sono l'inviluppo esterno e leggerli come intervallo continuo produce falsi positivi
  grossolani (32 ore filate invece di due notti 21:00–05:00).
- La ricorrenza nel feed è espressa in **due modi** (più `indisponibilita` sullo stesso evento, o
  eventi separati): appiattendo, i due casi collassano nella stessa forma.
- `c_ele` è l'**identità della chiusura**, duplicata sulle occorrenze che ne discendono, così il
  modello può ricucire le notti senza esserne obbligato.
- **Tempo**: gli epoch ms del feed sono istanti assoluti; la conversione è **solo formattazione su
  `Europe/Rome` con una libreria di timezone vera**, mai un offset fisso. Ogni istante esce in
  **ISO-8601 con offset esplicito** (`2026-07-28T21:00:00+02:00`), mai epoch, mai `Z`.
- `notte_del` = data in cui la finestra **inizia**, e uccide l'ambiguità della mezzanotte.
- **Tipo** da `t_des_fra_it`, tassonomia già pronta: `tratto` · `entrata` · `uscita` ·
  `allacciamento` · `area di servizio` · `deviazione`.
- **Estensione** di un `tratto`: `kmrel` orientato da `c_dir` — `P` ⇒ `[n_km_ini − kmrel, n_km_ini]`,
  `N` ⇒ `[n_km_ini, n_km_ini + kmrel]` (95/95 verificati). Per gli altri tipi è un punto.
  **Non ricavare l'estensione dalla coppia di caselli** (in 7 casi su 69 il tratto chiuso è interno
  alla coppia). Il caso `c_dir = B` su un `tratto` non compare nello snapshot ma va gestito.
- Campi della fonte **da non usare**: `n_km_fin` (morto, `0.0` su 387/387), `t_des_dir_it` (testo
  libero, 11 valori per 3 direzioni), `c_dir` di `cantieri.json` (codifica diversa).
- `d_agg` è un timestamp per-chiusura **dedotto e non documentato**: si usa solo come sentinella che
  **degrada** (§8), mai come garanzia.

### 4. Caselli, rami e adiacenza — asset già costruiti

**Da riusare, non da ricostruire**: `.scratch/chiusure-a14/assets/tabella-caselli.json` (683 caselli,
85 rami, 77 archi di adiacenza) e il suo generatore `assets/costruisci-tabella-caselli.py`.

- L'identità di un casello è il codice numerico `c_unv_pnt`; **i nomi sono etichette ambigue** e ogni
  confronto avviene su codice. La risoluzione nome→codice avviene **una volta sola all'ingresso della
  query**, per **uguaglianza esatta sul nome normalizzato**, e fallisce rumorosamente restituendo i
  candidati vicini. Vietato il match per prefisso o fuzzy: 42 coppie di nomi sono in relazione di
  prefisso ("Cesena" ⊂ "Cesena Nord") e sbaglierebbero proprio sul caso dell'utente.
- L'identità di un **ramo** è la coppia `(strada, ramo)` (chiave `"A14/A14"`, `"A14/D14"`,
  `"A01/D19"`). **Il km è progressivo sul ramo, non sulla strada**: confrontare km fra rami diversi è
  un errore.
- `n_prg_ram` / `n_prg_str` **non sono ordinali**: l'ordine dei caselli si prende solo da `n_prg_km`.
- Il nome da mostrare viene **dalla tabella**, non dal feed: `locpri`/`locsec` sono lossy (`"Bologna"`
  come `locpri` indica quattro nodi, nessuno dei quali è un casello di Bologna).
- **Il generatore va rieseguito insieme alla tabella** quando la si rigenera, perché la fonte
  dell'adiacenza (`kpi/tdp_YYYY_M.json`, attenzione: mese **senza zero di padding**) **non è
  statica**: gli allacciamenti sì, la chilometratura no (6 nodi su 71 si spostano fino a 0,8 km). La
  versione va registrata dentro l'asset.
- Il grafo copre il **75,4 %** delle coppie ordinate e resta in 13 componenti (una da 422 caselli e
  41 rami, più 12 isole per 65 caselli): copertura e componenti sono **scritte dentro l'asset come
  numeri**, così il confine è ispezionabile. (ADR-0006)
- Gli archi derivati da OSM passano per un **cancello di validazione a 2,0 km** sulla dispersione
  delle ancore. Il cancello **scarta di proposito archi utili** (l'innesto di Milano, da 34 punti di
  copertura, a 2,83 km): accettarlo sarebbe scommettere su quale ramo sia l'innesto, cioè un
  **sotto-riporto silenzioso**. Non ritoccare la soglia: nessun arco cade fra 0,9 e 2,0.
- **Gruppi**: alias nostri, non esistono nella fonte. `"Bologna"` = `{1021 Borgo Panigale (A14 4.8),
  297 San Lazzaro (A14 22.2), 345 Arcoveggio (A13 0.6)}`, già nell'asset.

### 5. Risoluzione della tratta

- La tratta è una coppia **ordinata** di caselli o gruppi, risolta in una **lista di segmenti**
  `(ramo, km_da, km_a)` — multi-ramo, perché Arcoveggio sta sull'A13 e non sull'A14.
- **Il senso non è mai un parametro**: si deriva dall'ordine. `km_da > km_a` ⇒ decrescente. L'ordine
  dentro il segmento **è** il solo posto dove il senso è rappresentato.
- **Il senso è per segmento, non per tratta**: Arcoveggio→Cesena Nord è `A13 0.6 → 0.0` (decrescente)
  più `A14 14.4 → 93.6` (crescente). Un senso unico per tratta scarterebbe chiusure reali.
- Una tratta verso un **gruppo** è l'**unione** dei percorsi verso i suoi membri. Costo accettato: un
  falso positivo strutturale all'andata (si copre anche l'A14 fra Borgo Panigale e San Lazzaro).
- Due caselli noti fra i cui rami non esiste cammino nell'adiacenza ⇒ **adiacenza ignota** ⇒ rifiuto
  (§8). **Non** una risposta parziale sui segmenti terminali.

### 6. Rilevanza — la calcola `core/`, e scarta

| Tipo | Rilevante quando | Esito |
|---|---|---|
| `tratto`, `allacciamento`, `deviazione` | l'estensione si sovrappone a un segmento della tratta | restituita, `blocca_il_viaggio: true` |
| `entrata` | il casello è (o è membro di) `da` **e** `c_dir` è compatibile col senso del segmento su cui quel casello sta | restituita, `blocca_il_viaggio: true` |
| `uscita` | il casello è (o è membro di) `a` **e** `c_dir` compatibile, come sopra | restituita, `blocca_il_viaggio: true` |
| `area di servizio` | dentro un segmento della tratta | restituita, `blocca_il_viaggio: false` |
| entrata/uscita ad **altri** caselli | mai | **scartata** |

- Lo scarto è il giudizio che giustifica il servizio: 87 entrate + 63 uscite chiuse in rete sono
  quasi tutte a caselli dove l'utente non si ferma, e «7 righe con la nota *queste due ignorale*»
  finisce con un modello che non le ignora.
- Il **filtro su `c_dir` per entrata e uscita è obbligatorio**: il 58 % delle entrate e il 74 % delle
  uscite sono direzionali, e ignorarlo produce «la tua uscita è chiusa» su una notte in cui la tratta
  è libera — un falso allarme che **rimpiazza la buona notizia**, non un sovra-riporto benigno. Il
  filtro è sicuro: **0 incoerenze su 279** casi. Effetto sul caso reale: andata 9→7, ritorno 4→2.
  (ADR-0004)
- Senso crescente ⇒ si accettano `c_dir ∈ {P, B}`; decrescente ⇒ `{N, B}`. `c_dir = P` significa
  **km crescenti sul ramo** (verificato su 42 rami su 42); i toponimi del verso si leggono da
  **`t_des_ram`**, non da `t_des_str`, che su una diramazione nomina l'autostrada madre e dà la
  risposta **invertita**.
- **Principio che decide ogni caso limite**: sovra-riportare è l'errore accettabile, sotto-riportare
  no — ma un sovra-riporto che **seppellisce** il segnale resta vietato (allargare un tratto di ~5 km
  è lecito, restituire due autostrade no). (ADR-0001)

### 7. Il contratto di risposta — involucro O3

`core/` **calcola l'aritmetica**; il modello compone la prosa. L'involucro porta la tratta risolta
(membri con `(ramo, km)`, segmenti, orizzonte, copertura) più due campi derivati per membro,
`raggiungibile` e `prima_finestra_bloccante`. (ADR-0004)

Forma, dal prototipo del ticket 08 — encoding della decisione, non un demo funzionante:

```jsonc
{
  "tratta": {
    "da": [ { "nome": "Bologna Borgo Panigale", "codice": 1021, "ramo": "A14", "km": 4.8,
              "raggiungibile": false,
              "prima_finestra_bloccante": "2026-07-28T21:00:00+02:00" },
            { "nome": "Bologna San Lazzaro", "codice": 297, "ramo": "A14", "km": 22.2,
              "raggiungibile": true, "prima_finestra_bloccante": null },
            { "nome": "Bologna Arcoveggio", "codice": 345, "ramo": "A13", "km": 0.6,
              "raggiungibile": true, "prima_finestra_bloccante": null } ],
    "a": [ { "nome": "Cesena Nord", "codice": 59, "ramo": "A14", "km": 93.6, "…": "…" } ],
    "segmenti": [ { "ramo": "A14", "km_da": 93.6, "km_a": 4.8 },
                  { "ramo": "A13", "km_da": 0.0, "km_a": 0.6 } ],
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

- `fonte_testo` è `t_des_it` **verbatim**, e non si chiama `t_des_it` perché il lessico del feed non
  esce dal servizio. È il rilevatore di allucinazioni, e **vive nella prosa, non nella card**.
- `orizzonte_fino_a` dal massimo `d_fin` della lettura; `eventi_in_rete` e `letto_alle` sono ciò che
  il modello cita quando `occorrenze` è vuota e non c'è nessun testo di fonte da citare.
- `copertura: "completa" | "parziale"` — e nel caso parziale l'involucro porta **dove** il servizio
  smette di vedere. È un **fatto strutturato**, non una frase lasciata al modello.
- `core/` acquisisce una nozione di «viaggio possibile» tenuta a **due predicati**: dice quale membro
  è tagliato fuori, **non** da dove passare.
- Il perimetro si determina **dalle strade presenti negli eventi**, non dal flag `aspi` di
  `caselli.json` (i due non coincidono: 4 discrepanze misurate).
- Nota su un artefatto del record: la fixture del ticket 19 scrive gli istanti in `Z`. **Il contratto
  è l'offset esplicito** (`+02:00`); quella fixture non è `core/`.

### 8. Sentinelle e tassonomia del rifiuto

Un rifiuto è un **errore MCP senza payload**. Mai `occorrenze: []` con un campo di stato — quel
design metterebbe nel payload la stessa lista vuota che significa «buona notizia» e poi chiederebbe al
modello di non crederci. (ADR-0005)

Tre casi distinti, con **codice proprio** ciascuno:

1. **non riesco a leggere la fonte** — non-200, o parse fallito (200 con HTML al posto del JSON);
2. **lettura non credibile** — una sentinella violata;
3. **adiacenza ignota** — i due caselli sono noti ma i rami non si collegano; il messaggio porta i due
   caselli, i loro `(ramo, km)` e i due rami non collegabili.

**Tre sentinelle, in OR** (una qualsiasi basta), predicati **puri in `core/`** che restituiscono un
verdetto strutturato (quale, valore osservato, soglia):

| Sentinella | Soglia | Guasto che coglie da sola |
|---|---|---|
| età di `last-modified` contro l'orologio del Worker | **> 15 min** | CDN o pipeline ASPI ferma |
| conteggio eventi di rete | **< 20** | pipeline viva che pubblica il vuoto; **e deriva dello schema** |
| massimo `d_agg` nel feed | **> 7 giorni** | feed fossile riservito |

- **`d_agg` degrada, non accusa**: assente o non parsabile ⇒ sentinella **non disponibile**, non
  violata. È dedotto e non documentato: in OR ucciderebbe il servizio per sempre.
- Le soglie non sono arrotondamenti. 15 min perché il `fetch()` di un Worker passa per la cache di
  Cloudflare e a filo dei 60 s scatterebbe su una copia legittima; **20 e non «metà di 387»** perché
  la sospensione stagionale dei cantieri è un motivo legittimo di crollo e una soglia alta
  produrrebbe muti d'agosto; 7 giorni per sopravvivere a Ferragosto, con il rinforzo strutturale che
  oltre l'orizzonte di ~12 giorni il contenuto scade e fa scattare il conteggio da sé.
- **«Fonte spostata» non ha politica propria**: il caso insidioso — 200, JSON valido, campi
  rinominati — cade nella sentinella del conteggio, che è quindi anche il rilevatore di deriva dello
  schema.
- Il testo dell'errore porta **codice macchina, sentinella violata, valore osservato, soglia** e la
  riga **«riprovare non aiuta»**, perché a questa scala l'utente in chat *è* il sistema di
  monitoraggio e il testo dell'errore *è* la riga di log. Esempio: *«Non posso rispondere: il feed di
  ASPI risulta fermo da 3 h 41 min (ultimo aggiornamento 08:12, soglia 15 min). Riprovare non
  aiuta.»* La traduzione in prosa italiana è del **guscio**; `core/` non produce frasi.
- **Ogni invocazione registra i tre valori osservati**, perché 20 e 7 giorni sono congetture su 15 ore
  di campione e vanno corrette con dati.

### 9. Guscio MCP

- **SDK MCP v1**: `@modelcontextprotocol/sdk@^1.30.0` + `@modelcontextprotocol/ext-apps@^1.7.5` +
  `zod@^4`. Esiste una v2 ed è migliore su quasi tutto il misurabile, ma **la card è inchiodata alla
  v1**: la v2 non ha nessuna superficie MCP Apps e non sostituisce `ext-apps`. (ADR-0009)
- `WebStandardStreamableHTTPServerTransport` con `sessionIdGenerator: undefined`. **Stateless**: un
  server e un transport **per richiesta**. `McpAgent` è escluso dai fatti (porterebbe Durable Objects
  per sessioni misurate non esistere: sette `initialize` da quattro identità per conversazione), e
  l'handler HTTP a mano è escluso perché rimetterebbe in dubbio comportamento già verificato
  sull'edge. `nodejs_compat` **non serve**.
- Routing: **solo `/mcp`**; tutto il resto **404 pulito** — requisito duro, perché Claude sonda
  `/.well-known/*` in modo incondizionato anche su un server authless (tre GET prima di ogni
  `initialize`).
- **Le risposte del transport escono in SSE** (`event: message\ndata: …`), non in JSON nudo: un test
  che fa `JSON.parse` sul corpo fallisce.
- **Riscaldamento al global scope, portante**: si costruisce un `McpServer` e un transport al top
  level e si **buttano via**, tenuti vivi da una guardia `if (!RISCALDAMENTO) return 500`. Lo startup
  CPU **non è addebitato al budget per richiesta** (è limitato a parte, 1 s, applicato dal deploy), e
  ingrassare il global scope porta il freddo da 8-15 ms a **6-7 ms** sotto il tetto Free di 10 ms;
  dimagrirlo lo peggiora (startup 50→2 ms, prima richiesta 12→74 ms). **La riga della guardia è ciò
  che tiene l'oggetto referenziato** contro bundler e linter: cancellarla disfa la misura senza che
  nulla diventi rosso. Va accompagnata dal commento sul posto. (ADR-0008)
- **Authless puro** (`none`), nessuna allowlist IP, nessun rate limiting, nessun WAF: a questa scala
  non si compra prevenzione ma diagnosticabilità, e la difesa è la **rotazione del nome del Worker**.
  Trigger di escalation: **un Error 1027 osservato**. (ADR-0007)

### 10. La card (MCP Apps)

- Una resource `ui://` registrata via `ext-apps`, mime `text/html;profile=mcp-app`, con
  `_meta.ui.resourceUri` sul tool. Verificato che rende **nell'app Claude su iPhone**, con tocco
  locale, round-trip al server e **fullscreen concesso**; nessun tetto pratico alla dimensione (la
  variante da 390 KB con l'SDK reale è quella che ha reso).
- **La card non porta la citazione verbatim: è impossibile, non stretta.** Viewport inline misurato
  **343×100 px** ≈ 120 caratteri, e `t_des_it` ha **minimo 122** caratteri su 340 eventi su 340
  (mediana 200, max 405). La card è **un riassunto più un'affordance verso il fullscreen**, dove la
  tabella densa è legittima perché ci si va volendo.
- **Feature-detect obbligatorio**: `downloadFile` e `sandbox` esistono su web e **mancano su iOS**,
  cioè proprio sul canale primario. Nulla può poggiarvi.
- `safeAreaInsets` è `{0,0,0,0}` su mobile (il contrario di quanto suggeriscono le guidelines) ⇒
  padding proprio. Viewport da rileggere dopo un frame in fullscreen. `_meta.ui.domain` **da non
  impostare**. `locale` dice `en-IT` ⇒ **la lingua la decide il servizio**, non si legge dall'host.
- Build: `esbuild` genera un modulo `.generated.ts` che **esporta la stringa HTML** (non un modulo
  Text di wrangler). Il disegno di riferimento è
  `.scratch/chiusure-a14/assets/prototipo-risposta/card.html`, **da reimplementare, non da copiare**.

### 11. Superficie del tool, descrizione e istruzioni

- **Un solo tool**: `chiusure_sul_percorso(da?, a?, da_quando?, a_quando?)`, tutti opzionali,
  `title: "Chiusure sul percorso"`. Ogni tool in più è un'altra occasione perché il modello scelga
  quello sbagliato o non ne chiami nessuno: la superficie minima è l'unica mitigazione gratuita alla
  non-invocazione, che è il rischio accettato più grosso del progetto. **Nessun `elenca_caselli`**: se
  la risoluzione del nome fallisce, il posto per rimediare è l'errore della prima chiamata.
- Default: `da: "Bologna"` (gruppo), `a: "Cesena Nord"`. `da_quando`/`a_quando` ISO-8601; omessi
  valgono «da adesso a fine orizzonte».
- La `description` **esiste già, parola per parola, 2 428 caratteri**, in
  `.scratch/chiusure-a14/assets/descrizione-del-tool.md` §1, e la sorgente pronta è
  `assets/verifica-account-reale/definitivo/src/testo.ts`. **È già stata davanti al modello e tiene:
  non riscriverla.** In italiano per scelta dichiarata (il primo mestiere della stringa è farsi
  *invocare*, e l'invocazione è un match contro parole italiane).
- Le `instructions` del server portano **il solo blocco `COME COMPORRE LA RISPOSTA`**, **dalla stessa
  costante** — una sola stringa nel codice, di cui `description` e `instructions` sono due usi. Sono
  dichiarate **non portanti**: ogni riga vive anche nella `description`, perché non è verificato quale
  identità dell'host le passi al modello.
- **Le istruzioni non vanno nel risultato del tool.** Direttive dentro un risultato sono tool
  poisoning classificato, e il nostro risultato contiene testo di terzi da citare verbatim: insegnare
  al modello che lì c'è anche testo che *comanda* erode il confine da cui dipende la difesa. **La
  condizionalità la porta il dato** (`occorrenze: []`, `blocca_il_viaggio`, `copertura`,
  `orizzonte_fino_a`), non l'istruzione.
- **Nessun dizionario dei campi**: i nomi O3 sono parlanti, e ciò che manca ai quattro campi la cui
  semantica il nome non porta è un **obbligo**, che sta nel blocco della prosa. L'unica nozione che
  *deve* stare nella `description` è il **gruppo**, perché va capita **prima** di chiamare.

### 12. Piattaforma e toolchain

- **Cloudflare Workers su `*.workers.dev`, piano Free**, TypeScript su `workerd`. Unica piattaforma
  senza cold start e senza cancellazione per inattività fra quelle valutate.
- `wrangler.jsonc`: `main` sul guscio, `compatibility_date` **`2026-07-01`**, **nessun flag di
  compatibilità**, **nessun binding**, `workers_dev: true`, **`preview_urls: false`** (obbligatorio e
  verificato efficace — le preview per alias hanno entropia quasi nulla),
  `observability.enabled: true`.
- Vincoli di piattaforma da recepire: **10 ms di CPU per invocazione**, 128 MB, 50 subrequest,
  hostname immutabile dopo la registrazione in Claude, filtro **per accesso ai campi** e non per
  `JSON.stringify`. Vietato aggiungere lavoro O(payload) nel guscio.
- Toolchain: **pnpm** (`packageManager` fissato), **Biome** (lint+format), **Vitest**,
  `pnpm check` = `build:ui && typecheck && lint && test` come **cancello unico** (misurato 1,73 s).
  Tipi del runtime **generati** con `pnpm wrangler types`, non installati.
- **Due `tsconfig`**: `src/ui/` è browser (`lib: dom`), il Worker è workerd; uno solo fallisce con
  `TS2584`.
- Trappole che un agente sbaglierebbe in silenzio:
  - **pnpm blocca i postinstall**: senza `allowBuilds: { esbuild: true, workerd: true }` in
    `pnpm-workspace.yaml` il binario di workerd non si installa e `wrangler dev` non parte;
    `onlyBuiltDependencies` in `package.json` è **ignorato**. `pnpm-workspace.yaml` esiste anche
    senza workspace: è il config di pnpm, non la dichiarazione di un monorepo.
  - **Biome non legge `.gitignore` di default** (serve `vcs.useIgnoreFile`), e
    `linter.rules.recommended` è deprecato in favore di `preset`.
  - **`createTestHarness` vuole `{ workers: [{ configPath }] }`**, non `{ configPath }`, e **richiede
    Node.js** (è il fatto che chiude bun-vs-vitest).
- **Quattro esclusioni**, perché `.scratch/` è committata accanto al prodotto, e vanno scritte come
  **restrizioni** dove si può:
  - `biome.json` → `!.scratch` in `files.includes`;
  - **Vitest** → `include` ristretto a `test/**`, **mai un `exclude`** (un `exclude` sostituisce i
    default): senza questo raccoglie i test del record col config sbagliato, ed è il più insidioso
    dei quattro perché un agente non ha modo di capire che quei test non sono suoi;
  - `tsconfig.json` e `tsconfig.ui.json` → `include: ["src", "test"]`;
  - `.gitignore` → **`/src/**/*.generated.ts` ancorato**, non `*.generated.ts`: la forma nuda farebbe
    saltare a `git add` i file generati del record congelato.
- Numeri di riferimento: bundle **~210 KB gzipped** (~7 % del tetto da 3 MiB), startup **~59 ms** sul
  limite di 1 s, CPU a freddo col riscaldamento **6-7 ms**, a caldo 2-13 ms (bimodale), latenza
  Italia→MXP 0,08 s a caldo. URL in produzione già registrata:
  `https://a14-urksdlcnv3z5.matteo-badini95.workers.dev/mcp` — **il Worker non va mai rinominato**,
  né lui né il sottodominio dell'account.

### 13. Cosa è già fatto, e va copiato invece di rifatto

L'albero di prodotto **non esiste in nessuno dei due prototipi: è la loro unione.** Chi parte solo dal
guscio verificato ricostruisce la toolchain da zero.

| da (nel record, percorsi congelati) | cosa |
|---|---|
| `assets/verifica-account-reale/definitivo/src/index.ts` | il guscio verificato in produzione, **incluso il blocco `RISCALDAMENTO`** |
| `assets/verifica-account-reale/definitivo/src/testo.ts` | `DESCRIZIONE_TOOL` e `ISTRUZIONI_SERVER` **parola per parola** |
| `assets/verifica-account-reale/definitivo/wrangler.jsonc` | `compatibility_date`, `preview_urls: false` |
| `assets/prova-stack/{package.json,biome.json,tsconfig.json,tsconfig.ui.json,pnpm-workspace.yaml}` | toolchain, **incluso il `noRestrictedImports` su `src/core/**`** e l'`allowBuilds` |
| `assets/prova-stack/scripts/build-ui.mjs` | la card come stringa esportata da un `.generated.ts` |
| `assets/tabella-caselli.json` + `assets/costruisci-tabella-caselli.py` | caselli, rami, gruppi, 77 archi, copertura e componenti scritte dentro |
| `assets/campioni/` | snapshot reali del feed, dei caselli e di OSM: sono le **fixture** dei test |

**Riferimenti di design, da reimplementare e non copiare**:
`assets/prototipo-risposta/card.html` (il disegno della card) e `bozze-risposta.md` (le forme della
prosa, incluse le due varianti sul caso reale e il caso «nessuna chiusura»).

**File-trappola — sembrano fatti e non lo sono**, cinque:

- `definitivo/src/fixture.ts` — involucro O3 cablato a mano, **non è `core/`**; il suo import nel
  guscio **è il punto in cui `core/` va innestata**;
- `definitivo/src/core/rilevanza.ts` e l'omonimo in `prova-stack` — **stub**;
- `definitivo/src/ui/card.ts` — scrive «card di prova»;
- `definitivo/src/mcp/errori.ts` — praticamente vuoto;
- `riscaldamento-index.ts`, `lazy-index.ts`, `prova-mcp-ui/` — banchi di misura, non prodotto.

---

## Testing Decisions

### Cosa rende buono un test qui

Un test guarda il **comportamento esterno**: l'aritmetica e il giudizio di `core/` su dati puri, e la
**busta di protocollo** attraverso il tool. Non guarda come `core/` è organizzata dentro, non conta le
chiamate, non asserisce prosa. La regola pratica che il progetto si è dato: se un test diventa rosso,
la sola lettura possibile deve essere «ho rotto il codice» — mai «ASPI è in manutenzione», mai «la
soglia è stata ritarata di proposito».

### Il seam: uno, e il più alto

**Il `lettore` del feed è un parametro obbligatorio** — non un default, non un flag d'ambiente, non un
`if (test)`. In produzione è il `fetch` vero (scelto **solo** dal guscio, in un punto); nei test è una
fixture da `assets/campioni/`. È l'**unico** seam iniettato del progetto, ed è il più alto possibile
perché quella `fetch` è **l'unico I/O del servizio**. (ADR-0010)

Nasce dall'urto fra «il feed si legge a ogni domanda» e un cancello che, chiamando `tools/call`,
dipenderebbe dall'uptime di un terzo: in agosto le sentinelle farebbero fallire la CI
**correttamente**. Rende deterministico tutto il resto in un colpo — le tre soglie si testano *solo*
fabbricando un `last-modified` vecchio.

Respinte: **integrazione dal vivo** (un rosso ambiguo è un cancello che si ignora) e **mock del
`fetch` globale** (più fragile su `workerd`, e *nasconde* la dipendenza invece di dichiararla).
Nessun altro seam va aggiunto; `noRestrictedImports` già rende `core/` puro, e questo seam lo rende
*pilotabile*.

### Gruppo 1 — su `core/`, puri e deterministici (fuori da workerd)

Obbligatori:

- il **filtro su `c_dir`** per entrate e uscite (effetto atteso sul caso reale: andata 9→7,
  ritorno 4→2);
- il **senso per segmento** e non per tratta: Arcoveggio→Cesena Nord è decrescente su A13 e crescente
  su A14 — il test fallisce se qualcuno «semplifica» a una direzione per tratta;
- la **mezzanotte e `notte_del`**: una finestra `mar 21:00 → mer 05:00` è `notte_del` del martedì;
- l'esplosione di `indisponibilita[]` in occorrenze, sui **due modi** in cui la fonte esprime la
  ricorrenza;
- l'**estensione** di un `tratto` orientata da `c_dir`, e il divieto di ricavarla dalla coppia di
  caselli;
- i **tre predicati delle sentinelle uno per uno**, l'**OR** (un test con **una sola** violata su
  tre), e `d_agg` assente ⇒ **non disponibile** e non **violata**;
- `raggiungibile` e `prima_finestra_bloccante` sul caso dimostrativo: `A14 4.8→9.0` taglia fuori
  **solo** Borgo Panigale, **e la variante `4.8→25.0`**. Quel secondo test è **il più importante
  della suite**, perché è l'unico che sorveglia *il motivo per cui l'aritmetica è in `core/` e non nel
  modello* (con `4.8→25.0` la stessa prosa porterebbe a «esci a San Lazzaro», sbagliando).

**Congelamento delle congetture in un punto solo**: i test dei predicati ricevono **la soglia come
argomento** e provano il *verso* del confronto; i valori `15 min` / `20` / `7 giorni` sono asseriti in
**un unico test** che porta scritto di custodire una **congettura**, col campione che l'ha prodotta.
Ritarare deve essere una riga in diff.

### Gruppo 2 — attraverso il tool, solo le tre forme protocollari

Sul guscio, con `createTestHarness` su Miniflare — e **solo** queste tre, che su `core/` non
esisterebbero:

- **errore MCP senza payload** a sentinella scattata: il test guarda la busta JSON-RPC, non il
  verdetto di `core/`;
- **adiacenza ignota** ⇒ stesso errore, codice proprio;
- **404 pulito su `/.well-known`**.

Ricordare che le risposte escono in **SSE**: il corpo non è JSON nudo.

### Gruppo 3 — cosa NON si testa

- **Nessun test di performance, nessun test che dipenda da ambienti Cloudflare temporanei. Il
  cancello è locale.** Tre ragioni, e la terza decide: il banco sull'edge è un esperimento travestito
  (deploy, proof-of-work, un `tail` che ha perso 3 eventi su 6); il tetto dei 10 ms **non ha mai
  morso** (18 ms e 15 ms su due account, Error 1102 mai osservato); e **non esiste un banco locale
  onesto**, perché in locale lo startup costa 5 ms invece dei ~15 reali ⇒ un verde locale sarebbe
  *attivamente ingannevole*.
- Il **riscaldamento al global scope non è sorvegliato da un test**: misurato che lo startup di `base`
  (46-80 ms) ed `eager` (51-58 ms) si sovrappongono, quindi nessun `expect` li distingue. È difeso da
  **ADR-0008 più il commento sul posto**, e dal trigger **«un Error 1102 osservato»**.
- **Residuo accettato e scritto**: il margine sotto i 10 ms **con `core/` vera non lo rimisuriamo**.
  Con grafo, tabella, sentinelle e risoluzione della tratta nessuno sa se il servizio finito sta sotto
  il tetto. Rischio noto, con trigger, non una svista.
- **Nessuna convenzione nuova sui nomi dei test.** Proposta e respinta: nessuna convenzione nuova
  prima di aver verificato che quella esistente ha un problema.

### Prior art

`assets/prova-stack/test/core.test.ts` (unità su `core/`, fuori da workerd) e
`assets/prova-stack/test/integrazione.test.ts` (`createTestHarness` su Miniflare, incluso il 404 su
`/.well-known` e il parsing SSE) sono i due modelli da seguire: 5 test in **601 ms**, integrazione
inclusa. Le fixture sono gli snapshot reali in `assets/campioni/`, **mai dati inventati a mano dove
un campione esiste** — `fonte_testo` deve restare verbatim dalla fonte.

### Conformità (facoltativa, fuori dal cancello)

`@modelcontextprotocol/conformance` come devDependency, in uno **script a parte** contro
`wrangler dev` col lettore da fixture, **una volta in coda al lavoro**, esito registrato — **non**
dentro `pnpm check`, che deve restare un cancello da ~2 s. `@modelcontextprotocol/inspector --cli
--app-info` resta facoltativo: è l'unico controllo automatico ufficiale che tocchi il nostro `ui://`.
Per le MCP Apps **non esiste** nessuna suite di conformità.

### Il secondo cancello: il collaudo

`pnpm check` verde **è il «fatto» dell'agente AFK e finisce lì.** I tre giri osservati vivono in
`.scratch/chiusure-a14/assets/collaudo.md`, li esegue un umano, e l'agente li **lascia in posizione
senza eseguirli**, con gli esiti che **nascono scritti `NON ESEGUITO`**. Ogni giro porta la colonna
**«riapre»**, che è ciò che lo rende leggibile da chi non era presente:

1. **rifiuto** a sentinella scattata + «non richiamare il tool» con parametri diversi → riapre le
   sentinelle. È la scommessa non verificata più grossa del progetto: che un errore di protocollo il
   modello non possa ignorarlo.
2. **«nessuna chiusura»**: orizzonte esplicito, `letto_alle`, **nessun avverbio** → riapre la forma
   della risposta.
3. **card con l'involucro O3 vero**, sul connettore vero e coi dati veri → riapre forma della
   risposta e verifica UI.

I giri 1 e 2 girano su un **secondo Worker usa-e-getta** con nome sacrificabile e `lettore` puntato su
fixture, aggiunto in Claude come connettore separato e poi **rimosso**: non si tocca il connettore
vero. Un hostname nuovo **mente per ~2 minuti** (500 su `/.well-known`) — attendere.

---

## Out of Scope

- **Bot Telegram/WhatsApp e ogni secondo canale.** Restano «pelli» possibili sullo stesso servizio
  dati, come effort separato. La neutralità che le tiene aperte è la `core/` pura, non un'astrazione.
- **App nativa dedicata (Expo) con chat generativa**, e con essa il monorepo multi-deployable e le
  notifiche push. Contraddice la premessa della frizione e riporta dentro il costo di un LLM proprio.
- **Digest ricorrente, notifiche proattive, deduzione dal calendario.** A 1-2 viaggi a settimana
  sarebbero rumore. Il sistema risponde quando interrogato.
- **Traffico e incidenti in tempo reale.** Coperti da Google Maps, con fonte diversa.
- **Calcolo del percorso alternativo e del tempo aggiuntivo.** Il servizio dice cosa è chiuso e
  quando; `core/` dice quale uscita è tagliata fuori, **non da dove passare**. Riportare
  l'alternativa che ASPI scrive in `t_des_it` è invece dentro, perché è citazione.
- **Multi-utente e prodotto per terzi.** È uno strumento personale — ed è ciò che rende accettabile il
  rumore tecnico nei messaggi d'errore.
- **Concessionarie diverse da ASPI** (A22 del Brennero in testa): non un allargamento di perimetro ma
  ~20 integrazioni dati distinte, cioè un'altra destinazione. Fuori perimetro il servizio dichiara
  dove smette di vedere.
- **Rimborsi ASPI per ritardi oltre i 60 minuti.** Fonte e destinazione diverse.
- **La UI «visiva» di seconda generazione** — mappa, tempistiche visive, strade alternative, tempo
  perso, CTA rimborsi. Evoluzione dopo l'uso reale; lo spazio esiste ed è il fullscreen, e il ponte è
  la `core/` pura.
- **`cantieri.json` / `cantieri_imm.json`** (restringimenti di lunga durata) e gli altri dataset ASPI
  (traffico, meteo, divieti, tariffe). In ASPI un *cantiere* è un oggetto diverso da una chiusura:
  usare la stessa parola per due dataset porta a leggere il file sbagliato.
- **Suddivisione del lavoro fra agenti.** Non è materia di questa spec: `to-tickets` è HITL e la
  decide con l'utente presente. I confini di modulo (`core/` contro guscio, asset, card, sentinelle)
  **non sono confini di lavoro**: presi per tali darebbero fette orizzontali.

---

## Further Notes

- **Il primo tracer bullet verticale naturale** è «risponde sulla tratta di default leggendo il feed
  vero, senza gruppi e senza sentinelle»: attraversa già tool, `core/` e card. La granularità la
  decide `to-tickets` con l'utente.
- **I ticket di build vanno numerati in coda dal `23`**, nella stessa `.scratch/chiusure-a14/issues/`,
  con `Status: ready-for-agent` e **senza riga `Type:`** — mai da `01`, che sovrascriverebbe i ticket
  della mappa. La convivenza è sicura perché la frontiera di wayfinder cerca `Status: open`.
- **Trigger di riapertura**, tutti osservazioni e non date. Nessuno di questi è da anticipare:
  - **un Error 1027 osservato** ⇒ si riapre la superficie pubblica (authless);
  - **un Error 1102 osservato** ⇒ si rimisura la CPU e si riapre l'hosting;
  - **`ext-apps` pubblica una 2.x** (il trigger vero), o la v1 riceve un EOL datato, o un CVE senza
    backport ⇒ si riapre l'SDK;
  - il modello **viola un divieto** della `description` (avverbi, «non rispondere a memoria») ⇒ la
    lingua italiana della stringa è la prima variabile da ribaltare, e costa una traduzione;
  - l'**account Cloudflare** smette di essere monouso ⇒ si riapre la superficie pubblica.
- **Non asserito e dichiarato tale**: i gesti dall'app chiusa alla risposta non sono stati contati né
  cronometrati (dichiarati non interessanti). Il tratto macchina sì: **~4 s** da invio a risposta sullo
  schermo, che lascia ~6 s dei ~10 s del metro al tratto umano. È un budget di riferimento, non una
  soglia da difendere.
- **Rischi accettati, scritti perché non si scoprano dopo**: il modello può **non invocare** il tool
  (mitigazione: un tool solo, «USALO» in testa alla `description`); l'URL del feed **non è un
  contratto pubblico** e può spostarsi (si ri-deriva in ~10 minuti dal bundle Angular del sito, ed è
  la sentinella del conteggio che se ne accorge); la dipendenza da un prodotto di consumo è accettata
  perché il costo di uscita è basso — si perde il canale, non la `core/`.
- **Uso della fonte**: nessun `robots.txt` da rispettare su `viabilita.autostrade.it`, nessun rate
  limiting osservato, `Access-Control-Allow-Origin: *`. Resta **uso personale a bassissima
  frequenza** (~8 richieste al mese), non ridistribuzione — che è anche il motivo per cui inseguire la
  cadenza della fonte a 60 s è stato scartato: ~43 200 fetch al mese contro un endpoint di terzi per
  rispondere a otto domande.
