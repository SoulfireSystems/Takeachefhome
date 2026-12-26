import {isMarketplaceSubmission} from '../../../lib/marketplace-origin';
import {env} from 'cloudflare:workers';
import {getAccountUser} from '../../account-auth';
import {accountProfile} from '../../../lib/site-account';
import {boundedJSON,protectSubmission,SubmissionError} from '../../../lib/submission-safety';
import {PassportBridgeError,callPassportBridge,passportMainOrigin,passportBridgeVersion} from '../../../lib/passport-bridge';
import {beginPassportLink,confirmPassportLink,issuePassportTicket} from '../../../lib/passport-link';
export const dynamic='force-dynamic';
const out=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}});
async function availability(){try{return (await callPassportBridge('main',{action:'status'},(env as any).TACH_PASSPORT_BRIDGE_SECRET)).version===passportBridgeVersion;}catch{return false;}}
export async function GET(){
 const user=await getAccountUser();if(!user)return out({error:'Sign in to TakeaChefHome to open your profiles.'},401);
 try{if(!env.DB)throw Error();const db=env.DB;
 const [linked,pending,available]=await Promise.all([
  db.prepare('SELECT summary FROM linked_talent_passports WHERE user_id=?').bind(user.userId).first<any>(),
  db.prepare("SELECT id,summary FROM passport_link_attempts WHERE user_id=? AND state='candidate' AND expires>? ORDER BY created DESC LIMIT 1").bind(user.userId,new Date().toISOString()).first<any>(),availability()
 ]);
 return out({available,linked:linked?JSON.parse(linked.summary):null,pending:pending?{challenge:pending.id,summary:JSON.parse(pending.summary)}:null});
 }catch{return out({error:'We could not open your connected Passport.'},503);}
}
export async function POST(req:Request){
 if(!isMarketplaceSubmission(req))return out({error:'Make this change from My Account.'},403);
 const user=await getAccountUser();if(!user)return out({error:'Sign in to TakeaChefHome to continue.'},401);
 try{if(!env.DB)throw new PassportBridgeError('Connection unavailable.',503);const db=env.DB,b=await boundedJSON(req,3000);
 await protectSubmission(db,req,user.userId,'passport-link',String(b.action),{},30);await accountProfile(db,user);
 if(b.action==='confirm'){await confirmPassportLink(db,user.userId,b.challenge);return out({ok:true});}
 if(b.action==='start'){if(!await availability())throw new PassportBridgeError('Passport linking is temporarily unavailable. Your existing profile is unchanged.',503);const challenge=await beginPassportLink(db,user.userId);return out({ok:true,url:passportMainOrigin+'/talent/connect?challenge='+challenge});}
 if(b.action==='open'){const ticket=await issuePassportTicket(db,user.userId);return out({ok:true,ticket,formAction:passportMainOrigin+'/api/talent/marketplace/sign-in'});}
 throw new PassportBridgeError('Choose a profile action.');
 }catch(e){return out({error:e instanceof PassportBridgeError||e instanceof SubmissionError?e.message:'We could not update your Passport connection.'},e instanceof PassportBridgeError||e instanceof SubmissionError?e.status:400);}
}
