// Optional native Codex CLI driver: isolated provider sessions, explicit sandbox,
// JSONL telemetry, no shell or terminal parsing. No live calls in test suite.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';

const MAX_LINE=1024*1024;
const validUsage=v=>Number.isSafeInteger(v)&&v>=0;
const schema={type:'object',properties:{verdict:{type:'string',enum:['PASS','FAIL','BLOCKED']}},required:['verdict'],additionalProperties:false};
export function codexArgs(request,schemaPath,outputPath){
 return ['exec','--json','--ignore-user-config','--sandbox',request.role==='DEV'?'workspace-write':'read-only','-c','approval_policy="never"','-c','sandbox_workspace_write.network_access=false','--output-schema',schemaPath,'--output-last-message',outputPath,'-'];
}
export function codexEvents(){
 let sessionId=null,inputTokens=0,outputTokens=0,turns=0,unknown=false,failed=false;
 function feed(line){
  if(!line.trim())return;
  let e;try{e=JSON.parse(line);}catch{throw Error('malformed Codex JSONL event');}
  if(e.type==='thread.started'){
   if(sessionId!==null&&sessionId!==e.thread_id)throw Error('unexpected provider session change');
   sessionId=e.thread_id;
  }
  if(e.type==='turn.completed'){
   turns++;
   const u=e.usage;
   if(!validUsage(u?.input_tokens)||!validUsage(u?.output_tokens))unknown=true;
   else{inputTokens+=u.input_tokens;outputTokens+=u.output_tokens;}
  }
  if(e.type==='turn.failed'||e.type==='error')failed=true;
 }
 function finish(final){
  if(failed||!turns||!sessionId)throw Error('Codex session did not complete successfully');
  if(!final||Object.keys(final).length!==1||!['PASS','FAIL','BLOCKED'].includes(final.verdict))throw Error('invalid Codex verdict');
  return {sessionId,verdict:final.verdict,inputTokens:unknown?null:inputTokens,outputTokens:unknown?null:outputTokens};
 }
 return {feed,finish};
}
export function createCodexDriver({executable='codex',launch=spawn}={}){
 return {id:'codex',async execute(request){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'forge-codex-'));
  const schemaPath=path.join(dir,'schema.json'),outputPath=path.join(dir,'result.json');
  fs.writeFileSync(schemaPath,JSON.stringify(schema),{mode:0o600});
  try{
   const result=await new Promise((resolve,reject)=>{
    const events=codexEvents();
    const child=launch(executable,codexArgs(request,schemaPath,outputPath),{cwd:request.cwd,stdio:['pipe','pipe','ignore'],shell:false,windowsHide:true});
    let carry='',failure=null;
    function kill(error){failure??=error;try{child.kill('SIGKILL');}catch{}}
    const timer=setTimeout(()=>kill(Error('Codex session timed out; reconcile before retry')),request.timeoutMs);
    const cancel=()=>kill(Error('Codex session cancelled; reconcile before retry'));
    request.signal?.addEventListener('abort',cancel,{once:true});
    if(request.signal?.aborted)cancel();
    child.stdout.setEncoding('utf8');child.stdout.on('data',chunk=>{
     if(failure)return;
     carry+=chunk;
     try{
      let i;while((i=carry.indexOf('\n'))!==-1){const line=carry.slice(0,i);if(Buffer.byteLength(line)>MAX_LINE)throw Error('Codex event exceeds bound');events.feed(line);carry=carry.slice(i+1);}
      if(Buffer.byteLength(carry)>MAX_LINE)throw Error('Codex event exceeds bound');
     }catch(e){kill(e);}
    });
    child.stdin.on('error',()=>kill(Error('Codex input failed')));
    child.once('error',()=>{clearTimeout(timer);request.signal?.removeEventListener('abort',cancel);reject(Error('Codex executable could not launch'));});
    child.once('close',code=>{
     clearTimeout(timer);request.signal?.removeEventListener('abort',cancel);
     if(failure)return reject(failure);
     if(code!==0)return reject(Error('Codex exited unsuccessfully; reconcile before retry'));
     try{if(carry.trim())events.feed(carry);const st=fs.lstatSync(outputPath);if(!st.isFile()||st.size>4096)throw Error('invalid Codex output');resolve(events.finish(JSON.parse(fs.readFileSync(outputPath,'utf8'))));}catch(e){reject(e);}
    });
    child.stdin.end(request.prompt);
   });
   return result;
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
 }};
}
