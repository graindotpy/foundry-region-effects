/** Where, how large and for whom a look is drawn. No Foundry globals. */

/** How far a shape reaches from its middle, as a share of half its longer side. A circle's art needn't reach corners. */
const REACH = { circle: 1, ellipse: 1, ring: 1, emanation: 1.12 };

/** Shapes one picture suits even when they are long and thin on the map. */
const ROUND = new Set(["circle", "ring", "emanation"]);

/**
 * Where a look's art goes, from the whole shapes of an area: walls cut the art off, they don't shrink or move it.
 * @param {{type: string, x: number, y: number, width: number, height: number}[]} shapes  Each shape's bounds.
 * @returns {{x: number, y: number, half: number, cover: boolean}|null}  The middle, how far from it the art has to
 *          reach, and whether a single picture suits the area.
 */
export function placeArt(shapes) {
  const real = shapes.filter(shape => shape.width > 0 && shape.height > 0);
  if ( !real.length ) return null;
  const left = Math.min(...real.map(shape => shape.x)), top = Math.min(...real.map(shape => shape.y));
  const right = Math.max(...real.map(shape => shape.x + shape.width)), bottom = Math.max(...real.map(shape => shape.y + shape.height));
  const width = right - left, height = bottom - top;
  const reach = real.length === 1 ? REACH[real[0].type] : undefined;
  const half = reach ? reach * Math.max(width, height) / 2 : Math.hypot(width, height) / 2;
  const cover = real.length === 1 && (ROUND.has(real[0].type) || Math.max(width, height) / Math.min(width, height) < 1.3);
  return { x: (left + right) / 2, y: (top + bottom) / 2, half, cover };
}

/** Whether a look is drawn as one picture, repeated, or drifting. */
export function fillFor(fill, cover) {
  return fill === "auto" ? (cover ? "cover" : "tile") : fill;
}

/**
 * How strongly someone sees an area's look: 1, 0, or a half for a GM looking at an area that is hidden from players.
 * Foundry's two "only on the Regions layer" choices are about its coloured shape, so they don't hide a look.
 * `unseen` is an area around a creature this player can't see right now: its look would give the creature away, because
 * players also see the map where they have been before.
 */
export function seenBy({ hidden, unseen, visibility, isGM, isObserver }, { GAMEMASTER, OBSERVER }) {
  if ( hidden ) return isGM ? 0.5 : 0;
  if ( unseen && !isGM ) return 0;
  if ( visibility === GAMEMASTER ) return isGM ? 1 : 0;
  if ( visibility === OBSERVER ) return isObserver ? 1 : 0;
  return 1;
}

/**
 * The height a look is drawn at. An area with no floor of its own lies on the floor of the level: its elevation is
 * minus infinity, which would put it under the map.
 */
export function heightFor({ areaBottom, levelBottom }) {
  const floor = Number.isFinite(levelBottom) ? levelBottom : 0;
  return Number.isFinite(areaBottom) ? Math.max(areaBottom, floor) : floor;
}

/** Foundry's coloured shape under a look: as strong as Foundry draws it, faint, or gone. */
export const SHAPE_STRENGTH = { full: 0.5, faint: 0.14, hidden: 0 };
