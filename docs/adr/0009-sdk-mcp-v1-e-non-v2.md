# SDK MCP v1 e non v2

Dipendiamo da `@modelcontextprotocol/sdk@^1.30.0` + `@modelcontextprotocol/ext-apps@^1.7.5` + `zod@^4`.
Esiste una **v2** dell'SDK, ed è meglio su quasi tutto ciò che si può misurare: il ponte v2 + `ext-apps`
**funziona** su tutti e quattro gli osservabili che il progetto ha pagato per verificare, e pesa il **15 %
in meno** (124.773 B gzip contro 146.751, a bundler uguale) perché la v1 trascina **66 moduli di `ajv`**
che la v2 rende opt-in. Un agente che legge questo albero delle dipendenze proporrà la migrazione. **La
risposta è no**, e il motivo non è il costo della migrazione.

**La card è inchiodata alla v1.** La v2 non ha *nessuna* superficie MCP Apps — `resourceUri`, `mcp-app`,
`ui://`, `registerAppTool`: **0 hit** nei suoi `.d.mts`, e nessuno dei dieci `*_META_KEY` è `ui` — quindi
**non sostituisce `ext-apps`**. E `ext-apps` vive nel mondo v1 per tre fatti di durezza crescente:
**nessuna 2.x** fra 32 versioni pubblicate, peer `^1.29.0` da aprile (1.7.5 pubblicata **quattro giorni
prima** che la v2 esistesse), e v1 come dipendenza di **runtime e non di tipi** — provato togliendola
dall'albero (`ERR_MODULE_NOT_FOUND`), perché importa **sottopercorsi profondi** che nella `exports` map
della v2 non esistono. Nessun percorso «puro v2» conserva la card: o si tengono due SDK, o si riscrive a
mano il meta — respinto dallo stesso argomento con cui è stato respinto l'handler HTTP a mano.

## Consequences

- Il criterio finale è quello di [ADR-0007](0007-endpoint-authless-difeso-dal-recupero.md), *il fallimento
  rumoroso conserva l'opzione*: **restare fallisce con preavviso** — la v1 è in **manutenzione, non
  deprecata**, con *«bug fixes and security updates for at least 6 months after v2's release»*, pavimento
  **≥ 2027-01-27**, e la 1.30.0 è uscita **sei ore prima** della 2.0.0. **Migrare fallirebbe in silenzio**:
  un major di 32 ore, in un albero a due SDK dove `ext-apps` regge **per duck-typing** — un contratto che
  nessuna delle due parti promette — e il probe è girato **su Node, non su `workerd` e non sull'iPhone**.
  Si incrinerebbe **nella card sul telefono**, cioè esattamente dove il cancello automatico non arriva.
- Secondo motivo: migrare vorrebbe **rimisurare la CPU a freddo**, e quel banco è stato abolito
  ([ADR-0010](0010-un-solo-seam-il-lettore-come-parametro.md)) — quindi riaprirebbe una decisione appena
  presa, o volerebbe cieco sul solo vincolo che ha quasi morso
  ([ADR-0008](0008-il-global-scope-si-ingrassa-non-si-dimagrisce.md)).
- Due premesse **corrette guardando**, da non ripetere: `WebStandardStreamableHTTPServerTransport` **non è
  stato rimosso** dalla v2, e Workers è **di prima classe** in v2 (condizione d'export `workerd`).
- Costo del restare, uno solo e scritto: **`preloadSchemas()`**, che la v2 esporta e la v1 no. Non si compra
  con una migrazione un problema **già risolto e misurato**.
- **Tre trigger di riapertura, tutti osservazioni e non date**: `ext-apps` pubblica una **2.x** (il trigger
  vero); la v1 riceve un **EOL datato** o supera il pavimento senza rilasci; un **CVE senza backport**.

Misure: [Restare su SDK v1 o migrare a v2](https://github.com/matteobadini/autostrade/issues/22).
