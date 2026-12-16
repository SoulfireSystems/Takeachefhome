'use client';
import {useEffect,useState} from 'react';
const features=[
  ['private-chefs','Staying in this weekend?','Plan a private dinner'],
  ['classes','Make fresh pasta together.','Explore cooking classes'],
  ['meal-prep','Take weeknight dinner off your list.','Plan family meals'],
  ['food-trucks','Throwing a block party?','Explore mobile kitchens'],
  ['experiences','Bring the tasting menu home.','Design an experience'],
  ['prep-your-shift','A long prep list before service?','Explore Prep Your Shift™']
];
export default function Spotlight(){
  const [active,setActive]=useState(0),[paused,setPaused]=useState(false),[hovered,setHovered]=useState(false);
  useEffect(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)setPaused(true)},[]);
  useEffect(()=>{
    if(paused||hovered)return;
    const timer=setInterval(()=>setActive(i=>(i+1)%features.length),7000);
    return ()=>clearInterval(timer);
  },[paused,hovered]);
  const [slug,title,action]=features[active];
  return <aside className="marquee" aria-label="Ideas for your next meal">
    <div className="wrap strip">
      <b>On the menu</b>
      <a href={'/exchange/'+slug+'/index.html'} onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocus={()=>setHovered(true)} onBlur={()=>setHovered(false)}>{title} <span>{action}</span></a>
      <button type="button" aria-label={paused?'Play ideas':'Pause ideas'} onClick={()=>setPaused(p=>!p)}>{paused?'Play':'Pause'}</button>
      <button type="button" aria-label="Next idea" onClick={()=>setActive(i=>(i+1)%features.length)}>Next</button>
    </div>
  </aside>
}
