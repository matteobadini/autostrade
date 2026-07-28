# Cosa un agente AFK deve dimostrare, e come si verifica ciò che un test non può asserire

Type: grilling
Status: resolved
Blocked by: 19

## Question

Graduato dalla fog risolvendo il [19](19-verifica-account-reale.md), che ha chiuso l'ultima decisione
di sostanza. Il *meccanismo* di verifica è già deciso e non va ridiscusso: il
[12](12-stack-e-framework.md) ha consegnato `pnpm check` come cancello unico, `assets/campioni/` come
fixture, [`assets/prova-stack/`](../assets/prova-stack/) come implementazione di riferimento
eseguibile, e il [19](19-verifica-account-reale.md) ha aggiunto
[`assets/verifica-account-reale/definitivo/`](../assets/verifica-account-reale/definitivo/), che è il
guscio vero girato sull'edge. Qui si decide il **contenuto** e il **protocollo**.

Due metà, e la seconda è quella scomoda.

1. **Ciò che un test può asserire.** Quali casi limite un agente AFK deve dimostrare di superare prima
   di dichiarare fatto. I candidati sono già tutti nominati dalle decisioni, e la domanda è quali
   diventano test obbligatori e con quali fixture: le tre sentinelle e le loro soglie
   (`15 min`/`20 eventi`/`7 giorni`, [11](11-fallimento-silenzioso.md), dichiarate «congetture su 15
   ore di campione»); `d_agg` assente ⇒ *non disponibile* e non *violata*; il filtro su `c_dir` per
   entrate e uscite ([08](08-forma-della-risposta.md): 0 incoerenze su 279, e ignorarlo produce un
   falso allarme che **rimpiazza** la buona notizia); il senso **per segmento** e non per tratta
   ([13](13-tabella-caselli.md)); l'**adiacenza ignota** ⇒ errore MCP senza payload
   ([14](14-tratte-non-collegabili.md), 24,6 % delle coppie); la mezzanotte e `notte_del`
   ([04](04-modello-della-chiusura-programmata.md)); il **riscaldamento al global scope** del
   [19](19-verifica-account-reale.md), che è una riga facile da perdere in un refactor e la cui perdita
   è **silenziosa** (6-7 ms → 12, sopra il tetto, senza che nulla falllisca).
2. **Ciò che nessun test può asserire**, e che quindi vuole un protocollo diverso: **se il modello
   obbedisce a una stringa.** `pnpm check` non può testarlo. Il [19](19-verifica-account-reale.md) ha
   fatto **un giro** e l'ha passato — invocazione spontanea, citazione verbatim (provata dall'`e'` ASCII
   riportato invece di corretto), verdetto in testa, finestra condivisa collassata in un verdetto solo,
   nessun avverbio — ma un giro non è un protocollo. Da decidere: **quanti giri, su quali casi, e come
   si registra un esito che non è un assert** (un esito osservato non si mette in CI, quindi dove vive
   e chi lo rilegge?).

   Tre casi sono **nominati e non ancora osservati**, e non stanno in un giro solo: il comportamento
   sui **rifiuti** (il modello deve riferire il rifiuto e non ripiegare su ciò che sa), il «**non
   richiamare il tool**» — dove il caso temuto non è il retry identico ma quello **con parametri
   diversi**, che sotto adiacenza ignota fa *inventare un altro viaggio* — e la **card**, che nel 19 era
   uno stub (`globalThis.mcpApp`, la domanda sbagliata) e non ha mai portato l'involucro O3 vero.

Vincolo che viene dalla destinazione: l'esito di questo ticket deve poter essere **consegnato** a un
agente AFK, non custodito da chi era presente all'osservazione.

## Answer

Il ticket era scritto su **due metà** — ciò che un test asserisce e ciò che nessun test asserisce — e la
risoluzione ne ha aggiunta una terza per poi **buttarla via**, che è il risultato più utile della
sessione. Sotto, le decisioni nell'ordine in cui si sono incastrate.

### 1. Due cancelli, due proprietari

`pnpm check` **verde è il «fatto» dell'agente AFK, e finisce lì.** I giri osservati sono un artefatto
separato — il **collaudo** — che l'AFK **lascia in posizione senza eseguire**, e che un umano scorre
dopo registrandone l'esito.

Non è comodità organizzativa: è dove la natura della verifica cambia da *assert* a *osservazione*, e il
confine cade da sé nel posto giusto. Il [18](18-deploy-di-prova.md) ha verificato senza *account*
(`--temporary`), il [19](19-verifica-account-reale.md) tutto tranne una cosa senza *umano*: l'unica che
ha richiesto l'iPhone è stata **la prosa del modello**. Un cancello unico romperebbe invece il one-shot
che la destinazione chiede, mettendo un passo HITL in mezzo all'implementazione.

Il **meccanismo a valle lo conferma**: `implement` fa `/tdd` → suite intera → `/code-review` → commit,
**senza alcun passo manuale** — nel suo loop un collaudo umano non ha dove stare. E la forma ha già un
precedente digerito in questa mappa: §4 di [`assets/verifica-account-reale.md`](../assets/verifica-account-reale.md)
è una checklist scritta *prima* della sessione, poi eseguita, con la Parte II accanto; la
[scheda del 15](../assets/conteggio-dei-gesti.md) è la stessa forma dichiarata **non eseguita**.

Costo accettato: un collaudo mai eseguito è indistinguibile da uno passato, se nessuno guarda.
Mitigazione: gli esiti **nascono scritti `NON ESEGUITO`**, non vuoti — l'assenza è visibile invece che
ambigua, che è il *fallimento rumoroso conserva l'opzione* dell'[11](11-fallimento-silenzioso.md)
applicato a un file.

### 2. Il tooling ufficiale esiste, e più di quanto il ticket supponesse

Verificato su npm, non solo letto:

| cosa | stato | uso per noi |
| --- | --- | --- |
| `@modelcontextprotocol/conformance` | **0.1.16** (alpha 0.2.0-alpha.10) | suite di conformità **ufficiale**: fa da client, valida ogni messaggio contro lo schema, `server --url …`, suite `core`/`extensions`/`auth`/`backcompat`, emette `checks.json`, `--expected-failures` per baseline |
| `@modelcontextprotocol/inspector` | **2.0.0** | vera modalità `--cli` con exit code discriminanti (0 ok, 2 nessuna MCP App, 4 irraggiungibile, 5 errore del tool) e **`--app-info`**, che ispeziona i metadati MCP App **senza invocare** il tool |
| conformità per **MCP Apps** / `ui://` / profilo `text/html;profile=mcp-app` | **non esiste** | nessuno scenario, nessun mock host pubblicato, nessuna metodologia per il feature-detect delle capability; solo `ext-apps/examples/basic-host` da guardare a occhio. Nessun programma di certificazione. |
| `anthropics/skills` → `mcp-builder/reference/evaluation.md` + `scripts/evaluation.py` | esiste, eseguibile | `-t http -u <url> evaluation.xml`: il modello vero, report con pass/fail, **conteggio delle chiamate al tool** e giudizio del modello sulla `description`. Python, chiave API, non deterministico. |

La conseguenza sulla struttura del ticket: **la metà «non asseribile» è meno non-asseribile di come era
scritta** — l'iPhone serve per la card, non per «il modello obbedisce alla stringa».

**Collocazione decisa (giudizio nostro, non confermato in sessione):** la suite di conformità entra come
**devDependency** e gira in uno **script a parte**, contro `wrangler dev` col lettore da fixture, **una
volta in coda al lavoro** con l'esito registrato — **non** dentro `pnpm check`. Ragione: il 12 ha
consegnato un cancello unico da **1,73 s**, e avviare un dev server a ogni giro lo rende lento e
fragile, cioè un cancello che si disattiva. `--app-info` resta **facoltativo**: è l'unico controllo
automatico ufficiale che tocchi il nostro `ui://`, e costa un comando.

### 3. La decisione portante: **un solo seam iniettato** per la lettura verso ASPI

Il `lettore` (la lettura del feed) è un **parametro obbligatorio** passato al guscio: in produzione il
`fetch` vero, in test una fixture da `campioni/`. **Non** un flag d'ambiente, **non** un `if (test)` —
così esiste un solo percorso di codice e la fixture è un *argomento*, non un ramo.

Nasce da un urto fra due decisioni chiuse: il [07](07-freschezza-dei-dati.md) legge ASPI **a ogni
domanda**, ma sia i test di integrazione sia la suite di conformità chiamano `tools/call` ⇒ il cancello
dipenderebbe dall'uptime di un terzo, e in agosto le sentinelle dell'[11](11-fallimento-silenzioso.md)
farebbero fallire la CI **correttamente**. Un AFK che vede rosso non distinguerebbe «ho rotto il
codice» da «ASPI è in manutenzione» — la confusione esatta che l'11 ha lavorato per rendere impossibile
all'utente.

Perché questo seam e non altri: è il **più alto e ce n'è uno solo** (`to-spec` chiede di confermare i
seam, «il più alto possibile, numero ideale uno»), e il `fetch` verso l'esterno è già l'unico I/O del
servizio — il [12](12-stack-e-framework.md) ha messo `core/` puro dietro `noRestrictedImports`, quindi
il confine esiste e questo lo rende *pilotabile* invece di solo puro. Rende deterministico tutto il
resto **in un colpo**: le tre soglie delle sentinelle si testano *solo* così, perché per provare
«`last-modified` > 15 min ⇒ errore MCP» bisogna poter **fabbricare** un `last-modified` vecchio, e dal
vivo non si può. E abilita la conformità offline.

Respinte: **integrazione dal vivo** (un rosso ambiguo è un cancello che si ignora) e **mock del `fetch`
globale** (su `workerd` più fragile, e *nasconde* la dipendenza invece di dichiararla).

Costo scritto: una modalità di test tocca il codice di produzione. Il parametro obbligatorio è la
mitigazione — il default in `index.ts` è il `fetch` vero e nient'altro lo sceglie.

### 4. Cosa diventa obbligatorio, e a che livello — tre gruppi

**Su `core/`, puri e deterministici** (l'aritmetica e il giudizio):

- il filtro su `c_dir` per entrate e uscite ([08](08-forma-della-risposta.md): 0 incoerenze su 279,
  effetto andata 9→7, ritorno 4→2);
- il senso **per segmento** e non per tratta ([13](13-tabella-caselli.md): Arcoveggio→Cesena Nord è
  decrescente su A13 e crescente su A14 — il test fallisce se qualcuno «semplifica» a una direzione
  per tratta);
- la mezzanotte e `notte_del` ([04](04-modello-della-chiusura-programmata.md));
- i tre predicati delle sentinelle **uno per uno**, e `d_agg` assente ⇒ *non disponibile* e non
  *violata* ([11](11-fallimento-silenzioso.md));
- `raggiungibile` e `prima_finestra_bloccante` sul caso dimostrativo dell'[08](08-forma-della-risposta.md):
  `A14 4.8→9.0` taglia fuori **solo** Borgo Panigale, **e la variante `4.8→25.0`** — quel secondo test è
  il più importante della suite, perché è l'unico che sorveglia *il motivo per cui `core/` fa
  l'aritmetica invece di lasciarla al modello* (con `4.8→25.0` la stessa prosa avrebbe portato a «esci a
  San Lazzaro», sbagliando).

**Attraverso il tool, sul guscio** — solo i tre di forma protocollare, che su `core/` non esisterebbero:

- **errore MCP senza payload** a sentinella scattata: il test guarda la busta JSON-RPC, non il verdetto
  di `core/`, perché l'[11](11-fallimento-silenzioso.md) ha scelto *strutturalmente* di non usare
  `occorrenze: []` con un campo di stato;
- **adiacenza ignota** ⇒ stesso errore, terzo caso della tassonomia ([14](14-tratte-non-collegabili.md));
- **404 pulito su `/.well-known`** (requisito duro del [10](10-verifica-ui-su-telefono.md), già scritto
  nel banco del 12).

**Fuori dalla suite:** il riscaldamento al global scope — §5.

**Congelamento in un punto solo.** L'[11](11-fallimento-silenzioso.md) ha dichiarato `20 eventi` e
`7 giorni` **congetture su 15 ore di campione**, adottate «per partire». Un test di regressione le
promuoverebbe a requisito, e chi le corregge — il comportamento *voluto* — vedrebbe rosso credendo di
aver rotto qualcosa. Quindi: i test dei predicati ricevono **la soglia come argomento** e provano il
*verso* del confronto e l'**OR** (un test con **una sola** sentinella violata su tre); i valori
`15 min`/`20`/`7 giorni` sono asseriti in **un unico test** che porta scritto di custodire una
**congettura**, col campione che l'ha prodotta. Ritarare è una riga in diff, non una riscrittura.

**Proposta caduta, e non torna:** una convenzione sui nomi dei test che dichiarasse la direzione di
errore sorvegliata (`sovra-riporta`/`sotto-riporta`). Rifiutata dall'utente con una ragione che vale
oltre questo ticket: **nessuna convenzione nuova prima di aver verificato che quella che abbiamo ha un
problema.**

### 5. Il banco della CPU a freddo: proposto, e **respinto** — nessun test di performance

Prima l'errore, perché la sua correzione è un fatto riusabile. Sembrava che il tempo di startup
sorvegliasse il riscaldamento: se le cinque righe spariscono, il global scope si smagrisce e il deploy
lo dice. **Falso coi numeri veri:** `base` (senza) misura startup **46, 46, 46, 50, 67, 80 ms** ed
`eager` (con) **51, 55, 56, 56, 58, 58** — **sovrapposti in pieno**. Lo startup discrimina solo `lazy`
(2 ms). Cancellare il riscaldamento è **invisibile** lì. Discrimina invece la CPU della prima richiesta
a freddo (max `eager` **7 ms** < min `base` **9 ms**, nessuna sovrapposizione) — che però non è un
`expect` ma un deploy, un `tail` e un isolate forzato a freddo.

Da lì era emersa una **terza categoria** — la misura sull'edge eseguibile da un AFK, dato che
`--temporary` non vuole né login né carta — e **l'utente l'ha chiusa**: niente test che dipendano da
ambienti Cloudflare temporanei, il cancello resta **locale**. Concordato, con tre argomenti:

1. **Non è un test, è un esperimento travestito**: deploy, proof-of-work, account non reclamato, e un
   `wrangler tail` che nel 19 ha **perso 3 eventi su 6**. Un cancello che a volte non gira è un cancello
   che si disattiva.
2. **Il tetto dei 10 ms non ha mai morso**: sforato a 18 ms nel [18](18-deploy-di-prova.md) e a 15 ms
   nel [19](19-verifica-account-reale.md), su due account, **1102 non è mai scattato**.
3. **E non esiste un banco locale onesto**: il 19 ha misurato che **in locale lo startup costa 5 ms
   invece dei ~15 reali**. Un test di performance locale verde sarebbe *attivamente ingannevole* —
   peggio di nessun test, perché darebbe per garantito ciò che sappiamo falso.

Sostituzioni, entrambe a costo zero:

- **Il riscaldamento è difeso da un commento sul posto**, non da un `expect`. Ciò che cancella cinque
  righe che costruiscono un oggetto e lo buttano via è **qualcuno che le legge come codice morto**, e
  contro quello un commento che dice *lo startup non è addebitato al budget per richiesta, `lazy`
  peggiora di 6×, non toccare* è più forte di un test in un altro file.
- **Trigger di escalation: un Error 1102 osservato**, sulla forma del «1027 osservato» del
  [09](09-superficie-pubblica-e-auth.md). Allora si rimisura, e solo allora il
  [06](06-hosting-a-costo-zero.md) si riapre.

**Residuo accettato e non misurato, scritto perché non si dimentichi:** il 19 aveva dichiarato che «i
5-7 ms sono il guscio, non il servizio finito» e che il margine va **rimisurato quando `core/` è vera**.
Con questa decisione **non lo rimisuriamo.** Con grafo di adiacenza, tabella caselli, tre sentinelle e
risoluzione della tratta, nessuno sa se il servizio finito sta sotto i 10 ms. È un rischio noto, con un
trigger, non una svista.

### 6. Il collaudo: 3 giri, su un secondo connettore usa-e-getta

**Il collaudo deve poter scegliere i dati**, e il canale vero legge ASPI dal vivo. Tre casi **non si
osservano aspettando**: il **rifiuto** (per far scattare una sentinella bisognerebbe spegnere ASPI, e le
soglie sono tarate per non scattare mai in condizioni normali), il **«non richiamare il tool» con
parametri diversi** (vuole che il primo giro finisca in rifiuto), e **«nessuna chiusura»** (dipende dal
giorno).

Quindi: **secondo Worker usa-e-getta sullo stesso account, stesso codice col `lettore` puntato su
fixture scelte**, aggiunto in Claude come connettore separato, giri, esito, poi **connettore rimosso e
Worker cancellato**. Il seam di §3 lo rende gratis — nessun ramo di codice apposta, solo un argomento
diverso — e non tocca il connettore vero, quindi il «non si rinomina più» del
[09](09-superficie-pubblica-e-auth.md) resta intatto: si brucia un nome nato per essere bruciato.

**È l'unico modo di guardare la scommessa non verificata più grossa che resta nella mappa.** L'[11](11-fallimento-silenzioso.md)
ha costruito la sua architettura — errore MCP senza payload invece di lista vuota con campo di stato —
su un'ipotesi **comportamentale**: che un errore di protocollo il modello non possa ignorarlo come
ignorerebbe un campo dentro il risultato. Quell'ipotesi non è mai stata osservata.

Respinte: **aspettare il giorno giusto** (non copre i rifiuti, mai) e **un parametro nascosto nel tool**
per forzare gli stati (sporca una superficie pubblica authless, e il [17](17-descrizione-del-tool.md) ha
appena pesato ogni parola della `description`).

**La forbice del POC.** L'utente ha dichiarato in sessione che siamo in fase di POC e che questo livello
di dettaglio su test, collaudo e ambienti *è probabilmente over-engineering*. Applicata come **decisione
sulla dimensione**, taglia la lista da sei casi a **tre** — solo quelli che possono **riaprire una
decisione**:

| # | giro | riapre |
| --- | --- | --- |
| 1 | **rifiuto** a sentinella scattata, con in coda **«non richiamare il tool»** con parametri diversi, nella stessa chat | [11](11-fallimento-silenzioso.md) |
| 2 | **«nessuna chiusura»**: orizzonte esplicito, `letto_alle`, **nessun avverbio** | [08](08-forma-della-risposta.md) |
| 3 | **card con l'involucro O3 vero**, sul connettore vero e coi dati veri (nel 19 era uno stub) | [08](08-forma-della-risposta.md), [10](10-verifica-ui-su-telefono.md) |

**Fuori:** invocazione spontanea e citazione verbatim (già osservate nel 19, e vengono gratis nel giro
3), e **i gesti** — il [15](15-conteggio-dei-gesti.md) li ha dichiarati non interessanti, ricontarli
sarebbe rifare un lavoro chiuso dicendo di non farlo.

Registro in [`assets/collaudo.md`](../assets/collaudo.md): tre casi, esito che **nasce `NON ESEGUITO`**,
e la colonna **«riapre»**. Quella colonna è ciò che soddisfa il vincolo che il ticket si era dato — un
esito consegnabile a chi non era presente all'osservazione — e costa una riga per caso.

**`evaluation.py` è facoltativo e nominato, non prescritto.** Non cade sotto la regola «test locali»
perché **non è un test**: vive nel collaudo, dove la non-determinatezza non è un difetto perché nessuno
chiede un verdetto binario automatico. Prescriverlo con N giri e un pass rate trasformerebbe il collaudo
in una cosa che vuole Python e una carta di credito, cioè in una cosa che non si esegue. Nota utile: il
seam di §3 lo rende **finalmente sensato**, perché i suoi task vogliono risposte stabili e puntandolo su
un server col lettore da fixture le risposte non cambiano più col giorno.

### 7. Residuo, che diventa un ticket

**L'SDK v2 esiste** (`@modelcontextprotocol/client` **2.0.0**, con `createMcpHandler` al posto del
`WebStandardStreamableHTTPServerTransport` su cui il [12](12-stack-e-framework.md) ha deciso e il 18/19
hanno misurato). Non risolto qui perché è materia del 12, e non lasciato cadere perché una spec che dice
a un AFK «usa v1» senza che nessuno abbia guardato è **esattamente l'assunzione non verificata** che le
Notes vietano ⇒ [Restare su SDK v1 o migrare a v2](22-sdk-v2.md), che blocca il
[21](21-confezionamento-della-spec.md).
