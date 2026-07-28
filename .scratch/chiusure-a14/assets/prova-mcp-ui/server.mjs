// Server MCP usa-e-getta per il ticket 10: verifica se un connettore CUSTOM
// (non in Directory) renderizza MCP Apps UI nell'app Claude su telefono.
// Non è il servizio vero: nessun dato ASPI, nessuna `core/`.
//
//   node build.mjs && node server.mjs        -> http://localhost:3001/mcp
//   ngrok http 3001                          -> URL pubblica da registrare
//
// Ogni esito riportato dalla card finisce in esito.jsonl, così la verifica
// produce prove leggibili invece di un racconto.
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE, getUiCapability } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { readFileSync, appendFileSync } from "node:fs";
import express from "express";
import { z } from "zod";

const PORTA = Number(process.env.PORT ?? 3001);
const LOG = new URL("./esito.jsonl", import.meta.url).pathname;

// Due varianti: SDK reale (~390 KB inline) e riserva scritta a mano (~3 KB).
// Se rende solo la seconda, il "no" della prima riguarda la dimensione, non i
// connettori custom — distinzione che il ticket 10 deve poter fare.
const VARIANTI = [
  {
    tool: "mostra_card_di_prova",
    titolo: "Mostra card di prova",
    uri: "ui://prova-ui-a14/card.html",
    file: "card.html",
  },
  {
    tool: "mostra_card_di_prova_leggera",
    titolo: "Mostra card di prova leggera",
    uri: "ui://prova-ui-a14/card-min.html",
    file: "card-min.html",
  },
];

function log(tipo, dati) {
  const riga = JSON.stringify({ tipo, ts: new Date().toISOString(), ...dati });
  appendFileSync(LOG, riga + "\n");
  console.log(`[${tipo}]`, JSON.stringify(dati).slice(0, 400));
}

function creaServer() {
  const server = new McpServer({ name: "prova-ui-a14", version: "1.0.0" });

  for (const v of VARIANTI) {
    const html = readFileSync(new URL(`./${v.file}`, import.meta.url), "utf8");

    registerAppTool(
      server,
      v.tool,
      {
        title: v.titolo,
        description:
          `Mostra la card interattiva di prova (${v.file}, ${(html.length / 1024).toFixed(0)} KB). ` +
          "Usala quando l'utente chiede di verificare se la UI del connettore funziona. " +
          "Non riguarda le autostrade.",
        inputSchema: {},
        _meta: { ui: { resourceUri: v.uri } },
      },
      async () => {
        log("tool_chiamato", { tool: v.tool });
        return {
          content: [
            {
              type: "text",
              text:
                "Card di prova pronta. Se vedi solo questo testo e nessuna card interattiva, " +
                "il rendering UI NON è avvenuto su questa piattaforma.",
            },
          ],
        };
      },
    );

    registerAppResource(server, v.file, v.uri, { mimeType: RESOURCE_MIME_TYPE }, async () => {
      log("resource_letta", { uri: v.uri, byte: html.length });
      return {
        contents: [{ uri: v.uri, mimeType: RESOURCE_MIME_TYPE, text: html, _meta: { ui: { prefersBorder: true } } }],
      };
    });
  }

  // Visibility "app": la chiama la card, non il modello.
  registerAppTool(
    server,
    "registra_esito",
    {
      title: "Registra esito",
      description: "Uso interno della card: registra il contesto host sul server.",
      inputSchema: { esito: z.record(z.string(), z.unknown()) },
      _meta: { ui: { visibility: ["app"] } },
    },
    async ({ esito }) => {
      log("esito_dalla_card", { esito });
      return { content: [{ type: "text", text: "registrato" }] };
    },
  );

  return server;
}

const app = express();
app.use(express.json({ limit: "4mb" }));

// Traccia tutto ciò che arriva: serve a vedere se Claude sonda /.well-known,
// quale User-Agent usa, e da quale IP entra.
app.use((req, _res, next) => {
  const rpc = req.body?.method ?? null;
  log("richiesta", {
    metodo: req.method,
    percorso: req.originalUrl,
    ua: req.get("user-agent") ?? null,
    ip: req.ip,
    rpc,
    // Su initialize registriamo cosa dichiara il client: se Claude annuncia
    // l'estensione io.modelcontextprotocol/ui è una prova indipendente dal
    // "ho visto la card", e distingue mobile da desktop lato server.
    ...(rpc === "initialize"
      ? {
          clientInfo: req.body?.params?.clientInfo ?? null,
          capabilities: req.body?.params?.capabilities ?? null,
          estensioneUi: getUiCapability(req.body?.params?.capabilities) ?? null,
        }
      : {}),
  });
  next();
});

app.all("/mcp", async (req, res) => {
  const server = creaServer();
  // Stateless: un server e un transport per richiesta, nessun Mcp-Session-Id.
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    log("errore", { messaggio: String(e?.message ?? e) });
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "errore interno" }, id: null });
    }
  }
});

app.get("/", (_req, res) => res.type("text/plain").send("prova-ui-a14: endpoint MCP su /mcp\n"));

app.listen(PORTA, "0.0.0.0", () => console.log(`in ascolto su http://localhost:${PORTA}/mcp — log in ${LOG}`));
