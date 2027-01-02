import {STATE_NAMES} from '@/lib/talent-data';
export const MARKETPLACE_SERVICES = [["private-chef","Private Chefs","Private dinner or personal chef","City, date, guest count, budget and dietary needs…"],["catering","Catering","Wedding, corporate or event catering","City, date, guest count, meal style and budget…"],["meal-prep","Meal Prep","Weekly meal preparation","City, number of meals, dietary needs and schedule…"],["food-truck","Food Trucks","Food truck for an event","City, date, service window, attendance and budget…"],["experience","Experiences","Culinary experience","City, date, group size and type of experience…"],["class","Cooking Classes","Cooking class or workshop","City, date, participants, skill level and topic…"],["event-staffing","Event Staffing & Hospitality","Servers, bartenders or a service crew","Tell us the roles, headcount, event date, hours, venue and budget…"],["culinary-business","Culinary & Business Support","Culinary professional or business service","City, scope, timeline, deliverables and budget…"]] as const;
export type MarketplaceService = typeof MARKETPLACE_SERVICES[number][0];
export function isMarketplaceService(value:unknown):value is MarketplaceService {return MARKETPLACE_SERVICES.some(([id])=>id===value);}
export function serviceLabel(value:string){return MARKETPLACE_SERVICES.find(([id])=>id===value)?.[1]||value;}
export function servicePrompt(value:string){return MARKETPLACE_SERVICES.find(([id])=>id===value)||MARKETPLACE_SERVICES[0];}
export const CONNECTION_FEE_CENTS=500;
export const CONNECTIONS_PER_PURCHASE=4;
export const idOk=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value);
export function requestFields(body:Record<string,unknown>){
 const subject=typeof body.subject==='string'?body.subject.trim():'';
 const details=typeof body.details==='string'?body.details.trim():'';
 return subject.length>=3&&subject.length<=160&&details.length>=10&&details.length<=5000?{subject,details}:null;
}
export function marketplaceRequestFields(body:Record<string,unknown>){
 const fields=requestFields(body);
 const category=body.category===undefined?'private-chef':body.category;
 return fields&&isMarketplaceService(category)?{...fields,category}:null;
}
export function quoteBody(amount:unknown,terms:unknown){
 if(typeof amount!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(amount)||typeof terms!=='string'||terms.trim().length<10||terms.trim().length>2500)return null;
 const [whole,fraction='']=amount.split('.');
 const cents=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(cents)||cents<1)return null;
 return 'QUOTE — USD '+(cents/100).toFixed(2)+'\n'+terms.trim();
}

export const SERVICE_SCOPE:Record<MarketplaceService,string>= {'private-chef':'Guest count and meal style','catering':'Attendance, service style and venue','meal-prep':'Meals per week and dietary needs','food-truck':'Attendance and service window','experience':'Group size and experience type','class':'Participants and class topic','event-staffing':'Staff roles, number and hours','culinary-business':'Project scope and deliverables'};
export function requestLocation(body:Record<string,unknown>){const city=typeof body.service_city==='string'?body.service_city.trim().replace(/\s+/g,' '):'',state=typeof body.service_state==='string'?body.service_state.toUpperCase().trim():'';return city.length>=2&&city.length<=100&&Object.prototype.hasOwnProperty.call(STATE_NAMES,state)?{service_city:city,service_state:state}:null;}
