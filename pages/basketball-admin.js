import Link from "next/link";
import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";
import styles from "../styles/Basketball.module.css";

export default function BasketballAdmin(){
  const [allowed,setAllowed]=useState(null),[games,setGames]=useState([]),[sport,setSport]=useState("boys");
  const [scores,setScores]=useState({}),[busy,setBusy]=useState(null),[message,setMessage]=useState("");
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
  return <main className="container"><section className="electric-card"><p className="kicker">ADMIN // BASKETBALL</p><h1>Score Admin</h1><Link href="/basketball">Basketball pick arena</Link>
    {allowed===null?<p>Checking access…</p>:!allowed?<p>Authorized admin login required. <button className="button" onClick={()=>window.dispatchEvent(new CustomEvent("booster-bowl-open-login"))}>Login</button></p>:<>
      <p>Enter verified final scores only. Saving a final locks that result and grades all saved predictions.</p>
      <div className={styles.controls}>{["boys","girls"].map(s=><button key={s} className="button" aria-pressed={sport===s} onClick={()=>setSport(s)}>{s}</button>)}<button className="button secondary" onClick={()=>setVersion(n=>n+1)}>Refresh</button></div>
      <p role="status">{message}</p></>}
    </section>
    {allowed&&<section className={styles.grid}>{games.filter(g=>g.sport===sport).map(g=><article className="electric-card" key={g.id}><p className="kicker">{g.game_date}</p><h3>{g.away_team} vs. {g.home_team}</h3><a href={g.source_url} target="_blank" rel="noreferrer">Verify result</a>
      {["away","home"].map(side=><label className={styles.field} key={side}>{g[side+"_team"]} <input type="number" min="0" step="1" value={scores[g.id]?.[side]||""} onChange={e=>change(g.id,side,e.target.value)}/></label>)}
      <button className="button" disabled={!!busy} onClick={()=>finalize(g)}>Save verified final</button></article>)}
      {!games.some(g=>g.sport===sport)&&<p>No started games awaiting results.</p>}</section>}
  </main>;
}
