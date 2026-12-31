import Link from "next/link";
import CommunityFeed from "../components/CommunityFeed";

export default function CommunityPage() {
  return (
    <main className="container community-hub">
      <section className="card community-standings">
        <h1>Community</h1>
        <h2>Leaderboard</h2>
        <nav className="community-leaderboard-links" aria-label="Leaderboards by sport">
          <Link href="/basketball?sport=boys&view=standings" className="button secondary">Boys basketball</Link>
          <Link href="/basketball?sport=girls&view=standings" className="button secondary">Girls basketball</Link>
          <Link href="/leaderboard" className="button secondary">Football</Link>
        </nav>
      </section>
      <CommunityFeed />
    </main>
  );
}
