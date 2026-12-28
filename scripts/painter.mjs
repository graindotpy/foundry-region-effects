/** Everything one drawn look needs: its shader, its art and its soft edge. Used on the map and in the preview. */
import { borderDetail, fillFor, placeArt, sameOutline, strikeSpeed } from "./rules.mjs";
import { findFile, give, take } from "./art.mjs";
import { FILL, lookShader } from "./shader.mjs";

/** The side of the little picture that says how far each spot is from the edge. */
const EDGE = 256;

const rgb = colour => [...new PIXI.Color(colour).toRgbArray()].slice(0, 3);

/** Clear a square picture and lay an outline on it, ready to be filled or drawn along. */
function trace(pen, size, side, outline, filter = "none") {
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, size, size);
  pen.filter = filter;
  pen.setTransform(size / side, 0, 0, size / side, 0, 0);
  pen.beginPath();
  for ( const points of outline ) {
    for ( let i = 0; i < points.length; i += 2 ) i ? pen.lineTo(points[i], points[i + 1]) : pen.moveTo(points[i], points[i + 1]);
    pen.closePath();
  }
}

export class LookPainter {
  /** @param {PIXI.Shader} [shader]  The shader to paint with. A new one unless something else made it. */
  constructor(shader = lookShader().create()) {
    this.shader = shader;
    const edge = document.createElement("canvas");
    edge.width = edge.height = EDGE;
    this.#pen = edge.getContext("2d");
    this.#edge = PIXI.Texture.from(edge);
    Object.assign(shader.uniforms, { edge: this.#edge, border: PIXI.Texture.EMPTY, art: PIXI.Texture.EMPTY });
  }

  /** @type {CanvasRenderingContext2D} */
  #pen;

  #edge;

  /** The picture of the border, made only for a look that has one. */
  #border = null;

  /** @type {CanvasRenderingContext2D|null} */
  #borderPen = null;

  /** What both pictures were last drawn from. */
  #outline = null;

  /** The art in use, as [file, speed]. */
  #taken = null;

  #texture = null;

  #destroyed = false;

  /** The look to paint, from `fullLook`. */
  chosen = null;

  /** The same as it is painted here: some looks have other art in areas that aren't round. */
  look = null;

  /** Whether the area is round. Null until it is known. */
  #round = null;

  /** The file its art comes from. Null if the look has none, or it can't be found. */
  get file() {
    return this.#taken?.[0] ?? null;
  }

  /** Whether the art is on show. Until then, or without it, a look is its drifting colour alone. */
  get hasArt() {
    return !!this.#texture;
  }

  /** Paint another look: its settings at once, its art as soon as that has loaded. */
  setLook(look) {
    this.chosen = look;
    this.#apply();
  }

  #apply() {
    const { elsewhere, ...usual } = this.chosen;
    const look = this.look = elsewhere && this.#round === false ? { ...usual, ...elsewhere } : usual;
    const { uniforms } = this.shader;
    uniforms.colour = rgb(look.colour);
    uniforms.borderColour = [...rgb(look.borderColour), look.borderWidth ? look.borderOpacity : 0];
    uniforms.core = look.core;
    uniforms.recolour = look.recolour;
    uniforms.levels = look.levels ?? [0, 1];
    uniforms.hazeFloor = look.hazeFloor ?? 0.25;
    uniforms.gloss = look.gloss ?? 0;
    uniforms.lightning = look.lightning ?? 0;
    uniforms.wind = look.wind ?? 0;
    uniforms.opacity = look.opacity;
    uniforms.intensity = look.intensity;
    this.shader.speed = look.speed;
    // Which art it takes depends on the area.
    if ( this.#round !== null ) this.#useArt(findFile(look.art), look.lightning ? strikeSpeed(look.speed) : look.speed);
  }

  async #useArt(file, speed) {
    const old = this.#taken;
    if ( (old?.[0] ?? null) === file && (!file || old[1] === speed) ) return this.#showArt();
    const taken = this.#taken = file ? [file, speed] : null;
    this.#texture = null;
    this.#showArt();
    const loading = file ? take(file, speed) : null;
    if ( old ) give(...old);
    if ( !loading ) return;
    const texture = await loading;
    if ( this.#destroyed || this.#taken !== taken ) return;
    this.#texture = texture;
    this.#showArt();
  }

  #showArt() {
    const { shader: { uniforms }, look } = this;
    uniforms.art = this.#texture ?? PIXI.Texture.EMPTY;
    uniforms.artAlpha = this.#texture ? look.artAlpha : 0;
    uniforms.haze = this.#texture ? look.haze : Math.max(look.haze, 0.5);
  }

  /**
   * Fit the look to an area.
   * @param {object} area
   * @param {{type: string, x: number, y: number, width: number, height: number, narrow?: number, rotation?: number}[]} area.shapes
   *        Its whole shapes, with how wide a line is and which way it points.
   * @param {{points: number[]}[]} area.polygons   What walls leave of them.
   * @param {{x: number, y: number, width: number, height: number}} area.bounds  The bounds of those polygons.
   * @param {number} area.square                   The size of a grid square.
   */
  fit({ shapes, polygons, bounds, square }) {
    const place = placeArt(shapes);
    if ( !place || !(bounds.width > 0 && bounds.height > 0) ) return;
    if ( place.round !== this.#round ) {
      this.#round = place.round;
      this.#apply();
    }
    const { shader: { uniforms }, look } = this;
    uniforms.along = place.along;
    uniforms.middle = [place.x, place.y];
    uniforms.artHalf = place.half * look.pad * look.size;
    uniforms.tileSize = Math.min(look.tile * square, 3 * place.narrow) * look.size;
    uniforms.hazeSize = 1.6 * square * look.size;
    uniforms.fill = FILL[fillFor(look.fill, place.cover)];
    // Up to a border, a look fades less.
    const soft = look.edge * place.edge * (look.borderWidth ? 0.4 : 1);
    this.#drawEdge(polygons, bounds, soft * square, look.borderWidth * square);
  }

  /** Draw the pictures of the soft edge and the border, unless the area has only moved since the last time. */
  #drawEdge(polygons, bounds, width, border) {
    // A small area has to keep a middle that isn't faded.
    const fade = Math.min(width, Math.min(bounds.width, bounds.height) / 4);
    const side = Math.max(bounds.width, bounds.height) + 2 * fade;
    const left = bounds.x - fade, top = bounds.y - fade;
    this.shader.uniforms.edgeFrame = [left, top, 1 / side];
    const outline = polygons.map(({ points }) => points.map((at, i) => at - (i % 2 ? top : left)));
    if ( sameOutline(this.#outline, [[fade, side, border], ...outline]) ) return;
    this.#outline = [[fade, side, border], ...outline];

    const soft = this.#pen;
    trace(soft, EDGE, side, outline, `blur(${Math.max(0.5, fade * EDGE / side / 2)}px)`);
    soft.fill("evenodd");
    this.#edge.baseTexture.update();
    this.#drawBorder(outline, side, border);
  }

  #drawBorder(outline, side, width) {
    if ( !width ) return this.#dropBorder();
    const size = borderDetail(side, width);
    const pen = this.#borderPen ??= document.createElement("canvas").getContext("2d");
    if ( pen.canvas.width !== size ) {
      this.#border?.destroy(true);
      pen.canvas.width = pen.canvas.height = size;
      this.#border = PIXI.Texture.from(pen.canvas);
    }
    // A line around the outline, less its outer half and a hair more: the area's own rim is cut off without smoothing.
    const hair = Math.max(1, side / size);
    trace(pen, size, side, outline);
    pen.lineJoin = "round";
    pen.lineWidth = 2 * (width + hair);
    pen.stroke();
    pen.globalCompositeOperation = "destination-out";
    pen.lineWidth = 2 * hair;
    pen.stroke();
    pen.globalCompositeOperation = "destination-in";
    pen.fill("evenodd");
    pen.globalCompositeOperation = "source-over";
    this.#border.baseTexture.update();
    this.shader.uniforms.border = this.#border;
  }

  #dropBorder() {
    this.shader.uniforms.border = PIXI.Texture.EMPTY;
    this.#border?.destroy(true);
    this.#border = this.#borderPen = null;
  }

  destroy() {
    this.#destroyed = true;
    if ( this.#taken ) give(...this.#taken);
    this.#edge.destroy(true);
    this.#border?.destroy(true);
  }
}
