import { MODULE_ID, STYLES, getConfig, T } from "./common.js";
import { play } from "./cutin.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const { FormDataExtended } = foundry.applications.ux;

export class CutInConfig extends HandlebarsApplicationMixin(ApplicationV2) {
  #bound = false;

  constructor(actor, options = {}) {
    super(options);
    this.actor = actor;
  }

  static open(actor) {
    const id = `cut-in-config-${actor.uuid.replaceAll(".", "-")}`;
    const existing = foundry.applications.instances?.get(id);
    if (existing) return existing.bringToFront?.();
    return new this(actor, { id }).render({ force: true });
  }

  static DEFAULT_OPTIONS = {
    classes: ["cut-in-config"],
    tag: "form",
    position: { width: 480, height: "auto" },
    window: { icon: "fa-solid fa-bolt", contentClasses: ["standard-form"] },
    form: { handler: CutInConfig.#onSubmit, closeOnSubmit: true },
    actions: { preview: CutInConfig.#onPreview }
  };

  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/config.hbs` }
  };

  get title() {
    return `${T("Config.Title")} — ${this.actor.name}`;
  }

  async _prepareContext() {
    const cfg = getConfig(this.actor);
    const signature = new Set(cfg.signature);
    const items = this.actor.items
      .filter((i) => ["spell", "weapon", "feat"].includes(i.type))
      .map((i) => ({ id: i.id, name: i.name, checked: signature.has(i.id) }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return {
      cfg,
      previewImg: cfg.img || this.actor.img,
      items,
      styles: STYLES.map((id) => ({ id, label: T(`Style.${id}`), selected: id === cfg.style }))
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    if (this.#bound) return;
    this.#bound = true;
    const form = this.element;
    const refresh = () => {
      const box = form.querySelector(".ci-preview");
      if (!box) return;
      const c = this.#collect(form);
      box.style.setProperty("--ci-color", c.color);
      box.style.setProperty("--ci-zoom", c.zoom);
      box.style.setProperty("--ci-x", `${c.x}%`);
      box.style.setProperty("--ci-y", `${c.y}%`);
      box.querySelector("img").src = c.img || this.actor.img;
    };
    form.addEventListener("change", refresh);
    form.addEventListener("input", refresh);
  }

  #collect(form) {
    const o = new FormDataExtended(form).object;
    return {
      enabled: !!o.enabled,
      img: o.img ?? "",
      style: STYLES.includes(o.style) ? o.style : "slash",
      color: o.color || "#ff2a3d",
      zoom: Number(o.zoom) || 1,
      x: Number(o.x) || 0,
      y: Number(o.y) || 0,
      signature: [...form.querySelectorAll("input[data-sig]:checked")].map((i) => i.dataset.sig)
    };
  }

  static async #onSubmit(event, form) {
    await this.actor.setFlag(MODULE_ID, "config", this.#collect(form));
    ui.notifications.info(T("Config.Saved"));
  }

  static #onPreview() {
    play({
      actor: this.actor,
      config: this.#collect(this.element),
      kicker: T("Kicker.Preview"),
      title: this.actor.name
    });
  }
}
