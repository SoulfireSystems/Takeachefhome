import catalog from '@/marketplace/index.json';
import icons from '@/marketplace/marks.json';
import Spotlight from '@/components/spotlight';
import './home.css';

const pathFor=(slug:string)=>'/exchange/'+slug+'/index.html';
export default function Home(){
  return <div className="tach">
    <a href="#marketplace" className="skip">Skip to categories</a>
    <header><div className="wrap top">
      <a href="/" aria-label="TakeAChefHome home"><img alt="TakeAChefHome.com" src="/identity/takeachefhome-logo.png" width="1200" height="466"/></a>
      <nav aria-label="Marketplace links">
        <a href="/directory">Directory</a><a href="/states">Locations</a>
        <a href="/talent">Talent Network</a><a href="/messages">Messages</a>
        <a href="/account" className="outline">My account</a>
      </nav>
    </div></header>
    <Spotlight/>
    <main className="wrap">
      <section className="hero" id="post">
        <div><p className="tag">The Culinary Exchange</p>
          <h1>Book the chef.<br/>Feed the room.</h1>
          <p>Plan a meal, staff an event or find your next shift. Browse freely and sign in when you’re ready to send a request.</p>
          <div className="actions"><a className="solid" href={pathFor('start')}>Plan your service</a><a href="/my-request">Track a request</a></div>
        </div>
        <a className="photo" href={pathFor('catering')} aria-label="Explore catering for a shared table">
          <img src="/identity/marketplace-food.webp" width="1200" height="675" alt="Carved roast with lemon, herbs and roasted vegetables" fetchPriority="high"/>
          <span>Gather around the table <b>Explore catering</b></span>
        </a>
      </section>
      <section id="marketplace" aria-labelledby="serviceHeading">
        <div className="sectionHead" id="services"><h2 id="serviceHeading">Explore the marketplace</h2><a href="/directory">All specialties</a></div>
        <div className="gridboard">
          {catalog.filter(s=>s.category).map(s=><a className="item" key={s.slug} href={pathFor(s.slug)}>
            <div className="iconrow"><svg aria-hidden="true" viewBox="0 0 112 104"><path d={icons[s.slug as keyof typeof icons]} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></svg>{s.soon&&<span>Coming soon</span>}</div>
            <h3>{s.title}</h3><p>{s.brief}</p>
          </a>)}
        </div>
      </section>
      <nav className="trade" aria-label="Business and Talent"><strong>For food professionals</strong>
        <a href="/talent">Join Talent</a><a href="/talent/home">Talent Home</a><a href={pathFor('list-services')}>List your services</a><a href={pathFor('find-crew')}>Find crew</a>
      </nav>
      <p className="beta"><b>Early access</b> · We’re welcoming providers. Availability varies by city. Sending a request is free. Confirm service and pricing directly with your provider.</p>
    </main>
    <footer className="wrap"><span>TakeAChefHome.com</span><a href="/how-it-works">How it works</a><a href="/rules">Rules</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></footer>
  </div>
}
