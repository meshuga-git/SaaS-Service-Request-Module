// Run from the host project with TypeScript installed, or set NODE_PATH to its module directory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { defaults } from '../generate.mjs';
const require = createRequire(path.join(process.cwd(),'package.json'));
const ts = require('typescript');
const source = name => fs.readFileSync(new URL('../templates/'+name,import.meta.url),'utf8');
const compile = (code,filename) => {
 const result = ts.transpileModule(code,{fileName:filename,compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,strict:true},reportDiagnostics:true});
 assert.deepEqual(result.diagnostics?.filter(d=>d.category===ts.DiagnosticCategory.Error),[]);
 return result.outputText;
};
const module={exports:{}};
const compiled=compile(source('model.ts'),'model.ts');
new Function('require','module','exports',compiled)(name=>{assert.equal(name,'./config');return {config:defaults};},module,module.exports);
const {validate,normalize}=module.exports;
const good={subject:'Hello',description:'Description',category:defaults.categories[0]};
test('valid fields pass',()=>assert.deepEqual(validate(good),{}));
test('trim subject and description',()=>assert.deepEqual(normalize({...good,subject:'  Hello ',description:'\nDescription\t'}),good));
test('required subject, description and category',()=>assert.deepEqual(Object.keys(validate({subject:' \t',description:'\n',category:''})),['subject','description','category']));
test('subject and description boundaries',()=>{assert.deepEqual(validate({...good,subject:'x'.repeat(defaults.subjectMax),description:'x'.repeat(defaults.descriptionMax)}),{});assert.deepEqual(Object.keys(validate({...good,subject:'x'.repeat(defaults.subjectMax+1),description:'x'.repeat(defaults.descriptionMax+1)})),['subject','description']);});
test('Unicode code point limits',()=>{assert.deepEqual(validate({...good,subject:'😀'.repeat(defaults.subjectMax)}),{});assert.ok(validate({...good,subject:'😀'.repeat(defaults.subjectMax+1)}).subject);});
test('category whitelist is exact',()=>{assert.ok(validate({...good,category:'Not permitted'}).category);assert.ok(validate({...good,category:good.category+' '}).category);});
test('React TSX transpiles (syntax only, not typecheck or render)',()=>assert.ok(compile(source('ServiceRequests.tsx'),'ServiceRequests.tsx').length>100));
