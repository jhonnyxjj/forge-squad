import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const source=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const adapters=['codex','octo','orca','generic','claude'];
export const profiles=['fast','feature','sprint'];
const exists=p=>{try{fs.lstatSync(p);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
export function install({directory='.',adapter='generic',profile='fast',dryRun=false}={}){
 if(!adapters.includes(adapter))throw Error('Unknown adapter: '+adapter);
 if(!profiles.includes(profile))throw Error('Unknown profile: '+profile);
 const root=fs.realpathSync(path.resolve(directory)), target=path.join(root,'.forge');
 const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 if(fs.realpathSync(git('rev-parse','--show-toplevel'))!==root)throw Error('target must be repository root');
 const baseSha=git('rev-parse','--verify','HEAD^{commit}');
 if(exists(target))throw Error('.forge already exists; no overwrite');
 if(exists(path.join(root,'.forge-runtime')))throw Error('existing runtime; inspect and preserve before installation');
 const ignore=path.join(root,'.gitignore'), agents=path.join(root,'AGENTS.md');
 for(const f of [ignore,agents])if(exists(f)&&!fs.lstatSync(f).isFile())throw Error('refusing non-regular file: '+f);
 const originalIgnore=exists(ignore)?fs.readFileSync(ignore,'utf8'):null;
 const addIgnore=!(originalIgnore??'').split(/\r?\n/).includes('.forge-runtime/');
 const addAgents=!exists(agents);
 const result={root,adapter,profile,baseSha,create:['.forge/',...(addAgents?['AGENTS.md']:[])],update:addIgnore?['.gitignore']:[],existingAgentsPreserved:!addAgents,executionStarted:false,dryRun};
 if(dryRun)return result;
 const stage=fs.mkdtempSync(path.join(root,'.forge-install-'));
 let installed=false,wroteAgents=false,wroteIgnore=false;
 try{
  const staged=path.join(stage,'kit');
  fs.cpSync(path.join(source,'kit'),staged,{recursive:true,errorOnExist:true,force:false});
  for(const name of ['LICENSE','UPSTREAM.md'])fs.copyFileSync(path.join(source,name),path.join(staged,name));
  const project={project:(path.basename(root).replace(/[^a-zA-Z0-9_.-]/g,'-').replace(/^[^a-zA-Z0-9]+/,'').slice(0,64)||'my-project'),operator:'human',coordinator:'coordinator',profile,baseSha,maxAttempts:3,maxElapsedMinutes:480,ownership:{dev:{allow:['src/**','tests/**'],deny:[]}}};
  fs.writeFileSync(path.join(staged,'project.json'),JSON.stringify(project,null,2)+'\n');
  fs.writeFileSync(path.join(staged,'integration.json'),JSON.stringify({version:1,adapter},null,2)+'\n');
  fs.copyFileSync(path.join(staged,'templates/plan.json'),path.join(staged,'plan.json'));
  // Exclusive destination: never overwrite an existing installation.
  fs.mkdirSync(target);installed=true;
  for(const entry of fs.readdirSync(staged))fs.cpSync(path.join(staged,entry),path.join(target,entry),{recursive:true,force:false,errorOnExist:true});
  if(addAgents){fs.copyFileSync(path.join(target,'templates/AGENTS.md'),agents,fs.constants.COPYFILE_EXCL);wroteAgents=true;}
  if(addIgnore){if(originalIgnore===null){fs.writeFileSync(ignore,'.forge-runtime/\n',{flag:'wx'});}else{
   if(fs.readFileSync(ignore,'utf8')!==originalIgnore)throw Error('.gitignore changed during install; retry after review');
   fs.appendFileSync(ignore,(originalIgnore&&!originalIgnore.endsWith('\n')?'\n':'')+'.forge-runtime/\n');
  }wroteIgnore=true;}
  return result;
 }catch(e){
  if(wroteIgnore){if(originalIgnore===null)fs.rmSync(ignore);else fs.writeFileSync(ignore,originalIgnore);}
  if(wroteAgents)fs.rmSync(agents);
  if(installed)fs.rmSync(target,{recursive:true,force:true});
  throw e;
 }finally{fs.rmSync(stage,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const r=install({directory:process.argv[2]??'.'});console.log(JSON.stringify(r,null,2));console.log('Installed; review AGENTS.md, project.json and plan.json. No execution started.');}
 catch(e){console.error(e.message);process.exitCode=1;}
}
