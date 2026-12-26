// Deterministic safeguards. This is not an AI model or an identity-verification service.
export class SubmissionError extends Error {
 constructor(message:string,public status=400,public code='INVALID_SUBMISSION'){super(message);}
}
export async function boundedJSON(req:Request,limit:number){
 const declared=Number(req.headers.get('content-length'));
 if(declared>limit)throw new SubmissionError('Your submission is too large. Shorten the text and try again.',413,'BODY_LIMIT');
 if(!req.body)throw new SubmissionError('Please complete the form and try again.');
 const reader=req.body.getReader(),parts:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw new SubmissionError('Your submission is too large. Shorten the text and try again.',413,'BODY_LIMIT');}parts.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.byteLength;}
 try{const data=JSON.parse(await new Response(bytes).text());if(!data||typeof data!=='object'||Array.isArray(data))throw Error();return data;}catch{throw new SubmissionError('Please reload the form and try again.');}
}
export function safetyCodes(data:unknown):string[]{
 const strings:string[]=[];
 function collect(v:unknown,depth=0){if(depth>12)return;if(typeof v==='string')strings.push(v);else if(Array.isArray(v))v.forEach(x=>collect(x,depth+1));else if(v&&typeof v==='object')Object.values(v).forEach(x=>collect(x,depth+1));}
 collect(data);const raw=strings.join('\n'),text=raw.normalize('NFKC').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g,'').toLowerCase();const codes=new Set<string>();
 if(/(?:javascript|data|vbscript)\s*:|<\s*(?:script|iframe|object|embed)\b/.test(text))codes.add('UNSAFE_CONTENT');
 if(/\b(?:send|share|provide|enter|confirm|verify)\b[^.!?\n]{0,65}\b(?:your )?(?:password|one[ -]?time (?:code|password)|otp|recovery (?:code|phrase)|seed phrase)\b/.test(text))codes.add('CREDENTIAL_REQUEST');
 if(/\b(?:pay|buy|purchase|send|payment (?:by|via|with))\b[^.!?\n]{0,45}\b(?:gift cards?|crypto(?:currency)?|bitcoin)\b/.test(text))codes.add('UNUSUAL_PAYMENT');
 if(/\b(?:overpay|overpayment|extra (?:check|cheque|money))\b[^.!?\n]{0,100}\b(?:refund|send|wire|return)\b/.test(text))codes.add('OVERPAYMENT');
 const links=text.match(/(?:https?:\/\/|www\.)[^\s<>"']+/g)||[];
 if(links.length>8)codes.add('LINK_FLOOD');
 for(const link of links){try{const u=new URL(link.startsWith('www.')?'https://'+link:link);if(u.username||u.password||u.protocol!=='https:')codes.add('UNSAFE_LINK');if(/^(?:localhost|127\.|0\.|10\.|192\.168\.|169\.254\.|\[|172\.(?:1[6-9]|2\d|3[01])\.)/.test(u.hostname))codes.add('PRIVATE_NETWORK_LINK');}catch{codes.add('UNSAFE_LINK');}}
 return [...codes];
}
const digest=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
export async function protectSubmission(db:D1Database,req:Request,actor:string|null,lane:string,action:string,data:unknown,limit=40){
 const time=new Date(),stamp=time.toISOString();
 // Platform identity / trusted edge IP only. Never trust visitor-supplied identity fields.
 const identity=actor?'account:'+actor:'edge:'+(req.headers.get('cf-connecting-ip')||'unknown');
 const actorDigest=await digest(identity+'|'+stamp.slice(0,10));
 const key=await digest(identity+'|'+lane+'|'+stamp.slice(0,13));
 const rate=await db.prepare('INSERT INTO submission_limits (key,hits,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits').bind(key,new Date(time.getTime()+7200000).toISOString(),limit).first<{hits:number}>();
 const codes=rate?safetyCodes(data):['RATE_LIMIT'];
 // Bounded opportunistic expiry; no scans of private marketplace data.
 await db.prepare('DELETE FROM submission_limits WHERE key IN (SELECT key FROM submission_limits WHERE expires<? LIMIT 100)').bind(stamp).run();
 if(codes.length){
  const eventId=await digest(actorDigest+'|'+lane+'|'+action+'|'+codes.join(',')+'|'+stamp.slice(0,16));
  await db.prepare('INSERT OR IGNORE INTO submission_safety_events VALUES (?,?,?,?,?,?,?)').bind(eventId,actorDigest,lane,action,'STOPPED',JSON.stringify(codes),stamp).run();
  await db.prepare('DELETE FROM submission_safety_events WHERE id IN (SELECT id FROM submission_safety_events WHERE created<? LIMIT 100)').bind(new Date(time.getTime()-30*86400000).toISOString()).run();
  throw new SubmissionError(rate?'We could not send this content. Remove requests for passwords, security codes or unusual payments, and use secure business links. You can edit this content and try again.':'You have sent several submissions. Please wait before trying again.',rate?422:429,rate?'SAFETY_CHECK':'RATE_LIMIT');
 }
}
