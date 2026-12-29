#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {install,adapters,profiles} from '../scripts/install.mjs';
const help=`ForgeSquad v0.2
forge init [project-path] [--adapter codex|octo|orca|generic|claude] [--profile fast|feature|sprint] [--dry-run]
forge prompt [--adapter <name>]
forge adapters
forge doctor | validate | status | resume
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
 else if(cmd==='--version')console.log('0.2.0');
 else if(cmd==='adapters'){if(args.length)throw Error('Unexpected arguments');console.log(JSON.stringify({adapters,profiles},null,2));}
 else if(cmd==='init'){
  const o=parse(args,['--adapter','--profile','--dry-run'],true);
  console.log(JSON.stringify(install({directory:o.directory,adapter:o['--adapter'],profile:o['--profile'],dryRun:o['--dry-run']}),null,2));
 }else if(cmd==='prompt'){
  const o=parse(args,['--adapter']);const entry=path.resolve('.forge/launch.mjs');
  if(!fs.existsSync(entry))throw Error('Launcher not installed; run forge init or upgrade manually');
  const {prompt}=await import(pathToFileURL(entry).href);
  console.log(prompt(o['--adapter']));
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
