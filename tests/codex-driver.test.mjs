import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codexArgs,codexEvents,createCodexDriver} from '../runner/codex.mjs';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';

test('Codex CLI arguments keep approval deny, sandbox by role, no bypass and no added write roots',()=>{
 for(const role of ['DEV','QA','REVIEW']){
  const args=codexArgs({role},'schema','result');
  assert.equal(args[args.indexOf('--sandbox')+1],role==='DEV'?'workspace-write':'read-only');
  assert.ok(args.includes('approval_policy="never"')&&args.includes('--ignore-user-config')&&args.includes('sandbox_workspace_write.network_access=false'));
  assert.ok(!args.some(x=>x.includes('dangerously')||x==='--add-dir'||x==='--trust'));
  assert.equal(args.at(-1),'-');
 }
});
test('JSONL session and usage counters are provider-observed; unknown usage or failed turn cannot be fabricated',()=>{
 const feed=(events,...items)=>items.forEach(e=>events.feed(JSON.stringify(e)));
 const events=codexEvents();feed(events,{type:'thread.started',thread_id:'s1'},{type:'turn.completed',usage:{input_tokens:30,cached_input_tokens:20,output_tokens:5}},{type:'turn.completed',usage:{input_tokens:8,output_tokens:2}});
 assert.deepEqual(events.finish({verdict:'PASS'}),{sessionId:'s1',verdict:'PASS',inputTokens:38,outputTokens:7});
 const missing=codexEvents();feed(missing,{type:'thread.started',thread_id:'s1'},{type:'turn.completed'});
 assert.equal(missing.finish({verdict:'PASS'}).inputTokens,null);
 const failed=codexEvents();feed(failed,{type:'thread.started',thread_id:'s1'},{type:'turn.failed'});
 assert.throws(()=>failed.finish({verdict:'PASS'}),/did not complete/);
 assert.throws(()=>events.feed('invalid JSON'),/malformed/);
 assert.throws(()=>events.feed(JSON.stringify({type:'thread.started',thread_id:'other'})),/session change/);
});
test('driver invokes isolated subprocess and parses real pipes (provider simulated; no API)',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'forge-cli-fixture-'));
 try{
  const program=path.join(temp,'fixture.mjs');fs.writeFileSync(program,`
   import fs from 'node:fs';
   const args=process.argv.slice(2);const output=args[args.indexOf('--output-last-message')+1];
   let prompt='';for await(const c of process.stdin)prompt+=c;
   if(prompt!=='bounded prompt')process.exit(9);
   fs.writeFileSync(output,JSON.stringify({verdict:'PASS'}));
   console.log(JSON.stringify({type:'thread.started',thread_id:'fixture-session'}));
   console.log(JSON.stringify({type:'turn.completed',usage:{input_tokens:12,output_tokens:3}}));
  `);
  const driver=createCodexDriver({executable:process.execPath,launch:(exe,args,opts)=>spawn(exe,[program,...args],opts)});
  assert.deepEqual(await driver.execute({role:'QA',cwd:temp,prompt:'bounded prompt',timeoutMs:3000}),{sessionId:'fixture-session',verdict:'PASS',inputTokens:12,outputTokens:3});
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
