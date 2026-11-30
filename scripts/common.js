export const MODULE_ID = "cut-in-5e";

export const STYLES = ["slash", "burst", "banner", "ring", "glitch"];

// สีเริ่มต้นของแต่ละสไตล์ (ผู้เล่นเลือกสีเองได้)
export const STYLE_COLORS = {
  slash: "#ff2a3d",
  burst: "#ffb020",
  banner: "#8a5cff",
  ring: "#22d3ee",
  glitch: "#ff3df2"
};

// สีลัด ให้กดเลือกในหน้าตั้งค่า
export const PALETTE = ["#ff2a3d", "#ff7a1a", "#ffb020", "#3ddc84", "#22d3ee", "#4f8cff", "#8a5cff", "#ff3df2"];

// ชนิดของเหตุการณ์ที่ทำให้คัตอินขึ้น
export const KINDS = ["crit", "spell", "signature"];
export const KICKER = { crit: "Kicker.Crit", spell: "Kicker.Spell", signature: "Kicker.Signature" };

// ถ้าเกิดหลายเหตุการณ์ใกล้กัน อันที่ priority สูงกว่าจะแทนที่
export const PRIORITY = { spell: 1, signature: 2, crit: 3 };

export const T = (key, data) =>
  data ? game.i18n.format(`CUTIN.${key}`, data) : game.i18n.localize(`CUTIN.${key}`);

const blank = () => Object.fromEntries(KINDS.map((k) => [k, ""]));

/** อ่านค่าตั้งของตัวละคร พร้อมค่าเริ่มต้น */
export function getConfig(actor) {
  const saved = actor?.getFlag?.(MODULE_ID, "config") ?? {};
  const style = STYLES.includes(saved.style) ? saved.style : "slash";

  // รองรับค่าเก่า (v0.1.x) ที่เก็บท่าประจำตัวเป็นอาร์เรย์ของ id
  const legacy = Array.isArray(saved.signature) ? saved.signature.map((id) => ({ id })) : [];
  const moves = (Array.isArray(saved.moves) ? saved.moves : legacy)
    .filter((m) => m?.id)
    .map((m) => ({ id: m.id, img: m.img ?? "", sound: m.sound ?? "", title: m.title ?? "" }));

  return {
    enabled: saved.enabled ?? true,
    img: saved.img ?? "",
    style,
    color: saved.color || STYLE_COLORS[style],
    color2: saved.color2 || "#ffffff",
    zoom: Number(saved.zoom) || 1,
    x: Number(saved.x) || 0,
    y: Number(saved.y) || 0,
    volume: Number.isFinite(saved.volume) ? saved.volume : 1,
    sounds: { ...blank(), ...saved.sounds },
    images: { ...blank(), ...saved.images },
    moves
  };
}

export const findMove = (cfg, itemId) => cfg.moves.find((m) => m.id === itemId);

/** รวมรูป/เสียง/ชื่อที่ใช้จริง: ท่าประจำตัวเฉพาะท่า → ค่าตามชนิดเหตุการณ์ → ค่าเริ่มต้น */
export function resolveLook(cfg, kind, itemId) {
  const move = kind === "signature" && itemId ? findMove(cfg, itemId) : null;
  return {
    img: move?.img || cfg.images[kind] || cfg.img || "",
    sound: move?.sound || cfg.sounds[kind] || "",
    title: move?.title || ""
  };
}
