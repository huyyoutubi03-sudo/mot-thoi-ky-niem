"use strict";
// Biện Kinh 11 vòng võ hiệp (staging, cờ VL_BIEN_KINH_8_VANH=1): thành chính + 10 vành quái 1-999 + vành 11 sương bí ẩn trống.
// Server bake vành bằng CHUNG lõi với client (đất vật lý mở rộng quanh thành nguyên tọa độ,
// mỗi bãi loài >= diện tích thành, vành 11/ngoài biên không quái) để kiểm giết quái
// theo đúng vành tại tọa độ chết — không tin client.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const bat = () => process.env.VL_BIEN_KINH_8_VANH === "1";
let nav = null, hab = null; const bossLast = {};
const CORE = require("../src/game/bien-kinh-8-vanh-core.js");
const RINGS = CORE.RINGS, MONSTER_RINGS = CORE.MONSTER_RINGS; // 10 vành quái cấp 1-999, bãi giảm dần 50→5 = 255 bãi; vành 11 trống
const EXP_TABLE = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/char.json"), "utf8")).exp;
function bake() {
  if (nav) return nav;
  const full = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/web/map/full/index.json"), "utf8"));
  let objects = null;
  try { const oj = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/web/map/full/37/objects.json"), "utf8"));
    objects = oj.objs.map(([i, x, y, ax, ay, bx, by]) => ({ i, x, y, w: oj.imgs[i][1], h: oj.imgs[i][2], ax, ay, bx, by })); } catch {}
  nav = CORE.bakeRings(full.jmo.c37, { expand: true, objects });
  hab = CORE.bakeHabitats(nav);
  return nav;
}
function ringAt(x, y) { return CORE.ringAt(bake(), +x || 0, +y || 0); }
// Kiểm 1 con quái báo giết ở zone 37: đúng vành tại (x,y), đúng mẫu/cấp, đủ cấp vào vành.
// -> { R, src } (src = bãi nguồn lấy cân bằng/rơi đồ) | null
function kiemGiet(h, id, lvl, boss, ta, x, y, zones) {
  if (!bat() || ta) return null; // client bk8 không sinh tinh anh: báo tinh anh = giả
  x = +x; y = +y; lvl = +lvl;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(lvl)) return null;
  const nav = bake(), r = CORE.ringAt(nav, x, y);
  if (r < 1 || r > MONSTER_RINGS) return null; // vành 11/ngoài biên/safe: chặn
  const hi = CORE.habitatAt(nav, hab, x, y); if (hi < 0) return null;
  const H = hab.meta[hi]; if (!H || H.ring !== r || H.mon !== id) return null; // loài đúng bãi địa lý, không thay loài
  const R = RINGS[r - 1];
  if (boss && id !== R.boss) return null;
  if (boss && lvl !== R.hi) return null; // thủ lĩnh đúng trần vùng, không hơn không kém
  if (!boss && lvl > R.hi - CORE.BOSS_GAP) return null; // quái thường luôn thấp hơn boss ít nhất BOSS_GAP cấp
  const expected = CORE.capQuaiTai(nav, x, y, H.idx, CORE.HABITATS[r - 1].length, !!boss, H);
  if (Math.abs(lvl - expected) > 6) return null; // cấp trong dải hẹp của bãi, jitter client ±2
  if (!boss && H.levelLo != null && (lvl < H.levelLo - 3 || lvl > H.levelHi + 3)) return null;
  if (lvl > (h.lvl || 1) + 40) return null; // cổng cấp người chơi: cấp 1 không giết quái cấp cao
  if (boss && Date.now() - (bossLast[r] || 0) < CORE.rewardForRing(r).bossRespawn * 1000) return null;
  const src = R.sources.map((z) => zones.get(z)).find(Boolean) || null;
  return { R, src, lvl, id, habitat: hi };
}
// Nhiệm vụ 10 vành quái: giết 5 quái + thủ lĩnh từng vành, thưởng XP + ngân lượng (server giữ h.bk8). Vành 11 chưa mở nhiệm vụ.
const vanhTheoCap = (lvl) => CORE.ringOfLevel(+lvl || 1);
// Nhân vật cấp cao chưa động nhiệm vụ (kills/boss = 0) thì vào thẳng vành hợp cấp —
// cấp 200 không phải quay lại vành 1 (tự test live 14/12). Đang làm dở thì giữ nguyên.
function chuan(h) {
  const raw = h.bk8 && typeof h.bk8 === "object" ? h.bk8 : {};
  const q = h.bk8 = {
    ring: Math.max(1, Math.min(MONSTER_RINGS + 1, raw.ring | 0 || 1)),
    kills: Math.max(0, Math.min(5, raw.kills | 0)),
    boss: raw.boss ? 1 : 0,
    done: Array.isArray(raw.done) ? [...new Set(raw.done.filter((r) => r >= 1 && r <= MONSTER_RINGS))] : [],
  };
  if (q.ring <= MONSTER_RINGS && !q.kills && !q.boss) {
    const R = vanhTheoCap(Math.min(999, h.lvl || 1));
    if (q.ring < R) { for (let r = q.ring; r < R; r++) if (!q.done.includes(r)) q.done.push(r); q.ring = R; }
  }
  return q;
}
function ghiGiet(h, R, boss) {
  const q = chuan(h);
  if (boss) bossLast[R.ring] = Date.now();
  if (q.ring !== R.ring || q.done.includes(R.ring)) return null;
  if (boss) q.boss = 1; else q.kills = Math.min(5, q.kills + 1);
  if (q.kills >= 5 && q.boss) {
    q.done.push(R.ring);
    const xp = Math.round(CORE.bk8Exp(R.hi, true, EXP_TABLE) * 0.25);
    const gold = Math.min(200000, Math.round(50 * R.hi * CORE.rewardForRing(R.ring).gold));
    h.exp = (h.exp || 0) + xp; h.gold = (h.gold || 0) + gold;
    q.ring = R.ring >= MONSTER_RINGS ? MONSTER_RINGS + 1 : R.ring + 1; q.kills = 0; q.boss = 0;
    return { xp, gold, tin: [`Hoàn thành nhiệm vụ ${R.name}: +${xp} kinh nghiệm, +${gold} ngân lượng${q.ring <= MONSTER_RINGS ? ` — tiếp theo ${RINGS[q.ring - 1].name}` : " — đã chinh phục đủ 10 vành quái; vành 11 Bồng Lai Tiên Đảo còn sương bí ẩn!"}`] };
  }
  return { tin: [`Nhiệm vụ ${R.name}: quái ${q.kills}/5${q.boss ? ", đã hạ thủ lĩnh" : ", chưa hạ thủ lĩnh"}`] };
}
function trangThai(h) { const q = h ? chuan(h) : null;
  if (!q || q.ring > MONSTER_RINGS) return q && q.ring > MONSTER_RINGS ? "Đã chinh phục đủ 10 vành quái; vành 11 Bồng Lai Tiên Đảo còn sương bí ẩn." : `Nhiệm vụ 10 vành quái: bắt đầu ở ${RINGS[0].name}, giết 5 quái + thủ lĩnh; cấp quái tăng theo khoảng cách từ Biện Kinh.`;
  const R = RINGS[q.ring - 1]; return `Nhiệm vụ ${R.name}: quái ${q.kills | 0}/5${q.boss ? ", đã hạ thủ lĩnh" : ", chưa hạ thủ lĩnh"}; cấp quái theo khoảng cách.`; }
module.exports = { bat, RINGS, MONSTER_RINGS, CORE, EXP_TABLE, bake, ringAt, kiemGiet, ghiGiet, trangThai, chuan, vanhTheoCap,
  BOSS_GAP: CORE.BOSS_GAP, CITY_TELEPORT: CORE.CITY_TELEPORT, clampHp: CORE.clampHp };
