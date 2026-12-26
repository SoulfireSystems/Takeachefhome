import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep marketplace assets separate from the original Next application on the same domain.
  assetPrefix: "/_marketplace",
  async headers() {
    return ['/auth/:path*','/api/auth','/sign-in','/join','/forgot-password','/reset-password'].map(source=>({source,headers:[
      {key:'Cache-Control',value:'private, no-store'},
      {key:'Referrer-Policy',value:'no-referrer'},
      {key:'Pragma',value:'no-cache'}
    ]}));
  },
};

export default nextConfig;
