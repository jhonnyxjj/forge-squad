import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
const bin=path.resolve('bin/forge.mjs');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'forge-cli-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const git=(...a)=>execFileSync('git',['-C',root,...a],{encoding:'utf8'}).trim();
 git('init','-b','main');git('config','user.email','test@example.invalid');git('config','user.name','Test');
 fs.writeFileSync(path.join(root,'README.md'),'app');git('add','.');git('commit','-m','base');
 const run=(...args)=>spawnSync(process.execPath,[bin,...args],{cwd:root,encoding:'utf8'});
 return {root,run,git};
}
test('dry-run is read-only; invalid adapter fails; init preserves project instructions',t=>{
 const {root,run,git}=fixture(t);
 fs.writeFileSync(path.join(root,'AGENTS.md'),'custom\n');
 fs.writeFileSync(path.join(root,'.gitignore'),'private.txt');
 const before=git('status','--porcelain');
 let r=run('init','--dry-run','--adapter','octo','--profile','sprint');assert.equal(r.status,0,r.stderr);
 assert.equal(JSON.parse(r.stdout).dryRun,true);assert.equal(git('status','--porcelain'),before);
 assert.notEqual(run('init','--adapter','bad').status,0);
 r=run('init','--adapter','octo','--profile','sprint');assert.equal(r.status,0,r.stderr);
 assert.equal(fs.readFileSync(path.join(root,'AGENTS.md'),'utf8'),'custom\n');
 assert.equal(fs.readFileSync(path.join(root,'.gitignore'),'utf8'),'private.txt\n.forge-runtime/\n');
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'.forge/project.json'))).profile,'sprint');
 assert.equal(fs.existsSync(path.join(root,'.forge-runtime')),false);
 assert.notEqual(run('init').status,0);
 assert.equal(run('doctor').status,0);
 assert.match(run('prompt').stdout,/adapters\/octo\.md/);
 for(const a of ['codex','octo','orca','generic','claude'])assert.match(run('prompt','--adapter',a).stdout,new RegExp('adapters/'+a+'\\.md'));
 assert.notEqual(run('start','--unauthorized').status,0);
 assert.equal(fs.existsSync(path.join(root,'.forge-runtime','state.json')),false);
 assert.equal(run('start','--authorized').status,0);
 assert.equal(run('resume').status,0);
});
test('init works with all adapters and rejects existing runtime',t=>{
 for(const a of ['codex','octo','orca','generic','claude']){
  const {root,run}=fixture(t);
  const r=run('init','--adapter',a);assert.equal(r.status,0,r.stderr);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,'.forge/integration.json'))).adapter,a);
  assert.equal(run('validate').status,0);
 }
 const {root,run}=fixture(t);fs.mkdirSync(path.join(root,'.forge-runtime'));
 assert.notEqual(run('init').status,0);assert.equal(fs.existsSync(path.join(root,'.forge')),false);
});
test('rejects non-root directories and preserves existing .forge',t=>{
 const {root,run}=fixture(t);fs.mkdirSync(path.join(root,'sub'));
 assert.notEqual(run('init','sub').status,0);
 fs.mkdirSync(path.join(root,'.forge'));fs.writeFileSync(path.join(root,'.forge','custom'),'keep');
 assert.notEqual(run('init').status,0);assert.equal(fs.readFileSync(path.join(root,'.forge','custom'),'utf8'),'keep');
});
