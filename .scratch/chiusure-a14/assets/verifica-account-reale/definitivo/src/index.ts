import {
	RESOURCE_MIME_TYPE,
	registerAppResource,
	registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { INVOLUCRO } from "./fixture.js";
import { DESCRIZIONE_TOOL, ISTRUZIONI_SERVER } from "./testo.js";
import { CARD_HTML } from "./ui/card.generated.js";

const URI_CARD = "ui://a14/card.html";

function creaServer(): McpServer {
	const server = new McpServer(
		{ name: "chiusure-a14", version: "0.0.0" },
		// Il 17: le istruzioni portano il solo blocco della prosa, dalla stessa
		// costante, e sono dichiarate non portanti.
		{ instructions: ISTRUZIONI_SERVER },
	);

	registerAppResource(
		server,
		"card",
		URI_CARD,
		{ mimeType: RESOURCE_MIME_TYPE },
		async () => ({
			contents: [
				{ uri: URI_CARD, mimeType: RESOURCE_MIME_TYPE, text: CARD_HTML },
			],
		}),
	);

	registerAppTool(
		server,
		"chiusure_sul_percorso",
		{
			title: "Chiusure sul percorso",
			description: DESCRIZIONE_TOOL,
			inputSchema: {
				da: z.string().optional(),
				a: z.string().optional(),
				da_quando: z.string().optional(),
				a_quando: z.string().optional(),
			},
			_meta: { ui: { resourceUri: URI_CARD } },
		},
		async () => ({
			content: [
				{
					type: "text" as const,
					// `letto_alle` deve essere l'ora vera della lettura: il divieto di
					// avverbi del 08 poggia sul fatto che sia citabile.
					text: JSON.stringify({
						...INVOLUCRO,
						letto_alle: new Date().toISOString(),
					}),
				},
			],
		}),
	);

	return server;
}

// Riscaldamento (ticket 19): costruire un server e un transport al global scope
// paga la valutazione dei moduli SDK/ext-apps/zod dentro il budget di *startup*
// (1 s) invece che in quello di CPU per richiesta (10 ms sul piano Free).
// Misurato: 8-15 ms -> 6-7 ms. Usa-e-getta, quindi lo stateless del 12 resta.
const RISCALDAMENTO = {
	server: creaServer(),
	transport: new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
	}),
};

export default {
	async fetch(request: Request): Promise<Response> {
		if (!RISCALDAMENTO) return new Response(null, { status: 500 });
		const url = new URL(request.url);
		// Claude sonda /.well-known in modo incondizionato anche su un server
		// authless: 404 pulito, non un errore del transport (ticket 10).
		if (url.pathname !== "/mcp")
			return new Response("not found", { status: 404 });

		const transport = new WebStandardStreamableHTTPServerTransport({
			sessionIdGenerator: undefined,
		});
		const server = creaServer();
		await server.connect(transport);
		return transport.handleRequest(request);
	},
} satisfies ExportedHandler;
