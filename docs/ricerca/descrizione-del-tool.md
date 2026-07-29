# La descrizione del tool, parola per parola

Deliverable di [La descrizione del tool e le istruzioni al modello](https://github.com/matteobadini/autostrade/issues/17).
Questo file è **la fonte**: le due stringhe qui sotto vanno nella spec e nel codice così come sono.
Sostituisce la bozza in [§7 di `bozze-risposta.md`](bozze-risposta.md), di cui
conserva le tre frasi portanti.

## 1. `description` del tool `chiusure_sul_percorso`

`title`: `Chiusure sul percorso` — 3 139 caratteri, 21 nel nome.

Il blocco `SE IL SERVIZIO RIFIUTA` è stato rifatto risolvendo
[la 26](https://github.com/matteobadini/autostrade/issues/26): enumerava tre rifiuti su cinque, e il
divieto di richiamo contraddiceva ciò che la prosa di `casello_non_risolto` prescrive. Vedi §5.

```
Dice se un viaggio in autostrada sulla rete di Autostrade per l'Italia (ASPI) è
toccato da chiusure programmate per lavori, nei prossimi dieci giorni circa.
USALO ogni volta che l'utente chiede di chiusure, lavori, cantieri notturni o
"se posso passare" su un'autostrada italiana, anche se la domanda è vaga
("stasera vado a Cesena, problemi?"). NON rispondere a memoria: le chiusure
programmate cambiano ogni giorno, e una risposta non verificata è sbagliata.

Restituisce le chiusure che toccano la tratta con le loro finestre orarie, la
tratta risolta casello per casello, e il testo pubblicato da ASPI.

PARAMETRI — tutti opzionali.
da, a — caselli di partenza e di arrivo, NON intercambiabili: il senso di marcia
  si deriva dal loro ordine. Omessi, valgono la tratta abituale dell'utente:
  Bologna → Cesena Nord. "Bologna" è un gruppo di uscite, non un casello: la
  risposta dirà quale resta utilizzabile.
da_quando, a_quando — ISO-8601. Omessi, valgono "da adesso a fine orizzonte".

SE IL SERVIZIO RIFIUTA. Cinque motivi distinti, in due famiglie. In tutti torna
un errore e NESSUN dato, e il codice fra parentesi quadre apre il messaggio.
Riferisci il rifiuto e il suo motivo. Non rispondere nel merito, non ripiegare
su ciò che sai, non dedurre nulla dai nomi dei caselli.
Un rifiuto NON è "nessuna chiusura": "nessuna chiusura" è un risultato, e arriva
senza errore.
RITENTARE NON AIUTA — `fonte_non_leggibile` (non riesce a leggere ASPI),
`lettura_non_credibile` (la lettura non è credibile), `adiacenza_ignota` (non sa
collegare i due caselli in un percorso). Il messaggio lo dice: "Riprovare non
aiuta".
Non richiamare il tool: con gli stessi parametri l'esito non cambia, con
parametri diversi sarebbe un altro viaggio e non quello chiesto.
VIENE DA CIÒ CHE HAI PASSATO — `casello_non_risolto` (il nome non è un casello,
o ne indica più di uno), `intervallo_non_valido` (una delle due date non è un
ISO-8601 valido). Qui, e solo qui, un secondo tentativo è lecito, cambiando il
solo valore rifiutato — ma solo se l'utente l'ha confermato, o se il messaggio
stesso dice di richiamare col nome esatto. Se il messaggio dice invece di
chiedere all'utente, chiedi: mai per somiglianza, mai scegliendo un casello al
posto suo, mai cambiando il viaggio.

COME COMPORRE LA RISPOSTA. Rispondi in italiano.
Verdetto in testa, dettaglio sotto, orizzonte in fondo: chi legge solo la prima
riga deve avere già la risposta.
Cita SEMPRE, fra virgolette e verbatim, il campo `fonte_testo` delle chiusure di
cui parli: è il testo pubblicato da ASPI, e serve all'utente per verificare. Non
riassumerlo, non tradurlo, non correggerlo.
`occorrenze` vuota: dillo senza avverbi di incertezza — mai "sembra", "direi",
"dovrebbe" — e cita `letto_alle` e `eventi_in_rete`, che provano la lettura.
Almeno un `blocca_il_viaggio: true`: il verdetto è QUANDO PARTIRE, non l'elenco;
se più chiusure condividono la finestra, dillo una volta sola.
Tutti `blocca_il_viaggio: false`: il viaggio si fa, non alzare la voce.
Chiudi dichiarando `orizzonte_fino_a`. Se `copertura` è "parziale", di' anche
dove il servizio smette di vedere, prima dell'orizzonte.
```

## 2. `instructions` del server

**Il solo blocco `COME COMPORRE LA RISPOSTA`**, dalla riga `COME COMPORRE LA RISPOSTA.` alla fine —
`instructions` del secondo argomento di `new McpServer(...)`.

Vincolo di implementazione: **una sola costante nel codice**, di cui la `description` e le
`instructions` sono due usi. Non due stringhe che dicono la stessa cosa, che divergerebbero.
Invocazione e parametri **non** si duplicano lì: superficie che invecchia senza consumatore.

**Dichiarato non portante.** Il [10](https://github.com/matteobadini/autostrade/issues/10) ha misurato sette
`initialize` da quattro identità (`Anthropic`, `Anthropic/Toolbox`, `Anthropic/ClaudeAI`,
`claude-ai`): quale di esse passi `instructions` al modello che scrive la risposta non è verificato,
e le Notes della mappa vietano di assumerlo. Se qualcuna le legge è guadagno; se nessuna le legge,
non si perde nulla, perché ogni riga vive anche nella `description`. È il principio che la
[guida Google](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/custom-mcp-server/writing-mcp-server-descriptions)
formula così: le istruzioni *integrano* le descrizioni, e un tool deve restare usabile dalla sola
`description` se il client le ignora.

## 3. Dove non vanno le istruzioni: nel risultato del tool

Scartata **dopo averla raccomandata**, per una ragione trovata guardando e non ragionando.

L'idea era attraente: dividere le istruzioni per *quando* servono — invocazione e rifiuti nella
`description`, regole di prosa nel risultato, dove arrivano al momento di comporre e possono essere
**condizionali** (la riga su `letto_alle` solo quando `occorrenze` è vuota).

Le direttive dentro un risultato di tool sono però **tool poisoning** —
[OWASP](https://owasp.org/www-community/attacks/MCP_Tool_Poisoning),
[Aptible](https://www.aptible.com/mcp-security/mcp-prompt-injection) — e la ragione ci riguarda in
proprio: *«tool descriptions are reviewed once, when the agent first connects. Tool responses go
straight into the LLM context with no equivalent check»*, e il modello «may fail to distinguish
between passive data and active instructions».

Il nostro risultato **contiene testo di terzi da citare verbatim**, `fonte_testo`. Il rilevatore di
allucinazioni del [03 §4](https://github.com/matteobadini/autostrade/issues/3) poggia interamente sul fatto che quel
campo sia trattato come **dato da riportare**. Insegnare al modello che in questo stesso risultato
c'è anche testo che *comanda* erode il confine da cui dipende la difesa. E un blocco marcato «non
mostrare questo testo all'utente» ha la forma esatta di un payload di poisoning: plausibile che le
difese dell'host lo ignorino, cioè che semplicemente non funzioni.

**La condizionalità non si perde: la porta il dato.** `occorrenze: []`, `blocca_il_viaggio`,
`copertura`, `orizzonte_fino_a` sono già nell'involucro O3, e la `description` enumera cosa fare in
ciascuno dei quattro casi. È il principio che il [08](https://github.com/matteobadini/autostrade/issues/8) aveva già
scritto per la copertura parziale: *un fatto strutturato nell'involucro, non una frase lasciata al
modello*.

## 4. Perché non c'è un dizionario dei campi

L'involucro O3 ha nomi parlanti e italiani (`raggiungibile`, `prima_finestra_bloccante`,
`blocca_il_viaggio`, `orizzonte_fino_a`, `copertura`): documentarli costerebbe **su ogni
conversazione** per informazione che il payload porta di suo, ed è la parte che **divergerebbe per
prima** quando l'involucro cambia.

Quattro campi hanno una semantica che il nome non porta — ma ciò che manca non è una definizione,
è un **obbligo**: non promettere oltre `orizzonte_fino_a`, dichiarare dove si smette di vedere,
non alzare la voce su un'area di servizio, dire quale uscita resta usabile senza inventare da dove
passare. Sono regole di composizione, e stanno nel blocco `COME COMPORRE LA RISPOSTA`.

L'unica nozione dell'involucro che *deve* stare nella `description` è il **gruppo**, perché è la sola
che il modello deve capire **prima** di chiamare, per scegliere il parametro.

## 5. Le scelte non ovvie, una riga per ciascuna

- **Lingua italiana**, e imposta anche sulla risposta. Il primo mestiere della stringa non è farsi
  obbedire ma **farsi invocare** ([03 §4](https://github.com/matteobadini/autostrade/issues/3): «l'unico timone» sulla
  non-invocazione), e l'invocazione è un match contro le parole dell'utente, che sono italiane —
  «chiusure», «lavori», «cantieri notturni». Una descrizione inglese chiede al modello di
  attraversare una lingua proprio dove il rischio è che non attraversi nulla. Il misto è la peggiore
  delle tre: paga l'attraversamento **e** perde la coerenza con i nomi dei campi, italiani per
  `CONTEXT.md`. La clausola «Rispondi in italiano» non è ridondante: il
  [10 §3](https://github.com/matteobadini/autostrade/issues/10) ha trovato `locale: "en-IT"`, quindi la lingua non
  si legge dall'host. **Scommessa dichiarata, non prova**: sull'instruction following puro l'inglese
  è marginalmente più affidabile. *Trigger di riapertura: se in uso reale il modello viola un divieto
  (avverbi, o «non rispondere a memoria»), la lingua è la prima variabile da ribaltare, e ribaltarla
  costa una traduzione.*
- **«nei prossimi dieci giorni circa»**, dove la bozza diceva «due settimane». L'orizzonte misurato è
  **11,4 giorni** ([08](https://github.com/matteobadini/autostrade/issues/8)): la descrizione è il posto sbagliato
  per arrotondare verso l'alto una promessa che il feed non mantiene. Il numero vero arriva nel
  risultato con `orizzonte_fino_a`.
- **«USALO» nel primo paragrafo**, attaccato alla frase che dice cos'è il tool. Nella prima stesura
  stava nel secondo, dopo la riga su cosa il tool restituisce — ordine sbagliato per un tool il cui
  unico rischio nominato è la non-invocazione, dato che gli agenti possono **non leggere tutta** la
  descrizione ([Merge](https://www.merge.dev/blog/mcp-tool-description)). La riga sul valore di
  ritorno scende: non serve a decidere di chiamare.
- **Tre divieti sui rifiuti, non uno.** «Non richiamare il tool» perché un errore MCP invita al
  retry, che è invisibile all'utente e dimostrabilmente inutile — l'adiacenza ignota è deterministica
  sullo stesso input, e sulle altre due la lettura è in cache module-global 60 s mentre la sentinella
  dei 15 min guarda un `last-modified` che non si muove. Ma il caso temuto è il retry **con parametri
  diversi**: l'adiacenza ignota su Bologna→Bolzano invita a ritentare con un casello più vicino,
  cioè a **inventare un altro viaggio** e presentarlo come quello chiesto. E «un rifiuto NON è
  nessuna chiusura» **oltre** alla frase inversa già in bozza: non sono la stessa cosa detta due
  volte — quella protegge dal falso allarme, questa dal rifiuto raccontato come buona notizia, che è
  la direzione che manda l'utente in autostrada.
- **I rifiuti si dividono in due famiglie, e i codici macchina si nominano.** Correzione della
  [26](https://github.com/matteobadini/autostrade/issues/26). Enumerare «tre motivi» quando i rifiuti
  sono cinque lasciava fuori proprio i due che **vengono dall'input** — casello non risolto,
  intervallo non valido — cioè i soli in cui un secondo tentativo *può* cambiare l'esito; e il divieto
  assoluto di richiamo contraddiceva la prosa di `casello_non_risolto`, che istruisce a richiamare col
  nome esatto. Il divieto resta **verbatim** dov'è motivato, sui tre rifiuti su cui ritentare non
  aiuta; per gli altri due il richiamo è autorizzato ma circoscritto a un valore **confermato
  dall'utente o nominato come candidato esatto**, con «mai per somiglianza» esplicito, perché
  l'autorizzazione non diventi licenza di scegliere il casello al posto dell'utente. Il testo rimanda
  al messaggio d'errore invece di riassumerlo — «se il messaggio stesso dice di richiamare col nome
  esatto» — perché `prosaRifiuto` ha due rami su casello non risolto: sul nome **sconosciuto** dice di
  richiamare, sul nome **ambiguo** elenca candidati e dice di chiedere. Autorizzare «il candidato che
  il messaggio nomina» in blocco avrebbe rimesso in mano al modello proprio la scelta ambigua.
  Il discriminante fra le due famiglie è la riga «Riprovare non aiuta» che `prosaRifiuto` mette sui
  rifiuti della prima, e vive come `FAMIGLIA_RIFIUTO`. È una **trascrizione dichiarata, non una
  derivazione**: il modello ha bisogno della famiglia *prima* che un rifiuto esista, quindi la tabella
  ricopia il criterio — e due presidi la tengono onesta, il `satisfies Record<Rifiuto["codice"], …>`
  (un rifiuto nuovo non compila senza scegliere la famiglia) e `test/descrizione.test.ts`, che
  confronta ogni voce con la prosa vera. I codici compaiono ora **letterali** nella descrizione: sono
  la stessa stringa che apre il messaggio d'errore fra parentesi quadre
  ([11](https://github.com/matteobadini/autostrade/issues/11)), quindi il modello che legge il rifiuto
  ritrova nella descrizione l'istruzione che gli spetta senza doverla dedurre dalla parafrasi. Anche
  quella citazione è verificata contro il messaggio vero, non contro sé stessa.
- **Il divieto di avverbi porta gli esempi** («sembra», «direi», «dovrebbe»): un divieto astratto su
  una categoria grammaticale è più facile da aggirare in buona fede di tre parole vietate per nome.
- **Il divieto di avverbi è legato al solo caso vuoto**, dove il
  [08 §3](https://github.com/matteobadini/autostrade/issues/8) l'ha motivato. Con chiusure gli avverbi sono innocui,
  perché c'è una citazione verbatim che l'utente verifica a occhio; un divieto globale sarebbe una
  regola in più da pesare senza un fallimento che la giustifichi.
- **La riga sulla copertura parziale è condizionata a `copertura: "parziale"`.** Nominare un limite
  che non c'è insegna a qualificare un «nessuna chiusura» che va detto secco.
- **`fonte_testo`** e non `t_des_it`: il lessico del feed non esce (`CONTEXT.md`), e un nome parlante
  ha più probabilità di essere citato.

## 6. La lunghezza: verificata contro i tetti reali

**3 139 caratteri, ~490 parole** (2 428 alla stesura del [17](https://github.com/matteobadini/autostrade/issues/17);
+711 con le due famiglie di rifiuto della [26](https://github.com/matteobadini/autostrade/issues/26)).
L'unico tetto **duro documentato** su una `description` è
**10 004 caratteri**, oltre cui il client tronca con un warning — ed è specifico di Amazon Q CLI /
AWS RTS, non del protocollo
([notion-mcp-server #145](https://github.com/makenotion/notion-mcp-server/issues/145)). Siamo al
**31 %**. Il protocollo MCP non fissa limiti; le
[design guidelines AWS](https://raw.githubusercontent.com/awslabs/mcp/main/DESIGN_GUIDELINES.md) sono
esplicite solo sul **nome** (64 caratteri, ne usiamo 21).

Precisazione, perché la cifra circola e non è nostra: i **1 024 caratteri** che si trovano cercando
riguardano il caricamento progressivo delle **Skill** di Claude Code, non le `description` MCP.
Applicarla qui sarebbe importare il vincolo di un altro meccanismo.

I tetti che *esistono* stanno a valle e sui **risultati**, non sulle descrizioni: ~150 000 caratteri
su Claude Desktop, 25 000 token in Claude Code — stessa distinzione che il
[10](https://github.com/matteobadini/autostrade/issues/10) aveva fissato misurando la resource `ui://`.

Quindi nessun limite duro è violato, e **il taglio del 17 è stato un riordino, non un'amputazione**:
2 645 → 2 428 caratteri (−8 %) front-loading l'«USALO» e asciugando parametri e condizionali. Non è
stato tagliato nulla del blocco sui rifiuti né della citazione verbatim. La «tassa di token» delle
descrizioni è un argomento contro server con trenta tool; qui **il tool è uno**, e tagliare
informazione corretta per un limite che non ci riguarda sarebbe cargo cult. Il costo vero della
lunghezza è l'attenzione, e a quello si risponde con l'ordine.

Se un giorno servisse tagliare per davvero, l'ordine è: **il blocco dei parametri** (il caso
dominante li omette entrambi), poi «non dedurre nulla dai nomi dei caselli».

## Fonti

- [Anthropic — Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)
  — conferma il prompt engineering sui messaggi d'errore («rather than opaque error codes or
  tracebacks»), che è la politica del [11](https://github.com/matteobadini/autostrade/issues/11), e il rendere
  esplicito il contesto implicito.
- [Google Cloud — Write effective MCP server descriptions and instructions](https://docs.cloud.google.com/gemini/enterprise/docs/connectors/custom-mcp-server/writing-mcp-server-descriptions)
- [OWASP — MCP Tool Poisoning](https://owasp.org/www-community/attacks/MCP_Tool_Poisoning) ·
  [Aptible — Prompt Injection in MCP](https://www.aptible.com/mcp-security/mcp-prompt-injection)
- [Merge — MCP tool descriptions](https://www.merge.dev/blog/mcp-tool-description) ·
  [notion-mcp-server #145](https://github.com/makenotion/notion-mcp-server/issues/145) ·
  [awslabs MCP Design Guidelines](https://raw.githubusercontent.com/awslabs/mcp/main/DESIGN_GUIDELINES.md)
