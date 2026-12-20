// Restore the approved marketplace at the existing public domain, without moving Talent or the separate /exchange pages.
const MARKETPLACE_ORIGIN='https://prep-your-shift.ggg398.chatgpt.site';
const pageRoutes=['/','/directory','/providers','/providers/:path+','/private-chefs','/catering','/meal-prep','/classes','/brunch','/weddings','/corporate','/service/:path*','/my-request','/customer-dashboard','/provider-dashboard','/list-services','/post-a-need','/jobs','/find-crew','/states','/cities','/state/:path*','/city/:path*','/international','/destinations','/destination/:path*','/account','/admin','/lead-desk','/rules','/privacy','/terms','/how-it-works','/sign-in','/join','/forgot-password','/reset-password','/auth/:path*','/prep-your-shift','/prep-your-shift/order','/prep-your-shift/partner','/prep-your-shift/capacity','/prep-your-shift/orders','/prep-your-shift/specs','/prep-your-shift/desk'];
const apiRoutes=['/api/account','/api/auth','/api/exchange','/api/market','/api/leads','/api/files','/api/connections','/api/square/webhook','/api/safety','/api/passport-link','/api/passports/bridge'];
const assetRoutes=['/_marketplace/:path*','/brand/:path*','/favicon.ico','/favicon-32.png','/apple-touch-icon.png','/site.webmanifest'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {serverActions:{allowedOrigins:["*"]}},
  async rewrites(){return {beforeFiles:[
    ...[...pageRoutes,...apiRoutes,...assetRoutes].map(source=>({source,destination:MARKETPLACE_ORIGIN+(source==='/'?'/':source)})),
    {source:'/talent',has:[{type:'query',key:'view'}],destination:MARKETPLACE_ORIGIN+'/talent'},
    {source:'/private-chef',destination:MARKETPLACE_ORIGIN+'/private-chefs'},
    {source:'/messages',destination:MARKETPLACE_ORIGIN+'/account?section=messages'},
    {source:'/inbox',destination:MARKETPLACE_ORIGIN+'/account?section=messages'}
  ],afterFiles:[],fallback:[]};},
  async redirects(){return [
    {source:'/exchange',destination:'/',permanent:false},
    {source:'/admin/payments',destination:'/account?section=connections',permanent:false},
    ...['/start','/customer-intake','/request','/post-a-lead'].map(source=>({source,destination:'/exchange/start/index.html',permanent:false})),
    {source:'/exchange/:slug(private-chefs|catering|meal-prep|food-trucks|experiences|classes|jobs|prep-your-shift|kitchens|shop|start|find-crew|list-services)',destination:'/exchange/:slug/index.html',permanent:false}
  ];},
  async headers(){return [
    {source:'/talent/:path*',headers:[{key:'Cache-Control',value:'private, no-store'},{key:'X-Frame-Options',value:'DENY'}]},
    {source:'/talent/connect',headers:[{key:'Referrer-Policy',value:'no-referrer'}]},
    {source:'/api/talent/:path*',headers:[{key:'Cache-Control',value:'private, no-store'}]}
  ];}
};
module.exports=nextConfig;
