import {isMarketplaceService} from './marketplace-services';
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
