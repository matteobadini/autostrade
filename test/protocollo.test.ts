// Gruppo 2: attraverso il tool, su Miniflare, SOLO le forme protocollari che
// su core/ non esisterebbero. Le risposte del transport escono in SSE
// (`event: message\ndata: …`), non in JSON nudo.
//
// ADR-0010 le enumera tre — errore MCP senza payload, adiacenza ignota, 404 su
// /.well-known. La 25 ne aggiunge una QUARTA, e il conflitto sta scritto qui
// invece di essere corretto in silenzio: l'associazione tool→app vive in
// `tools/list`, esiste solo sul filo, e la 25 è esattamente una domanda su di
// essa. I cinque rifiuti restano dove costano poco (test/rifiuto.test.ts, sul
// guscio): qui ne passano due, quanto basta a provare che l'SDK non tocca la
// busta fra il guscio e il filo.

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

// La quarta forma, ed è la 25: dove sta l'URI della card decide cosa vede
// l'utente su un rifiuto. Sta sulla DEFINIZIONE del tool — e quindi vale per
// ogni esito, compreso un `isError`, che è la ragione del riquadro rosso. Il
// test inchioda la posizione: il giorno in cui il protocollo avesse un
// override per risultato (ext-apps#191), questo rosso indica dove metterlo.
it("l'URI della card sta sulla definizione del tool, non sul risultato", async () => {
	const lista = await invia(sana, "tools/list", {});
	const tool = lista.result.tools[0];
	expect(tool.name).toBe("chiusure_sul_percorso");
	// Le due chiavi che `registerAppTool` normalizza sulla definizione.
	expect(tool._meta.ui.resourceUri).toBe("ui://a14/card.html");
	expect(tool._meta["ui/resourceUri"]).toBe("ui://a14/card.html");

	// Nessuno dei due esiti porta l'URI nel risultato: né il rifiuto — ed è
	// ciò che serviva — né il successo, che lo eredita dalla definizione.
	const felice = await chiama(sana, { da: "Bologna", a: "Cesena Nord" });
	expect(felice.result.isError).toBeUndefined();
	expect(JSON.stringify(felice.result)).not.toContain("ui://");
	const rifiuto = await chiama(sana, { da: "Bologna", a: "Milano" });
	expect(rifiuto.result.isError).toBe(true);
	expect(rifiuto.result.content[0].text).toContain("[casello_non_risolto]");
	expect(JSON.stringify(rifiuto.result)).not.toContain("ui://");
}, 30_000);

it("/.well-known risponde 404 pulito", async () => {
	const risposta = await sana.fetch(
		"http://x/.well-known/oauth-authorization-server",
	);
	expect(risposta.status).toBe(404);
}, 30_000);
