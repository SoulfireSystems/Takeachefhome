const {marketplaceRewrites}=require('./marketplace-routing.cjs');
/** @type {import('next').NextConfig} */
module.exports={
 async rewrites(){return {beforeFiles:marketplaceRewrites(),afterFiles:[],fallback:[]};},
 async redirects(){return [
    {source:'/exchange',destination:'/#marketplace',permanent:false},
    {source:'/exchange/:slug(private-chefs|catering|meal-prep|food-trucks|experiences|classes|jobs|prep-your-shift|kitchens|shop|find-crew|start|list-services)',destination:'/exchange/:slug/index.html',permanent:false},
    {source:'/signin-with-chatgpt',destination:'/sign-in',permanent:false},{source:'/signout-with-chatgpt',destination:'/auth/sign-out',permanent:false}];},
 async headers(){return [
  {source:'/:path*',headers:[{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'strict-origin-when-cross-origin'}]},
  {source:'/exchange/:path*',headers:[{key:'Content-Security-Policy',value:"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'"}]},
  {source:'/talent/:path*',headers:[{key:'Cache-Control',value:'private, no-store'},{key:'X-Frame-Options',value:'DENY'}]},
  {source:'/talent/connect',headers:[{key:'Referrer-Policy',value:'no-referrer'},{key:'X-Frame-Options',value:'DENY'},{key:'Cache-Control',value:'private, no-store'}]},
  {source:'/api/:path*',headers:[{key:'Cache-Control',value:'private, no-store'}]},
  {source:'/account',headers:[{key:'Cache-Control',value:'private, no-store'}]},
  {source:'/auth/:path*',headers:[{key:'Cache-Control',value:'private, no-store'},{key:'Referrer-Policy',value:'no-referrer'}]}
 ];}
};
