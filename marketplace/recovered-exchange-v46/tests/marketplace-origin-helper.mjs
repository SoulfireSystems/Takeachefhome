import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
export function marketplaceOriginModule(){
 const context={exports:{},URL};
 vm.runInNewContext(ts.transpileModule(readFileSync('lib/marketplace-origin.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,context);
 return context.exports;
}
