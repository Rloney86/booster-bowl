import Link from "next/link";

export const ARENA_VIEWS = [
  { id: "overview", label: "Overview" },
  { id: "schedule", label: "Schedule" },
  { id: "scores", label: "Scores" },
  { id: "picks", label: "Predictions" },
  { id: "standings", label: "Leaderboard" },
];

export function arenaView(value) {
  return ARENA_VIEWS.some(item => item.id === value) ? value : "overview";
}

export default function ArenaNav({ current, hrefFor, items = ARENA_VIEWS }) {
  return <nav className="arena-nav" aria-label="Sport arena navigation">
    {items.map(item => <Link key={item.id} href={hrefFor(item.id)}
      shallow aria-current={current === item.id ? "page" : undefined}
      className="arena-nav-link">{item.label}</Link>)}
  </nav>;
}
