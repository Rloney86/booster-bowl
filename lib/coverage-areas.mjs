// Fan-facing markets, separate from official VHSL competitive alignment.
// Area-code labels represent recognizable geographic markets, not telephone boundaries.
export const COVERAGE_AREAS = [
  {id:"804",label:"804 — Richmond & Central VA"},
  {id:"757",label:"757 — Tidewater / Hampton Roads"},
  {id:"nova",label:"NOVA — Northern Virginia (703/571)"},
  {id:"dmv",label:"DMV — DC, Maryland & NOVA"},
  {id:"434",label:"434 — Charlottesville, Lynchburg & Southside"},
  {id:"540",label:"540 — Shenandoah Valley, Roanoke & Fredericksburg"},
  {id:"276",label:"276 — Southwest Virginia"},
];
const districtGroups = {
  "804":["Capital","Colonial","Dominion","Central","Northern Neck","Tidewater"],
  "757":["Beach","Bay Rivers","Eastern","Eastern Shore","Peninsula","Southeastern","Tri-Rivers"],
  nova:["Patriot","National","Cedar Run","Potomac","Catoctin","Cardinal","Concorde","Dulles","Liberty"],
  "434":["Jefferson","Dogwood","James River","Seminole","Piedmont"],
  "540":["Shenandoah","Pioneer","River Ridge","Northwestern","Valley","Commonwealth","Battlefield","Three Rivers","Bull Run","Blue Ridge"],
  "276":["Mountain 7","Mountain Empire","Cumberland","Hogoheegee","Black Diamond","Southwest"],
};
const schoolGroups = {
  "804":["Goochland","Amelia County","Cumberland","Appomattox Regional","Appomattox Regional Governor's Arts & Tech","Gloucester","New Kent","Caroline","Benedictine","Collegiate","Cristo Rey","Patrick Henry","Saint Gertrude","Steward","Trinity Episcopal"],
  "757":["Nansemond-Suffolk Academy","Norfolk Collegiate"],
  nova:["Brentsville District","Manassas Park","Meridian","Paul VI","Bishop Ireton","Bishop O'Connell","Episcopal","Flint Hill"],
  "434":["Brunswick","Greensville County","William Monroe","St. Anne's-Belfield","The Covenant School"],
  "540":["Louisa County","Orange County","Auburn","Giles"],
  "276":["Bassett","Magna Vista","Martinsville","Carroll County","Patrick County","Marion"],
  dc:["Gonzaga","St. John's","Archbishop Carroll","School Without Walls","Jackson-Reed"],
  md:["Our Lady of Good Counsel","Bishop McNamara","DeMatha","Elizabeth Seton","St. Mary's Ryken","Clinton Grace Christian","St. Andrew's Episcopal"],
};
const indexGroups = groups=>new Map(Object.entries(groups).flatMap(([area,names])=>names.map(name=>[name,area])));
const districts=indexGroups(districtGroups);
const schools=indexGroups(schoolGroups);
const virginia=new Set(COVERAGE_AREAS.filter(a=>a.id!=="dmv").map(a=>a.id));
const interstate=new Set(["dc","md"]);
export function areaOfSchool(team, alignment) {
  return schools.get(team) || districts.get(Object.prototype.hasOwnProperty.call(alignment,team)?alignment[team]?.district:undefined) || null;
}
export function gameMatchesArea(game, area, alignment) {
  if(!area)return true;
  const areas=[game.away_team,game.home_team].map(team=>areaOfSchool(team,alignment));
  if(area==="dmv")return areas.includes("nova") || (areas.some(a=>interstate.has(a)) && areas.some(a=>virginia.has(a)));
  return areas.includes(area);
}
