# Verifica sull'account Cloudflare reale: 1102 a freddo, preview URL, prima chiamata dal telefono

Type: task
Status: resolved
Blocked by: 18

## Question

Residuo **dichiarato e circoscritto** del [18](18-deploy-di-prova.md), che ha deployato il banco su un
account **temporaneo** (senza login, poi cancellato). Tre cose non si sono potute osservare da lì, e
tutte richiedono l'account monouso che il [09](09-superficie-pubblica-e-auth.md) ha messo come vincolo
scritto — cioè un `wrangler login` che solo l'utente può fare, più l'iPhone.

In ordine di posta in gioco:

1. **Scatta Error 1102 a isolate freddo, sul piano Free?** È l'unica domanda che può **riaprire il
   [06](06-hosting-a-costo-zero.md)**. Il 18 ha misurato la prima richiesta di un isolate nuovo a
   **18 ms di CPU** contro il tetto Free di **10 ms**, con `outcome: ok` — ma su un account il cui
   piano non è ispezionabile, e i docs concedono flessibilità solo a chi sfora «infrequently», mentre
   a 1-2 invocazioni a settimana **ogni** nostra invocazione è fredda. Da osservare su Free vero:
   deploy, attesa di sfratto dell'isolate, singola chiamata, e si guarda se torna
   `Worker exceeded resource limits` invece del payload. Se scatta, le vie sono tre e vanno pesate
   qui: dimagrire il global scope (l'SDK+`zod` valutati al top-level sono la voce dominante),
   passare al piano B Cloud Run del 06, o accettare il costo del piano Paid — che però rompe
   «costo di esercizio zero», cioè la destinazione.
2. **`preview_urls: false` sopprime davvero le preview URL.** Il 18 ha costruito il test giusto
   (gemello di controllo con `true`) e ha scoperto che sull'account temporaneo **non discrimina**:
   1042 in entrambi i casi. Da rifare sull'account reale, dove il `true` deve rendere e il `false` no.
   Portante per il 09, non cosmetico.
3. **La prima chiamata dal telefono, dentro Claude**, sull'URL definitiva: registrazione del
   connettore, una domanda, e i valori osservati in `observability`. Chiude il cold path sul canale
   reale invece che con `curl`.

Da registrare come fatti per gli agenti AFK: **URL definitiva**, `compatibility_date` usata, CPU
osservata a freddo e a caldo, ed esito dei punti 1 e 2.

**Residuo raccolto dal [17](17-descrizione-del-tool.md)**, che lo aveva indirizzato al 18 mentre il 18
si chiudeva: la descrizione del tool (2 428 caratteri, `assets/descrizione-del-tool.md` §1) **non è mai
stata davanti al modello**. Il punto 3 è la prima occasione in cui lo sarà, quindi si osserva lì —
invocazione spontanea a partire da una domanda in italiano, e rispetto delle regole di prosa. Non è una
quarta domanda ma un'osservazione da fare durante la terza; le due della bozza già dichiarate non
verificabili in un giro solo (rifiuti, «non richiamare il tool») restano alla fog sulla verifica della spec.

Igiene già decisa dal 09 e da rispettare qui: **entropia nel nome del Worker**, **preview URL
disattivate**, e **mai rinominare** Worker o sottodominio dopo la registrazione in Claude — il 18 non
ha bruciato nessun nome, quindi il vincolo arriva intatto.

## Comments

Creato risolvendo il [18](18-deploy-di-prova.md). Non è bloccato da nulla di tecnico: è bloccato
dall'utente, che deve fare `wrangler login` sull'account monouso.

---

**Sessione AFK del 28/07** *(nota scritta prima della sessione HITL: allora il ticket era ancora
aperto, e la sessione con l'utente è arrivata subito dopo — vedi `## Answer`)*. I tre punti richiedono
il login e l'iPhone, quindi nessuna delle tre osservazioni era stata fatta qui. Fatte invece le due
cose che non li richiedevano, in
[`assets/verifica-account-reale.md`](../assets/verifica-account-reale.md):

1. **La contromisura del punto 1 è stata misurata in anticipo, e la via che il punto 1 proponeva è
   nella direzione sbagliata.** Riusando la scappatoia del 18 (`deploy --temporary`, stesso account
   `Sly Cow` non reclamato, tre Worker di prova poi cancellati e verificati 404, nessun nome candidato
   bruciato), tre varianti del banco a isolate freddo forzato:

   | variante | startup | CPU prima richiesta a freddo |
   | --- | --- | --- |
   | `base` (il banco) | 46-80 ms | **9, 12, 12, 13 ms** (+ i 18 del 18) |
   | `lazy` (= «dimagrire il global scope») | **2 ms** | **74 ms** |
   | `eager` (= ingrassarlo) | 51-58 ms | **5, 6, 7 ms** |

   Il fatto strutturale che il ticket non aveva: **lo startup CPU non è addebitato al budget per
   richiesta**. Valutare un modulo al global scope è quasi gratis (limite separato, 1 s); valutarlo
   dentro l'handler si paga per intero contro i 10 ms. Quindi «dimagrire il global scope» non è una via
   d'uscita rovesciata di segno — è la via che *crea* il problema, e `lazy` peggiora di 6×. La
   direzione giusta è **ingrassarlo**: cinque righe che costruiscono un server e un transport al global
   scope e li buttano via portano la prima richiesta **sotto il tetto di 10 ms**, con separazione netta
   (max `eager` 7 < min `base` 9). Lo stateless del [12](12-stack-e-framework.md) resta intatto — gli
   oggetti sono usa-e-getta — e su `eager` passano i 5 test del banco più `biome check` col guard di
   purezza su `core/`. Patch in
   [`assets/verifica-account-reale/riscaldamento-index.ts`](../assets/verifica-account-reale/riscaldamento-index.ts).

   **Non dice se 1102 scatta**: il piano dell'account temporaneo non è ispezionabile, quindi il punto 1
   è invariato. Gli prepara la contromisura, e la rende un `if` invece di una ricerca.

2. **Checklist HITL** in §4 dello stesso asset: ordine (punto 1 prima, perché è il solo che può
   riaprire il [06](06-hosting-a-costo-zero.md)), comandi, e la separazione fra un **Worker
   usa-e-getta** per la sperimentazione e il **nome definitivo** deployato una volta sola al punto 3 —
   che è come si rispetta il «mai rinominare dopo la registrazione in Claude» del
   [09](09-superficie-pubblica-e-auth.md) mentre si sperimenta. Tre nomi con entropia da ~62 bit
   pre-generati.

## Answer

Tutti e tre i punti **osservati sull'account reale** (`3edb210a4b798170b60a22fcf2e973cf`, piano
**Free confermato dall'utente** — la condizione che al [18](18-deploy-di-prova.md) mancava). Misure,
protocollo e fatti in [`assets/verifica-account-reale.md`](../assets/verifica-account-reale.md),
Parte II; sorgente del Worker deployato in
[`assets/verifica-account-reale/definitivo/`](../assets/verifica-account-reale/definitivo/).

**1. 1102 non scatta, e il [06](06-hosting-a-costo-zero.md) non si riapre.** Cinque giri a isolate
freddo forzato: `cpuTime` **8, 15, 10 ms**, tutti `outcome: ok`. Nemmeno a **15 ms**, cioè 1,5× il
tetto Free, Cloudflare rifiuta. Ma la domanda del ticket era **mal posta come alternativa**: la sua
prima via d'uscita — «dimagrire il global scope, l'SDK+`zod` al top-level sono la voce dominante» — è
**nella direzione sbagliata**, e lo si è misurato *prima* di sapere l'esito, su account temporaneo.
Portare quella via all'estremo (SDK/`ext-apps`/`zod` dietro `await import()` nell'handler) fa crollare
lo startup **50 → 2 ms** e fa salire la prima richiesta **12 → 74 ms**: il lavoro è lo stesso, cambia
solo dove viene pagato. Da cui il fatto strutturale che il ticket non aveva: **lo startup CPU non è
addebitato al budget per richiesta** — è limitato a parte (1 s, applicato dal deploy), e valutare un
modulo lì è quasi gratis. La direzione giusta è **ingrassare** il global scope: cinque righe che
costruiscono un server e un transport e li buttano via portano il freddo a **6-7 ms**, **sotto** il
tetto, con separazione netta (max 7 < min 8) e riproducibilità su due account. **Adottato, non solo
misurato**, perché la preoccupazione del ticket resta valida nel merito anche se 1102 non scatta: a 1-2
invocazioni a settimana **ogni** invocazione è fredda, quindi dipenderemmo per sempre dalla clemenza
non documentata concessa a chi sfora «infrequently» — e il caldo bimodale osservato (2 e 13 ms) dice
che caldo/freddo non è governabile dall'esterno. Lo stateless del [12](12-stack-e-framework.md) resta
intatto (oggetti usa-e-getta), e la variante passa i 5 test del banco più il guard di purezza su
`core/`. **Correzione al 12**: il margine a freddo non è «~1,5×» né negativo come temeva il 18 — col
riscaldamento è **~1,5× di margine vero**, e va rimisurato quando `core/` è reale (+~1,2 ms dal 06).

**2. `preview_urls: false` sopprime davvero**, e il test del 18 era muto per una ragione diversa da
quella che il 18 supponeva. Con `true` **`wrangler versions upload` stampa** `Version Preview URL` e
quella URL serve MCP **200**; con `false` **la riga non c'è** e la URL di pari formato dà **1042**. Due
scoperte: **`wrangler deploy` non stampa la preview URL** con o senza il flag (i log sono identici) —
quindi il 18 costruiva l'hostname a mano, e su una costruzione a mano un 1042 non distingue «soppressa»
da «hostname sbagliato»; e **il provisioning non è istantaneo**, la stessa URL del gemello `true` ha
dato 1042 a ~4 minuti dal deploy e 200 dopo. Non era il piano dell'account temporaneo. Il
[09](09-superficie-pubblica-e-auth.md) **regge**.

**3. La descrizione del [17](17-descrizione-del-tool.md) è stata davanti al modello, e tiene.** Worker
definitivo **`a14-urksdlcnv3z5`** (~62 bit, `compatibility_date` 2026-07-01, `preview_urls: false`,
212,09 KiB gzipped, startup 59 ms), con la `description` vera da **2 427 caratteri**, le `instructions`
(874) **dalla stessa costante**, e un involucro in forma **O3** dell'[08](08-forma-della-risposta.md)
con `fonte_testo` verbatim dal campione reale: due chiusure bloccanti **che condividono la finestra**
21:00-05:00 (il caso duro dell'08) più un'area di servizio non bloccante, `eventi_in_rete` 387.
Su iPhone, chat nuova, Sonnet 5, domanda italiana che non nomina il tool: **invocazione spontanea**;
**citazione verbatim** con la prova più forte possibile, `e'` ASCII della fonte riportato invece di
essere corretto in `è` ⇒ il rilevatore di allucinazioni del [03 §4](03-canale-primario.md) **funziona
nella prosa**, come l'08 aveva previsto; **verdetto in testa** in grassetto; l'area di servizio
trattata senza alzare la voce; **le due chiusure collassate in un verdetto solo**, non in un elenco;
`letto_alle` e `orizzonte_fino_a` citati in fondo; **nessun avverbio** di incertezza. Il connettore,
aggiunto da desktop, era già attivo su mobile ([15](15-conteggio-dei-gesti.md) confermato).

**Due trappole che un agente AFK sbaglierebbe in silenzio.** (a) **Un hostname nuovo mente per ~2
minuti**: su 15 richieste subito dopo il primo deploy, una **500** e una **1042** — e la 500 è arrivata
proprio su `/.well-known/oauth-authorization-server`, cioè sul requisito duro del
[10](10-verifica-ui-su-telefono.md), quindi somiglia esattamente a un requisito rotto. Dopo ~45 s:
**12/12 puliti**, requisito confermato. (b) **`wrangler tail --format json` non emette JSONL** ma
oggetti indentati e concatenati, e **perde eventi** se lo si attacca in corsa (3 su 6 nel primo giro).

**Il vincolo del [09](09-superficie-pubblica-e-auth.md) è rispettato a metà, e la metà persa va
scritta.** Il nome del Worker porta i suoi ~62 bit e i due Worker usa-e-getta (`prova-1102`,
`prova-1102-ctrl`) sono stati cancellati. Ma il **sottodominio d'account è `matteo-badini95`**, cioè
identificante: `wrangler` **non fa scegliere** il sottodominio (la sua pagina di onboarding è 404) e la
via che funziona — aprire *Workers & Pages* — **lo deriva dalla mail**. Misurato al momento: crt.sh
riportava **0 certificati**, quindi la finestra per cambiarlo era aperta; l'utente ha scelto di
tenerlo. È un costo di **privacy, non di esposizione** — il 09 aveva già stabilito che il sottodominio
è pubblico comunque e che la difesa è il nome del Worker, che in CT non entra — ma il servizio è ora
collegabile a una persona. Da qui in poi **non si rinomina più**, né Worker né sottodominio.

**Non osservato, e dichiarato:** fullscreen non riprovato (il 10 l'aveva già concesso); testo completo
della risposta non catturato verbatim oltre al visibile; gesti non contati (il 15 li ha dichiarati non
interessanti); **rifiuti** e «**non richiamare il tool**» restano alla fog sulla verifica della spec,
come il ticket stesso prevedeva.
