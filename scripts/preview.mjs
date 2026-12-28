/** A small moving picture of a look, painted the way the map paints it. */
import { LookPainter } from "./painter.mjs";

const SIZE = 220;
const SQUARE = 34;

/** The area shown, as corners in squares from the middle. */
const OUTLINES = {
  line: [[-2.8, -0.5], [2.8, -0.5], [2.8, 0.5], [-2.8, 0.5]],
  cone: [[-2.6, 0], [2.4, -2.5], [2.4, 2.5]],
  rectangle: [[-2.5, -2.5], [2.5, -2.5], [2.5, 2.5], [-2.5, 2.5]],
  circle: Array.from({ length: 48 }, (_, i) => [2.6 * Math.cos(i * Math.PI / 24), 2.6 * Math.sin(i * Math.PI / 24)])
};

export class LookPreview {
  /** @param {HTMLCanvasElement} picture  Where to show it. */
  constructor(picture, look, shape) {
    picture.width = picture.height = SIZE;
    this.#pen = picture.getContext("2d");
    const quad = new PIXI.Geometry()
      .addAttribute("aVertexPosition", [0, 0, SIZE, 0, SIZE, SIZE, 0, SIZE], 2)
      .addIndex([0, 1, 2, 0, 2, 3]);
    this.#mesh = new PIXI.Mesh(quad, this.#painter.shader);
    this.#target = PIXI.RenderTexture.create({ width: SIZE, height: SIZE });
    this.show(look, shape);
    this.#timer = setInterval(() => this.#draw(), 50);
  }

  /** Whether a preview can be made: it borrows the map's renderer. */
  static get available() {
    return !!canvas?.app?.renderer;
  }

  #painter = new LookPainter();

  #mesh;

  #pen;

  #target;

  #timer;

  show(look, shape) {
    if ( !look ) return;
    const type = Object.hasOwn(OUTLINES, shape) ? shape : "circle";
    const points = OUTLINES[type].flat().map(at => SIZE / 2 + at * SQUARE);
    const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2);
    const x = Math.min(...xs), y = Math.min(...ys);
    const bounds = { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    this.#painter.setLook(look);
    this.#painter.fit({ shapes: [{ type, ...bounds }], polygons: [{ points }], bounds, square: SQUARE });
    this.#draw();
  }

  #draw() {
    const pen = this.#pen;
    pen.fillStyle = "#6d675d";
    pen.fillRect(0, 0, SIZE, SIZE);
    pen.strokeStyle = "rgba(0, 0, 0, 0.25)";
    pen.beginPath();
    for ( let at = SIZE / 2 - 3.5 * SQUARE; at < SIZE; at += SQUARE ) {
      pen.moveTo(at, 0); pen.lineTo(at, SIZE);
      pen.moveTo(0, at); pen.lineTo(SIZE, at);
    }
    pen.stroke();
    if ( !LookPreview.available ) return;
    this.#painter.shader._preRender({ _cachedTint: [1, 1, 1, 1] });
    const { renderer } = canvas.app;
    renderer.render(this.#mesh, { renderTexture: this.#target, clear: true });
    pen.drawImage(renderer.extract.canvas(this.#target), 0, 0, SIZE, SIZE);
  }

  destroy() {
    clearInterval(this.#timer);
    this.#painter.destroy();
    this.#mesh.destroy();
    this.#target.destroy(true);
  }
}
