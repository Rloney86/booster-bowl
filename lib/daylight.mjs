// NOAA-style solar position approximation for Richmond, VA. No location permission.
export function daylight(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  const y=+parts.year,m=+parts.month,d=+parts.day;
  const midnight=Date.UTC(y,m-1,d);
  const day=(midnight-Date.UTC(y,0,1))/86400000+1;
  const gamma=2*Math.PI/365*(day-1), rad=Math.PI/180;
  const eq=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)-.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma));
  const decl=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)-.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
  const angle=Math.acos(Math.cos(90.833*rad)/(Math.cos(37.54*rad)*Math.cos(decl))-Math.tan(37.54*rad)*Math.tan(decl))/rad;
  const solarNoon=720-4*(-77.44)-eq;
  const sunrise=Math.round(midnight+(solarNoon-4*angle)*60000), sunset=Math.round(midnight+(solarNoon+4*angle)*60000);
  return {theme:+now>=sunrise&&+now<sunset?'light':'dark',sunrise:new Date(sunrise),sunset:new Date(sunset)};
}
export function selectTheme(preference,now){return preference==='light'||preference==='dark'?preference:daylight(now).theme;}
