# Dove gira il servizio, a costo zero e in piedi da solo

Type: research
Status: resolved
Blocked by: 01, 02

## Question

Il servizio ha bisogno di un endpoint HTTPS pubblico, raggiungibile quando l'utente fa la domanda, senza costo ricorrente. Questo ticket trova dove.

I requisiti li fissano i due ticket che lo bloccano: il canale scelto dice quale trasporto e quale forma di autenticazione servono; la fonte dice se l'estrazione richiede solo una richiesta HTTP o un browser headless — che è la differenza tra decine di megabyte di runtime e nulla, e cambia radicalmente quali free tier sono praticabili.

Da accertare, con limiti e condizioni datate:

- **Quali piattaforme offrono un free tier adeguato** ai requisiti effettivi, e con quali limiti reali: cold start, timeout di esecuzione, memoria, invocazioni al mese, banda.
- **Il cold start contro il budget di frizione.** Un servizio interrogato una o due volte a settimana è sempre freddo. Va quantificato quanto costa il primo colpo, perché entra direttamente nei ~10 secondi.
- **Se il free tier sospende o cancella progetti inattivi**, e cosa vuol dire per un servizio usato raramente. È il modo più probabile in cui questa cosa muore silenziosamente tra sei mesi.
- **Se serve esecuzione schedulata** (cron gratuito) o storage persistente, e se il free tier li include — dipende da come si risolverà la freschezza dei dati.
- **Cosa serve per un browser headless**, se la fonte lo richiede, e quali free tier lo tollerano.

**Output atteso**: un markdown di confronto in `.scratch/chiusure-a14/assets/`, con una raccomandazione motivata e un piano B, più i limiti espliciti che la spec dovrà rispettare.

## Answer

**Cloudflare Workers**, hostname `*.workers.dev`, piano Free, senza carta di credito. Piano B: **Google Cloud Run**.
Confronto completo, fonti datate e vincoli in [`assets/hosting-costo-zero.md`](../assets/hosting-costo-zero.md); rapporti grezzi per famiglia di piattaforme in [`assets/ricerca-hosting/`](../assets/ricerca-hosting/).

### Perché il profilo d'uso ribalta il criterio

Un utente, 1-2 invocazioni a settimana: **le quote sono irrilevanti** — qualunque free tier le regge di tre ordini di grandezza. Contano solo i tre modi di morire: il cold start (il servizio è *sempre* freddo, quindi ogni domanda paga il primo colpo), la sospensione per inattività, e le clausole di licenza (la subscription Claude è aziendale).

### Perché Workers vince su ciascuno dei tre

- **Cold start strutturalmente assente.** Gli isolate V8 non sono container: Cloudflare documenta il pre-caricamento dell'isolate al `ClientHello` TLS, quindi i ~5 ms si nascondono sotto il RTT. È l'unica piattaforma dove il primo colpo costa quanto il centesimo. Render, per confronto, documenta **30-60 s** di risveglio — da solo sei volte il budget di frizione.
- **Nessuna policy di cancellazione per inattività** (cercata su docs, changelog, ToS, forum: non esiste). Contro Deno Deploy che **cancella dopo 37 giorni senza traffico** — una vacanza di cinque settimane e il servizio è morto, cioè esattamente il fallimento silenzioso che il ticket chiedeva di escludere — e Oracle che reclama le istanze sotto il 20% di utilizzo.
- **Nessuna clausola di uso non commerciale**, e nessuna carta richiesta.

### Il rischio che poteva squalificarla è stato misurato, non stimato

Il Free dà **10 ms di CPU per invocazione** — e il `JSON.parse` di 1,06 MB ci sta dentro? Misurato su V8 col campione reale (387 eventi): parse **~1,0 ms**, filtro su campi **~0,03 ms**. **~1,2 ms su 10: fattore 8 di margine.** L'attesa di rete sulla `fetch()` non conta contro la CPU, quindi la latenza verso ASPI è gratis. Rischio chiuso. Vincolo che ne deriva: filtrare **per accesso ai campi** — un `JSON.stringify` per evento come scorciatoia di ricerca testuale costa 30 volte tanto.

### Esclusioni con motivo

- **Vercel Hobby — squalificato dalla licenza**, malgrado la miglior tooling MCP in assoluto. Le Fair Use Guidelines definiscono uso commerciale come «financial gain of *anyone* involved in *any part of the production*, **including a paid employee or consultant writing the code**». Un dipendente che scrive il codice è nominato per esteso: non è una zona grigia su cui scommettere l'unico endpoint del servizio.
- **AWS Lambda** — il tier always-free è perpetuo, ma l'account «Free Plan» **si autochiude a 6 mesi** salvo conversione. Un requisito di manutenzione con scadenza è l'opposto di «in piedi da solo».
- **Fly.io, Railway, Hugging Face Spaces** — non hanno un free tier applicabile (free chiuso ai nuovi; solo trial a credito; Space Docker a pagamento).
- **Cloud Run** resta il piano B: quote perpetue enormi e URL stabile, ma pretende un account di fatturazione con carta anche per non spendere nulla, e paga un cold start di container che nessuna fonte primaria quantifica.

### Cosa questo fissa a valle

- **Il linguaggio non è più una scelta aperta: TypeScript/JavaScript su `workerd`.** Questo gradua la fog "Stack e framework" nel ticket [12](12-stack-e-framework.md).
- **MCP authless su Streamable HTTP è il percorso documentato dal vendor** (guida «Build a Remote MCP server» + template `remote-mcp-server-authless`). L'unica piattaforma esaminata dove il caso esatto che ci serve è quello di prima parte.
- **La URL è immutabile per contratto pratico**: non rinominare mai il Worker né il sottodominio dell'account dopo la registrazione in Claude. Un eventuale dominio custom va deciso *prima*, non dopo, perché cambia anche `ui.domain` delle MCP Apps.
- **L'hosting NON forza la freschezza** ([07](07-freschezza-dei-dati.md)): fetch a ogni domanda (1 subrequest su 50) e snapshot schedulato (Cron Triggers + KV, entrambi gratis) stanno *entrambi* nel free tier. La decisione resta libera e va presa sul merito, non sul costo. Un solo numero da rispettare: **1.000 scritture KV/giorno**, cioè cron non più fitto di ~90 s — comunque più fitto della rigenerazione a 60 s della fonte.

### Incertezze residue

L'assenza di una policy Cloudflare di cancellazione per inattività è **assenza di documentazione, non garanzia** — rischio residuo principale, mitigato dal fatto che il ripristino costa un `wrangler deploy`. Le altre cinque (intervallo minimo dei Cron Triggers da fonte secondaria, tetto di banda non documentato, durata massima SSE, benchmark su Node anziché `workerd`, la nota Cloudflare su `*.workers.dev` come non «business-critical») sono elencate in §6 dell'asset.
