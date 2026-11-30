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

// ถ้าเกิดหลายเหตุการณ์ใกล้กัน อันที่ priority สูงกว่าจะแทนที่
export const PRIORITY = { spell: 1, signature: 2, crit: 3 };

export const T = (key, data) =>
  data ? game.i18n.format(`CUTIN.${key}`, data) : game.i18n.localize(`CUTIN.${key}`);

/** อ่านค่าตั้งของตัวละคร พร้อมค่าเริ่มต้น */
export function getConfig(actor) {
  const saved = actor?.getFlag?.(MODULE_ID, "config") ?? {};
  const style = STYLES.includes(saved.style) ? saved.style : "slash";
  return {
    enabled: saved.enabled ?? true,
    img: saved.img ?? "",
    style,
    color: saved.color || STYLE_COLORS[style],
    zoom: Number(saved.zoom) || 1,
    x: Number(saved.x) || 0,
    y: Number(saved.y) || 0,
    signature: Array.isArray(saved.signature) ? saved.signature : []
  };
}
