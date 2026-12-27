// School names remain exactly as stored in games/picks. Only artwork lookup is normalized.
const normalize = value => String(value ?? "").trim().toLowerCase()
  .replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ");

const aliases = {
  "thomas jefferson-richmond": "Thomas Jefferson",
  "thomas jefferson (richmond)": "Thomas Jefferson",
  "thomas jefferson richmond": "Thomas Jefferson",
  "richmond high school for the arts": "Richmond HS for the Arts",
  "james river midlothian": "James River (Midlothian)",
  "james river-midlothian": "James River (Midlothian)",
  "james river buchanan": "James River (Buchanan)",
  "james river-buchanan": "James River (Buchanan)",
  "freeman": "Douglas S. Freeman",
  "douglas freeman": "Douglas S. Freeman",
  "godwin": "Mills E. Godwin",
  "mills godwin": "Mills E. Godwin",
  "jr tucker": "J.R. Tucker",
  "j. r. tucker": "J.R. Tucker",
  "lc bird": "L.C. Bird",
  "l. c. bird": "L.C. Bird",
  "patrick henry ashland": "Patrick Henry (Ashland)",
  "patrick henry-ashland": "Patrick Henry (Ashland)",
};

export function schoolLogo(registry, school) {
  const key = normalize(school);
  // Bare James River/Patrick Henry/Salem etc. are not guessed across cities.
  const canonical = aliases[key] || Object.keys(registry).find(name => normalize(name) === key);
  return canonical && Object.prototype.hasOwnProperty.call(registry, canonical)
    ? registry[canonical] : null;
}

export function schoolInitials(school) {
  const text = String(school ?? "").replace(/\b(high school|hs)\b/gi, "").trim();
  const words = text.match(/[\p{L}\p{N}]+/gu) || [];
  if (!words.length) return "?";
  return (words.length === 1 ? words[0].slice(0, 2) :
    words.filter(w => !["of", "the", "for", "and"].includes(w.toLowerCase())).slice(0, 3).map(w => w[0]).join(""))
    .toUpperCase() || "?";
}
