'use client';
let refresh:Promise<boolean>|null=null,lastRefresh=0;
async function refreshAccount(force=false){
 if(refresh)return refresh;if(!force&&Date.now()-lastRefresh<60000)return true;
 refresh=fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'refresh',force})}).then(r=>r.ok).catch(()=>false).finally(()=>{lastRefresh=Date.now();refresh=null;});
 return refresh;
}
export async function accountFetch(input:RequestInfo|URL,init?:RequestInit){
 if(typeof input!=='string'||!input.startsWith('/api/')||input.startsWith('/api/auth'))return fetch(input,init);
 await refreshAccount();let response=await fetch(input,init);
 if(response.status===401&&await refreshAccount(true))response=await fetch(input,init);
 return response;
}
