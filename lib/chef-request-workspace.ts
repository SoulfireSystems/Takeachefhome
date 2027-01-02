import {STATE_NAMES,selectedRoleSections} from './talent-data';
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
 const category=body.category===undefined?'private-chef':body.category;
 if(!isMarketplaceService(category))return null;
 const fields=requestFields(body);
 if(!fields)return null;
 if(body.staff_roles===undefined)return {...fields,category};
 if(category!=='event-staffing'||!Array.isArray(body.staff_roles)||body.staff_roles.length>STAFFING_ROLE_OPTIONS.length||!body.staff_roles.every(role=>typeof role==='string'&&STAFFING_ROLE_OPTIONS.includes(role)))return null;
 const roles=Array.from(new Set<string>(body.staff_roles));
 const details=roles.length?fields.details+'\nRequested staff roles: '+roles.join(', '):fields.details;
 return details.length<=5000?{...fields,details,category}:null;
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


// One customer-facing service taxonomy for requests and independent listings.
// Each entry retains the existing database service ID; jobs and production are separate workflows.
export const MARKETPLACE_SERVICE_GROUPS = [
 {title:'Food & dining',services:['private-chef','catering','meal-prep','food-truck']},
 {title:'Hospitality & event staffing',services:['event-staffing']},
 {title:'Experiences & learning',services:['experience','class']},
 {title:'Culinary business support',services:['culinary-business']}
] as const satisfies readonly {title:string;services:readonly MarketplaceService[]}[];

export function normalizeMarketplaceService(value:string):MarketplaceService|''{
 const slug=value.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-');
 const aliases:Record<string,string>={'private-chefs':'private-chef','food-trucks':'food-truck','experiences':'experience','cooking-classes':'class','classes':'class','hospitality-event-services':'event-staffing','event-staffing-hospitality':'event-staffing','culinary-business-support':'culinary-business'};
 const normalized=Object.prototype.hasOwnProperty.call(aliases,slug)?aliases[slug]:slug;
 return isMarketplaceService(normalized)?normalized:'';
}

// Staffing needs use the same role strings as the Talent Passport. They describe the brief,
 // not an unsupported promise that a provider can supply every role in a mixed crew.
export const STAFFING_ROLE_GROUPS=selectedRoleSections(['foh','catering-events']);
export const STAFFING_ROLE_OPTIONS=STAFFING_ROLE_GROUPS.flatMap(section=>section.groups.flatMap(group=>group.roles));


// Suggestions only: a Passport describes capabilities, not a commitment to sell a service.
export function suggestedMarketplaceServices(categories:unknown,roles:unknown):MarketplaceService[]{
 const cats=new Set(Array.isArray(categories)?categories:[]), selected=new Set(Array.isArray(roles)?roles:[]);
 const hasRole=(values:readonly string[])=>values.some(role=>selected.has(role));
 const results:MarketplaceService[]=[];
 const add=(id:MarketplaceService)=>{if(!results.includes(id))results.push(id)};
 if(cats.has('education')||hasRole(['Culinary Instructor','Cooking Instructor','Culinary Educator','Baking & Pastry Instructor','Culinary Workshop Facilitator','Professional Kitchen Trainer','Food Safety Instructor','Online Cooking Instructor']))add('class');
 if(cats.has('private-chefs')||hasRole(['Private Chef','Personal Chef','Private Chef Company','Personal Chef Company','Family Chef','Vacation Chef','Villa Chef']))add('private-chef');
 if(hasRole(['Meal Prep Chef','Meal Prep Company']))add('meal-prep');
 if(hasRole(['Caterer','Catering Chef','Catering Manager']))add('catering');
 if(hasRole(['Food Truck','Mobile Food Vendor']))add('food-truck');
 if(cats.has('foh')||hasRole(['Server','Banquet Server','Fine Dining Server','Bartender','Event Captain','Banquet Captain','Event Staff','Event Lead','Setup / Breakdown Crew']))add('event-staffing');
 if(hasRole(['Restaurant Consultant','Menu Development','Recipe Development','Food Stylist','Culinary Content Creator','Food Photographer','Purchasing','Event Logistics','Catering Operations']))add('culinary-business');
 return results;
}
