# Banco di prova: lo stack del ticket 12, girato per davvero

Worker minimo che esiste per **verificare** le decisioni di
[Quale stack e quali librerie](../../issues/12-stack-e-framework.md), non per servire dati:
un tool MCP finto, una resource `ui://`, una `core/` pura, e la suite di verifica.
Nessun dato ASPI. Le misure che ne sono uscite stanno in
[`../stack-e-toolchain.md`](../stack-e-toolchain.md).

```sh
pnpm install          # allowBuilds in pnpm-workspace.yaml è obbligatorio: senza, workerd non si installa
pnpm check            # build:ui + typecheck (×2) + biome + vitest — 1,73 s misurati
pnpm wrangler dev     # http://127.0.0.1:8787/mcp
```

Vale come **implementazione di riferimento** del layout fissato dal 12: se un agente AFK
deve capire dove va un file o com'è configurato Biome, questo è l'esempio eseguibile.

Cosa dimostra, punto per punto:

- `src/index.ts` — `WebStandardStreamableHTTPServerTransport` **stateless** su `workerd`,
  senza `nodejs_compat`, senza binding, con il 404 pulito fuori da `/mcp` che il
  [ticket 10](../../issues/10-verifica-ui-su-telefono.md) esige su `/.well-known`.
- `src/core/rilevanza.ts` — `core/` pura; il confine è imposto da `biome.json`
  (`noRestrictedImports` su `src/core/**`) ed è stato **provato con tre violazioni
  deliberate**, tutte intercettate.
- `scripts/build-ui.mjs` — la card come **stringa esportata** da un `.generated.ts`
  (opzione B del 12), non come modulo Text di wrangler.
- `test/integrazione.test.ts` — `createTestHarness({ workers: [{ configPath }] })`, che
  esercita il Worker vero su Miniflare da Vitest.

Un `curl` a mano, per chi vuole vedere il protocollo:

```sh
curl -s http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

La risposta esce in **SSE** (`event: message\ndata: …`), non in JSON nudo: `enableJsonResponse`
è a default `false`.
