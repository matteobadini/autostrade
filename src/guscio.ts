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
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { TABELLA } from "./core/dati/tabella.js";
import type { Esito } from "./core/servizio.js";
import { rispondi } from "./core/servizio.js";
import type { Lettore } from "./core/tipi.js";
import { prosaRifiuto } from "./mcp/errori.js";
import type { ArgomentiTool } from "./mcp/schema.js";
import { SCHEMA_TOOL } from "./mcp/schema.js";
import { DESCRIZIONE_TOOL, ISTRUZIONI_SERVER } from "./mcp/testo.js";
import { CARD_HTML } from "./ui/card.generated.js";

const URI_CARD = "ui://a14/card.html";

/** L'esito di core/ diventa il risultato del tool, ed è l'unico posto dove la
 *  forma del risultato si decide.
 *
 *  Il rifiuto è un **risultato** con `isError: true`, non un'eccezione. Sul
 *  filo non cambia nulla — l'SDK impacchetta un `throw` in `{ isError: true,
 *  content: [error.message] }`, verbatim e senza prefisso — ma costruirlo qui
 *  lo rende osservabile a un test, ed è ciò che permette di asserire la prosa
 *  esatta di tutti e cinque i rifiuti senza passare da un transport. Nessun
 *  payload accanto al dubbio (ADR-0005): mai `occorrenze: []` con un campo di
 *  stato.
 *
 *  Il risultato non porta `_meta`: l'URI della card sta sulla definizione
 *  del tool, e per il protocollo un `_meta` sul risultato è passthrough
 *  opaco verso la view — non un'associazione. Vedi il commento sotto. */
export function risultatoDelTool(esito: Esito): CallToolResult {
	const testo = (t: string) => [{ type: "text" as const, text: t }];
	return esito.tipo === "rifiuto"
		? { isError: true, content: testo(prosaRifiuto(esito.rifiuto)) }
		: { content: testo(JSON.stringify(esito.involucro)) };
}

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

	// L'URI della card sta sulla DEFINIZIONE del tool, e ci resta: nel
	// protocollo MCP Apps l'associazione tool→app vive in `tools/list`, **per
	// tool e non per risultato** — ci sono finite le forme «risorsa nel
	// risultato» e «resource link nel risultato», scartate nella spec per il
	// prefetch. `registerAppTool` normalizza solo `_meta.ui.resourceUri` ↔
	// `_meta["ui/resourceUri"]` sulla definizione, e l'host decide se aprire
	// la view PRIMA che il risultato esista.
	//
	// Conseguenza NON risolvibile da qui, ed è la 25: su un rifiuto Claude
	// tenta la card, non ha nulla da mostrare e ripiega su «Failed to load the
	// MCP app» — un errore dell'host al posto di un errore del tool. Non
	// esiste un modo per dire «per questo risultato non aprire l'app»
	// (ext-apps#694, ext-apps#191); le vie d'uscita note sono tutte vietate
	// qui: sdoppiare il tool, o `isError: false` con lo stato nel payload
	// (ADR-0005). Se ext-apps#191 introduce l'override per risultato, il posto
	// dove metterlo è `risultatoDelTool`.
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
			return risultatoDelTool(risposta.esito);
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
