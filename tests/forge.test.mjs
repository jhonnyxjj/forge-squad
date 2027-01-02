import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {validate,validateDiff} from '../kit/forge.mjs';
const policies=JSON.parse(fs.readFileSync(new URL('../kit/core/policies.json',import.meta.url)));
const config={project:'demo',operator:'human',coordinator:'coordinator',profile:'fast',baseSha:'a'.repeat(40),maxAttempts:3,maxElapsedMinutes:480,ownership:{dev:{allow:['src/**'],deny:['src/secret']},other:{allow:['docs/**'],deny:[]}}};
const t=(id,dependsOn=[],owner='dev')=>({id,owner,title:id,dependsOn,minutes:10,acceptance:['works']});
test('DAG valid; missing/duplicate/cycle rejected',()=>{
 assert.equal(validate({version:1,id:'p',tasks:[t('a'),t('b',['a'])]},config,policies).size,2);
 for(const tasks of [[t('a',['x'])],[t('a'),t('a')],[t('a',['b']),t('b',['a'])]])assert.throws(()=>validate({version:1,id:'p',tasks},config,policies));
});
test('ownership rejects outside, denied, traversal and ambiguous paths',()=>{
 validateDiff(config,'dev',['src/a.ts']);
 for(const f of ['docs/a.md','src/secret','src/../docs/a.md'])assert.throws(()=>validateDiff(config,'dev',[f]));
 const overlap=structuredClone(config);overlap.ownership.other.allow.push('src/**');
 assert.throws(()=>validateDiff(overlap,'dev',['src/a.ts']));
});
const kit=path.resolve('kit');
function harness(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'forge-test-'));
 const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();
 git('init','-b','main');git('config','user.email','fixture@example.invalid');git('config','user.name','Fixture');
 fs.mkdirSync(path.join(root,'src'));fs.writeFileSync(path.join(root,'src/a'),'base');
 git('add','.');git('commit','-m','base');const base=git('rev-parse','HEAD');
 fs.cpSync(kit,path.join(root,'.forge'),{recursive:true});
 const cfg={...config,baseSha:base};const plan={version:1,id:'p',tasks:[t('a'),t('b',['a'],'other')]};
 fs.writeFileSync(path.join(root,'.forge/project.json'),JSON.stringify(cfg));
 fs.writeFileSync(path.join(root,'.forge/plan.json'),JSON.stringify(plan));
 function call(cmd,input,ok=true){
  const args=[path.join(root,'.forge/forge.mjs'),cmd];
  if(typeof input==='object'){const p=path.join(root,'input.json');fs.writeFileSync(p,JSON.stringify(input));args.push(p);}else if(input)args.push(input);
  const r=spawnSync(process.execPath,args,{cwd:root,encoding:'utf8'});
  assert.equal(r.status===0,ok,r.stdout+r.stderr);return r;
 }
 const claim=()=>{git('branch','forge/a',base);call('claim',{task:'a',actor:'coordinator',worker:'dev1',branch:'forge/a',baseSha:base});};
 const commit=(file='src/a')=>{git('switch','forge/a');fs.mkdirSync(path.dirname(path.join(root,file)),{recursive:true});fs.writeFileSync(path.join(root,file),Math.random().toString());git('add',file);git('commit','-m','change');return git('rev-parse','HEAD');};
 const evidence=(actor,sha,role,verdict='PASS')=>({task:'a',actor,sha,role,verdict,summary:'fixture',checks:[{criterion:'works',status:verdict,kind:'unit',evidence:'fixture test'}]});
 return {root,git,base,call,claim,commit,evidence,cleanup:()=>fs.rmSync(root,{recursive:true,force:true})};
}
test('full flow, prerequisites, role independence, stale SHA and resume',()=>{
 const h=harness();try{
  h.call('init',undefined,false);h.call('init','--authorized');h.call('init','--authorized',false);
  h.git('branch','forge/b',h.base);
  h.call('claim',{task:'b',actor:'coordinator',worker:'dev2',branch:'forge/b',baseSha:h.base},false);
  h.claim();const sha=h.commit();h.call('handoff',h.evidence('dev1',sha));
  h.call('finish',{task:'a',actor:'coordinator',integrationEvidence:'fixture'},false);
  h.call('gate',h.evidence('dev1',sha,'QA'),false);
  h.call('gate',h.evidence('qa1',sha,'QA'));
  h.call('gate',h.evidence('qa1',sha,'REVIEW'),false);
  h.call('gate',h.evidence('rev1',sha,'REVIEW'));
  h.call('finish',{task:'a',actor:'coordinator',integrationEvidence:'fixture'});
  assert.deepEqual(JSON.parse(h.call('resume').stdout).eligible,['b']);
  h.call('claim',{task:'b',actor:'coordinator',worker:'dev2',branch:'forge/a',baseSha:sha},false);
  h.call('claim',{task:'b',actor:'coordinator',worker:'dev2',branch:'forge/b',baseSha:h.base},false);
  h.git('branch','forge/b2',sha);h.call('claim',{task:'b',actor:'coordinator',worker:'dev2',branch:'forge/b2',baseSha:sha});
 }finally{h.cleanup();}
});
test('wrong diff and stale commit blocked',()=>{
 const h=harness();try{h.call('init','--authorized');h.claim();const sha=h.commit('docs/x');h.call('handoff',h.evidence('dev1',sha),false);}finally{h.cleanup();}
 const k=harness();try{k.call('init','--authorized');k.claim();const sha=k.commit();k.call('handoff',k.evidence('dev1',sha));k.commit();k.call('gate',k.evidence('qa1',sha,'QA'),false);assert.equal(JSON.parse(k.call('resume').stdout).drift.length,1);}finally{k.cleanup();}
});
test('rejection blocks finish and retains history on retry',()=>{
 const h=harness();try{
  h.call('init','--authorized');h.claim();const sha=h.commit();h.call('handoff',h.evidence('dev1',sha));h.call('gate',h.evidence('qa1',sha,'QA','FAIL'));
  h.call('finish',{task:'a',actor:'coordinator',integrationEvidence:'fixture'},false);
  h.call('retry',{task:'a',actor:'coordinator',reason:'fix'});const s=JSON.parse(h.call('status').stdout);assert.equal(s.tasks.a.status,'pending');assert.equal(s.events.find(e=>e.command==='gate').snapshot.gates.QA.verdict,'FAIL');
  h.call('claim',{task:'a',actor:'coordinator',worker:'dev1',branch:'forge/a',baseSha:sha},false);
  h.git('branch','forge/a-a2',h.base);h.call('claim',{task:'a',actor:'coordinator',worker:'dev1',branch:'forge/a-a2',baseSha:h.base});
 }finally{h.cleanup();}
});
test('installation preserves AGENTS and refuses overwrite',()=>{
 const h=harness();try{
  fs.rmSync(path.join(h.root,'.forge'),{recursive:true});fs.writeFileSync(path.join(h.root,'AGENTS.md'),'keep');
  const args=[path.resolve('scripts/install.mjs'),h.root];
  assert.equal(spawnSync(process.execPath,args).status,0);
  assert.equal(fs.readFileSync(path.join(h.root,'AGENTS.md'),'utf8'),'keep');
  assert.equal(spawnSync(process.execPath,args).status,1);
 }finally{h.cleanup();}
});
