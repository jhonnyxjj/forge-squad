import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {install} from '../scripts/install.mjs';
import {run,runStatus} from '../runner/runtime.mjs';
import {projectSummary,boundedJson} from '../kit/inspection.mjs';

function fixture(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'forge-run-'));
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');
 fs.mkdirSync(path.join(root,'src'));fs.mkdirSync(path.join(root,'api'));
 fs.writeFileSync(path.join(root,'src','a.txt'),'base');
 fs.writeFileSync(path.join(root,'api','b.txt'),'base');git('add','.');git('commit','-m','base');
 const baseSha=git('rev-parse','HEAD');install({directory:root,profile:'sprint'});
 const configFile=path.join(root,'.forge/project.json'),config=JSON.parse(fs.readFileSync(configFile));
 config.ownership={frontend:{allow:['src/**'],deny:[]},backend:{allow:['api/**'],deny:[]}};
 fs.writeFileSync(configFile,JSON.stringify(config));
 const plan={version:1,id:'fixture',tasks:[
  {id:'A',owner:'frontend',title:'Frontend',dependsOn:[],minutes:1,acceptance:['front works']},
  {id:'B',owner:'backend',title:'Backend',dependsOn:[],minutes:1,acceptance:['api works']},
  {id:'C',owner:'frontend',title:'Follow-up',dependsOn:['A','B'],minutes:1,acceptance:['both work']}
 ]};fs.writeFileSync(path.join(root,'.forge/plan.json'),JSON.stringify(plan));
 git('add','.');git('commit','-m','kit');
 const manifest={version:1,baseSha:git('rev-parse','HEAD'),taskIds:['A','B','C'],maxWorkers:2,maxCalls:12,maxTokens:1000,maxMinutes:5,driver:'fixture',checks:Object.fromEntries(plan.tasks.map(t=>[t.id,t.acceptance.map(criterion=>({criterion,argv:[process.execPath,'-e','process.exit(0)']}))]))};
 const calls=[];let active=0,peak=0;
 const driver={id:'fixture',async execute(request){
  calls.push(request);active++;peak=Math.max(peak,active);
  try{
   await new Promise(r=>setTimeout(r,20));
   if(request.role==='DEV'){
    const target=request.task.id==='B'?'api/b.txt':'src/a.txt';
    fs.appendFileSync(path.join(request.cwd,target),'\n'+request.task.id);
   }
   return {sessionId:request.dispatchId,verdict:'PASS',inputTokens:10,outputTokens:5};
  }finally{active--;}
 }};
 return {root,git,manifest,driver,calls,get peak(){return peak},clean:()=>fs.rmSync(root,{recursive:true,force:true})};
}
test('isolated sessions, independent QA/review, parallel owners and dependent merge; restart does not repeat finished work',async()=>{
 const f=fixture();try{
  const main=f.git('rev-parse','main');
  const result=await run(f.root,f.manifest,{authorized:true,driver:f.driver});
  assert.equal(result.status,'complete');assert.equal(f.peak,2);
  assert.equal(f.calls.length,9);assert.equal(new Set(f.calls.map(x=>x.dispatchId)).size,9);
  assert.equal(new Set(f.calls.map(x=>x.cwd)).size,9);
  assert.equal(f.git('rev-parse','main'),main);
  assert.equal(f.git('show',result.integrationBranch+':src/a.txt'),'base\nA\nC');
  assert.equal(f.git('show',result.integrationBranch+':api/b.txt'),'base\nB');
  assert.equal(fs.readFileSync(path.join(f.root,'src/a.txt'),'utf8'),'base');
  assert.ok(f.calls.every(x=>!('history' in x)&&!('transcript' in x)));
  const c=f.calls.find(x=>x.role==='DEV'&&x.task.id==='C');
  assert.equal(c.task.dependencies.length,2);
  const resumed=await run(f.root,f.manifest,{authorized:true,driver:f.driver,resume:true});
  assert.equal(resumed.status,'complete');assert.equal(f.calls.length,9);
  assert.equal(runStatus(f.root).usage.totalTokens,135);
  const summary=projectSummary(f.root);assert.equal(summary.runner.status,'complete');assert.equal(summary.runner.totalTokens,135);assert.ok(!boundedJson(summary).includes(f.calls[0].dispatchId));
 }finally{f.clean();}
});
test('no authorization, failed real QA, out-of-owner edits, and uncertain dispatch fail closed',async()=>{
 for(const kind of ['unauthorized','qa','ownership','uncertain']){
  const f=fixture();try{
   if(kind==='unauthorized'){
    await assert.rejects(run(f.root,f.manifest,{driver:f.driver}),/authorization/);
    assert.equal(fs.existsSync(path.join(f.root,'.forge-runtime','runner.json')),false);continue;
   }
   f.manifest.taskIds=['A'];delete f.manifest.checks.B;delete f.manifest.checks.C;
   if(kind==='qa')f.manifest.checks.A[0].argv=[process.execPath,'-e','process.exit(9)'];
   if(kind==='ownership')f.driver.execute=async r=>{fs.writeFileSync(path.join(r.cwd,'api','bad'),'wrong');return {sessionId:r.dispatchId,verdict:'PASS',inputTokens:1,outputTokens:1}};
   if(kind==='uncertain')f.driver.execute=async()=>{throw Error('engine lost')};
   const result=await run(f.root,f.manifest,{authorized:true,driver:f.driver});
   assert.equal(result.status,'blocked');
   assert.equal(f.git('rev-parse','main'),f.git('rev-parse','HEAD'));
   assert.equal(f.git('show',result.integrationBranch+':src/a.txt'),'base');
   const n=f.calls.length;
   assert.equal((await run(f.root,f.manifest,{authorized:true,driver:f.driver,resume:true})).status,'blocked');
   assert.equal(f.calls.length,n);
  }finally{f.clean();}
 }
});

test('clean checkpoint resumes only remaining tasks; changed authorization and manual mutations cannot supersede managed state',async()=>{
 const f=fixture();try{
  const first=await run(f.root,f.manifest,{authorized:true,driver:f.driver,maxBatches:1});
  assert.equal(first.status,'paused');assert.equal(f.calls.length,6);
  assert.equal(first.tasks.A.stage,'done');assert.equal(first.tasks.B.stage,'done');assert.equal(first.tasks.C.stage,'pending');
  const before=fs.readFileSync(path.join(f.root,'.forge-runtime','runner.json'),'utf8');
  await assert.rejects(run(f.root,{...f.manifest,maxTokens:9999},{authorized:true,resume:true,driver:f.driver}),/manifest or plan changed/);
  assert.equal(fs.readFileSync(path.join(f.root,'.forge-runtime','runner.json'),'utf8'),before);
  assert.throws(()=>execFileSync(process.execPath,[path.join(f.root,'.forge','forge.mjs'),'retry','missing.json'],{cwd:f.root,stdio:'pipe'}),/managed run/);
  const final=await run(f.root,f.manifest,{authorized:true,resume:true,driver:f.driver});
  assert.equal(final.status,'complete');assert.equal(f.calls.length,9);
  const beforeContext=f.calls.find(c=>c.task.id==='A'&&c.role==='DEV');
  assert.deepEqual(beforeContext.task.dependencies,[]);
  assert.ok(!beforeContext.prompt.includes('api works')&&!beforeContext.prompt.includes('both work'));
 }finally{f.clean();}
});

test('unknown usage or duplicate session IDs stop further dispatch; a changed candidate cannot finish',async()=>{
 for(const kind of ['usage','duplicate','drift']){
  const f=fixture();try{
   f.manifest.taskIds=['A'];delete f.manifest.checks.B;delete f.manifest.checks.C;
   const raw=f.driver.execute.bind(f.driver);let count=0;
   f.driver.execute=async r=>{
    count++;const result=await raw(r);
    if(kind==='usage')return {...result,inputTokens:null};
    if(kind==='duplicate')return {...result,sessionId:'same'};
    if(kind==='drift'&&r.role==='REVIEW')fs.appendFileSync(path.join(r.cwd,'src','a.txt'),'tamper');
    return result;
   };
   const result=await run(f.root,f.manifest,{authorized:true,driver:f.driver});
   assert.equal(result.status,'blocked');
   assert.equal(count,kind==='usage'?1:kind==='duplicate'?2:3);
   assert.equal(f.git('show',result.integrationBranch+':src/a.txt'),'base');
  }finally{f.clean();}
 }
});

test('operator-authorized setup runs in each fresh worktree and evidence-only task is explicit',async()=>{
 const f=fixture();try{
  f.manifest.taskIds=['A'];delete f.manifest.checks.B;delete f.manifest.checks.C;
  f.manifest.allowNoChange=['A'];
  f.manifest.prepare=[[process.execPath,'-e',"require('node:fs').mkdirSync('node_modules',{recursive:true});require('node:fs').writeFileSync('node_modules/prepared','ok')"]];
  // The fixture's setup creates only ignored dependencies. No hidden changes.
  fs.appendFileSync(path.join(f.root,'.gitignore'),'node_modules/\n');
  f.git('add','.gitignore');f.git('commit','-m','ignore deps');f.manifest.baseSha=f.git('rev-parse','HEAD');
  f.manifest.checks.A[0].argv=[process.execPath,'-e',"if(require('node:fs').readFileSync('node_modules/prepared','utf8')!=='ok')process.exit(1)"];
  f.driver.execute=async r=>{if(r.role!=='REVIEW')assert.equal(fs.readFileSync(path.join(r.cwd,'node_modules','prepared'),'utf8'),'ok');return {sessionId:r.dispatchId,verdict:'PASS',inputTokens:1,outputTokens:1}};
  const result=await run(f.root,f.manifest,{authorized:true,driver:f.driver});
  assert.equal(result.status,'complete');
  assert.equal(result.tasks.A.sha,f.manifest.baseSha);
 }finally{f.clean();}
});
test('setup modifying the candidate or failing blocks before provider dispatch',async()=>{
 const f=fixture();try{
  f.manifest.taskIds=['A'];delete f.manifest.checks.B;delete f.manifest.checks.C;
  f.manifest.prepare=[[process.execPath,'-e',"require('node:fs').writeFileSync('src/a.txt','tampered')"]];
  const r=await run(f.root,f.manifest,{authorized:true,driver:f.driver});
  assert.equal(r.status,'blocked');assert.equal(f.calls.length,0);assert.equal(f.git('show',r.integrationBranch+':src/a.txt'),'base');
 }finally{f.clean();}
});
