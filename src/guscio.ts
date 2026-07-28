// Il guscio MCP: possiede I/O e prosa, e innesta core/ nel tool. Stateless:
// un server e un transport per richiesta — l'host apre sette `initialize` da
// quattro identità per conversazione, le sessioni sono state misurate non
// esistere (ADR-0002, ADR-0009: SDK v1, la card è inchiodata a ext-apps).

import {
	RESOURCE_MIME_TYPE,
	registerAppResource,
	registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { TABELLA } from "./core/dati/tabella.js";
import { rispondi } from "./core/servizio.js";
import type { Lettore } from "./core/tipi.js";
import { prosaRifiuto } from "./mcp/errori.js";
import type { ArgomentiTool } from "./mcp/schema.js";
import { SCHEMA_TOOL } from "./mcp/schema.js";
import { DESCRIZIONE_TOOL, ISTRUZIONI_SERVER } from "./mcp/testo.js";
import { CARD_HTML } from "./ui/card.generated.js";

const URI_CARD = "ui://a14/card.html";

export function creaServer(lettore: Lettore): McpServer {
	const server = new McpServer(
		{ name: "chiusure-a14", version: "1.0.0" },
		// Le istruzioni portano il solo blocco della prosa, dalla stessa
		// costante della description, e sono dichiarate non portanti: non è
		// verificato quale identità dell'host le passi al modello.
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
			inputSchema: SCHEMA_TOOL,
			_meta: { ui: { resourceUri: URI_CARD } },
		},
		async (argomenti: ArgomentiTool) => {
			// La lettura è agganciata alla chiamata del tool, non all'handshake
			// (ADR-0003), e `letto_alle` è l'ora vera della lettura: il divieto
			// di avverbi poggia sul fatto che sia citabile.
			const risposta = await rispondi(
				{ lettore, tabella: TABELLA, adesso: new Date() },
				argomenti,
			);
			// Le soglie sono congetture: i tre valori osservati si registrano a
			// ogni invocazione, e dopo una stagione si correggono con dati.
			console.log(JSON.stringify({ sentinelle: risposta.sentinelle }));
			if (risposta.esito.tipo === "rifiuto")
				// Errore MCP senza payload (ADR-0005): mai `occorrenze: []` con
				// un campo di stato accanto.
				throw new Error(prosaRifiuto(risposta.esito.rifiuto));
			return {
				content: [
					{
						type: "text" as const,
						text: JSON.stringify(risposta.esito.involucro),
					},
				],
			};
		},
	);

	return server;
}

export async function gestisci(
	request: Request,
	lettore: Lettore,
): Promise<Response> {
	const url = new URL(request.url);
	// Claude sonda /.well-known in modo incondizionato anche su un server
	// authless (tre GET prima di ogni initialize): 404 pulito, non un errore
	// del transport.
	if (url.pathname !== "/mcp")
		return new Response("not found", { status: 404 });

	const transport = new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
	});
	const server = creaServer(lettore);
	await server.connect(transport);
	return transport.handleRequest(request);
}
