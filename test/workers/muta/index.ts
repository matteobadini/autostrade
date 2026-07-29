// Lo STESSO guscio con il lettore che non riesce a leggere: la fonte risponde
// 503 e il corpo è vuoto. Serve al test della busta di `fonte_non_leggibile`,
// il solo rifiuto che nasce dalla lettura e non dalle sentinelle.

import type { Lettore } from "../../../src/core/tipi.js";
import { gestisci } from "../../../src/guscio.js";

const lettoreMuto: Lettore = async () => ({
	status: 503,
	lastModified: null,
	corpo: "",
});

export default {
	async fetch(request: Request): Promise<Response> {
		return gestisci(request, lettoreMuto);
	},
} satisfies ExportedHandler;
