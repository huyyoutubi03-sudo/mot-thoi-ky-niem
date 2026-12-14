"use strict";
// Biện Kinh 11 vòng võ hiệp (staging, cờ VL_BIEN_KINH_8_VANH=1): thành chính + 10 vành quái 1-999 + vành 11 sương bí ẩn trống.
// Server bake vành bằng CHUNG lõi với client (đất vật lý mở rộng quanh thành nguyên tọa độ,
// mỗi bãi loài >= diện tích thành, vành 11/ngoài biên không quái) để kiểm giết quái
// theo đúng vành tại tọa độ chết — không tin client.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const bat = () => process.env.VL_BIEN_KINH_8_VANH === "1";
let nav = null;
const CORE = require("../src/game/bien-kinh-8-vanh-core.js");
const RINGS = CORE.RINGS, MONSTER_RINGS = CORE.MONSTER_RINGS; // 10 vành quái cấp 1-999, bãi giảm dần 50→5 = 255 bãi; vành 11 trống
const EXP_TABLE = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/char.json"), "utf8")).exp;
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
  const nav = bake(), r = CORE.ringAt(nav, +x || 0, +y || 0); if (r < 1 || r > MONSTER_RINGS) return null; // vành 11 trống: mọi báo giết bị chặn
  const R = RINGS[r - 1];
  if (boss ? id !== R.boss : !(R.mons.includes(id) || CORE.speciesHomes(id).length)) return null; // gan thanh loai thay the theo tran cap
  const trongDat = x >= nav.ox && y >= nav.oy && x < nav.ox + nav.w && y < nav.oy + nav.h;
  if (!trongDat) return null; // ngoài biên = vành 11 sương bí ẩn, không quái
  if (trongDat) {
    // đúng dải cấp riêng của loài trong vành (boss = cấp cuối vành)
    const idx = CORE.HABITATS[r - 1].findIndex((H) => H.mon === id);
    const band = boss ? { lo: R.hi, hi: R.hi } : CORE.speciesBand(r, Math.max(0, idx));
    const capGan = CORE.capCapGanThanh(nav, +x || 0, +y || 0);
    const thayThe = !boss && lvl <= capGan && CORE.speciesHomes(id).some((h) => lvl >= h.band.lo && lvl <= h.band.hi);
    if (boss ? lvl !== band.hi : !(thayThe || (lvl >= band.lo && lvl <= Math.min(band.hi, capGan)))) return null;
  }
  if ((h.lvl || 1) < Math.max(1, R.lo - 5) && lvl > CORE.capCapGanThanh(nav, +x || 0, +y || 0)) return null; // quai cap thap gan cong: tan thu danh duoc
  const src = R.sources.map((z) => zones.get(z)).find(Boolean) || null;
  return { R, src, lvl, id };
}
// Nhiệm vụ 10 vành quái: giết 5 quái + thủ lĩnh từng vành, thưởng XP + ngân lượng (server giữ h.bk8). Vành 11 chưa mở nhiệm vụ.
const vanhTheoCap = (lvl) => CORE.ringOfLevel(+lvl || 1);
// Nhân vật cấp cao chưa động nhiệm vụ (kills/boss = 0) thì vào thẳng vành hợp cấp —
// cấp 200 không phải quay lại vành 1 (tự test live 14/12). Đang làm dở thì giữ nguyên.
function chuan(h) {
  const q = h.bk8 && typeof h.bk8 === "object" ? h.bk8 : (h.bk8 = { ring: 1, kills: 0, boss: 0, done: [] });
  if (!Array.isArray(q.done)) q.done = [];
  if (q.ring >= 1 && q.ring <= MONSTER_RINGS && !(q.kills | 0) && !q.boss) {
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
    q.done.push(R.ring); const xp = CORE.bk8Exp(R.hi, true, EXP_TABLE) * 2, gold = Math.round(200 * R.hi * CORE.rewardForRing(R.ring).gold);
    h.exp = (h.exp || 0) + xp; h.gold = (h.gold || 0) + gold;
    q.ring = R.ring >= MONSTER_RINGS ? MONSTER_RINGS + 1 : R.ring + 1; q.kills = 0; q.boss = 0;
    return { xp, gold, tin: [`Hoàn thành nhiệm vụ ${R.name}: +${xp} kinh nghiệm, +${gold} ngân lượng${q.ring <= MONSTER_RINGS ? ` — tiếp theo ${RINGS[q.ring - 1].name}` : " — đã chinh phục đủ 10 vành quái; vành 11 Bồng Lai Tiên Đảo còn sương bí ẩn, phát triển sau!"}`] };
  }
  return { tin: [`Nhiệm vụ ${R.name}: quái ${q.kills}/5${q.boss ? ", đã hạ thủ lĩnh" : ", chưa hạ thủ lĩnh"}`] };
}
function trangThai(h) { const q = h ? chuan(h) : null;
  if (!q || q.ring > MONSTER_RINGS) return q && q.ring > MONSTER_RINGS ? "Đã chinh phục đủ 10 vành quái; vành 11 Bồng Lai Tiên Đảo còn sương bí ẩn." : `Nhiệm vụ 10 vành quái: bắt đầu ở ${RINGS[0].name} (cấp ${RINGS[0].lo}–${RINGS[0].hi}), giết 5 quái + thủ lĩnh.`;
  const R = RINGS[q.ring - 1]; return `Nhiệm vụ ${R.name} (cấp ${R.lo}–${R.hi}): quái ${q.kills | 0}/5${q.boss ? ", đã hạ thủ lĩnh" : ", chưa hạ thủ lĩnh"}.`; }
module.exports = { bat, RINGS, MONSTER_RINGS, CORE, EXP_TABLE, bake, ringAt, kiemGiet, ghiGiet, trangThai, chuan, vanhTheoCap };
