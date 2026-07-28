import { McpServer as V2McpServer, preloadSchemas, createMcpHandler, WebStandardStreamableHTTPServerTransport, PerRequestHTTPServerTransport } from "@modelcontextprotocol/server";
import { McpServer as V1McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";

console.log("v2 exports present -> createMcpHandler:", typeof createMcpHandler,
            "| preloadSchemas:", typeof preloadSchemas,
            "| WebStandardStreamableHTTPServerTransport:", typeof WebStandardStreamableHTTPServerTransport,
            "| PerRequestHTTPServerTransport:", typeof PerRequestHTTPServerTransport);

const v2 = new V2McpServer({ name: "p", version: "0" });
const v1 = new V1McpServer({ name: "p", version: "0" });
console.log("v2 McpServer ctor ok:", v2.constructor.name, "| v1 McpServer ctor ok:", v1.constructor.name);
console.log("same class?:", V2McpServer === V1McpServer);

let ext;
try { ext = await import("@modelcontextprotocol/ext-apps/server"); console.log("ext-apps/server loaded. exports:", Object.keys(ext).join(", ")); }
catch (e) { console.log("ext-apps/server FAILED to load:", e.constructor.name, e.message.split("\n")[0]); process.exit(0); }

for (const [label, srv] of [["V2", v2], ["V1", v1]]) {
  try {
    ext.registerAppTool(srv, "t", { title: "t", description: "d", inputSchema: {}, _meta: { ui: { resourceUri: "ui://x/y.html" } } }, async () => ({ content: [] }));
    console.log(`registerAppTool with ${label} McpServer: OK`);
  } catch (e) {
    console.log(`registerAppTool with ${label} McpServer: THREW ${e.constructor.name}: ${e.message.split("\n")[0]}`);
  }
}
