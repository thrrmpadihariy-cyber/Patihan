import { MODULE_ID, STYLES, KINDS, KICKER, PALETTE, getConfig, resolveLook, T } from "./common.js";
import { play, testSound, worldSound } from "./cutin.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const { FormDataExtended } = foundry.applications.ux;

export class CutInConfig extends HandlebarsApplicationMixin(ApplicationV2) {
  #bound = false;
  #tab = "look";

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
    position: { width: 540, height: "auto" },
    window: { icon: "fa-solid fa-bolt", contentClasses: ["standard-form"] },
    form: { handler: CutInConfig.#onSubmit, closeOnSubmit: true },
    actions: {
      tab: CutInConfig.#onTab,
      swatch: CutInConfig.#onSwatch,
      preview: CutInConfig.#onPreview,
      testSound: CutInConfig.#onTestSound
    }
  };

  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/config.hbs` }
  };

  get title() {
    return `${T("Config.Title")} — ${this.actor.name}`;
  }

  async _prepareContext() {
    const cfg = getConfig(this.actor);
    const moves = new Map(cfg.moves.map((m) => [m.id, m]));
    const items = this.actor.items
      .filter((i) => ["spell", "weapon", "feat"].includes(i.type))
      .map((i) => {
        const m = moves.get(i.id);
        return {
          id: i.id,
          name: i.name,
          img: i.img,
          checked: !!m,
          mtitle: m?.title ?? "",
          mimg: m?.img ?? "",
          msound: m?.sound ?? ""
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    return {
      cfg,
      previewImg: cfg.img || this.actor.img,
      items,
      palette: PALETTE,
      styles: STYLES.map((id) => ({ id, label: T(`Style.${id}`), selected: id === cfg.style })),
      kinds: KINDS.map((id) => ({ id, label: T(`Kind.${id}`), image: cfg.images[id], sound: cfg.sounds[id] }))
    };
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    this.#applyTab();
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

  _onClose(options) {
    testSound("");
    super._onClose?.(options);
  }

  #applyTab() {
    const form = this.element;
    for (const s of form.querySelectorAll(".ci-tab")) s.hidden = s.dataset.tab !== this.#tab;
    for (const b of form.querySelectorAll(".ci-tabs button")) b.classList.toggle("active", b.dataset.tab === this.#tab);
  }

  /** อ่านค่าทั้งฟอร์มเป็นรูปแบบเดียวกับที่เก็บใน flag */
  #collect(form) {
    const o = new FormDataExtended(form).object;
    const byKind = (prefix) => Object.fromEntries(KINDS.map((k) => [k, o[`${prefix}-${k}`] ?? ""]));
    const volume = Number(o.volume);
    return {
      enabled: !!o.enabled,
      img: o.img ?? "",
      style: STYLES.includes(o.style) ? o.style : "slash",
      color: o.color || "#ff2a3d",
      color2: o.color2 || "#ffffff",
      zoom: Number(o.zoom) || 1,
      x: Number(o.x) || 0,
      y: Number(o.y) || 0,
      volume: Number.isFinite(volume) ? volume : 1,
      sounds: byKind("snd"),
      images: byKind("img"),
      moves: [...form.querySelectorAll("input[data-sig]:checked")].map((box) => {
        const id = box.dataset.sig;
        return {
          id,
          img: o[`mv-img-${id}`] ?? "",
          sound: o[`mv-snd-${id}`] ?? "",
          title: (o[`mv-title-${id}`] ?? "").trim()
        };
      })
    };
  }

  static async #onSubmit(event, form) {
    await this.actor.setFlag(MODULE_ID, "config", this.#collect(form));
    foundry.applications.instances?.get("cut-in-manager")?.render();
    ui.notifications.info(T("Config.Saved"));
  }

  static #onTab(event, target) {
    this.#tab = target.dataset.tab;
    this.#applyTab();
  }

  static #onSwatch(event, target) {
    const picker = this.element.querySelector('color-picker[name="color"]');
    if (!picker) return;
    picker.value = target.dataset.color;
    picker.dispatchEvent(new Event("change", { bubbles: true }));
  }

  static #onPreview(event, target) {
    const kind = target.dataset.kind;
    const cfg = this.#collect(this.element);
    const move = kind === "signature" ? cfg.moves[0] : null;
    const look = resolveLook(cfg, kind, move?.id);
    const itemName = move ? this.actor.items.get(move.id)?.name : "";
    play({
      actor: this.actor,
      config: cfg,
      kind,
      kicker: T(KICKER[kind]),
      title: look.title || itemName || this.actor.name,
      img: look.img,
      sound: look.sound
    });
  }

  static #onTestSound(event, target) {
    const o = new FormDataExtended(this.element).object;
    const src = o[target.dataset.field] || worldSound(target.dataset.kind);
    const volume = Number(o.volume);
    testSound(src, Number.isFinite(volume) ? volume : 1);
  }
}
