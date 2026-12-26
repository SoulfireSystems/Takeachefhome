export const internationalDestinations=[
{slug:'turks-and-caicos',name:'Turks & Caicos',country:'Turks and Caicos Islands',countries:['Turks and Caicos Islands','Turks & Caicos','Turks and Caicos'],region:'',areas:[],copy:'Villa stays • Celebration trips • Multi-day chef service'},
{slug:'los-cabos-mexico',name:'Los Cabos, Mexico',country:'Mexico',countries:['Mexico'],region:'Baja California Sur',areas:['Los Cabos','Cabo San Lucas','San Jose del Cabo'],copy:'Villa dining • Group getaways • Celebration weekends'},
{slug:'tuscany-italy',name:'Tuscany, Italy',country:'Italy',countries:['Italy'],region:'Tuscany',areas:['Tuscany','Toscana'],copy:'Country villas • Gatherings • Chef residencies'},
{slug:'mykonos-greece',name:'Mykonos, Greece',country:'Greece',countries:['Greece'],region:'',areas:['Mykonos'],copy:'Villa stays • Yacht trips • Private celebrations'},
{slug:'st-barts',name:'St. Barts',country:'Saint Barthelemy',countries:['Saint Barthelemy','St. Barts','St Barts','St. Barth','St Barth'],region:'',areas:[],copy:'Villa dining • Yacht stays • Multi-day private chefs'},
{slug:'guanacaste-papagayo-costa-rica',name:'Costa Rica — Guanacaste / Papagayo',country:'Costa Rica',countries:['Costa Rica'],region:'Guanacaste',areas:['Guanacaste','Papagayo'],copy:'Villa stays • Retreats • Family celebrations'},
{slug:'aruba',name:'Aruba',country:'Aruba',countries:['Aruba'],region:'',areas:[],copy:'Vacation villas • Family stays • Chef residencies'},
{slug:'st-martin-sint-maarten',name:'St. Martin / Sint Maarten',country:'Saint Martin / Sint Maarten',countries:['Saint Martin','St. Martin','St Martin','Sint Maarten','Saint Martin / Sint Maarten'],region:'',areas:[],copy:'Luxury villas • Yacht stays • Celebration trips • Chef residencies'}
];
export const destinationBySlug=(slug='')=>internationalDestinations.find(d=>d.slug===slug);
const normalize=(s='')=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function matchesDestination(p:any,slug:string){const d=destinationBySlug(slug);if(!d)return false;const country=normalize(p.country||'United States'),areas=normalize(p.areas||''),location=normalize([p.city,p.state,p.areas].filter(Boolean).join(' '));const local=d.countries.some(c=>normalize(c)===country);const region=!d.areas.length||d.areas.some(a=>(' '+location+' ').includes(' '+normalize(a)+' '));const explicitTravel=p.travel&&d.countries.some(c=>(' '+areas+' ').includes(' '+normalize(c)+' '));return !!((local||explicitTravel)&&region);}
