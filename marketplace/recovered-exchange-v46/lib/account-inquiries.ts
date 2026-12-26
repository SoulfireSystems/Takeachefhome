// Account inbox entries begin with the inquiry, even before a chat is sent.
// Only a request owner and its individually routed providers can see these.
export async function accountInquiries(db:any,userId:string,requests:any[]){
 const routed=(await db.prepare(`SELECT r.*,rr.status AS response_status,rr.data AS response_data,
 p.owner AS provider_owner,p.data AS provider_data
 FROM customer_requests r JOIN request_recipients rr ON rr.request_id=r.id
 JOIN provider_profiles p ON p.id=rr.provider_id
 WHERE (r.owner=? OR p.owner=?) AND r.status IN ('OPEN','BOOKED','COMPLETED')
 ORDER BY r.updated DESC,r.created DESC LIMIT 300`).bind(userId,userId).all()).results||[];
 return routed.map((row:any)=>{
  const request=JSON.parse(row.data||'{}'),provider=JSON.parse(row.provider_data||'{}'),reply=JSON.parse(row.response_data||'{}');
  const customer=row.owner===userId,peer=customer?row.provider_owner:row.owner;
  const ownLead=customer&&request.sourceLead&&requests.some(r=>r.id===request.sourceLead)?request.sourceLead:null;
  return {id:row.id+':'+peer,thread:row.id,peer,name:customer?provider.business||provider.name||'Provider':request.name||'Customer',
   title:request.service||'Service inquiry',requestId:ownLead,
   requestUrl:customer?(ownLead?'/my-request?id='+encodeURIComponent(ownLead):'/customer-dashboard'):'/provider-dashboard',
   customer,updated:row.updated,requestStatus:row.status,
   inquiry:{date:request.date||'',city:request.city||'',state:request.state||'',guests:request.guests||null,description:request.description||''},
   response:{status:row.response_status,amount:row.response_status==='QUOTED'&&Number.isFinite(Number(reply.amount))&&Number(reply.amount)>0?Number(reply.amount):null,note:String(reply.note||'')},
   messages:[]};
 });
}
