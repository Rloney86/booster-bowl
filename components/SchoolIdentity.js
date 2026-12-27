import { useState } from "react";
import logos from "../data/school-logos.json";
import { schoolLogo, schoolInitials } from "../lib/school-identity.mjs";

// Decorative mark; the adjacent visible school name is the accessible label.
export function SchoolName({ name, compact = false }) {
  const label = String(name ?? "").trim() || "Unknown school";
  const logo = schoolLogo(logos, label);
  const [failedUrl, setFailedUrl] = useState(null);
  const url = logo?.image;
  const showImage = url && failedUrl !== url;
  return <span className={"school-name" + (compact ? " school-name-compact" : "")}>
    <span className={"school-mark" + (!showImage ? " school-mark-fallback" : "")} aria-hidden="true">
      {showImage ? <img key={url} src={url} alt="" width={36} height={36} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} /> :
        <span title="School logo unavailable">{schoolInitials(label)}</span>}
    </span>
    <span className="school-name-label">{label}</span>
  </span>;
}

export function SchoolMatchup({ first, second, firstScore, secondScore }) {
  const final = firstScore != null && secondScore != null;
  return <div className="school-matchup" role="group" aria-label={final ? "Final score" : "Matchup"}>
    <div className="school-matchup-row"><SchoolName name={first} />{final && <strong className={"school-matchup-score" + (firstScore > secondScore ? " school-matchup-winner" : "")}>{firstScore}</strong>}</div>
    <div className="school-matchup-row"><SchoolName name={second} />{final && <strong className={"school-matchup-score" + (secondScore > firstScore ? " school-matchup-winner" : "")}>{secondScore}</strong>}</div>
  </div>;
}
