export const dynamic='force-dynamic';
const retired=()=>Response.json({error:'The free inquiry offer has been retired. Use TakeaChefHome.com.'},{status:410,headers:{'Cache-Control':'no-store'}});
export const GET=retired;
export const POST=retired;
export const OPTIONS=retired;
