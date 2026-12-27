import { SchoolMatchup } from "../components/SchoolIdentity";
import Link from "next/link";
import { useState } from "react";
import results from "../data/football-playoffs-2026.json";
import ArenaNav from "../components/ArenaNav";
const archiveViews=[{id:"scores",label:"Playoff scores"},{id:"picks",label:"Archived picks"},{id:"standings",label:"Leaderboard"}];
export default function FootballArchive(){
  const [classification,setClassification]=useState("all");
  const [round,setRound]=useState("Championship");
  const rows=results.filter(g=>(classification==="all"||g.cls===Number(classification))&&(round==="all"||g.round===round));
  return <main className="container"><section className="electric-card scan-panel dashboard-panel">
    <p className="kicker">2026 FOOTBALL ARCHIVE</p><h1>🏆 Road to the Championship</h1><p>Virginia football season complete. Published playoff results and archived standings.</p>
    <ArenaNav current="scores" items={archiveViews} hrefFor={id=>id==="scores"?"/football":id==="picks"?"/my-picks":"/leaderboard"} /><Link href="/basketball" className="button secondary">Basketball</Link>
    <p>Some regular-season records remain under review. Playoff scores below are published results, not additional pick contests.</p>
    <label>Class <select value={classification} onChange={e=>setClassification(e.target.value)}><option value="all">All classes</option>{[1,2,3,4,5,6].map(c=><option key={c} value={c}>Class {c}</option>)}</select></label>{" "}
    <label>Round <select value={round} onChange={e=>setRound(e.target.value)}>{["Championship","State semifinals","Region finals","Region semifinals","First round","all"].map(r=><option key={r} value={r}>{r==="all"?"All rounds":r}</option>)}</select></label>
    <p><a href="https://highschoolfootballamerica.com/2026-virginia-high-school-football-playoff-scores-from-every-round/" target="_blank" rel="noreferrer">Published playoff scores</a> • <a href="https://www.vhsl.org/football/" target="_blank" rel="noreferrer">VHSL football</a></p>
  </section><section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:12,marginTop:16}}>{rows.map((g,i)=><article className="electric-card" key={g.cls+g.round+g.winner+g.opponent+i}><p className="kicker">CLASS {g.cls} • {g.round}</p><SchoolMatchup first={g.winner} second={g.opponent} firstScore={g.winnerScore} secondScore={g.opponentScore}/>{g.round==="Championship"&&<p className="kicker kicker-lime">🏆 {g.winner} • State champion</p>}</article>)}</section></main>;
}
