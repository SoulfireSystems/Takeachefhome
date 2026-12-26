import {z} from 'zod';

// Stable encryption context: do not change it when public routing changes.
export const connectionOrigin='https://prep-your-shift.ggg398.chatgpt.site';
// Square signs the exact public subscription URL, not the internal upstream host.
export const squareWebhookURL='https://www.takeachefhome.com/api/square/webhook';
export const providerName=z.enum(['square','zoho']);
export type Provider=z.infer<typeof providerName>;
const token=z.string().trim().min(8).max(2048).regex(/^[^\s\r\n]+$/);
const identifier=z.string().trim().min(2).max(100).regex(/^[a-zA-Z0-9_-]+$/);
export const squareConfig=z.object({accessToken:token,locationId:identifier,merchantId:identifier,signatureKey:token,mode:z.enum(['sandbox','production'])}).strict();
export const zohoConfig=z.object({clientId:token,clientSecret:token,refreshToken:token,accountId:z.string().trim().regex(/^\d{3,30}$/),fromEmail:z.string().trim().email().max(254),region:z.enum(['us','eu'])}).strict();
export class ConnectionError extends Error{constructor(message:string,public status=400){super(message);}}
const bytes=(s:string)=>new TextEncoder().encode(s);
const hex=(b:Uint8Array)=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
function unhex(s:string){if(!/^(?:[a-f0-9]{2})+$/i.test(s))throw new ConnectionError('The saved connection could not be opened.',503);return Uint8Array.from(s.match(/../g)!,x=>parseInt(x,16));}
async function encryptionKey(secret:unknown){if(typeof secret!=='string'||!/^[a-f0-9]{64}$/i.test(secret))throw new ConnectionError('Private connection storage is not configured.',503);return crypto.subtle.importKey('raw',unhex(secret),{name:'AES-GCM'},false,['encrypt','decrypt']);}
export async function sealConfig(provider:Provider,data:unknown,secret:unknown){
 const iv=crypto.getRandomValues(new Uint8Array(12)),key=await encryptionKey(secret);
 const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(connectionOrigin+'|'+provider)},key,bytes(JSON.stringify(data)));
 return hex(iv)+'.'+hex(new Uint8Array(sealed));
}
export async function openConfig(provider:Provider,sealed:string,secret:unknown){
 try{const parts=sealed.split('.');if(parts.length!==2)throw Error();const key=await encryptionKey(secret);const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:unhex(parts[0]),additionalData:bytes(connectionOrigin+'|'+provider)},key,unhex(parts[1]));return JSON.parse(new TextDecoder().decode(raw));}
 catch{throw new ConnectionError('The saved connection could not be opened. Contact the site owner.',503);}
}
async function jsonRequest(url:string,options:RequestInit,request:typeof fetch){
 try{const res=await request(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)});if(!res.ok)throw Error();const data:any=await res.json();if(!data||typeof data!=='object')throw Error();return data;}
 catch{throw new ConnectionError('The provider did not verify this connection. Check the account, permissions and credentials, then try again.',502);}
}
export function squareTransportFailure(e:unknown){
 const name=e instanceof Error?e.name:'',message=e instanceof Error?e.message:'';
 if(name==='AbortError'||name==='TimeoutError'||/timed? ?out|timeout|aborted/i.test(message))return 'timeout';
 if(/illegal invocation|incompatible receiver|invalid this/i.test(message))return 'runtime invocation';
 if(/not a function|not implemented|unsupported/i.test(message))return 'runtime feature';
 if(/not allowed|disallowed|blocked|forbidden|denied|egress|policy/i.test(message))return 'network policy';
 if(/dns|enotfound|eai_again|resolve host/i.test(message))return 'DNS';
 if(/tls|ssl|certificate/i.test(message))return 'TLS';
 if(/redirect/i.test(message))return 'redirect';
 return 'network failure';
}
export async function squareTransport(url:string,headers:HeadersInit,request:typeof fetch=(input,init)=>globalThis.fetch(input,init),options:RequestInit={}){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{return await request(url,{...options,headers,redirect:'manual',signal:controller.signal});}
 finally{clearTimeout(timer);}
}
export async function verifyConnection(provider:Provider,raw:unknown,request:typeof fetch=(input,init)=>globalThis.fetch(input,init)){
 if(provider==='square'){
  const c=squareConfig.parse(raw),host=c.mode==='production'?'https://connect.squareup.com':'https://connect.squareupsandbox.com';
  // Show bounded, actionable diagnostics only to the owner. Never expose raw provider
  // responses, access tokens, webhook keys, response headers, or exception text.
  const mode=c.mode==='sandbox'?'Sandbox':'Production';
  let res:Response;
  try{res=await squareTransport(host+'/v2/locations/'+encodeURIComponent(c.locationId),{Authorization:'Bearer '+c.accessToken,'Square-Version':'2026-09-16','Accept':'application/json'},request);}
  catch(e){throw new ConnectionError('Could not reach Square '+mode+' ('+squareTransportFailure(e)+'). Retry before replacing credentials.',502);}
  if(res.status>=300&&res.status<400)throw new ConnectionError('Square returned a redirect. Verification stopped to protect your access token.',502);
  let data:any=null;
  try{data=await res.json();}catch{/* An upstream error may not contain Square JSON. */}
  if(!res.ok){
   const codes=Array.isArray(data?.errors)?data.errors.map((e:any)=>e?.code):[];
   if(codes.includes('ACCESS_TOKEN_EXPIRED')||codes.includes('ACCESS_TOKEN_REVOKED'))throw new ConnectionError('Square says the '+mode+' access token has expired or been revoked. Replace it with the current access token.',400);
   if(codes.includes('UNAUTHORIZED')||res.status===401)throw new ConnectionError('Square '+mode+' rejected the access token (401). Copy the Access token, not the Application ID, from the matching environment in Square Developer Console.',400);
   if(codes.includes('INSUFFICIENT_SCOPES'))throw new ConnectionError('Square denied the location permission. Use the matching '+mode+' access token with MERCHANT_PROFILE_READ.',400);
   if(codes.includes('NOT_FOUND')||res.status===404)throw new ConnectionError('Square could not find the location (404) for this '+mode+' token. Confirm the full Location ID in the same test or production account.',400);
   if(res.status===403)throw new ConnectionError('The '+mode+' location request was forbidden (403). Check token permissions and account access. If these are correct, contact the site owner to investigate connectivity.',403);
   if(res.status===429)throw new ConnectionError('Square is limiting verification requests (429). Wait briefly and retry without replacing credentials.',429);
   if(res.status>=500)throw new ConnectionError('Square or an upstream service returned '+res.status+'. Retry later; do not replace credentials yet.',502);
   throw new ConnectionError('Square '+mode+' returned HTTP '+res.status+' while checking the location. Confirm the environment and location in Square API Explorer.',502);
  }
  if(!data?.location)throw new ConnectionError('Square returned an unexpected location response. Retry or contact the site owner; credentials were not confirmed.',502);
  if(data.location.id!==c.locationId)throw new ConnectionError('Square returned a different Location ID. Choose the matching '+mode+' location in the Developer Console.',400);
  if(data.location.merchant_id!==c.merchantId)throw new ConnectionError('The Merchant ID does not match the Square location. Use the merchant_id returned for that location in API Explorer.',400);
  if(data.location.status!=='ACTIVE')throw new ConnectionError('Square confirmed the account but its selected location is not active.',400);
  return c.mode==='production'?'Production merchant and location verified. Waiting for a signed payment event; paid access is not enabled.':'Sandbox merchant and location verified. Test mode only; paid access is not enabled.';
 }
 const c=zohoConfig.parse(raw),suffix=c.region==='eu'?'eu':'com';
 const auth=await jsonRequest('https://accounts.zoho.'+suffix+'/oauth/v2/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'refresh_token',client_id:c.clientId,client_secret:c.clientSecret,refresh_token:c.refreshToken})},request);
 if(typeof auth.access_token!=='string'||!auth.access_token)throw new ConnectionError('Zoho did not authorize this account. Check the refresh token and permissions.',400);
 const result=await jsonRequest('https://mail.zoho.'+suffix+'/api/accounts',{headers:{Authorization:'Zoho-oauthtoken '+auth.access_token}},request);
 const accounts=Array.isArray(result.data)?result.data:[],account=accounts.find((a:any)=>String(a.accountId)===c.accountId);
 const addresses=account?[account.primaryEmailAddress,account.mailboxAddress,...(Array.isArray(account.emailAddress)?account.emailAddress.map((e:any)=>typeof e==='string'?e:e.mailId):[])]:[];
 if(!addresses.some(x=>typeof x==='string'&&x.toLowerCase()===c.fromEmail.toLowerCase()))throw new ConnectionError('Zoho did not confirm this mailbox and sender address.',400);
 return 'Mailbox and sender verified. Automatic email delivery is not enabled; delivery still needs a sending test.';
}
export async function verifySquareSignature(raw:string,signature:string,key:string){
 if(!/^[a-zA-Z0-9+/]{43}=$/.test(signature))return false;
 const signingKey=await crypto.subtle.importKey('raw',bytes(key),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 return crypto.subtle.verify('HMAC',signingKey,Uint8Array.from(atob(signature),x=>x.charCodeAt(0)),bytes(squareWebhookURL+raw));
}
export async function rawWebhook(req:Request){
 if(Number(req.headers.get('content-length'))>65536)throw new ConnectionError('Event too large.',413);
 if(!req.body)throw new ConnectionError('Event required.');const reader=req.body.getReader(),parts:Uint8Array[]=[];let count=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>65536){await reader.cancel();throw new ConnectionError('Event too large.',413);}parts.push(value);}}finally{reader.releaseLock();}
 const all=new Uint8Array(count);let offset=0;for(const part of parts){all.set(part,offset);offset+=part.length;}return new TextDecoder('utf-8',{fatal:true}).decode(all);
}
export const squareEvent=z.object({event_id:identifier,merchant_id:identifier,type:z.enum(['payment.created','payment.updated']),data:z.object({object:z.object({payment:z.object({id:identifier,location_id:identifier,order_id:identifier.optional(),status:z.enum(['APPROVED','PENDING','COMPLETED','CANCELED','FAILED']),amount_money:z.object({amount:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),currency:z.string().regex(/^[A-Z]{3}$/)})})})})});
