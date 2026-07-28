# Conformance MCP — esito registrato

Fuori dal cancello (`pnpm check` resta locale e ~2 s), come prescritto dalla spec.

Come ripetere:

```sh
pnpm build:ui
npx wrangler dev -c test/workers/sana/wrangler.jsonc --port 8788   # lettore da fixture
pnpm conformance
```

## Esito del 2026-07-28 — `@modelcontextprotocol/conformance` 0.1.16

**7 passed, 23 failed — nessun fallimento è una violazione di protocollo.**

Passano tutti gli scenari che descrivono questo server: `server-initialize`,
`ping`, `tools-list`, `tools-call-simple-text`, `tools-call-error`,
`resources-list`, `server-sse-multiple-streams`.

I 23 falliti si dividono in due classi, verificate a campione col `--verbose`:

1. **Scenari da server di riferimento** (`tools-call-image`, `-audio`,
   `-embedded-resource`, `-mixed-content`, `-with-logging`, `-with-progress`,
   `-sampling`, `-elicitation`, `prompts-*`, `resources-read-*`,
   `resources-subscribe/-unsubscribe`, `completion-complete`,
   `logging-set-level`, `elicitation-*`): la suite chiama il nostro unico tool
   aspettandosi contenuti di prova (es. «No image content found») o capability
   che il server non dichiara. Un solo tool e una sola resource `ui://` sono
   una decisione della spec (§11), non una lacuna.
2. **`dns-rebinding-protection`**: la suite stessa dichiara che il test vale
   per server su localhost; qui misura `wrangler dev`, non il Worker pubblico
   su `*.workers.dev`.
