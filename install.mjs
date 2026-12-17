import fs from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { defaults, plan, install } from './generate.mjs';
if (Number(process.versions.node.split('.')[0]) < 20) { console.error('Node.js 20 or later is required.'); process.exit(1); }
const args=process.argv.slice(2);
if(args.includes('--help')) { console.log('node install.mjs [--config FILE] [--dry-run] [--yes]\nInteractive by default. --yes requires --config. No database access.'); process.exit(0); }
let rl, globalPrompt;
// Async iterator retains piped answers; question() can discard buffered input.
function promptSetup(){rl=createInterface({input:process.stdin,output:process.stdout,terminal:!!process.stdin.isTTY});const lines=rl[Symbol.asyncIterator]();return globalPrompt = async(label,def='')=>{process.stdout.write(`${label}${def!==''?` [${def}]`:''}: `);const next=await lines.next();if(next.done)throw new Error('Input ended before confirmation. Nothing installed.');return next.value.trim()||def;};}
try {
 const known=new Set(['--config','--dry-run','--yes']); let configPath;
 for(let i=0;i<args.length;i++){if(!known.has(args[i]))throw new Error('Unknown argument: '+args[i]);if(args[i]==='--config'){if(!args[i+1]||args[i+1].startsWith('--'))throw new Error('--config requires a file');configPath=args[++i];}}
 if(args.includes('--yes')&&!configPath)throw new Error('--yes requires --config.');
 let c;
 if(configPath){c=JSON.parse(fs.readFileSync(configPath,'utf8'));if(c.project&&!path.isAbsolute(c.project))c.project=path.resolve(path.dirname(path.resolve(configPath)),c.project);}
 else {
  const ask=promptSetup();
  console.log('\nSERVICE REQUEST MODULE — installer\nOnly new source and migration files are generated. No package installs, credentials, or remote database changes.\nUse a clean development branch. Select the existing CUSTOMER browser Supabase client, never a server/admin client.\n');
  const project=(await ask('Existing Next.js project folder',process.cwd())).replace(/^"|"$/g,'');
  const browserDefault=['src/lib/supabase/client.ts','lib/supabase/client.ts','src/utils/supabase/client.ts','utils/supabase/client.ts','src/lib/supabase.ts','lib/supabase.ts'].find(x=>fs.existsSync(path.join(project,x)))||'';
  const clientFile=await ask('Browser Supabase client file (relative to project, use /)',browserDefault);
  const clientKind=await ask('Browser client export kind (factory/instance)',defaults.clientKind);
  const clientExport=await ask('Export name (or default)',clientKind==='instance'?'supabase':defaults.clientExport);
  const routeMode=await ask('Install a new page or reusable component only (page/component)',defaults.routeMode);
  const router=routeMode==='page'?await ask('Next.js router (auto/app/pages)',defaults.router):'auto';
  const routeParent=routeMode==='page'?await ask('Existing route parent, e.g. (dashboard) or dashboard; blank for root'):'';
  const route=routeMode==='page'?await ask('New route path below parent',defaults.route):defaults.route;
  const table=await ask('New public database table name',defaults.table);
  const title=await ask('Page title',defaults.title);
  const split=x=>x.split(',').map(v=>v.trim());
  const categories=split(await ask('Categories (comma-separated)',defaults.categories.join(', ')));
  const statuses=split(await ask('Statuses (comma-separated)',defaults.statuses.join(', ')));
  const defaultStatus=await ask('Initial status',statuses[0]);
  const subjectMax=Number(await ask('Maximum subject characters',String(defaults.subjectMax)));
  const descriptionMax=Number(await ask('Maximum description characters',String(defaults.descriptionMax)));
  const pageSize=Number(await ask('History items per page',String(defaults.pageSize)));
  const onUserDelete=await ask('When an auth account is deleted: block deletion while requests exist (restrict) or delete its requests (cascade)',defaults.onUserDelete);
  const statusWriter=await ask('Who may write status (service_role/database-admin)',defaults.statusWriter);
  const migrationDir=await ask('Migration folder relative to project',defaults.migrationDir);
  c={project,clientFile,clientKind,clientExport,routeMode,router,routeParent,route,table,title,categories,statuses,defaultStatus,subjectMax,descriptionMax,pageSize,migrationDir,onUserDelete,statusWriter};
 }
 const p=plan(c);
 console.log('\nTarget:',p.root,'\nRoute:',p.report.url??'(component only)','\nTable: public.'+p.c.table,'\nNew files:\n - '+p.report.files.join('\n - '));
 console.log('\nBusiness rules:',JSON.stringify({categories:p.c.categories,statuses:p.c.statuses,defaultStatus:p.c.defaultStatus,subjectMax:p.c.subjectMax,descriptionMax:p.c.descriptionMax,pageSize:p.c.pageSize,onUserDelete:p.c.onUserDelete,statusWriter:p.c.statusWriter},null,2));
 if(args.includes('--dry-run'))console.log('\nDRY RUN: no files written.');
 else {
  const ask=rl?null:(!args.includes('--yes')?promptSetup():null);
  // Interactive prompt created above; use the same iterator for the final question.
  if(!args.includes('--yes')) {
   const confirm=await (ask||globalPrompt)('Type INSTALL to create only the listed new files');
   if(confirm!=='INSTALL'){console.log('Cancelled; no files written.');process.exitCode=0;}else finish(p);
  }else finish(p);
 }
} catch(e){console.error('\nInstallation stopped:',e.message);process.exitCode=1;}
finally{rl?.close();}
function finish(p){install(p);console.log('\nFiles generated. DATABASE NOT CHANGED.\nNext: review generated files, apply migration in development, run build and acceptance tests.\nSee '+path.join(p.root,path.dirname(p.report.databaseTest),'INSTALLATION.md'));}
