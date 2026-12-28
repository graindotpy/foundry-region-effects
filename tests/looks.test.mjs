import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FILLS, LOOKS, fullLook, readLook, readSettings, suggestLook, trimLook } from "../scripts/looks.mjs";

const lang = JSON.parse(readFileSync(new URL("../lang/en.json", import.meta.url), "utf8"));

test("every look is complete and has a name", () => {
  for ( const [id, look] of Object.entries(LOOKS) ) {
    assert.ok(lang[`GSRE.Look.${id}`], id);
    assert.match(look.colour, /^#[0-9a-f]{6}$/, id);
    assert.ok(FILLS.includes(look.fill), id);
    for ( const key of ["opacity", "recolour", "artAlpha", "haze", "core", "tile", "edge"] ) assert.equal(typeof look[key], "number", `${id} ${key}`);
    assert.ok(look.core > 0 && look.core <= 0.5, id);
  }
});

test("a look can be given as a name or with settings", () => {
  assert.deepEqual(readLook("miasma"), { data: { look: "miasma" }, problems: [] });
  assert.deepEqual(readLook({ look: "miasma", opacity: "0.4", color: "#00FF00", above: true }).data, { look: "miasma", opacity: 0.4, colour: "#00ff00", above: true });
});

test("nothing, an empty object's flag and 'none' are no look", () => {
  for ( const input of [null, undefined, "", "none", { look: "none" }] ) assert.deepEqual(readLook(input), { data: null, problems: [] });
  assert.equal(readLook({}).data, null);
  for ( const saved of [null, {}, { look: "none" }, { look: "custom" }, { look: "gone" }] ) assert.equal(fullLook(saved), null, JSON.stringify(saved));
});

test("mistakes are named", () => {
  assert.match(readLook("miasmaa").problems.join(), /no look called "miasmaa"/);
  assert.match(readLook({ look: "toString" }).problems.join(), /no look called/);
  assert.match(readLook({ look: "fire", opactiy: 1 }).problems.join(), /"opactiy" isn't a setting/);
  assert.match(readLook({ look: "fire", opacity: "lots" }).problems.join(), /"lots" isn't a valid opacity/);
  assert.match(readLook({ look: "fire", colour: "greenish" }).problems.join(), /colour/);
  assert.match(readLook({ look: "custom" }).problems.join(), /needs a file/);
  assert.match(readLook(["fire"]).problems.join(), /a name or an object/);
});

test("numbers stay within what can be drawn", () => {
  assert.equal(readLook({ look: "fire", size: 100 }).data.size, 4);
  assert.equal(readLook({ look: "fire", speed: 0 }).data.speed, 0.1);
  assert.equal(readLook({ look: "fire", intensity: 9 }).data.intensity, 2);
  assert.equal(readLook({ look: "fire", intensity: 0 }).data.intensity, 0);
});

test("a saved look fills in the rest from the look itself", () => {
  const full = fullLook({ look: "miasma", opacity: 0.3, copied: true });
  assert.equal(full.opacity, 0.3);
  assert.equal(full.colour, LOOKS.miasma.colour);
  assert.equal(full.art, LOOKS.miasma.art);
  assert.equal(full.size, 1);
  assert.equal(full.intensity, 1);
  assert.equal(full.above, false);
});

test("another colour repaints art that has its own colours", () => {
  assert.equal(fullLook("fire").recolour, 0);
  assert.equal(fullLook({ look: "fire", colour: "#0000ff" }).recolour, 1);
  assert.equal(fullLook({ look: "fire", colour: LOOKS.fire.colour }).recolour, 0);
});

test("a file of one's own replaces the art, in its own colours", () => {
  const full = fullLook({ file: "art/swamp.webm" });
  assert.deepEqual([full.art, full.recolour, full.haze], ["art/swamp.webm", 0, 0]);
});

test("what a look does in areas that aren't round goes with its own art only", () => {
  assert.equal(fullLook("holy").elsewhere.fill, "tile");
  assert.equal(fullLook({ look: "holy", fill: "drift" }).elsewhere.fill, "drift");
  assert.equal(fullLook({ look: "wind", colour: "#00ff00" }).recolour, 1);
  assert.equal(fullLook({ look: "wind", file: "art/swamp.webm" }).elsewhere, undefined);
  for ( const [id, { elsewhere }] of Object.entries(LOOKS) ) if ( elsewhere ) assert.ok(elsewhere.art ? FILLS.includes(elsewhere.fill) : elsewhere.wind, id);
});

test("a border has a width, an opacity and a colour of its own", () => {
  assert.equal(fullLook("miasma").borderWidth, 0);
  const full = fullLook({ look: "miasma", colour: "#112233", opacity: 0, borderWidth: 0.1 });
  assert.deepEqual([full.opacity, full.borderWidth, full.borderOpacity, full.borderColour], [0, 0.1, 0.9, "#112233"]);
  assert.equal(fullLook({ look: "miasma", borderWidth: 0.1, borderColor: "#FF0000" }).borderColour, "#ff0000");
  assert.equal(readLook({ look: "miasma", borderWidth: 9 }).data.borderWidth, 0.5);
  assert.match(readLook({ look: "miasma", borderColour: "#ff0000" }).problems.join(), /needs a borderWidth/);
  assert.deepEqual(readLook({ look: "miasma", borderWidth: 0, borderColour: "#ff0000" }).problems, []);
});

test("a border's colour and opacity go when the border goes", () => {
  assert.deepEqual(trimLook({ look: "miasma", borderWidth: 0, borderOpacity: 0.5, borderColour: "#ff0000" }), { look: "miasma" });
  assert.deepEqual(trimLook({ look: "miasma", borderWidth: 0.1, borderOpacity: 0.9, borderColour: "#ff0000" }), { look: "miasma", borderWidth: 0.1, borderColour: "#ff0000" });
});

test("only what differs from the look is saved", () => {
  assert.deepEqual(trimLook({ look: "miasma", opacity: LOOKS.miasma.opacity, intensity: 1, size: 1, speed: 1, above: false, colour: LOOKS.miasma.colour }), { look: "miasma" });
  assert.deepEqual(trimLook({ look: "miasma", opacity: 0.2, above: true }), { look: "miasma", opacity: 0.2, above: true });
  assert.equal(trimLook(null), null);
});

test("abilities get a look that suits them", () => {
  const cases = [
    [{ name: "Reeking Corpse", damage: ["poison"] }, "miasma"], [{ name: "Stench" }, "miasma"], [{ name: "Cloudkill" }, "miasma"], [{ name: "Death and Decay" }, "decay"],
    [{ name: "Blood Boil" }, "blood"], [{ name: "Web" }, "web"], [{ name: "Entangle" }, "vines"], [{ name: "Grease" }, "oil"], [{ name: "Darkness" }, "darkness"],
    [{ name: "Fireball" }, "fire"], [{ name: "Sleet Storm" }, "ice"], [{ name: "Fog Cloud" }, "fog"], [{ name: "Spirit Guardians" }, "holy"],
    [{ name: "Cone of Cold" }, "chill"], [{ name: "Lightning Bolt" }, "storm"], [{ name: "Howl", damage: ["psychic"] }, "dread"], [{ name: "Slam", damage: ["cold"] }, "ice"],
    [{ name: "Evard's Black Tentacles" }, "tentacles"], [{ name: "Cloud of Daggers" }, "blades"], [{ name: "Lava Burst" }, "lava"]
  ];
  for ( const [ability, look] of cases ) assert.equal(suggestLook(ability), look, ability.name);
});

test("no look is better than a silly one", () => {
  for ( const name of ["Multiattack", "Windmill Slash", "Justice", "Beginning", "Forceful Shove", "Gustav's Song"] ) assert.equal(suggestLook({ name }), null, name);
});

test("the name counts before the damage, and the damage before the description", () => {
  assert.equal(suggestLook({ name: "Frost Breath", damage: ["fire"] }), "ice");
  assert.equal(suggestLook({ name: "Breath", damage: ["fire"], text: "a stench" }), "fire");
  assert.equal(suggestLook({ name: "Aura", text: "The stench is awful." }), "miasma");
});

test("wet looks have a solid base, because the grease art opens a hole now and then", () => {
  for ( const [key, look] of Object.entries(LOOKS) ) if ( look.gloss ) assert.ok(look.haze * look.hazeFloor > 0.8, key);
});

test("whether an area ignores walls is separate from its look", () => {
  assert.deepEqual(readSettings("miasma"), { data: { look: "miasma" }, problems: [], ignoreWalls: undefined });
  assert.deepEqual(readSettings(null), { data: null, problems: [], ignoreWalls: undefined });
  assert.deepEqual(readSettings({ ignoreWalls: true }), { data: undefined, problems: [], ignoreWalls: true });
  assert.deepEqual(readSettings({ look: "decay", ignoreWalls: false }), { data: { look: "decay" }, problems: [], ignoreWalls: false });
  assert.deepEqual(readSettings({ look: "none", ignoreWalls: true }), { data: null, problems: [], ignoreWalls: true });
  assert.match(readSettings({ look: "decay", ignoreWalls: "yes" }).problems.join(), /true or false/);
  assert.match(readSettings({ look: "stinky", ignoreWalls: true }).problems.join(), /no look called/);
});

test("a flag that is only about walls draws nothing", () => {
  assert.equal(fullLook({ ignoreWalls: true }), null);
  assert.deepEqual(readLook({ look: "miasma", ignoreWalls: true }), { data: { look: "miasma" }, problems: [] });
  assert.deepEqual(trimLook({ look: "miasma", ignoreWalls: true }), { look: "miasma" });
});
