import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
export function safetyModule(){const out={};vm.runInNewContext(ts.transpileModule(readFileSync('lib/submission-safety.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:out,Response,Request,URL,Date,TextEncoder,Uint8Array,crypto,console});return out;}
