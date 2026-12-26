// Exact first-party origins only. Never trust a browser-supplied forwarded-host header.
export const marketplaceRuntimeOrigin='https://prep-your-shift.ggg398.chatgpt.site';
export const marketplacePublicOrigins=['https://www.takeachefhome.com','https://takeachefhome.com'];
export function isMarketplaceSubmission(req:Request,allowMissing=false){
 const origin=req.headers.get('origin');
 if(!origin)return allowMissing;
 const runtime=new URL(req.url).origin;
 return origin===runtime||(runtime===marketplaceRuntimeOrigin&&marketplacePublicOrigins.includes(origin));
}
export function accountCallbackOrigin(req:Request){
 if(!isMarketplaceSubmission(req))throw Error('Use the account form on this website.');
 return req.headers.get('origin')!;
}
