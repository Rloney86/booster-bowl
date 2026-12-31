import { SchoolName, SchoolMatchup } from "../components/SchoolIdentity";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import styles from "../styles/Basketball.module.css";
import alignment from "../data/vhsl-alignment-2026.json";
import ArenaNav, { arenaView, ARENA_VIEWS } from "../components/ArenaNav";
import { COVERAGE_AREAS, gameMatchesArea } from "../lib/coverage-areas.mjs";

const SEASON = 2026;
const meta=team=>Object.prototype.hasOwnProperty.call(alignment,team)?alignment[team]:null;
const sortedValues=(teams,key)=>[...new Set(teams.map(t=>meta(t)?.[key]).filter(Boolean))].sort();
const label = date => new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date(date));
const stored = key => { try { return JSON.parse(localStorage.getItem(key)||"null"); } catch { return null; } };
const login = () => window.dispatchEvent(new CustomEvent("booster-bowl-open-login"));

export default function Basketball() {
  const router=useRouter();
  const sport=router.query.sport==="girls"?"girls":"boys";
  const requestedView=arenaView(router.query.view);
  const view=requestedView==="overview"?"picks":requestedView;
  const showStandings=view==="standings";
  const showGames=view!=="standings";
  const showPickControls=view==="picks";
  const [school,setSchool]=useState(""), [past,setPast]=useState(false), [area,setArea]=useState("");
  const [classification,setClassification]=useState(""), [region,setRegion]=useState(""), [district,setDistrict]=useState(""), [mine,setMine]=useState(false), [limit,setLimit]=useState(36);
  const [games,setGames]=useState([]), [user,setUser]=useState(null), [picks,setPicks]=useState({});
  const [profile,setProfile]=useState(null), [standings,setStandings]=useState([]), [ready,setReady]=useState(false);
  const [accountReady,setAccountReady]=useState(false), [busy,setBusy]=useState(null), [message,setMessage]=useState("");
  const [error,setError]=useState(""), [clock,setClock]=useState(0), [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    const tick=()=>setClock(Date.now()); tick();
    const timer=setInterval(tick,15000);
    let alive=true;
    supabase.auth.getSession().then(({data})=>{if(alive)setUser(data?.session?.user||null);});
    const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user||null));
    return ()=>{alive=false;clearInterval(timer);listener.subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    let alive=true;
    async function load(){
      const collected=[];
      for(let offset=0;alive;offset+=500){
        const {data,error}=await supabase.from("basketball_games").select("*").eq("season",SEASON).order("tipoff").order("id").range(offset,offset+499);
        if(!alive)return;
        if(error){setReady(true);setError("Schedule unavailable. Please refresh.");return;}
        collected.push(...(data||[]));
        if((data||[]).length<500)break;
      }
      if(alive){setReady(true);setGames(collected);setError("");}
    }
    load(); const timer=setInterval(load,60000);
    return ()=>{alive=false;clearInterval(timer);};
  },[refresh]);
  useEffect(()=>{
    let alive=true;
    setPicks({});setProfile(null);setAccountReady(false);setMessage("");
    if(!user?.id)return;
    Promise.all([
      supabase.from("players").select("id,display_name,booster_name").eq("user_id",user.id).maybeSingle(),
      supabase.from("basketball_picks").select("game_id,selected_side").eq("user_id",user.id)
    ]).then(([p,s])=>{
      if(!alive)return;
      if(p.error||s.error){setMessage("Unable to load account or picks. Please refresh.");return;}
      setProfile(p.data);setPicks(Object.fromEntries((s.data||[]).map(r=>[r.game_id,r.selected_side])));setAccountReady(true);
    });
    return ()=>{alive=false;};
  },[user?.id]);
  useEffect(()=>{
    let alive=true;setStandings([]);
    if(!user?.id)return;
    async function load(){
      const {data,error}=await supabase.rpc("get_basketball_standings",{p_sport:sport,p_season:SEASON});
      if(alive&&!error)setStandings(data||[]);
    }
    load();const timer=setInterval(load,60000);
    return ()=>{alive=false;clearInterval(timer);};
  },[user?.id,sport,refresh]);
  const areaGames=useMemo(()=>games.filter(g=>g.sport===sport&&gameMatchesArea(g,area,alignment)),[games,sport,area]);
  const teams=useMemo(()=>[...new Set(areaGames.flatMap(g=>[g.home_team,g.away_team]))].sort(),[areaGames]);
  const boosterStandings=Object.values(standings.reduce((groups,r)=>{
    const name=r.booster_name||"Unaffiliated";
    const row=groups[name]||(groups[name]={name,correct:0,graded:0,total:0});
    row.correct+=Number(r.correct);row.graded+=Number(r.graded);row.total+=Number(r.total);
    return groups;
  },Object.create(null))).sort((a,b)=>b.correct-a.correct||a.graded-b.graded||a.name.localeCompare(b.name));
  const isOpen=g=>!!clock&&Date.parse(g.tipoff)>clock&&g.away_score==null;
  const teamMatches=t=>(!school||t===school)&&(!classification||meta(t)?.class===classification)&&(!region||meta(t)?.region===region)&&(!district||meta(t)?.district===district);
  const rows=areaGames.filter(g=>[g.home_team,g.away_team].some(teamMatches)&&(view==="scores"?g.away_score!=null&&g.home_score!=null:view==="schedule"?true:mine?!!picks[g.id]:(past||picks[g.id]||Date.parse(g.tipoff)>clock)));
  const resetFilters=()=>{setArea("");setSchool("");setClassification("");setRegion("");setDistrict("");setMine(false);setPast(false);setLimit(36);};
  useEffect(()=>{resetFilters();},[sport]);
  useEffect(()=>setLimit(36),[sport,view,school,classification,region,district,past,mine,area]);
  async function save(g,side){
    if(!user){login();return;}
    if(!accountReady||busy||!isOpen(g))return;
    setBusy(g.id);setMessage("");
    try{
      if(!profile){
        const saved=stored("bb_player_profile"),booster=stored("bb_selected_booster");
        if(!saved?.playerName?.trim()||!booster?.name){setMessage("Choose a booster club and save your name before picking.");return;}
        const {data,error}=await supabase.from("players").insert({user_id:user.id,display_name:saved.playerName.trim(),email:user.email,booster_name:booster.name,school_name:booster.school||""}).select("id,display_name,booster_name").single();
        if(error)throw error;
        setProfile(data);
      }
      const {error}=await supabase.rpc("save_basketball_pick",{p_game_id:g.id,p_side:side});
      if(error)throw error;
      setPicks(p=>({...p,[g.id]:side}));setMessage("Pick saved: "+(side==="away"?g.away_team:g.home_team));setRefresh(n=>n+1);
    }catch(e){setMessage(e?.message?.includes("locked")?"Tipoff has passed. Picks are locked.":"Pick was not saved. Please refresh and try again.");}
    finally{setBusy(null);}
  }
  return <main className="container basketball-arena">
    <section className="electric-card dashboard-panel scan-panel basketball-controls">
      <div className={styles.heading}><h1>Basketball</h1><span className={styles.note}>2026–27 varsity</span></div>
      {view==="standings"&&<Link className={styles.communityLink} href="/community">← Community</Link>}
      {view==="standings"&&<nav className="arena-nav" aria-label="Leaderboard sport">
        <Link className="arena-nav-link" href="/leaderboard">Football</Link>
        <Link className="arena-nav-link" href="/basketball?sport=boys&amp;view=standings" aria-current={sport==="boys"?"page":undefined}>Boys&#39; Basketball</Link>
        <Link className="arena-nav-link" href="/basketball?sport=girls&amp;view=standings" aria-current={sport==="girls"?"page":undefined}>Girls&#39; Basketball</Link>
      </nav>}
      {showPickControls&&<p className={styles.note}>Pick before tipoff · 1 point per correct pick</p>}
      {view!=="standings"&&<div className={styles.controls}>{["boys","girls"].map(s=><button key={s} className="button" aria-pressed={sport===s} onClick={()=>{router.push({pathname:"/basketball",query:{sport:s,...(view==="overview"?{}:{view})}},undefined,{shallow:true});}}>{s==="boys"?"Boys":"Girls"}</button>)}{!user&&showPickControls&&<button className="button secondary" onClick={login}>Login to pick</button>}</div>}
      <ArenaNav current={view} items={ARENA_VIEWS.filter(item=>item.id!=="overview").map(item=>item.id==="picks"?{...item,label:"Picks"}:item)} hrefFor={v=>({pathname:"/basketball",query:{sport,...(v==="overview"?{}:{view:v})}})} />
      {showPickControls&&user&&<p className={styles.boosterLine}>{profile?<>Supporting <b>{profile.booster_name||"your school"}</b></>:<Link href="/booster?next=basketball">Choose a booster club</Link>}</p>}
      {showGames&&<>
        <div className={styles.primaryFilters}><label className={styles.field}>Geographic area <select value={area} onChange={e=>{setArea(e.target.value);setSchool("");setClassification("");setRegion("");setDistrict("");}}><option value="">All areas</option>{COVERAGE_AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label><label className={styles.field}>School <select value={school} onChange={e=>setSchool(e.target.value)}><option value="">All covered schools</option>{teams.map(t=><option key={t}>{t}</option>)}</select></label></div>
        <details className={styles.filterDetails}>
          <summary>More filters{classification||region||district||past||mine?" · Active":""}</summary>
          <div className={styles.advancedFilters}><label className={styles.field}>Class <select value={classification} onChange={e=>{setClassification(e.target.value);setRegion("");}}><option value="">All classes</option>{sortedValues(teams,"class").map(c=><option key={c} value={c}>Class {c}</option>)}</select></label><label className={styles.field}>VHSL region <select value={region} onChange={e=>setRegion(e.target.value)}><option value="">All regions</option>{sortedValues(teams.filter(t=>!classification||meta(t)?.class===classification),"region").map(r=><option key={r}>{r}</option>)}</select></label><label className={styles.field}>District <select value={district} onChange={e=>setDistrict(e.target.value)}><option value="">All districts</option>{sortedValues(teams,"district").map(d=><option key={d}>{d}</option>)}</select></label></div>
          {showPickControls&&<label className={styles.field}><input type="checkbox" checked={past} onChange={e=>setPast(e.target.checked)}/> Include past games</label>}
          {showPickControls&&user&&<label className={styles.field}><input type="checkbox" checked={mine} onChange={e=>setMine(e.target.checked)}/> My saved picks only</label>}
          <button className="button secondary" onClick={resetFilters}>Clear filters</button>
          <details className={styles.coverageDetails}><summary>Coverage &amp; alignment</summary><p className={styles.note}>Coverage includes Virginia geographic markets and DMV matchups. DMV includes NOVA games and Virginia teams playing DC or Maryland opponents; games can appear in multiple area filters. Times are Eastern and subject to change.</p>
      <p className={styles.note}>{rows.length} matching games. Area filters match either participating school. VHSL filters match an individual participating school; unclassified or ambiguous schools remain visible in All areas. <a href="https://www.vhsl.org/alignment/" target="_blank" rel="noreferrer">VHSL alignment source</a>.</p></details>
        </details>
        <div className={styles.gameSummary}><span>{rows.length} matching · {areaGames.filter(isOpen).length} open · {areaGames.filter(g=>picks[g.id]).length} saved</span>{(area||school||classification||region||district||past||mine)&&<button type="button" className={styles.clearLink} onClick={resetFilters}>Reset</button>}</div>
      </>}
      {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
    </section>
    {showStandings&&<section className="electric-card"><h2>{sport==="boys"?"Boys":"Girls"} standings</h2>
      {!user?<p>Sign in to view player standings.</p>:standings.length?<div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Player</th><th>Correct</th><th>Graded</th><th>Picks</th></tr></thead><tbody>{standings.map((r,i)=><tr key={i}><td>{r.display_name}{r.is_me?" (You)":""}<small>{r.booster_name}</small></td><td>{r.correct}</td><td>{r.graded}</td><td>{r.total}</td></tr>)}</tbody></table></div>:<p>Standings appear when picks are saved.</p>}
    </section>}
    {showStandings&&user&&<section className="electric-card"><h2>{sport==="boys"?"Boys":"Girls"} booster club standings</h2>{boosterStandings.length?<div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Booster club</th><th>Correct</th><th>Graded</th><th>Picks</th></tr></thead><tbody>{boosterStandings.map(r=><tr key={r.name}><td>{r.name}</td><td>{r.correct}</td><td>{r.graded}</td><td>{r.total}</td></tr>)}</tbody></table></div>:<p>Club standings appear as players save predictions.</p>}</section>}
    {showGames&&<><h2 className="arena-view-heading">{view==="scores"?"Final scores":view==="schedule"?"Game schedule":view==="picks"?"Make predictions":"Matchups"}</h2><section className={styles.grid}>{(view==="scores"?[...rows].reverse():rows).slice(0,limit).map(g=>{
      const chosen=picks[g.id],final=g.away_score!=null&&g.home_score!=null,winner=!final?null:g.away_score===g.home_score?"tie":g.away_score>g.home_score?"away":"home",open=isOpen(g);
      return <article key={g.id} className="electric-card"><p className="kicker">{label(g.tipoff)} • {winner?"FINAL":open?"OPEN":"LOCKED"}</p>
        <SchoolMatchup first={g.away_team} second={g.home_team} firstScore={g.away_score} secondScore={g.home_score}/>
        <details className={styles.matchupDetails}><summary>Game details</summary><p className={styles.note}>{[g.away_team,g.home_team].map(team=>{const info=meta(team);return info?team+": "+info.region+" · "+info.district:null;}).filter(Boolean).join(" / ")}</p><a href={g.source_url} target="_blank" rel="noreferrer">{winner?"Verify result":"Verify schedule"}</a></details>
        {showPickControls&&<><div className={styles.choices}>{["away","home"].map(side=><button key={side} className="button" aria-pressed={chosen===side} disabled={!open||!!busy||!!user&&!accountReady} onClick={()=>save(g,side)}><SchoolName name={side==="away"?g.away_team:g.home_team} compact/>{chosen===side?" ✓":""}</button>)}</div>
        <p className={styles.note}>{chosen?"Your pick: "+(chosen==="away"?g.away_team:g.home_team)+(winner?winner==="tie"?" • Tied result":chosen===winner?" • Correct":" • Incorrect":" • Saved"):winner?"No pick saved":open?"Select your winner":"Awaiting verified result"}</p></>}
        </article>;
    })}</section>
    {rows.length>limit&&<button className="button" onClick={()=>setLimit(n=>n+36)}>Show more games ({Math.min(limit,rows.length)} of {rows.length})</button>}
    {!ready?<p>Loading basketball schedule…</p>:!rows.length&&!error?<p>{view==="scores"?"No verified final scores for this selection.":"No listed matchups for this selection."}</p>:null}</>}
  </main>;
}
