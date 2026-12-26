import './globals.css';
export const metadata={title:'TakeAChefHome | The Culinary Exchange',description:'Find chefs, caterers, food services, culinary talent and outsourced prep through TakeAChefHome — the culinary exchange.',manifest:'/site.webmanifest',icons:{icon:[{url:'/favicon.ico?v=house-1',sizes:'16x16 32x32 48x48'},{url:'/favicon-32.png?v=house-1',type:'image/png',sizes:'32x32'}],apple:[{url:'/apple-touch-icon.png?v=house-1',sizes:'180x180',type:'image/png'}]}};
export const viewport={themeColor:'#135dff'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}<script src="/marketplace-analytics.js" defer/></body></html>;}
