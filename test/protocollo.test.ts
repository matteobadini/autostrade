// Gruppo 2: attraverso il tool, su Miniflare, SOLO le tre forme protocollari
// che su core/ non esisterebbero. Le risposte del transport escono in SSE
// (`event: message\ndata: …`), non in JSON nudo.

import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestHarness, type TestHarness } from "wrangler";

let sana: TestHarness;
let stantia: TestHarness;

beforeAll(async () => {
	sana = createTestHarness({
		workers: [{ configPath: "./test/workers/sana/wrangler.jsonc" }],
	});
	stantia = createTestHarness({
		workers: [{ configPath: "./test/workers/stantia/wrangler.jsonc" }],
	});
	await Promise.all([sana.listen(), stantia.listen()]);
}, 60_000);

afterAll(async () => {
	await Promise.all([sana?.close(), stantia?.close()]);
});

async function chiama(harness: TestHarness, argomenti: Record<string, string>) {
	const risposta = await harness.fetch("http://x/mcp", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id: 1,
			method: "tools/call",
			params: { name: "chiusure_sul_percorso", arguments: argomenti },
		}),
	});
	const testo = await risposta.text();
	return JSON.parse(testo.replace(/^event: message\ndata: /, ""));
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

it("/.well-known risponde 404 pulito", async () => {
	const risposta = await sana.fetch(
		"http://x/.well-known/oauth-authorization-server",
	);
	expect(risposta.status).toBe(404);
}, 30_000);
