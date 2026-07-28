import { McpServer, createMcpHandler, preloadSchemas } from "@modelcontextprotocol/server";
import { registerAppTool, registerAppResource, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
const U="ui://x/c.html";
preloadSchemas();
const h=createMcpHandler(()=>{
  const s=new McpServer({name:"a",version:"0"});
  registerAppResource(s,"c",U,{mimeType:RESOURCE_MIME_TYPE},async()=>({contents:[{uri:U,mimeType:RESOURCE_MIME_TYPE,text:"x"}]}));
  registerAppTool(s,"t",{title:"t",description:"d",inputSchema:{ramo:z.string().optional()},_meta:{ui:{resourceUri:U}}},async()=>({content:[]}));
  return s;
});
export default { fetch:(req)=>h.fetch(req) };
