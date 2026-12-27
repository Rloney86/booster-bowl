import { SchoolName } from "../components/SchoolIdentity";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { CURRENT_WEEK } from "../lib/config";
import { resolveActiveWeek } from "../lib/activeWeek";
import { parseBulkResults } from "../lib/bulkResults";

const SEASON = 2026;

export default function AdminScores() {
  const [user, setUser] = useState(null);
  const [authorized, setAuthorized] = useState(null);
  const [activeWeek, setActiveWeek] = useState(CURRENT_WEEK);
  const [selectedWeek, setSelectedWeek] = useState(CURRENT_WEEK);
  const [games, setGames] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [savingAction, setSavingAction] = useState("");
  const [message, setMessage] = useState("");
  const [bulkText, setBulkText] = useState("");
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkSelected, setBulkSelected] = useState({});
  const [bulkSaving, setBulkSaving] = useState(false);

  async function loadGames(week = selectedWeek) {
    setLoading(true);
    setMessage("");
    setBulkText("");
    setBulkRows([]);
    setBulkSelected({});
    const { data, error } = await supabase.from("games").select("id,away_team,home_team,away_score,home_score,winner,is_final,kickoff_at,season,week,sync_status").eq("season", SEASON).eq("week", week).or("sync_status.is.null,sync_status.eq.scheduled").order("id");
    if (error) { setMessage("Could not load games: " + error.message); setLoading(false); return; }
    setGames(data || []);
    const next = {};
    (data || []).forEach((g) => { next[g.id] = { away: g.away_score ?? "", home: g.home_score ?? "" }; });
    setDrafts(next);
    setLoading(false);
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      const [{ data }, week] = await Promise.all([supabase.auth.getUser(), resolveActiveWeek()]);
      if (!alive) return;
      const signedInUser = data?.user || null;
      setUser(signedInUser);
      setActiveWeek(week);
      if (!signedInUser) {
        setAuthorized(false);
        setLoading(false);
        setMessage("Sign in with the authorized admin account to manage results.");
        return;
      }
      const { data: hasAccess, error: accessError } = await supabase.rpc("admin_is_authorized");
      if (!alive) return;
      if (accessError || hasAccess !== true) {
        setAuthorized(false);
        setLoading(false);
        setMessage(accessError ? "Could not verify admin access: " + accessError.message : "This account does not have score-admin access.");
        return;
      }
      setAuthorized(true);
      const scoringWeek = Math.max(1, week - 1);
      setSelectedWeek(scoringWeek);
      await loadGames(scoringWeek);
    })();
    return () => { alive = false; };
  }, []);

  const completed = useMemo(() => games.filter((g) => g.is_final).length, [games]);
  const bulkApproved = useMemo(() => bulkRows.filter((row) => row.status === "ready" && bulkSelected[row.lineNumber]), [bulkRows, bulkSelected]);
  const bulkSummary = useMemo(() => bulkRows.reduce((summary, row) => {
    summary[row.status] = (summary[row.status] || 0) + 1;
    return summary;
  }, {}), [bulkRows]);

  function setScore(id, side, value) {
    if (value !== "" && !/^\d+$/.test(value)) return;
    setDrafts((current) => ({ ...current, [id]: { ...(current[id] || {}), [side]: value } }));
  }

  function reviewBulkResults() {
    const rows = parseBulkResults(bulkText, games);
    setBulkRows(rows);
    setBulkSelected(Object.fromEntries(rows.filter((row) => row.status === "ready").map((row) => [row.lineNumber, true])));
    if (!rows.length) setMessage("Paste at least one result before reviewing.");
    else setMessage("");
  }

  function toggleBulkLine(lineNumber) {
    setBulkSelected((current) => ({ ...current, [lineNumber]: !current[lineNumber] }));
  }

  async function finalizeBulkResults() {
    if (!user || !authorized) return setMessage("Authorized admin access is required.");
    if (!bulkApproved.length) return setMessage("Select at least one exact-match result to finalize.");
    if (!window.confirm(`Finalize ${bulkApproved.length} reviewed result${bulkApproved.length === 1 ? "" : "s"}? This will grade every related pick immediately. The batch will save completely or not at all.`)) return;
    setBulkSaving(true);
    setMessage("");
    const payload = bulkApproved.map((row) => ({
      game_id: row.game.id,
      away_score: row.awayScore,
      home_score: row.homeScore,
    }));
    const { data, error } = await supabase.rpc("admin_finalize_games_bulk", {
      p_season: SEASON,
      p_week: selectedWeek,
      p_results: payload,
    });
    setBulkSaving(false);
    if (error) return setMessage("No bulk results were saved: " + error.message);
    const savedCount = Array.isArray(data) ? data.length : 0;
    if (savedCount !== payload.length) return setMessage("The database did not confirm the complete batch. Refresh and verify before continuing.");
    await loadGames(selectedWeek);
    setMessage(`✅ ${savedCount} reviewed result${savedCount === 1 ? "" : "s"} finalized. Picks and leaderboards are updated.`);
  }

  async function saveFinal(game) {
    if (!user) return setMessage("Sign in first. Score updates are protected by Supabase permissions.");
    const draft = drafts[game.id] || {};
    if (draft.away === "" || draft.home === "") return setMessage("Enter both scores before marking a game final.");
    const awayScore = Number(draft.away), homeScore = Number(draft.home);
    if (!Number.isInteger(awayScore) || !Number.isInteger(homeScore) || awayScore < 0 || homeScore < 0) return setMessage("Scores must be whole numbers of 0 or greater.");
    if (awayScore === homeScore) return setMessage("A final football game needs a winner; tied scores cannot be finalized.");
    const winner = awayScore > homeScore ? game.away_team : game.home_team;
    if (!window.confirm(`Finalize ${game.away_team} ${awayScore} — ${game.home_team} ${homeScore}? Winner: ${winner}. This immediately affects leaderboard scoring.`)) return;
    setSavingId(game.id); setSavingAction("finalize"); setMessage("");
    const { data, error } = await supabase.rpc("admin_finalize_game", {
      p_game_id: game.id,
      p_season: SEASON,
      p_week: selectedWeek,
      p_away_score: awayScore,
      p_home_score: homeScore,
    });
    setSavingId(null); setSavingAction("");
    if (error) return setMessage("Score was NOT saved: " + error.message);
    if (!data || data.is_final !== true || Number(data.id) !== Number(game.id)) return setMessage("Score was NOT confirmed by the database. Refresh and verify before continuing.");
    setMessage(`✅ Final saved: ${winner} won ${Math.max(awayScore, homeScore)}–${Math.min(awayScore, homeScore)}. Leaderboard scoring will use this result.`);
    await loadGames(selectedWeek);
  }

  async function reopen(game) {
    if (!user || !authorized) return setMessage("Authorized admin access is required.");
    if (!window.confirm(`Reopen ${game.away_team} at ${game.home_team}? The current score and winner will be cleared so you can enter the corrected result.`)) return;
    setSavingId(game.id);
    setSavingAction("reopen");
    setMessage("");
    const { data, error } = await supabase.rpc("admin_reopen_game", {
      p_game_id: game.id,
      p_season: SEASON,
      p_week: selectedWeek,
    });
    setSavingId(null); setSavingAction("");
    if (error) return setMessage("Game was NOT reopened: " + error.message);
    if (!data || data.is_final !== false || Number(data.id) !== Number(game.id)) return setMessage("The database did not confirm the reopen. Refresh and verify before continuing.");
    setMessage(`✅ Reopened ${game.away_team} at ${game.home_team}. Enter the corrected scores and finalize it again.`);
    await loadGames(selectedWeek);
  }

  async function hideInvalid(game) {
    if (!user || !authorized) return setMessage("Authorized admin access is required.");
    if (!window.confirm(`Hide ${game.away_team} at ${game.home_team} as an invalid matchup? Use this only when the schedule confirms the game does not exist. It will disappear from pick boards and scoring but remain stored for audit safety.`)) return;
    setSavingId(game.id);
    setSavingAction("quarantine");
    setMessage("");
    const { data, error } = await supabase.rpc("admin_quarantine_game", {
      p_game_id: game.id,
      p_season: SEASON,
      p_week: selectedWeek,
    });
    setSavingId(null); setSavingAction("");
    if (error) return setMessage("Game was NOT hidden: " + error.message);
    if (!data || data.sync_status !== "quarantined" || Number(data.id) !== Number(game.id)) return setMessage("The database did not confirm the quarantine. Refresh and verify before continuing.");
    setMessage(`✅ Hidden invalid matchup: ${game.away_team} at ${game.home_team}.`);
    await loadGames(selectedWeek);
  }

  if (authorized !== true) {
    return <main style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <section className="card">
        <h1 style={{ marginTop: 0 }}>🔒 Score Admin</h1>
        <p>{loading ? "Checking admin access..." : message || "Authorized admin access is required."}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link href="/" className="button">Home</Link><Link href="/leaderboard" className="button">Leaderboard</Link></div>
      </section>
    </main>;
  }

  return <main className="admin-obsidian">
    <section className="admin-status-banner">
      <div><span className="kicker">SYSTEM MONITOR / LIVE</span><h1>Booster Bowl Operations</h1></div>
      <div className="admin-operational">ALL CORE SYSTEMS ACTIVE</div>
    </section>
    <section className="admin-metric-grid">
      <article className="admin-metric"><span>DATABASE STATUS</span><strong>ONLINE</strong><small>NOMINAL</small></article>
      <article className="admin-metric"><span>FINAL RESULTS</span><strong>{completed}/{games.length}</strong><small>WEEK {selectedWeek}</small></article>
      <article className="admin-metric"><span>PICK BOARD</span><strong>W{activeWeek}</strong><small>LIVE SYNC</small></article>
    </section>
    <section className="card admin-command-panel">
      <Link href="/score-admin" className="button secondary">All Sports Score Admin</Link><h2>🏈 Score Controls</h2>
      <p>Season {SEASON} — Week {selectedWeek}</p>
      <p style={{ opacity: .8 }}>Pick boards are currently on Week {activeWeek}. Choose the week you need to score below.</p>
      <label style={{ display: "block", marginBottom: 12 }}><b>Scoring week: </b><select value={selectedWeek} onChange={async (e) => { const week = Number(e.target.value); setSelectedWeek(week); await loadGames(week); }} style={{ marginLeft: 8, padding: 8 }}>{Array.from({ length: activeWeek }, (_, i) => activeWeek - i).map((week) => <option key={week} value={week}>Week {week}</option>)}</select></label>
      <p style={{ opacity: .8 }}>Enter both scores, verify them, then finalize. The winner is calculated automatically.</p>
      <p><b>{completed} / {games.length}</b> games final</p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><Link href="/leaderboard" className="button">Leaderboard</Link><button className="button" onClick={() => loadGames(selectedWeek)}>Refresh</button></div>
      {message ? <p style={{ marginTop: 14, padding: 12, border: "1px solid #cbd5e1", borderRadius: 12 }}>{message}</p> : null}
      <details style={{ marginTop: 16 }}>
        <summary style={{ cursor: "pointer", fontWeight: 800 }}>📋 Bulk Results Import</summary>
        <p style={{ opacity: .8 }}>Paste one completed game per line. Accepted format: <b>Away Team, 21, Home Team, 14</b> or <b>Away Team 21 - Home Team 14</b>.</p>
        <textarea value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={"Manchester, 14, Midlothian, 28\nTeam A 7 - Team B 21"} rows={8} style={{ width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 12, border: "1px solid #cbd5e1", fontSize: 15 }} />
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}><button className="button" onClick={reviewBulkResults} disabled={bulkSaving}>Review Matches</button>{bulkRows.length ? <button className="button" onClick={finalizeBulkResults} disabled={bulkSaving || !bulkApproved.length}>{bulkSaving ? "Finalizing..." : `Finalize ${bulkApproved.length} Approved`}</button> : null}</div>
        {bulkRows.length ? <div style={{ marginTop: 12 }}>
          <p><b>{bulkSummary.ready || 0}</b> exact match{(bulkSummary.ready || 0) === 1 ? "" : "es"} ready • <b>{bulkRows.length - (bulkSummary.ready || 0)}</b> blocked/review item{bulkRows.length - (bulkSummary.ready || 0) === 1 ? "" : "s"}</p>
          <div style={{ display: "grid", gap: 8 }}>
            {bulkRows.map((row) => {
              const ready = row.status === "ready";
              const color = ready ? "#0f766e" : row.status === "final" ? "#475569" : "#b45309";
              return <div key={row.lineNumber} style={{ border: `1px solid ${ready ? "#5eead4" : "#fbbf24"}`, borderRadius: 10, padding: 10 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>{ready ? <input type="checkbox" checked={!!bulkSelected[row.lineNumber]} onChange={() => toggleBulkLine(row.lineNumber)} aria-label={`Approve line ${row.lineNumber}`} /> : <span>⚠️</span>}<div><b style={{ color }}>Line {row.lineNumber}: {row.original}</b><div style={{ marginTop: 4 }}>{row.game ? `${row.game.away_team} ${row.awayScore} — ${row.game.home_team} ${row.homeScore}` : row.message}</div><div style={{ fontSize: 13, opacity: .75 }}>{row.message}</div></div></div>
              </div>;
            })}
          </div>
        </div> : null}
      </details>
    </section>
    <div style={{ height: 18 }} />
    {loading ? <section className="card"><p>Loading games...</p></section> : games.map((g, index) => <section className="card admin-game-row" key={g.id} style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 13, opacity: .7 }}>GAME {index + 1} OF {games.length} • ID {g.id}</div>
      <h2 style={{ marginBottom: 8 }} className="school-inline-matchup"><SchoolName name={g.away_team}/><span>at</span><SchoolName name={g.home_team}/></h2>
      {g.is_final ? <p>✅ <b>FINAL:</b> {g.away_team} {g.away_score} — {g.home_team} {g.home_score}<br/>Winner: <b>{g.winner}</b></p> : <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: 10, alignItems: "center" }}>
        <label><b><SchoolName name={g.away_team} compact/></b></label><input inputMode="numeric" value={drafts[g.id]?.away ?? ""} onChange={(e) => setScore(g.id, "away", e.target.value)} placeholder="Score" style={{ padding: 12, width: "100%", boxSizing: "border-box" }}/>
        <label><b><SchoolName name={g.home_team} compact/></b></label><input inputMode="numeric" value={drafts[g.id]?.home ?? ""} onChange={(e) => setScore(g.id, "home", e.target.value)} placeholder="Score" style={{ padding: 12, width: "100%", boxSizing: "border-box" }}/>
      </div>}
      <div style={{ marginTop: 14, display: "flex", gap: 10, flexWrap: "wrap" }}>{g.is_final ? <button className="button" disabled={savingId === g.id} onClick={() => reopen(g)}>{savingId === g.id && savingAction === "reopen" ? "Reopening..." : "Correct / Reopen"}</button> : <><button className="button" disabled={savingId === g.id} onClick={() => saveFinal(g)}>{savingId === g.id && savingAction === "finalize" ? "Saving..." : "Finalize Result"}</button><button className="button secondary" disabled={savingId === g.id} onClick={() => hideInvalid(g)}>{savingId === g.id && savingAction === "quarantine" ? "Hiding..." : "Hide Invalid Game"}</button></>}</div>
    </section>)}
  </main>;
}
