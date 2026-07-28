// Lo STESSO guscio con il lettore che serve una lettura ferma: il campione
// reale ma `last-modified` vecchio di anni — UNA sola sentinella basta
// (sono in OR). Serve al test dell'errore MCP senza payload e, deployato con
// nome sacrificabile, al giro 1 del collaudo.

import previsioni from "../../../.scratch/chiusure-a14/assets/campioni/previsioni-2026-07-28.json";
import type { Lettore } from "../../../src/core/tipi.js";
import { gestisci } from "../../../src/guscio.js";

const eventi = (previsioni as { events: Record<string, unknown>[] }).events.map(
	(e) => ({ ...e, d_agg: Date.now() }),
);
const CORPO = JSON.stringify({ events: eventi });

const lettoreFermo: Lettore = async () => ({
	status: 200,
	lastModified: "Mon, 01 Jan 2024 08:12:00 GMT",
	corpo: CORPO,
});

export default {
	async fetch(request: Request): Promise<Response> {
		return gestisci(request, lettoreFermo);
	},
} satisfies ExportedHandler;
