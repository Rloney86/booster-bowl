import { SchoolMatchup } from "./SchoolIdentity";
import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";

export default function BasketballResultReview(){
 const [items,setItems]=useState([]),[filter,setFilter]=useState("pending"),[sport,setSport]=useState("all"),[revision,setRevision]=useState(0);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(null),[error,setError]=useState(""),[message,setMessage]=useState("");
 useEffect(()=>{
  let alive=true;
  async function load(){
   setLoading(true);setError("");
   let q=supabase.from("basketball_result_review").select("id,game_id,sport,game_date,away_team,home_team,away_score,home_score,source_url,evidence_note,created_at,status,reviewed_at,review_note").order("created_at",{ascending:false}).limit(100);
   if(filter!=="all")q=q.eq("status",filter);
   if(sport!=="all")q=q.eq("sport",sport);
   const {data,error}=await q;
   if(alive){setLoading(false);if(error){setError("Unable to load review queue: "+error.message);setItems([]);}else setItems(data||[]);}
  }
  load();return()=>{alive=false;};
 },[filter,sport,revision]);
 async function review(c,action){
  if(busy)return;
  const result=c.away_team+" "+c.away_score+" – "+c.home_score+" "+c.home_team;
  let note=null;
  if(action==="approve"){
   if(!window.confirm("Publish verified final and grade predictions?\n"+result+"\n"+c.source_url))return;
  }else{
   note=window.prompt("Reason for rejecting "+result+" (required, up to 500 characters):");
   if(!note?.trim()||note.length>500)return;
  }
  setBusy(c.id);setError("");setMessage("");
  try{
   const {data,error}=await supabase.rpc("admin_review_basketball_result",{p_id:c.id,p_action:action,p_note:note});
   if(error)throw error;
   if(data!==(action==="approve"?"approved":"rejected"))throw new Error("Review not confirmed; refresh before retrying.");
   setMessage(action==="approve"?"Final published. Predictions will reflect the verified score.":"Candidate rejected. Public scores unchanged.");
   setRevision(n=>n+1);
  }catch(e){setError(e.message||"Review failed.");}finally{setBusy(null);}
 }
 return <section className="electric-card arena-card" aria-label="Basketball result review">
  <p className="kicker">RESULTS INTELLIGENCE / BASKETBALL</p><h2>Results Review Queue</h2>
  <p>Candidate finals collected by the daily score check. Open the source and confirm the teams, date and final score before approving. Pending and rejected candidates never grade predictions.</p>
  <div className="score-admin-filters">
   <label>Status<select value={filter} disabled={!!busy} onChange={e=>setFilter(e.target.value)}><option value="pending">Awaiting approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All reviews</option></select></label>
   <label>Sport<select value={sport} disabled={!!busy} onChange={e=>setSport(e.target.value)}><option value="all">Boys & girls</option><option value="boys">Boys</option><option value="girls">Girls</option></select></label>
   <button className="button secondary" disabled={loading||!!busy} onClick={()=>setRevision(n=>n+1)}>Refresh queue</button>
  </div>
  {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
  {loading?<p>Loading candidates…</p>:items.length===0&&!error?<p>No matching candidates. Games without verified finals remain pending on the scoreboard.</p>:<div className="arena-grid">{items.map(c=><article className="electric-card arena-card" key={c.id}>
   <p className="kicker">{c.sport==="boys"?"Boys":"Girls"} · {c.game_date} · {c.status} · Game {c.game_id}</p>
   <SchoolMatchup first={c.away_team} second={c.home_team} firstScore={c.away_score} secondScore={c.home_score}/>
   <p>{c.evidence_note}</p><a href={c.source_url} target="_blank" rel="noreferrer">Open published result ↗</a>
   {c.review_note&&<p>{c.review_note}</p>}
   {c.status==="pending"&&<div className="score-admin-filters"><button className="button" disabled={!!busy} onClick={()=>review(c,"approve")}>{busy===c.id?"Saving…":"Approve & publish"}</button><button className="button secondary" disabled={!!busy} onClick={()=>review(c,"reject")}>Reject</button></div>}
  </article>)}</div>}
 </section>;
}
