export function summarizePicks(picks,now=Date.now()){
  const rows=picks.filter(p=>p.basketball_games);
  const completed=rows.filter(p=>p.basketball_games.away_score!=null&&p.basketball_games.home_score!=null).map(p=>{const g=p.basketball_games;return {...p,correct:p.selected_side==='away'?g.away_score>g.home_score:g.home_score>g.away_score}}).sort((a,b)=>Date.parse(b.basketball_games.tipoff)-Date.parse(a.basketball_games.tipoff)||Number(b.game_id)-Number(a.game_id));
  const upcoming=rows.filter(p=>p.basketball_games.away_score==null&&Date.parse(p.basketball_games.tipoff)>now).sort((a,b)=>Date.parse(a.basketball_games.tipoff)-Date.parse(b.basketball_games.tipoff));
  let streak=0;for(const p of completed){if(!p.correct)break;streak++;}
  return {total:rows.length,graded:completed.length,correct:completed.filter(p=>p.correct).length,streak,pending:rows.length-completed.length,upcoming,completed};
}
