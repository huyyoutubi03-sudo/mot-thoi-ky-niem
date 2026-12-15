"use strict";
/* Dàn bot mới tư duy riêng (13/12/2026) — lớp riêng trên lõi gốc, không sửa luật game.
   Mỗi bot: hồ sơ tính cách gieo xác định theo tên + trôi dạt theo trải nghiệm, trí nhớ sự kiện
   bền trên đĩa (du-lieu/bot-tu-duy.json), mục tiêu dài hạn, chấm điểm tiện ích (utility) sau
   cổng cứng, cam kết chống nhảy việc, lịch thức/ngủ/bãi quen riêng, tick chia lát theo ngân sách.
   Bật: VL_BOT_TU_DUY=1 (mặc định TẮT; kill-switch VL_BOT_TU_DUY=0). Số bot: VL_BOT_SO (mặc định 130).
   Hiện diện qua the-gioi.nhip/chat như người chơi; Tống Kim gốc (tkbot) giữ nguyên của bản gốc. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const D = require("./du-lieu"), TG = require("./the-gioi"), BK8 = require("./bien-kinh-8-vanh");

// An bot tam thoi (Huy 15/12/2026): mac dinh KHONG hien/khong chat; bat lai bang VL_HIEN_BOT=1 (giu nguyen du lieu/tri nho).
const HIEN_BOT = () => process.env.VL_HIEN_BOT === "1";
const BAT = () => HIEN_BOT() && process.env.VL_BOT_TU_DUY === "1";
const SO = () => Math.max(0, Math.min(208, +process.env.VL_BOT_SO || 130));
const FILE = () => path.join(D.ROOT, "bot-tu-duy.json");

// --- gieo xác định theo tên: cùng tên luôn cùng tính cách nền ---
function bam(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TRAIT = ["hamChien", "canThan", "thamVong", "xaGiao", "kienTri", "tieuTien", "trungThanh", "thichKhamPha"];
const ARCH = [
  { ten: "luyện công cuồng", w: { hamChien: .8, kienTri: .9, xaGiao: .2 } },
  { ten: "thương nhân", w: { tieuTien: .9, thamVong: .7, canThan: .6 } },
  { ten: "hiệp khách", w: { hamChien: .7, trungThanh: .9, canThan: .3 } },
  { ten: "ẩn sĩ", w: { canThan: .9, xaGiao: .1, thichKhamPha: .6 } },
  { ten: "giang hồ lãng tử", w: { thichKhamPha: .9, xaGiao: .7, kienTri: .3 } },
  { ten: "bang chúng trung thành", w: { trungThanh: .95, xaGiao: .8, hamChien: .5 } },
  { ten: "săn boss", w: { thamVong: .9, hamChien: .85, canThan: .4 } },
  { ten: "tân thủ chăm chỉ", w: { kienTri: .8, canThan: .7, thamVong: .5 } },
];
function hoSo(ten) {
  const r = rng(bam(ten)), arch = ARCH[Math.floor(r() * ARCH.length)], trait = {};
  for (const k of TRAIT) trait[k] = Math.max(0, Math.min(1, (arch.w[k] ?? .5) + (r() - .5) * .5));
  return { arch: arch.ten, trait, thuc: Math.floor(r() * 6) + 5, ngu: Math.floor(r() * 2) + 22,
    baiQuen: null, mucTieu: ["lên cấp", "kiếm tiền", "săn đồ", "kết bạn", "vào bang"][Math.floor(r() * 5)] };
}

// --- nơi chốn THẬT của client: chỉ zone có trong map.json/full, tọa độ đúng hệ bản đồ web ---
// Bản trước lấy mọi City/Field của maplist.json: phần lớn zone không tồn tại trong client và
// tọa độ 600–1800 nằm góc tây-bắc của thành lớn, nên người chơi ở Ba Lăng chỉ thấy NPC đứng yên.
let NOI = null;
function noi() {
  if (NOI) return NOI;
  const doc = (p) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", p), "utf8"));
  const map = doc("assets/web/map/map.json"), full = doc("assets/web/map/full/index.json");
  const zones = [...map.zones, ...full.zones.filter((z) => !map.zones.some((x) => x.id === z.id))];
  const npcMaps = doc("assets/data/mapnpcs.json").maps || {};
  const thanh = [], bai = [];
  for (const z of zones) {
    if (z.id === 37) { // chi Bien Kinh (bo Ba Lang 15/12/2026)
      const m = full.maps[z.map] || map.maps[z.map], reg = m && m.client && m.client.region;
      const talk = (npcMaps[z.id] && npcMaps[z.id].talk || []).filter((n) => reg && !/Bao cát|Cọc gỗ|Mộc nhân|Thuyền phu/.test(n.name));
      const neo = talk.map((n) => [(n.x - reg[0] * 512) * .75, ((n.y - reg[1] * 1024) / 2) * .75]);
      thanh.push({ zone: z.id, ten: z.n, neo: neo.length ? neo : [[1344, 1344]], banKinh: [560, 300],
        jmo: full.jmo[z.jmo] || map.jmo[z.jmo], giu: m && m.giu, w: m && m.w, h: m && m.h });
    } else if (!BK8.bat() && (z.kind === "chính" || z.kind === "phụ") && z.lo != null) { // bk8 bat: khong bai quai cu, chi vanh Bien Kinh
      const m = full.maps[z.map] || map.maps[z.map];
      bai.push({ zone: z.id, ten: z.n, cap: z.lo, neo: [[1344, 1344]], banKinh: [620, 620],
        jmo: full.jmo[z.jmo] || map.jmo[z.jmo], giu: m && m.giu, w: m && m.w, h: m && m.h });
    }
  }
  const vanh = [];
  if (BK8.bat()) { const nav8 = BK8.bake(), bk = thanh.find((t) => t.zone === 37);
    for (const R of BK8.RINGS.filter((x) => !x.empty && x.mons.length)) { // bot chỉ luyện 10 vành quái, không vào vành 11 trống
      const cells = nav8.cells[R.ring], neo = [];
      for (let i = 0; i < 40; i++) { const c = cells[Math.floor(cells.length * (i + .5) / 40)];
        neo.push([nav8.ox + ((c % nav8.gw) + .5) * nav8.cw, nav8.oy + (((c / nav8.gw) | 0) + .5) * nav8.ch]); }
      vanh.push({ zone: 37, vanh: R.ring, khoa: "37:v" + R.ring, ten: R.name, lo: R.lo, hi: R.hi, cap: R.lo,
        neo, banKinh: [900, 620], bk8Nav: nav8, jmo: bk && bk.jmo, giu: bk && bk.giu, w: nav8.w, h: nav8.h }); } }
  return (NOI = { thanh: thanh.sort((a, b) => b.zone - a.zone), bai: bai.sort((a, b) => a.cap - b.cap), vanh });
}
const huongDi = (dx, dy) => (Math.round(Math.atan2(-dx, dy * 2) / (Math.PI / 4)) % 8 + 8) % 8;

// --- NavMesh phía server (14/12/2026, Huy báo bot đi xuyên thành): lưới va chạm jmo có sẵn
// trong dữ liệu map (obs = tường/nhà/cây đã nướng từ client) + A* có trọng số + rút gọn
// waypoint bằng kiểm đoạn thẳng (string-pulling) + steering tăng/giảm tốc, làn lệch riêng.
// Cùng luật lưới với client (ô 24×12, logic 24×24, chéo chỉ khi 2 ô kề cạnh trống, giữ vùng
// liên thông lớn nhất / vùng giu) nên bot đi đúng đường người chơi đi được, qua cổng thành
// thay vì xuyên tường — tư duy NavMesh/steering kiểu Unity, code tự viết cho game này.
const NAV = new Map(); // zone -> lưới đã dựng (LRU, trần 48: 2 thành + 39 bãi + dư)
let NAV_NHAP = null; // mảng nháp A* dùng chung (gen-stamp, không xóa cả lưới mỗi lần tìm)
function keO(nav, i, g, cb) {
  const W = nav.gw, H = nav.gh, x = i % W, y = (i / W) | 0;
  const ok = (X, Y) => X >= 0 && Y >= 0 && X < W && Y < H && g[Y * W + X];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const X = x + dx, Y = y + dy;
    if (!ok(X, Y)) continue;
    if (dx && dy && !(ok(x + dx, y) && ok(x, y + dy))) continue;
    cb(Y * W + X, dx, dy);
  }
}
function navCua(dich) {
  if (!dich) return null;
  const khoaNav = dich.khoa || dich.zone;
  let nav = NAV.get(khoaNav);
  if (nav) { NAV.delete(khoaNav); NAV.set(khoaNav, nav); return nav; }
  if (dich.bk8Nav) { // đích vành Biện Kinh: NavMesh đất mở rộng (gốc tọa độ âm), thành vẫn nav gốc riêng
    const v = dich.bk8Nav;
    nav = { gw: v.gw, gh: v.gh, cw: v.cw, ch: v.ch, ox: v.ox, oy: v.oy, w: v.w, h: v.h,
      grid: v.walk, comp: v.comp, cells: new Int32Array(0) };
    NAV.set(khoaNav, nav);
    while (NAV.size > 48) NAV.delete(NAV.keys().next().value);
    return nav;
  }
  if (!dich.jmo || !dich.jmo.obs) return null;
  const j = dich.jmo, n = j.gw * j.gh, b = Buffer.from(j.obs, "base64");
  nav = { gw: j.gw, gh: j.gh, cw: j.cw, ch: j.ch, ox: 0, oy: 0, w: dich.w || j.gw * j.cw, h: dich.h || j.gh * j.ch };
  const free = new Uint8Array(n);
  for (let i = 0; i < n; i++) free[i] = (b[i >> 3] >> (i & 7)) & 1 ? 0 : 1;
  const comp = new Int32Array(n).fill(-1), sizes = [], q = new Int32Array(n);
  for (let s0 = 0; s0 < n; s0++) {
    if (!free[s0] || comp[s0] >= 0) continue;
    const c = sizes.length; let head = 0, tail = 0; q[tail++] = s0; comp[s0] = c;
    while (head < tail) { const i = q[head++]; keO(nav, i, free, (k) => { if (comp[k] < 0) { comp[k] = c; q[tail++] = k; } }); }
    sizes.push(tail);
  }
  let giu = new Set([sizes.indexOf(Math.max(...sizes))]);
  if (dich.giu && dich.giu.length) {
    const k = new Set();
    for (const [x, y] of dich.giu) {
      const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch); let c = -1, bd = Infinity;
      for (let dy = -24; dy <= 24; dy++) for (let dx = -12; dx <= 12; dx++) {
        const X = cx + dx, Y = cy + dy, d = Math.hypot(dx * nav.cw, dy * nav.ch * 2);
        if (X >= 0 && Y >= 0 && X < nav.gw && Y < nav.gh && free[Y * nav.gw + X] && d < bd) { bd = d; c = comp[Y * nav.gw + X]; }
      }
      if (c >= 0) k.add(c);
    }
    if (k.size) giu = k;
  }
  nav.grid = new Uint8Array(n); nav.comp = comp;
  const cells = [];
  for (let i = 0; i < n; i++) { nav.grid[i] = free[i] && giu.has(comp[i]) ? 1 : 0; if (nav.grid[i]) cells.push(i); }
  nav.cells = Int32Array.from(cells);
  NAV.set(khoaNav, nav);
  while (NAV.size > 48) NAV.delete(NAV.keys().next().value);
  return nav;
}
const oCua = (nav, x, y) => { const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch);
  return cx < 0 || cy < 0 || cx >= nav.gw || cy >= nav.gh ? -1 : cy * nav.gw + cx; };
const diDuoc = (nav, x, y) => Number.isFinite(x) && Number.isFinite(y); // dot33 Huy: tat ca map khong vat can
const tamO = (nav, i) => [(nav.ox || 0) + ((i % nav.gw) + .5) * nav.cw, (nav.oy || 0) + (((i / nav.gw) | 0) + .5) * nav.ch];
function oGan(nav, x, y, r = 14) {
  const i = oCua(nav, x, y);
  if (i >= 0 && nav.grid[i]) return i;
  const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch);
  let best = -1, bd = Infinity;
  for (let dy = -r * 2; dy <= r * 2; dy++) for (let dx = -r; dx <= r; dx++) {
    const X = cx + dx, Y = cy + dy;
    if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh || !nav.grid[Y * nav.gw + X]) continue;
    const d = Math.hypot(dx * nav.cw, dy * nav.ch * 2);
    if (d < bd) { bd = d; best = Y * nav.gw + X; }
  }
  return best;
}
// điểm đi được: giữ nguyên nếu đã trống, không thì snap về tâm ô trống gần nhất (<= r ô)
function diemDiDuoc(nav, x, y, r = 14) {
  if (diDuoc(nav, x, y)) return [x, y];
  const i = oGan(nav, x, y, r);
  return i >= 0 ? tamO(nav, i) : null;
}
// đoạn thẳng a->b đi được không: duyệt đúng mọi ô đoạn thẳng đi qua (Amanatides–Woo),
// qua đúng góc ô thì 2 ô kề cũng phải trống — cùng luật tìm đường, không cắt góc tường.
function thangDuoc(nav, ax, ay, bx, by) { return true; // dot33 khong vat can
  const W = nav.gw, H = nav.gh, g = nav.grid, cw = nav.cw, ch = nav.ch;
  const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x] === 1;
  const ox = nav.ox || 0, oy = nav.oy || 0;
  let x = Math.floor((ax - ox) / cw), y = Math.floor((ay - oy) / ch);
  const x1 = Math.floor((bx - ox) / cw), y1 = Math.floor((by - oy) / ch), dx = bx - ax, dy = by - ay, sx = Math.sign(dx), sy = Math.sign(dy);
  if (!ok(x, y) || !ok(x1, y1)) return false;
  const tdx = dx ? Math.abs(cw / dx) : Infinity, tdy = dy ? Math.abs(ch / dy) : Infinity;
  let tx = dx ? (sx > 0 ? ox + (x + 1) * cw - ax : ax - (ox + x * cw)) / Math.abs(dx) : Infinity;
  let ty = dy ? (sy > 0 ? oy + (y + 1) * ch - ay : ay - (oy + y * ch)) / Math.abs(dy) : Infinity;
  for (let guard = W + H + 4; (x !== x1 || y !== y1) && guard > 0; guard--) {
    if (Math.abs(tx - ty) < 1e-9) {
      if (!ok(x + sx, y) || !ok(x, y + sy)) return false;
      x += sx; y += sy; tx += tdx; ty += tdy;
    } else if (tx < ty) { x += sx; tx += tdx; } else { y += sy; ty += tdy; }
    if (!ok(x, y)) return false;
  }
  return true;
}
// A* nặng heuristic (nang=2: mở ít nút, đường dài hơn chút không đáng kể) + rút gọn waypoint.
// Trả { diem: [[x,y]…] không gồm điểm đầu, dai: độ dài logic cả đường } hoặc null.
function timDuong(nav, ax, ay, bx, by, maxNodes = 2500, nang = 4) { // ngân sách nút cứng: đích vòng vèo quá mức thì bỏ ứng viên, không gai CPU máy chủ
  const daiThang = Math.hypot(bx - ax, (by - ay) * 2);
  if (thangDuoc(nav, ax, ay, bx, by)) return { diem: [[bx, by]], dai: daiThang };
  const s = oGan(nav, ax, ay), t = oGan(nav, bx, by);
  if (s < 0 || t < 0 || nav.comp[s] !== nav.comp[t]) return null;
  const W = nav.gw, n = W * nav.gh, CW = nav.cw, CH = nav.ch * 2;
  if (!NAV_NHAP || NAV_NHAP.n < n) NAV_NHAP = { n, g: new Float32Array(n), from: new Int32Array(n), dau: new Uint32Array(n), gen: 0 };
  const S = NAV_NHAP;
  if (++S.gen >= 0x3ffffff0) { S.dau.fill(0); S.gen = 1; }
  const gen = S.gen * 2, g = S.g, from = S.from, dau = S.dau;
  const tx = t % W, ty = (t / W) | 0;
  const hh = (i) => Math.hypot(((i % W) - tx) * CW, (((i / W) | 0) - ty) * CH);
  const hk = [], hv = []; // đống nhị phân (khóa, ưu tiên)
  const push = (key, pri) => { let i = hk.length; hk.push(key); hv.push(pri);
    while (i > 0) { const par = (i - 1) >> 1; if (hv[par] <= hv[i]) break;
      [hk[par], hk[i]] = [hk[i], hk[par]]; [hv[par], hv[i]] = [hv[i], hv[par]]; i = par; } };
  const pop = () => { const top = hk[0], lk = hk.pop(), lv = hv.pop();
    if (hk.length) { hk[0] = lk; hv[0] = lv; let i = 0;
      for (;;) { const l = i * 2 + 1, r = l + 1; let m = i;
        if (l < hk.length && hv[l] < hv[m]) m = l;
        if (r < hk.length && hv[r] < hv[m]) m = r;
        if (m === i) break;
        [hk[m], hk[i]] = [hk[i], hk[m]]; [hv[m], hv[i]] = [hv[i], hv[m]]; i = m; } }
    return top; };
  dau[s] = gen; g[s] = 0; from[s] = -1; push(s, nang * hh(s));
  let seen = 0;
  while (hk.length) {
    const i = pop();
    if (i === t) break;
    if (dau[i] === gen + 1) continue;
    dau[i] = gen + 1;
    if (++seen > maxNodes) return null;
    const gi = g[i];
    keO(nav, i, nav.grid, (k, dx, dy) => {
      const c = gi + Math.hypot(dx * CW, dy * CH);
      const cu = (dau[k] | 1) === (gen | 1) ? g[k] : Infinity;
      if (c < cu) { if (dau[k] !== gen + 1) dau[k] = gen; g[k] = c; from[k] = i; push(k, c + nang * hh(k)); }
    });
  }
  const thay = (i) => (dau[i] | 1) === (gen | 1);
  if (s !== t && (!thay(t) || from[t] < 0)) return null;
  const cells = [];
  for (let i = t; i !== s && i >= 0; i = thay(i) ? from[i] : -1) cells.push(i);
  cells.reverse();
  const pts = cells.map((i) => tamO(nav, i));
  if (pts.length && diDuoc(nav, bx, by)) pts[pts.length - 1] = [bx, by];
  if (!pts.length) pts.push([bx, by]);
  const out = [];
  let cx = ax, cy = ay, k = 0;
  while (k < pts.length) {
    // nhảy tới điểm xa nhất còn đi thẳng được: tìm nhị phân (quét lùi từng điểm là O(n^2)
    // lần kiểm đoạn thẳng — gai CPU 60 ms ở Ba Lăng). Chỉ nhận điểm đã kiểm thangDuoc=true
    // nên mọi đoạn waypoint vẫn chắc chắn không xuyên vật cản.
    let j = k;
    if (thangDuoc(nav, cx, cy, pts[pts.length - 1][0], pts[pts.length - 1][1])) j = pts.length - 1;
    else if (thangDuoc(nav, cx, cy, pts[k][0], pts[k][1])) {
      let lo = k, hi = pts.length - 1; // lo đi thẳng được, hi không
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (thangDuoc(nav, cx, cy, pts[mid][0], pts[mid][1])) lo = mid; else hi = mid;
      }
      j = lo;
    }
    out.push(pts[j]); [cx, cy] = pts[j]; k = j + 1;
  }
  let dai = 0; cx = ax; cy = ay;
  for (const [x, y] of out) { dai += Math.hypot(x - cx, (y - cy) * 2); cx = x; cy = y; }
  return { diem: out, dai };
}

function diemNeo(bot, dich) {
  const a = dich.neo[Math.floor(bot.rnd() * dich.neo.length)];
  const nav = navCua(dich);
  const tho = [a[0] + (bot.rnd() - .5) * 180, a[1] + (bot.rnd() - .5) * 100];
  if (!nav) return tho;
  const p = diemDiDuoc(nav, tho[0], tho[1], 18) || diemDiDuoc(nav, a[0], a[1], 40);
  if (dich.vanh) return p && BK8.ringAt(p[0], p[1]) === dich.vanh ? p : a;
  return p || diemDiDuoc(nav, 1344, 1344, 60) || tho;
}
function chonDiemDi(bot) {
  const nav = navCua(bot.dich);
  bot.duong = null; bot.diemDi = null;
  if (!nav) return false;
  // đang đứng trong ô chặn (spawn cũ / đổi zone): snap ra ô trống gần nhất trước khi lập đường
  if (!diDuoc(nav, bot.x, bot.y)) {
    const p = diemDiDuoc(nav, bot.x, bot.y, 24);
    if (p) [bot.x, bot.y] = p;
  }
  const [rx, ry] = bot.dich.banKinh;
  // Huy chốt 22:54 ngày 13/12/2026: chặng xa 1.050–1.500 đơn vị logic, hạn chế quay đầu gắt.
  // Nay thêm: đích phải đi được (snap), đường A* vòng qua tường/nhà, độ dài đường thật vẫn xa.
  // Hành vi tụ điểm kiểu server đông người (học thiết kế, tự viết): một phần bot cùng hướng về
  // một neo NPC chung theo khung 10 phút (chợ/cổng/khu NPC đông dần rồi tan), phần còn lại tản ra.
  const oBaiDanh = (bot.dich.neo.length === 1 || bot.dich.vanh) && ["luyenCong", "sanBoss"].includes(bot.viec);
  const mucTieu = oBaiDanh ? 650 + bot.rnd() * 320 : 1050 + bot.rnd() * 450; // bãi: chạy xa đổi cụm quái rồi đánh ngắn; thành: chặng xa như Huy chốt
  const neoTu = bot.dich.neo.length > 1
    ? bot.dich.neo[bam(bot.dich.zone + ":" + Math.floor(Date.now() / 600000)) % bot.dich.neo.length] : null;
  const ungVien = [];
  for (let i = 0; i < 28; i++) {
    let diem;
    if (neoTu && i % 6 === 0) { // tụ điểm chỉ là điểm hẹn thưa, không kéo cả đám về đứng một chỗ
      diem = [neoTu[0] + (bot.rnd() - .5) * 560, neoTu[1] + (bot.rnd() - .5) * 320];
    } else if (bot.dich.vanh) {
      diem = [bot.neo[0] + (bot.rnd() - .5) * 2 * rx, bot.neo[1] + (bot.rnd() - .5) * 2 * ry];
    } else if (bot.dich.neo.length > 1 && i % 3 === 2) { // một phần đích tản khắp phố/bãi trống như người chơi chạy việc
      diem = tamO(nav, nav.cells[Math.floor(bot.rnd() * nav.cells.length)]);
    } else if (bot.dich.neo.length > 1) {
      const a = bot.dich.neo[Math.floor(bot.rnd() * bot.dich.neo.length)];
      diem = [a[0] + (bot.rnd() - .5) * 460, a[1] + (bot.rnd() - .5) * 260];
    } else {
      diem = [bot.neo[0] + (bot.rnd() - .5) * 2 * rx, bot.neo[1] + (bot.rnd() - .5) * 2 * ry];
    }
    diem = diemDiDuoc(nav, diem[0], diem[1], 10);
    if (!diem) continue;
    if (bot.dich.vanh && BK8.ringAt(diem[0], diem[1]) !== bot.dich.vanh) continue;
    const dx = diem[0] - bot.x, dy = (diem[1] - bot.y) * 2, d = Math.hypot(dx, dy);
    if (d < (oBaiDanh ? 420 : 650)) continue;
    const thangHuong = bot.huong ? (dx / d) * bot.huong[0] + (dy / d) * bot.huong[1] : 0;
    let dong = 0; // steering separation cấp đích (Unity): tránh chọn cùng một điểm đang đông bot
    for (const b of bots) if (b !== bot && b.zone === bot.zone && Math.hypot(b.x - diem[0], (b.y - diem[1]) * 2) < 190) dong++;
    let diemSo = -Math.abs(d - mucTieu) - Math.max(0, 900 - d) * 2 - Math.max(0, d - 1600) * 1.5 + thangHuong * 420 + bot.rnd() * 90 - Math.min(8, dong) * 55;
    if (thangHuong < -.5) diemSo += (thangHuong + .5) * 900;
    ungVien.push({ diem, diemSo });
  }
  ungVien.sort((a, b) => b.diemSo - a.diemSo);
  let duPhong = null;
  const hanChot = Date.now() + 12; // ngân sách lập đường mỗi chặng: quá hạn thì nghỉ ngắn rồi thử đích khác, không gai CPU
  for (const u of ungVien.slice(0, 6)) {
    if (Date.now() > hanChot) break;
    const duong = timDuong(nav, bot.x, bot.y, u.diem[0], u.diem[1]);
    if (!duong || duong.dai < (oBaiDanh ? 480 : 650) || duong.dai > 2600) continue; // đường vòng quá xa: bỏ, chọn đích khác
    if (!duPhong || Math.abs(duong.dai - mucTieu) < Math.abs(duPhong.duong.dai - mucTieu)) duPhong = { u, duong };
    if (oBaiDanh ? duong.dai <= 1150 : duong.dai >= 850 && duong.dai <= 2000) break;
  }
  if (!duPhong) { // bãi hẹp / đích quanh neo không tới được: lấy ô trống ngẫu nhiên đủ xa
    for (let i = 0; i < 24 && !duPhong && Date.now() <= hanChot; i++) {
      let x, y;
      if (bot.dich.vanh) { const cells = BK8.bake().cells[bot.dich.vanh], c = cells[Math.floor(bot.rnd() * cells.length)];
        [x, y] = tamO(nav, c); }
      else [x, y] = tamO(nav, nav.cells[Math.floor(bot.rnd() * nav.cells.length)]);
      const d = Math.hypot(x - bot.x, (y - bot.y) * 2);
      if (d < (oBaiDanh ? 450 : 600) || d > 1500) continue;
      const duong = timDuong(nav, bot.x, bot.y, x, y);
      if (duong && duong.dai >= (oBaiDanh ? 480 : 600) && duong.dai <= 2200) duPhong = { u: { diem: [x, y] }, duong };
    }
  }
  if (!duPhong) { bot.choDen = Date.now() + 250 + bot.rnd() * 450; return false; }
  // làn lệch riêng từng bot (steering separation nhẹ): waypoint trung gian lệch ngang tối đa
  // ±18 đơn vị nếu cả 2 đoạn kề vẫn đi thẳng được — đám bot không xếp hàng một vệt qua cổng.
  const lan = (bot.rnd() - .5) * 36, pts = duPhong.duong.diem.map((p) => [...p]);
  let truoc = [bot.x, bot.y];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[i + 1];
    const dx = nx - truoc[0], dy2 = (ny - truoc[1]) * 2, d = Math.hypot(dx, dy2) || 1;
    // đẩy waypoint ra xa ô chặn kề (steering obstacle avoidance): không ôm góc nhà/tường
    let rx = 0, ry = 0;
    const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch);
    for (let ddy = -1; ddy <= 1; ddy++) for (let ddx = -1; ddx <= 1; ddx++) {
      if (!ddx && !ddy) continue;
      const X = cx + ddx, Y = cy + ddy;
      if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh || !nav.grid[Y * nav.gw + X]) { rx -= ddx * 5; ry -= ddy * 2.5; }
    }
    rx = Math.max(-10, Math.min(10, rx)); ry = Math.max(-5, Math.min(5, ry));
    const thu = [
      [x + rx + (-dy2 / d) * lan, y + ry + (dx / d) * lan / 2],
      [x + rx, y + ry],
      [x + (-dy2 / d) * lan, y + (dx / d) * lan / 2],
    ];
    for (const [ox, oy] of thu) {
      if (thangDuoc(nav, truoc[0], truoc[1], ox, oy) && thangDuoc(nav, ox, oy, nx, ny)) { pts[i] = [ox, oy]; break; }
    }
    truoc = pts[i];
  }
  bot.duong = pts;
  bot.diemDi = pts[pts.length - 1];
  // như người chơi: chặng xa thì lên ngựa, tới bãi đánh/ngồi mới xuống; một ít bot thích đi bộ
  bot.ngua = !!(bot.maNgua && duPhong.duong.dai >= 700 && bot.rnd() < .88);
  bot.tocMuc = bot.toc * (bot.ngua ? 1.34 : 1) * (.94 + bot.rnd() * .12); // tốc độ riêng từng chặng, đổi dần (không nhảy)
  const dx = pts[0][0] - bot.x, dy = (pts[0][1] - bot.y) * 2, d = Math.hypot(dx, dy) || 1;
  bot.huong = [dx / d, dy / d];
  return true;
}

// --- chấm điểm tiện ích: cổng cứng trước, tính cách quyết định, cam kết chống nhảy việc ---
const VIEC = ["luyenCong", "veThanh", "nghiNgoi", "diCho", "khamPha", "xaGiao", "sanBoss"];
function chamDiem(bot, gio, rnd, now = Date.now()) {
  const t = bot.hoSo.trait, cap = bot.cap || 1, diem = {};
  const dem = gio >= bot.hoSo.ngu || gio < bot.hoSo.thuc;
  // lịch thức/ngủ chỉ đổi nhịp việc, không khóa cả dàn ngồi: bot đang online vẫn chạy việc,
  // luyện đêm/chợ/xã giao; nghỉ chỉ là quãng ngắn có cooldown như người chơi treo máy ít phút.
  diem.luyenCong = (dem ? .02 : .35) + t.kienTri * .45 + t.hamChien * .2 + (bot.hoSo.mucTieu === "lên cấp" ? .25 : 0);
  diem.veThanh = .12 + t.canThan * .25 + (dem ? .12 : 0) + (bot.hp < 45 ? .8 : 0);
  diem.nghiNgoi = now < (bot.nghiSau || 0) ? -9 : (dem ? .52 : .38) + (1 - t.kienTri) * .15 + (bot.hp < 30 ? .55 : 0);
  diem.diCho = .12 + t.tieuTien * .5 + (dem ? .1 : 0) + (bot.hoSo.mucTieu === "kiếm tiền" ? .3 : 0);
  diem.khamPha = .1 + t.thichKhamPha * .55;
  diem.xaGiao = .1 + t.xaGiao * .55 + (dem ? .08 : 0) + (bot.hoSo.mucTieu === "kết bạn" ? .3 : 0);
  diem.sanBoss = cap < 40 ? -9 : .05 + t.thamVong * .5 + t.hamChien * .3 - t.canThan * .25;
  for (const k of VIEC) diem[k] += (rnd() - .5) * .12; // nhiễu riêng từng con, từng lượt
  if (bot.viec && bot.viec !== "nghiNgoi" && diem[bot.viec] > -9) diem[bot.viec] += .22; // cam kết việc đang làm; nghỉ không tự gia hạn
  return diem;
}
function chonViec(bot, gio, rnd, now = Date.now()) {
  const diem = chamDiem(bot, gio, rnd, now);
  return VIEC.reduce((a, b) => (diem[b] > diem[a] ? b : a));
}

// --- trí nhớ bền: sự kiện + ân/oán bot-bot (không hồ sơ người thật) ---
function docNho() { try { return JSON.parse(fs.readFileSync(FILE(), "utf8")); } catch { return {}; } }
function ghiNho(nho) { try { fs.mkdirSync(D.ROOT, { recursive: true }); const tmp = FILE() + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(nho)); fs.renameSync(tmp, FILE()); } catch (e) { console.error("[bot-tu-duy] ghi nhớ:", e.message); } }
function nhoSuKien(nho, ten, loai, chiTiet) {
  const m = nho[ten] || (nho[ten] = { suKien: [], anOan: {}, traitTroi: {} });
  m.suKien.push({ luc: Date.now(), loai, chiTiet }); if (m.suKien.length > 40) m.suKien.splice(0, m.suKien.length - 40);
  // trôi dạt tính cách theo trải nghiệm, có trần ±0.15 so nền
  const troi = { sanBoss: ["thamVong", .01], luyenCong: ["kienTri", .005], xaGiao: ["xaGiao", .01], nghiNgoi: ["canThan", .005] }[loai];
  if (troi) m.traitTroi[troi[0]] = Math.max(-.15, Math.min(.15, (m.traitTroi[troi[0]] || 0) + troi[1]));
  return m;
}

// --- dàn bot: giữ nhân vật cũ nếu có (npc*/bottd*), thiếu thì tạo mới cấp thấp ---
let bots = [], hen = null, lat = 0;
function tenBot(i) {
  try { const kho = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets/data/ten-bot.json"), "utf8"));
    const ds = [...(kho.nam || []), ...(kho.nu || []), ...(kho.chung || [])];
    const ten = String(ds[i % ds.length] || "").replace(/[<>&"'`\\]/g, "").slice(0, 14).trim();
    if (ten.length >= 2 && !D.tenDaCo(ten)) return ten;
  } catch {}
  return "GiangHo" + (1000 + i);
}
function dungDan(so) {
  const nho = docNho(), ds = [];
  const cu = D.dsTk().filter((tk) => /^(npc|bottd)/.test(tk.ten) && tk.nv.some(Boolean));
  for (let i = 0; i < so; i++) {
    let tk = cu[i];
    if (!tk) {
      const tenTk = "bottd" + String(i + 1).padStart(3, "0");
      tk = D.docTk(tenTk) || D.taoTk(tenTk, crypto.randomBytes(12).toString("hex"), false);
      if (!tk.nv[0]) {
        const fac = i % 10, series = [0,0,1,1,2,2,3,3,4,4][fac];
        tk.nv[0] = { v: 1, slot: 0, name: tenBot(i), server: 1, lvl: 10 + (i % 40), exp: 0, gold: 5000, bag: [], equip: {}, looks: {},
          uN: 0, locDo: 0, sex: i % 3 ? "m" : "f", series, fac, facKey: null, created: Date.now(), last: Date.now(), attr: {}, skills: {}, books: [] };
        tk.npc = 1; D.ghiTk(tk);
      }
    }
    const h = tk.nv.find(Boolean), hs = hoSo(h.name), m = nho[h.name];
    if (m && m.traitTroi) for (const [k, v] of Object.entries(m.traitTroi)) hs.trait[k] = Math.max(0, Math.min(1, hs.trait[k] + v));
    const r = rng(bam(h.name) ^ 0x9e3779b9);
    const maNgua = (h.looks && h.looks.horse) || ((h.lvl || 1) >= 20 ? [9, 5, 8, 4, 7][h.series | 0] || 9 : 0);
    ds.push({ tk, h, hoSo: hs, rnd: r, cap: h.lvl || 1, hp: 100, viec: null, zone: 37, x: 15661, y: 9985, maNgua, ngua: false, ngoiDen: 0, nghiSau: 0,
      dich: null, neo: [15661, 9985], diemDi: null, duong: null, huong: null, dir: 0, toc: 105 + r() * 30, tocMuc: 120, tocHien: 70, dungDen: 0, danhDen: 0, choDen: 0,
      tickCuoi: 0, doiViecLuc: 0, chatLuc: Date.now() + r() * 600000, atk: 0 });
  }
  return { ds, nho };
}

const CAU = {
  luyenCong: ["Bãi này luyện ổn, cày thêm chút nữa.", "Sắp lên cấp rồi, ráng thêm vòng nữa."],
  veThanh: ["Về thành sửa đồ cái đã.", "Hết thuốc rồi, về mua thêm."],
  nghiNgoi: ["Nghỉ tay chút, mai cày tiếp.", "Ngồi đây ngắm cảnh cũng vui."],
  diCho: ["Ai có đồ ngon rao lên xem nào.", "Đi chợ kiếm món hời thôi."],
  khamPha: ["Qua bãi lạ xem có gì hay không.", "Đi dạo giang hồ một vòng."],
  xaGiao: ["Ai tổ đội luyện công không?", "Chào anh em, hôm nay đông vui nhỉ."],
  sanBoss: ["Nghe nói boss sắp ra, đi canh thôi.", "Săn boss kiếm đồ xịn nào."],
};
function tickBot(bot, nho, gio, now = Date.now()) {
  let doiZone = false;
  if (now >= bot.doiViecLuc) {
    const cuViec = bot.viec, moi = chonViec(bot, gio, bot.rnd, now);
    if (moi !== bot.viec) { bot.viec = moi; nhoSuKien(nho, bot.h.name, moi, bot.hoSo.arch); }
    if (cuViec === "nghiNgoi" && moi !== "nghiNgoi") bot.nghiSau = now + (12 + bot.rnd() * 13) * 60000;
    bot.doiViecLuc = now + (bot.viec === "nghiNgoi" ? 35 + bot.rnd() * 35 : (3 + bot.rnd() * 5) * 60) * 1000;
    const { thanh, bai, vanh } = noi(), cu = bot.dich;
    if (["veThanh", "nghiNgoi", "diCho", "xaGiao"].includes(bot.viec)) bot.dich = thanh[Math.floor(bot.rnd() * thanh.length)];
    else if (bot.viec === "khamPha") bot.dich = bai[Math.floor(bot.rnd() * bai.length)] || thanh[0];
    else {
      // bãi quen + trần mật độ (học đời sống bot server đông người, tự viết): giữ bãi quen còn
      // hợp cấp, né bãi đã đông >=6 bot, dải cấp ưu tiên [cấp-10, cấp+5]
      const demZone = (z) => bots.reduce((n, b) => n + (b !== bot && ((b.dich && b.dich.khoa) || b.zone) === z ? 1 : 0), 0);
      const hopVanh = (vanh || []).filter((v) => bot.cap >= v.lo - 5 && bot.cap <= v.hi + 5 && demZone(v.khoa) < 16);
      if (hopVanh.length && bot.rnd() < .5) { bot.dich = hopVanh[Math.floor(bot.rnd() * hopVanh.length)]; bot.hoSo.baiQuen = bot.dich.khoa; }
      else {
      let hop = bai.filter((b) => b.cap >= bot.cap - 10 && b.cap <= bot.cap + 5);
      if (!hop.length) hop = bai.filter((b) => Math.abs(b.cap - bot.cap) <= 15);
      const quen = hop.find((b) => b.zone === bot.hoSo.baiQuen);
      const thoang = hop.filter((b) => demZone(b.zone) < 6);
      bot.dich = (quen && demZone(quen.zone) < 9 && bot.rnd() < .7) ? quen
        : (thoang.length ? thoang : hop)[Math.floor(bot.rnd() * (thoang.length ? thoang : hop).length)] || bai[bai.length - 1] || thanh[0];
      if (bot.viec === "luyenCong" && (!quen || bot.dich !== quen)) bot.hoSo.baiQuen = bot.dich.zone;
      }
    }
    doiZone = !cu || (cu.khoa || cu.zone) !== (bot.dich.khoa || bot.dich.zone);
    if (doiZone) {
      if (cu && cu.zone === bot.dich.zone && TG.roi) TG.roi(bot.tk.ten); // đổi vành cùng zone: xóa mốc cũ, không vệt bay xuyên map
      bot.zone = bot.dich.zone; bot.neo = diemNeo(bot, bot.dich);
      [bot.x, bot.y] = bot.neo; bot.diemDi = null; bot.duong = null; bot.huong = null; bot.ngua = false; bot._mocCuoi = null; bot.tocHien = bot.toc * .55; bot.dungDen = 0; bot.danhDen = 0; bot.ngoiDen = 0;
    }
  }
  // Quỹ đạo theo thời gian thật, mỗi bot phát hiện diện mỗi 100 ms qua kênh tức thời
  // (the-gioi.datBot -> ws "vtb" gom 50 ms). Mốc 100 ms (trước 150) + mốc riêng tại góc cua
  // waypoint: client nội suy đúng đường vòng qua tường, không cắt góc, đổi hướng mượt hơn.
  // Steering: tốc độ hiện tại bám tốc độ mục tiêu có giới hạn tăng/giảm, chậm lại trước cua
  // gắt và gần đích — không còn bước tốc độ nhảy đột ngột gây khựng.
  const batDau = doiZone || !bot.tickCuoi ? now - 100 : Math.max(bot.tickCuoi, now - 300);
  const tr = [], danh = ["luyenCong", "sanBoss"].includes(bot.viec);
  const nav = navCua(bot.dich);
  let mocTruoc = batDau, mocCuoiDaPhat = -Infinity;
  const phatMoc = (t, act) => {
    const tm = Math.round(t);
    if (tm <= mocCuoiDaPhat) return;
    mocCuoiDaPhat = tm;
    let mx = Math.round(bot.x * 100) / 100, my = Math.round(bot.y * 100) / 100;
    if (nav) { // mốc làm tròn/trượt tường không được tạo đoạn nội suy cắt góc ô chặn
      const cu = bot._mocCuoi && bot._mocCuoi.zone === bot.zone ? bot._mocCuoi : null;
      const hop = (x, y) => diDuoc(nav, x, y) && (!cu || thangDuoc(nav, cu.x, cu.y, x, y));
      if (!hop(mx, my)) {
        let thay = false;
        for (const [ox, oy] of [[0, 0], [-.5, 0], [.5, 0], [0, -.25], [0, .25], [-1, 0], [1, 0], [0, -.5], [0, .5],
          [-1, -.5], [1, .5], [-1, .5], [1, -.5], [-2, 0], [2, 0], [0, -1], [0, 1], [-2, -1], [2, 1], [-2, 1], [2, -1]]) {
          const x = Math.round((bot.x + ox) * 100) / 100, y = Math.round((bot.y + oy) * 100) / 100;
          if (hop(x, y)) { mx = x; my = y; thay = true; break; }
        }
        if (!thay && cu) { mx = cu.x; my = cu.y; } // giữ mốc cũ 1 nhịp còn hơn vẽ xuyên góc tường
      }
      bot._mocCuoi = { zone: bot.zone, x: mx, y: my };
    }
    tr.push([tm, mx, my, bot.dir, act, bot.atk, 1, danh ? 1 : 0]);
  };
  for (let t = Math.min(now, mocTruoc + 100); ; t = Math.min(now, t + 100)) {
    let act = "run", curT = mocTruoc, conLai = Math.max(0, (t - mocTruoc) / 1000);
    for (let lap = 0; lap < 8 && conLai > 1e-4; lap++) {
      if (curT < (bot.ngoiDen || 0)) { act = "sit"; bot.ngua = false; break; }
      if (curT < bot.danhDen) {
        act = "attack";
        if (curT >= (bot.atkLuc || 0)) { bot.atk++; bot.atkLuc = curT + 900 + bot.rnd() * 500; }
        if (bot.danhDen >= t) break;
        conLai = (t - bot.danhDen) / 1000; curT = bot.danhDen; continue;
      }
      if (curT < bot.dungDen) {
        act = "stand";
        if (bot.dungDen >= t) break;
        conLai = (t - bot.dungDen) / 1000; curT = bot.dungDen; continue;
      }
      if (!bot.duong || !bot.duong.length) {
        if (curT < (bot.choDen || 0)) { act = "stand"; break; }
        if (!chonDiemDi(bot)) { act = "stand"; break; }
      }
      const [wx, wy] = bot.duong[0];
      const dx = wx - bot.x, dy = wy - bot.y, d = Math.hypot(dx, dy * 2);
      if (d < 1) { bot.duong.shift(); continue; }
      // tốc độ mục tiêu: chậm trước cua gắt / gần đích cuối, tăng tốc có giới hạn
      let tocMuc = bot.tocMuc || bot.toc;
      if (bot.duong.length === 1 && d < 200) tocMuc *= Math.max(.45, d / 200);
      else if (bot.duong.length > 1 && d < 130) {
        const [nx, ny] = bot.duong[1];
        const d2 = Math.hypot(nx - wx, (ny - wy) * 2) || 1;
        const cos = (dx / d) * ((nx - wx) / d2) + ((dy * 2) / d) * (((ny - wy) * 2) / d2);
        if (cos < .7) tocMuc *= .72 + .28 * Math.max(0, cos) / .7;
      }
      bot.tocHien += Math.max(-280 * conLai, Math.min(190 * conLai, tocMuc - bot.tocHien));
      bot.tocHien = Math.max(35, bot.tocHien);
      const buoc = bot.tocHien * conLai;
      bot.dir = huongDi(dx, dy);
      bot.huong = [dx / d, (dy * 2) / d];
      act = "run";
      if (d <= buoc) {
        // tới waypoint trong đoạn mốc: phát mốc góc cua đúng thời điểm tới, đi tiếp ngay
        const dungHet = d / bot.tocHien;
        bot.x = wx; bot.y = wy; bot.duong.shift();
        curT += dungHet * 1000; conLai = Math.max(0, conLai - dungHet);
        if (!bot.duong.length) { // tới đích cuối
          bot.diemDi = null;
          if (danh) { bot.ngua = false; bot.danhDen = curT + 1600 + bot.rnd() * 1600; bot.atk++; bot.atkLuc = curT + 900 + bot.rnd() * 500; act = "attack"; if (curT < t - 4) phatMoc(curT, act); break; }
          if (bot.viec === "nghiNgoi") { bot.ngua = false; bot.ngoiDen = Math.max(curT + 8000, bot.doiViecLuc); act = "sit"; if (curT < t - 4) phatMoc(curT, act); break; }
          const tuDiem = ["xaGiao", "diCho", "veThanh"].includes(bot.viec);
          if (bot.rnd() < (tuDiem ? .28 : .06)) { bot.ngua = false; bot.dungDen = curT + (tuDiem ? 800 + bot.rnd() * 1000 : 300 + bot.rnd() * 300); act = "stand"; if (curT < t - 4) phatMoc(curT, act); break; }
          if (curT < t - 4) phatMoc(curT, "run");
          continue; // nối ngay chặng xa kế tiếp, không khung đứng yên giả
        }
        if (curT < t - 4) phatMoc(curT, "run");
        continue;
      }
      const nx = bot.x + dx / d * buoc, ny = bot.y + dy * 2 / d * buoc / 2;
      if (nav && !thangDuoc(nav, bot.x, bot.y, nx, ny)) {
        // dự phòng trượt tường (sai số/làn lệch): thử trượt trục, không được thì lập đường lại
        if (thangDuoc(nav, bot.x, bot.y, nx, bot.y)) { bot.x = nx; }
        else if (thangDuoc(nav, bot.x, bot.y, bot.x, ny)) { bot.y = ny; }
        else { bot.duong = null; bot.diemDi = null; act = "stand"; }
        break;
      }
      bot.x = nx; bot.y = ny;
      break;
    }
    if (t < (bot.ngoiDen || 0)) act = "sit";
    phatMoc(t, act);
    mocTruoc = t;
    if (t >= now) break;
  }
  const dtTick = Math.min(3, Math.max(.05, (now - (bot.tickCuoi || now - 150)) / 1000));
  bot.tickCuoi = now;
  if (danh) bot.hp = Math.max(35, bot.hp - bot.rnd() * 4 * dtTick / 1.5); else bot.hp = Math.min(100, bot.hp + 3 * dtTick / 1.5);
  try {
    (TG.datBot || TG.nhip)(bot.tk, { o: bot.tk.nv.indexOf(bot.h), tin: null,
      s: { zone: bot.zone, lvl: bot.cap, look: { ...(bot.h.looks || {}), horse: bot.ngua ? bot.maNgua : 0 }, hp: Math.round(bot.hp), mp: 100, tr } });
  } catch (e) { /* một bot lỗi không làm sập dàn */ }
  bot._trCuoi = tr;
  if (now >= bot.chatLuc && bot.hoSo.trait.xaGiao > .35) {
    if (now - (tickBot._chatCuoi || 0) < 20000) { bot.chatLuc = now + 20000 + bot.rnd() * 40000; }
    else {
    tickBot._chatCuoi = now;
    bot.chatLuc = now + (15 + bot.rnd() * 25) * 60000;
    const cau = CAU[bot.viec] || CAU.xaGiao;
    try { TG.chat(bot.tk, { o: bot.tk.nv.indexOf(bot.h), ch: "CH_WORLD", t: cau[Math.floor(bot.rnd() * cau.length)] }); } catch {}
    }
  }
  // watchdog kẹt: đang chạy mà 4 giây không dịch chuyển thì bỏ đường, lập lại đích khác
  if (now - (bot._ktLuc || 0) > 4000) {
    const dx = bot.x - (bot._ktX ?? bot.x), dy = (bot.y - (bot._ktY ?? bot.y)) * 2;
    if (bot._ktLuc && bot.duong && bot.dungDen < now && bot.danhDen < now && bot.ngoiDen < now && Math.hypot(dx, dy) < 20) {
      bot.duong = null; bot.diemDi = null; bot.ket = (bot.ket || 0) + 1;
    }
    bot._ktLuc = now; bot._ktX = bot.x; bot._ktY = bot.y;
  }
}

function batDau() {
  if (!BAT()) { console.log("[bot-tu-duy] ẨN TẠM (VL_HIEN_BOT=1 + VL_BOT_TU_DUY=1 để hiện lại)"); return null; }
  const { ds, nho } = dungDan(SO()); bots = ds;
  const tNav = Date.now(), { thanh, bai } = noi();
  for (const d of [...thanh, ...bai]) navCua(d); // bake lưới mọi zone lúc mở máy chủ như NavMesh bake sẵn
  console.log(`[bot-tu-duy] NavMesh ${NAV.size} zone dựng trong ${Date.now() - tNav} ms (bot đi theo đường, không xuyên tường/nhà)`);
  console.log(`[bot-tu-duy] BẬT ${bots.length} bot tư duy riêng (tính cách/trí nhớ/mục tiêu riêng từng con)`);
  let ghiLuc = 0;
  hen = setInterval(() => {
    const gio = new Date(Date.now() + 7 * 3600e3).getUTCHours();
    const latNay = bots.filter((_, i) => i % 2 === lat); lat = (lat + 1) % 2; // chia 2 lát/50 ms: mỗi bot hiện diện 100 ms, tối đa ~65/130 mỗi lượt
    for (const b of latNay) tickBot(b, nho, gio);
    if (Date.now() - ghiLuc > 60000) { ghiLuc = Date.now(); ghiNho(nho); }
  }, 50);
  if (hen.unref) hen.unref();
  return bots;
}
function dung() { if (hen) clearInterval(hen); hen = null; bots = []; }

module.exports = { batDau, dung, HIEN_BOT, hoSo, chamDiem, chonViec, nhoSuKien, TRAIT, ARCH, VIEC,
  _test: { dungDan, tickBot, docNho, ghiNho, noi, huongDi, chonDiemDi, navCua, timDuong, thangDuoc, diDuoc, diemDiDuoc, NAV } };
