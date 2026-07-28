// Il deployable: il guscio col lettore vero. Il `fetch` di piattaforma è
// scelto SOLO qui — è l'unico I/O del servizio e l'unico seam iniettato
// (ADR-0010); ovunque altro il lettore è un parametro.

import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { Lettore, Lettura } from "./core/tipi.js";
import { creaServer, gestisci } from "./guscio.js";

// L'URL non è un contratto pubblico e può spostarsi: se ne accorge la
// sentinella del conteggio, e si ri-deriva in ~10 minuti dal bundle Angular
// del sito.
const URL_FEED = "https://viabilita.autostrade.it/json/previsioni.json";

// Micro-ottimizzazione dichiarata NON PORTANTE (ADR-0003): 60 s in una
// variabile module-global, quanto la cadenza di rigenerazione della fonte.
// I fallimenti non vi entrano mai; un valore scaduto non viene MAI servito.
const CACHE_MS = 60_000;
let cache: { scadeA: number; lettura: Lettura } | null = null;

const lettoreHttp: Lettore = async () => {
	const ora = Date.now();
	if (cache !== null && ora < cache.scadeA) return cache.lettura;
	const risposta = await fetch(URL_FEED);
	const lettura: Lettura = {
		status: risposta.status,
		lastModified: risposta.headers.get("last-modified"),
		corpo: await risposta.text(),
	};
	// Un 200 col corpo sbagliato (HTML al posto del JSON) è un fallimento
	// quanto un non-200: nemmeno lui entra in cache.
	if (risposta.status === 200 && lettura.corpo.startsWith("{"))
		cache = { scadeA: ora + CACHE_MS, lettura };
	return lettura;
};

// RISCALDAMENTO, PORTANTE (ADR-0008): costruire un server e un transport al
// top level paga la valutazione dei moduli SDK/ext-apps/zod dentro il budget
// di startup (1 s, addebitato a parte) invece che nei 10 ms di CPU per
// richiesta del piano Free. Misurato: freddo da 8-15 ms a 6-7 ms; dimagrire
// il global scope lo PEGGIORA (prima richiesta 12→74 ms). Gli oggetti si
// buttano via; la guardia `if (!RISCALDAMENTO)` qui sotto è ciò che li tiene
// referenziati contro bundler e linter — cancellarla disfa la misura senza
// che nulla diventi rosso. Non toccare senza riaprire ADR-0008.
const RISCALDAMENTO = {
	server: creaServer(lettoreHttp),
	transport: new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
	}),
};

export default {
	async fetch(request: Request): Promise<Response> {
		if (!RISCALDAMENTO) return new Response(null, { status: 500 });
		return gestisci(request, lettoreHttp);
	},
} satisfies ExportedHandler;
