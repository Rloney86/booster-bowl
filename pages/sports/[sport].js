import Link from "next/link";
import { useRouter } from "next/router";
import ArenaNav, { ARENA_VIEWS, arenaView } from "../../components/ArenaNav";
import { SPORTS } from "../../lib/sports";
import WinterCoverage from "../../components/WinterCoverage";
import WinterPredictions from "../../components/WinterPredictions";
import winter from "../../data/winter-sports-2026.json";

export function getStaticPaths() {
  return { paths: SPORTS.filter(s => !s.available).map(s => ({ params: { sport: s.slug } })), fallback: false };
}
export function getStaticProps({ params }) {
  const sport = SPORTS.find(s => s.slug === params.sport && !s.available);
  return sport ? { props: { sport } } : { notFound: true };
}

const sections = {
  schedule: { title: "Upcoming events", icon: "◷", description: "Verified dates, participating schools and venues will appear here." },
  scores: { title: "Scoreboard & results", icon: "▥", description: "Verified game scores or meet and competition results will appear here." },
  picks: { title: "Predictions", icon: "◎", description: "Free predictions will open when eligible, verified contests are configured." },
  standings: { title: "Leaderboard", icon: "🏆", description: "Sport-specific player and booster standings will appear once predictions can be graded." },
};

export default function SportPage({ sport }) {
  const router = useRouter();
  const view = arenaView(router.query.view);
  const hrefFor = id => ({ pathname: "/sports/[sport]", query: { sport: sport.slug, ...(id === "overview" ? {} : { view: id }) } });
  const active = sport.coverage === "schedule-results";
  const schedule = winter.schedule.filter(event => event.sport === sport.slug);
  const results = winter.results.filter(result => result.sport === sport.slug);
  const shown = active ? [] : view === "overview" ? ARENA_VIEWS.filter(item => item.id !== "overview").map(item => item.id) : [view];
  return <main className="container arena-shell">
    <section className="electric-card scan-panel player-hero">
      <p className="kicker">BOOSTER BOWL / SPORTS ARENA</p>
      <h1 className="h1"><span aria-hidden="true">{sport.icon} </span>{sport.label}</h1>
      <p className="lede">{active ? "Winter 2026–27 · Schedule & results" : "Coverage coming soon."}</p>
      <p>{active ? "Selected Virginia high school events and published results. Sources checked December 23, 2026. Selected free team-winner predictions are available." : "No events or results have been published for this sport on Booster Bowl yet. Coverage will be added after verification."}</p>
      <ArenaNav current={view} hrefFor={hrefFor} />
    </section>
    {active && <WinterCoverage view={view} schedule={schedule} results={results} hrefFor={hrefFor} />}
    {active && ["overview","picks","standings"].includes(view) && <WinterPredictions key={sport.slug} sport={sport.slug} view={view} hrefFor={hrefFor} />}
    {!!shown.length && <section className="arena-grid" aria-label={sport.label + " coverage"}>
      {shown.map(id => <article className="electric-card arena-card" key={id}>
        <p className="kicker"><span aria-hidden="true">{sections[id].icon}</span> AWAITING COVERAGE</p>
        <h2>{sections[id].title}</h2>
        <p>{sections[id].description}</p>
        {view === "overview" && <Link className="button secondary" href={hrefFor(id)} shallow>Explore {ARENA_VIEWS.find(item => item.id === id).label}</Link>}
      </article>)}
    </section>}
    <div className="player-actions"><Link href="/basketball?sport=boys" className="button">Explore Basketball</Link><Link href="/football" className="button secondary">Football Results</Link><Link href="/" className="button ghost">Home</Link></div>
  </main>;
}
