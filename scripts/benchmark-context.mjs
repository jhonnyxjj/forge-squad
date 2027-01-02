// Synthetic, offline comparison of two views of the same Forge run. No LLM/API calls.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {install} from './install.mjs';
import {projectSummary,boundedJson} from '../kit/inspection.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'forge-context-bench-'));
const bin=path.resolve('bin/forge.mjs');
try{
 const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
 git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');fs.writeFileSync(path.join(root,'README.md'),'fixture');git('add','.');git('commit','-m','base');
 install({directory:root});
 const planPath=path.join(root,'.forge/plan.json');const plan=JSON.parse(fs.readFileSync(planPath,'utf8'));
 plan.tasks=Array.from({length:40},(_,i)=>({id:'T'+i,title:'Fixture '+i,owner:'dev',dependsOn:[],minutes:1,acceptance:['check']}));fs.writeFileSync(planPath,JSON.stringify(plan));
 const cli=(...a)=>execFileSync(process.execPath,[bin,...a],{cwd:root,encoding:'utf8'});cli('start','--authorized');
 const statePath=path.join(root,'.forge-runtime/state.json');const state=JSON.parse(fs.readFileSync(statePath,'utf8'));
 state.events=Array.from({length:80},()=>({command:'fixture',snapshot:{summary:'SYNTHETIC_EVIDENCE'.repeat(100)}}));fs.writeFileSync(statePath,JSON.stringify(state));
 const full=Buffer.byteLength(cli('status'),'utf8');
 // Count all three pages, not merely the first one. Full history intentionally omitted.
 let offset=0,compact=0,pages=0;do{const page=projectSummary(root,{offset,limit:15});compact+=Buffer.byteLength(boundedJson(page),'utf8');pages++;offset=page.nextOffset;}while(offset!==null);
 console.log(JSON.stringify({fixture:{tasks:40,syntheticEvents:80},fullStatusBytes:full,allCompactPagesBytes:compact,pages,byteReductionPercent:Math.round((1-compact/full)*1000)/10,scope:'Synthetic serialized status bytes only; not model tokens, cost, elapsed time or lossless historical export.'},null,2));
}finally{fs.rmSync(root,{recursive:true,force:true});}
