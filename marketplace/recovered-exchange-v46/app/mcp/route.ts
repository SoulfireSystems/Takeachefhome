import {env} from 'cloudflare:workers';
import {isSiteAdmin} from '../../lib/site-account';
import {boundedJSON} from '../../lib/submission-safety';
import {agentTools,runAgentTool} from '../../lib/intake-agent';
export const dynamic='force-dynamic';
const json=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(req:Request){
 let id:any=null;try{
  const b=await boundedJSON(req,12000);id=b.id??null;
  const result=(value:any)=>json({jsonrpc:'2.0',id,result:value});
  if(b.method==='server/discover')return result({supportedVersions:['2026-07-28'],capabilities:{tools:{}}});
  if(b.method==='initialize')return result({protocolVersion:'2026-07-28',capabilities:{tools:{}},serverInfo:{name:'TakeAChefHome Intake Operations',version:'1.0.0'}});
  if(b.method==='notifications/initialized')return new Response(null,{status:202});
  if(b.method==='tools/list')return result({tools:agentTools});
  if(b.method!=='tools/call')return json({jsonrpc:'2.0',id,error:{code:-32601,message:'Method not found'}});
  // Sites supplies verified identity here. Ordinary Site viewers never inherit owner tools.
  const userId=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email');
  if(!userId||!email||!isSiteAdmin({userId,email} as any))return result({content:[{type:'text',text:'Owner access required.'}],isError:true});
  if(!env.DB)throw Error('Marketplace data is temporarily unavailable.');
  try{return result({content:[{type:'text',text:JSON.stringify(await runAgentTool(env.DB,b.params?.name,b.params?.arguments||{}))}]});}catch(e:any){return result({content:[{type:'text',text:e.message}],isError:true});}
 }catch{return json({jsonrpc:'2.0',id,error:{code:-32602,message:'Invalid request.'}},400);}
}
