/** Where, how large and for whom a look is drawn. No Foundry globals. */

/** How far a shape reaches from its middle, as a share of half its longer side. A circle's art needn't reach corners. */
const REACH = { circle: 1, ellipse: 1, ring: 1, emanation: 1.12 };

/** Shapes one picture suits even when they are long and thin on the map. */
const ROUND = new Set(["circle", "ring", "emanation"]);

/**
 * Where a look's art goes, from the whole shapes of an area: walls cut the art off, they don't shrink or move it.
 * @param {{type: string, x: number, y: number, width: number, height: number, narrow?: number, rotation?: number}[]} shapes
 *        Each shape's bounds, for a line how wide it is, which its bounds don't say once it is turned, and for a line or
 *        cone which way it points, in degrees.
 * @returns {{x: number, y: number, half: number, cover: boolean, round: boolean, narrow: number, edge: number, along: number[]}|null}
 *          The middle, how far from it the art has to reach, whether a single picture suits the area, whether it is one
 *          round shape, how wide its narrowest shape is, how much of the look's soft edge it can take, and the way it
 *          points.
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
  const narrow = Math.min(...real.map(shape => shape.narrow ?? Math.min(shape.width, shape.height)));
  // A soft edge eats the point of a cone and most of a line.
  const edge = real.every(shape => ROUND.has(shape.type)) ? 1 : 0.5;
  const round = real.length === 1 && ROUND.has(real[0].type);
  const turn = (real.length === 1 ? real[0].rotation ?? 0 : 0) * Math.PI / 180;
  return { x: (left + right) / 2, y: (top + bottom) / 2, half, cover, round, narrow, edge, along: [Math.cos(turn), Math.sin(turn)] };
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

/** How fast lightning goes for a speed. It stops short of the highest ones: quicker flashes can make people ill. */
export const strikeSpeed = speed => Math.min(speed, 1.4);

/**
 * How many pixels wide the picture of a border is: one for each of the map's, so that its rim is as sharp as the map, and
 * more for a thin line, within what any graphics card takes.
 */
export const borderDetail = (side, width) => Math.min(2048, Math.max(256, 2 ** Math.ceil(Math.log2(side * Math.max(1, 6 / width)))));

/** Whether two outlines, as lists of numbers, are the same to the eye. */
export function sameOutline(a, b) {
  return !!a && a.length === b.length && a.every((points, i) => points.length === b[i].length && points.every((at, k) => Math.abs(at - b[i][k]) < 0.05));
}

/** Foundry's coloured shape under a look: as strong as Foundry draws it, faint, or gone. */
export const SHAPE_STRENGTH = { full: 0.5, faint: 0.14, hidden: 0 };
