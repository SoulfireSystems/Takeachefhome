import {env} from 'cloudflare:workers';
import {PassportBridgeError,passportBody,verifyPassportRequest} from '../../../../lib/passport-bridge';
import {runPassportBridge} from '../../../../lib/passport-link';
export const dynamic='force-dynamic';
const out=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
export async function POST(req:Request){
 try{const raw=await passportBody(req);await verifyPassportRequest(req,raw,(env as any).TACH_PASSPORT_BRIDGE_SECRET);if(!env.DB)throw new PassportBridgeError('Connection unavailable.',503);return out(await runPassportBridge(env.DB,JSON.parse(raw)));}
 catch(e){return out({error:e instanceof PassportBridgeError?e.message:'We could not complete the connection.'},e instanceof PassportBridgeError?e.status:400);}
}
