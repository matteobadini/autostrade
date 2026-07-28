import { afterAll, beforeAll, expect, it } from "vitest";
import { createTestHarness, type TestHarness } from "wrangler";

let harness: TestHarness;

beforeAll(async () => {
	harness = createTestHarness({
		workers: [{ configPath: "./wrangler.jsonc" }],
	});
	await harness.listen();
}, 60_000);

afterAll(async () => await harness?.close());

const rpc = async (body: unknown) => {
	const r = await harness.fetch("http://x/mcp", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json, text/event-stream",
		},
		body: JSON.stringify(body),
	});
	const testo = await r.text();
	return JSON.parse(testo.replace(/^event: message\ndata: /, ""));
};

it("initialize dichiara tools e resources", async () => {
	const r = await rpc({
		jsonrpc: "2.0",
		id: 1,
		method: "initialize",
		params: {
			protocolVersion: "2025-06-18",
			capabilities: {},
			clientInfo: { name: "test", version: "1" },
		},
	});
	expect(r.result.capabilities).toHaveProperty("tools");
	expect(r.result.capabilities).toHaveProperty("resources");
});

it("il tool passa per core e filtra", async () => {
	const r = await rpc({
		jsonrpc: "2.0",
		id: 2,
		method: "tools/call",
		params: { name: "chiusure_sul_percorso", arguments: {} },
	});
	expect(JSON.parse(r.result.content[0].text).occorrenze).toHaveLength(1);
});

it("/.well-known risponde 404 pulito (ticket 10)", async () => {
	const r = await harness.fetch(
		"http://x/.well-known/oauth-authorization-server",
	);
	expect(r.status).toBe(404);
});
