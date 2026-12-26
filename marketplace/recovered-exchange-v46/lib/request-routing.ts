import {destinationBySlug,matchesDestination} from '../app/international-data';

const unpack=(r:any)=>({...JSON.parse(r.data||'{}'),...r,data:undefined});
export const intakeOwner=(id:string)=>'intake:'+id;

// Private inquiries are routed to providers, never published as public leads.
export async function requestRecipients(db:any,request:any){
  const records=(await db.prepare("SELECT * FROM provider_profiles WHERE status='PUBLISHED' ORDER BY created DESC LIMIT 500").all()).results||[];
  return records.map(unpack).filter((p:any)=>{
    if(p.owner===request.owner)return false;
    if(request.provider)return p.id===request.provider;
    const category=p.categories?.includes(request.service)||request.service==='Classes + Culinary Learning'&&p.categories?.some((c:string)=>/Class|Workshop|Training|Certification|Allergen Awareness/.test(c));
    if(!category)return false;
    if(request.destination&&request.destination!=='other')return !!destinationBySlug(request.destination)&&matchesDestination(p,request.destination);
    const country=(request.country||'United States').toLowerCase(),city=(request.city||'').trim().toLowerCase();
    if((p.country||'United States').toLowerCase()!==country)return false;
    if(request.state&&p.state&&request.state.toLowerCase()!==p.state.toLowerCase())return !!p.travel;
    return p.city?.toLowerCase()===city||p.areas?.toLowerCase().includes(city)||p.travel===true;
  }).slice(0,100);
}

export async function recipientStatements(db:any,request:any,expectedData?:string){
  const providers=await requestRecipients(db,request);
  return providers.map((p:any)=>expectedData?db.prepare("INSERT OR IGNORE INTO request_recipients SELECT ?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM customer_requests WHERE id=? AND status='OPEN' AND data=?)").bind(crypto.randomUUID(),request.id,p.id,'NEW','{}',new Date().toISOString(),request.id,expectedData):db.prepare('INSERT OR IGNORE INTO request_recipients VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),request.id,p.id,'NEW','{}',new Date().toISOString()));
}

export function intakeRequest(id:string,d:any,owner=intakeOwner(id)){
  return {id:'intake-'+id,owner,service:d.service,city:d.city,state:d.state,country:d.country,date:d.date||'',flexible:d.flexible,endDate:d.endDate,startTime:d.startTime,guests:d.guests,budgetRange:d.budget,description:[d.details,d.occasion&&'Occasion: '+d.occasion,d.serviceStyle&&'Service: '+d.serviceStyle,d.meals?.length&&'Meals: '+d.meals.join(', '),d.allergens&&'Dietary requirements: '+d.allergens].filter(Boolean).join('\n'),name:d.name,email:d.email,phone:d.phone,address:'',provider:d.providerId||null,sourceLead:id};
}

export async function intakeThread(db:any,lead:any){
  const row=await db.prepare('SELECT * FROM customer_requests WHERE id=?').bind('intake-'+lead.id).first();
  if(!row)return null;
  const request=unpack(row);
  const responses=(await db.prepare('SELECT rr.*,p.owner as provider_owner,p.data as provider_data FROM request_recipients rr JOIN provider_profiles p ON p.id=rr.provider_id WHERE rr.request_id=?').bind(request.id).all()).results||[];
  const messages=(await db.prepare('SELECT * FROM exchange_messages WHERE thread=? ORDER BY created DESC,rowid DESC LIMIT 300').bind(request.id).all()).results||[];
  messages.reverse();
  return {id:request.id,status:request.status,selected:request.provider||null,responses:responses.map((rr:any)=>{const p=JSON.parse(rr.provider_data||'{}');return {providerId:rr.provider_id,name:p.business||p.name||'Provider',status:rr.status,amount:Number(JSON.parse(rr.data||'{}').amount)||null,note:String(JSON.parse(rr.data||'{}').note||''),messages:messages.filter((m:any)=>m.sender===rr.provider_owner||m.recipient===rr.provider_owner).map((m:any)=>({id:m.id,from:m.sender===request.owner?'You':p.business||p.name||'Provider',text:m.text,created:m.created}))};})};
}
