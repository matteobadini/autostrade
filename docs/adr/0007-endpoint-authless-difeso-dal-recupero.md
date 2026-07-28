# L'endpoint MCP è authless puro, e la difesa è il recupero invece della prevenzione

Il server MCP è pubblico e **senza alcuna autenticazione** (`none`), senza allowlist di IP, senza rate
limiting, senza WAF. Un agente coscienzioso vedrà un endpoint pubblico non protetto e vorrà aggiungere
qualcosa: **non farlo**. A questa scala non si compra prevenzione, si compra **diagnosticabilità**, e la
protezione è un *piano di recupero* — la rotazione del nome del Worker.

Il criterio non è «quanto è probabile l'abuso» ma **come fallisce ciascuna opzione quando sbaglia**, e
l'asimmetria decide: *il fallimento rumoroso conserva l'opzione, quello silenzioso la distrugge*. È stato
misurato il **raggio** del caso peggiore: il tetto Free di 100.000 richieste/giorno è **per account, non
per Worker**, con Error 1027 fino a mezzanotte UTC — ma sull'account non c'è nient'altro, quindi il caso
peggiore è «servizio muto per un giorno, si ripara da sé».

## Considered Options

- **Allowlist per IP** — respinta: la pagina che promette *«will not change without notice»* elenca cinque
  `/32` **già dismessi**, non esiste feed machine-readable, il guasto sarebbe silenzioso e non
  attribuibile, e soprattutto l'IP **non autentica** — è pubblico.
- **Rate limiting** — respinto dai suoi stessi docs: per-colo, *«not… an accurate accounting system»*, IP
  sconsigliato come chiave ⇒ con un solo utente **chi martella throttla te**, invisibile nel dashboard.
- **WAF / Bot Fight Mode** — su `workers.dev` non esiste superficie per configurarli.
- **Cloudflare Access** — l'unica difesa di zona che *funzionerebbe* lì, ma richiede un login che un
  client headless non può fare.

## Consequences

- **`preview_urls: false` è obbligatorio e non decorativo** — verificato efficace. È portante perché le
  preview URL per alias hanno entropia quasi nulla, mentre il nome del Worker no. Due trappole misurate:
  `wrangler deploy` **non stampa** la preview URL (è `versions upload` a farlo, e la sua assenza *è* il
  segnale), e il provisioning **non è istantaneo** (1042 a 4 minuti, 200 dopo).
- L'hostname è **un segreto a metà**: Cloudflare emette un certificato **per account**
  (`*.<sub>.workers.dev`), quindi Certificate Transparency pubblica il sottodominio per sempre — denso da
  dizionario, **20,4 % di hit su 230 parole comuni**. Ma il **nome del Worker non entra in CT**. Da qui:
  entropia nel nome del Worker come **igiene, non difesa**.
- **Account Cloudflare monouso**: se questo vincolo cade, la decisione si riapre.
- **Da qui non si rinomina più.** Il nome è registrato nel connettore Claude.
- Trigger di escalation: **un Error 1027 osservato**, non prima.

Misure: [Come proteggiamo l'endpoint pubblico](../../.scratch/chiusure-a14/issues/09-superficie-pubblica-e-auth.md),
[Verifica sull'account Cloudflare reale](../../.scratch/chiusure-a14/issues/19-verifica-account-reale.md).
