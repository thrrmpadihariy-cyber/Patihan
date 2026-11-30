import { MODULE_ID, KICKER, getConfig, resolveLook, T } from "./common.js";
import { play } from "./cutin.js";
import { CutInConfig } from "./config-app.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** หน้าจัดการรวม: ดูตัวละครทั้งหมดที่ตั้งคัตอินได้ในที่เดียว */
export class CutInManager extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "cut-in-manager",
    classes: ["cut-in-manager"],
    position: { width: 600, height: "auto" },
    window: { title: "CUTIN.Manager.Title", icon: "fa-solid fa-bolt", resizable: true },
    actions: {
      edit: CutInManager.#onEdit,
      toggle: CutInManager.#onToggle,
      play: CutInManager.#onPlay
    }
  };

  static PARTS = {
    list: { template: `modules/${MODULE_ID}/templates/manager.hbs` }
  };

  async _prepareContext() {
    const actors = game.actors.filter(
      (a) => a.isOwner && (a.type === "character" || (a.type === "npc" && a.getFlag(MODULE_ID, "config")))
    );
    const rows = actors
      .map((a) => {
        const cfg = getConfig(a);
        const hasSound = Object.values(cfg.sounds).some(Boolean) || cfg.moves.some((m) => m.sound);
        const hasImages = !!cfg.img || Object.values(cfg.images).some(Boolean) || cfg.moves.some((m) => m.img);
        return {
          id: a.id,
          name: a.name,
          img: cfg.img || a.img,
          enabled: cfg.enabled,
          color: cfg.color,
          color2: cfg.color2,
          styleLabel: T(`Style.${cfg.style}`),
          moveCount: cfg.moves.length,
          hasSound,
          hasImages
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    return { rows };
  }

  static #onEdit(event, target) {
    const actor = game.actors.get(target.dataset.id);
    if (actor) CutInConfig.open(actor);
  }

  static async #onToggle(event, target) {
    const actor = game.actors.get(target.dataset.id);
    if (!actor) return;
    await actor.setFlag(MODULE_ID, "config", { enabled: !getConfig(actor).enabled });
    this.render();
  }

  static #onPlay(event, target) {
    const actor = game.actors.get(target.dataset.id);
    if (!actor) return;
    const cfg = getConfig(actor);
    const look = resolveLook(cfg, "crit");
    play({ actor, config: cfg, kind: "crit", kicker: T(KICKER.crit), title: actor.name, img: look.img, sound: look.sound });
  }
}
