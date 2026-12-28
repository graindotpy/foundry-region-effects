/** The window in which a GM picks a look for an ability, or for one area. */
import { LOOKS, MOD, fullLook, isLook, readLook, trimLook } from "./looks.mjs";
import { areasOf, suggestFor } from "./abilities.mjs";
import { LookPreview } from "./preview.mjs";
import { followChange, ignoresWalls, lookOwner, savedLook, settingsChange } from "./saved.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** The settings with a slider. */
const SLIDERS = {
  opacity: { min: 0, max: 1, step: 0.05 },
  intensity: { min: 0, max: 2, step: 0.05 },
  size: { min: 0.25, max: 4, step: 0.05 },
  speed: { min: 0.1, max: 3, step: 0.1 }
};

/** The same for the border. */
const BORDER_SLIDERS = {
  borderWidth: { min: 0, max: 0.5, step: 0.01 },
  borderOpacity: { min: 0.05, max: 1, step: 0.05 }
};

/** What the list of looks says for an area that shows its ability's. */
const FOLLOW = "follow";

export class LookWindow extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    classes: ["gsre-window"],
    tag: "form",
    window: { icon: "fa-solid fa-smog", contentClasses: ["standard-form"] },
    position: { width: 720 },
    form: { submitOnChange: true, handler: LookWindow.#save },
    actions: { suggest: LookWindow.#suggest, reset: LookWindow.#reset, browse: LookWindow.#browse }
  };

  static PARTS = { form: { template: `modules/${MOD}/templates/look.hbs`, scrollable: [".gsre-fields"] } };

  static #idFor(doc) {
    return `gsre-${doc.uuid.replaceAll(".", "-")}`;
  }

  /** The open window for an ability or an area, if there is one. */
  static find(doc) {
    return foundry.applications.instances.get(this.#idFor(doc));
  }

  /** Open the window for an ability or an area, or bring it to the front. */
  static async open(doc) {
    if ( !(doc instanceof Item || doc instanceof RegionDocument) || !canSetLook(doc) ) return null;
    const owner = lookOwner(doc);
    const app = this.find(owner) ?? new this({ id: this.#idFor(owner), doc: owner });
    await app.render({ force: true });
    app.bringToFront();
    return app;
  }

  /** @type {LookPreview|null} */
  #preview = null;

  get doc() {
    return this.options.doc;
  }

  /** @override */
  get title() {
    return game.i18n.format("GSRE.Window.Title", { name: this.doc.name });
  }

  /** The saved look, and whether it is the ability's rather than the area's own. */
  get #saved() {
    const { doc } = this;
    if ( doc instanceof Item ) return { look: doc.flags[MOD] ?? null, follows: false };
    const own = doc.flags[MOD];
    return { look: savedLook(doc), follows: !!doc.flags.dnd5e?.item && (!own?.look || !!own.copied) };
  }

  /** @override */
  async _prepareContext(options) {
    const { look, follows } = this.#saved;
    const { data } = readLook(look);
    const full = fullLook(data);
    const localize = key => game.i18n.localize(key);
    const choices = [{ value: "none", label: localize("GSRE.Window.None"), selected: !data && !follows }];
    if ( this.doc.flags.dnd5e?.item && this.doc instanceof RegionDocument ) choices.unshift({ value: FOLLOW, label: localize("GSRE.Window.Follow"), selected: follows });
    const named = Object.keys(LOOKS).map(value => ({ value, label: localize(`GSRE.Look.${value}`), selected: !follows && data?.look === value }));
    choices.push(...named.sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang)));
    choices.push({ value: "custom", label: localize("GSRE.Look.custom"), selected: !follows && data?.look === "custom" });
    const sliders = ranges => Object.entries(ranges).map(([name, range]) => ({ name, ...range, value: full?.[name] ?? 1, label: `GSRE.Window.${name}`, hint: `GSRE.Window.${name}Hint` }));
    const { borderWidth, borderOpacity } = BORDER_SLIDERS;
    const suggestion = this.doc instanceof Item && !data ? suggestFor(this.doc) : null;
    return {
      ...await super._prepareContext(options), rootId: this.id, choices, editable: !!data && !follows, custom: !follows && data?.look === "custom", file: data?.file ?? "",
      colour: data?.colour ?? "", ownColour: isLook(data?.look) ? LOOKS[data.look].colour : "", above: !!full?.above,
      ignoreWalls: ignoresWalls(this.doc),
      sliders: sliders(SLIDERS), borderSliders: sliders(full?.borderWidth ? { borderWidth, borderOpacity } : { borderWidth }),
      border: !!full?.borderWidth, borderColour: data?.borderColour ?? "", ownBorderColour: full?.colour ?? "",
      suggestion: suggestion && { id: suggestion, label: game.i18n.format("GSRE.Window.Suggest", { look: localize(`GSRE.Look.${suggestion}`) }) },
      changed: !!data && !follows && Object.keys(trimLook(data) ?? {}).some(key => !["look", "file"].includes(key)),
      preview: !!full && LookPreview.available
    };
  }

  /** @override */
  async _onRender(context, options) {
    await super._onRender(context, options);
    this.#preview?.destroy();
    const picture = this.element.querySelector(".gsre-preview");
    this.#preview = picture ? new LookPreview(picture, fullLook(this.#saved.look), this.#shape) : null;
  }

  /** The kind of area to show in the preview. */
  get #shape() {
    return this.doc instanceof Item ? areasOf(this.doc)[0]?.shape : this.doc.shapes[0]?.type;
  }

  /** @override */
  _onClose(options) {
    super._onClose(options);
    this.#preview?.destroy();
    this.#preview = null;
  }

  /** The window saves as soon as something changes, so areas that are already on the map show it. */
  static async #save(event, form, { object }) {
    const { ignoreWalls } = object;
    const picked = event.target?.name === "look";
    // An area that shows its ability's look can still have its own way with walls.
    if ( object.look === FOLLOW ) return void await this.doc.update(picked ? followChange(this.doc) : settingsChange(this.doc, { ignoreWalls }));
    const before = readLook(this.#saved.look).data;
    // Another look starts with its own colour and strength, not the ones chosen for the last.
    const wanted = picked || object.look !== before?.look ? { look: object.look } : { file: before.file, ...object };
    await this.#write(wanted, ignoreWalls);
  }

  async #write(wanted, ignoreWalls) {
    // A custom look is saved before it has a file, so that the window can ask for one.
    const { data } = readLook(wanted);
    await this.doc.update(settingsChange(this.doc, { data: trimLook(data), ignoreWalls }));
  }

  static #suggest(_event, target) {
    return this.#write(target.dataset.look);
  }

  static #reset() {
    const { data } = readLook(this.#saved.look);
    return this.#write({ look: data.look, file: data.file });
  }

  static #browse() {
    Sequencer.DatabaseViewer.show();
  }
}

/** Whether this user can save a look on an ability or an area. */
export function canSetLook(doc) {
  return doc.isOwner && !(doc.pack && game.packs.get(doc.pack)?.locked);
}
