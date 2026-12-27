import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { schoolLogo, schoolInitials } from "../lib/school-identity.mjs";
const logos=JSON.parse(readFileSync(new URL("../data/school-logos.json",import.meta.url),"utf8"));
test("registry contains usable image and source URLs",()=>{
  for(const [school,entry] of Object.entries(logos)){
    assert.ok(school.trim()); assert.equal(new URL(entry.image).protocol,"https:"); assert.equal(new URL(entry.source).protocol,"https:");
  }
});
test("known school aliases and distinct same-name schools",()=>{
  assert.equal(schoolLogo(logos,"Thomas Jefferson–Richmond"),logos["Thomas Jefferson"]);
  assert.equal(schoolLogo(logos,"Thomas Jefferson S&T"),logos["Thomas Jefferson S&T"]);
  assert.equal(schoolLogo(logos,"James River Midlothian"),logos["James River (Midlothian)"]);
  assert.notEqual(schoolLogo(logos,"James River (Midlothian)"),schoolLogo(logos,"James River (Buchanan)"));
  assert.equal(schoolLogo(logos,"James River"),null);
  assert.equal(schoolLogo(logos,"Patrick Henry"),null);
  assert.equal(schoolLogo(logos,"Salem"),null);
  assert.equal(schoolLogo(logos,"Salem (Virginia Beach)"),null);
});
test("unknown schools and initial badges",()=>{
  assert.equal(schoolLogo(logos,"Unknown School"),null);
  assert.equal(schoolInitials("John Marshall"),"JM");
  assert.equal(schoolInitials("James River (Buchanan)"),"JRB");
  assert.equal(schoolInitials(""),"?");
  assert.equal(schoolLogo(logos,"  Huguenot "),logos["Huguenot"]);
});
