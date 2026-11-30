import { MODULE_ID, STYLES, getConfig } from "./common.js";

let current = null; // { node, timer, sound }
let testing = null; // เสียงที่กำลังทดสอบในหน้าตั้งค่า
const lastPlayed = new Map(); // actorId -> { time, priority }

const WORLD_SOUND = { crit: "soundCrit", spell: "soundSpell", signature: "soundSignature" };
const rand = (a, b) => a + Math.random() * (b - a);

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text; // textContent กัน HTML แทรกจากชื่อไอเทม
  return node;
}

/** เสียงตั้งต้นของทั้งโลกตามชนิดเหตุการณ์ */
export function worldSound(kind) {
  const key = WORLD_SOUND[kind];
  return key ? game.settings.get(MODULE_ID, key) : "";
}

async function startSound(src, gain = 1) {
  if (!src) return null;
  const clamped = Math.min(1, Math.max(0, gain));
  const volume = clamped * game.settings.get(MODULE_ID, "volume") * game.settings.get("core", "globalInterfaceVolume");
  try {
    return (await foundry.audio.AudioHelper.play({ src, volume, loop: false, autoplay: true }, false)) ?? null;
  } catch (err) {
    console.warn(`${MODULE_ID} | sound failed`, err);
    return null;
  }
}

function fadeStop(sound) {
  const done = () => {
    try { sound.stop?.(); } catch (err) { /* ignore */ }
  };
  try {
    Promise.resolve(sound.fade?.(0, { duration: 400 })).then(done, done);
  } catch (err) {
    done();
  }
}

/** ทดสอบเสียงจากหน้าตั้งค่า (เล่นทีละเสียง) */
export async function testSound(src, gain = 1) {
  if (testing) fadeStop(testing);
  testing = src ? await startSound(src, gain) : null;
}

export function stop() {
  if (!current) return;
  clearTimeout(current.timer);
  current.node.remove();
  if (current.sound && game.settings.get(MODULE_ID, "fadeSound")) fadeStop(current.sound);
  current = null;
}

/** กันคัตอินซ้ำของตัวละครเดียวกันในช่วงสั้นๆ (ยกเว้นเหตุการณ์ที่สำคัญกว่า) */
export function shouldPlay(actor, priority) {
  const cooldown = game.settings.get(MODULE_ID, "cooldown") * 1000;
  const last = lastPlayed.get(actor.id);
  const now = Date.now();
  if (last && now - last.time < cooldown && priority <= last.priority) return false;
  lastPlayed.set(actor.id, { time: now, priority });
  return true;
}

/**
 * เล่นคัตอินบนเครื่องนี้
 * @param {object} opts
 * @param {Actor} [opts.actor]
 * @param {object} [opts.config]   ค่าตั้งแทนของตัวละคร (ใช้ตอน Preview)
 * @param {string} [opts.kind]     crit | spell | signature (ใช้เลือกเสียงตั้งต้นของโลก)
 * @param {string} [opts.kicker]   ข้อความเล็กด้านบน
 * @param {string} [opts.title]    ข้อความใหญ่
 * @param {string} [opts.style]    บังคับสไตล์
 * @param {string} [opts.img]      บังคับรูป
 * @param {string} [opts.sound]    บังคับไฟล์เสียง
 */
export function play({ actor, config, kind, kicker = "", title = "", style, img, sound } = {}) {
  if (game.settings.get(MODULE_ID, "mute")) return;

  const cfg = config ?? getConfig(actor);
  const wanted = style ?? cfg.style;
  const styleName = STYLES.includes(wanted) ? wanted : "slash";
  const image = img || cfg.img || actor?.img || "icons/svg/mystery-man.svg";
  const duration = game.settings.get(MODULE_ID, "duration");

  stop();

  const node = el("div", `cutin-overlay cutin-${styleName}`);
  node.style.setProperty("--ci-color", cfg.color);
  node.style.setProperty("--ci-text", cfg.color2 || "#ffffff");
  node.style.setProperty("--ci-zoom", cfg.zoom);
  node.style.setProperty("--ci-x", `${cfg.x}%`);
  node.style.setProperty("--ci-y", `${cfg.y}%`);
  node.style.setProperty("--ci-dur", `${duration}s`);
  if (title.length > 18) node.classList.add("ci-long");

  const stage = el("div", "ci-stage");
  stage.append(el("div", "ci-bg"));

  // เส้นแสงลอยผ่านในมิติ 3D (translateZ ต่างกันทำให้ขนาดและความเร็วต่างกัน)
  const streaks = el("div", "ci-streaks");
  for (let i = 0; i < 22; i++) {
    const s = el("span", "ci-streak");
    s.style.cssText =
      `--t:${rand(4, 96)}%;--len:${rand(18, 60)}vw;--z:${rand(-450, 320)}px;` +
      `--d:${rand(0, 1.6)}s;--s:${rand(0.45, 1)}s;--o:${rand(0.45, 1)}`;
    streaks.append(s);
  }
  stage.append(streaks);

  const portrait = el("div", "ci-portrait");
  for (const cls of ["ci-img", "ci-img ci-ghost ci-ghost-r", "ci-img ci-ghost ci-ghost-b"]) {
    const image_ = el("img", cls);
    image_.src = image;
    image_.alt = "";
    portrait.append(image_);
  }
  stage.append(portrait);

  const text = el("div", "ci-text");
  text.append(el("div", "ci-kicker", kicker), el("div", "ci-title", title), el("div", "ci-name", actor?.name ?? ""));
  stage.append(text);

  node.append(el("div", "ci-dim"), stage);
  document.body.append(node);

  current = { node, sound: null, timer: setTimeout(stop, duration * 1000 + 100) };

  const src = sound || worldSound(kind);
  if (src) {
    startSound(src, cfg.volume ?? 1).then((s) => {
      if (!s) return;
      if (current?.node === node) current.sound = s;
      else if (game.settings.get(MODULE_ID, "fadeSound")) fadeStop(s);
    });
  }
}
