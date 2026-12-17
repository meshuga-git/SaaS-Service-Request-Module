import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const template = name => fs.readFileSync(path.join(here,'templates',name),'utf8');
export const defaults = { table:'service_requests', route:'service-requests', title:'Service requests', categories:['General','Technical','Billing'], statuses:['Submitted','In progress','Resolved','Closed'], defaultStatus:'Submitted', subjectMax:150, descriptionMax:5000, pageSize:20, clientKind:'factory', clientExport:'createClient', routeMode:'page', router:'auto', routeParent:'', migrationDir:'supabase/migrations', onUserDelete:'restrict', statusWriter:'service_role' };
const fail = message => { throw new Error(message); };
const rel = s => typeof s === 'string' && s.length > 0 && !s.includes('\\') && !s.includes(':') && !s.startsWith('/') && s.split('/').every(x => x && x !== '.' && x !== '..' && !/[\x00-\x1f<>|?*]/.test(x));
const name = s => typeof s === 'string' && /^[a-z][a-z0-9_]{0,39}$/.test(s);
const segment = s => /^[a-z][a-z0-9-]*$/.test(s);
const text = (s, max) => typeof s === 'string' && s === s.trim() && s.length > 0 && Array.from(s).length <= max && !/[\x00-\x1f\x7f]/.test(s);
const values = (a,label) => { if (!Array.isArray(a) || a.length < 1 || a.length > 50 || !a.every(x=>text(x,80)) || new Set(a).size!==a.length) fail(`${label}: enter 1–50 distinct nonempty values, at most 80 characters each.`); };
const int = (n,min,max,label) => { if (!Number.isInteger(n)||n<min||n>max) fail(`${label}: integer ${min}–${max} required.`); };
export function validateConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('Configuration must be an object.');
  const c={...defaults,...raw};
  if (!name(c.table)) fail('Table must be a lowercase SQL identifier, 1–40 characters.');
  if (typeof c.route!=='string'||!c.route.split('/').every(segment)) fail('Route must use lowercase URL segments, e.g. dashboard/service-requests.');
  if (!text(c.title,100)) fail('Title must be 1–100 printable characters.');
  values(c.categories,'Categories'); values(c.statuses,'Statuses');
  if (!c.statuses.includes(c.defaultStatus)) fail('Default status must exactly match a listed status.');
  int(c.subjectMax,1,500,'Subject maximum'); int(c.descriptionMax,1,20000,'Description maximum'); int(c.pageSize,1,100,'Page size');
  if (!['factory','instance'].includes(c.clientKind)) fail('Client kind must be factory or instance.');
  if (typeof c.clientExport!=='string'|| !/^(default|[A-Za-z_$][\w$]*)$/.test(c.clientExport)) fail('Invalid client export.');
  if (!rel(c.clientFile)||! /\.(tsx?|jsx?|mjs|cjs)$/.test(c.clientFile)) fail('Client file must be a project-relative JS/TS file, e.g. src/lib/supabase/client.ts.');
  if (!['app','pages','auto'].includes(c.router)) fail('Router must be app, pages or auto.');
  if (!['page','component'].includes(c.routeMode)) fail('Route mode must be page or component.');
  if (c.routeParent && (!rel(c.routeParent)||!c.routeParent.split('/').every(x=>segment(x)||/^\([a-zA-Z0-9_-]+\)$/.test(x)))) fail('Route parent must be static folders or App Router groups, e.g. (dashboard).');
  if (!['restrict','cascade'].includes(c.onUserDelete)) fail('Account deletion policy must be restrict or cascade.');
  if (!['service_role','database-admin'].includes(c.statusWriter)) fail('Status writer must be service_role or database-admin.');
  if (!rel(c.migrationDir)) fail('Migration directory must be project-relative.');
  if (typeof c.project!=='string'||!c.project.trim()) fail('Project folder is required.');
  return c;
}
export const literal = s => "'"+s.replaceAll("'","''")+"'";
const list = a => a.map(literal).join(', ');
export function migration(c) {
  const t=`public."${c.table}"`;
  return `-- New feature only. Apply to development first. No existing tables modified.\nBEGIN;\nSET LOCAL standard_conforming_strings = on;\nCREATE TABLE ${t} (\n  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),\n  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE ${c.onUserDelete.toUpperCase()},\n  subject text NOT NULL CHECK (char_length(subject) <= ${c.subjectMax} AND subject ~ '[^[:space:]]'),\n  description text NOT NULL CHECK (char_length(description) <= ${c.descriptionMax} AND description ~ '[^[:space:]]'),\n  category text NOT NULL CHECK (category IN (${list(c.categories)})),\n  status text NOT NULL DEFAULT ${literal(c.defaultStatus)} CHECK (status IN (${list(c.statuses)})),\n  created_at timestamptz NOT NULL DEFAULT now()\n);\nCREATE INDEX ON ${t} (owner_id, created_at DESC, id DESC);\nALTER TABLE ${t} ENABLE ROW LEVEL SECURITY;\nREVOKE ALL ON TABLE ${t} FROM PUBLIC, anon, authenticated, service_role;\nGRANT SELECT ON TABLE ${t} TO authenticated;\nGRANT INSERT (owner_id, subject, description, category) ON TABLE ${t} TO authenticated;\n-- Trusted backend only; never use a service-role key in a browser.\n${c.statusWriter==='service_role'?`GRANT SELECT, UPDATE (status) ON TABLE ${t} TO service_role;`:'-- No service_role grants; database administrator only.'}\nCREATE POLICY request_select_own ON ${t} FOR SELECT TO authenticated USING ((SELECT auth.uid()) = owner_id);\nCREATE POLICY request_insert_own ON ${t} FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = owner_id);\nCOMMIT;\n`;
}
export function databaseTest(c) {
 const t=`public."${c.table}"`, cat=literal(c.categories[0]), status=literal(c.defaultStatus), other=literal(c.statuses.find(x=>x!==c.defaultStatus)??c.defaultStatus);
 const trusted = c.statusWriter==='service_role';
 let tag='$srtest$'; while ([...c.categories,...c.statuses].some(x=>x.includes(tag))) tag=tag.slice(0,-1)+'x$';
 return `-- DEVELOPMENT ONLY. Replace the two UUID placeholders with distinct existing DEV auth.users IDs.\n-- Execute entire script in Supabase SQL Editor as database administrator. All test data rolls back.\nBEGIN;\nSET LOCAL standard_conforming_strings = on;\nSELECT set_config('srtest.a', 'REPLACE_WITH_USER_A_UUID', true);\nSELECT set_config('srtest.b', 'REPLACE_WITH_USER_B_UUID', true);\nDO ${tag} BEGIN\n IF current_setting('srtest.a')::uuid = current_setting('srtest.b')::uuid OR\n (SELECT count(*) FROM auth.users WHERE id IN (current_setting('srtest.a')::uuid,current_setting('srtest.b')::uuid)) <> 2 THEN RAISE EXCEPTION 'Two distinct existing development users required'; END IF;\nEND; ${tag};\n-- Use both legacy sub and JSON claims, for Supabase auth.uid compatibility.\nSELECT set_config('request.jwt.claim.sub',current_setting('srtest.a'),true), set_config('request.jwt.claims',json_build_object('sub',current_setting('srtest.a'),'role','authenticated')::text,true);\nSET LOCAL ROLE authenticated;\nDO ${tag} DECLARE test_id uuid; BEGIN\n INSERT INTO ${t}(owner_id,subject,description,category) VALUES(auth.uid(),'A','D',${cat}) RETURNING id INTO test_id;\n PERFORM set_config('srtest.id',test_id::text,true);\n IF (SELECT count(*) FROM ${t} WHERE id=current_setting('srtest.id')::uuid AND status=${status}) <> 1 THEN RAISE EXCEPTION 'FAIL: create/read/default status'; END IF;\n BEGIN INSERT INTO ${t}(owner_id,subject,description,category) VALUES(current_setting('srtest.b')::uuid,'A','D',${cat}); RAISE EXCEPTION 'FAIL: spoof accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;\n BEGIN INSERT INTO ${t}(subject,description,category,status) VALUES('A','D',${cat},${other}); RAISE EXCEPTION 'FAIL: injected status'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;\n BEGIN INSERT INTO ${t}(subject,description,category) VALUES(' ','D',${cat}); RAISE EXCEPTION 'FAIL: blank subject'; EXCEPTION WHEN check_violation THEN NULL; END;\n BEGIN INSERT INTO ${t}(subject,description,category) VALUES('A',' ',${cat}); RAISE EXCEPTION 'FAIL: blank description'; EXCEPTION WHEN check_violation THEN NULL; END;\n BEGIN INSERT INTO ${t}(subject,description,category) VALUES(repeat('x',${c.subjectMax+1}),'D',${cat}); RAISE EXCEPTION 'FAIL: oversized subject'; EXCEPTION WHEN check_violation THEN NULL; END;\n BEGIN INSERT INTO ${t}(subject,description,category) VALUES('A',repeat('x',${c.descriptionMax+1}),${cat}); RAISE EXCEPTION 'FAIL: oversized description'; EXCEPTION WHEN check_violation THEN NULL; END;\n BEGIN INSERT INTO ${t}(subject,description,category) VALUES('A','D',''); RAISE EXCEPTION 'FAIL: invalid category'; EXCEPTION WHEN check_violation THEN NULL; END;\n BEGIN UPDATE ${t} SET status=${other} WHERE id=current_setting('srtest.id')::uuid; RAISE EXCEPTION 'FAIL: customer update'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;\n BEGIN DELETE FROM ${t} WHERE id=current_setting('srtest.id')::uuid; RAISE EXCEPTION 'FAIL: customer delete'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;\nEND; ${tag};\nRESET ROLE;\nSELECT set_config('request.jwt.claim.sub',current_setting('srtest.b'),true), set_config('request.jwt.claims',json_build_object('sub',current_setting('srtest.b'),'role','authenticated')::text,true);\nSET LOCAL ROLE authenticated;\nDO ${tag} DECLARE test_id uuid; BEGIN\n IF EXISTS(SELECT 1 FROM ${t} WHERE id=current_setting('srtest.id')::uuid) THEN RAISE EXCEPTION 'FAIL: cross-customer read'; END IF;\n IF EXISTS(SELECT 1 FROM ${t} WHERE owner_id<>auth.uid()) THEN RAISE EXCEPTION 'FAIL: foreign ownership visible'; END IF;\n INSERT INTO ${t}(owner_id,subject,description,category) VALUES(auth.uid(),'B','D',${cat}) RETURNING id INTO test_id;\n IF NOT EXISTS(SELECT 1 FROM ${t} WHERE id=test_id) THEN RAISE EXCEPTION 'FAIL: B cannot read own'; END IF;\nEND; ${tag};\nRESET ROLE;\nSELECT set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claims','{}',true);\nSET LOCAL ROLE anon;\nDO ${tag} BEGIN\n BEGIN PERFORM 1 FROM ${t}; RAISE EXCEPTION 'FAIL: anonymous read'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;\n BEGIN INSERT INTO ${t}(subject,description,category) VALUES('A','D',${cat}); RAISE EXCEPTION 'FAIL: anonymous insert'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;\nEND; ${tag};\nRESET ROLE;\nSET LOCAL ROLE service_role;\nDO ${tag} BEGIN\n ${trusted?`UPDATE ${t} SET status=${other} WHERE id=current_setting('srtest.id')::uuid;\n IF NOT EXISTS(SELECT 1 FROM ${t} WHERE id=current_setting('srtest.id')::uuid AND status=${other}) THEN RAISE EXCEPTION 'FAIL: trusted status update'; END IF;`:`BEGIN UPDATE ${t} SET status=${other} WHERE id=current_setting('srtest.id')::uuid; RAISE EXCEPTION 'FAIL: service role update allowed'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;`}\nEND; ${tag};\nRESET ROLE;\nSELECT 'PASS: database assertions completed; test rows rolled back' AS result;\nROLLBACK;\n`;
}
function safe(root, relative) {
 if (!rel(relative)) fail('Unsafe relative path: '+relative);
 const dest=path.resolve(root,relative); if (!dest.startsWith(root+path.sep)) fail('Path escapes project.');
 let cursor=root; for(const part of relative.split('/')) { cursor=path.join(cursor,part); try { if(fs.lstatSync(cursor).isSymbolicLink()) fail('Symlink not allowed: '+cursor); } catch(e){if(e.code!=='ENOENT')throw e;} }
 return dest;
}
const exists = p => fs.existsSync(p);
const isDir=p=>exists(p)&&fs.statSync(p).isDirectory();
const importPath=(from,to)=>{const p=path.relative(path.dirname(from),to).split(path.sep).join('/').replace(/\.(tsx?|jsx?)$/,'');return p.startsWith('.')?p:'./'+p;};
export function plan(raw, stamp=new Date().toISOString().replace(/\D/g,'').slice(0,14)) {
 const c=validateConfig(raw); if(!/^\d{14}$/.test(stamp))fail('Invalid migration timestamp.');
 const root=fs.realpathSync(path.resolve(c.project));
 const pkg=JSON.parse(fs.readFileSync(safe(root,'package.json'),'utf8')); const deps={...pkg.devDependencies,...pkg.dependencies};
 for(const d of ['next','react','typescript','@supabase/supabase-js']) if(!deps[d])fail(`Host package.json must declare ${d}. No dependency installs are performed.`);
 const major=v=>String(v).match(/^(?:[~^>= ]*)(\d+)\./)?.[1];
 if(major(deps['@supabase/supabase-js'])==='1')fail('Supabase JS v2 is required.');
 const client=safe(root,c.clientFile); if(!exists(client)||!fs.statSync(client).isFile())fail('Browser client file not found: '+c.clientFile);
 const clientSource=fs.readFileSync(client,'utf8');
 if(/(?:server-only|next\/headers|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|sb_secret_)/i.test(clientSource))fail('Selected client appears server-only or privileged. Select an existing customer browser client.');
 const routers=['app','pages'].flatMap(r=>{const d=[r,'src/'+r].find(x=>isDir(safe(root,x)));return d?[{r,d}]:[];});
 let chosen=c.router==='auto'?(routers.length===1?routers[0]:null):routers.find(x=>x.r===c.router);
 if(c.routeMode==='page'&&!chosen)fail('Router missing or ambiguous; select app or pages explicitly, or component-only mode.');
 if(c.routeParent&&chosen?.r==='pages'&&c.routeParent.includes('('))fail('Route groups are App Router only.');
 const base=(isDir(safe(root,'src'))?'src/':'')+'features/'+c.table.replaceAll('_','-');
 const feature=safe(root,base); if(exists(feature))fail('Feature directory already exists; no overwrite: '+base);
 const files=new Map(); const add=(p,body)=>{const target=safe(root,p);if(exists(target)||files.has(p))fail('Existing/duplicate file: '+p);files.set(p,body);};
 const publicConfig={table:c.table,title:c.title,categories:c.categories,statuses:c.statuses,defaultStatus:c.defaultStatus,subjectMax:c.subjectMax,descriptionMax:c.descriptionMax,pageSize:c.pageSize};
 add(base+'/config.ts','// Keep business rules synchronized with database migrations.\nexport const config: { table: string; title: string; categories: string[]; statuses: string[]; defaultStatus: string; subjectMax: number; descriptionMax: number; pageSize: number } = '+JSON.stringify(publicConfig,null,2)+';\n');
 const from=importPath(path.join(feature,'adapter.ts'),client);
 const spec=c.clientExport==='default'?'hostClient':`{ ${c.clientExport} as hostClient }`;
 add(base+'/adapter.ts',`'use client';\nimport type { SupabaseClient } from '@supabase/supabase-js';\nimport ${spec} from ${JSON.stringify(from)};\n// Adapt the host's existing customer-scoped browser client. No credentials added.\nexport async function getRequestClient(): Promise<SupabaseClient> {\n  return ${c.clientKind==='factory'?'(await hostClient())':'hostClient'} as unknown as SupabaseClient;\n}\n`);
 for(const f of ['model.ts','ServiceRequests.tsx','requests.module.css'])add(base+'/'+f,template(f));
 let routeFile=null, url=null;
 if(c.routeMode==='page') {
   const logical=[c.routeParent,c.route].filter(Boolean).join('/');
   if(c.routeParent&&!isDir(safe(root,chosen.d+'/'+c.routeParent)))fail('Existing route parent not found.');
   url='/'+logical.split('/').filter(x=>!x.startsWith('(')).join('/');
   // Detect existing static destinations including App Router groups and Pages aliases.
   for(const r of routers) {
     const scan=(dir,parts=[])=>{for(const ent of fs.readdirSync(dir,{withFileTypes:true})){if(ent.isSymbolicLink())continue;const n=ent.name;const p=path.join(dir,n);if(ent.isDirectory()){if(n.startsWith('@')||n.startsWith('_')||n.startsWith('.'))continue;scan(p,n.startsWith('(')&&n.endsWith(')')?parts:[...parts,n]);}else if(/\.(jsx?|tsx?|mdx)$/.test(n)){const stem=n.replace(/\.(jsx?|tsx?|mdx)$/,'');const route=r.r==='app'?(['page','route'].includes(stem)?parts:null):[...parts,...(stem==='index'?[]:[stem])];if(route&&'/'+route.join('/')===url)fail('Existing route conflicts: '+p);}}};
     scan(safe(root,r.d));
   }
   routeFile=chosen.d+'/'+logical+(chosen.r==='app'?'/page.tsx':'.tsx');
   add(routeFile,`import ServiceRequests from ${JSON.stringify(importPath(safe(root,routeFile),path.join(feature,'ServiceRequests.tsx')))};\nexport default function ServiceRequestsPage() { return <ServiceRequests />; }\n`);
 }
 const migrationFile=c.migrationDir+'/'+stamp+'_add_'+c.table+'.sql'; add(migrationFile,migration(c));
 const testDir='service-request-install/'+c.table;
 add(testDir+'/database-acceptance.sql',databaseTest(c));
 add(testDir+'/configuration.json',JSON.stringify({...c,project:'.'},null,2)+'\n');
 const report={feature:base,routeFile,url,migrationFile,databaseTest:testDir+'/database-acceptance.sql',files:[...files.keys(),testDir+'/INSTALLATION.md']};
 add(testDir+'/INSTALLATION.md',`# Installation output\n\nFeature: ${base}\n\nRoute: ${url??'component-only; import ServiceRequests into the existing page'}\n\nMigration: ${migrationFile}\n\nDatabase test: ${report.databaseTest}\n\n1. Review git diff and generated files.\n2. Apply the migration to the DEVELOPMENT database only, using the host's migration procedure.\n3. Run the host's typecheck/build. Regenerate Supabase generated types if required by your project.\n4. Start the host app and sign in with a development account. Visit the route or mount the component in the desired existing page.\n5. Run the database test using two distinct existing development auth users, then complete browser tests from the kit.\n6. Review existing routing, middleware, access grants, auth account switching, and deletion policy before production.\n\nNo files were overwritten, no dependencies installed, and no database/network/deployment operations were performed.\n`);
 return {root,c,files,report};
}
export function install(p) {
 const created=[], dirs=[];
 try {
  for(const [relative,body] of p.files){const dest=safe(p.root,relative);let parent=path.dirname(dest);const missing=[];while(!exists(parent)){missing.push(parent);parent=path.dirname(parent);}for(const d of missing.reverse()){fs.mkdirSync(d);dirs.push(d);}const fd=fs.openSync(dest,'wx');created.push(dest);try{fs.writeFileSync(fd,body,'utf8');}finally{fs.closeSync(fd);}}
 } catch(e){for(const f of created.reverse())try{fs.unlinkSync(f);}catch{}for(const d of dirs.reverse())try{fs.rmdirSync(d);}catch{}throw e;}
 return p.report;
}
