/**
 * [Grainserver] Region Effects
 * Gives the areas of abilities an animated look. A look is a flag on the ability, copied to each region placed from it.
 */
import { MOD } from "./looks.mjs";
import { hasArea } from "./abilities.mjs";
import { api } from "./api.mjs";
import { drawRegion, refreshAll, refreshRegion, refreshSight, removeAll, removeRegion } from "./effects.mjs";
import { copySettings, syncWalls } from "./saved.mjs";
import { LookWindow, canSetLook } from "./window.mjs";

/** Whether what this module saves changed. */
const changed = changes => foundry.utils.hasProperty(changes, `flags.${MOD}`);

Hooks.once("init", () => {
  game.settings.register(MOD, "show", {
    name: "GSRE.Settings.Show.Name", hint: "GSRE.Settings.Show.Hint", scope: "client", config: true, type: Boolean, default: true, onChange: refreshAll
  });
  game.settings.register(MOD, "shape", {
    name: "GSRE.Settings.Shape.Name", hint: "GSRE.Settings.Shape.Hint", scope: "client", config: true, type: String, default: "hidden",
    choices: { full: "GSRE.Settings.Shape.Full", faint: "GSRE.Settings.Shape.Faint", hidden: "GSRE.Settings.Shape.Hidden" }, onChange: refreshAll
  });
  game.modules.get(MOD).api = api;
});

Hooks.once("ready", () => {
  // A player may have changed an ability while no GM was there.
  syncWalls();
  if ( game.user.isGM && !game.modules.get("jb2a_patreon")?.active ) ui.notifications.warn("GSRE.NoArt", { localize: true });
});

// JB2A tells Sequencer about its animations on this hook. Areas drawn before that have only their colour.
Hooks.once("sequencer.ready", () => setTimeout(refreshAll));

/* ---- Areas on the map ---- */

Hooks.on("preCreateRegion", copySettings);
Hooks.on("drawRegion", drawRegion);
Hooks.on("refreshRegion", (region, flags) => refreshRegion(region, { moved: !!flags.refreshGeometry }));
Hooks.on("destroyRegion", removeRegion);
Hooks.on("canvasTearDown", removeAll);
Hooks.on("sightRefresh", refreshSight);

/* ---- Changes to a saved look ---- */

Hooks.on("updateRegion", (region, changes) => {
  if ( region.object && changed(changes) ) refreshRegion(region.object);
  if ( changed(changes) || "name" in changes || "restriction" in changes ) LookWindow.find(region)?.render();
});
Hooks.on("updateItem", (item, changes) => {
  // Tokens take over a change to their creature's ability a moment later.
  if ( changed(changes) ) {
    setTimeout(refreshAll);
    syncWalls();
  }
  if ( changed(changes) || "name" in changes ) LookWindow.find(item)?.render();
});
for ( const hook of ["deleteItem", "deleteRegion"] ) Hooks.on(hook, doc => LookWindow.find(doc)?.close());

/* ---- Buttons ---- */

Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
  const doc = app.document;
  const fits = doc instanceof RegionDocument || (doc instanceof Item && hasArea(doc));
  if ( !fits || !canSetLook(doc) ) return;
  controls.push({ icon: "fa-solid fa-smog", label: "GSRE.Button", action: "gsreLook", onClick: () => LookWindow.open(doc) });
});
