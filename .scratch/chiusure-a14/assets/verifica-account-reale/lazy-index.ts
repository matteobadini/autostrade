// Variante "lazy": il global scope non valuta SDK MCP, ext-apps ne' zod.
// Tutto cio' che li importa vive in ./server.js, caricato con import()
// dinamico dentro il fetch handler.
export default {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		if (url.pathname !== "/mcp")
			return new Response("not found", { status: 404 });
		const { gestisci } = await import("./server.js");
		return gestisci(request);
	},
} satisfies ExportedHandler;
