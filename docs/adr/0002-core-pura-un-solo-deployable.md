# `core/` è pura, il deployable è uno, e non esiste astrazione di canale

Il servizio deve restare neutrale rispetto al canale — oggi un connettore MCP su Claude, domani forse un
bot o un'app — ma la neutralità **non** si ottiene introducendo un'interfaccia `Channel` con
implementazioni: quella è un'astrazione inventata per canali che potrebbero non arrivare mai. Si ottiene
invece con una regola negativa: **`src/core/` non importa mai l'SDK MCP, mai il guscio, mai le API di
piattaforma, e non produce mai prosa da chat**. Il resto è un guscio MCP sottile, e il tutto è **un solo
deployable** — nessun monorepo, nessun `packages/core`.

La regola è deliberatamente meccanica invece che documentale, perché una convenzione che vive solo in un
documento viene violata dal primo agente che ha fretta: l'enforcement è un `noRestrictedImports` di Biome
con `overrides` su `src/core/**`, e **è stato provato con tre violazioni deliberate** (pacchetto nudo,
`../ui/`, `../mcp/`), tutte intercettate, zero falsi positivi.

## Considered Options

- **Interfaccia `Channel` + adattatori** — respinta: astrazione senza secondo consumatore.
- **Monorepo con `packages/core`** — respinto perché *ciò che rende `core/` riutilizzabile non è
  `packages/core` ma non importare l'SDK*. Se la regola tiene, estrarre il pacchetto in futuro è un
  `git mv`; se non tiene, il monorepo non salva nulla.
- **`McpAgent` dell'SDK** — escluso **dai fatti, non per gusto**: porterebbe Durable Objects per gestire
  sessioni che sono state *misurate* non esistere (l'host apre sette `initialize` da quattro identità per
  conversazione; lo stateless è confermato).
- **Handler HTTP scritto a mano** — respinto: rimetterebbe in dubbio il comportamento di protocollo già
  verificato sull'edge reale.

## Consequences

Il `noRestrictedImports` **non è rumore di lint: è l'architettura**. Chi lo rilassa per far compilare un
import non sta sistemando la configurazione, sta cancellando l'unica cosa che rende `core/` portabile —
e con essa il ponte verso qualsiasi canale futuro.

Derivazione: [Quale canale primario](../../.scratch/chiusure-a14/issues/03-canale-primario.md),
[Quale stack e quali librerie](../../.scratch/chiusure-a14/issues/12-stack-e-framework.md).
