import { MODULE_ID, PRIORITY, getConfig, T } from "./common.js";
import { play, stop, shouldPlay } from "./cutin.js";
import { CutInConfig } from "./config-app.js";

const SOCKET = `module.${MODULE_ID}`;
const setting = (key) => game.settings.get(MODULE_ID, key);

/* ------------------------------------------------------------------ */
/*  Settings + API                                                     */
/* ------------------------------------------------------------------ */

Hooks.once("init", () => {
  const reg = (key, data) =>
    game.settings.register(MODULE_ID, key, {
      name: `CUTIN.Settings.${key}.name`,
      hint: `CUTIN.Settings.${key}.hint`,
      config: true,
      ...data
    });

  reg("enabled", { scope: "world", type: Boolean, default: true });
  reg("onCrit", { scope: "world", type: Boolean, default: true });
  reg("onSignature", { scope: "world", type: Boolean, default: true });
  reg("onSpell", { scope: "world", type: Boolean, default: true });
  reg("minSpellLevel", { scope: "world", type: Number, default: 3, range: { min: 1, max: 9, step: 1 } });
  reg("includeNPC", { scope: "world", type: Boolean, default: true });
  reg("cooldown", { scope: "world", type: Number, default: 4, range: { min: 0, max: 20, step: 1 } });
  reg("duration", { scope: "world", type: Number, default: 3, range: { min: 1.5, max: 6, step: 0.5 } });
  reg("sound", { scope: "world", type: String, default: "", filePicker: "audio" });
  reg("volume", { scope: "client", type: Number, default: 0.8, range: { min: 0, max: 1, step: 0.05 } });
  reg("mute", { scope: "client", type: Boolean, default: false });
  reg("debug", { scope: "client", type: Boolean, default: false });

  game.modules.get(MODULE_ID).api = {
    play,
    stop,
    getConfig,
    openConfig: (actor) => CutInConfig.open(actor),
    /** เล่นบนทุกเครื่องที่ออนไลน์ (ใช้จากมาโคร) */
    playForAll: (options = {}) => {
      game.socket.emit(SOCKET, {
        actorUuid: options.actor?.uuid,
        kicker: options.kicker,
        title: options.title,
        style: options.style
      });
      play(options);
    }
  };
});

Hooks.once("ready", () => {
  game.socket.on(SOCKET, async (data) => {
    const actor = data.actorUuid ? await fromUuid(data.actorUuid) : null;
    play({ actor, kicker: data.kicker, title: data.title, style: data.style });
  });
});

/* ------------------------------------------------------------------ */
/*  ปุ่มเปิดหน้าตั้งค่าบนหัวชีทตัวละคร                                    */
/* ------------------------------------------------------------------ */

Hooks.on("renderApplicationV2", (app, html) => {
  const doc = app.document;
  if (doc?.documentName !== "Actor" || !doc.isOwner) return;
  if (!["character", "npc"].includes(doc.type)) return;

  const header = html.querySelector(".window-header");
  if (!header || header.querySelector(".cutin-open")) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control icon fa-solid fa-bolt cutin-open";
  btn.dataset.tooltip = T("Config.Open");
  btn.setAttribute("aria-label", T("Config.Open"));
  btn.addEventListener("click", (ev) => {
    ev.preventDefault();
    CutInConfig.open(doc);
  });

  const anchor = header.querySelector('[data-action="toggleControls"]') ?? header.querySelector('[data-action="close"]');
  if (anchor) anchor.before(btn);
  else header.append(btn);
});

/* ------------------------------------------------------------------ */
/*  ตรวจจับเหตุการณ์จากแชต (ทุกเครื่องรันเหมือนกัน จึงไม่ต้องใช้ socket)       */
/* ------------------------------------------------------------------ */

Hooks.on("createChatMessage", async (message) => {
  try {
    await onMessage(message);
  } catch (err) {
    console.error(`${MODULE_ID} |`, err);
  }
});

async function onMessage(message) {
  if (!setting("enabled") || !message.visible) return;
  if (setting("debug")) console.log(`${MODULE_ID} | message flags`, message.id, foundry.utils.deepClone(message.flags));

  const actor = ChatMessage.getSpeakerActor(message.speaker);
  if (!actor) return;
  if (actor.type === "npc" && !setting("includeNPC")) return;

  const cfg = getConfig(actor);
  if (!cfg.enabled) return;

  const hit = detect(message, actor, cfg);
  if (!hit || !shouldPlay(actor, hit.priority)) return;

  // รอให้ลูกเต๋า Dice So Nice หยุดก่อน (ถ้ามี)
  if (hit.waitDice) {
    try {
      await game.dice3d?.waitFor3DAnimationByMessageID?.(message.id);
    } catch (err) {
      /* ไม่มี Dice So Nice ก็ข้าม */
    }
  }
  play({ actor, config: cfg, kicker: hit.kicker, title: hit.title });
}

function detect(message, actor, cfg) {
  const dnd = message.flags?.dnd5e ?? {};
  const item = findItem(dnd, actor);

  // 1) คริติคอลจากการทอยโจมตี
  if (setting("onCrit") && dnd.roll?.type === "attack" && message.rolls?.some(isCritical)) {
    return { priority: PRIORITY.crit, kicker: T("Kicker.Crit"), title: item?.name ?? actor.name, waitDice: true };
  }

  // 2) ใช้ไอเทม/เวท (การ์ดแบบ usage)
  const isUsage = dnd.messageType === "usage" || (!!dnd.item && !dnd.roll);
  if (isUsage && item) {
    if (setting("onSignature") && cfg.signature.includes(item.id)) {
      return { priority: PRIORITY.signature, kicker: T("Kicker.Signature"), title: item.name };
    }
    if (setting("onSpell") && item.type === "spell" && (item.system?.level ?? 0) >= setting("minSpellLevel")) {
      return { priority: PRIORITY.spell, kicker: T("Kicker.Spell"), title: item.name };
    }
  }
  return null;
}

function findItem(dnd, actor) {
  const uuid = dnd.item?.uuid ?? dnd.roll?.itemUuid ?? dnd.use?.itemUuid;
  let item = uuid ? fromUuidSync(uuid, { strict: false }) : null;
  if (item?.documentName !== "Item") item = null;
  const id = dnd.item?.id ?? dnd.roll?.itemId;
  return item ?? (id ? actor.items.get(id) : null);
}

function isCritical(roll) {
  if (typeof roll?.isCritical === "boolean") return roll.isCritical;
  const die = roll?.dice?.[0];
  return die?.faces === 20 && die.results.some((r) => r.active && r.result === 20);
}
