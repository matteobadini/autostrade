import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
const U="ui://x/c.html";
export default { async fetch(req){
  const t=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined});
  const s=new McpServer({name:"a",version:"0"});
  registerAppResource(s,"c",U,{mimeType:RESOURCE_MIME_TYPE},async()=>({contents:[{uri:U,mimeType:RESOURCE_MIME_TYPE,text:"x"}]}));
  registerAppTool(s,"t",{title:"t",description:"d",inputSchema:{ramo:z.string().optional()},_meta:{ui:{resourceUri:U}}},async()=>({content:[]}));
  await s.connect(t); return t.handleRequest(req);
}};
