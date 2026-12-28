import test from "node:test";
import assert from "node:assert/strict";
import { borderDetail, fillFor, heightFor, placeArt, sameOutline, seenBy, strikeSpeed } from "../scripts/rules.mjs";

const VISIBILITY = { LAYER: 0, GAMEMASTER: 1, ALWAYS: 2, OBSERVER: 3, LAYER_UNLOCKED: 4 };

test("a circle's art is centred and as large as the circle", () => {
  assert.deepEqual(placeArt([{ type: "circle", x: 100, y: 200, width: 300, height: 300 }]), { x: 250, y: 350, half: 150, cover: true, round: true, narrow: 300, edge: 1, along: [1, 0] });
});

test("a square's art reaches its corners", () => {
  const { half, cover } = placeArt([{ type: "rectangle", x: 0, y: 0, width: 200, height: 200 }]);
  assert.ok(half > 141 && half < 142);
  assert.equal(cover, true);
});

test("a line and several shapes at once get repeated art", () => {
  assert.equal(placeArt([{ type: "line", x: 0, y: 0, width: 600, height: 50 }]).cover, false);
  assert.equal(placeArt([{ type: "circle", x: 0, y: 0, width: 100, height: 100 }, { type: "circle", x: 500, y: 0, width: 100, height: 100 }]).cover, false);
});

test("a turned line knows how narrow it is, and keeps more of itself from the soft edge", () => {
  const { narrow, edge } = placeArt([{ type: "line", x: 0, y: 0, width: 400, height: 400, narrow: 100 }]);
  assert.deepEqual([narrow, edge], [100, 0.5]);
});

test("a line or cone says which way it points, and only one round shape is round", () => {
  const { along, round } = placeArt([{ type: "line", x: 0, y: 0, width: 100, height: 400, narrow: 100, rotation: 90 }]);
  assert.ok(Math.abs(along[0]) < 1e-9 && along[1] === 1);
  assert.equal(round, false);
  const circle = { type: "circle", x: 0, y: 0, width: 100, height: 100 };
  assert.equal(placeArt([circle]).round, true);
  assert.equal(placeArt([circle, { ...circle, x: 500 }]).round, false);
});

test("lightning can be slowed down, but not flash three times as fast", () => {
  assert.deepEqual([0.1, 1, 3].map(strikeSpeed), [0.1, 1, 1.4]);
});

test("an area without size has nothing to draw", () => {
  assert.equal(placeArt([]), null);
  assert.equal(placeArt([{ type: "circle", x: 0, y: 0, width: 0, height: 0 }]), null);
});

test("'auto' follows the shape, the rest is as asked", () => {
  assert.equal(fillFor("auto", true), "cover");
  assert.equal(fillFor("auto", false), "tile");
  assert.equal(fillFor("drift", true), "drift");
});

test("who sees a look", () => {
  const see = (over = {}) => seenBy({ hidden: false, visibility: VISIBILITY.ALWAYS, isGM: false, isObserver: false, ...over }, VISIBILITY);
  assert.equal(see(), 1);
  assert.equal(see({ hidden: true }), 0);
  assert.equal(see({ hidden: true, isGM: true }), 0.5);
  assert.equal(see({ unseen: true }), 0);
  assert.equal(see({ unseen: true, isGM: true }), 1);
  assert.equal(see({ visibility: VISIBILITY.GAMEMASTER }), 0);
  assert.equal(see({ visibility: VISIBILITY.GAMEMASTER, isGM: true }), 1);
  assert.equal(see({ visibility: VISIBILITY.OBSERVER }), 0);
  assert.equal(see({ visibility: VISIBILITY.OBSERVER, isObserver: true }), 1);
  assert.equal(see({ visibility: VISIBILITY.LAYER }), 1);
});

test("an area without a floor lies on the floor of its level, never under the map", () => {
  assert.equal(heightFor({ areaBottom: -Infinity, levelBottom: 0 }), 0);
  assert.equal(heightFor({ areaBottom: -Infinity, levelBottom: 20 }), 20);
  assert.equal(heightFor({ areaBottom: 5, levelBottom: 0 }), 5);
  assert.equal(heightFor({ areaBottom: null, levelBottom: undefined }), 0);
  assert.equal(heightFor({ areaBottom: -Infinity, levelBottom: -Infinity }), 0);
});

test("the picture of a border is as detailed as its line needs, within limits", () => {
  assert.equal(borderDetail(600, 10), 1024);
  assert.equal(borderDetail(300, 2), 1024);
  assert.equal(borderDetail(100, 50), 256);
  assert.equal(borderDetail(2600, 50), 2048);
  assert.equal(borderDetail(9000, 1), 2048);
});

test("an outline is drawn again only when it changes", () => {
  const outline = [[1, 2, 3], [0, 0, 10, 0, 10, 10]];
  assert.equal(sameOutline(null, outline), false);
  assert.equal(sameOutline(outline, [[1, 2, 3], [0.01, 0, 10, 0, 10, 10]]), true);
  assert.equal(sameOutline(outline, [[1, 2, 3], [0, 0, 12, 0, 10, 10]]), false);
  assert.equal(sameOutline(outline, [[1, 2, 3]]), false);
});
