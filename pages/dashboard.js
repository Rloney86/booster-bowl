import { SchoolName } from "../components/SchoolIdentity";
import Link from "next/link";
import {useEffect,useState} from "react";
import {supabase} from "../lib/supabase";
import {summarizePicks} from "../lib/player-stats.mjs";

const season=2026;
const empty={phase:'loading',profile:null,picks:[],standings:[],rankError:false};
const login=()=>window.dispatchEvent(new CustomEvent('booster-bowl-open-login'));
export default function PlayerDashboard(){
  const [sport,setSport]=useState('boys'),[state,setState]=useState(empty),[revision,setRevision]=useState(0);
  useEffect(()=>{
    let active=true, request=0;
    async function load(){
      const seq=++request;
      if(active)setState(empty);
      try{
        const {data,error}=await supabase.auth.getSession();
        if(error)throw error;
        const user=data?.session?.user;
        if(!active||seq!==request)return;
        if(!user){setState({...empty,phase:'guest'});return;}
        const [profile,standing]=await Promise.all([
          supabase.from('players').select('display_name,booster_name,school_name').eq('user_id',user.id).maybeSingle(),
          supabase.rpc('get_basketball_standings',{p_sport:sport,p_season:season})
        ]);
        if(profile.error)throw profile.error;
        const picks=[];
        for(let offset=0;active&&seq===request;offset+=500){
          const {data,error}=await supabase.from('basketball_picks').select('game_id,selected_side,basketball_games!inner(id,season,sport,tipoff,away_team,home_team,away_score,home_score)').eq('user_id',user.id).eq('basketball_games.season',season).eq('basketball_games.sport',sport).order('game_id').range(offset,offset+499);
          if(error)throw error;
          picks.push(...(data||[])); if((data||[]).length<500)break;
        }
        if(active&&seq===request)setState({phase:'ready',profile:profile.data,picks,standings:standing.data||[],rankError:!!standing.error});
      }catch{if(active&&seq===request)setState({...empty,phase:'error'});}
    }
    load();
    const {data:listener}=supabase.auth.onAuthStateChange((event)=>{if(event==='SIGNED_IN'||event==='SIGNED_OUT'){++request;setState(empty);setTimeout(()=>{if(active)load()},0);}});
    return()=>{active=false;listener.subscription.unsubscribe()};
  },[sport,revision]);
  const stats=summarizePicks(state.picks);
  const mine=state.standings.find(r=>r.is_me);
  const rank=mine&&Number(mine.graded)>0?1+state.standings.filter(r=>Number(r.graded)>0&&(Number(r.correct)>Number(mine.correct)||(Number(r.correct)===Number(mine.correct)&&Number(r.graded)<Number(mine.graded)))).length:null;
  return <main className="container player-command">
    <section className="electric-card scan-panel player-hero">
      <h1 className="h1">My Account</h1>
      <p>{state.profile?.display_name?`Welcome back, ${state.profile.display_name}.`:'Manage your picks and track your performance.'}</p>
      {state.profile?.booster_name&&<p>Supporting <strong>{state.profile.booster_name}</strong>{state.profile.school_name?` · ${state.profile.school_name}`:''}</p>}
      <div className="player-actions"><Link href={`/basketball?sport=${sport}&view=picks`} className="button">Make Picks</Link><Link href="/my-picks" className="button secondary">Football History</Link><Link href="/booster?next=basketball" className="button secondary">Choose Booster</Link><button className="button secondary" onClick={login}>{state.phase==='guest'?'Login':'Account settings'}</button></div>
    </section>
    <div className="player-actions" aria-label="Basketball division"><button className="button secondary" aria-pressed={sport==='boys'} onClick={()=>setSport('boys')}>Boys</button><button className="button secondary" aria-pressed={sport==='girls'} onClick={()=>setSport('girls')}>Girls</button><button className="button ghost" onClick={()=>setRevision(v=>v+1)}>Refresh</button></div>
    {state.phase==='loading'?<p role="status">Loading your stats…</p>:state.phase==='guest'?<section className="card"><h2>Ready to compete?</h2><p>Sign in to see your personalized record, rank and upcoming picks.</p><button className="button" onClick={login}>Sign in</button></section>:state.phase==='error'?<section className="card" role="alert">Unable to load your stats. Please refresh and try again.</section>:<>
      <section className="player-stat-grid" aria-label="Personal statistics">
        {[["Saved picks",stats.total],["Correct",stats.correct],["Accuracy",stats.graded?`${Math.round(100*stats.correct/stats.graded)}%`:'—'],["Rank",rank?`#${rank}`:'—'],["Correct streak",stats.streak],["Awaiting result",stats.pending]].map(([label,value])=><article className="electric-card player-stat" key={label}><p className="kicker">{label}</p><strong className="neon-number">{value}</strong></article>)}
      </section>
      <p className="player-note">Accuracy and streak use graded picks only. Rank follows correct picks, then fewer graded picks; ungraded players are not ranked.{state.rankError?' Standings temporarily unavailable.':''}</p>
      <section className="card"><h2>Upcoming saved picks</h2>{stats.upcoming.length?stats.upcoming.slice(0,8).map(p=><Pick key={p.game_id} pick={p}/>):<p>No upcoming saved picks in this division. <Link href="/basketball">Make basketball picks.</Link></p>}</section>
      <section className="card"><h2>Recent graded picks</h2>{stats.completed.length?stats.completed.slice(0,8).map(p=><Pick key={p.game_id} pick={p}/>):<p>No graded picks yet. Your results appear after final scores are verified.</p>}</section>
    </>}
  </main>;
}
function Pick({pick}){const g=pick.basketball_games;return <article className="player-pick-row"><div><div className="school-inline-matchup"><SchoolName name={g.away_team} compact/><span aria-hidden="true">vs.</span><SchoolName name={g.home_team} compact/></div><p>{new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(g.tipoff))} ET · Your pick: <SchoolName name={g[pick.selected_side+'_team']} compact/></p></div><strong>{g.away_score==null?'Pending':`${g.away_score}–${g.home_score} · ${pick.correct?'Correct':'Incorrect'}`}</strong></article>}
