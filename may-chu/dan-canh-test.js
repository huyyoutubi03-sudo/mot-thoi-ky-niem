// Dàn cảnh test cho dàn NPC bot — F10 → Điều khiển → Dàn cảnh test (Huy lệnh 08:14 29/11/2026).
//   quanTri(qt, b) — qt = tài khoản quản trị đã qua cổng api.js (403 tài khoản thường +
//   khóa mật khẩu cấp 2), KHÔNG tự kiểm tra admin ở đây (tin cổng, như mọi module quản trị
//   khác; pattern y hệt may-chu/bot-dieu-khien.js).
//   viec: "xem" | "tap-hop" | "chay" | "danh" | "thoi".
//   Trạng thái CHỈ trong bộ nhớ module (mất khi khởi động lại); không ghi tệp, không động
//   bot.h / bot.hdNgay / tiến độ ngày. Hook ở đầu tickBot (npc-choi.js) đọc cờ mỗi nhịp.
//   "tap-hop": kết thúc sạch hoạt động đang làm (ketThucHd — đường thoát chuẩn, không mất
//   tiến độ ngày), đóng sạp đang mở, dịch chuyển tức thời cả dàn về 36 điểm stalls53 ở Ba
//   Lăng (zone 53), rồi đứng yên. Bot đang trong Tống Kim thì BỎ QUA (không phá trận).
//   "chay": cả dàn chạy vòng quanh sân Ba Lăng theo vòng 72 mốc (36 điểm + điểm giữa 2 điểm
//   kề), lệch pha theo idx, kẹt thì bỏ qua mốc.
//   "danh": cả dàn đánh quái thật quanh Ba Lăng — bãi train của từng bot được đặt lại
//   thành vùng quái quanh thành (điểm spawn quái thật của client, ngoài vùng cấm trong
//   thành), rồi để AI thường chạy tiếp (di chuyển, ra chiêu, nhặt, về thành theo luật
//   thường). Bãi gốc lưu trong bộ nhớ để "thoi" khôi phục đúng. Chế độ này cần thêm
//   chặn cửa hdKiemTra trong npc-choi.js (dcDanh — hook trả false nên không chặn được
//   lệnh gọi sau nó; xem ghi chú ở đó). Hết "danh" (thoi/đổi chế độ) thì hoạt động có
//   giờ vào lại bình thường ngay nhịp sau.
//   "thoi": xóa trạng thái dàn cảnh; bot mode "luyen" được đưa về bãi train (veBaiTrain) để
//   khỏi train lạc ở Ba Lăng; các mode khác giữ nguyên, AI thường tiếp tục ngay nhịp sau.
"use strict";
const NPC = () => require("./npc-choi"); // lazy — tránh require vòng (npc-choi.js require ngược file này qua hook lười)
const CFG = () => require("./npc-choi-config.json");
const NK = () => require("./nhat-ky");
const fs = require("fs");
const path = require("path");
const loi = (msg, code = 400) => { throw Object.assign(new Error(msg), { code }); };

const ZONE = 53; // Ba Lăng huyện
const GAN = 60; // tới mốc trong 60 (không gian nhìn, như lang thang ở npc-choi.js) thì sang mốc kế
let cheDo = null; // null | "giu" | "chay" | "danh"
let luc = 0, aiBam = null;
let DIEM = null; // 36 điểm stalls53
let VONG = null; // 72 mốc vòng chạy
const GOC = new WeakMap(); // bot -> baiTrain gốc trước chế độ "danh" (null = theo cfg)
let QUAI53 = undefined; // undefined = chưa đọc; null = đã đọc, không có điểm quái thật

function diem() {
  if (DIEM) return DIEM;
  DIEM = [];
  for (const b of (CFG().bots || [])) for (const p of (b.stalls53 || [])) {
    if (Array.isArray(p) && Number.isFinite(+p[0]) && Number.isFinite(+p[1])) DIEM.push([p[0] | 0, p[1] | 0]);
  }
  return DIEM;
}
function vong() {
  if (VONG) return VONG;
  const ds = diem();
  if (!ds.length) return [];
  // Vòng quanh sân: xếp điểm theo góc quanh trọng tâm, xen điểm giữa 2 điểm kề.
  let cx = 0, cy = 0;
  for (const p of ds) { cx += p[0]; cy += p[1]; }
  cx /= ds.length; cy /= ds.length;
  const sap = [...ds].sort((a, b) => Math.atan2((a[1] - cy) * 2, a[0] - cx) - Math.atan2((b[1] - cy) * 2, b[0] - cx));
  // Mốc giữa 2 điểm kề có thể rơi vào vật cản (đo thật: 9/72 mốc) — bot chạy tới mốc kẹt
  // thì trượt dọc tường rồi dồn đống ở mép tường. Mốc giữa nào không đi được thì thay bằng
  // chính điểm A (bot tới A thì qua mốc ngay, không funnel). Lưới kẹt đọc lỗi thì giữ mốc cũ.
  let diDuoc = null;
  try { diDuoc = NPC().tkDiDuoc; } catch { diDuoc = null; }
  VONG = [];
  for (let i = 0; i < sap.length; i++) {
    const a = sap[i], b = sap[(i + 1) % sap.length];
    const giua = [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)];
    let giuOk = true;
    if (diDuoc) { try { giuOk = !!diDuoc(ZONE, giua[0], giua[1]); } catch { giuOk = true; } }
    VONG.push(a, giuOk ? giua : a);
  }
  return VONG;
}
const diemTapHop = (bot) => { const ds = diem(); return ds.length ? ds[(bot.idx * 7) % ds.length] : null; };

// Điểm quái quanh Ba Lăng — đúng dữ liệu client dùng để spawn quái (main.js diemQuai):
// mapnpcs.json maps[53].mobs lọc theo zone.m của Ba Lăng, đổi sang tọa độ nội bộ bằng
// đúng công thức client, loại điểm trong vùng cấm (zone.cam) + trong 400 quanh NPC nói
// chuyện, chỉ giữ điểm đi được trên lưới jmo thật. Không có điểm thật thì trả null —
// không bịa bãi, danh() ném lỗi rõ ràng.
function duLieuQuai53() {
  if (QUAI53 !== undefined) return QUAI53;
  QUAI53 = null;
  try {
    const full = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets", "web", "map", "full", "index.json"), "utf8"));
    const z = (full.zones || []).find((q) => (q.id | 0) === ZONE);
    const m = z && full.maps && full.maps[z.map];
    const c = m && m.client;
    const s = +full.scale || 0.75;
    const npc = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets", "data", "mapnpcs.json"), "utf8"));
    const L = c && npc.maps && npc.maps[String(c.id)];
    if (!z || !c || !L || !Array.isArray(L.mobs)) return QUAI53;
    const ids = new Set([...(z.m || []), z.boss]);
    const doi = (x, y) => [(x - c.region[0] * 512) * s, ((y - c.region[1] * 1024) / 2) * s];
    let ds = L.mobs.filter((q) => ids.has(q[0])).map((q) => doi(q[1], q[2]));
    const talk = (L.talk || []).map((t) => doi(t.x, t.y));
    if (Array.isArray(z.cam) && z.cam.length) ds = ds.filter(([x, y]) => !z.cam.some(([a, b, cc, dd]) => x >= a && x <= cc && y >= b && y <= dd));
    ds = ds.filter(([x, y]) => !talk.some(([nx, ny]) => Math.hypot(x - nx, y - ny) < 400));
    const diDuoc = NPC().tkDiDuoc;
    ds = ds.filter(([x, y]) => { try { return !!diDuoc(ZONE, Math.round(x), Math.round(y)); } catch { return false; } });
    if (ds.length) QUAI53 = { mobs: [...(z.m || [])], lo: z.lo | 0, hi: z.hi | 0, diem: ds.map(([x, y]) => [Math.round(x), Math.round(y)]) };
  } catch { QUAI53 = null; }
  return QUAI53;
}
// Bãi train quanh Ba Lăng cho 1 bot: điểm spawn quái chia theo idx (bước 17, rải đều),
// r = 320 như bãi thường, mobLv kẹp đúng [lo, hi] của bãi như capNhatBai.
function baiBL(bot, q) {
  const ds = q.diem;
  const p = ds[(bot.idx * 17) % ds.length];
  return { zone: ZONE, cx: p[0], cy: p[1], r: 320, mobs: q.mobs, mobLv: Math.max(q.lo, Math.min(q.hi, bot.h.lvl | 0)) };
}

// Hook ở đầu tickBot: trả true = nhịp này dàn cảnh đã xử lý, bỏ qua AI thường.
// Bot đang trong Tống Kim (_dcBo) thì trả false — AI thường tiếp tục, không động vào.
function tieuTick(bot) {
  if (!cheDo) return false;
  if (bot._dcBo) return false;
  if (cheDo === "giu") {
    bot.mucTieu = null;
    const p = diemTapHop(bot);
    if (p && (bot.zone !== ZONE || bot.x !== p[0] || bot.y !== p[1])) NPC().dichChuyen(bot, ZONE, p[0], p[1]);
    bot.act = "stand";
    return true;
  }
  if (cheDo === "danh") {
    // Chỉ giữ bãi train ở vùng quái quanh Ba Lăng, rồi để AI thường chạy tiếp
    // (lang thang, vongDanh, gietMot, về thành) — không return sớm. capNhatBai chỉ
    // ghi đè baiTrain ở ranh giới chuyến (về thành xong), nên nhánh này khẳng định
    // lại bãi BL mỗi nhịp luyen; bot về thành xong cũng tự quay lại Ba Lăng.
    if (bot.mode === "luyen") {
      const q = duLieuQuai53();
      if (q) {
        const T = baiBL(bot, q);
        if (!bot.baiTrain || bot.baiTrain.zone !== ZONE || bot.baiTrain.cx !== T.cx || bot.baiTrain.cy !== T.cy) bot.baiTrain = T;
        if (bot.zone !== ZONE) NPC().dichChuyen(bot, ZONE, T.cx, T.cy);
      }
    }
    return false;
  }
  // chay: chạy vòng theo mốc, lệch pha theo idx
  bot.mucTieu = null;
  const R = vong();
  if (!R.length) { bot.act = "stand"; return true; }
  if (bot._dcK == null) bot._dcK = (bot.idx * 29) % R.length; // dự phòng: chay() đã đặt mốc dàn đều
  let t = R[bot._dcK];
  if (Math.hypot(t[0] - bot.x, (t[1] - bot.y) * 2) <= GAN) { bot._dcK = (bot._dcK + 1) % R.length; t = R[bot._dcK]; }
  const ox = bot.x, oy = bot.y;
  NPC().buocToi(bot, t[0], t[1], 200); // cùng tốc độ: giữ khoảng cách dàn đều, không đuổi kịp nhau thành đoàn
  if (bot.buocKet) { bot._dcKet = (bot._dcKet | 0) + 1; if (bot._dcKet >= 2) { bot._dcK = (bot._dcK + 1) % R.length; bot._dcKet = 0; } }
  else bot._dcKet = 0;
  bot.act = (bot.x !== ox || bot.y !== oy) ? "run" : "stand";
  return true;
}

// Dọn sạch trạng thái đang làm của 1 bot (dùng chung tap-hop / chay / danh).
// Trả null nếu xong, hoặc lý do bỏ qua. Không mất tiến độ ngày.
function donSach(bot) {
  if (!bot.h) return "chưa có nhân vật";
  if (bot.hd && bot.hd.loai === "tk") { bot._dcBo = true; return "đang trong Tống Kim"; }
  if (bot.hd) NPC().ketThucHd(bot, "dan-canh");
  if (bot.h.sap && bot.h.sap.mo) NPC().dongSap(bot);
  if (bot.mode === "chet") { NPC().hoiDay(bot); bot.mode = "luyen"; }
  bot._langThang = null; bot._nghiTuTick = null; bot._nghiDenTick = null;
  bot._dcBo = false; bot._dcK = null; bot._dcKet = 0;
  return null;
}

// Tập hợp 1 bot về điểm được chia (dọn sạch trạng thái đang làm, không mất tiến độ ngày).
// Trả null nếu xong, hoặc lý do bỏ qua.
function tapHopBot(bot) {
  const lyDo = donSach(bot);
  if (lyDo) return lyDo;
  const p = diemTapHop(bot);
  NPC().dichChuyen(bot, ZONE, p[0], p[1]);
  bot.dir = 2; bot.act = "stand";
  return null;
}

function tapHop(qt) {
  const bots = NPC().layTatBot();
  if (!bots.length) loi("Dàn NPC bot chưa chạy — không tập hợp được.");
  if (!diem().length) loi("Không đọc được điểm sạp Ba Lăng trong npc-choi-config.json.");
  let tap = 0; const bo = [];
  for (const bot of bots) {
    let lyDo = null;
    try { lyDo = tapHopBot(bot); } catch (e) { lyDo = String(e.message || e).slice(0, 60); }
    if (lyDo) bo.push({ idx: bot.idx, ten: bot.h && bot.h.name, lyDo });
    else tap++;
  }
  cheDo = "giu"; luc = Date.now(); aiBam = qt.ten;
  NK().ghi("qt", qt.ten, null, `Dàn cảnh test — tập hợp + đứng yên ở Ba Lăng: ${tap}/${bots.length} bot, bỏ qua ${bo.length} (Tống Kim/lỗi)`);
  return { msg: `Đã tập hợp ${tap}/${bots.length} bot về Ba Lăng, đứng yên.${bo.length ? ` Bỏ qua ${bo.length} bot (đang trong Tống Kim/lỗi).` : ""}`, cheDo, tap, boQua: bo.length, chiTiet: bo, ...xemRieng() };
}

function chay(qt) {
  const bots = NPC().layTatBot();
  if (!bots.length) loi("Dàn NPC bot chưa chạy.");
  if (!vong().length) loi("Không đọc được điểm sạp Ba Lăng trong npc-choi-config.json.");
  // Chạy vòng cũng tập hợp trước (bot ở map khác không đi bộ xuyên map được) — trừ bot Tống Kim.
  let tap = 0; const bo = [];
  for (const bot of bots) {
    if (bot._dcBo && !(bot.hd && bot.hd.loai === "tk")) bot._dcBo = false; // trận đã xong: cho vào dàn cảnh
    let lyDo = null;
    try { lyDo = tapHopBot(bot); } catch (e) { lyDo = String(e.message || e).slice(0, 60); }
    if (lyDo) { bo.push({ idx: bot.idx, ten: bot.h && bot.h.name, lyDo }); continue; }
    tap++;
    // Mốc bắt đầu dàn đều quanh vòng theo idx (40 bot / 72 mốc: cách nhau 1–2 mốc, không
    // đoàn tàu như phép nhân 29 — idx cách nhau 5 lại rơi vào mốc kề nhau rồi dồn đống).
    bot._dcK = Math.floor((bot.idx * vong().length) / bots.length);
    bot._dcKet = 0;
  }
  cheDo = "chay"; luc = Date.now(); aiBam = qt.ten;
  NK().ghi("qt", qt.ten, null, `Dàn cảnh test — chạy vòng Ba Lăng: ${tap}/${bots.length} bot, bỏ qua ${bo.length} (Tống Kim/lỗi)`);
  return { msg: `Cả dàn đang chạy vòng ở Ba Lăng (${tap}/${bots.length} bot).${bo.length ? ` Bỏ qua ${bo.length} bot (đang trong Tống Kim/lỗi).` : ""}`, cheDo, tap, boQua: bo.length, chiTiet: bo, ...xemRieng() };
}

function danh(qt) {
  const bots = NPC().layTatBot();
  if (!bots.length) loi("Dàn NPC bot chưa chạy.");
  const q = duLieuQuai53();
  if (!q) loi("Không đọc được điểm quái quanh Ba Lăng (mapnpcs.json / full/index.json) — không đặt bãi bịa.");
  let tap = 0; const bo = [];
  for (const bot of bots) {
    if (bot._dcBo && !(bot.hd && bot.hd.loai === "tk")) bot._dcBo = false; // trận đã xong: cho vào dàn cảnh
    let lyDo = null;
    try {
      lyDo = donSach(bot);
      if (!lyDo) {
        if (!GOC.has(bot)) GOC.set(bot, bot.baiTrain || null); // giữ bãi gốc để "thoi" khôi phục
        const T = baiBL(bot, q);
        bot.baiTrain = T;
        bot.kills = 0; // chuyến mới: đủ 40 con mới về thành, khỏi về ngay nhịp đầu
        bot.mode = "luyen"; bot.mucTieu = null;
        NPC().dichChuyen(bot, ZONE, T.cx, T.cy);
        bot.dir = 2; bot.act = "run";
      }
    } catch (e) { lyDo = String(e.message || e).slice(0, 60); }
    if (lyDo) bo.push({ idx: bot.idx, ten: bot.h && bot.h.name, lyDo });
    else tap++;
  }
  cheDo = "danh"; luc = Date.now(); aiBam = qt.ten;
  NK().ghi("qt", qt.ten, null, `Dàn cảnh test — đánh quái quanh Ba Lăng: ${tap}/${bots.length} bot, bỏ qua ${bo.length} (Tống Kim/lỗi), ${q.diem.length} điểm quái`);
  return { msg: `Cả dàn đang đánh quái quanh Ba Lăng (${tap}/${bots.length} bot, ${q.diem.length} điểm quái).${bo.length ? ` Bỏ qua ${bo.length} bot (đang trong Tống Kim/lỗi).` : ""}`, cheDo, tap, boQua: bo.length, chiTiet: bo, ...xemRieng() };
}

function thoi(qt) {
  const bots = NPC().layTatBot();
  let ve = 0;
  for (const bot of bots) {
    const daDan = bot.zone === ZONE && !bot._dcBo;
    delete bot._dcK; delete bot._dcKet; delete bot._dcBo;
    // Khôi phục bãi train gốc của chế độ "danh" trước khi veBaiTrain dùng tới nó.
    if (GOC.has(bot)) { bot.baiTrain = GOC.get(bot); GOC.delete(bot); }
    // Bot train đang ở Ba Lăng thì đưa về đúng bãi train — khỏi train lạc ở Ba Lăng.
    if (daDan && bot.mode === "luyen" && !bot.hd) { try { NPC().veBaiTrain(bot); ve++; } catch {} }
  }
  const cu = cheDo;
  cheDo = null; luc = Date.now(); aiBam = qt.ten;
  NK().ghi("qt", qt.ten, null, `Dàn cảnh test — thôi (${cu || "chưa dàn cảnh"}): ${ve} bot về bãi train, AI thường tiếp tục`);
  return { msg: `Đã thôi dàn cảnh — bot về AI thường ngay nhịp sau (${ve} bot train về bãi).`, cheDo, ve, ...xemRieng() };
}

function xemRieng() {
  const bots = NPC().layTatBot();
  let oBaLang = 0;
  for (const b of bots) if (b.zone === ZONE) oBaLang++;
  return { soBot: bots.length, oBaLang, luc, aiBam, diem: diem().length };
}

function quanTri(qt, b = {}) {
  const viec = String(b.viec || "xem");
  if (viec === "xem") return { cheDo, ...xemRieng() };
  if (viec === "tap-hop") return tapHop(qt);
  if (viec === "chay") return chay(qt);
  if (viec === "danh") return danh(qt);
  if (viec === "thoi") return thoi(qt);
  loi("Không có việc dàn cảnh này.");
}

module.exports = { quanTri, tieuTick, _test: { cheDo: () => cheDo, diem, vong, quai53: () => duLieuQuai53() } };
