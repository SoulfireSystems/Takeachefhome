'use client';
import BrandLogo from './brand-logo';
import {useState} from 'react';
import {ArrowUpRight,Search,MapPin,ArrowRight} from 'lucide-react';
import {states,placeSlug,resolvePlace} from './locations';
import {stateCities} from './state-cities';
import {internationalDestinations} from './international-data';

// The original six-category grid, followed by the distinct business resources.
// Detailed specialties belong in the directory and service pages, not a second home grid.
const department=(slug:string)=>`https://www.takeachefhome.com/exchange/${slug}/index.html`;
export const marketplaceCategories=[
 {id:'private-chefs',name:'Private Chefs',note:'At home, on vacation or around your table.',href:department('private-chefs')},
 {id:'catering',name:'Catering',note:'Weddings, office meals and celebrations.',href:department('catering')},
 {id:'meal-prep',name:'Meal Prep',note:'Weekly meals for families and everyday life.',href:department('meal-prep')},
 {id:'food-trucks',name:'Food Trucks',note:'Mobile food for events and gatherings.',href:department('food-trucks')},
 {id:'experiences',name:'Experiences',note:'Chef tables, tastings and private gatherings.',href:department('experiences')},
 {id:'classes',name:'Cooking Classes',note:'Hands-on learning, groups and workshops.',href:department('classes')},
 {id:'jobs',name:'Jobs & Shifts',note:'Find paid work or people for your team.',href:department('jobs')},
 {id:'prep',name:'Prep Your Shift™',note:'Hand off your prep list, quantities and specs.',href:department('prep-your-shift')},
 {id:'kitchens',name:'Kitchens & Storage',note:'Kitchen rentals, prep space and Cold Grid™.',href:department('kitchens'),comingSoon:true},
 {id:'gear',name:'Chef Gear & Shop',note:'Tools, equipment and culinary goods.',href:department('shop'),comingSoon:true},
];
export default function DirectoryHome({go,search,setSearch,startRequest,data,openCustomerTab}:any){
 const [query,setQuery]=useState(search.query||''),[scope,setScope]=useState('food'),[showSearch,setShowSearch]=useState(false);
 const [tickerPaused,setTickerPaused]=useState(false);
 const tickerItems=['Private Chefs','Catering','Meal Prep','Food Trucks','Cooking Classes','Jobs & Shifts'];
 const selectedState=states.find(s=>s.code===search.state);
 const cityName=resolvePlace(search.city||'')?.city||search.city;
 const nav=(route:string,label:string,cls='')=><a key={route+label} className={cls} href={route} onClick={e=>{e.preventDefault();go(route);}}>{label}</a>;
 const customer=(tab:string,label:string)=><a href="/customer-dashboard" key={tab} onClick={e=>{e.preventDefault();openCustomerTab(tab);}}>{label}</a>;
 const find=()=>{setSearch({...search,query:query.trim(),service:scope==='classes'?'Classes + Culinary Learning':''});go('/providers');};
 const chooseState=(code:string)=>setSearch({...search,state:code,city:'',country:'United States',destination:''});
 const otherDestination=()=>startRequest(null,'Vacation Chef',{destination:'other',city:'',state:'',country:'',description:'I am planning an international stay and would like to bring a culinary partner with me.'});
 return <div className="dh-home dh-grid-home">
  <div className="dh-utility"><span>FOOD. PEOPLE. POSSIBILITIES.</span><div><a href="/account?section=messages">Messages</a><a href="/account">{data?.user?'My Account':'Sign in'}</a></div></div>
  <div className="dh-heading"><a className="dh-brand" href="/" onClick={e=>{e.preventDefault();go('/');}}><BrandLogo reversed/></a><div className="dh-primary-actions">{nav('/post-a-need','POST A NEED','dh-button')}<a className="dh-button dh-outline" href={department('list-services')}>LIST YOUR SERVICES</a></div></div>
  <div className="dh-ticker" aria-label="Marketplace categories">
   <div className="dh-ticker-window"><div className={'dh-ticker-track'+(tickerPaused?' is-paused':'')}>
    {[false,true].map(duplicate=><ul key={String(duplicate)} aria-hidden={duplicate||undefined}>{tickerItems.map(item=><li key={item}>{item}</li>)}</ul>)}
   </div></div>
   <button type="button" className="dh-ticker-toggle" onClick={()=>setTickerPaused(!tickerPaused)}>{tickerPaused?'Play':'Pause'}</button>
  </div>
  <div className={'dh-search-wrap'+(showSearch?' is-open':'')}><button className="dh-search-toggle" aria-expanded={showSearch} aria-controls="marketplace-search" onClick={()=>setShowSearch(!showSearch)}><Search size={16}/> Search providers + location <span aria-hidden="true">{showSearch?'−':'+'}</span></button><form id="marketplace-search" className="dh-search" aria-label="Search the culinary marketplace" onSubmit={e=>{e.preventDefault();find();}}><label className="dh-query"><span>WHAT ARE YOU LOOKING FOR?</span><div><Search size={18}/><input type="search" placeholder={scope==='classes'?'Pasta, pastry, knife skills...':'Chef, catering, coffee cart...'} aria-label="Search providers and specialties" value={query} onChange={e=>setQuery(e.target.value)}/></div></label><label><span>SEARCH IN</span><select aria-label="Search marketplace section" value={scope} onChange={e=>setScope(e.target.value)}><option value="food">Food services</option><option value="classes">Classes</option></select></label><label><span>STATE</span><select aria-label="Choose a state" value={search.state||''} onChange={e=>chooseState(e.target.value)}><option value="">All states</option>{states.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select></label><label><span>CITY</span><select aria-label="Choose a city in your state" disabled={!search.state} value={search.city||''} onChange={e=>setSearch({...search,city:e.target.value})}><option value="">{search.state?'All cities':'Choose a state first'}</option>{(stateCities[search.state]||[]).map((city:string)=><option key={city} value={city+', '+search.state}>{city}</option>)}</select></label><button type="submit" className="dh-button">SEARCH <ArrowRight size={16}/></button></form></div>
  <div className="dh-layout">
   <aside className="dh-left" aria-label="Marketplace shortcuts"><div className="dh-sidebar-group"><h2>YOUR ACCOUNT</h2>{customer('MY REQUESTS','My requests')}{customer('SAVED PROVIDERS','Saved providers')}{nav('/prep-your-shift/orders','Prep orders')}<a href="/account?section=profiles">My profiles</a></div><div className="dh-sidebar-group"><h2>WORK IN FOOD?</h2><a href="https://www.takeachefhome.com/talent/home">My Talent Passport</a><a href="https://www.takeachefhome.com/talent/board">Opportunity Board</a><a href={department('find-crew')}>Post paid work</a>{nav('/prep-your-shift/partner','Become a Prep Partner')}</div><div className="dh-sidebar-group"><h2>GOOD TO KNOW</h2>{nav('/how-it-works','How it works')}{nav('/rules','Marketplace rules')}{nav('/privacy','Privacy + safety')}</div></aside>
   <section className="dh-main" aria-labelledby="marketplace-grid-title"><div className="dh-grid-heading"><div><h1 id="marketplace-grid-title">Your table. Your talent. Your terms.</h1><p>Choose a category. Find a service, an opportunity or a resource for your business.</p></div><span>{cityName||selectedState?.name||'LOCAL + DESTINATION'}</span></div>
    <div className="dh-food-photo"><img src="/brand/marketplace-food.webp" alt="Roast chicken with herbs and seasonal sides on a catered table" width="1200" height="675" decoding="async"/></div>
    <div className="dh-market-grid" aria-label="Marketplace categories">{marketplaceCategories.map((category,index)=><article key={category.id} className={'dh-market-card'+(category.comingSoon?' dh-coming-soon':'')}><a href={category.href}><div className="dh-card-top"><span>{String(index+1).padStart(2,'0')}</span>{category.comingSoon?<small>COMING SOON</small>:<ArrowUpRight size={19} aria-hidden="true"/>}</div><h2>{category.name}</h2><p>{category.note}</p></a></article>)}</div>
    <div className="dh-grid-bottom">{nav('/directory','All services + specialties','dh-directory-link')}<a href={department('start')}>Plan your service</a></div>
   </section>
   <aside className="dh-right" aria-label="Browse locations"><div className="dh-sidebar-group"><h2><MapPin size={13}/> YOUR MARKET</h2><strong>{cityName||selectedState?.name||'Choose where you need service'}</strong>{selectedState&&<div className="dh-city-shortcuts">{(stateCities[search.state]||[]).map((city:string)=>nav('/city/'+placeSlug(city)+'-'+search.state.toLowerCase(),city))}</div>}{nav('/states','All states + cities →')}</div><details className="dh-state-panel"><summary>CHOOSE A STATE</summary><div>{states.map(s=>nav('/state/'+s.slug,s.name))}</div></details><div className="dh-sidebar-group dh-destinations"><h2>DESTINATIONS</h2>{internationalDestinations.map(d=>nav('/destination/'+d.slug,d.name))}<button onClick={otherDestination}>ANOTHER DESTINATION <ArrowUpRight size={12}/></button></div></aside>
  </div>
 </div>;
}
