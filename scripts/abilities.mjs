/** What dnd5e says about the areas an ability can place. */
import { suggestLook } from "./looks.mjs";

/** An ability's areas as { type, shape, size, units, follows }. Empty for one that places none. */
export function areasOf(item) {
  const types = CONFIG.DND5E?.areaTargetTypes ?? {};
  const areas = [];
  for ( const activity of item.system?.activities ?? [] ) {
    const template = activity.target?.template;
    const shape = types[template?.type]?.template;
    if ( !shape ) continue;
    areas.push({ type: template.type, shape, size: template.size, units: template.units, follows: shape === "emanation" && !template.stationary });
  }
  return areas;
}

export const hasArea = item => areasOf(item).length > 0;

/** The look that suits an ability, by its name, damage and description. */
export function suggestFor(item) {
  const damage = [];
  for ( const activity of item.system?.activities ?? [] ) for ( const part of activity.damage?.parts ?? [] ) damage.push(...part.types ?? []);
  const text = String(item.system?.description?.value ?? "").replace(/<[^>]*>/g, " ");
  return suggestLook({ name: item.name, damage, text });
}
