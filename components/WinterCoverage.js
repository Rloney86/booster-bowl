import { SchoolName } from "./SchoolIdentity";
import Link from "next/link";

const dateText = value => new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC", month: "short", day: "numeric", year: "numeric",
}).format(new Date(value + "T00:00:00Z"));

function EventCard({ event }) {
  return <article className="electric-card arena-card">
    <p className="kicker">{event.category} · Published schedule</p>
    <h3>{event.title}</h3>
    <p><time dateTime={event.start}>{dateText(event.start)}</time>{event.end !== event.start && <> – <time dateTime={event.end}>{dateText(event.end)}</time></>}</p>
    <p>{event.venue}</p>
    {event.note && <p>{event.note}</p>}
    <a href={event.source} target="_blank" rel="noreferrer">Verify event details ↗</a>
  </article>;
}

function ResultCard({ result }) {
  return <article className="electric-card arena-card winter-result">
    <p className="kicker">{result.division} · {dateText(result.date)} · Final</p>
    <h3>{result.title}</h3>
    <p>{result.event} · Leading finishers</p>
    <table className="winter-table">
      <thead><tr><th scope="col">Place</th><th scope="col">Team</th><th scope="col">{result.unit}</th></tr></thead>
      <tbody>{result.rows.map((row, i) => <tr key={i}><td>{row.rank}</td><td><SchoolName name={row.team} compact/></td><td>{row.mark}</td></tr>)}</tbody>
    </table>
    <a href={result.source} target="_blank" rel="noreferrer">Full published results ↗</a>
  </article>;
}

export default function WinterCoverage({ view, schedule, results, hrefFor }) {
  return <>
    {(view === "overview" || view === "schedule") && <section className="winter-section">
      <h2>2026–27 meet schedule</h2>
      <p className="player-note">Selected published dates; not a complete statewide calendar. Confirm changes with the event organizer.</p>
      <div className="arena-grid">{(view === "overview" ? schedule.slice(0, 3) : schedule).map(event => <EventCard key={event.id} event={event} />)}</div>
      {view === "overview" && <Link href={hrefFor("schedule")} shallow className="button secondary">View all {schedule.length} listed events</Link>}
    </section>}
    {(view === "overview" || view === "scores") && <section className="winter-section">
      <h2>Verified results</h2>
      <p className="player-note">Selected team and relay results, not overall season rankings. Full results are linked below.</p>
      <div className="arena-grid">{results.map(result => <ResultCard key={result.id} result={result} />)}</div>
      {!results.length && <p>No verified results published yet.</p>}
    </section>}
  </>;
}
