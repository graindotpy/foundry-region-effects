/**
 * Live test of [Grainserver] Region Effects on a private Foundry v14 instance managed by FoundryKeeper's fk-live tool
 * (Adam-PC: ~/Documents/FoundryKeeper/live-test-v14). Needs no LegendKeeper access.
 *
 *   node tests/live/run-live.mjs [instance=re1]
 *
 * Creates the instance on first use (a copy of the test world, with the FoundryKeeper module removed so nothing
 * talks to LegendKeeper), links this checkout, Sequencer and JB2A in, holds the instance's test lock, runs the checks
 * in a headless Chrome as GM user claude2 and as a player it makes, then stops the server again.
 *
 * Env: FK_LIVE_HOME (default live-test-v14), FOUNDRY_USER (default claude2), HEADED=1,
 *      KEEP_UP=1 (leave the server running), SHOTS (screenshot folder, default <FK_LIVE_HOME>/region-effects-shots),
 *      SEQUENCER (folder with sequencer-*.zip, default <FK_LIVE_HOME>/animation-test-modules),
 *      JB2A (an unzipped jb2a_patreon, only read, default the one in <FK_LIVE_HOME>/instances/ictrial).
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MODULE_DIR = resolve(HERE, "../..");
const HOME = resolve(process.env.FK_LIVE_HOME ?? join(homedir(), "Documents/FoundryKeeper/live-test-v14"));
const FK = join(HOME, "repo/tools/live/fk-live.mjs");
const NAME = process.argv[2] ?? "re1";
const INST = join(HOME, "instances", NAME);
const SHOTS = resolve(process.env.SHOTS ?? join(HOME, "region-effects-shots"));
const USER = process.env.FOUNDRY_USER ?? "claude2";
const SEQUENCER = resolve(process.env.SEQUENCER ?? join(HOME, "animation-test-modules"));
const JB2A = resolve(process.env.JB2A ?? join(HOME, "instances/ictrial/Data/modules/jb2a_patreon"));
const MOD = "grainserver-region-effects";
const win = process.platform === "win32";

const fk = (...args) => {
  const r = spawnSync(process.execPath, [FK, ...args], { stdio: "inherit", env: { ...process.env, FK_LIVE_HOME: HOME } });
  if (r.status !== 0) throw new Error(`fk-live ${args.join(" ")} failed (${r.status})`);
};
function link(target, at) {
  try { if (lstatSync(at)) rmSync(at, { recursive: false, force: true }); } catch {}
  symlinkSync(resolve(target), at, win ? "junction" : "dir");
}

// 1. Instance: create once.
if ( !existsSync(join(INST, "instance.json")) ) fk("init", NAME);
const meta = JSON.parse(readFileSync(join(INST, "instance.json"), "utf8"));
const URL_ = `http://127.0.0.1:${meta.port}`;

// 2. Lock (same format as fk-live, so `fk-live down` and the idle timer respect it).
const lockFile = join(INST, "test.lock");
const lockText = () => `region effects live test pid ${process.pid} ${new Date().toISOString()}\n`;
try { writeFileSync(lockFile, lockText(), { flag: "wx" }); }
catch (e) {
  if (e.code !== "EEXIST") throw e;
  const pid = Number(/pid (\d+)/.exec(readFileSync(lockFile, "utf8"))?.[1]);
  let alive = false; try { process.kill(pid, 0); alive = true; } catch {}
  if (alive) { console.error(`instance ${NAME} is in use: ${readFileSync(lockFile, "utf8")}`); process.exit(1); }
  writeFileSync(lockFile, lockText());
}
let cleaned = false;
const cleanUp = () => {
  if ( cleaned ) return; cleaned = true;
  rmSync(lockFile, { force: true });
  if ( process.env.KEEP_UP ) { console.log(`KEEP_UP set: server left running (stop with fk-live stop ${NAME})`); return; }
  try { fk("stop", NAME); } catch (e) { console.error(e.message); }
};
process.on("exit", cleanUp);
process.on("SIGINT", () => process.exit(130));

// 3. Swap FoundryKeeper out for this module, Sequencer and JB2A.
const modules = join(INST, "Data/modules");
try { if (lstatSync(join(modules, "foundrykeeper"))) rmSync(join(modules, "foundrykeeper"), { recursive: false, force: true }); } catch {}
link(MODULE_DIR, join(modules, MOD));
if ( !existsSync(join(modules, "sequencer/module.json")) ) {
  const zip = readdirSync(SEQUENCER).find(f => /^sequencer-.*\.zip$/.test(f));
  mkdirSync(join(modules, "sequencer"), { recursive: true });
  if ( spawnSync("tar", ["-xf", join(SEQUENCER, zip), "-C", join(modules, "sequencer")], { stdio: "inherit" }).status !== 0 ) throw new Error(`unpacking ${zip} failed`);
}
// JB2A's art is linked and its scripts are copied. Its compendiums stay out: two servers can't open the same ones.
const jb2a = join(modules, "jb2a_patreon");
mkdirSync(jb2a, { recursive: true });
for ( const dir of readdirSync(JB2A, { withFileTypes: true }) ) {
  if ( !dir.isDirectory() || dir.name === "packs" ) { if ( dir.isFile() && dir.name !== "module.json" ) copyFileSync(join(JB2A, dir.name), join(jb2a, dir.name)); continue; }
  if ( dir.name === "scripts" ) cpSync(join(JB2A, "scripts"), join(jb2a, "scripts"), { recursive: true });
  else link(join(JB2A, dir.name), join(jb2a, dir.name));
}
writeFileSync(join(jb2a, "module.json"), JSON.stringify({ ...JSON.parse(readFileSync(join(JB2A, "module.json"), "utf8")), packs: [], packFolders: [] }, null, 2));

// 4. Run.
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  ${detail}` : ""}`);
};
const j = JSON.stringify;

let browser;
try {
  fk("start", NAME);
  mkdirSync(SHOTS, { recursive: true });
  const { chromium } = await import(pathToFileURL(join(HOME, "node_modules/playwright-core/index.mjs")).href);
  browser = await chromium.launch({ channel: "chrome", headless: !process.env.HEADED,
    args: ["--enable-gpu", "--ignore-gpu-blocklist"] });
  const newPage = async () => (await browser.newContext({ viewport: { width: 1600, height: 1000 } })).newPage();
  const page = await newPage();
  const errors = [];
  const others = new Set();
  let phase = "login";
  const watch = (on, who) => {
    on.on("pageerror", e => /region-effects/.test(e.stack ?? "") ? errors.push(`[${who}${phase}] ${e.stack}`) : others.add(String(e)));
    on.on("console", m => {
      if ( !["error", "warning"].includes(m.type()) ) return;
      if ( /region-effects|GSRE|gsre|shader|WebGL: INVALID/i.test(`${m.text()} ${m.location().url}`) ) errors.push(`[${who}${phase}] ${m.text()}`);
      else if ( m.type() === "error" ) others.add(m.text().slice(0, 200));
    });
  };
  watch(page, "");

  const shot = (name, on = page) => on.screenshot({ path: join(SHOTS, `${name}.png`) });
  const login = async (on = page, label = USER) => {
    await on.goto(`${URL_}/join`);
    await on.selectOption('select[name="userid"], select[name="userId"]', { label });
    await on.click('button[name="join"]');
    await on.waitForFunction(() => window.game?.ready === true, null, { timeout: 120000 });
    await on.waitForFunction(() => !canvas.loading, null, { timeout: 60000 });
    await on.waitForTimeout(1500);
  };
  const settle = (ms = 700) => page.waitForTimeout(ms);
  const removeFixtures = () => page.evaluate(async () => {
    for ( const a of [...foundry.applications.instances.values()] ) if ( a.element?.matches(".gsre-window, .sheet") ) await a.close();
    for ( const docs of [game.scenes, game.actors, game.items, game.users] ) for ( const d of docs.filter(d => d.name.startsWith("RE ")) ) await d.delete();
    for ( const p of game.packs.filter(p => p.metadata.label.startsWith("RE ")) ) await p.deleteCompendium();
  });
  /** The average colour around a spot on the map, as someone sees it. */
  const colourAt = async (x, y, on = page, r = 14) => {
    const at = await on.evaluate(({ x, y }) => { const p = canvas.stage.toGlobal(new PIXI.Point(x, y)); return { x: p.x, y: p.y }; }, { x, y });
    const png = (await on.screenshot({ clip: { x: at.x - r, y: at.y - r, width: 2 * r, height: 2 * r } })).toString("base64");
    return on.evaluate(async png => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
      const pen = new OffscreenCanvas(image.width, image.height).getContext("2d");
      pen.drawImage(image, 0, 0);
      const { data } = pen.getImageData(0, 0, image.width, image.height);
      const sum = [0, 0, 0];
      for ( let i = 0; i < data.length; i += 4 ) for ( let c = 0; c < 3; c++ ) sum[c] += data[i + c];
      return sum.map(s => Math.round(s / (data.length / 4)));
    }, png);
  };
  const differ = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  /** How much greener than purple a colour is. */
  const green = ([r, g, b]) => g - (r + b) / 2;
  /** The greenest of a few seconds' samples: the clouds drift, so one spot can be clear for a moment. */
  const greenest = async (x, y, on = page) => {
    let best = null;
    for ( let i = 0; i < 8; i++ ) { const c = await colourAt(x, y, on); if ( !best || green(c) > green(best) ) best = c; await on.waitForTimeout(500); }
    return best;
  };
  const areas = (on = page) => on.evaluate(MOD => game.modules.get(MOD).api.areas(), MOD);
  const meshes = (on = page) => on.evaluate(() => canvas.primary.children.filter(c => c instanceof foundry.canvas.placeables.regions.RegionMesh).length);
  const videos = () => page.evaluate(async MOD => (await import(foundry.utils.getRoute(`modules/${MOD}/scripts/art.mjs`))).videoCount(), MOD);
  const loaded = (on = page) => on.waitForFunction(MOD => { const all = game.modules.get(MOD).api.areas(); return all.length && all.every(a => !a.why); }, MOD, { timeout: 60000 }).then(() => on.waitForTimeout(900));
  const api = (fn, ...args) => page.evaluate(({ MOD, fn, args }) => game.modules.get(MOD).api[fn](...args), { MOD, fn, args });
  const uuidOf = (actor, item) => page.evaluate(({ actor, item }) => game.actors.getName(actor).items.getName(item).uuid, { actor, item });
  const flagOf = uuid => page.evaluate(({ MOD, uuid }) => fromUuidSync(uuid).flags[MOD] ?? null, { MOD, uuid });
  const pan = (x, y, scale) => page.evaluate(({ x, y, scale }) => canvas.pan({ x, y, scale }), { x, y, scale });

  await login();
  phase = "modules";
  await page.evaluate(async MOD => {
    const conf = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
    await game.settings.set("core", "moduleConfiguration", { ...conf, foundrykeeper: false, sequencer: true, jb2a_patreon: true, [MOD]: true });
  }, MOD);
  await settle(1000);
  await login();
  const info = await page.evaluate(MOD => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ext = gl?.getExtension("WEBGL_debug_renderer_info");
    const m = game.modules.get(MOD);
    return { foundry: game.version, dnd5e: game.system.version, active: m?.active, title: m?.title, api: Object.keys(m?.api ?? {}).sort().join(),
      renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown", modules: game.modules.filter(m => m.active).map(m => `${m.id} ${m.version}`) };
  }, MOD);
  console.log("versions", j(info));
  check("module active with API", info.active === true && info.api === "applySuggestions,areas,audit,fills,looks,open,set,setMany,suggest", info.api);
  check("title has the [Grainserver] prefix", info.title === "[Grainserver] Region Effects", info.title);

  phase = "fixtures";
  await removeFixtures();
  await page.evaluate(async MOD => {
    for ( const key of ["show", "shape"] ) await game.settings.set(MOD, key, game.settings.settings.get(`${MOD}.${key}`).default);
    for ( const n of document.querySelectorAll("#notifications .notification") ) n.click();
    const player = await User.implementation.create({ name: "RE Player", role: CONST.USER_ROLES.PLAYER });
    let n = 0;
    const ability = (name, template, damage, type = "save") => {
      const _id = `reactivity${String(++n).padStart(6, "0")}`;
      return { name, type: "feat", img: "icons/svg/aura.svg", system: { activities: { [_id]: {
        _id, type, activation: { type: "special" }, target: { template: { units: "ft", contiguous: false, ...template }, affects: { type: "creature" }, prompt: true },
        damage: { parts: damage ? [{ number: 1, denomination: 6, types: [damage] }] : [] }, save: { ability: ["con"], dc: { calculation: "", formula: "13" } }
      } } } };
    };
    const items = [
      ability("Reeking Corpse", { type: "radius", size: "10" }, "poison"), ability("Fire Breath", { type: "cone", size: "30" }, "fire"),
      ability("Howl", { type: "sphere", size: "15" }), { name: "Multiattack", type: "feat" }
    ];
    await Actor.implementation.createDocuments([
      { name: "RE Abomination", type: "npc", img: "icons/svg/mystery-man.svg", items, prototypeToken: { actorLink: false, width: 2, height: 2, texture: { src: "icons/svg/mystery-man.svg" } }, ownership: { default: 0 } },
      { name: "RE Hero", type: "character", img: "icons/svg/mystery-man.svg", prototypeToken: { sight: { enabled: true, range: 200 } }, ownership: { [player.id]: 3 } }
    ]);
    const scene = await Scene.implementation.create({ name: "RE Scene", width: 3000, height: 2000, padding: 0, grid: { size: 100, distance: 5, units: "ft" }, tokenVision: false, backgroundColor: "#8a857c", ownership: { default: 2 } });
    const abom = game.actors.getName("RE Abomination"), hero = game.actors.getName("RE Hero");
    await scene.createEmbeddedDocuments("Token", [(await abom.getTokenDocument({ x: 1000, y: 900 })).toObject(), (await hero.getTokenDocument({ x: 1900, y: 1500 })).toObject()]);
    await scene.activate(); await scene.view();
    if ( game.paused ) await game.togglePause(false, { broadcast: true }); // its banner would cover the map
  }, MOD);
  await page.waitForFunction(() => canvas.scene?.name === "RE Scene" && canvas.ready && canvas.tokens.placeables.length === 2, null, { timeout: 60000 });
  await page.evaluate(() => { ui.sidebar.collapse?.(); canvas.tokens.activate(); });
  await pan(1300, 1000, 0.8);
  await settle(1500);

  // Sequencer only opens its database once a scene has been drawn.
  await page.waitForFunction(() => Sequencer.Database.entryExists("jb2a.fog_cloud.01.white"), null, { timeout: 60000 });
  const art = await page.evaluate(MOD => Object.entries(game.modules.get(MOD).api.looks()).flatMap(([id, l]) => [l.art, l.artElsewhere].filter(art => art && !Sequencer.Database.entryExists(art)).map(art => `${id}: ${art}`)), MOD);
  check("JB2A has the art of every look", !art.length, art.join());

  phase = "listing";
  const actorUuid = await page.evaluate(() => game.actors.getName("RE Abomination").uuid);
  const LOOKS = Object.keys(await api("looks")).length;
  const reek = await uuidOf("RE Abomination", "Reeking Corpse"), breath = await uuidOf("RE Abomination", "Fire Breath"), howl = await uuidOf("RE Abomination", "Howl");
  const rows = await api("audit", actorUuid);
  check("audit lists the abilities that place an area, with a suggestion", rows.length === 3 && rows.every(r => r.look === null) && j(rows.map(r => r.suggestion)) === j(["miasma", "fire", null]) && rows[0].areas[0].follows && !rows[1].areas[0].follows, j(rows));
  const dry = await api("applySuggestions", actorUuid, { dryRun: true });
  check("a dry run only says what it would do", dry.wanted[reek] === "miasma" && dry.undecided.length === 1 && dry.undecided[0].item === "Howl" && await flagOf(reek) === null, j(dry));

  phase = "placing";
  const before = { near: await colourAt(960, 860), far: await colourAt(1600, 1000) };
  const place = async () => {
    // Foundry scrolls the map while the pointer is near a screen edge during placement.
    await page.mouse.move(800, 300); await pan(1300, 1000, 0.8); await settle(300);
    const count = await page.evaluate(() => canvas.scene.regions.size);
    await page.evaluate(() => {
      const token = canvas.tokens.placeables.find(t => t.document.name === "RE Abomination");
      token.control({ releaseOthers: true });
      const activity = token.actor.items.getName("Reeking Corpse").system.activities.contents[0];
      window.rePlaced = activity.use({ create: { measuredTemplate: true }, consume: false }, { configure: false }, { create: false });
    });
    await settle(1200);
    const at = await page.evaluate(() => { const { center } = canvas.tokens.placeables.find(t => t.document.name === "RE Abomination"); const p = canvas.stage.toGlobal(center); return { x: p.x, y: p.y }; });
    await page.mouse.move(at.x - 40, at.y - 40); await page.mouse.move(at.x, at.y, { steps: 5 }); await settle(500);
    await page.mouse.click(at.x, at.y);
    await page.waitForFunction(n => canvas.scene.regions.size === n + 1, count, { timeout: 15000 });
    await page.mouse.move(5, 500);
    await page.evaluate(() => { canvas.tokens.releaseAll(); canvas.tokens.activate(); });
  };
  await place(); await settle();
  check("an ability without a look places an area without one", await meshes() === 0 && (await areas())[0].why === "no look on the area or its ability", j(await areas()));
  await shot("0-without-a-look");
  await page.evaluate(() => canvas.scene.regions.contents[0].delete());
  const set = await api("setMany", { [reek]: "miasma", [breath]: { look: "fire", colour: "#5fd13b" }, [howl]: "nonsense", "Item.aaaaaaaaaaaaaaaa": "fog" });
  check("many are set at once, and mistakes are reported, not saved", set.written.length === 2 && set.missing.join() === "Item.aaaaaaaaaaaaaaaa" && /no look called/.test(set.problems[howl]) && await flagOf(howl) === null && (await flagOf(breath)).colour === "#5fd13b", j(set));
  await place(); await loaded();
  const placed = await page.evaluate(MOD => { const r = canvas.scene.regions.contents[0]; return { flag: r.flags[MOD], token: r.attachment.token?.name, item: r.flags.dnd5e.item }; }, MOD);
  check("placing the ability from its token brings the look along", placed.flag?.look === "miasma" && placed.flag.copied && placed.token === "RE Abomination", j(placed));
  const [area] = await areas();
  check("the look is drawn with JB2A's art", area.drawn && !area.why && /\.webm$/.test(area.file), j(area));
  const inside = await greenest(960, 860), outside = await colourAt(1600, 1000);
  check("the area is tinted green, and nothing outside it is", green(inside) > green(before.near) + 6 && differ(outside, before.far) < 4, j({ before, inside, outside }));
  await shot("1-reeking-corpse");
  await page.screenshot({ path: join(SHOTS, "1b-reeking-corpse-close.png"), clip: { x: 260, y: 200, width: 640, height: 600 } });
  const moving = [];
  for ( let i = 0; i < 4; i++ ) { moving.push(await colourAt(1000, 850)); await settle(700); }
  check("it moves", moving.some(c => differ(c, moving[0]) >= 1), j(moving));

  const pace = async speed => {
    await api("set", reek, { look: "miasma", speed, intensity: speed === 1 ? 1 : 2 }); await loaded(); await settle(300);
    return page.evaluate(async () => {
      const { uniforms } = canvas.primary.children.find(c => c instanceof foundry.canvas.placeables.regions.RegionMesh).shader;
      const from = uniforms.time, start = performance.now();
      await new Promise(done => setTimeout(done, 1500));
      return { rate: (uniforms.time - from) * 1000 / (performance.now() - start), intensity: uniforms.intensity, opacity: uniforms.opacity };
    });
  };
  const [slow, usual, fast] = [await pace(0.5), await pace(1), await pace(3)];
  check("speed moves everything, and intensity leaves the opacity alone", Math.abs(slow.rate - 0.5) < 0.1 && Math.abs(usual.rate - 1) < 0.15 && Math.abs(fast.rate - 3) < 0.4 && usual.intensity === 1 && fast.intensity === 2 && fast.opacity === usual.opacity, j({ slow, usual, fast }));
  await shot("1c-miasma-intense");
  await api("set", reek, "miasma"); await loaded();

  phase = "following";
  const follow = await page.evaluate(async () => {
    const token = canvas.tokens.placeables.find(t => t.document.name === "RE Abomination");
    const mesh = canvas.primary.children.find(c => c instanceof foundry.canvas.placeables.regions.RegionMesh);
    const samples = [];
    const sample = () => samples.push({ token: token.center.x, middle: mesh.shader.uniforms.middle[0], bounds: mesh.region.animationState.bounds.center.x });
    canvas.app.ticker.add(sample, null, -100);
    await token.document.move({ x: 1500, y: 900 }, { animate: true });
    await (token.movementAnimationPromise ?? Promise.resolve());
    await new Promise(r => setTimeout(r, 400));
    canvas.app.ticker.remove(sample);
    return { frames: samples.length, between: samples.filter(s => s.token > 1105 && s.token < 1595).length, worst: Math.max(...samples.map(s => Math.abs(s.token - s.middle))), end: samples.at(-1) };
  });
  check("the look stays on the creature on every frame while it walks", follow.between > 5 && follow.worst < 30 && Math.abs(follow.end.middle - 1600) < 1, j(follow));

  phase = "walls";
  await page.evaluate(async () => {
    const token = canvas.tokens.placeables.find(t => t.document.name === "RE Abomination");
    await token.document.update({ x: 1000, y: 900 }, { animate: false });
  });
  await settle(900);
  const openSide = await greenest(1270, 1000);
  await page.evaluate(() => canvas.scene.createEmbeddedDocuments("Wall", [{ c: [1230, 500, 1230, 1500] }]));
  await settle(1200);
  const behind = await colourAt(1290, 1000), front = await greenest(960, 860);
  check("it stops at a wall", green(openSide) > green(before.far) + 2 && differ(behind, before.far) < 4 && green(front) > green(before.near) + 6, j({ openSide, behind, front, bare: before.far }));
  await shot("2-stops-at-a-wall");

  phase = "through walls";
  /** Each area's own word on walls, whether it reaches a spot behind the wall, and what it took over from its ability. */
  const wallsOf = () => page.evaluate(MOD => canvas.scene.regions.map(r => ({ restricted: r.restriction.enabled, behind: r.testPoint({ x: 1290, y: 1000, elevation: 0 }), front: r.testPoint({ x: 960, y: 860, elevation: 0 }), size: Math.round(r.object.animationState.bounds.width), took: !!r.flags[MOD]?.ignoreWalls })), MOD);
  const cut = await wallsOf();
  await api("set", reek, { ignoreWalls: true }); await settle(1500);
  const through = await wallsOf(), throughColour = await greenest(1290, 1000);
  check("an ability can ignore walls, also for an area that is already out", cut[0].restricted && !cut[0].behind && !through[0].restricted && through[0].behind && through[0].front && green(throughColour) > green(before.far) + 2 && j(await flagOf(reek)) === j({ look: "miasma", ignoreWalls: true }), j({ cut, through, throughColour, flag: await flagOf(reek) }));
  await shot("2a-through-a-wall");
  await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").document.move({ x: 900, y: 900 }, { animate: true })); await settle(1500);
  const walked = await wallsOf();
  await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").document.update({ x: 1000, y: 900 }, { animate: false })); await settle(900);
  check("and it stays that way when the creature moves", !walked[0].restricted && walked[0].size === through[0].size && (await wallsOf())[0].behind, j(walked));
  await place(); await settle(900);
  const second = await wallsOf();
  check("the next area placed ignores them from the start", second.length === 2 && !second[1].restricted && second[1].behind && second[1].took, j(second));
  await page.evaluate(() => canvas.scene.regions.contents[1].delete());
  await page.evaluate(() => canvas.scene.regions.contents[0].update({ "restriction.enabled": true }));
  await api("set", reek, { look: "miasma", opacity: 0.5 }); await settle(900);
  const byHand = await wallsOf();
  check("walls set by hand on one area survive a change of look, and the ability still ignores them", byHand[0].restricted && (await flagOf(reek)).ignoreWalls === true && (await flagOf(reek)).opacity === 0.5, j({ byHand, flag: await flagOf(reek) }));
  await api("set", reek, { look: "miasma", ignoreWalls: false }); await settle(1200);
  const back = await wallsOf();
  check("switched off, walls stop it again", back[0].restricted && !back[0].behind && !back[0].took && j(await flagOf(reek)) === j({ look: "miasma" }), j({ back, flag: await flagOf(reek) }));
  // As if a player had changed the ability with no GM there: the area is behind until a GM's Foundry starts.
  await page.evaluate(MOD => canvas.scene.regions.contents[0].update({ "restriction.enabled": false, [`flags.${MOD}.ignoreWalls`]: true }), MOD);
  await login(); await loaded(); await page.evaluate(() => { ui.sidebar.collapse?.(); canvas.tokens.activate(); }); await pan(1300, 1000, 0.8); await settle(900);
  const caughtUp = await wallsOf();
  check("an area that was left behind catches up when a GM's Foundry starts", caughtUp[0].restricted && !caughtUp[0].took, j(caughtUp));
  await api("set", howl, { ignoreWalls: true });
  const lookless = (await api("audit", actorUuid)).find(r => r.uuid === howl), mistake = await api("setMany", { [howl]: { ignoreWalls: "yes" } });
  check("it works without a look, and a mistake is refused", lookless.look === null && lookless.ignoreWalls && j(await flagOf(howl)) === j({ ignoreWalls: true }) && /true or false/.test(mistake.problems[howl]), j({ lookless, mistake }));
  await api("set", howl, { ignoreWalls: false });

  phase = "border";
  const red = ([r, g, b]) => r - (g + b) / 2;
  /** Where the area begins on the left, at the height of its middle. */
  const rim = () => page.evaluate(() => { const { bounds } = canvas.regions.placeables[0].animationState; return { x: bounds.x, y: bounds.y + bounds.height / 2 }; });
  await api("set", reek, { look: "miasma", opacity: 0.2, borderWidth: 0.3, borderOpacity: 1, borderColor: "#ff0000" }); await loaded(); await settle(900);
  const rimAt = await rim();
  const lined = { left: await colourAt(rimAt.x + 16, rimAt.y, page, 6), wall: await colourAt(1214, 1000, page, 6), inside: await colourAt(rimAt.x + 80, rimAt.y, page, 6), outside: await colourAt(rimAt.x - 20, rimAt.y, page, 6), pastWall: await colourAt(1260, 1000, page, 6) };
  check("a faint look can have a clear border, which also follows a wall", red(lined.left) > 200 && red(lined.wall) > 200 && red(lined.inside) < 20 && differ(lined.outside, before.far) < 4 && differ(lined.pastWall, before.far) < 4, j({ rimAt, ...lined }));
  await page.screenshot({ path: join(SHOTS, "2b-border-at-a-wall.png"), clip: { x: 260, y: 200, width: 640, height: 600 } });
  await page.evaluate(() => canvas.scene.deleteEmbeddedDocuments("Wall", [], { deleteAll: true })); await settle(900);
  check("without the wall there is no line where it stood", red(await colourAt(1214, 1000, page, 6)) < 20);
  await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").document.update({ x: 1300, y: 900 }, { animate: false })); await settle(900);
  const moved = await rim();
  check("the border moves with the creature", moved.x - rimAt.x > 250 && red(await colourAt(moved.x + 16, moved.y, page, 6)) > 200 && red(await colourAt(rimAt.x + 16, rimAt.y, page, 6)) < 20, j({ rimAt, moved }));
  await api("set", reek, { look: "miasma", opacity: 0, borderWidth: 0.1 }); await settle(900);
  const alone = { rim: await colourAt(moved.x + 6, moved.y, page, 3), inside: await colourAt(moved.x + 80, moved.y, page, 6) };
  check("at opacity 0 only the border is left, in the look's colour", green(alone.rim) > 40 && differ(alone.inside, before.far) < 4, j(alone));
  await page.screenshot({ path: join(SHOTS, "2c-border-alone.png"), clip: { x: 400, y: 200, width: 800, height: 600 } });
  await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").document.update({ x: 1000, y: 900 }, { animate: false }));

  phase = "changing";
  await api("set", reek, { look: "miasma", color: "#9030d0", opacity: 1 }); await settle(1200);
  const purple = await colourAt(960, 860);
  check("a change to the ability shows on the area that's already out", green(purple) < green(before.near) - 6, j(purple));
  await api("set", reek, null); await settle();
  check("taking the look off the ability clears it", await meshes() === 0 && await videos() === 0);
  await api("set", reek, "miasma"); await loaded();
  const refused = await page.evaluate(({ MOD, reek }) => game.modules.get(MOD).api.set(reek, "stinky").then(() => null, e => e.message), { MOD, reek });
  check("a look that doesn't exist is refused", /no look called "stinky"/.test(refused), refused);
  const tokenItem = await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").actor.items.getName("Howl").uuid);
  await api("set", tokenItem, "dread"); await settle();
  const kept = await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").document.delta._source.items.length);
  check("set from a token, the look goes on the creature itself", (await flagOf(howl))?.look === "dread" && kept === 0 && (await flagOf(tokenItem))?.look === "dread", j({ kept }));

  phase = "window";
  const app = ".gsre-window";
  await page.evaluate(() => game.actors.getName("RE Abomination").items.getName("Reeking Corpse").sheet.render({ force: true })); await settle();
  await page.click('.application.sheet.item .window-header [data-action="toggleControls"]'); await settle(400);
  await shot("3-menu");
  const entry = page.locator("#context-menu li, .context-menu li, .controls-dropdown li, .controls-dropdown button").filter({ hasText: "Area Look" }).first();
  check("the ability's menu has Area Look", await entry.count() === 1);
  await entry.click(); await settle(1500);
  const shown = () => page.evaluate(app => {
    const el = document.querySelector(app);
    return el && { title: el.querySelector(".window-title")?.textContent, look: el.querySelector("[name=look]").value, options: el.querySelectorAll("[name=look] option").length, colour: el.querySelector("[name=colour]")?.value,
      opacity: el.querySelector("[name=opacity]")?.value, file: !!el.querySelector("[name=file]"), reset: !!el.querySelector('[data-action="reset"]'), suggest: el.querySelector('[data-action="suggest"]')?.textContent.trim(),
      raw: [...el.querySelectorAll("label, p, button, option")].filter(e => /GSRE/.test(e.textContent)).length };
  }, app);
  const first = await shown();
  check("it opens on the look the ability has", first?.title === "Area Look: Reeking Corpse" && first.look === "miasma" && first.options === LOOKS + 2 && !first.file && !first.reset && !first.raw, j(first));
  const previewed = await page.evaluate(app => {
    const c = document.querySelector(`${app} .gsre-preview`); const { data } = c.getContext("2d").getImageData(90, 60, 40, 40);
    let g = 0; for ( let i = 0; i < data.length; i += 4 ) g += data[i + 1] - (data[i] + data[i + 2]) / 2; return g / 1600;
  }, app);
  check("its picture shows the look", previewed > 6, String(previewed));
  await shot("4-window");
  await page.selectOption(`${app} [name=look]`, "fire"); await loaded();
  check("picking another look saves it and changes the area on the map", j(await flagOf(reek)) === j({ look: "fire" }) && /scorched_?earth/i.test((await areas())[0].file), j(await areas()));
  await page.evaluate(app => { const s = document.querySelector(`${app} range-picker[name=opacity] input[type=range]`); s.value = 0.3; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })); }, app); await settle(900);
  const tuned = await shown();
  check("a slider saves only what it changed", j(await flagOf(reek)) === j({ look: "fire", opacity: 0.3 }) && tuned.reset, j({ flag: await flagOf(reek), tuned }));
  await page.click(`${app} [data-action="reset"]`); await settle(900);
  check("the reset button goes back to the look's own", j(await flagOf(reek)) === j({ look: "fire" }) && !(await shown()).reset);
  const slide = async (name, value) => { await page.evaluate(({ app, name, value }) => { const s = document.querySelector(`${app} range-picker[name=${name}] input[type=range]`); s.value = value; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true })); }, { app, name, value }); await settle(900); };
  const borderFields = () => page.evaluate(app => ["borderWidth", "borderOpacity", "borderColour"].filter(name => document.querySelector(`${app} [name=${name}]`)).length, app);
  const plain = await borderFields();
  await slide("borderWidth", 0.1); await slide("borderOpacity", 0.5);
  check("the window gives a border its width, opacity and colour", plain === 1 && await borderFields() === 3 && j(await flagOf(reek)) === j({ look: "fire", borderWidth: 0.1, borderOpacity: 0.5 }), j(await flagOf(reek)));
  await shot("4b-window-border");
  /** Whether the last thing in the window can be reached, after scrolling its settings to the end. */
  const reach = () => page.evaluate(app => {
    const fields = document.querySelector(`${app} .gsre-fields`), last = fields.lastElementChild;
    fields.scrollTop = fields.scrollHeight;
    const box = last.getBoundingClientRect(), content = fields.closest(".window-content").getBoundingClientRect();
    const at = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return { last: last.dataset.action, hit: last.contains(at), end: Math.round(box.bottom), window: Math.round(content.bottom), scrolls: fields.scrollHeight > fields.clientHeight + 1 };
  }, app);
  const tall = await reach();
  await page.setViewportSize({ width: 1600, height: 700 }); await page.evaluate(app => foundry.applications.instances.get(document.querySelector(app).id).setPosition({ height: "auto" }), app); await settle();
  const low = await reach();
  await shot("4c-window-on-a-low-screen");
  await page.setViewportSize({ width: 1600, height: 1000 }); await page.evaluate(app => foundry.applications.instances.get(document.querySelector(app).id).setPosition({ height: "auto" }), app); await settle();
  check("everything in the window can be reached, also on a low screen", [tall, low].every(r => r.last === "reset" && r.hit && r.end <= r.window) && !tall.scrolls, j({ tall, low }));
  await page.click(`${app} [name=ignoreWalls]`); await settle(900);
  const ticked = { flag: await flagOf(reek), area: await page.evaluate(() => canvas.scene.regions.contents[0].restriction.enabled) };
  check("the window has a box for going through walls", ticked.flag.ignoreWalls === true && ticked.flag.borderWidth === 0.1 && !ticked.area, j(ticked));
  await shot("4d-window-walls");
  await page.click(`${app} [name=ignoreWalls]`); await settle(900);
  check("which can be cleared", !("ignoreWalls" in await flagOf(reek)) && await page.evaluate(() => canvas.scene.regions.contents[0].restriction.enabled), j(await flagOf(reek)));
  await slide("borderWidth", 0);
  check("a width of 0 takes the border away", await borderFields() === 1 && j(await flagOf(reek)) === j({ look: "fire" }), j(await flagOf(reek)));
  await page.selectOption(`${app} [name=look]`, "custom"); await settle(900);
  check("a file of one's own can be asked for", (await shown()).file);
  await page.fill(`${app} file-picker input[type=text]`, "icons/svg/hazard.svg"); await page.keyboard.press("Tab"); await settle(1500);
  check("and is drawn", (await flagOf(reek)).file === "icons/svg/hazard.svg" && (await areas())[0].file === "icons/svg/hazard.svg" && !(await areas())[0].why, j(await areas()));
  await shot("5-own-file");
  await page.click(`${app} [data-action="browse"]`); await settle(1500);
  check("Sequencer's list of animations opens", await page.evaluate(() => [...foundry.applications.instances.values()].some(a => /sequencer/i.test(`${a.id} ${a.constructor.name} ${a.title}`)) || !!document.querySelector('[id*="sequencer"]')));
  await page.evaluate(async () => { for ( const a of [...foundry.applications.instances.values()] ) if ( /sequencer|database/i.test(`${a.id} ${a.title}`) ) await a.close(); });
  await page.selectOption(`${app} [name=look]`, "none"); await settle(900);
  const none = await shown();
  check("with no look it offers the one that suits the ability", none.look === "none" && none.suggest === "Use the suggested look: Miasma", j(none));
  await page.click(`${app} [data-action="suggest"]`); await loaded();
  check("which one click sets", j(await flagOf(reek)) === j({ look: "miasma" }));
  await page.evaluate(async () => { for ( const a of [...foundry.applications.instances.values()] ) if ( a.element?.matches(".gsre-window, .sheet") ) await a.close(); }); await settle();

  phase = "one area";
  await page.evaluate(MOD => game.modules.get(MOD).api.open(canvas.scene.regions.contents[0]), MOD); await settle(1200);
  const areaWindow = await shown();
  check("an area placed from an ability says so", areaWindow.look === "follow" && areaWindow.options === LOOKS + 3, j(areaWindow));
  await page.selectOption(`${app} [name=look]`, "blight"); await loaded();
  check("one area can have a look of its own", (await areas())[0].look === "blight" && (await flagOf(reek)).look === "miasma");
  await page.selectOption(`${app} [name=look]`, "none"); await settle(900);
  check("or none", await meshes() === 0);
  await page.selectOption(`${app} [name=look]`, "follow"); await loaded();
  await page.click(`${app} [name=ignoreWalls]`); await settle(900);
  const freed = await page.evaluate(() => canvas.scene.regions.contents[0].restriction.enabled);
  check("one area can go through walls without its ability", !freed && !("ignoreWalls" in await flagOf(reek)) && (await shown()).look === "follow");
  await page.selectOption(`${app} [name=look]`, "none"); await settle(900);
  await page.selectOption(`${app} [name=look]`, "follow"); await loaded();
  check("going back to its ability's brings the walls back too", await page.evaluate(() => canvas.scene.regions.contents[0].restriction.enabled));
  check("and can go back to its ability's", (await areas())[0].look === "miasma" && (await shown()).look === "follow");
  await page.evaluate(async () => { for ( const a of [...foundry.applications.instances.values()] ) if ( a.element?.matches(".gsre-window") ) await a.close(); await canvas.scene.regions.contents[0].sheet.render({ force: true }); }); await settle(900);
  const inConfig = await page.evaluate(() => [...canvas.scene.regions.contents[0].sheet._headerControlButtons()].some(c => c.action === "gsreLook"));
  check("the area's own settings have it in their menu", inConfig);
  await page.evaluate(() => canvas.scene.regions.contents[0].sheet.close());

  phase = "settings";
  const shapeAlpha = () => page.evaluate(() => canvas.regions._highlights.children[0]?.alpha);
  const alphas = { default: await shapeAlpha() };
  for ( const value of ["full", "faint", "hidden"] ) { await page.evaluate(({ MOD, value }) => game.settings.set(MOD, "shape", value), { MOD, value }); await settle(300); alphas[value] = await shapeAlpha(); if ( value !== "faint" ) await shot(`6-squares-${value}`); }
  await page.evaluate(() => canvas.regions.activate()); await settle(500);
  alphas.working = await shapeAlpha();
  await page.evaluate(() => canvas.tokens.activate()); await settle(500);
  alphas.after = await shapeAlpha();
  check("Foundry's squares follow the setting, and are whole in the Regions tools", alphas.default === 0 && alphas.full === 0.5 && alphas.hidden === 0 && alphas.faint > 0 && alphas.faint < 0.25 && alphas.working === 0.5 && alphas.after === alphas.hidden, j(alphas));
  await page.evaluate(MOD => game.settings.set(MOD, "show", false), MOD); await settle(500);
  check("switched off, nothing is drawn and Foundry's squares are back", await meshes() === 0 && await shapeAlpha() === 0.5 && await videos() === 0 && /switched off/.test((await areas())[0].why));
  await page.evaluate(MOD => game.settings.set(MOD, "show", true), MOD); await loaded();

  phase = "player";
  const other = await newPage();
  watch(other, "player ");
  await login(other, "RE Player");
  await other.evaluate(async () => { for ( const a of [...foundry.applications.instances.values()] ) if ( a.document instanceof User ) await a.close(); ui.sidebar.collapse?.(); return canvas.pan({ x: 1300, y: 1000, scale: 0.8 }); });
  await loaded(other);
  const seen = await greenest(960, 860, other);
  check("a player sees it too", (await areas(other))[0].drawn && green(seen) > green(before.near) + 6, j(seen));
  await shot("7-player", other);
  await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").document.update({ hidden: true })); await settle(1200);
  const hidden = { player: await areas(other), gm: await areas(), colour: await colourAt(960, 860, other) };
  check("hiding the creature hides it from players, and the GM sees it at half strength", !hidden.player[0]?.drawn && differ(hidden.colour, before.near) < 6 && hidden.gm[0].drawn && hidden.gm[0].opacity < 0.3, j(hidden));
  await page.evaluate(() => canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").document.update({ hidden: false })); await settle(1200);
  check("showing it brings it back", (await areas(other))[0]?.drawn);
  await page.evaluate(async () => {
    await canvas.scene.update({ tokenVision: true, "environment.globalLight.enabled": true, "fog.mode": CONST.FOG_EXPLORATION_MODES?.INDIVIDUAL ?? 1 });
  });
  await settle(2000); await other.waitForFunction(() => canvas.ready && !canvas.loading); await loaded(other);
  const inSight = (await areas(other))[0]?.drawn;
  await page.evaluate(() => canvas.scene.createEmbeddedDocuments("Wall", [{ c: [0, 1350, 3000, 1350] }])); await settle(1500);
  const outOfSight = { player: await areas(other), gm: await areas() };
  await shot("7b-player-out-of-sight", other);
  check("a creature out of a player's sight isn't given away by its look", inSight && !outOfSight.player[0]?.drawn && outOfSight.gm[0].drawn, j({ inSight, outOfSight }));
  await page.evaluate(() => canvas.scene.deleteEmbeddedDocuments("Wall", [], { deleteAll: true })); await settle(1500);
  check("and the look returns when the creature does", (await areas(other))[0]?.drawn);
  await page.evaluate(() => canvas.scene.update({ tokenVision: false })); await settle(2000); await loaded();
  const refusedPlayer = await other.evaluate(async ({ MOD, reek }) => { const { api } = game.modules.get(MOD); return { problems: (await api.setMany({ [reek]: "fog" })).problems, open: await api.open(fromUuidSync(reek)) }; }, { MOD, reek }).catch(e => ({ error: e.message }));
  check("a player can't change a monster's look", (await flagOf(reek)).look === "miasma" && !refusedPlayer.open, j(refusedPlayer));
  await other.evaluate(() => game.logOut?.()).catch(() => {});
  await other.context().close();

  phase = "above and gone";
  await api("set", reek, { look: "fog", above: true }); await loaded();
  const order = await page.evaluate(() => { const token = canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").mesh; const mesh = canvas.primary.children.find(c => c instanceof foundry.canvas.placeables.regions.RegionMesh); canvas.primary.sortChildren(); return canvas.primary.children.indexOf(mesh) > canvas.primary.children.indexOf(token); });
  check("'over creatures' draws it above the token", order);
  await shot("8-over-creatures");
  await api("set", reek, "miasma"); await loaded();
  const under = await page.evaluate(() => { const token = canvas.tokens.placeables.find(t => t.document.name === "RE Abomination").mesh; const mesh = canvas.primary.children.find(c => c instanceof foundry.canvas.placeables.regions.RegionMesh); canvas.primary.sortChildren(); return canvas.primary.children.indexOf(mesh) < canvas.primary.children.indexOf(token); });
  check("otherwise it lies under the token", under);
  await page.evaluate(() => game.actors.getName("RE Abomination").items.getName("Reeking Corpse").delete()); await settle(900);
  await page.evaluate(() => canvas.draw()); await loaded();
  check("an area keeps its look when the ability is gone", (await areas())[0].look === "miasma" && (await areas())[0].drawn);
  await page.evaluate(() => canvas.scene.regions.contents[0].delete()); await settle(900);
  check("removing the area removes the look and stops its video", await meshes() === 0 && await videos() === 0);

  phase = "compendium";
  const packed = await page.evaluate(async MOD => {
    const { api } = game.modules.get(MOD);
    const pack = await foundry.documents.collections.CompendiumCollection.createCompendium({ label: "RE Pack", type: "Actor" });
    await pack.importDocument(game.actors.getName("RE Abomination"));
    await api.setMany(Object.fromEntries((await api.audit(pack)).map(r => [r.uuid, "smoke"])));
    pack.clear();
    return (await api.audit(pack.collection)).map(r => `${r.item} ${r.look?.look}`);
  }, MOD);
  check("a compendium can be listed and set", j(packed) === j(["Fire Breath smoke", "Howl smoke"]), j(packed));
  const scene = await page.evaluate(async MOD => (await game.modules.get(MOD).api.audit(canvas.scene)).map(r => r.uuid), MOD);
  check("a scene lists its creatures' abilities once, on the creature", scene.length === 2 && scene.every(u => u.startsWith("Actor.")), j(scene));

  phase = "all looks";
  await page.evaluate(async MOD => {
    const looks = Object.keys(game.modules.get(MOD).api.looks());
    await canvas.scene.deleteEmbeddedDocuments("Token", [], { deleteAll: true });
    const area = (look, shape) => ({ name: look, shapes: [shape], visibility: CONST.REGION_VISIBILITY.ALWAYS, highlightMode: "coverage", levels: [canvas.level.id], restriction: { enabled: true, type: "move" }, color: "#ff6400", flags: { [MOD]: { look } } });
    await canvas.scene.createEmbeddedDocuments("Region", looks.map((look, i) => area(look, { type: "circle", x: 260 + (i % 7) * 410, y: 250 + Math.floor(i / 7) * 460, radius: 180 })));
    await canvas.scene.createEmbeddedDocuments("Drawing", looks.map((look, i) => ({ x: 80 + (i % 7) * 410, y: 436 + Math.floor(i / 7) * 460, shape: { type: "r", width: 360, height: 40 }, text: look, fontSize: 32, strokeWidth: 0, strokeAlpha: 0, fillAlpha: 0, textColor: "#ffffff" })));
  }, MOD);
  await pan(1490, 760, 0.52); await loaded(); await settle(1500);
  const every = await areas();
  check("every look is drawn with its art", every.length === LOOKS && every.every(a => a.drawn && a.file), j(every.filter(a => !a.drawn || !a.file)));
  await page.mouse.click(800, 985); await settle(1500); // videos wait for the first click
  await shot("9-all-looks-round");
  await settle(600); await shot("9b-all-looks-round-later");
  const rate = await page.evaluate(() => new Promise(done => { let n = 0; const start = performance.now(); const tick = () => { n++; performance.now() - start < 3000 ? requestAnimationFrame(tick) : done(Math.round(n / 3)); }; requestAnimationFrame(tick); }));
  check("every look at once still runs smoothly", rate >= 30, `${LOOKS} looks, ${rate} frames a second, ${await videos()} videos`);
  await page.evaluate(async MOD => {
    const looks = Object.keys(game.modules.get(MOD).api.looks());
    await canvas.scene.deleteEmbeddedDocuments("Region", [], { deleteAll: true });
    const area = (look, shape) => ({ name: look, shapes: [shape], visibility: CONST.REGION_VISIBILITY.ALWAYS, highlightMode: "coverage", levels: [canvas.level.id], restriction: { enabled: true, type: "move" }, color: "#ff6400", flags: { [MOD]: { look } } });
    await canvas.scene.createEmbeddedDocuments("Region", looks.map((look, i) => {
      const x = 80 + (i % 7) * 410, y = 70 + Math.floor(i / 7) * 460;
      return area(look, i % 3 === 0 ? { type: "cone", x, y: y + 180, radius: 360, angle: 53, rotation: 0 } : i % 3 === 1 ? { type: "line", x, y: y + 180, length: 360, width: 60, rotation: 0 } : { type: "rectangle", x, y, width: 360, height: 360 });
    }).concat(area("wind", { type: "line", x: 1000, y: 1500, length: 360, width: 60, rotation: 45 })));
  }, MOD);
  await loaded(); await settle(1500);
  await shot("10-all-looks-other-shapes");
  await page.evaluate(MOD => canvas.scene.updateEmbeddedDocuments("Region", canvas.scene.regions.map(r => ({ _id: r.id, [`flags.${MOD}`]: { look: r.name, opacity: 0.25, borderWidth: 0.06 } }))), MOD); await loaded(); await settle(900);
  await shot("11-faint-with-borders");
  const tiles = await page.evaluate(() => canvas.primary.children.filter(c => c instanceof foundry.canvas.placeables.regions.RegionMesh && c.region.document.shapes[0].type === "line").map(c => ({ size: c.shader.uniforms.tileSize, along: [...c.shader.uniforms.along], turned: c.region.document.shapes[0].rotation === 45 })));
  check("a line repeats its art at three times its width, also a turned one", tiles.length === 8 && tiles.every(t => Math.abs(t.size - 180) < 1), j(tiles));
  check("wind turns with its line", tiles.filter(t => t.turned).length === 1 && tiles.every(t => Math.abs(t.along[1] - (t.turned ? Math.SQRT1_2 : 0)) < 0.01), j(tiles));
  const winds = await page.evaluate(() => canvas.primary.children.filter(c => c instanceof foundry.canvas.placeables.regions.RegionMesh && c.region.document.name === "wind").map(c => c.shader.uniforms.wind));
  check("wind on a line is streaks, and on a circle a whirl", winds.length === 2 && winds.every(Boolean) && /whirlwind/i.test(every.find(a => a.name === "wind").file), j(winds));
  check("cones, lines and squares are drawn too", (await areas()).every(a => a.drawn && (a.file || a.name === "wind")));

  phase = "scenes";
  await page.evaluate(async () => { const s = await Scene.implementation.create({ name: "RE Empty", width: 1000, height: 1000 }); await s.view(); }); await settle(1500);
  check("leaving the scene stops everything", await meshes() === 0 && await videos() === 0);
  await page.evaluate(() => game.scenes.getName("RE Scene").view());
  await page.waitForFunction(() => canvas.scene?.name === "RE Scene" && canvas.ready, null, { timeout: 60000 });
  await loaded();
  check("coming back draws it all again", (await areas()).every(a => a.drawn && (a.file || a.name === "wind")) && await meshes() === LOOKS + 1);
  await login(); await loaded();
  check("and so does reloading Foundry", (await areas()).every(a => a.drawn && (a.file || a.name === "wind")) && await meshes() === LOOKS + 1);
  const early = await page.evaluate(async MOD => {
    const count = () => canvas.primary.children.filter(c => c instanceof foundry.canvas.placeables.regions.RegionMesh).length;
    const before = count();
    let draws = 0;
    const hook = Hooks.on("drawRegion", region => { if ( region.document.name === "RE Early" ) draws++; });
    // The area has to arrive before its layer is drawn, so that layer waits for it.
    let region;
    const group = canvas.interface, draw = group.draw;
    group.draw = async function(...args) {
      delete group.draw;
      [region] = await canvas.scene.createEmbeddedDocuments("Region", [{ name: "RE Early", shapes: [{ type: "circle", x: 500, y: 500, radius: 200 }], flags: { [MOD]: { look: "fog" } } }]);
      await new Promise(r => setTimeout(r, 100));
      return draw.apply(this, args);
    };
    await canvas.draw();
    await new Promise(r => setTimeout(r, 800));
    Hooks.off("drawRegion", hook);
    const during = count();
    await region.delete();
    await new Promise(r => setTimeout(r, 500));
    return { draws, before, during, after: count() };
  }, MOD);
  check("an area Foundry draws twice while the scene loads has one look, which goes with it", early.draws === 2 && early.during === early.before + 1 && early.after === early.before, j(early));

  phase = "clean up";
  await removeFixtures();
  check("no errors or warnings from the module", !errors.length, errors.join("\n"));
  if ( others.size ) console.log("other page errors (not from this module):", [...others].join(" | "));
  await page.evaluate(() => game.logOut?.());
} catch (e) {
  check("run finished", false, e.stack);
} finally {
  await browser?.close().catch(() => {});
}
const passed = results.filter(r => r.ok).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exitCode = passed === results.length ? 0 : 1;
