import {env} from 'cloudflare:workers';

export function isSiteAdmin(user:any){
 if(!user)return false;
 const configured=[...(String((env as any).ADMIN_EMAILS||'').split(',')),...(String((env as any).LEAD_ADMIN_EMAILS||'').split(',')),String((env as any).SITE_OWNER_EMAIL||'')].map(x=>x.trim().toLowerCase()).filter(Boolean);
 const ids=String((env as any).ADMIN_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
 return ids.includes(user.userId)||configured.includes(String(user.email||'').toLowerCase());
}

export async function accountProfile(db:any,user:any){
 const stamp=new Date().toISOString();
 await db.prepare('INSERT OR IGNORE INTO site_accounts VALUES (?,?,?,?,?,?)').bind(user.userId,user.email,user.fullName||user.displayName||user.email,'{}',stamp,stamp).run();
 const row=await db.prepare('SELECT * FROM site_accounts WHERE id=?').bind(user.userId).first();
 if(row.email!==user.email)await db.prepare('UPDATE site_accounts SET email=?,updated=? WHERE id=?').bind(user.email,stamp,user.userId).run();
 return {id:user.userId,email:user.email,name:row.name,settings:JSON.parse(row.settings||'{}'),isAdmin:isSiteAdmin(user),isTalentOwner:user.isTalentOwner===true,created:row.created};
}

export async function requestAccount(db:any,id:string){return db.prepare('SELECT user_id FROM lead_accounts WHERE lead_id=?').bind(id).first();}
export const secretHash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(n=>n.toString(16).padStart(2,'0')).join('');
