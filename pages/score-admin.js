import Link from "next/link";
import BasketballResultReview from "../components/BasketballResultReview";
import Head from "next/head";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const sports = [
 {id:"all",label:"All winter sports"},
 {id:"track-and-field",label:"Indoor Track & Field"},
 {id:"wrestling",label:"Wrestling"},
 {id:"swimming",label:"Swimming"},
];
const sportLabel=id=>sports.find(s=>s.id===id)?.label||id;
const formatDate=value=>new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
const login=()=>window.dispatchEvent(new CustomEvent("booster-bowl-open-login"));
const dayInEastern=value=>{const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(value));const part=type=>parts.find(p=>p.type===type)?.value;return [part("year"),part("month"),part("day")].join("-");};
const eventEnded=(contest,clock)=>!!clock && dayInEastern(clock)>dayInEastern(contest.closes_at);
const statusOf=(c,clock)=>c.status==="final"?"Final":c.status==="void"?"Void":eventEnded(c,clock)?"Awaiting results":clock>=Date.parse(c.closes_at)?"Event day / locked":"Upcoming";

function ResultEditor({ contest, clock, busy, onSave }) {
 const [action,setAction]=useState(contest.status==="void"?"void":"final");
 const [winner,setWinner]=useState(contest.winner_choice||"");
 const [actual,setActual]=useState(contest.winner_choice==="Another team"?contest.actual_winner||"":"");
 const [source,setSource]=useState(contest.result_url||"");
 const [note,setNote]=useState("");
 const ended=eventEnded(contest,clock), correction=contest.status!=="open";
 const valid=source.trim().startsWith("https://") && (action==="void" ? !!note.trim() : ended && !!winner && (winner!=="Another team"||!!actual.trim())) && (!correction||!!note.trim());
 return <article className="electric-card arena-card score-admin-result">
  <p className="kicker">{sportLabel(contest.sport)} · {contest.division} · {statusOf(contest,clock)}</p>
  <h3>{contest.title}</h3>
  <p>Pick deadline: {formatDate(contest.closes_at)} · Revision {contest.result_version}</p>
  <a href={contest.source_url} target="_blank" rel="noreferrer">Check event / registered teams ↗</a>
  {contest.status==="final"&&<p>Current winner: <strong>{contest.actual_winner||contest.winner_choice}</strong></p>}
  {contest.result_url&&<a href={contest.result_url} target="_blank" rel="noreferrer">Current result source ↗</a>}
  {contest.result_note&&<p>Last recorded note: {contest.result_note}</p>}
  <details className="score-admin-editor">
   <summary>{correction?"Correct recorded result":"Record result or void contest"}</summary>
   <form onSubmit={e=>{e.preventDefault();if(valid&&!busy)onSave(contest,{action,winner,actual,source,note});}}>
    <label>Action<select value={action} onChange={e=>setAction(e.target.value)}><option value="final">Verified final</option><option value="void">Void — canceled or tied</option></select></label>
    {action==="final"&&<>
     {!ended&&<p className="player-note">Final entry unlocks after the scheduled event day ends (Eastern time). Only void a confirmed cancellation or invalid contest early.</p>}
     <label>Winning prediction option<select value={winner} onChange={e=>setWinner(e.target.value)} required><option value="">Select winner</option>{contest.choices.map(choice=><option key={choice}>{choice}</option>)}</select></label>
     {winner==="Another team"&&<label>Actual winning team<input value={actual} maxLength={200} onChange={e=>setActual(e.target.value)} required/></label>}
    </>}
    <label>Published result / cancellation URL<input type="url" placeholder="https://…" value={source} maxLength={2048} onChange={e=>setSource(e.target.value)} required/></label>
    <label>{correction?"Correction reason":action==="void"?"Cancellation or tie reason":"Result note (optional)"}<textarea rows={2} maxLength={500} value={note} onChange={e=>setNote(e.target.value)} required={correction||action==="void"}/></label>
    <button className="button" disabled={!valid||!!busy}>{busy===contest.id?"Saving…":correction?"Review correction":action==="void"?"Review void":"Review and finalize"}</button>
   </form>
  </details>
 </article>;
}

export default function ScoreAdmin(){
 const [user,setUser]=useState(null),[checked,setChecked]=useState(false),[allowed,setAllowed]=useState(false);
 const [contests,setContests]=useState([]),[sport,setSport]=useState("all"),[filter,setFilter]=useState("all");
 const [clock,setClock]=useState(0),[revision,setRevision]=useState(0),[loading,setLoading]=useState(false);
 const [message,setMessage]=useState(""),[busy,setBusy]=useState(null),[error,setError]=useState("");
 useEffect(()=>{
  let alive=true;
  const tick=()=>setClock(Date.now());tick();const timer=setInterval(tick,15000);
  supabase.auth.getSession().then(({data})=>{if(alive){setUser(data?.session?.user||null);setChecked(true);}});
  const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>{if(alive){setUser(session?.user||null);setChecked(true);}});
  return()=>{alive=false;clearInterval(timer);listener.subscription.unsubscribe();};
 },[]);
 useEffect(()=>{
  let alive=true;setAllowed(false);setContests([]);setError("");
  if(!checked||!user?.id){setLoading(false);return;}
  setLoading(true);
  async function load(){
   const auth=await supabase.rpc("admin_is_authorized");
   if(!alive)return;
   if(auth.error){setError("Could not verify admin access.");setLoading(false);return;}
   if(auth.data!==true){setLoading(false);return;}
   setAllowed(true);
   const {data,error}=await supabase.from("winter_contests").select("*").eq("season",2026).order("closes_at");
   if(!alive)return;
   setLoading(false);if(error)setError("Could not load contests.");else setContests(data||[]);
  }
  load();return()=>{alive=false;};
 },[checked,user?.id,revision]);
 async function save(c,d){
  if(!allowed||busy)return;
  const summary=d.action==="void"?"Void this contest (no prediction points)": "Winner: "+(d.winner==="Another team"?d.actual+" (Another team)":d.winner);
  if(!window.confirm(c.title+" — "+c.division+"\n"+summary+"\nSource: "+d.source+"\nThis changes the leaderboard. Confirm verified information?"))return;
  setBusy(c.id);setMessage("");setError("");
  try{
   const {data,error}=await supabase.rpc("admin_record_winter_result",{p_id:c.id,p_version:c.result_version,p_action:d.action,p_winner:d.action==="final"?d.winner:null,p_actual:d.actual||null,p_source:d.source,p_note:d.note||null});
   if(error)throw error;
   if(!data||data.id!==c.id||data.result_version!==c.result_version+1)throw new Error("Result not confirmed. Refresh before retrying.");
   setContests(old=>old.map(x=>x.id===c.id?data:x));setMessage("Result recorded. Standings are updated from the verified result.");
  }catch(e){setError(e.message||"Result not saved.");}finally{setBusy(null);}
 }
 const shown=contests.filter(c=>(sport==="all"||c.sport===sport)&&(filter==="all"||filter==="awaiting"&&c.status==="open"&&eventEnded(c,clock)||filter==="final"&&c.status==="final"||filter==="void"&&c.status==="void"||filter==="upcoming"&&c.status==="open"&&!eventEnded(c,clock)));
 return <main className="container arena-shell"><Head><title>Score Admin | Booster Bowl</title><meta name="robots" content="noindex,nofollow"/></Head>
  <section className="electric-card scan-panel player-hero">
   <p className="kicker">OPERATIONS / MULTI-SPORT</p><h1 className="h1">Score Admin</h1>
   <p className="lede">Manage verified results, not test scores.</p>
   {!checked||loading&&!allowed?<p>Checking admin access…</p>:!allowed?<><p>{error||"Authorized admin login required."}</p><button className="button" onClick={login}>Login</button></>:<>
    <nav className="arena-nav" aria-label="Score admin navigation"><Link className="arena-nav-link" href="/admin">Football</Link><Link className="arena-nav-link" href="/basketball-admin">Boys & Girls Basketball</Link><Link className="arena-nav-link" href="/score-admin" aria-current="page">Winter Sports</Link></nav>
    <p>Football and basketball retain their existing score-entry tools. Select a winter sport below to grade verified contest results.</p>
    <div className="score-admin-filters"><label>Sport<select value={sport} onChange={e=>setSport(e.target.value)}>{sports.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
    <label>Status<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All contests</option><option value="awaiting">Awaiting results</option><option value="upcoming">Upcoming / event day</option><option value="final">Final</option><option value="void">Void</option></select></label><button className="button secondary" disabled={!!busy||loading} onClick={()=>setRevision(n=>n+1)}>Refresh</button></div>
   </>}
   {message&&<p role="status">{message}</p>}{allowed&&error&&<p role="alert">{error}</p>}
  </section>
  {allowed&&<><BasketballResultReview key={user?.id}/><section className="player-stat-grid">
   {[["Listed",contests.length],["Awaiting results",contests.filter(c=>c.status==="open"&&eventEnded(c,clock)).length],["Final",contests.filter(c=>c.status==="final").length],["Void",contests.filter(c=>c.status==="void").length]].map(([label,n])=><article className="electric-card player-stat" key={label}><span className="kicker">{label}</span><strong className="neon-number">{n}</strong></article>)}
  </section><section className="arena-grid">{shown.map(c=><ResultEditor key={c.id+":"+c.result_version} contest={c} clock={clock} busy={busy} onSave={save}/>)}</section>{!loading&&!shown.length&&<p>No contests match this filter.</p>}</>}
 </main>;
}
