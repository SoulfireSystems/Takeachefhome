// Native GitHub front door and Talent. Remaining legacy marketplace workflows stay routed until migrated.
const MARKETPLACE_ORIGIN='https://prep-your-shift.ggg398.chatgpt.site';
const pageRoutes=['/brunch','/weddings','/corporate','/my-request','/paid-request','/customer-dashboard','/provider-dashboard','/states','/cities','/state/:path*','/city/:path*','/international','/destinations','/destination/:path*','/admin','/lead-desk','/privacy','/terms','/how-it-works','/prep-your-shift','/prep-your-shift/order','/prep-your-shift/partner','/prep-your-shift/capacity','/prep-your-shift/orders','/prep-your-shift/specs','/prep-your-shift/desk'];
const apiRoutes=['/api/account','/api/exchange','/api/market','/api/leads','/api/files','/api/connections','/api/paid-quotes','/api/square/webhook','/api/safety','/api/passport-link','/api/passports/bridge'];
const assetRoutes=['/_marketplace/:path*'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {serverActions:{allowedOrigins:["*"]}},
  async rewrites(){return {beforeFiles:[
    {source:'/account',has:[{type:'query',key:'section',value:'talent-admin'}],destination:'/talent/admin'},
    {source:'/account',has:[{type:'query',key:'section',value:'(?<legacySection>admin|requests|messages|profiles|settings|marketplace|safety|connections)'}],destination:MARKETPLACE_ORIGIN+'/account?section=:legacySection'},
    ...[...pageRoutes,...apiRoutes,...assetRoutes].map(source=>({source,destination:MARKETPLACE_ORIGIN+(source==='/'?'/':source)})),
    {source:'/talent',has:[{type:'query',key:'view',value:'(?<oldView>post|rush|business)'}],destination:'/talent/post'},
    {source:'/talent',has:[{type:'query',key:'view',value:'search'}],destination:'/talent/board'},
    {source:'/talent',has:[{type:'query',key:'view'}],destination:MARKETPLACE_ORIGIN+'/talent'},
    
    {source:'/service/:path*',destination:MARKETPLACE_ORIGIN+'/service/:path*'},
    {source:'/messages',destination:MARKETPLACE_ORIGIN+'/account?section=messages'},
    {source:'/inbox',destination:MARKETPLACE_ORIGIN+'/account?section=messages'}
  ],afterFiles:[],fallback:[]};},
  async redirects(){return [
    {source:'/exchange',destination:'/',permanent:false},
    {source:'/directory',destination:'/providers',permanent:false},
    {source:'/list-services',destination:'/talent/listing',permanent:false},
    {source:'/private-chef',destination:'/exchange/private-chefs/index.html',permanent:false},
    ...['private-chefs','catering','meal-prep','classes','jobs','find-crew'].map(slug=>({source:'/'+slug,destination:'/exchange/'+slug+'/index.html',permanent:false})),
    {source:'/service/:service(private-chef|catering|meal-prep|food-truck|experience|class|event-staffing|culinary-business)',destination:'/providers?service=:service',permanent:false},
    {source:'/chef-requests',destination:'/marketplace-requests',permanent:false},
    {source:'/admin/payments',destination:'/account?section=connections',permanent:false},
    ...['/start','/request','/post-a-lead','/post-a-need','/customer-intake','/exchange/start','/exchange/start/index.html'].map(source=>({source,destination:'/marketplace-requests',permanent:false})),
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
