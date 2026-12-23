import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import games from "../data/winter-2026-27.json";

export default function Basketball() {
  const [sport,setSport]=useState("boys");
  const [school,setSchool]=useState("");
  const [showPast,setShowPast]=useState(false);
  const [today,setToday]=useState("2026-12-23");
  useEffect(()=>{setToday(new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()));},[]);
  // The schedule is a dated snapshot; no live or final score is inferred.
  // Use the Eastern date once the browser has mounted.
  const teams=useMemo(()=>[...new Set(games.filter(g=>g.sport===sport).flatMap(g=>[g.home,g.away]))].sort(),[sport]);
  const rows=games.filter(g=>g.sport===sport && (!school||g.home===school||g.away===school) && (showPast||g.date>=today));
  return <main className="container">
    <section className="electric-card dashboard-panel scan-panel"><p className="kicker">2026–27 WINTER SEASON</p><h1>🏀 Booster Bowl Basketball</h1><p>Varsity schedule preview • Boys and girls</p><p>Coverage starts with John Marshall, Varina, Highland Springs, Glen Allen and Maury. Times are Eastern and subject to change. Source schedules checked December 23, 2026. Picks are not yet open.</p>
      <div style={{display:"flex",gap:12,flexWrap:"wrap"}}><button className="button" aria-pressed={sport==="boys"} onClick={()=>{setSport("boys");setSchool("");}}>Boys</button><button className="button" aria-pressed={sport==="girls"} onClick={()=>{setSport("girls");setSchool("");}}>Girls</button><Link className="button secondary" href="/football">Football archive</Link></div>
      <label style={{display:"block",marginTop:16}}>School <select style={{maxWidth:"100%",marginLeft:8}} value={school} onChange={e=>setSchool(e.target.value)}><option value="">All covered schools</option>{teams.map(t=><option key={t}>{t}</option>)}</select></label>
      <label style={{display:"block",marginTop:8}}><input type="checkbox" checked={showPast} onChange={e=>setShowPast(e.target.checked)}/> Include earlier schedule dates</label>
      <p className="kicker">{rows.length} listed matchups</p>
    </section>
    <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:12,marginTop:16}}>{rows.map(g=><article key={g.date+g.away+g.home} className="electric-card"><p className="kicker">{g.date} • {g.time} ET</p><h3>{g.away} <span style={{opacity:.65}}>vs.</span> {g.home}</h3><a href={g.sources[0]} target="_blank" rel="noreferrer">Verify schedule</a></article>)}</section>
    {!rows.length&&<p>No listed matchups for this selection.</p>}
  </main>
}
