// La busta del tool, sul guscio e senza transport: tutti e cinque i rifiuti
// escono come risultato con `isError: true` e la prosa di `prosaRifiuto`, e
// NESSUNO dei due rami porta un `_meta` — l'URI della card sta sulla
// definizione del tool (vedi il commento in src/guscio.ts, e la 25).
// I rifiuti non sono letterali scritti a mano: nascono da `rispondi` come in
// produzione, così la prosa attesa non può divergere dal rifiuto vero.

import { describe, expect, it } from "vitest";
import { TABELLA } from "../src/core/dati/tabella.js";
import type { Parametri, Rifiuto } from "../src/core/servizio.js";
import { rispondi } from "../src/core/servizio.js";
import type { Lettore } from "../src/core/tipi.js";
import { risultatoDelTool } from "../src/guscio.js";
import { prosaRifiuto } from "../src/mcp/errori.js";
import {
	ADESSO,
	CORPO_PREVISIONI,
	LETTORE_VIETATO,
	lettoreDi,
} from "./aiuti.js";

const VECCHIO = "Mon, 01 Jan 2024 08:12:00 GMT";
const TRATTA_SANA = { da: "Bologna", a: "Cesena Nord" };

async function esitoDi(lettore: Lettore, argomenti: Parametri) {
	const r = await rispondi(
		{ lettore, tabella: TABELLA, adesso: ADESSO },
		argomenti,
	);
	return r.esito;
}

const CASI: {
	codice: Rifiuto["codice"];
	lettore: Lettore;
	argomenti: Parametri;
}[] = [
	{
		codice: "fonte_non_leggibile",
		lettore: lettoreDi("", null, 503),
		argomenti: TRATTA_SANA,
	},
	{
		codice: "lettura_non_credibile",
		lettore: lettoreDi(CORPO_PREVISIONI, VECCHIO),
		argomenti: TRATTA_SANA,
	},
	// I tre che nascono all'ingresso della query: non costano una lettura, e
	// il lettore vietato lo dimostra.
	{
		codice: "adiacenza_ignota",
		lettore: LETTORE_VIETATO,
		argomenti: { da: "Rosignano", a: "Cesena Nord" },
	},
	{
		codice: "casello_non_risolto",
		lettore: LETTORE_VIETATO,
		argomenti: { da: "Bologna", a: "Milano" },
	},
	{
		codice: "intervallo_non_valido",
		lettore: LETTORE_VIETATO,
		argomenti: { ...TRATTA_SANA, da_quando: "domani sera" },
	},
];

describe("il rifiuto è un risultato del tool, non un'eccezione", () => {
	for (const caso of CASI)
		it(`${caso.codice}: isError con la prosa come unico contenuto`, async () => {
			const esito = await esitoDi(caso.lettore, caso.argomenti);
			if (esito.tipo !== "rifiuto") throw new Error("atteso un rifiuto");
			expect(esito.rifiuto.codice).toBe(caso.codice);

			const busta = risultatoDelTool(esito);
			expect(busta.isError).toBe(true);
			expect(busta.content).toEqual([
				{ type: "text", text: prosaRifiuto(esito.rifiuto) },
			]);
			// Nessun payload accanto al dubbio (ADR-0005).
			expect(busta.structuredContent).toBeUndefined();
			expect(JSON.stringify(busta)).not.toContain('"occorrenze"');
		});
});

describe("l'URI della card non viaggia sul risultato", () => {
	it("il rifiuto non porta `_meta`", async () => {
		for (const caso of CASI) {
			const busta = risultatoDelTool(
				await esitoDi(caso.lettore, caso.argomenti),
			);
			expect(busta._meta).toBeUndefined();
			expect(JSON.stringify(busta)).not.toContain("ui://");
		}
	});

	// Il contro-caso: nemmeno il successo lo porta. L'associazione tool→app è
	// per tool, in `tools/list`, e il protocollo non ha un override per
	// risultato (ext-apps#191); il test lo inchioda perché il giorno in cui ne
	// esistesse uno, questo rosso indichi il posto giusto dove metterlo.
	it("il successo non porta `_meta`, e porta l'involucro come testo", async () => {
		const esito = await esitoDi(lettoreDi(CORPO_PREVISIONI), TRATTA_SANA);
		if (esito.tipo !== "risposta") throw new Error("attesa una risposta");
		const busta = risultatoDelTool(esito);
		expect(busta.isError).toBeUndefined();
		expect(busta._meta).toBeUndefined();
		const contenuto = busta.content?.[0];
		if (contenuto?.type !== "text")
			throw new Error("atteso un contenuto testo");
		expect(JSON.parse(contenuto.text)).toEqual(esito.involucro);
	});
});
