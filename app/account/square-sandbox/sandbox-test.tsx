'use client';
import {useEffect,useState} from 'react';
type Result={mode?:string;state?:string;configured?:boolean;error?:string;stage?:string;checks?:string[];hostedURL?:string|null;orderId?:string|null;paymentId?:string|null;refundId?:string|null;id?:string;liveCharges?:number};
const key='tach-square-sandbox-test-id';
export default function SquareSandboxTest(){
 const [configured,setConfigured]=useState<boolean|null>(null),[id,setId]=useState(''),[busy,setBusy]=useState(false),[result,setResult]=useState<Result|null>(null);
 useEffect(()=>{let former=localStorage.getItem(key);if(!former||!/^[a-f0-9-]{36}$/i.test(former)){former=crypto.randomUUID();localStorage.setItem(key,former)}setId(former);fetch('/api/square/sandbox-test',{cache:'no-store'}).then(async r=>{const v=await r.json();setConfigured(r.ok&&v.configured);if(!r.ok)setResult(v)}).catch(()=>{setConfigured(false);setResult({error:'Unable to check sandbox configuration.'})})},[]);
 async function test(action:'run'|'check'){
  if(!configured||busy||!id)return;
  setBusy(true);setResult(null);
  try{const r=await fetch('/api/square/sandbox-test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id})});const v=await r.json();setResult(v);}
  catch{setResult({error:'Test response unavailable. Retry the same test ID; no live charges are possible.'});}
  finally{setBusy(false)}
 }
 function reset(){const next=crypto.randomUUID();localStorage.setItem(key,next);setId(next);setResult(null)}
 return <><div className="mt-6 rounded-xl border border-slate-300 bg-white p-5">
  <p className="font-bold">{configured===null?'Checking configuration…':configured?'Sandbox credentials configured':'Sandbox credentials missing or not deployed'}</p>
  <p className="mt-2 text-sm">Test reference: {id||'Loading…'}</p>
  <div className="mt-4 flex flex-wrap gap-2"><button disabled={!configured||busy||!id} onClick={()=>void test('run')} className="rounded-lg bg-[#135DFF] px-5 py-3 font-bold text-white disabled:opacity-50">{busy?'Testing…':'Run $5 sandbox payment and refund'}</button><button disabled={!configured||busy||!id} onClick={()=>void test('check')} className="rounded-lg border px-4 py-3 font-bold disabled:opacity-50">Check same test</button>{result?.state==='passed'&&<button disabled={busy} onClick={reset} className="rounded-lg border px-4 py-3 font-bold">Start another test</button>}</div>
  {result&&<div role="status" className="mt-5 space-y-3 border-t pt-4"><h2 className="text-xl font-black">{result.state==='passed'?'Sandbox test passed':result.state==='refund_pending'?'Refund verification pending':result.state==='awaiting_payment'?'Awaiting sandbox payment':'Test needs attention'}</h2>{result.stage&&<p>Step: {result.stage}</p>}{result.error&&<p className="text-red-800">{result.error}</p>}{result.checks?.map((v,i)=><p key={i} className="text-green-800">✓ {v}</p>)}{result.hostedURL&&<p><a href={result.hostedURL} target="_blank" rel="noreferrer" className="font-bold text-[#135DFF] underline">Open Square sandbox checkout</a> — use Square test values only, never a real card. After completing the test payment, return here and select Check same test.</p>}{result.orderId&&<p className="break-all text-sm">Sandbox order: {result.orderId}</p>}{result.paymentId&&<p className="break-all text-sm">Sandbox payment: {result.paymentId}</p>}{result.refundId&&<p className="break-all text-sm">Sandbox refund: {result.refundId}</p>}{result.state==='passed'&&<p className="font-bold">Real charges: $0.00. No customer credits were created.</p>}</div>}
 </div><SquareProductionCheck/></>
}

type ProductionResult={state?:string;stage?:string;checks?:string[];error?:string;notice?:string;squareStatus?:number|null;deliveryStatus?:number|null;checkoutEnabled?:boolean;liveCharges?:number;signatureKeyCompared?:boolean;evidence?:{paid:number|null;refunded:number|null;emailAccepted:number|null;emailQueued:number|null}};
function SquareProductionCheck(){
 const [busy,setBusy]=useState(false),[result,setResult]=useState<ProductionResult|null>(null);
 async function check(mode:'read_only'|'synthetic'='read_only'){
  if(busy)return;setBusy(true);setResult(null);
  try{const r=await fetch('/api/square/production-check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode})});setResult(await r.json())}
  catch{setResult({error:'Production check unavailable. No checkout was initiated.'})}
  finally{setBusy(false)}
 }
 return <div className="mt-6 rounded-xl border border-slate-300 bg-white p-5">
  <h2 className="text-xl font-black">Production connection check</h2>
  <p className="mt-2 leading-6">Verify your live Square location and webhook configuration without turning checkout off or spending money. This read-only check also shows existing payment and email evidence.</p>
  <button disabled={busy} onClick={()=>void check('read_only')} className="mt-4 rounded-lg bg-[#135DFF] px-5 py-3 font-bold text-white disabled:opacity-50">{busy?'Checking Square…':'Check live connection — free'}</button>
  {result&&<div role="status" className="mt-5 space-y-3 border-t pt-4">
   <h3 className="text-lg font-black">{result.state==='configuration_verified'?'Production configuration verified':result.state==='passed'?'Production webhook check passed':result.state==='awaiting_delivery_evidence'?'Delivery confirmation requires log check':'Production check needs attention'}</h3>
   {result.stage&&<p>Step: {result.stage}</p>}
   {result.checks?.map((v,i)=><p key={i} className="text-green-800">✓ {v}</p>)}
   {result.error&&<p className="text-red-800">{result.error}</p>}
   {result.signatureKeyCompared===false&&<p>Square did not expose its signature key for comparison. Signed webhook delivery remains unverified.</p>}
   {result.notice&&<p>{result.notice}</p>}
   {typeof result.squareStatus==='number'&&<p>Square API status: {result.squareStatus}</p>}
   {typeof result.deliveryStatus==='number'&&<p>Website webhook response: HTTP {result.deliveryStatus}</p>}
   {typeof result.checkoutEnabled==='boolean'&&<p>Live checkout: {result.checkoutEnabled?'enabled':'disabled'}</p>}
   {result.evidence&&<div className="grid grid-cols-2 gap-3 rounded-lg border p-3 text-sm"><div><b>{result.evidence.paid??'Unavailable'}</b><p>Verified paid receipts</p></div><div><b>{result.evidence.refunded??'Unavailable'}</b><p>Verified refunded receipts</p></div><div><b>{result.evidence.emailAccepted??'Unavailable'}</b><p>Emails accepted by sender</p></div><div><b>{result.evidence.emailQueued??'Unavailable'}</b><p>Emails queued</p></div></div>}
   {result.checkoutEnabled===false&&result.state==='configuration_verified'&&<button disabled={busy} onClick={()=>void check('synthetic')} className="rounded-lg border px-4 py-3 font-bold">Optional: test signed webhook while checkout is paused</button>}
   <p className="font-bold">This check does not initiate a payment or refund.</p>
  </div>}
 </div>
}
