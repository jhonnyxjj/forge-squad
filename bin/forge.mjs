#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {install,adapters,profiles} from '../scripts/install.mjs';
const help=`ForgeSquad v0.3.0-preview.3
forge init [project-path] [--adapter codex|octo|orca|generic|claude] [--profile fast|feature|sprint] [--dry-run]
forge prompt [--adapter <name>]
forge adapters
forge doctor | validate | status | resume
forge summary [offset] | brief <task-id>
forge mcp <project-path>  (read-only MCP over stdio)
forge run --authorized <manifest.json> [--step]
forge run-resume --authorized <manifest.json> [--step]
forge run-status
forge start --authorized
forge claim|handoff|gate|finish|block|retry <input.json>
Installation never starts agents. Manual installation: node scripts/install.mjs <path>.`;
function parse(args,allowed,allowDirectory=false){
 const out={};for(let i=0;i<args.length;i++){const a=args[i];
 if(a.startsWith('--')){if(!allowed.includes(a)||Object.hasOwn(out,a))throw Error('Invalid or duplicate option: '+a);
 if(a==='--dry-run')out[a]=true;else{const v=args[++i];if(!v||v.startsWith('--'))throw Error('Missing value: '+a);out[a]=v;}}
 else{if(!allowDirectory||out.directory!==undefined)throw Error('Unexpected argument: '+a);out.directory=a;}
 }return out;
}
try{
 const [cmd='help',...args]=process.argv.slice(2);
 if(['help','--help','-h'].includes(cmd))console.log(help);
 else if(cmd==='--version')console.log('0.3.0-preview.3');
 else if(cmd==='adapters'){if(args.length)throw Error('Unexpected arguments');console.log(JSON.stringify({adapters,profiles},null,2));}
 else if(cmd==='init'){
  const o=parse(args,['--adapter','--profile','--dry-run'],true);
  console.log(JSON.stringify(install({directory:o.directory,adapter:o['--adapter'],profile:o['--profile'],dryRun:o['--dry-run']}),null,2));
 }else if(cmd==='prompt'){
  const o=parse(args,['--adapter']);const entry=path.resolve('.forge/launch.mjs');
  if(!fs.existsSync(entry))throw Error('Launcher not installed; run forge init or upgrade manually');
  const {prompt}=await import(pathToFileURL(entry).href);
  console.log(prompt(o['--adapter']));
 }else if(cmd==='mcp'){
  if(args.length!==1||args[0].startsWith('--'))throw Error('Usage: forge mcp <project-path>');
  const {startMcp}=await import('../mcp/server.mjs');
  startMcp(path.resolve(args[0]));
 }else if(cmd==='run-status'){
  if(args.length)throw Error('Usage: forge run-status');
  const {runStatus}=await import('../runner/runtime.mjs');
  console.log(JSON.stringify(runStatus(process.cwd()),null,2));
 }else if(cmd==='run'||cmd==='run-resume'){
  if(args[0]!=='--authorized'||!args[1]||args[1].startsWith('--')||args.length>3||(args.length===3&&args[2]!=='--step'))throw Error('Usage: forge '+cmd+' --authorized <manifest.json> [--step]');
  const manifestPath=path.resolve(args[1]),stat=fs.lstatSync(manifestPath);
  if(!stat.isFile()||stat.size>2*1024*1024)throw Error('Invalid authorization manifest');
  const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  if(manifest.driver!=='codex')throw Error('Only the optional codex driver is enabled in this preview; no live Octo driver yet');
  const {run}=await import('../runner/runtime.mjs');
  const {createCodexDriver}=await import('../runner/codex.mjs');
  const controller=new AbortController();
  process.once('SIGINT',()=>controller.abort());process.once('SIGTERM',()=>controller.abort());
  const result=await run(process.cwd(),manifest,{authorized:true,resume:cmd==='run-resume',driver:createCodexDriver(),maxBatches:args[2]==='--step'?1:Infinity,signal:controller.signal});
  console.log(JSON.stringify(result,null,2));if(result.status==='blocked')process.exitCode=1;
 }else if(cmd==='summary'||cmd==='brief'){
  const {projectSummary,taskBrief,boundedJson}=await import('../kit/inspection.mjs');
  if(cmd==='summary'&&(args.length>1||(args.length===1&&!/^\d+$/.test(args[0]))))throw Error('Usage: forge summary [offset]');
  if(cmd==='brief'&&args.length!==1)throw Error('Usage: forge brief <task-id>');
  console.log(boundedJson(cmd==='summary'?projectSummary(process.cwd(),{offset:Number(args[0]??0)}):taskBrief(process.cwd(),args[0])));
 }else if(['doctor','validate','status','resume','start','claim','handoff','gate','finish','block','retry'].includes(cmd)){
  const expected=['doctor','validate','status','resume'].includes(cmd)?0:1;
  if(args.length!==expected)throw Error('Incorrect argument count');
  if(cmd==='start'&&args[0]!=='--authorized')throw Error('Explicit operator authorization required: forge start --authorized');
  const entry=path.resolve('.forge/forge.mjs');
  if(!fs.existsSync(entry))throw Error('ForgeSquad not installed in this directory');
  const {main}=await import(pathToFileURL(entry).href);
  main([cmd==='start'?'init':cmd,...args]);
 }else throw Error('Unknown command: '+cmd+'; use forge help');
}catch(e){console.error('BLOCKED: '+e.message);process.exitCode=1;}
