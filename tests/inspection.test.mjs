import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {Client} from '@modelcontextprotocol/client';
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio';
import {install} from '../scripts/install.mjs';
import {projectSummary,taskBrief,boundedJson,MAX_RESPONSE_BYTES} from '../kit/inspection.mjs';
import {projectSignature} from '../kit/forge.mjs';
import {repositoryRoot} from '../kit/core/git-root.mjs';

const bin=path.resolve('bin/forge.mjs');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'forge-inspection-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
 git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');
 fs.writeFileSync(path.join(root,'README.md'),'fixture');git('add','.');git('commit','-m','base');
 install({directory:root});
 const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
 const write=(p,x)=>fs.writeFileSync(path.join(root,p),JSON.stringify(x));
 const cli=(...a)=>execFileSync(process.execPath,[bin,...a],{cwd:root,encoding:'utf8'});
 return {root,git,read,write,cli};
}
test('no implicit authorization, scoped task brief, compact CLI and read-only inspection',t=>{
 const f=fixture(t);const status=projectSummary(f.root);
 assert.equal(status.initialized,false);assert.equal(status.readyCount,0);
 assert.equal(taskBrief(f.root,'T01').acceptance.length,2);
 assert.deepEqual(JSON.parse(f.cli('summary')).tasks,status.tasks);
 assert.equal(JSON.parse(f.cli('brief','T01')).id,'T01');
 assert.throws(()=>taskBrief(f.root,'missing'),/Unknown task/);
 assert.equal(fs.existsSync(path.join(f.root,'.forge-runtime')),false);
 f.cli('start','--authorized');assert.equal(projectSummary(f.root).readyCount,1);
 f.write('.forge/plan.json',{...f.read('.forge/plan.json'),id:'changed'});
 assert.throws(()=>projectSummary(f.root),/reconcile state/);
});
test('pagination and budget: never expose evidence, history, arbitrary files or silently truncate',t=>{
 const f=fixture(t);const plan=f.read('.forge/plan.json');const config=f.read('.forge/project.json');const policies=f.read('.forge/core/policies.json');
 plan.tasks=Array.from({length:40},(_,i)=>({id:'T'+i,title:'Task '+i,owner:'dev',dependsOn:[],minutes:1,acceptance:['check']}));
 f.write('.forge/plan.json',plan);f.cli('start','--authorized');
 const state=f.read('.forge-runtime/state.json');
 state.events=Array.from({length:80},()=>({command:'fixture',snapshot:{summary:'PRIVATE_FIXTURE_EVIDENCE'.repeat(100)}}));
 f.write('.forge-runtime/state.json',state);
 const legacy=f.cli('status'),page=boundedJson(projectSummary(f.root,{limit:15}));
 assert.ok(!page.includes('PRIVATE_FIXTURE_EVIDENCE'));assert.ok(Buffer.byteLength(page)<Buffer.byteLength(legacy)/10);
 assert.equal(JSON.parse(page).nextOffset,15);assert.equal(projectSummary(f.root,{offset:30}).nextOffset,null);
 assert.equal(projectSummary(f.root,{offset:30}).tasks.length,10);
 assert.throws(()=>projectSummary(f.root,{limit:26}),/Invalid page/);
 assert.throws(()=>boundedJson({x:'é'.repeat(MAX_RESPONSE_BYTES)}),/context budget/);
 const changed={...plan,tasks:[{...plan.tasks[0],acceptance:['x'.repeat(MAX_RESPONSE_BYTES)]}]};
 f.write('.forge/plan.json',changed);f.write('.forge-runtime/state.json',{...state,tasks:{T0:state.tasks.T0},signature:projectSignature(config,changed,policies)});
 assert.throws(()=>taskBrief(f.root,'T0'),/context budget/);
});
test('summary refuses invalid profile, symlinked data and malformed state',t=>{
 const f=fixture(t);const config=f.read('.forge/project.json');
 f.write('.forge/project.json',{...config,profile:'constructor'});assert.throws(()=>projectSummary(f.root),/invalid profile/);
 f.write('.forge/project.json',config);f.cli('start','--authorized');f.write('.forge-runtime/state.json',null);assert.throws(()=>projectSummary(f.root),/reconcile state/);
 const source=path.join(f.root,'.forge/plan.json');fs.renameSync(source,source+'.orig');
 try{fs.symlinkSync(source+'.orig',source);}catch(e){if(e.code==='EPERM'||e.code==='EACCES')return;throw e;}
 assert.throws(()=>projectSummary(f.root),/Unsafe project path/);
});
test('MCP SDK stdio interoperability: handshake, tools, read-only responses and invalid calls', {timeout:15000},async t=>{
 const f=fixture(t);const client=new Client({name:'fixture',version:'1.0.0'});
 const transport=new StdioClientTransport({command:process.execPath,args:[bin,'mcp',f.root],stderr:'pipe'});
 try{
  await client.connect(transport);
  const {tools}=await client.listTools();assert.deepEqual(tools.map(x=>x.name).sort(),['forge_status','forge_task_brief']);
  assert.ok(tools.every(x=>x.annotations?.readOnlyHint===true));
  const status=await client.callTool({name:'forge_status',arguments:{limit:1}});assert.ok(!status.isError);assert.equal(JSON.parse(status.content[0].text).initialized,false);
  const brief=await client.callTool({name:'forge_task_brief',arguments:{taskId:'T01'}});assert.ok(!brief.isError);assert.equal(JSON.parse(brief.content[0].text).id,'T01');
  const missing=await client.callTool({name:'forge_task_brief',arguments:{taskId:'missing'}});assert.equal(missing.isError,true);
  // The model cannot choose a filesystem root, and the server does not create state.
  try{const extra=await client.callTool({name:'forge_task_brief',arguments:{taskId:'T01',projectPath:'/tmp'}});assert.equal(extra.isError,true);}catch(e){assert.match(String(e),/invalid|validation|unrecognized/i);}
  assert.equal(fs.existsSync(path.join(f.root,'.forge-runtime')),false);
 }finally{await client.close();}
});
test('summary readiness excludes stale dependency SHA, and does not expose old gate results after retry',t=>{
 const f=fixture(t),plan=f.read('.forge/plan.json');
 plan.tasks.push({id:'T02',title:'Dependent',owner:'dev',dependsOn:['T01'],minutes:5,acceptance:['check']});f.write('.forge/plan.json',plan);
 f.cli('start','--authorized');const sha=f.git('rev-parse','HEAD');f.git('branch','forge/T01',sha);
 const s=f.read('.forge-runtime/state.json');s.tasks.T01={status:'done',attempts:1,branch:'forge/T01',sha};f.write('.forge-runtime/state.json',s);
 assert.equal(taskBrief(f.root,'T02').ready,true);
 f.git('branch','-D','forge/T01');const summary=projectSummary(f.root);
 assert.equal(summary.driftCount,1);assert.equal(summary.readyCount,0);assert.equal(taskBrief(f.root,'T02').dependencies[0].drift,true);
 s.tasks.T01={...s.tasks.T01,status:'pending',gates:{QA:{verdict:'FAIL'}}};f.write('.forge-runtime/state.json',s);
 assert.equal(taskBrief(f.root,'T01').gates.QA,null);assert.equal(taskBrief(f.root,'T01').assignment,null);
});

test('repository root accepts native aliases but never an actual subdirectory',t=>{
 const f=fixture(t);
 assert.equal(repositoryRoot(f.root),fs.realpathSync.native(f.root));
 const nested=path.join(f.root,'nested');fs.mkdirSync(nested);assert.throws(()=>repositoryRoot(nested),/repository root/);
 if(process.platform==='win32'){
  // Git and Windows can spell the same directory with different casing.
  const alias=f.root.replace(/[A-Za-z]/g,c=>c===c.toUpperCase()?c.toLowerCase():c.toUpperCase());
  if(fs.existsSync(alias))assert.equal(repositoryRoot(alias),repositoryRoot(f.root));
 }
});
