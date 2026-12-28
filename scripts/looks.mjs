/** The looks, how a saved look is read, and which look suits an ability. No Foundry globals. */

/** The module's id, which is also the flag scope a look is saved under. */
export const MOD = "grainserver-region-effects";

/**
 * How the art fills an area:
 * - "cover": one picture, centred, as large as the area.
 * - "tile": the middle of the picture repeated at a fixed size, for lines, cones and very large areas.
 * - "drift": two repeats of it sliding over each other, for anything made of cloud.
 * - "auto": "cover" for round and square areas, "tile" for the rest.
 */
export const FILLS = ["auto", "cover", "tile", "drift"];

/**
 * Every look. `art` is a path in Sequencer's database, from JB2A's Patreon pack. `haze` is the strength of the drifting
 * colour under the art, which also stands in for the art when it can't be found. `recolour` paints the art in the look's
 * colour; `levels` are the art's darkest and lightest, so that its shading survives that.
 * `hazeFloor` is how much haze is left where it is thinnest, `gloss` a wet shine, `lightning` winding arcs and `wind` streaks that blow along a line or cone. `pad` is
 * how much larger than the area the picture is drawn, because the art doesn't reach its edges, and `core` is the part of
 * it, from the middle out, that can be repeated. `elsewhere` is what changes in areas that aren't round, for art that is
 * a circle itself.
 */
export const LOOKS = {
  miasma: { colour: "#74ad3a", opacity: 0.55, art: "jb2a.fog_cloud.01.white", fill: "drift", recolour: 1, levels: [0.56, 0.79], artAlpha: 0.5, haze: 0.75, core: 0.3, tile: 5, edge: 0.9 },
  fog: { colour: "#d9e2e6", opacity: 0.75, art: "jb2a.fog_cloud.01.white", fill: "drift", recolour: 1, levels: [0.56, 0.79], artAlpha: 0.8, haze: 0.7, core: 0.3, tile: 6, edge: 0.8 },
  chill: { colour: "#a9dcf5", opacity: 0.5, art: "jb2a.fog_cloud.01.white", fill: "drift", recolour: 1, levels: [0.56, 0.79], artAlpha: 0.55, haze: 0.7, core: 0.3, tile: 5, edge: 0.9 },
  smoke: { colour: "#4a4744", opacity: 0.75, art: "jb2a.fog_cloud.01.white", fill: "drift", recolour: 1, levels: [0.56, 0.79], artAlpha: 0.8, haze: 0.8, core: 0.3, tile: 5, edge: 0.8 },
  dread: { colour: "#5b2f86", opacity: 0.6, art: "jb2a.fog_cloud.01.white", fill: "drift", recolour: 1, levels: [0.56, 0.79], artAlpha: 0.55, haze: 0.8, core: 0.3, tile: 5, edge: 0.9 },
  darkness: { colour: "#0b0a10", opacity: 0.9, art: "jb2a.darkness.black", fill: "drift", recolour: 0, artAlpha: 1, haze: 0.95, hazeFloor: 0.8, core: 0.3, tile: 5, edge: 0.5 },
  ice: { colour: "#9fd4f2", opacity: 0.6, art: "jb2a.sleet_storm.01.blue", fill: "auto", recolour: 0, artAlpha: 1, haze: 0.2, pad: 1.05, core: 0.32, tile: 6, edge: 0.3 },
  fire: { colour: "#ff7a1a", opacity: 0.55, art: "jb2a.scorched_earth.orange", fill: "auto", recolour: 0, levels: [0.1, 0.51], artAlpha: 0.9, haze: 0.45, pad: 1.03, core: 0.32, tile: 5, edge: 0.4 },
  decay: { colour: "#a3182b", opacity: 0.75, art: "jb2a.ground_cracks.01.dark_red", fill: "auto", recolour: 0, levels: [0.08, 0.29], artAlpha: 1, haze: 0.7, hazeFloor: 0.5, pad: 1.08, core: 0.28, tile: 5, edge: 0.6 },
  blight: { colour: "#6fae3a", opacity: 0.7, art: "jb2a.scorched_earth.02.green", fill: "auto", recolour: 0, levels: [0.22, 0.83], artAlpha: 0.9, haze: 0.4, hazeFloor: 0.4, pad: 1.1, core: 0.32, tile: 5, edge: 0.5 },
  holy: { 
    colour: "#ffd97a", opacity: 0.6, art: "jb2a.spirit_guardians.blueyellow.ring", fill: "cover", recolour: 0, artAlpha: 1, haze: 0.4, pad: 1.05, core: 0.35, tile: 6, edge: 0.6,
    elsewhere: { art: "jb2a.spirit_guardians.blueyellow.particles", fill: "tile", artAlpha: 3, haze: 0.6, hazeFloor: 0.45, tile: 4 }
  },
  arcane: { 
    colour: "#6f8cff", opacity: 0.7, art: "jb2a.magic_signs.circle.02.evocation.loop.blue", fill: "cover", recolour: 0, levels: [0.45, 0.95], artAlpha: 1, haze: 0.55, hazeFloor: 0.45, pad: 1, core: 0.35, tile: 4, edge: 0.4,
    elsewhere: { art: "jb2a.spirit_guardians.blue.particles", fill: "tile", artAlpha: 3, haze: 0.7 }
  },
  storm: { colour: "#46587e", opacity: 0.85, art: "jb2a.static_electricity.01.blue", fill: "tile", recolour: 0, artAlpha: 1, haze: 0.65, hazeFloor: 0.4, lightning: 1, core: 0.45, tile: 3, edge: 0.6 },
  wind: { 
    colour: "#dfe9ee", opacity: 0.75, art: "jb2a.whirlwind.bluegrey", fill: "cover", recolour: 0, artAlpha: 0.9, haze: 0.15, pad: 1.1, core: 0.3, tile: 6, edge: 0.5,
    elsewhere: { art: "", wind: 0.65, haze: 0.45, hazeFloor: 0.4 }
  },
  slime: { colour: "#76b52a", opacity: 0.75, art: "jb2a.grease.dark_brown.loop", fill: "tile", recolour: 1, levels: [0.08, 0.36], artAlpha: 1, haze: 0.95, hazeFloor: 0.9, gloss: 1, core: 0.2, tile: 5, edge: 0.3 },
  blood: { colour: "#7d0d12", opacity: 0.8, art: "jb2a.grease.dark_brown.loop", fill: "tile", recolour: 1, levels: [0.08, 0.36], artAlpha: 1, haze: 0.95, hazeFloor: 0.9, gloss: 1, core: 0.2, tile: 5, edge: 0.3 },
  oil: { colour: "#1d1a18", opacity: 0.85, art: "jb2a.grease.dark_brown.loop", fill: "tile", recolour: 1, levels: [0.08, 0.7], artAlpha: 1, haze: 0.95, hazeFloor: 0.9, gloss: 1, core: 0.2, tile: 5, edge: 0.3 },
  web: { colour: "#e8e8ea", opacity: 0.85, art: "jb2a.web.loop.002.white", fill: "auto", recolour: 0, levels: [0.2, 0.7], artAlpha: 1, haze: 0.08, pad: 1.5, core: 0.28, tile: 4, edge: 0.3 },
  lava: { colour: "#ff3d14", opacity: 0.9, art: "jb2a.scorched_earth.red", fill: "auto", recolour: 0, levels: [0.1, 0.51], artAlpha: 1, haze: 0.5, pad: 1.03, core: 0.32, tile: 5, edge: 0.3 },
  tentacles: { colour: "#3a2350", opacity: 0.9, art: "jb2a.black_tentacles.dark_purple", fill: "auto", recolour: 0, artAlpha: 1, haze: 0.4, pad: 1.15, core: 0.35, tile: 4, edge: 0.4 },
  blades: { colour: "#8fc7ff", opacity: 0.7, art: "jb2a.cloud_of_daggers.daggers.blue", fill: "auto", recolour: 0, artAlpha: 1, haze: 0.2, pad: 1.05, core: 0.34, tile: 3, edge: 0.4 },
  vines: { colour: "#4f7a2c", opacity: 0.95, art: "jb2a.entangle.green", fill: "tile", recolour: 0, artAlpha: 1, haze: 0.12, core: 0.48, tile: 4, edge: 0.2 }
};

/** What a look has unless it says otherwise. The border's width is in grid squares, and its colour is the look's. */
const PLAIN = { intensity: 1, size: 1, speed: 1, above: false, borderWidth: 0, borderOpacity: 0.9 };

/** A look that is nothing but a file the GM picked. */
const CUSTOM = { colour: "#ffffff", opacity: 0.8, art: "", fill: "auto", recolour: 0, artAlpha: 1, haze: 0, pad: 1, core: 0.35, tile: 5, edge: 0.2 };

export const isLook = id => Object.hasOwn(LOOKS, id);

const HEX = /^#[0-9a-f]{6}$/i;
const between = (value, min, max) => Math.min(max, Math.max(min, value));

/** The settings a saved look may have besides `look`, with what each accepts. */
const FIELDS = {
  colour: value => HEX.test(value) ? value.toLowerCase() : undefined,
  opacity: value => number(value, 0, 1),
  intensity: value => number(value, 0, 2),
  size: value => number(value, 0.25, 4),
  speed: value => number(value, 0.1, 3),
  borderWidth: value => number(value, 0, 0.5),
  borderOpacity: value => number(value, 0.05, 1),
  borderColour: value => HEX.test(value) ? value.toLowerCase() : undefined,
  file: value => typeof value === "string" && value.trim() ? value.trim() : undefined,
  fill: value => FILLS.includes(value) ? value : undefined,
  above: value => typeof value === "boolean" ? value : undefined
};

function number(value, min, max) {
  if ( value === "" || value === null || typeof value === "boolean" || !Number.isFinite(Number(value)) ) return undefined;
  return between(Number(value), min, max);
}

/**
 * Check a look someone wants to save. Takes a name ("miasma") or an object ({ look: "miasma", opacity: 0.4 }).
 * American "color" and "borderColor" are read as "colour" and "borderColour".
 * @returns {{data: object|null, problems: string[]}}  What to save (null for no look), and what is wrong with it.
 */
export function readLook(input) {
  if ( input === null || input === undefined || input === "" || input === "none" ) return { data: null, problems: [] };
  const given = typeof input === "string" ? { look: input } : input;
  if ( typeof given !== "object" || Array.isArray(given) ) return { data: null, problems: ["a look is a name or an object"] };
  const problems = [];
  const { look, color, borderColor, copied: _copied, ignoreWalls: _ignoreWalls, ...rest } = given;
  if ( look === "none" ) return { data: null, problems: [] };
  const id = look || (given.file ? "custom" : "");
  if ( !id ) return { data: null, problems: ["no look was named"] };
  if ( id !== "custom" && !isLook(id) ) problems.push(`there is no look called "${id}"`);
  if ( id === "custom" && !FIELDS.file(given.file) ) problems.push("a custom look needs a file");
  if ( color !== undefined ) rest.colour ??= color;
  if ( borderColor !== undefined ) rest.borderColour ??= borderColor;
  const data = { look: id };
  for ( const [key, value] of Object.entries(rest) ) {
    if ( value === null || value === undefined || value === "" ) continue;
    if ( !FIELDS[key] ) { problems.push(`"${key}" isn't a setting`); continue; }
    const read = FIELDS[key](value);
    if ( read === undefined ) problems.push(`"${value}" isn't a valid ${key}`);
    else data[key] = read;
  }
  if ( (data.borderColour || data.borderOpacity) && !("borderWidth" in data) ) problems.push("a border needs a borderWidth");
  return { data, problems };
}

/**
 * Check what someone wants to save for an ability or area: a look as for `readLook`, and with it or alone `ignoreWalls`,
 * whether its area goes through walls.
 * @returns {{data: object|null|undefined, ignoreWalls: boolean|undefined, problems: string[]}}
 *          Undefined for what wasn't mentioned, and so stays as it is.
 */
export function readSettings(input) {
  if ( !input || typeof input !== "object" || Array.isArray(input) || !("ignoreWalls" in input) ) return { ...readLook(input), ignoreWalls: undefined };
  const { ignoreWalls, ...look } = input;
  const read = Object.keys(look).length ? readLook(look) : { data: undefined, problems: [] };
  if ( typeof ignoreWalls === "boolean" ) return { ...read, ignoreWalls };
  return { ...read, ignoreWalls: undefined, problems: [...read.problems, "ignoreWalls is true or false"] };
}

/** Everything needed to draw a saved look, or null if there is nothing to draw. Bad settings fall back to the look's own. */
export function fullLook(saved) {
  const { data } = readLook(saved);
  if ( !data ) return null;
  const base = isLook(data.look) ? LOOKS[data.look] : data.file ? CUSTOM : null;
  if ( !base ) return null;
  const { file, colour, ...rest } = data;
  const { elsewhere, ...own } = base;
  const full = { pad: 1, ...PLAIN, ...own, ...rest, colour: colour ?? base.colour };
  full.borderColour ??= full.colour;
  if ( file ) Object.assign(full, { art: file, recolour: colour ? 1 : 0, artAlpha: 1, haze: Math.min(base.haze, 0.3) });
  else if ( elsewhere ) full.elsewhere = data.fill && elsewhere.fill ? { ...elsewhere, fill: data.fill } : elsewhere;
  // A look with art in its own colours is repainted once another colour is asked for.
  if ( !file && colour && colour !== base.colour.toLowerCase() ) full.recolour = 1;
  return full;
}

/** Leave out every setting that is the same as the look's own, so what is saved says only what was changed. */
export function trimLook(saved) {
  const { data } = readLook(saved);
  if ( !data ) return null;
  // Without a border, its colour and opacity say nothing.
  if ( !data.borderWidth ) for ( const key of ["borderWidth", "borderOpacity", "borderColour"] ) delete data[key];
  const own = { ...PLAIN, ...(isLook(data.look) ? LOOKS[data.look] : CUSTOM) };
  return Object.fromEntries(Object.entries(data).filter(([key, value]) => key === "look" || key === "file" || value !== own[key]));
}

/* ---- Suggesting a look ---- */

/** Words in an ability's name, in the order they are tried. */
const NAMES = [
  [/tentacle|hunger of hadar/i, "tentacles"],
  [/\bdaggers\b|blade barrier|whirling blade/i, "blades"],
  [/miasma|stench|reek|plague|pestilen|putrid|rotting|cloudkill|stinking|poison|toxic|noxious|spores?\b|\bgas\b/i, "miasma"],
  [/slime|ooze|\bacid|\bbile\b|vomit|sludge|corrosi/i, "slime"],
  [/blood|\bgore|bleed|viscera/i, "blood"],
  [/blight/i, "blight"],
  [/decay|defile|wither|unholy|necro|\bdeath|undead|\bsouls?\b/i, "decay"],
  [/\bwebs?\b/i, "web"],
  [/entangl|\bvines?\b|thorn|\bplants?\b|\broots?\b|bramble|overgrowth/i, "vines"],
  [/grease|\boil\b|\btar\b/i, "oil"],
  [/darkness|shadow|gloom|\bvoid/i, "darkness"],
  [/\bfear|dread|terror|fright|horror|despair|madness|nightmare|shriek/i, "dread"],
  [/smoke|\bash(es)?\b|pyroclas/i, "smoke"],
  [/blizzard|frost|\bice\b|\bicy\b|sleet|glaci|snow|freez/i, "ice"],
  [/chill|\bcold/i, "chill"],
  [/\blava\b|magma|molten/i, "lava"],
  [/fire|flame|\bburn|inferno|scorch|blaz|ember/i, "fire"],
  [/lightning|storm|thunder|\bshock|electr/i, "storm"],
  [/\bfog|\bmists?\b|\bclouds?\b|steam|vapou?r/i, "fog"],
  [/\bholy|sacred|consecrat|radian|spirit guardian|divine|\blight\b|\bbless|sanct/i, "holy"],
  [/whirlwind|\bwinds?\b|\bgusts?\b|cyclone|tornado|vortex/i, "wind"],
  [/arcane|magic|\bforce\b|\brunes?\b|glyph/i, "arcane"]
];

/** The looks a description may bring to mind. The other words turn up in too many descriptions to mean anything. */
const FROM_TEXT = new Set(["miasma", "web", "vines", "darkness", "ice", "fire", "storm"]);

const DAMAGE = {
  poison: "miasma", acid: "slime", necrotic: "decay", fire: "fire", cold: "ice", lightning: "storm", thunder: "storm",
  radiant: "holy", psychic: "dread", force: "arcane"
};

/**
 * The look that suits an ability best: by its name, then the damage it does, then its description.
 * @param {{name: string, damage?: string[], text?: string}} ability
 * @returns {string|null}
 */
export function suggestLook({ name = "", damage = [], text = "" }) {
  const find = (words, allowed) => NAMES.find(([pattern, look]) => (!allowed || allowed.has(look)) && pattern.test(words))?.[1] ?? null;
  return find(name) ?? damage.map(type => DAMAGE[type]).find(Boolean) ?? find(text, FROM_TEXT);
}
