// Lo STESSO guscio con il lettore puntato su una fixture sana: il campione
// reale, con `last-modified` e `d_agg` riportati a «adesso» perché le
// sentinelle misurino la salute della lettura, non l'età del campione — un
// rosso deve sempre significare «ho rotto il codice», mai «il campione è
// invecchiato». Nessun ramo di codice apposta: solo un argomento diverso
// (ADR-0010). Serve ai test di protocollo e, deployato con nome
// sacrificabile, al giro 2 del collaudo.

import previsioni from "../../../.scratch/chiusure-a14/assets/campioni/previsioni-2026-07-28.json";
import type { Lettore } from "../../../src/core/tipi.js";
import { gestisci } from "../../../src/guscio.js";

const eventi = (previsioni as { events: Record<string, unknown>[] }).events.map(
	(e) => ({ ...e, d_agg: Date.now() }),
);
const CORPO = JSON.stringify({ events: eventi });

const lettoreDaFixture: Lettore = async () => ({
	status: 200,
	lastModified: new Date().toUTCString(),
	corpo: CORPO,
});

export default {
	async fetch(request: Request): Promise<Response> {
		return gestisci(request, lettoreDaFixture);
	},
} satisfies ExportedHandler;
