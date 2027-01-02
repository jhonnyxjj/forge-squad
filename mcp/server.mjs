import {McpServer} from '@modelcontextprotocol/server';
import {serveStdio} from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';
import {trustedProject,projectSummary,taskBrief,boundedJson} from '../kit/inspection.mjs';

// The operator fixes the project at process start. The model cannot select a path,
// authorize a run, execute commands or mutate state through this milestone.
export function startMcp(directory){
 const root=trustedProject(directory);
 const result=fn=>{
  try{return {content:[{type:'text',text:boundedJson(fn())}]};}
  catch{return {isError:true,content:[{type:'text',text:'Inspection blocked: invalid/missing project data, stale state, unknown task or response budget exceeded. Check local Forge configuration and use a smaller page or task.'}]};}
 };
 return serveStdio(()=>{
  const server=new McpServer({name:'forge-squad',version:'0.3.0-preview.2'});
  server.registerTool('forge_status',{
   description:'Compact paginated task status, readiness, WIP and drift for the selected Forge project. No history or writes.',
   inputSchema:z.object({offset:z.number().int().min(0).default(0),limit:z.number().int().min(1).max(25).default(15)}).strict(),
   annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
  },async args=>result(()=>projectSummary(root,args)));
  server.registerTool('forge_task_brief',{
   description:'Read one task, exact acceptance criteria, paths, dependencies and current gates. No raw history or execution.',
   inputSchema:z.object({taskId:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/)}).strict(),
   annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}
  },async ({taskId})=>result(()=>taskBrief(root,taskId)));
  return server;
 });
}
