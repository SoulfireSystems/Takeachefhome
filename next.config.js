// Native GitHub front door and Talent. Remaining legacy marketplace workflows stay routed until migrated.
const MARKETPLACE_ORIGIN='https://prep-your-shift.ggg398.chatgpt.site';
const pageRoutes=['/directory','/private-chefs','/catering','/meal-prep','/classes','/brunch','/weddings','/corporate','/service/:path*','/my-request','/paid-request','/customer-intake','/customer-dashboard','/provider-dashboard','/list-services','/post-a-need','/jobs','/find-crew','/states','/cities','/state/:path*','/city/:path*','/international','/destinations','/destination/:path*','/admin','/lead-desk','/privacy','/terms','/how-it-works','/prep-your-shift','/prep-your-shift/order','/prep-your-shift/partner','/prep-your-shift/capacity','/prep-your-shift/orders','/prep-your-shift/specs','/prep-your-shift/desk'];
const apiRoutes=['/api/account','/api/exchange','/api/market','/api/leads','/api/files','/api/connections','/api/paid-quotes','/api/square/webhook','/api/safety','/api/passport-link','/api/passports/bridge'];
const assetRoutes=['/_marketplace/:path*'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {serverActions:{allowedOrigins:["*"]}},
  async rewrites(){return {beforeFiles:[
    {source:'/account',has:[{type:'query',key:'section',value:'talent-admin'}],destination:'/talent/admin'},
    {source:'/account',has:[{type:'query',key:'section',value:'(?<legacySection>admin|requests|messages|profiles|settings|marketplace|safety|connections)'}],destination:MARKETPLACE_ORIGIN+'/account?section=:legacySection'},
    ...[...pageRoutes,...apiRoutes,...assetRoutes].map(source=>({source,destination:MARKETPLACE_ORIGIN+(source==='/'?'/':source)})),
    {source:'/talent',has:[{type:'query',key:'view'}],destination:MARKETPLACE_ORIGIN+'/talent'},
    {source:'/private-chef',destination:MARKETPLACE_ORIGIN+'/private-chefs'},
    {source:'/messages',destination:MARKETPLACE_ORIGIN+'/account?section=messages'},
    {source:'/inbox',destination:MARKETPLACE_ORIGIN+'/account?section=messages'}
  ],afterFiles:[],fallback:[]};},
  async redirects(){return [
    {source:'/exchange',destination:'/',permanent:false},
    {source:'/chef-requests',destination:'/marketplace-requests',permanent:false},
    {source:'/admin/payments',destination:'/account?section=connections',permanent:false},
    ...['/start','/request','/post-a-lead','/exchange/start','/exchange/start/index.html'].map(source=>({source,destination:'/paid-request',permanent:false})),
    {source:'/exchange/:slug(private-chefs|catering|meal-prep|food-trucks|experiences|classes|jobs|prep-your-shift|kitchens|shop|find-crew|list-services)',destination:'/exchange/:slug/index.html',permanent:false}
  ];},
  async headers(){return [
    {source:'/account/:path*',headers:[{key:'Cache-Control',value:'private, no-store'},{key:'X-Frame-Options',value:'DENY'}]},
    {source:'/api/auth',headers:[{key:'Cache-Control',value:'private, no-store'}]},
    {source:'/talent/:path*',headers:[{key:'Cache-Control',value:'private, no-store'},{key:'X-Frame-Options',value:'DENY'}]},
    {source:'/talent/connect',headers:[{key:'Referrer-Policy',value:'no-referrer'}]},
    {source:'/api/talent/:path*',headers:[{key:'Cache-Control',value:'private, no-store'}]}
  ];}
};
module.exports=nextConfig;
