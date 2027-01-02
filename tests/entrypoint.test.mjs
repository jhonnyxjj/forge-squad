import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

test('direct installer, CLI and launcher work through a directory alias without bypassing authorization',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'forge-entry-'));
 const source=fileURLToPath(new URL('../',import.meta.url));
 const sourceAlias=path.join(temp,'source alias');
 const root=path.join(temp,'project');
 const rootAlias=path.join(temp,'project alias');
 const aliasType=process.platform==='win32'?'junction':'dir';
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 const run=(script,...args)=>spawnSync(process.execPath,[script,...args],{cwd:root,encoding:'utf8'});
 const ok=r=>assert.equal(r.status,0,r.stdout+r.stderr);
 try{
  fs.mkdirSync(root);git('init','-b','main');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid');git('commit','--allow-empty','-m','base');
  fs.symlinkSync(source,sourceAlias,aliasType);
  fs.symlinkSync(root,rootAlias,aliasType);
  const install=run(path.join(sourceAlias,'scripts','install.mjs'),rootAlias);
  ok(install);assert.match(install.stdout,/Installed;/);
  const kit=path.join(rootAlias,'.forge'),entry=path.join(kit,'forge.mjs');
  const help=run(entry,'help');ok(help);assert.match(help.stdout,/doctor \| validate/);
  const denied=run(entry,'init');assert.equal(denied.status,1,denied.stdout+denied.stderr);assert.match(denied.stderr,/explicit operator authorization/);
  assert.equal(fs.existsSync(path.join(root,'.forge-runtime','state.json')),false);
  const launch=run(path.join(kit,'launch.mjs'),'generic');ok(launch);assert.match(launch.stdout,/supervisor ForgeSquad/);
  const launchDenied=run(path.join(kit,'launch.mjs'),'unknown');assert.equal(launchDenied.status,1,launchDenied.stdout+launchDenied.stderr);
  const authorized=run(entry,'init','--authorized');ok(authorized);assert.equal(JSON.parse(authorized.stdout).status,'PASS');
  const status=run(entry,'status');ok(status);assert.equal(typeof JSON.parse(status.stdout).tasks,'object');
 }finally{
  for(const alias of [sourceAlias,rootAlias])try{fs.unlinkSync(alias);}catch(e){if(e.code!=='ENOENT')throw e;}
  fs.rmSync(temp,{recursive:true,force:true});
 }
});
