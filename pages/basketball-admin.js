import { SchoolName } from "../components/SchoolIdentity";
import Link from "next/link";
import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";
import styles from "../styles/Basketball.module.css";

export default function BasketballAdmin(){
  const [allowed,setAllowed]=useState(null),[games,setGames]=useState([]),[sport,setSport]=useState("boys");
  const [scores,setScores]=useState({}),[busy,setBusy]=useState(null),[message,setMessage]=useState("");
  const [bulk,setBulk]=useState("");
  const [user,setUser]=useState(null),[version,setVersion]=useState(0);
  useEffect(()=>{
    let alive=true;
    supabase.auth.getSession().then(({data})=>{if(alive)setUser(data?.session?.user||null);});
    const {data:listener}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user||null));
    return ()=>{alive=false;listener.subscription.unsubscribe();};
  },[]);
  useEffect(()=>{
    let alive=true;setAllowed(null);setGames([]);
    if(!user){setAllowed(false);return;}
    async function load(){
      const auth=await supabase.rpc("admin_is_authorized");
      if(!alive)return;
      setAllowed(auth.data===true&&!auth.error);
      if(auth.data!==true||auth.error)return;
      const {data,error}=await supabase.from("basketball_games").select("*").eq("season",2026).is("away_score",null).lte("tipoff",new Date().toISOString()).order("tipoff",{ascending:false});
      if(alive){setGames(data||[]);if(error)setMessage("Unable to load games.");}
    }
    load();return ()=>{alive=false;};
  },[user?.id,version]);
  function change(id,side,value){setScores(prev=>({...prev,[id]:{...prev[id],[side]:value}}));}
  async function finalize(g){
    const a=scores[g.id]?.away,h=scores[g.id]?.home;
    if(!/^\d+$/.test(a||"")||!/^\d+$/.test(h||"")||Number(a)===Number(h)||Number(a)>2147483647||Number(h)>2147483647){setMessage("Enter two different nonnegative whole-number final scores.");return;}
    if(!window.confirm("Confirm verified final: "+g.away_team+" "+a+" – "+h+" "+g.home_team+"?"))return;
    setBusy(g.id);setMessage("");
    const {data,error}=await supabase.from("basketball_games").update({away_score:Number(a),home_score:Number(h)}).eq("id",g.id).is("away_score",null).select("id");
    setBusy(null);
    if(error||!data?.length){setMessage("Result not saved. Check authorization and game status.");return;}
    setMessage("Final saved. Standings will reflect the result.");setVersion(n=>n+1);
  }
  async function importResults(){
    const lines=bulk.trim().split(/\r?\n/).filter(x=>x.trim());
    if(!lines.length||lines.length>100){setMessage("Enter 1 to 100 results.");return;}
    const results=[];const ids=new Set();
    for(const line of lines){
      const m=line.trim().match(/^(\d+)\s*,\s*(\d+)\s*,\s*(\d+)$/);
      if(!m){setMessage("Use game ID, away score, home score on each line.");return;}
      const [id,away_score,home_score]=m.slice(1).map(Number);
      if(!Number.isSafeInteger(id)||away_score===home_score||away_score>2147483647||home_score>2147483647||ids.has(id)||!games.some(g=>g.id===id)){setMessage("Invalid, duplicate or unavailable game ID: "+id);return;}
      ids.add(id);results.push({id,away_score,home_score});
    }
    const preview=results.map(r=>{const g=games.find(g=>g.id===r.id);return g.away_team+" "+r.away_score+" – "+r.home_score+" "+g.home_team;}).join("\n");
    if(!window.confirm("Confirm "+results.length+" verified finals:\n"+preview))return;
    setBusy("bulk");setMessage("");
    const {data,error}=await supabase.rpc("admin_finalize_basketball_bulk",{p_results:results});
    setBusy(null);
    if(error){setMessage("No results saved: "+error.message);return;}
    setBulk("");setMessage(data+" verified finals saved.");setVersion(n=>n+1);
  }
  return <main className="container"><section className="electric-card"><p className="kicker">ADMIN // BASKETBALL</p><h1>Score Admin</h1><Link className="button secondary" href="/score-admin">All Sports Score Admin</Link><p><Link href="/basketball">Basketball pick arena</Link></p>
    {allowed===null?<p>Checking access…</p>:!allowed?<p>Authorized admin login required. <button className="button" onClick={()=>window.dispatchEvent(new CustomEvent("booster-bowl-open-login"))}>Login</button></p>:<>
      <p>Enter verified final scores only. Saving a final locks that result and grades all saved predictions.</p>
      <div className={styles.controls}>{["boys","girls"].map(s=><button key={s} className="button" aria-pressed={sport===s} onClick={()=>setSport(s)}>{s}</button>)}<button className="button secondary" onClick={()=>setVersion(n=>n+1)}>Refresh</button></div>
      <p><Link href="/score-admin">Open daily results review queue</Link> to approve collected scores with source links.</p><h2>Bulk final scores</h2><p>Paste one verified result per line: game ID, away score, home score. Review the matching teams before saving. All rows are validated together.</p>
      <textarea className={styles.bulk} rows={5} aria-label="Bulk final scores" value={bulk} onChange={e=>setBulk(e.target.value)} placeholder="123, 52, 60"/>
      <button className="button" disabled={!!busy||!bulk.trim()} onClick={importResults}>Review and save finals</button>
      <p role="status">{message}</p></>}
    </section>
    {allowed&&<section className={styles.grid}>{games.filter(g=>g.sport===sport).map(g=><article className="electric-card" key={g.id}><p className="kicker">{g.game_date} • ID {g.id}</p><h3 className="school-inline-matchup"><SchoolName name={g.away_team}/><span>vs.</span><SchoolName name={g.home_team}/></h3><a href={g.source_url} target="_blank" rel="noreferrer">Verify result</a>
      {["away","home"].map(side=><label className={styles.field} key={side}><SchoolName name={g[side+"_team"]} compact/> <input type="number" min="0" step="1" value={scores[g.id]?.[side]||""} onChange={e=>change(g.id,side,e.target.value)}/></label>)}
      <button className="button" disabled={!!busy} onClick={()=>finalize(g)}>Save verified final</button></article>)}
      {!games.some(g=>g.sport===sport)&&<p>No started games awaiting results.</p>}</section>}
  </main>;
}
