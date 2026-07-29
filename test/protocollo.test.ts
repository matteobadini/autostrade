// Gruppo 2: attraverso il tool, su Miniflare, SOLO le forme protocollari che
// su core/ non esisterebbero — la busta del rifiuto, l'associazione tool→app e
// il 404 di /.well-known. Le risposte del transport escono in SSE
// (`event: message\ndata: …`), non in JSON nudo.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestHarness, type TestHarness } from "wrangler";

let sana: TestHarness;
let stantia: TestHarness;
let muta: TestHarness;

beforeAll(async () => {
	sana = createTestHarness({
		workers: [{ configPath: "./test/workers/sana/wrangler.jsonc" }],
	});
	stantia = createTestHarness({
		workers: [{ configPath: "./test/workers/stantia/wrangler.jsonc" }],
	});
	muta = createTestHarness({
		workers: [{ configPath: "./test/workers/muta/wrangler.jsonc" }],
	});
	await Promise.all([sana.listen(), stantia.listen(), muta.listen()]);
}, 60_000);

afterAll(async () => {
	await Promise.all([sana?.close(), stantia?.close(), muta?.close()]);
});

async function invia(
	harness: TestHarness,
	method: string,
	params: Record<string, unknown>,
) {
	const risposta = await harness.fetch("http://x/mcp", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
		},
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
	});
	const testo = await risposta.text();
	return JSON.parse(testo.replace(/^event: message\ndata: /, ""));
}

async function chiama(harness: TestHarness, argomenti: Record<string, string>) {
	return invia(harness, "tools/call", {
		name: "chiusure_sul_percorso",
		arguments: argomenti,
	});
}

it("a sentinella scattata il tool risponde con un errore MCP senza payload", async () => {
	const busta = await chiama(stantia, {});
	// La busta JSON-RPC, non il verdetto di core/: l'errore è del tool…
	expect(busta.result.isError).toBe(true);
	const testo: string = busta.result.content[0].text;
	// …porta codice macchina, valore osservato, soglia e il divieto di retry…
	expect(testo).toContain("[lettura_non_credibile]");
	expect(testo).toMatch(/soglia 15 minuti/);
	expect(testo).toContain("Riprovare non aiuta.");
	// …e NESSUN dato: mai una `occorrenze: []` accanto al dubbio (ADR-0005).
	expect(testo).not.toContain('"occorrenze"');
	expect(busta.result.structuredContent).toBeUndefined();
}, 30_000);

it("adiacenza ignota: stesso errore, codice proprio, i due caselli nel messaggio", async () => {
	const busta = await chiama(sana, { da: "Rosignano", a: "Cesena Nord" });
	expect(busta.result.isError).toBe(true);
	const testo: string = busta.result.content[0].text;
	expect(testo).toContain("[adiacenza_ignota]");
	expect(testo).toContain("Rosignano");
	expect(testo).toContain("Cesena Nord");
	expect(testo).toContain("Riprovare non aiuta.");
}, 30_000);

// La 25: quello che l'utente vede su un rifiuto dipende da come l'host legge
// la busta, e la busta è questa. Tutti e cinque i rifiuti, non solo i due che
// avevano già un test sopra.
describe("tutti e cinque i rifiuti escono come errore del tool", () => {
	const CASI: [string, () => TestHarness, Record<string, string>][] = [
		["fonte_non_leggibile", () => muta, {}],
		["lettura_non_credibile", () => stantia, {}],
		["adiacenza_ignota", () => sana, { da: "Rosignano", a: "Cesena Nord" }],
		["casello_non_risolto", () => sana, { da: "Bologna", a: "Milano" }],
		["intervallo_non_valido", () => sana, { da_quando: "domani sera" }],
	];

	for (const [codice, harness, argomenti] of CASI)
		it(`${codice}: isError nel result, prosa nel testo, nessun payload`, async () => {
			const busta = await chiama(harness(), argomenti);
			// Un result con isError, non un error JSON-RPC: la prosa deve
			// arrivare al modello, e un errore di protocollo no.
			expect(busta.error).toBeUndefined();
			expect(busta.result.isError).toBe(true);
			expect(busta.result.content[0].text).toContain(`[${codice}]`);
			expect(busta.result.structuredContent).toBeUndefined();
			// E nessun URI di card sul risultato: se un giorno il protocollo
			// avrà un override per risultato, è qui che va acceso.
			expect(JSON.stringify(busta.result)).not.toContain("ui://");
		}, 30_000);

	it("l'URI della card sta sulla definizione del tool, non sul risultato", async () => {
		const lista = await invia(sana, "tools/list", {});
		const tool = lista.result.tools[0];
		expect(tool.name).toBe("chiusure_sul_percorso");
		// Le due chiavi che `registerAppTool` normalizza: è l'associazione
		// tool→app, e vale per OGNI esito di questo tool — compreso un rifiuto.
		expect(tool._meta.ui.resourceUri).toBe("ui://a14/card.html");
		expect(tool._meta["ui/resourceUri"]).toBe("ui://a14/card.html");

		const busta = await chiama(sana, { da: "Bologna", a: "Cesena Nord" });
		expect(busta.result.isError).toBeUndefined();
		expect(JSON.stringify(busta.result)).not.toContain("ui://");
	}, 30_000);
});

it("/.well-known risponde 404 pulito", async () => {
	const risposta = await sana.fetch(
		"http://x/.well-known/oauth-authorization-server",
	);
	expect(risposta.status).toBe(404);
}, 30_000);
