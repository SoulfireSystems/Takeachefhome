import {z} from 'zod';
export const leadInput=z.object({
 name:z.string().trim().min(2).max(120),email:z.string().trim().email().max(254),phone:z.string().trim().max(40).default(''),
 lane:z.enum(['food','prep','crew','class']),service:z.string().trim().max(150).default(''),country:z.string().trim().max(120).default('United States'),state:z.string().max(2).default(''),city:z.string().trim().max(120).default(''),
 date:z.string().max(10).default(''),flexible:z.boolean().default(false),guests:z.coerce.number().int().min(1).max(100000).default(2),budget:z.string().max(50).default(''),
 details:z.string().trim().max(6000).default(''),allergens:z.string().trim().max(2000).default(''),method:z.string().max(100).default(''),specs:z.string().trim().max(4000).default(''),
 occasion:z.string().trim().max(120).default(''),serviceStyle:z.string().trim().max(80).default(''),meals:z.array(z.enum(['Breakfast','Brunch','Lunch','Dinner','Appetizers / reception','Snacks / late night'])).max(6).default([]),
 endDate:z.string().max(10).default(''),startTime:z.string().max(5).default(''),venue:z.string().trim().max(160).default(''),resumeStep:z.number().int().min(1).max(3).default(1),
 contact:z.enum(['Email','Phone']).default('Email'),consent:z.literal(true),marketing:z.boolean().default(false),routingConsent:z.boolean().default(false),providerId:z.string().max(80).default(''),
 source:z.string().max(200).default('direct'),campaign:z.string().max(200).default(''),medium:z.string().max(100).default(''),
});
export function validateComplete(d:z.infer<typeof leadInput>){
 if(!d.service||!d.city||!d.country||(d.country==='United States'&&!/^[A-Z]{2}$/.test(d.state)))throw Error('Choose your service, country, state and city.');
 if(!d.flexible&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isFinite(Date.parse(d.date))||d.date<new Date().toISOString().slice(0,10)))throw Error('Choose a future date or select flexible dates.');
 if(d.endDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(d.endDate)||!Number.isFinite(Date.parse(d.endDate))||!d.date||d.endDate<d.date))throw Error('The last service date must be on or after the first date.');
 if(d.startTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.startTime))throw Error('Choose a valid service time.');
 if(d.details.length<15)throw Error('Tell us a little more about the work (at least 15 characters).');
 if(d.lane==='prep'&&(!d.specs||!d.method))throw Error('Add prep specifications and your fulfillment preference.');
 if(d.contact==='Phone'&&d.phone.replace(/\D/g,'').length<7)throw Error('Add a phone number for a phone reply.');
}
export const money=(s:unknown)=>{const n=Number(s);if(!Number.isFinite(n)||n<0||n>1000000)throw Error('Enter a valid amount.');return Math.round(n*100);};
export function checkoutURL(s:string){
 if(!s)return '';const u=new URL(s);const hosts=['square.link','squareup.com','checkout.square.site','buy.stripe.com','invoice.stripe.com','checkout.stripe.com'];
 if(u.protocol!=='https:'||u.username||u.password||u.port||!hosts.includes(u.hostname)||u.hash)throw Error('Use a secure Square or Stripe hosted checkout or invoice link.');
 return u.href;
}
export const stages=['New','Needs Details','Matching','Quote Ready','Accepted','Confirmed','In Progress','Completed','Closed','Cancelled'];
export function paymentSummary(payments:any[],quote:any){
 const paid=payments.reduce((s,p)=>s+(p.kind==='refund'?-p.cents:p.cents),0);
 return {paid,balance:Math.max(0,(quote?.total||0)-paid),depositDue:Math.max(0,(quote?.deposit||0)-paid)};
}
