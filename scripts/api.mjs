/** The module's API: list the abilities that place areas, and give them looks one at a time or in bulk. */
import { FILLS, LOOKS, MOD, readLook, readSettings, trimLook } from "./looks.mjs";
import { areasOf, suggestFor } from "./abilities.mjs";
import { hasOwnCopy, ignoresWalls, lookOwner, settingsChange } from "./saved.mjs";
import { describeAreas } from "./effects.mjs";
import { LookWindow } from "./window.mjs";

/** Every look by name, with the colour and strength it has unless a saved one says otherwise. */
function looks() {
  return Object.fromEntries(Object.entries(LOOKS).map(([id, { colour, opacity, fill, art, elsewhere }]) =>
    [id, { label: game.i18n.localize(`GSRE.Look.${id}`), colour, opacity, fill, art, artElsewhere: elsewhere ? elsewhere.art : art }]));
}

/** The items of an actor, a scene's creatures, a compendium, a list of those, or by default the whole world. */
async function itemsIn(target) {
  if ( typeof target === "string" ) {
    const found = game.packs.get(target) ?? await foundry.utils.fromUuid(target);
    if ( !found ) throw new Error(`Nothing found for "${target}"`);
    target = found;
  }
  if ( target === undefined || target === null ) return [...game.items, ...game.actors.contents.flatMap(actor => actor.items.contents)];
  if ( target instanceof Item ) return [target];
  if ( target instanceof Actor ) return target.items.contents;
  if ( target instanceof Scene ) {
    const items = new Map();
    for ( const token of target.tokens ) {
      for ( const item of token.actor?.items ?? [] ) {
        const kept = token.actorLink || !token.baseActor || hasOwnCopy(token, item.id) ? item : token.baseActor.items.get(item.id) ?? item;
        items.set(kept.uuid, kept);
      }
    }
    return [...items.values()];
  }
  if ( target instanceof foundry.documents.collections.CompendiumCollection ) return itemsIn(await target.getDocuments());
  if ( target.document ) return itemsIn(target.document.actor ?? target.document);
  if ( target.documentName === "Token" ) return itemsIn(target.actor ?? []);
  if ( typeof target[Symbol.iterator] === "function" ) {
    const items = [];
    for ( const one of target ) items.push(...await itemsIn(one));
    return items;
  }
  return [];
}

/**
 * Every ability that places an area, with its look and the one that would suit it.
 * @param {Actor|Item|Scene|CompendiumCollection|string|Array} [target]  A document, a uuid, a compendium's id or a list.
 *                                                                       Everything in the world if left out.
 */
async function audit(target) {
  const rows = [];
  for ( const item of await itemsIn(target) ) {
    const areas = areasOf(item);
    if ( !areas.length ) continue;
    rows.push({ actor: item.actor?.name ?? null, item: item.name, uuid: item.uuid, areas, look: readLook(item.flags[MOD]).data, ignoreWalls: ignoresWalls(item), suggestion: suggestFor(item) });
  }
  return rows;
}

/**
 * Give many abilities or areas a look at once.
 * @param {Record<string, string|object|null>} wanted  By uuid: a look's name, an object with settings, or null for none.
 *        `ignoreWalls` in the object says whether areas go through walls. Left out it stays as it was, and alone it
 *        leaves the look as it was.
 * @returns {Promise<{written: string[], cleared: string[], missing: string[], problems: Record<string, string>}>}
 *          The uuids that were saved. Nothing is saved for one with a problem.
 */
async function setMany(wanted) {
  const result = { written: [], cleared: [], missing: [], problems: {} };
  const batches = new Map();
  for ( const [uuid, look] of Object.entries(wanted) ) {
    const found = await foundry.utils.fromUuid(uuid).catch(() => null);
    if ( !(found instanceof Item || found instanceof RegionDocument) ) { result.missing.push(uuid); continue; }
    const { data, ignoreWalls, problems } = readSettings(look);
    if ( problems.length ) { result.problems[uuid] = problems.join("; "); continue; }
    const doc = lookOwner(found);
    const where = doc.parent ?? doc.pack ?? doc.documentName;
    if ( !batches.has(where) ) batches.set(where, { doc, updates: new Map(), uuids: [] });
    const batch = batches.get(where);
    batch.updates.set(doc.id, { _id: doc.id, ...settingsChange(doc, { data: data && trimLook(data), ignoreWalls }) });
    batch.uuids.push([uuid, data === null ? "cleared" : "written"]);
  }
  for ( const { doc, updates, uuids } of batches.values() ) {
    try {
      await doc.constructor.updateDocuments([...updates.values()], { parent: doc.parent, pack: doc.pack });
      for ( const [uuid, outcome] of uuids ) result[outcome].push(uuid);
    } catch ( error ) {
      for ( const [uuid] of uuids ) result.problems[uuid] = error.message;
    }
  }
  return result;
}

/** The same for one ability or area. Takes the document or its uuid. */
async function set(target, look) {
  const uuid = typeof target === "string" ? target : (target?.document ?? target)?.uuid;
  const { missing, problems } = await setMany({ [uuid]: look });
  if ( missing.length ) throw new Error(`${uuid} isn't an ability or an area`);
  if ( problems[uuid] ) throw new Error(problems[uuid]);
}

/**
 * Give every ability in `target` that has no look yet the one suggested for it.
 * @param {*} [target]  As for `audit`.
 * @param {object} [options]
 * @param {boolean} [options.overwrite=false]  Also replace looks that were already chosen.
 * @param {boolean} [options.dryRun=false]     Only say what would be set.
 */
async function applySuggestions(target, { overwrite = false, dryRun = false } = {}) {
  const wanted = {};
  const undecided = [];
  for ( const { actor, item, uuid, look, suggestion } of await audit(target) ) {
    if ( look && !overwrite ) continue;
    if ( suggestion ) wanted[uuid] = suggestion;
    else undecided.push({ actor, item, uuid });
  }
  return dryRun ? { wanted, undecided } : { wanted, undecided, ...await setMany(wanted) };
}

export const api = {
  looks, fills: () => [...FILLS], audit, suggest: suggestFor, set, setMany, applySuggestions, areas: describeAreas,
  open: doc => LookWindow.open(doc?.document ?? doc)
};
