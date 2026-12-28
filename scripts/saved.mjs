/**
 * Where looks are kept: on the ability, copied to each area placed from it, or on an area of its own. The same goes for
 * whether an area ignores walls.
 */
import { MOD, readLook } from "./looks.mjs";

/** The ability an area was placed from, if it still exists and is at hand (one in a compendium may not be). */
export function sourceItem(region) {
  const uuid = region.flags.dnd5e?.item;
  if ( !uuid ) return null;
  let found = null;
  try { found = foundry.utils.fromUuidSync(uuid, { strict: false }); } catch { /* its creature is gone */ }
  return found instanceof Item ? found : null;
}

/**
 * The saved look of an area. One set on the area itself comes first, then the ability's, so a change to the ability
 * shows on areas that are already out, and last the copy made when the area was placed, for when the ability is gone.
 */
export function savedLook(region) {
  const own = region.flags[MOD];
  if ( own?.look && !own.copied ) return own;
  const item = sourceItem(region);
  return (item ? item.flags[MOD] : own) ?? null;
}

/** Whether an unlinked token holds its own copy of an ability. Until then it shares its creature's. */
export function hasOwnCopy(token, itemId) {
  return token.delta._source.items.some(item => item._id === itemId);
}

/**
 * The document a look is saved on. Saving on an ability an unlinked token shares would give that token a copy of the
 * ability, so the look goes on the creature every such token is made from.
 */
export function lookOwner(doc) {
  const token = doc instanceof Item && doc.actor?.isToken ? doc.actor.token : null;
  if ( !token || hasOwnCopy(token, doc.id) ) return doc;
  const original = token.baseActor?.items.get(doc.id);
  return original?.isOwner ? original : doc;
}

/** The part of the flag that says an area goes through walls. It isn't part of the look: it stays when that changes. */
const wallsFlag = ignore => ignore ? { ignoreWalls: true } : {};

/** Whether the areas of an ability go through walls, or whether this area does. */
export function ignoresWalls(doc) {
  return doc instanceof RegionDocument ? !doc.restriction.enabled : !!doc.flags[MOD]?.ignoreWalls;
}

/**
 * The change that saves a look, and whether walls are ignored, on an ability or an area. The flag is written whole, so
 * no old setting lingers.
 * @param {Item|RegionDocument} doc
 * @param {object} settings
 * @param {object|null} [settings.data]         The look, null to take it off, or nothing to keep it. An area placed from
 *                                              an ability has to say that it has none, or it would show the ability's.
 * @param {boolean} [settings.ignoreWalls]      Nothing to keep it. For an area this is Foundry's own setting of it.
 */
export function settingsChange(doc, { data, ignoreWalls }) {
  const isArea = doc instanceof RegionDocument;
  const { ignoreWalls: saved, ...look } = doc.flags[MOD] ?? {};
  const none = isArea && doc.flags.dnd5e?.item ? { look: "none" } : {};
  // On an area the flag is what it took over from its ability.
  const walls = wallsFlag(isArea ? saved : ignoreWalls ?? saved);
  const change = { flags: { [MOD]: _replace({ ...(data === undefined ? look : data ?? none), ...walls }) } };
  if ( isArea && ignoreWalls !== undefined ) change.restriction = { enabled: !ignoreWalls };
  return change;
}

/** What an area placed from this ability carries: a copy of its look. */
function copyOf(item) {
  const { data } = readLook(item?.flags[MOD]);
  return data ? { ...data, copied: true } : null;
}

/** The change that makes an area the same as its ability again: its look, and whether it goes through walls. */
export function followChange(region) {
  const item = sourceItem(region);
  const change = { flags: { [MOD]: _replace({ ...copyOf(item), ...wallsFlag(item ? ignoresWalls(item) : region.flags[MOD]?.ignoreWalls) }) } };
  if ( item ) change.restriction = { enabled: !ignoresWalls(item) };
  return change;
}

/**
 * Give an area that is about to be placed what its ability says: its look, and whether it goes through walls. dnd5e lets
 * walls stop every area it places.
 */
export function copySettings(region) {
  const item = sourceItem(region);
  if ( !item ) return;
  const own = region.flags[MOD];
  const flags = own?.look ? {} : copyOf(item) ?? {};
  const free = ignoresWalls(item) && !own?.ignoreWalls;
  if ( free ) Object.assign(flags, wallsFlag(true));
  if ( !foundry.utils.isEmpty(flags) ) region.updateSource({ flags: { [MOD]: flags }, ...(free ? { restriction: { enabled: false } } : {}) });
}

/**
 * Areas that are already out follow a change to whether their ability ignores walls. Each remembers what it took over, so
 * one whose walls were set by hand is left alone until the ability itself changes. One GM's screen does this for all, one
 * change after the other.
 */
export function syncWalls() {
  if ( game.user === game.users.activeGM ) syncSoon();
}

/** Many abilities changed at once are one round, and tokens take over a change to their creature's ability a moment later. */
const syncSoon = foundry.utils.debounce(() => { syncing = syncing.then(syncAll).catch(error => console.error(`${MOD} |`, error)); }, 100);

let syncing = Promise.resolve();

async function syncAll() {
  for ( const scene of game.scenes ) {
    const updates = [];
    for ( const region of scene.regions ) {
      const item = sourceItem(region);
      if ( !item || ignoresWalls(item) === !!region.flags[MOD]?.ignoreWalls ) continue;
      const { ignoreWalls: _old, ...look } = region.flags[MOD] ?? {};
      updates.push({ _id: region.id, restriction: { enabled: !ignoresWalls(item) }, flags: { [MOD]: _replace({ ...look, ...wallsFlag(ignoresWalls(item)) }) } });
    }
    if ( updates.length ) await scene.updateEmbeddedDocuments("Region", updates);
  }
}
