# Che forma ha la risposta, e chi la ragiona

Type: prototype
Status: resolved
Blocked by: 01, 03, 04, 10, 14

## Question

Cosa vede l'utente quando fa la domanda — e quanto del ragionamento sta nei dati contro quanto sta nel modello.

In charting la domanda era aperta tra due poli: il servizio restituisce i cantieri strutturati e il modello compone il verdetto ("parti prima delle 21:30"), oppure il servizio calcola il verdetto conoscendo l'ordine dei caselli e la direzione. La raccomandazione era il primo, con la sola concessione di normalizzare rigorosamente direzione e nomi dei caselli. Ma la decisione è stata sospesa apposta: **se il canale scelto può renderizzare UI custom, la risposta cambia** — mostrare i cantieri grezzi accanto al verdetto diventa gratuito e visivo invece di essere prosa che scorre, e il rischio "il modello sbaglia con tono sicuro" si mitiga da sé.

Da chiudere, producendo artefatti concreti a cui reagire:

- **Una bozza della risposta reale**, scritta a mano su un caso vero preso dal campione della fonte: cosa dice, in che ordine, quanto è lunga. Almeno due varianti — telegrafica e ragionata — da confrontare.
- **Se c'è UI strutturata**, un mockup di cosa mostra e cosa resta in prosa.
- **Dove sta il verdetto.** Chi decide "sei a posto fino alle 21:30": il servizio o il modello. E quali dati il modello deve ricevere perché il suo verdetto sia affidabile.
- **Come si onora la premessa di verificabilità.** La risposta deve sempre citare il cantiere grezzo su cui si basa: va deciso in che forma, senza che questo la trasformi nella tabella illeggibile da cui il progetto sta scappando.
- **Il caso "nessuna chiusura".** È la risposta più frequente e va resa inequivocabile, distinta da "non lo so".
- **Le istruzioni al modello.** Se il canale è un LLM, la descrizione dello strumento e le istruzioni sono parte del design della risposta, non un dettaglio implementativo.

## Comments

**2026-07-28 — gli artefatti esistono; resta la reazione umana.** Il ticket torna `open` di proposito, come il [10](10-verifica-ui-su-telefono.md): è un ticket **prototype**, quindi HITL, e la metà che un agente può fare da solo — costruire il concreto a cui reagire — è fatta e non va rifatta. Chi lo riprende parte da [`assets/prototipo-risposta/bozze-risposta.md`](../assets/prototipo-risposta/bozze-risposta.md).

Tre artefatti, tutti su **dati reali** dello snapshot `previsioni-2026-07-28.json`:

- [`bozze-risposta.md`](../assets/prototipo-risposta/bozze-risposta.md) — il caso vero, due varianti di prosa (telegrafica / ragionata), il caso «nessuna chiusura», il caso che forza la decisione, le tre opzioni su dove sta il verdetto con raccomandazione, la descrizione del tool parola per parola, l'involucro che ne discende.
- [`card.html`](../assets/prototipo-risposta/card.html) — mockup apribile in un browser, con il viewport inline **343×100** misurato dal 10 disegnato a dimensione reale, più la versione fullscreen. Trapiantabile nel banco di prova del 10 come resource `ui://`.
- [`filtra-tratta.py`](../assets/prototipo-risposta/filtra-tratta.py) — il filtro-giocattolo che estrae il caso reale; implementa sia la regola di rilevanza corretta sia quella del 04 così com'è scritta (`--senza-senso`), e inverte la tratta (`--ritorno`).

**Il caso vero è fortunato**: sulla tratta abituale lo snapshot dà 7 occorrenze su 3 notti, e le notti sono tre casi di prova diversi — una con sole aree di servizio non bloccanti, una (**29/07**) con tre chiusure bloccanti nella *stessa* finestra 21:00–05:00, una con una sola entrata chiusa; più il caso «nessuna chiusura» dal 31/07 all'08/08.

### Cosa è già chiuso, perché non era una decisione

1. **La citazione verbatim non può stare nella card inline.** Non stretta: **impossibile**. Su tutti i 340 eventi dello snapshot `t_des_it` ha **minimo 122 caratteri** (mediana 200, massimo 405); in 343×100 px ci stanno ~120 caratteri. Quindi il rilevatore di allucinazioni del [03 §4](03-canale-primario.md) **vive nella prosa del modello**, e la card è un riassunto più un'affordance verso il fullscreen — dove la tabella è legittima perché ci si va volendo. Scioglie la tensione «citare il grezzo senza diventare la tabella illeggibile».
2. **`c_dir` va filtrato anche su entrata e uscita** — correzione registrata sul [04](04-modello-della-chiusura-programmata.md) e in `CONTEXT.md`, con i numeri. Non era una decisione ma una misura: 0 incoerenze su 279 casi, quindi il filtro non introduce sotto-riporto.
3. **`orizzonte_fino_a` serve nell'involucro** e nel 04 non c'è: senza, «nessuna chiusura» è una promessa illimitata su un feed che vede 11,4 giorni. Si calcola dal massimo `d_fin`, quindi è gratis.

### Cosa aspetta l'umano

- **Dove sta il verdetto: O2 o O3?** Le occorrenze nude (O1) sono respinte con una dimostrazione, non con un'opinione — vedi §4 delle bozze: la promessa del gruppo `"Bologna"` fatta dal [04 §6](04-modello-della-chiusura-programmata.md) («il gruppo dice *quale* delle tre uscite è chiusa») **non è derivabile dal payload del 04 §1**, che non porta né i membri né i loro km. Resta la scelta fra dare al modello la tratta risolta e lasciargli l'aritmetica (**O2**), o far calcolare a `core/` la raggiungibilità per membro (**O3**, raccomandata). O3 costa a `core/` una nozione di «viaggio possibile», che è una decisione di prodotto.
- **La forma della prosa.** Le due varianti non sono alternative — la telegrafica è la prima frase della ragionata. Da confermare: *verdetto in testa, dettaglio sotto, orizzonte in fondo*.
- **La descrizione del tool**, da rileggere parola per parola (§7 delle bozze): è un artefatto di spec per il [03](03-canale-primario.md), non un dettaglio.

## Answer

**Il verdetto in prosa lo compone il modello; l'aritmetica la fa `core/`. Scelta O3**: l'involucro porta la **tratta risolta** — membri del gruppo con `(ramo, km)`, segmenti, orizzonte, copertura — e per ogni membro due campi calcolati, `raggiungibile` e `prima_finestra_bloccante`. Il modello racconta, non calcola. Artefatti in [`assets/prototipo-risposta/`](../assets/prototipo-risposta/): [`bozze-risposta.md`](../assets/prototipo-risposta/bozze-risposta.md) (bozze di prosa, opzioni, descrizione del tool, involucro), [`card.html`](../assets/prototipo-risposta/card.html) (mockup a dimensione reale), [`filtra-tratta.py`](../assets/prototipo-risposta/filtra-tratta.py) (il filtro che estrae il caso reale).

### 1. L'opzione «occorrenze nude» è respinta da una dimostrazione, non da un'opinione

Il 04 §1 consegnava a questo ticket «occorrenze piatte con `blocca_il_viaggio`, `notte_del`, `t_des_it` e `c_ele`». Su quel payload **la promessa del gruppo non è mantenibile**, e non per una sfumatura: il [04 §6](04-modello-della-chiusura-programmata.md) giustifica l'esistenza del gruppo `"Bologna"` con *«il gruppo dice quale delle tre uscite è chiusa, che è l'informazione con cui si sceglie»* — e nel payload **non c'è niente che dica quali sono le tre uscite, né dove stanno**.

Il caso reale che lo mostra è il **ritorno della notte del 28/07**:

```
21:00–05:00  Tratto Chiuso  A14 4.8→9.0
«tra Bivio A14/Racc. A1 BO Casalecchio e Bologna Borgo Panigale»
```

Tornando da Cesena quella chiusura taglia fuori **Borgo Panigale (km 4,8) e solo lui**: San Lazzaro (km 22,2) e Arcoveggio (A13) si incontrano prima e restano usabili. Per concluderlo il modello deve sapere che il gruppo ha tre membri, che stanno a km 4,8 / 22,2 / A13 0,6, e che in senso decrescente li si incontra in quest'ordine. **Nessuno dei tre fatti è nel risultato del tool.** Su questo caso il modello se la cava leggendo `t_des_it`, che nomina Borgo Panigale — ma è fortuna, perché il tratto chiuso tocca il membro più esterno: con una chiusura `4.8→25.0` la stessa prosa avrebbe portato a «esci a San Lazzaro» **sbagliando**. È il verdetto sicuro su dati mancanti che le Notes della mappa temono più di tutto, e qui non è un'ipotesi ma la conseguenza aritmetica di un payload che promette un giudizio per cui non fornisce i dati.

### 2. Perché O3 e non O2 (dare i dati e lasciare l'aritmetica al modello)

Tre ragioni, in ordine di peso.

- **È l'unica coerente con una decisione già presa.** Il [04 §4](04-modello-della-chiusura-programmata.md) ha già messo in `core/` un giudizio **più** aggressivo — *scartare* entrate e uscite altrui — motivandolo con «un LLM a cui si danno 7 righe con la nota "queste due ignorale" prima o poi non le ignora». Lo stesso argomento, parola per parola, vale per «questi tre km confrontali fra loro». O2 sarebbe incoerente col 04, non più prudente di O3.
- **Sposta l'aritmetica dove è testabile.** `raggiungibile` e `prima_finestra_bloccante` sono predicati puri su dati puri: entrano in un test unitario. La stessa deduzione fatta dal modello non è testabile in nessun modo — ed è un confronto fra numeri con un ordine implicito, cioè precisamente l'operazione su cui il [04 §1](04-modello-della-chiusura-programmata.md) ha già osservato che i modelli sbagliano in silenzio. Stessa forma dell'argomento con cui il [11](11-fallimento-silenzioso.md) ha messo i tre predicati delle sentinelle in `core/`.
- **Non viola la `core/` pura**, e la regola di verifica meccanica del [03 §2](03-canale-primario.md) lo dimostra da sé: `raggiungibile: false` non è testo destinato a una chat e non importa l'SDK MCP.

**Il costo accettato, scritto perché non si perda:** `core/` acquisisce una nozione di **«viaggio possibile»**, che è una decisione di prodotto dentro una libreria che finora non ne aveva. Si tiene a **due predicati** e non diventa un motore di percorsi — in particolare **non calcola l'alternativa**, che la mappa ha messo fuori scope: dice *quale membro è tagliato fuori*, non *da dove passare*. L'alternativa continua a uscire da `t_des_it`, che la contiene già ASPI («Uscita consigliata provenendo da Ancona: Bologna Casalecchio»), citata verbatim.

### 3. La citazione verbatim non sta nella card: **impossibile**, non stretta

Il [10 §3](10-verifica-ui-su-telefono.md) ha misurato il viewport inline su iPhone a **343×100 px**, dove stanno ~120 caratteri. Su **tutti i 340 eventi** dello snapshot `t_des_it` ha **minimo 122 caratteri**, mediana 200, massimo 405: **zero eventi su 340** ci starebbero. Le tre citazioni bloccanti del caso reale sono 170, 232 e 337.

Da cui la regola, che è portante e non estetica:

> **La citazione verbatim di `t_des_it` vive nella prosa del modello, non nella card.** La card è un riassunto più un'affordance verso il fullscreen; il rilevatore di allucinazioni del [03 §4](03-canale-primario.md) sta nel testo.

Questo **scioglie** la tensione che il ticket poneva — citare il grezzo senza diventare «la tabella illeggibile da cui il progetto sta scappando» — spostandola invece di risolverla a metà: la tabella densa è **il fullscreen**, dove è legittima perché ci si va volendo. Il [10](10-verifica-ui-su-telefono.md) ha verificato che il passaggio a fullscreen funziona da mobile, quindi l'affordance esiste.

Vincoli di implementazione della card, tutti già verificati dal 10 e onorati nel mockup: padding proprio (`safeAreaInsets` è `{0,0,0,0}` su mobile), **feature-detect** su `downloadFile` e `sandbox` che **non esistono su iOS**, viewport da rileggere dopo un frame in fullscreen, `_meta.ui.domain` da **non** impostare.

### 4. La forma della prosa: verdetto in testa, dettaglio sotto, orizzonte in fondo

Le due varianti scritte sul caso reale (§2 delle bozze) **non sono alternative**: la telegrafica è la prima frase della ragionata. La telegrafica batte il metro dei ~10 s delle Notes e la ragionata no, ma la ragionata porta due cose che l'utente userebbe — che la chiusura è la *stessa* delle altre notti, e **il fondo dell'orizzonte**. La forma adottata le tiene entrambe: chi ha 10 secondi legge la prima riga e smette.

Il verdetto utile sul caso duro del 29/07 non è «una di queste ti riguarda» ma **«parti prima delle 21:00»**, perché le tre chiusure bloccanti condividono la finestra. Conferma il [04 §5](04-modello-della-chiusura-programmata.md): l'intervallo con default aperto è la forma che *permette* quel verdetto.

### 5. «Nessuna chiusura» è la risposta più frequente, e ha tre elementi obbligatori

1. **L'orizzonte esplicito.** Senza, è una promessa illimitata su un feed che vede **11,4 giorni** (misurato: ultima finestra `2026-08-09T06:00+02:00`). Stessa esigenza che il [05](05-copertura-geografica.md) impone sullo spazio, applicata al tempo. Da cui un campo nuovo che nel 04 non c'è: **`orizzonte_fino_a`**, dal massimo `d_fin` della lettura, quindi gratis.
2. **L'ora della lettura**, che distingue «non c'è nulla» da «non ho guardato». Gratis: `last_modified` è già nell'involucro per le sentinelle.
3. **Nessun avverbio.** «Sembra che», «direi che» rendono la buona notizia indistinguibile da «non lo so». Va nelle istruzioni al modello come **divieto**.

**Scoperta che vale oltre questo ticket:** «nessuna chiusura» è **l'unico caso in cui il rilevatore di allucinazioni del [03 §4](03-canale-primario.md) non funziona**, perché non c'è nessun `t_des_it` da citare — ed è il caso più frequente. Rimedio: l'involucro porta sempre `letto_alle` e `eventi_in_rete`, e le istruzioni ne chiedono la citazione. «Ho letto alle 14:32, 340 eventi in rete, nessuno sulla tua tratta» non è inventabile.

### 6. Correzione al [04 §4](04-modello-della-chiusura-programmata.md), misurata

Trovata scrivendo le bozze: la tabella di rilevanza fa match di entrata/uscita sulla **sola identità del casello**, senza `c_dir`. Sul caso reale produce *«la tua uscita è chiusa»* il **31/07**, una notte in cui sulla tratta **non c'è nulla** — non un sovra-riporto benigno ma un falso allarme che **rimpiazza la buona notizia**. Direzionali il **58%** delle entrate e il **74%** delle uscite ⇒ ~29% e ~37% riportate a torto. Il filtro **non introduce sotto-riporto**: `c_dir` direzionale non nasconde mai una chiusura bidirezionale, **0 incoerenze su 279** casi in due snapshot. Effetto: andata **9 → 7**, ritorno **4 → 2**. Registrata sul [04](04-modello-della-chiusura-programmata.md) e in [`CONTEXT.md`](../../../CONTEXT.md).

### 7. Cosa questo fissa per i ticket a valle

- **[12 — stack e framework](12-stack-e-framework.md)**: si sblocca. Riceve tre vincoli: una resource `ui://` fino a ~390 KB è praticabile con l'SDK reale, la card va **feature-detected** (`downloadFile`/`sandbox` assenti su iOS), e `core/` ospita ora anche i predicati di raggiungibilità — cioè la parte da testare cresce, e il [11](11-fallimento-silenzioso.md) ci ha già messo i tre predicati delle sentinelle.
- **Descrizione del tool** (era fog): la bozza parola per parola esiste in [§7 delle bozze](../assets/prototipo-risposta/bozze-risposta.md), ma **non è approvata** e ora deve incorporare l'involucro O3. Graduata a ticket proprio: [La descrizione del tool e le istruzioni al modello](17-descrizione-del-tool.md).
- **Fuori scope**: la UI più «visiva» di domani (mappa, tempi, CTA rimborsi) — vedi la mappa.
