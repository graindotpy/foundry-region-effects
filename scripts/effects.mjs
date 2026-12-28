/** Draws the looks of the areas on the map. */
import { MOD, fullLook } from "./looks.mjs";
import { SHAPE_STRENGTH, heightFor, seenBy } from "./rules.mjs";
import { findFile } from "./art.mjs";
import { LookPainter } from "./painter.mjs";
import { lookShader } from "./shader.mjs";
import { ignoresWalls, savedLook } from "./saved.mjs";

/** The drawn looks, by the Region object on the canvas. */
const drawn = new Map();

class RegionEffect {
  constructor(region) {
    this.region = region;
    // Foundry's own mesh of a region: cut off at walls, and moving with the creature it belongs to.
    this.mesh = new foundry.canvas.placeables.regions.RegionMesh(region, lookShader());
    this.mesh.eventMode = "none";
    this.painter = new LookPainter(this.mesh.shader);
    if ( !region.isPreview ) this.mesh.shader.born = performance.now();
    canvas.primary.addChild(this.mesh);
  }

  setLook(look) {
    // Art that wasn't found is looked for again: JB2A may have signed up with Sequencer since.
    const same = foundry.utils.equals(look, this.painter.chosen);
    if ( same && (this.painter.file || !look.art) ) return;
    this.painter.setLook(look);
    this.refreshShape();
  }

  /** The area moved, turned, changed size or met a wall. Runs on every frame while its creature walks. */
  refreshShape() {
    const { shapes, polygons, bounds } = this.region.animationState;
    const whole = shapes.filter(shape => !shape.hole).map(shape => {
      const { x, y, width, height } = shape.bounds;
      return { type: shape.type, x, y, width, height, narrow: shape.type === "line" ? shape.width : undefined, rotation: ["line", "cone"].includes(shape.type) ? shape.rotation : 0 };
    });
    this.painter.fit({ shapes: whole, polygons, bounds, square: canvas.grid.size });
  }

  /** Who sees it, and what it lies on top of. */
  refreshState() {
    const { region: { document, isPreview, hasPreview }, mesh, painter: { look } } = this;
    const { DRAWINGS, TOKENS } = foundry.canvas.groups.PrimaryCanvasGroup.SORT_LAYERS;
    mesh.alpha = hasPreview ? 0 : seenBy({
      hidden: !isPreview && !document.active, unseen: document.attachment.token?.object?.isVisible === false, visibility: document.visibility, isGM: game.user.isGM,
      isObserver: document.testUserPermission(game.user, "OBSERVER")
    }, CONST.REGION_VISIBILITY);
    mesh.visible = mesh.alpha > 0;
    const ground = heightFor({ areaBottom: document.elevation.bottom, levelBottom: canvas.level?.elevation.bottom });
    mesh.elevation = look.above ? Math.max(ground, document.attachment.token?.elevation ?? ground) : ground;
    mesh.sortLayer = look.above ? TOKENS + 50 : DRAWINGS + 50;
    canvas.primary.sortDirty = true;
  }

  destroy() {
    this.painter.destroy();
    if ( !this.mesh.destroyed ) this.mesh.destroy();
  }
}

/** Tone down Foundry's coloured shape of an area under a look, except while someone is working on the area. */
function refreshFoundryShape(region, hasLook) {
  const shape = region.layer._highlights?.children.find(mesh => mesh.region === region);
  if ( !shape ) return;
  const working = region.layer.active || region.controlled || region.hover;
  shape.alpha = SHAPE_STRENGTH[hasLook && !working ? game.settings.get(MOD, "shape") : "full"];
}

/** Whether another Region object has taken this one's place on the canvas. Previews never are the area's own object. */
const replaced = region => !region.isPreview && region.document.object !== region;

/**
 * An area was put on the canvas. One made while the scene still loads is put there twice, and Foundry doesn't say that
 * the first is gone.
 */
export function drawRegion(region) {
  for ( const other of [...drawn.keys()] ) if ( replaced(other) ) removeRegion(other);
  refreshRegion(region, { moved: true });
}

/** Bring one area's look up to date. */
export function refreshRegion(region, { moved = false } = {}) {
  if ( region.destroyed || !canvas.primary ) return;
  if ( replaced(region) ) return removeRegion(region);
  const look = game.settings.get(MOD, "show") ? fullLook(savedLook(region.document)) : null;
  let effect = drawn.get(region);
  if ( !look ) {
    if ( !effect ) return;
    removeRegion(region);
  }
  else {
    if ( !effect ) drawn.set(region, effect = new RegionEffect(region));
    effect.setLook(look);
    if ( moved ) effect.refreshShape();
    effect.refreshState();
  }
  refreshFoundryShape(region, !!look);
}

export function removeRegion(region) {
  drawn.get(region)?.destroy();
  drawn.delete(region);
}

export function removeAll() {
  for ( const region of [...drawn.keys()] ) removeRegion(region);
}

/** Bring every area on the map up to date. */
export function refreshAll() {
  if ( !canvas?.ready ) return;
  for ( const region of canvas.regions.placeables ) refreshRegion(region);
}

/** What this user can see changed: areas around creatures come and go with them. */
export function refreshSight() {
  if ( game.user.isGM ) return;
  for ( const [region, effect] of drawn ) if ( region.document.attachment.token ) effect.refreshState();
}

/** What is drawn for each area on the map, and why not if nothing is. */
export function describeAreas() {
  if ( !canvas?.ready ) return [];
  return canvas.regions.placeables.map(region => {
    const saved = savedLook(region.document);
    const effect = drawn.get(region);
    const { mesh, painter } = effect ?? {};
    let why = null;
    if ( !game.settings.get(MOD, "show") ) why = "looks are switched off on this screen";
    else if ( !effect ) why = "no look on the area or its ability";
    else if ( !mesh.visible ) why = "hidden from this user";
    else if ( painter.look.art && !findFile(painter.look.art) ) why = `only its colour: ${painter.look.art} isn't in Sequencer's database`;
    else if ( painter.look.art && !painter.hasArt ) why = "only its colour: the animation hasn't loaded";
    return {
      name: region.document.name, uuid: region.document.uuid, look: saved?.look ?? null, ignoreWalls: ignoresWalls(region.document), drawn: !!mesh?.visible, why,
      file: painter?.file ?? null, elevation: mesh?.elevation ?? null, opacity: mesh ? mesh.alpha * painter.look.opacity : null
    };
  });
}
