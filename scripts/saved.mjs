/** Where looks are kept: on the ability, copied to each area placed from it, or on an area of its own. */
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

/**
 * The change that saves a look on an ability or an area: whole, so no old setting lingers. Null takes it off. An area
 * placed from an ability has to say that it has none, or it would go on showing the ability's.
 */
export function lookChange(doc, data) {
  const none = doc instanceof RegionDocument && doc.flags.dnd5e?.item ? { look: "none" } : {};
  return { flags: { [MOD]: _replace(data ?? none) } };
}

/** What an area placed from this ability carries: a copy of its look. */
function copyOf(item) {
  const { data } = readLook(item?.flags[MOD]);
  return data ? { ...data, copied: true } : null;
}

/** The change that makes an area show its ability's look again. */
export function followChange(region) {
  return { flags: { [MOD]: _replace(copyOf(sourceItem(region)) ?? {}) } };
}

/** Copy an ability's look to an area that is about to be placed from it. */
export function copyLook(region) {
  if ( region.flags[MOD]?.look ) return;
  const copy = copyOf(sourceItem(region));
  if ( copy ) region.updateSource({ flags: { [MOD]: copy } });
}
