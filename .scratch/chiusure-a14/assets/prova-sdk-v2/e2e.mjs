import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";

const URI = "ui://probe/card.html";
const handler = createMcpHandler(() => {
  const s = new McpServer({ name: "probe", version: "0.0.0" });
  registerAppResource(s, "card", URI, { mimeType: RESOURCE_MIME_TYPE }, async () => ({
    contents: [{ uri: URI, mimeType: RESOURCE_MIME_TYPE, text: "<h1>ciao</h1>" }],
  }));
  registerAppTool(s, "chiusure_sul_percorso", {
    title: "T", description: "D",
    inputSchema: { ramo: z.string().optional() },
    _meta: { ui: { resourceUri: URI } },
  }, async () => ({ content: [{ type: "text", text: '{"occorrenze":[]}' }] }));
  return s;
});

async function call(body) {
  const res = await handler.fetch(new Request("https://x/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream",
               "mcp-protocol-version": "2025-06-18" },
    body: JSON.stringify(body),
  }));
  const txt = await res.text();
  const ct = res.headers.get("content-type") || "";
  let parsed = null;
  const m = txt.match(/^data: (.*)$/m);
  try { parsed = JSON.parse(m ? m[1] : txt); } catch {}
  return { status: res.status, ct, parsed, raw: txt.slice(0, 200) };
}

const init = await call({ jsonrpc: "2.0", id: 1, method: "initialize", params: {
  protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "c", version: "0" } } });
console.log("initialize:", init.status, "| content-type:", init.ct);
console.log("  capabilities:", JSON.stringify(init.parsed?.result?.capabilities));

const tl = await call({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });
const tool = tl.parsed?.result?.tools?.[0];
console.log("tools/list:", tl.status, "| tool:", tool?.name);
console.log("  _meta (nested+flat forms):", JSON.stringify(tool?._meta));

const tc = await call({ jsonrpc: "2.0", id: 3, method: "tools/call",
  params: { name: "chiusure_sul_percorso", arguments: { ramo: "A14" } } });
console.log("tools/call:", tc.status, "| result:", JSON.stringify(tc.parsed?.result?.content));

const rr = await call({ jsonrpc: "2.0", id: 4, method: "resources/read", params: { uri: URI } });
console.log("resources/read:", rr.status, "| mime:", rr.parsed?.result?.contents?.[0]?.mimeType,
            "| text:", rr.parsed?.result?.contents?.[0]?.text);
if (rr.parsed?.error) console.log("  ERROR:", JSON.stringify(rr.parsed.error));
