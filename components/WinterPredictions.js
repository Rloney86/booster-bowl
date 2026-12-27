import { SchoolName } from "./SchoolIdentity";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const login = () => window.dispatchEvent(new CustomEvent("booster-bowl-open-login"));
const date = value => new Intl.DateTimeFormat("en-US", { timeZone:"America/New_York", month:"short", day:"numeric", year:"numeric", hour:"numeric", minute:"2-digit", timeZoneName:"short" }).format(new Date(value));
const storage = key => { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; } };

export default function WinterPredictions({ sport, view, hrefFor }) {
  const [contests,setContests] = useState([]);
  const [picks,setPicks] = useState({});
  const [user,setUser] = useState(null);
  const [profile,setProfile] = useState(null);
  const [standings,setStandings] = useState([]);
  const [ready,setReady] = useState(false);
  const [accountReady,setAccountReady] = useState(false);
  const [clock,setClock] = useState(0);
  const [error,setError] = useState("");
  const [accountError,setAccountError] = useState("");
  const [standingsError,setStandingsError] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(null);
  const [revision,setRevision] = useState(0);

  useEffect(() => {
    let alive=true;
    const tick=()=>setClock(Date.now()); tick();
    const timer=setInterval(tick,15000);
    supabase.auth.getSession().then(({data})=>{if(alive)setUser(data?.session?.user||null);});
    const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user||null));
    return ()=>{alive=false; clearInterval(timer); listener.subscription.unsubscribe();};
  },[]);
  useEffect(() => {
    let alive=true;
    async function load() {
      const {data,error}=await supabase.from("winter_contests").select("*").eq("sport",sport).eq("season",2026).order("closes_at").order("id");
      if(!alive)return;
      setReady(true); setError(error?"Unable to load contests. Please refresh.":"");
      if(!error)setContests(data||[]);
    }
    load(); const timer=setInterval(load,60000);
    return ()=>{alive=false;clearInterval(timer);};
  },[sport,revision]);
  useEffect(() => {
    let alive=true;setPicks({});setProfile(null);setAccountReady(false);setAccountError("");
    if(!user?.id)return;
    Promise.all([supabase.from("players").select("id,display_name,booster_name").eq("user_id",user.id).order("created_at").limit(1).maybeSingle(),
      supabase.from("winter_picks").select("contest_id,selected_choice").eq("user_id",user.id)]).then(([p,s])=>{
      if(!alive)return;
      if(p.error||s.error){setAccountError("Unable to load account or predictions. Please refresh.");return;}
      setProfile(p.data);setPicks(Object.fromEntries((s.data||[]).map(row=>[row.contest_id,row.selected_choice])));setAccountReady(true);
    });
    return ()=>{alive=false;};
  },[user?.id]);
  useEffect(() => {
    let alive=true;setStandings([]);setStandingsError("");
    if(!user?.id||view!=="standings")return;
    async function load(){
      const {data,error}=await supabase.rpc("get_winter_standings",{p_sport:sport,p_season:2026});
      if(alive){setStandingsError(error?"Unable to load standings. Please refresh.":"");if(!error)setStandings(data||[]);}
    }
    load();const timer=setInterval(load,60000);return ()=>{alive=false;clearInterval(timer);};
  },[sport,user?.id,view,revision]);
  const open = contest => !!clock && contest.status==="open" && Date.parse(contest.closes_at)>clock;
  async function save(contest,choice){
    if(!user){login();return;}
    if(!accountReady||busy||!open(contest))return;
    setBusy(contest.id);setMessage("");
    try{
      if(!profile){
        const p=storage("bb_player_profile"),b=storage("bb_selected_booster");
        if(!p?.playerName?.trim()||!b?.name){setMessage("Choose a booster club and save your player name before predicting.");return;}
        const {data,error}=await supabase.from("players").insert({user_id:user.id,display_name:p.playerName.trim(),email:user.email,booster_name:b.name,school_name:b.school||""}).select("id,display_name,booster_name").single();
        if(error)throw error;setProfile(data);
      }
      const {error}=await supabase.rpc("save_winter_pick",{p_contest_id:contest.id,p_choice:choice});
      if(error)throw error;
      setPicks(old=>({...old,[contest.id]:choice}));setMessage("Saved: "+choice);setRevision(n=>n+1);
    }catch(e){setMessage("Prediction not saved. The deadline may have passed; refresh and try again.");setRevision(n=>n+1);}
    finally{setBusy(null);}
  }
  if(view==="overview")return <div className="arena-grid">
    <article className="electric-card arena-card"><p className="kicker">FREE PREDICTIONS</p><h2>Pick your winner</h2><p>{ready&&!error?contests.filter(open).length+" open contests.":"Free team-winner predictions."}</p><Link className="button" href={hrefFor("picks")} shallow>Make predictions</Link></article>
    <article className="electric-card arena-card"><p className="kicker">STANDINGS</p><h2>Leaderboard</h2><p>One point for each correct prediction after official results are verified.</p><Link className="button secondary" href={hrefFor("standings")} shallow>View leaderboard</Link></article>
  </div>;
  if(view==="standings"){
    const clubs=Object.values(standings.reduce((groups,r)=>{
      const group=groups[r.booster_name]||(groups[r.booster_name]={name:r.booster_name,correct:0,graded:0});
      group.correct+=Number(r.correct);group.graded+=Number(r.graded);return groups;
    },Object.create(null))).sort((a,b)=>b.correct-a.correct||a.graded-b.graded||a.name.localeCompare(b.name));
    return <section className="electric-card winter-section"><h2>Winter sport leaderboard</h2><p>Correct picks earn one point. Only verified final contests count; tied or cancelled contests can be voided.</p>
      {!user?<button className="button" onClick={login}>Login to view standings</button>:standingsError?<p role="alert">{standingsError}</p>:!standings.length?<p>No graded predictions yet. Standings appear after verified results.</p>:<>
        <h3>Players</h3><table className="winter-table"><thead><tr><th>Player</th><th>Correct</th><th>Graded</th></tr></thead><tbody>{standings.map((r,i)=><tr key={i}><td>{r.display_name}{r.is_me?" (You)":""}<br/><small>{r.booster_name}</small></td><td>{r.correct}</td><td>{r.graded}</td></tr>)}</tbody></table>
        <h3>Booster clubs</h3><table className="winter-table"><thead><tr><th>Club</th><th>Correct</th><th>Graded</th></tr></thead><tbody>{clubs.map(r=><tr key={r.name}><td>{r.name}</td><td>{r.correct}</td><td>{r.graded}</td></tr>)}</tbody></table>
      </>}
    </section>;
  }
  return <section className="winter-section"><h2>Free predictions</h2><p className="player-note">Choose a team before the event-day deadline (midnight Eastern). One point per correct pick. Entry lists can change; “Another team” covers a winner outside the listed choices. No payment or prizes.</p>
    {!user?<button className="button" onClick={login}>Login to pick</button>:!profile&&<Link href="/booster" className="button secondary">Choose a booster club</Link>}
    <p role="status">{message}</p>{(error||accountError)&&<p role="alert">{error||accountError}</p>}
    {!ready?<p>Loading contests…</p>:!contests.length&&!error?<p>No contests currently listed.</p>:null}
    <div className="arena-grid">{contests.map(c=>{const chosen=picks[c.id],isOpen=open(c);return <article key={c.id} className="electric-card arena-card">
      <p className="kicker">{c.division} · {c.status==="final"?"FINAL":c.status==="void"?"VOID":isOpen?"OPEN":"LOCKED"}</p>
      <h3>{c.title}</h3><p>Closes {date(c.closes_at)}</p>
      {isOpen&&<div className="winter-pick-options">{c.choices.map(choice=><button key={choice} className="button secondary" aria-pressed={chosen===choice} disabled={!!busy||!!user&&!accountReady} onClick={()=>save(c,choice)}>{choice==="Another team"?choice:<SchoolName name={choice} compact/>}{chosen===choice?" ✓":""}</button>)}</div>}
      {chosen&&<p>Your pick: <strong>{chosen==="Another team"?chosen:<SchoolName name={chosen} compact/>}</strong>{c.status==="final"?(chosen===c.winner_choice?" · Correct":" · Incorrect"):""}</p>}
      {c.status==="final"&&<p>Verified winning choice: <strong>{(c.actual_winner||c.winner_choice)==="Another team"?"Another team":<SchoolName name={c.actual_winner||c.winner_choice} compact/>}</strong>{c.winner_choice==="Another team"?" (Another team)":""}</p>}
      {c.status==="void"&&<p>Contest voided; no points awarded.{c.result_note?" "+c.result_note:""}</p>}
      <a href={c.source_url} target="_blank" rel="noreferrer">Verify listed event / entries ↗</a>
      {c.result_url&&<a href={c.result_url} target="_blank" rel="noreferrer">Published result ↗</a>}
    </article>;})}</div>
  </section>;
}
