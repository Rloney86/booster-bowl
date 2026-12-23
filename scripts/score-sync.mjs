// Independent basketball score reconciliation. Node 20+, no extra packages.
// Configure an authorized adapter that returns a JSON array of normalized results:
// season (integer), sport ('boys'/'girls'), game_date (YYYY-MM-DD), away_team,
// home_team (exact Booster Bowl names, mapped using verified school identities),
// away_score, home_score (integers), status:'final', verified:true (only after
// provider confirmation), and a public HTTPS source_url (without query/hash).
// Environment: BB_SCORE_FEED_URL, BB_SCORE_FEED_TOKEN, SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY (server-only), optional BB_SEASON (default 2026).
// `node scripts/score-sync.mjs` previews; `--apply` commits; `--self-test` tests.
// Do not schedule --apply until the provider adapter and coverage are verified.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const key = g => JSON.stringify([g.season, g.sport, g.game_date, g.away_team, g.home_team]);
const validScore = n => Number.isInteger(n) && n >= 0 && n <= 200;
const validSource = s => { try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash; } catch { return false; } };

export function planScores(games, results, now = new Date()) {
  const byKey = new Map(), candidates = new Map(), blocked = new Set(), skipped = [];
  for (const g of games) {
    const k = key(g); const list = byKey.get(k) || []; list.push(g); byKey.set(k, list);
  }
  for (const r of results) {
    if (!r || typeof r !== 'object') { skipped.push('invalid record'); continue; }
    const k = key(r), matches = byKey.get(k) || [];
    if (r.status !== 'final' || r.verified !== true || !['boys','girls'].includes(r.sport) || !validScore(r.away_score) || !validScore(r.home_score) || r.away_score === r.home_score || !validSource(r.source_url)) { blocked.add(k); skipped.push('unverified or invalid result'); continue; }
    if (matches.length !== 1) { skipped.push('unknown or ambiguous matchup'); continue; }
    const g = matches[0];
    if (g.away_score !== null || g.home_score !== null || !Number.isFinite(Date.parse(g.tipoff)) || Date.parse(g.tipoff) > +now) { skipped.push('already final or not started'); continue; }
    const prev = candidates.get(k);
    if (prev && (prev.away_score !== r.away_score || prev.home_score !== r.home_score)) { blocked.add(k); skipped.push('conflicting results'); continue; }
    candidates.set(k, {...g, away_score:r.away_score, home_score:r.home_score, source_url:r.source_url});
  }
  return { updates: [...candidates].filter(([k])=>!blocked.has(k)).map(([,g])=>g), skipped };
}

async function json(url, options = {}) {
  const res = await fetch(url, {...options, redirect:'error',signal:AbortSignal.timeout(20000)});
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export async function run({env=process.env, apply=false}={}) {
  const season = Number(env.BB_SEASON || 2026), now = new Date();
  if (!Number.isInteger(season) || season < 2020 || season > 2100) throw new Error('Invalid season');
  if (!env.BB_SCORE_FEED_URL || !env.BB_SCORE_FEED_TOKEN || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Missing approved feed or server-only database configuration');
  const feed = new URL(env.BB_SCORE_FEED_URL), db = new URL(env.SUPABASE_URL);
  if (feed.protocol !== 'https:' || db.protocol !== 'https:' || feed.username || feed.password) throw new Error('HTTPS endpoints required');
  const endpoint = new URL('/rest/v1/basketball_games', db);
  const headers = {apikey:env.SUPABASE_SERVICE_ROLE_KEY, Authorization:`Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`};
  const result = await json(feed, {headers:{Authorization:`Bearer ${env.BB_SCORE_FEED_TOKEN}`}});
  if (!Array.isArray(result) || result.length > 10000) throw new Error('Invalid normalized feed payload');
  const games=[];
  for(let offset=0;;offset+=500){
    const u=new URL(endpoint); u.search=new URLSearchParams({select:'id,season,sport,game_date,tipoff,away_team,home_team,away_score,home_score',season:`eq.${season}`,order:'id.asc',limit:'500',offset:String(offset)});
    const page=await json(u,{headers}); if (!Array.isArray(page)) throw new Error('Invalid database response');
    games.push(...page); if(page.length<500) break;
  }
  const plan=planScores(games,result,now); let updated=0;
  if(apply) for(const g of plan.updates){
    const u=new URL(endpoint); u.search=new URLSearchParams({id:`eq.${g.id}`,season:`eq.${g.season}`,sport:`eq.${g.sport}`,game_date:`eq.${g.game_date}`,away_team:`eq.${g.away_team}`,home_team:`eq.${g.home_team}`,away_score:'is.null',home_score:'is.null',tipoff:`lte.${now.toISOString()}`,select:'id'});
    const checkedOn=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
    const rows=await json(u,{method:'PATCH',headers:{...headers,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({away_score:g.away_score,home_score:g.home_score,source_url:g.source_url,source_checked_on:checkedOn})});
    if(!Array.isArray(rows)||rows.length>1) throw new Error('Unexpected update response');
    updated+=rows.length;
  }
  return {mode:apply?'apply':'dry-run',eligible:plan.updates.length,updated,skipped:plan.skipped.length};
}

function selfTest(){
  const g={id:1,season:2026,sport:'girls',game_date:'2026-12-22',tipoff:'2026-12-22T22:00:00Z',away_team:'A',home_team:'B',away_score:null,home_score:null};
  const r={...g,status:'final',verified:true,away_score:50,home_score:49,source_url:'https://example.org/result/1'};
  const now=new Date('2026-12-23T12:00:00Z');
  const n=(rows,results)=>planScores(rows,results,now).updates.length;
  assert.equal(n([g],[r]),1); assert.equal(n([g],[r,r]),1);
  for(const invalid of [{sport:'boys'},{game_date:'2026-12-21'},{away_team:'B',home_team:'A'},{status:'live'},{verified:false},{away_score:49},{away_score:-1},{away_score:1.5},{source_url:'http://example.org'},{source_url:'https://example.org/?secret=1'}]) assert.equal(n([g],[{...r,...invalid}]),0);
  assert.equal(n([g],[r,{...r,away_score:51}]),0);
  assert.equal(n([g,{...g,id:2}],[r]),0);
  assert.equal(n([{...g,away_score:60,home_score:40}],[r]),0);
  assert.equal(n([{...g,tipoff:'2026-12-24T00:00:00Z'}],[r]),0);
  console.log('Score reconciliation: 16 assertions passed');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if(process.argv.includes('--self-test')) selfTest();
  else run({apply:process.argv.includes('--apply')}).then(console.log).catch(e=>{console.error(e.message);process.exitCode=1;});
}
