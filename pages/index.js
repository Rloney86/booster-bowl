import Link from "next/link";
import {useEffect,useState} from "react";
const STORAGE_KEY="bb_selected_booster";
const actions=[
 {title:"Boys' basketball",desc:"Choose winners before tipoff.",label:"Make picks",icon:"🏀",href:"/basketball?sport=boys&view=picks",featured:true},
 {title:"Girls' basketball",desc:"Follow varsity matchups and make picks.",label:"Make picks",icon:"🏀",href:"/basketball?sport=girls&view=picks",featured:true},
 {title:"Boys' scores",desc:"See verified final results.",label:"View scores",icon:"📋",href:"/basketball?sport=boys&view=scores"},
 {title:"Girls' scores",desc:"See verified final results.",label:"View scores",icon:"📋",href:"/basketball?sport=girls&view=scores"},
 {title:"My dashboard",desc:"Your saved picks, accuracy and rank.",label:"View my record",icon:"📊",href:"/dashboard"},
 {title:"Leaderboard",desc:"Compare your picks with other fans.",label:"View standings",icon:"🏆",href:"/leaderboard"},
 {title:"Football archive",desc:"Revisit the 2026 championship results.",label:"View results",icon:"🏈",href:"/football"},
 {title:"Community",desc:"Connect with your school community.",label:"Explore community",icon:"👥",href:"/community"},
];
export default function Home(){
 const [selected,setSelected]=useState(null);
 useEffect(()=>{try{const raw=localStorage.getItem(STORAGE_KEY);if(raw)setSelected(JSON.parse(raw));}catch{}},[]);
 return <main className="container">
  <section className="home-sports-hero">
   <div className="sports-season"><span className="kicker-dot" aria-hidden="true"/> Virginia high school sports · Winter 2026–27</div>
   <h1 className="h1">Booster Bowl</h1>
   <p className="lede">Your school. Your picks. Your bragging rights.</p>
  </section>
  <section aria-labelledby="play-heading">
   <h2 className="sports-section-heading" id="play-heading">Basketball season</h2>
   <div className="sports-action-grid">{actions.slice(0,4).map(a=><ActionCard key={a.href} action={a}/>)}</div>
  </section>
  <section aria-labelledby="fan-heading">
   <h2 className="sports-section-heading" id="fan-heading">Your fan hub</h2>
   <div className="sports-action-grid">{actions.slice(4).map(a=><ActionCard key={a.href} action={a}/>)}</div>
  </section>
  <section className="card sports-booster-card">
   <div><h2>{selected?"Your booster club":"Represent your school"}</h2><p>{selected?selected.name+(selected.school?" · "+selected.school:""):"Choose the school program you support."}</p></div>
   <Link className="button" href="/booster?next=basketball">{selected?"Change booster":"Choose a booster"}</Link>
  </section>
  <footer className="home-footer" style={{marginTop:20}}>Built for schools, families and community pride.</footer>
 </main>;
}
function ActionCard({action:a}){return <Link href={a.href} className={"sports-action-card"+(a.featured?" featured":"")}><span className="sports-card-icon" aria-hidden="true">{a.icon}</span><h3>{a.title}</h3><p>{a.desc}</p><span className="sports-card-link">{a.label} →</span></Link>}
