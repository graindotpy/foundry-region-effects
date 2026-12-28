# [Grainserver] Region Effects

A Foundry VTT v14 module for dnd5e that gives the regions placed by abilities an animated look. The GM-facing guide is
[GUIDE.md](GUIDE.md).

## Install

Manifest URL:

```
https://github.com/graindotpy/foundry-region-effects/releases/latest/download/module.json
```

Foundry v14 only (verified 14.371, with dnd5e 6.1.2). Needs [Sequencer](https://foundryvtt.com/packages/sequencer) 4,
whose database is how JB2A's files are found, and the JB2A Patreon pack (`jb2a_patreon`).

## Setting looks from a script

A look is a flag, so it can be part of the data a creature is made from:

```js
flags: { "grainserver-region-effects": { look: "miasma" } }                 // on the item
flags: { "grainserver-region-effects": { look: "miasma", opacity: 0.4 } }   // with settings
flags: { "grainserver-region-effects": { look: "miasma", opacity: 0.2, borderWidth: 0.1, borderColour: "#74ad3a" } } // faint, with a clear border
```

| Setting | Values |
| --- | --- |
| `look` | A name from the list below, or `custom` |
| `colour` | `#rrggbb` (`color` works too) |
| `opacity` | 0 to 1. The border has its own. |
| `intensity` | 0 (an even tint) to 2 (bold), how much the pattern stands out. 1 is the look's own. |
| `size` | 0.25 to 4, the size of the pattern |
| `speed` | 0.1 to 3, of the art and of everything the shader moves |
| `borderWidth` | 0 to 0.5 grid squares. 0, the default, is no border. 0.1 is a clear line. |
| `borderOpacity` | 0.05 to 1, 0.9 if left out |
| `borderColour` | `#rrggbb` (`borderColor` works too), the look's colour if left out |
| `above` | `true` to draw over creatures |
| `file` | A path, or a path in Sequencer's database such as `jb2a.fog_cloud.01.white`. Required for `custom`. |
| `fill` | `auto`, `cover` (one picture), `tile` (repeated) or `drift` (two repeats sliding over each other) |

Looks: `miasma` `fog` `chill` `smoke` `dread` `darkness` `ice` `fire` `decay` `blight` `holy` `arcane` `storm` `wind`
`slime` `blood` `oil` `web` `vines` `lava` `tentacles` `blades`.

The same flag works on a region, where it wins over the one of the ability.

### Walls

dnd5e lets walls stop every area it places (`restriction: { enabled: true, type: "move" }` on the region). An ability with
`ignoreWalls: true` in the flag gets areas that go through them, with or without a look:

```js
flags: { "grainserver-region-effects": { ignoreWalls: true } }
flags: { "grainserver-region-effects": { look: "decay", opacity: 0.3, borderWidth: 0.1, ignoreWalls: true } }
```

It isn't part of the look: in the API, an object without `ignoreWalls` leaves it as it was, `{ ignoreWalls: true }` alone
leaves the look as it was, and `null` takes off only the look. On a region the API and the window change the region's own
`restriction.enabled`.

### API

`game.modules.get("grainserver-region-effects").api`, ready from the `init` hook.

| Call | What it does |
| --- | --- |
| `looks()` | Every look by name, with its label, colour and opacity. |
| `await audit(target)` | Every ability that places an area: `{ actor, item, uuid, areas, look, ignoreWalls, suggestion }`. `target` is an actor, item, scene, compendium, uuid, compendium id or a list. Everything in the world's sidebar if left out. |
| `suggest(item)` | The look that suits an item by its name, damage and description, or `null`. |
| `await set(target, look)` | Gives an item or region a look: a name, an object with settings (also `ignoreWalls`), or `null` for none. Throws on a mistake. |
| `await setMany({ [uuid]: look })` | The same in bulk. Resolves to `{ written, cleared, missing, problems }`. Nothing is saved for a uuid under `problems`. |
| `await applySuggestions(target, { overwrite, dryRun })` | Gives every ability without a look its suggestion. Resolves to `{ wanted, undecided }`, plus what `setMany` returns unless it was a dry run. |
| `areas()` | What is drawn for each area on the map, and why not if nothing is. |
| `open(document)` | Opens the window for an item or region. |

A whole creature, compendium or world in two steps:

```js
const { api } = game.modules.get("grainserver-region-effects");
console.table(await api.audit(actor));
await api.setMany({ [item.uuid]: "miasma", [other.uuid]: { look: "fire", colour: "#5fd13b" } });
```

## How it works

- dnd5e 6 places an ability's area as a region, attached to the token for emanations. `preCreateRegion` copies the look
  of the ability in `flags.dnd5e.item` to the region, marked `copied`. While the ability exists its current look is the
  one shown, so changes reach areas that are already out. The copy is for when it is gone.
- The same hook switches off the region's `restriction` if the ability ignores walls, and leaves `ignoreWalls` in the
  region's flag as a note of what it took over. When the ability changes, the active GM's client updates the areas whose
  note differs, so one whose walls were set by hand stays as it is.
- `scripts/effects.mjs` adds a `RegionMesh` with a shader of our own to `canvas.primary`, between the drawings and the
  tokens. That is Foundry's own geometry for the region, so walls cut it and it moves with the token on every frame.
- `scripts/shader.mjs` paints the art (cover, repeated or drifting), a drifting haze under it, shine, lightning and wind of its
  own, and a soft edge.
  `scripts/painter.mjs` feeds it. The soft edge is a small blurred picture of the region's polygons,
  and the border a sharper one, both redrawn only when the outline changes and not when it moves.
- One video element serves every area with the same file and speed (`scripts/art.mjs`), and stops with the last.
- An item on an unlinked token that the token shares with its actor is saved on the actor, so the token doesn't get a
  copy of the item.

## Development

- `npm test` runs the unit tests.
- `node tests/live/run-live.mjs [instance]` runs the live test on a private Foundry v14 instance with FoundryKeeper's
  `fk-live` tool (Adam-PC, with `FK_LIVE_HOME` set to the `live-test-v14` folder). It needs Sequencer's zip in
  `animation-test-modules` there and a copy of JB2A (`JB2A`). Screenshots go to `region-effects-shots`.

## Releases

Every merge to `main` publishes a GitHub release (`.github/workflows/release.yml`): version = MAJOR.MINOR from
`module.json` plus the workflow run number, and the zip + `module.json` are attached so the manifest URL above
always points at the latest build.
