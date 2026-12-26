import {passportDigest,passportNonce,validPassportNonce,passportSummary,PassportBridgeError,passportBridgeVersion} from './passport-bridge';
export async function runPassportBridge(db:D1Database,b:any){
 const now=new Date().toISOString();
 if(b.action==='status')return {ok:true,version:passportBridgeVersion};
 if(b.action==='inspect'){
  if(!validPassportNonce(b.challenge))throw new PassportBridgeError('Start the connection from My Account.');
  const row=await db.prepare("SELECT a.id,s.email,s.name FROM passport_link_attempts a JOIN site_accounts s ON s.id=a.user_id WHERE a.id=? AND a.state='pending' AND a.expires>?").bind(b.challenge,now).first<any>();
  if(!row)throw new PassportBridgeError('This connection has expired. Start again from My Account.',409);
  return {ok:true,account:{name:row.name,email:row.email}};
 }
 if(b.action==='candidate'){
  if(!validPassportNonce(b.challenge))throw new PassportBridgeError('Invalid connection.');
  const summary=passportSummary(b.summary),row=await db.prepare('SELECT * FROM passport_link_attempts WHERE id=? AND expires>?').bind(b.challenge,now).first<any>();
  if(!row||!['pending','candidate'].includes(row.state))throw new PassportBridgeError('This connection has expired. Start again from My Account.',409);
  if(row.state==='candidate'){
   if(JSON.parse(row.summary).profileId!==summary.profileId)throw new PassportBridgeError('A different Passport is awaiting your confirmation.',409);
   return {ok:true};
  }
  const result=await db.prepare("UPDATE passport_link_attempts SET state='candidate',summary=? WHERE id=? AND state='pending' AND expires>?").bind(JSON.stringify(summary),b.challenge,now).run();
  if(!result.meta.changes)throw new PassportBridgeError('This connection changed. Start again.',409);
  return {ok:true};
 }
 if(b.action==='redeem'){
  if(!validPassportNonce(b.ticket))throw new PassportBridgeError('Invalid sign-in ticket.',401);
  const ticket=await db.prepare('DELETE FROM passport_login_tickets WHERE digest=? AND expires>? AND EXISTS (SELECT 1 FROM linked_talent_passports p WHERE p.user_id=passport_login_tickets.user_id AND p.profile_id=passport_login_tickets.profile_id) RETURNING profile_id').bind(await passportDigest(b.ticket),now).first<any>();
  if(!ticket)throw new PassportBridgeError('This sign-in link has expired or was already used. Open your Passport from My Account again.',409);
  return {ok:true,profileId:ticket.profile_id};
 }
 throw new PassportBridgeError('Unsupported connection action.');
}
export async function beginPassportLink(db:D1Database,userId:string){
 const id=passportNonce(),created=new Date().toISOString(),expires=new Date(Date.now()+600000).toISOString();
 await db.batch([db.prepare("UPDATE passport_link_attempts SET state='superseded' WHERE user_id=? AND state IN ('pending','candidate')").bind(userId),db.prepare("INSERT INTO passport_link_attempts VALUES (?,?,'pending',NULL,?,?)").bind(id,userId,expires,created)]);
 return id;
}
export async function confirmPassportLink(db:D1Database,userId:string,challenge:unknown){
 if(!validPassportNonce(challenge))throw new PassportBridgeError('Choose the Passport awaiting your confirmation.');
 const now=new Date().toISOString(),attempt=await db.prepare("SELECT * FROM passport_link_attempts WHERE id=? AND user_id=? AND state IN ('candidate','connected') AND expires>?").bind(challenge,userId,now).first<any>();
 if(!attempt)throw new PassportBridgeError('This connection has expired. Start again.',409);
 const summary=passportSummary(JSON.parse(attempt.summary));
 await db.batch([
  db.prepare("INSERT INTO linked_talent_passports SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM passport_link_attempts WHERE id=? AND user_id=? AND state='candidate' AND expires>?) ON CONFLICT DO NOTHING").bind(userId,summary.profileId,JSON.stringify(summary),now,now,challenge,userId,now),
  db.prepare("UPDATE passport_link_attempts SET state='connected' WHERE id=? AND user_id=? AND EXISTS (SELECT 1 FROM linked_talent_passports WHERE user_id=? AND profile_id=?)").bind(challenge,userId,userId,summary.profileId)
 ]);
 const linked=await db.prepare('SELECT profile_id FROM linked_talent_passports WHERE user_id=?').bind(userId).first<any>();
 if(linked?.profile_id!==summary.profileId)throw new PassportBridgeError('This Passport is already connected to another account, or your account has a different Passport. Contact support.',409);
 return summary;
}
export async function issuePassportTicket(db:D1Database,userId:string){
 const link=await db.prepare('SELECT profile_id FROM linked_talent_passports WHERE user_id=?').bind(userId).first<any>();
 if(!link)throw new PassportBridgeError('Connect your Talent Passport first.',409);
 const ticket=passportNonce(),now=new Date().toISOString();
 await db.prepare('INSERT INTO passport_login_tickets VALUES (?,?,?,?,?)').bind(await passportDigest(ticket),userId,link.profile_id,new Date(Date.now()+90000).toISOString(),now).run();
 return ticket;
}
