import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
const exports={};
vm.runInNewContext(ts.transpileModule(readFileSync('app/api/quick-inquiry/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Response});
for(const method of ['GET','POST','OPTIONS']){
 const result=exports[method]();
 assert.equal(result.status,410);
 assert.equal(result.headers.get('Cache-Control'),'no-store');
 assert.match((await result.json()).error,/retired/);
}
console.log('PASS: retired free inquiry rejects GET, POST and OPTIONS.');
