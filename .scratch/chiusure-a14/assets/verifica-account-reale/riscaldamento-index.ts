import {
	RESOURCE_MIME_TYPE,
	registerAppResource,
	registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { type Evento, filtra } from "./core/rilevanza.js";
import { CARD_HTML } from "./ui/card.generated.js";

const URI_CARD = "ui://prova-stack-a14/card.html";

const EVENTI: Evento[] = [
	{
		c_ele: "1",
		c_str: "A14",
		c_dir: "1",
		n_km_ini: 4.8,
		n_km_fin: 9.0,
		t_des_it: "chiusura A14 4.8-9.0",
	},
	{
		c_ele: "2",
		c_str: "A1",
		c_dir: "1",
		n_km_ini: 200,
		n_km_fin: 205,
		t_des_it: "chiusura A1 200-205",
	},
];

function creaServer(): McpServer {
	const server = new McpServer({ name: "prova-stack-a14", version: "0.0.0" });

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
			description: "Prova di stack: filtra le chiusure finte su un segmento.",
			inputSchema: { ramo: z.string().optional() },
			_meta: { ui: { resourceUri: URI_CARD } },
		},
		async ({ ramo }: { ramo?: string }) => {
			const trovate = filtra(EVENTI, [
				{ ramo: ramo ?? "A14", km_da: 0, km_a: 25 },
			]);
			return {
				content: [
					{
						type: "text" as const,
						text: JSON.stringify({ occorrenze: trovate }),
					},
				],
			};
		},
	);

	return server;
}

// Riscaldamento: costruire un server e un transport al global scope forza la
// valutazione dei moduli SDK/ext-apps/zod dentro il budget di *startup* (1 s,
// misurato dal deploy) invece che dentro quello di CPU per richiesta (10 ms sul
// piano Free). Gli oggetti sono usa-e-getta: lo stateless del [12] resta, ogni
// richiesta continua a crearsi il suo server e il suo transport.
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

		// Stateless: un server e un transport per richiesta, nessuna sessione,
		// nessun Durable Object (ticket 10: sette `initialize` da quattro identità).
		const transport = new WebStandardStreamableHTTPServerTransport({
			sessionIdGenerator: undefined,
		});
		const server = creaServer();
		await server.connect(transport);
		return transport.handleRequest(request);
	},
} satisfies ExportedHandler;
