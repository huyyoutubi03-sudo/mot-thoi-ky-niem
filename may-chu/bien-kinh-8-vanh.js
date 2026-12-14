"use strict";
// Biện Kinh 8 vành (staging, cờ VL_BIEN_KINH_8_VANH=1): zone 37 là thành chính + 8 vành quái.
// Server bake vành bằng CHUNG lõi với client (đất vật lý mở rộng quanh thành nguyên tọa độ,
// mỗi bãi loài >= diện tích thành, ngoài biên là vùng vô tận vành 8) để kiểm giết quái
// theo đúng vành tại tọa độ chết — không tin client.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const bat = () => process.env.VL_BIEN_KINH_8_VANH === "1";
const RINGS = [
  { ring: 1, name: "Vành 1 · Đồng cỏ ngoài thành", lo: 1, hi: 25, sources: [140, 2], mons: [34, 42, 38, 12, 11, 33], boss: 33 },
  { ring: 2, name: "Vành 2 · Rừng sương", lo: 26, hi: 50, sources: [3, 92, 21], mons: [5, 6, 7, 17, 36, 37, 24, 25, 26], boss: 17 },
  { ring: 3, name: "Vành 3 · Đồi đá xám", lo: 51, hi: 75, sources: [42, 56], mons: [154, 162, 149, 24, 26, 37], boss: 154 },
  { ring: 4, name: "Vành 4 · Núi đá đen", lo: 76, hi: 100, sources: [319, 320, 225], mons: [588, 589, 591, 590, 592, 593, 559, 561, 560], boss: 591 },
  { ring: 5, name: "Vành 5 · Đầm lầy xanh", lo: 101, hi: 125, sources: [226, 93, 75], mons: [561, 560, 559, 146, 147, 148, 155, 156, 157], boss: 146 },
  { ring: 6, name: "Vành 6 · Hoang mạc lửa", lo: 126, hi: 150, sources: [227, 321], mons: [536, 535, 538, 537, 598, 599, 601, 600], boss: 598 },
  { ring: 7, name: "Vành 7 · Băng nguyên", lo: 151, hi: 175, sources: [322, 336], mons: [596, 595, 594, 597, 707, 708], boss: 707 },
  { ring: 8, name: "Vành 8 · Bờ biển đen", lo: 176, hi: 200, sources: [340, 201, 205], mons: [704, 703, 705, 706, 169, 159, 149], boss: 704 },
];
let nav = null;
const CORE = require("../src/game/bien-kinh-8-vanh-core.js");
function bake() {
  if (nav) return nav;
  const full = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/web/map/full/index.json"), "utf8"));
  nav = CORE.bakeRings(full.jmo.c37, { expand: true });
  return nav;
}
function ringAt(x, y) { return CORE.ringAt(bake(), +x || 0, +y || 0); }
// Kiểm 1 con quái báo giết ở zone 37: đúng vành tại (x,y), đúng mẫu/cấp, đủ cấp vào vành.
// -> { R, src } (src = bãi nguồn lấy cân bằng/rơi đồ) | null
function kiemGiet(h, id, lvl, boss, ta, x, y, zones) {
  if (!bat()) return null;
  const r = ringAt(+x || 0, +y || 0); if (r < 1) return null;
  const R = RINGS[r - 1];
  if (boss ? id !== R.boss : !R.mons.includes(id)) return null;
  if (lvl < R.lo || lvl > R.hi) return null;
  if ((h.lvl || 1) < Math.max(1, R.lo - 5)) return null;
  const src = R.sources.map((z) => zones.get(z)).find(Boolean) || null;
  return { R, src };
}
// Nhiệm vụ 8 vành: giết 5 quái + thủ lĩnh từng vành, thưởng XP + ngân lượng (server giữ h.bk8).
const vanhTheoCap = (lvl) => Math.min(8, Math.max(1, Math.ceil((+lvl || 1) / 25)));
// Nhân vật cấp cao chưa động nhiệm vụ (kills/boss = 0) thì vào thẳng vành hợp cấp —
// cấp 200 không phải quay lại vành 1 (tự test live 14/12). Đang làm dở thì giữ nguyên.
function chuan(h) {
  const q = h.bk8 && typeof h.bk8 === "object" ? h.bk8 : (h.bk8 = { ring: 1, kills: 0, boss: 0, done: [] });
  if (!Array.isArray(q.done)) q.done = [];
  if (q.ring >= 1 && q.ring <= 8 && !(q.kills | 0) && !q.boss) {
    const R = vanhTheoCap(h.lvl);
    if (q.ring < R && !q.done.includes(R)) q.ring = R;
  }
  return q;
}
function ghiGiet(h, R, boss) {
  const q = chuan(h);
  if (q.ring !== R.ring || q.done.includes(R.ring)) return null;
  if (boss) q.boss = 1; else q.kills = Math.min(5, (q.kills | 0) + 1);
  if (q.kills >= 5 && q.boss) {
    q.done.push(R.ring); const xp = 2000 * R.ring * R.ring, gold = 5000 * R.ring;
    h.exp = (h.exp || 0) + xp; h.gold = (h.gold || 0) + gold;
    q.ring = R.ring >= 8 ? 9 : R.ring + 1; q.kills = 0; q.boss = 0;
    return { xp, gold, tin: [`Hoàn thành nhiệm vụ ${R.name}: +${xp} kinh nghiệm, +${gold} ngân lượng${q.ring <= 8 ? ` — tiếp theo ${RINGS[q.ring - 1].name}` : " — đã chinh phục đủ 8 vành Biện Kinh!"}`] };
  }
  return { tin: [`Nhiệm vụ ${R.name}: quái ${q.kills}/5${q.boss ? ", đã hạ thủ lĩnh" : ", chưa hạ thủ lĩnh"}`] };
}
function trangThai(h) { const q = h ? chuan(h) : null;
  if (!q || q.ring > 8) return q && q.ring > 8 ? "Đã chinh phục đủ 8 vành Biện Kinh." : `Nhiệm vụ 8 vành: bắt đầu ở ${RINGS[0].name} (cấp 1–25), giết 5 quái + thủ lĩnh.`;
  const R = RINGS[q.ring - 1]; return `Nhiệm vụ ${R.name} (cấp ${R.lo}–${R.hi}): quái ${q.kills | 0}/5${q.boss ? ", đã hạ thủ lĩnh" : ", chưa hạ thủ lĩnh"}.`; }
module.exports = { bat, RINGS, bake, ringAt, kiemGiet, ghiGiet, trangThai, chuan, vanhTheoCap };
