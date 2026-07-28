# Come rappresentiamo una chiusura programmata

Type: grilling
Status: resolved
Blocked by: 02

## Question

Il modello dei dati del servizio: la forma in cui una chiusura programmata viene rappresentata, normalizzata e restituita. È il cuore della spec, perché è l'unico punto in cui il servizio aggiunge valore rispetto alla fonte grezza.

Da chiudere, usando `/domain-modeling` e registrando i termini in `CONTEXT.md`:

- **Il vocabolario.** Un cantiere, una chiusura, un tratto, un casello, una stazione, una finestra oraria, una ricorrenza: quali termini usiamo e quali evitiamo. La fonte userà un suo lessico; serve deciderne uno nostro e la mappatura.
- **I tipi di chiusura.** Chiusura di tratto, di entrata, di uscita, di stazione intera, di corsia: quali distinzioni sono rilevanti per la decisione "a che ora parto" e quali sono rumore da scartare.
- **La direzione di marcia.** Il punto più delicato: la raccomandazione emersa in charting è che il servizio debba normalizzare direzione e nomi dei caselli in modo esplicito e affidabile, perché un errore qui produce un verdetto sbagliato con tono sicuro. Va deciso come si rappresenta la direzione e come si verifica di averla letta bene.
- **Le finestre temporali e le ricorrenze.** Come si rappresenta "tutte le notti dal lunedì al venerdì, 22:00–06:00" in modo che una domanda su una data specifica ci si risolva sopra senza ambiguità, inclusi i casi a cavallo della mezzanotte.
- **L'interfaccia di interrogazione.** Quali parametri accetta il servizio (tratta? coppia di caselli? data? finestra oraria?) e cosa restituisce. Deve essere leggibile da un LLM senza istruzioni elaborate.
- **L'identità di un cantiere.** Se e come riconoscere lo stesso cantiere tra due letture successive — necessario solo se emerge che serve confrontare snapshot.

## Answer

Vocabolario registrato in [`CONTEXT.md`](../../../CONTEXT.md). Campioni aggiunti durante la risoluzione: [`campioni/cantieri-2026-07-27.json`](../assets/campioni/cantieri-2026-07-27.json) e [`campioni/cantieri_imm-2026-07-27.json`](../assets/campioni/cantieri_imm-2026-07-27.json) — servono a costruire la tabella caselli e non erano stati salvati dal 02.

### 1. L'unità di uscita è l'**occorrenza**, non la chiusura

`core/` restituisce una riga per coppia **(chiusura × notte)**, con `inizio`/`fine` assoluti e un solo intervallo per riga. Non eventi con finestre annidate.

Tre ragioni, in ordine di peso:

- **La fonte è incoerente e l'occorrenza la normalizza gratis.** Il 02 ha trovato che la ricorrenza è espressa in due modi diversi — a volte N `indisponibilita[]` sullo stesso evento, a volte N eventi separati (Fano compare due volte). Appiattendo, i due casi collassano nella stessa forma e il consumatore non deve gestire entrambi.
- **L'annidamento scarica sull'LLM il lavoro dove sbaglia.** Appiattire finestre a cavallo della mezzanotte è precisamente il tipo di operazione in cui un modello si sbaglia in silenzio.
- **La citazione grezza si autodocumenta.** `t_des_it` si duplica su ogni occorrenza: ogni riga porta con sé la propria prova. La duplicazione del testo lungo è il costo, ed è trascurabile — sulla tratta reale sono ~10 occorrenze.

Ciò che si perderebbe — «questo è *un* cantiere che dura due notti» — si recupera con `c_ele` esposto come **identità della chiusura**, condiviso fra le occorrenze che ne discendono. Il modello può raggrupparle se serve, ma non è obbligato a farlo per rispondere. Questo chiude anche la sotto-domanda sull'identità: `c_ele` è l'identità, stabile fra letture successive, e non serve altro.

### 2. La tratta è una **lista di segmenti**, e la direzione **non è un parametro**

La tratta è una coppia **ordinata** di caselli (o gruppi), risolta da `core/` in una lista di segmenti `(ramo, km_da, km_a)`. Multi-ramo, non un singolo intervallo.

**Il senso di marcia si deriva dall'ordine della coppia**: `da` a km minore di `a` ⇒ `senso: crescente` ⇒ si accettano gli eventi con `c_dir ∈ {P, B}`; ordine inverso ⇒ `{N, B}`. Il campo più delicato del modello non è mai esposto né all'utente né all'LLM, e l'errore che le Notes della mappa temono più di tutti — verdetto sbagliato con tono sicuro — diventa **strutturalmente impossibile** invece di essere una cosa da ricordarsi. Conseguenza da scrivere nella descrizione del tool: `da` e `a` non sono intercambiabili.

Il multi-ramo è stato scelto contro il singolo segmento più semplice, su decisione esplicita dell'utente, con un ragionamento che vale oltre questo ticket: **la complessità la paga l'agente AFK, la precisione la paga l'utente.** Dato che nessuno scrive questo codice a mano, il prezzo relativo di correttezza e semplicità è diverso dal solito — quindi si sceglie la correttezza, purché *pianificata come si deve*. Ne serve una nozione di **adiacenza fra rami** (un grafo piccolo ma vero) nella tabella caselli.

Il caso che ha forzato la decisione: fra le uscite abituali dell'utente c'è **Bologna Arcoveggio, che non sta sull'A14** — è un casello dell'A13 (codice `345`). Uscire lì significa lasciare l'A14 all'Allacciamento A14/A13 (~km 14.4) e percorrere ~3 km di A13, ramo che nello snapshot ha 24 eventi propri. Con il segmento singolo quei km sarebbero stati un buco silenzioso.

### 3. Fatti accertati sulla tabella caselli

Verificati durante la risoluzione, perché decidevano la fattibilità della lista di segmenti:

- **La tabella derivata da `cantieri.json` porta con sé lo slack, già misurato.** Non va inventato: ogni casello ha `km_min`/`km_stimato`/`km_max`. Per i caselli dell'utente: Borgo Panigale `1021` → 1.4/2.8/4.3; San Lazzaro `297` → 18.0/20.6/25.8; Cesena Nord `59` → 90.6/94.0/97.5.
- **La derivazione va fatta da due fonti, non una.** L'Allacciamento A14/A13 (km 14.4) **non compare** in `cantieri.json` ma compare come `locpri` in `previsioni.json`. La tabella si costruisce dall'unione di `cantieri.json` + `cantieri_imm.json` + i `locpri`/`locsec` di `previsioni.json`.
- **Arcoveggio non ha km in nessun dataset ASPI** — assente da `cantieri.json`, e la directory caselli dà solo coordinate. Va fissato a mano. Sull'A13 il km 0.0 è l'Allacciamento A13/A14 (`296`) e il primo casello con km derivabile è Bologna Interporto (`346`). Decisione: lo spur A13 si scrive **`km 0.0 → 3.0`**, che sovra-copre Arcoveggio di un chilometro o due.

**Principio che ha guidato tre decisioni di fila in questo ticket: sovra-riportare è l'errore accettabile, sotto-riportare no.** Un falso positivo costa un'occhiata; un falso negativo ti fa partire e trovare l'autostrada chiusa.

### 4. La rilevanza la calcola `core/`, per tipo

Nella rete lo snapshot ha 87 entrate + 63 uscite chiuse: il grosso del feed sono chiusure a caselli dove l'utente non si ferma. E lo stesso oggetto è rumore o decisivo secondo il verso — "Uscita Chiusa Bologna San Lazzaro" all'andata è irrilevante (lì l'utente *entra*), al ritorno è ciò che lo manda a Borgo Panigale.

| Tipo | Rilevante quando | Esito |
|---|---|---|
| Tratto Chiuso, Allacciamento Chiuso, Deviazione | l'intervallo km si sovrappone a un segmento della tratta | restituita, `blocca_il_viaggio: true` |
| Entrata Chiusa | il casello è (o è membro di) `da` | restituita, `blocca_il_viaggio: true` |
| Uscita Chiusa | il casello è (o è membro di) `a` | restituita, `blocca_il_viaggio: true` |
| Area di Servizio Chiusa | dentro un segmento della tratta | restituita, `blocca_il_viaggio: false` |
| Entrata/Uscita ad altri caselli | mai | **scartata** |

Scartare le entrate/uscite altrui è il giudizio che giustifica l'esistenza del servizio: è la differenza fra 7 righe e le 2 che contano, e un LLM a cui si danno 7 righe con la nota «queste due ignorale» prima o poi non le ignora. Le aree di servizio restano perché non toccano «a che ora parto» ma toccano «faccio il pieno prima», e distinguerle costa un booleano.

**Il rischio dello scarto è irreversibile, quindi il matching è su codice.** Il confronto avviene sempre su `c_unv_pnt`, mai su nome — i nomi sono ambigui per costruzione ("Cesena" `311` e "Cesena Nord" `59` sono caselli distinti; "Bologna Borgo Panigale" esiste come `1021` e `37`). La risoluzione nome→codice avviene **una volta sola all'ingresso della query**, dove può fallire in modo rumoroso invece che silenzioso.

### 5. Il tempo: un intervallo, e la notte come chiave

La query accetta `da_quando` / `a_quando`, **opzionali**, default `adesso → fine dell'orizzonte del feed` (~12 giorni). `core/` restituisce tutte le occorrenze che si sovrappongono all'intervallo.

Scartate: la **data di calendario** (arbitraria a cavallo delle 24:00 — «domani sera» restituirebbe anche la coda 05:00 della notte precedente) e l'**istante di partenza più durata** (preciso, ma infila nel servizio una stima di velocità media, cioè una decisione di prodotto nascosta nel codice, e rompe la domanda più frequente, che non è «sono in viaggio alle 22:15?» ma «a che ora conviene partire stasera?»).

L'intervallo con default aperto vince per tre ragioni: nel caso comune il modello **non fa nessuna aritmetica sulle date** — non passa parametri e riceve ~10 occorrenze da raccontare; è la forma che permette il verdetto «parti prima delle 21:00», perché il modello vede le finestre e non un sì/no già cotto, coerente col corollario del 03; ed è l'unica che non impone al servizio una semantica di «giorno».

**`notte_del` uccide l'ambiguità della mezzanotte alla radice**: ogni occorrenza porta la data in cui la finestra *inizia*. `mar 21:00 → mer 05:00` è `notte_del: 2026-07-28`. È un'etichetta strutturata, non prosa — non viola la regola della `core/` pura — e dà al modello un aggancio per dire «martedì notte» senza dedurlo da due timestamp.

Due dettagli che entrano nella spec perché un agente AFK li sbaglierebbe se non scritti:

- Gli `epoch ms` del feed sono **istanti assoluti**: la conversione è solo formattazione su `Europe/Rome`, con una libreria di timezone vera. Un offset fisso sfaserebbe le finestre di un'ora per metà dell'anno (21:00 CEST d'estate, CET d'inverno).
- Ogni occorrenza espone gli istanti in **ISO-8601 con offset esplicito** (`2026-07-28T21:00:00+02:00`), mai epoch grezzi, così il modello non converte nulla.

### 6. Interfaccia: **un solo tool**, tutti i parametri opzionali

```
chiusure_sul_percorso(da?, a?, da_quando?, a_quando?)
```

Un tool solo, non due. Ogni tool in più è un'altra occasione perché il modello scelga quello sbagliato o non ne chiami nessuno, e la non-invocazione è il rischio accettato più grosso della mappa (03 §4): **la superficie minima è l'unica mitigazione gratuita.** Un `elenca_caselli` sembra utile e non lo è — se la risoluzione del nome fallisce, il posto per rimediare è l'errore della prima chiamata, che restituisce i candidati vicini.

**Default: `da: "Bologna"`, `a: "Cesena Nord"`, dove `"Bologna"` è un gruppo.** La tabella supporta **alias di gruppo**: `"Bologna"` denota le tre uscite abituali (Borgo Panigale, San Lazzaro, Arcoveggio) e la tratta risolta è l'**unione** dei percorsi verso i membri — A14 da Cesena Nord fino a km ~2.8, più lo spur A13 0.0–3.0.

Il guadagno è sul ritorno, dove l'utente **non sa ancora dove uscirà**: il gruppo dice *quale delle tre uscite è chiusa*, che è l'informazione con cui si sceglie. Con un singolo casello di default servirebbero tre chiamate. E il ritorno non ha bisogno di sintassi propria: è la stessa chiamata coi parametri invertiti, perché il senso si deriva dall'ordine.

Il costo accettato è un falso positivo strutturale all'andata — il gruppo copre anche l'A14 fra Borgo Panigale e San Lazzaro, dove all'andata non si passa. Stessa direzione d'errore scelta altrove nel ticket, e `"Bologna"` è la parola che una persona digita davvero.

**Involucro della risposta.** Include i metadati della fonte: `last_modified` e conteggio totale degli eventi, le due sentinelle trovate dal 02. Questo ticket fissa **solo che i campi ci sono**; cosa il servizio fa quando sono in allarme resta al [ticket 11](11-fallimento-silenzioso.md).

### 7. Cosa questo fissa per i ticket a valle

- **[05 — copertura geografica](05-copertura-geografica.md)**: il modello ora *richiede* il multi-ramo, e la tratta abituale dell'utente tocca già **due strade** (A14 + A13). La domanda «quanta rete» non è più solo «tutta l'A14 o tutta la rete» ma **quanto estendere la tabella caselli**, che è l'unico artefatto con un costo di costruzione reale — il filtro sul feed resta gratis. Questo ticket non decide l'estensione.
- **[08 — forma della risposta](08-forma-della-risposta.md)**: riceve occorrenze piatte con `blocca_il_viaggio`, `notte_del`, `t_des_it` e `c_ele`. Il raggruppamento per cantiere e per notte è possibile ma non imposto.
- **[11 — fallimento silenzioso](11-fallimento-silenzioso.md)**: i campi sentinella sono nell'involucro; resta da decidere la politica.
- **Descrizione del tool MCP** (fog): la superficie è fissata — un tool, quattro parametri opzionali, coppia ordinata. Manca solo cosa restituisce visivamente, cioè il ticket 08.
- **Nuovo ticket**: [Costruire la tabella dei caselli, dei rami e dei gruppi](13-tabella-caselli.md).

## Correzione dal 05 (copertura geografica)

Il **§3** di questa risposta è **parzialmente superato**. Risolvendo [Quanta rete copriamo](05-copertura-geografica.md) è emerso un quinto endpoint ASPI che il 02 non aveva trovato — `viabilita.autostrade.it/json/caselli.json`, 641 caselli con `c_str`, `c_ram` e `n_prg_km` popolati al 100%, verificato con `curl` il 27/07/2026.

Cosa cade:

- **«Arcoveggio non ha km in nessun dataset ASPI»** è falso: `345` → **A13 km 0.6**, dato ufficiale di prima parte. La correzione a mano non serve, e lo spur A13 **non** va più scritto `km 0.0 → 3.0` (quindi nemmeno nel §6, dove il gruppo `"Bologna"` lo cita).
- **La derivazione dai feed cantieri e la terna `km_min`/`km_stimato`/`km_max` non servono più.** Esistevano per assorbire lo spread fra osservazioni ripetute di una derivazione statistica; ora c'è un km ufficiale per casello. Valgono comunque i valori ufficiali: Borgo Panigale `1021` → 4.8; San Lazzaro `297` → 22.2; Cesena Nord `59` → 93.6.
- **«La derivazione va fatta da due fonti, non una»** resta vero, ma per un motivo più stretto: `caselli.json` è un'anagrafica di **stazioni di esazione** e non contiene gli allacciamenti (solo 4 record col nome; `296` e `605` assenti, insieme ad altri 41 codici referenziati dagli eventi). I `locpri`/`locsec` di `previsioni.json` restano la fonte dell'**adiacenza fra rami**.

Cosa **non** cambia: la tratta come lista di segmenti multi-ramo, la direzione derivata dall'ordine della coppia, la nozione di adiacenza fra rami, e il principio «sovra-riportare è l'errore accettabile, sotto-riportare no». Il caso Arcoveggio motivava il multi-ramo perché quel casello sta sull'A13 e non sull'A14 — e la fonte ufficiale ora lo **conferma** invece di lasciarlo dedurre.

## Correzione dal 08 (forma della risposta): entrata e uscita si filtrano anche su `c_dir`

La tabella di rilevanza del **§4** fa match di `Entrata Chiusa` e `Uscita Chiusa` sulla **sola identità del casello** — «un'entrata conta solo se è il proprio `da`, un'uscita solo se è il proprio `a`» — senza guardare `c_dir`. È **incompleto**, ed è emerso scrivendo le bozze di risposta del [08](08-forma-della-risposta.md) su dati reali.

Sul caso reale della tratta abituale (snapshot `previsioni-2026-07-28.json`) la regola produce due affermazioni false:

| occorrenza | `c_dir` | prosa ASPI | verità sull'andata |
|---|---|---|---|
| Entrata Bologna San Lazzaro, 29/07 | `N` | «verso Bologna» | irrilevante: si va verso Ancona |
| **Uscita Cesena Nord, 31/07** | `N` | «provenendo da Ancona» | irrilevante: si arriva da Bologna |

La seconda non è un sovra-riporto benigno. Il 31/07 è una notte in cui sulla tratta **non c'è nulla**, e la regola la trasforma in *«la tua uscita è chiusa»*: sostituisce la buona notizia — il caso più frequente — con l'affermazione che più di ogni altra cambia il comportamento dell'utente.

**Quanto è comune**, su due snapshot: le entrate direzionali (`c_dir ≠ B`) sono 50/87 e 44/76 (**57-58%**), le uscite 46/63 e 39/53 (**73-74%**). Circa metà delle direzionali punta nel verso sbagliato per un dato viaggio ⇒ **~29% delle entrate e ~37% delle uscite al proprio casello riportate a torto.**

**Il filtro non introduce sotto-riporto**, che questo ticket vieta — verificato incrociando `c_dir` con la prosa indipendente: su **279 entrate/uscite nei due snapshot, 0 incoerenze**. `c_dir = B` coincide esattamente con `t_des_dir_it = "in entrambe le direzioni"`; ogni `N` e ogni `P` nomina una direzione sola. **Non esiste un caso in cui `c_dir` sia direzionale e la chiusura sia in realtà bidirezionale**, che è il solo modo in cui il filtro potrebbe far perdere una chiusura vera. (`t_des_dir_it` resta vietato come *fonte* della direzione: qui è usato solo come corroborante indipendente.)

Regola corretta, che sostituisce le righe `Entrata Chiusa` e `Uscita Chiusa` della tabella del §4:

> Un'`Entrata Chiusa` al casello `da` è rilevante **se `c_dir` è compatibile col senso del segmento su cui quel casello sta**; idem `Uscita Chiusa` per `a`. Il senso è **per segmento** e non per tratta, quindi si prende quello del segmento del ramo del casello.

Effetto misurato sul caso reale: andata **9 → 7** occorrenze, ritorno **4 → 2**. Le quattro rimosse sono falsi positivi verificabili a mano nella prosa di `t_des_it`. Riproducibile con [`assets/prototipo-risposta/filtra-tratta.py`](../assets/prototipo-risposta/filtra-tratta.py), che implementa entrambe le regole (`--senza-senso` per questa così com'è scritta).
