"use strict";
/* Dàn bot mới tư duy riêng (13/12/2026) — lớp riêng trên lõi gốc, không sửa luật game.
   Mỗi bot: hồ sơ tính cách gieo xác định theo tên + trôi dạt theo trải nghiệm, trí nhớ sự kiện
   bền trên đĩa (du-lieu/bot-tu-duy.json), mục tiêu dài hạn, chấm điểm tiện ích (utility) sau
   cổng cứng, cam kết chống nhảy việc, lịch thức/ngủ/bãi quen riêng, tick chia lát theo ngân sách.
   Bật: VL_BOT_TU_DUY=1 (mặc định TẮT; kill-switch VL_BOT_TU_DUY=0). Số bot: VL_BOT_SO (mặc định 130).
   Hiện diện qua the-gioi.nhip/chat như người chơi; Tống Kim gốc (tkbot) giữ nguyên của bản gốc. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const D = require("./du-lieu"), TG = require("./the-gioi");

const BAT = () => process.env.VL_BOT_TU_DUY === "1";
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
  return { arch: arch.ten, trait, thuc: Math.floor(r() * 6) + 5, ngu: Math.floor(r() * 4) + 22,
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
    if (z.id === 53 || z.id === 37) { // chỉ Ba Lăng/Biện Kinh; khu bang/điểm báo danh không phải thành sinh hoạt
      const m = full.maps[z.map] || map.maps[z.map], reg = m && m.client && m.client.region;
      const talk = (npcMaps[z.id] && npcMaps[z.id].talk || []).filter((n) => reg && !/Bao cát|Cọc gỗ|Mộc nhân|Thuyền phu/.test(n.name));
      const neo = talk.map((n) => [(n.x - reg[0] * 512) * .75, ((n.y - reg[1] * 1024) / 2) * .75]);
      thanh.push({ zone: z.id, ten: z.n, neo: neo.length ? neo : [[1344, 1344]], banKinh: [560, 300] });
    } else if ((z.kind === "chính" || z.kind === "phụ") && z.lo != null) {
      bai.push({ zone: z.id, ten: z.n, cap: z.lo, neo: [[1344, 1344]], banKinh: [620, 620] });
    }
  }
  return (NOI = { thanh: thanh.sort((a, b) => b.zone - a.zone), bai: bai.sort((a, b) => a.cap - b.cap) });
}
const huongDi = (dx, dy) => (Math.round(Math.atan2(-dx, dy * 2) / (Math.PI / 4)) % 8 + 8) % 8;
function diemNeo(bot, dich) {
  const a = dich.neo[Math.floor(bot.rnd() * dich.neo.length)];
  return [a[0] + (bot.rnd() - .5) * 180, a[1] + (bot.rnd() - .5) * 100];
}
function chonDiemDi(bot) {
  const [rx, ry] = bot.dich.banKinh;
  // Huy chốt 22:54 ngày 13/12/2026: bot phải đi xa ra, chặng ngắn làm giật giật.
  // Mỗi chặng nhắm 1.050–1.500 đơn vị logic (khoảng 8–14 giây ở tốc độ hiện tại), thay
  // mức tối thiểu 300 trước đây. Trong thành lấy điểm quanh một NPC thật ở xa; ngoài bãi
  // lấy điểm xa trong vùng bãi. Chấm thêm độ thẳng hướng để hạn chế quay đầu gắt.
  const mucTieu = 1050 + bot.rnd() * 450;
  let diemTot = null, diemDuPhong = null, diemSoTot = -Infinity, xaNhat = -1;
  for (let i = 0; i < 24; i++) {
    let diem;
    if (bot.dich.neo.length > 1) {
      const a = bot.dich.neo[Math.floor(bot.rnd() * bot.dich.neo.length)];
      diem = [a[0] + (bot.rnd() - .5) * 240, a[1] + (bot.rnd() - .5) * 140];
    } else {
      diem = [bot.neo[0] + (bot.rnd() - .5) * 2 * rx, bot.neo[1] + (bot.rnd() - .5) * 2 * ry];
    }
    const dx = diem[0] - bot.x, dy = (diem[1] - bot.y) * 2, d = Math.hypot(dx, dy);
    if (d > xaNhat) { xaNhat = d; diemDuPhong = diem; }
    if (d < 650) continue;
    const thangHuong = bot.huong ? (dx / d) * bot.huong[0] + (dy / d) * bot.huong[1] : 0;
    let diemSo = -Math.abs(d - mucTieu) - Math.max(0, 900 - d) * 2 - Math.max(0, d - 1600) * 1.5 + thangHuong * 420 + bot.rnd() * 90;
    if (thangHuong < -.5) diemSo += (thangHuong + .5) * 900; // phạt quay ngược gắt
    if (diemSo > diemSoTot) { diemSoTot = diemSo; diemTot = diem; }
  }
  bot.diemDi = diemTot || diemDuPhong;
  const dx = bot.diemDi[0] - bot.x, dy = (bot.diemDi[1] - bot.y) * 2, d = Math.hypot(dx, dy) || 1;
  bot.huong = [dx / d, dy / d];
}

// --- chấm điểm tiện ích: cổng cứng trước, tính cách quyết định, cam kết chống nhảy việc ---
const VIEC = ["luyenCong", "veThanh", "nghiNgoi", "diCho", "khamPha", "xaGiao", "sanBoss"];
function chamDiem(bot, gio, rnd) {
  const t = bot.hoSo.trait, cap = bot.cap || 1, diem = {};
  const dem = gio >= bot.hoSo.ngu || gio < bot.hoSo.thuc;
  diem.luyenCong = dem ? -9 : .35 + t.kienTri * .45 + t.hamChien * .2 + (bot.hoSo.mucTieu === "lên cấp" ? .25 : 0);
  diem.veThanh = .15 + t.canThan * .3 + (bot.hp < 45 ? .8 : 0);
  diem.nghiNgoi = dem ? .9 : .05 + (1 - t.kienTri) * .2 + (bot.hp < 30 ? .7 : 0);
  diem.diCho = .1 + t.tieuTien * .5 + (bot.hoSo.mucTieu === "kiếm tiền" ? .3 : 0);
  diem.khamPha = .08 + t.thichKhamPha * .55;
  diem.xaGiao = .08 + t.xaGiao * .55 + (bot.hoSo.mucTieu === "kết bạn" ? .3 : 0);
  diem.sanBoss = cap < 40 ? -9 : .05 + t.thamVong * .5 + t.hamChien * .3 - t.canThan * .25;
  for (const k of VIEC) diem[k] += (rnd() - .5) * .12; // nhiễu riêng từng con, từng lượt
  if (bot.viec && diem[bot.viec] > -9) diem[bot.viec] += .22; // cam kết: đang làm dở thì khó bỏ
  return diem;
}
function chonViec(bot, gio, rnd) {
  const diem = chamDiem(bot, gio, rnd);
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
    ds.push({ tk, h, hoSo: hs, rnd: r, cap: h.lvl || 1, hp: 100, viec: null, zone: 53, x: 7137, y: 3886,
      dich: null, neo: [7137, 3886], diemDi: null, huong: null, dir: 0, toc: 105 + r() * 30, dungDen: 0, danhDen: 0,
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
    const moi = chonViec(bot, gio, bot.rnd);
    if (moi !== bot.viec) { bot.viec = moi; nhoSuKien(nho, bot.h.name, moi, bot.hoSo.arch); }
    bot.doiViecLuc = now + (3 + bot.rnd() * 7) * 60000;
    const { thanh, bai } = noi(), cu = bot.dich;
    if (["veThanh", "nghiNgoi", "diCho", "xaGiao"].includes(bot.viec)) bot.dich = thanh[Math.floor(bot.rnd() * thanh.length)];
    else if (bot.viec === "khamPha") bot.dich = bai[Math.floor(bot.rnd() * bai.length)] || thanh[0];
    else { const hop = bai.filter((b) => Math.abs(b.cap - bot.cap) <= 15); bot.dich = hop[Math.floor(bot.rnd() * hop.length)] || bai[bai.length - 1] || thanh[0]; }
    if (bot.viec === "luyenCong" && !bot.hoSo.baiQuen) bot.hoSo.baiQuen = bot.dich.zone;
    doiZone = !cu || cu.zone !== bot.dich.zone;
    if (doiZone) {
      bot.zone = bot.dich.zone; bot.neo = diemNeo(bot, bot.dich);
      [bot.x, bot.y] = bot.neo; bot.diemDi = null; bot.huong = null; bot.dungDen = 0; bot.danhDen = 0;
    }
  }
  // Quỹ đạo theo thời gian thật, mỗi bot phát hiện diện mỗi 150 ms qua kênh tức thời
  // (the-gioi.datBot -> ws "vtb"). Bản trước chỉ ghi vào ben, người xem nhận theo cụm ở nhịp
  // hỏi 450 ms nên đồng hồ nội suy client liên tục chậm lại gần mốc cuối rồi đuổi theo.
  // Đoạn cuối luôn kết thúc đúng now và bước đi tỉ lệ dt thật: timer lệch vài chục ms không
  // sinh mốc "stand" giả hay bước nhảy tốc độ như lưới mốc cố định trước đây.
  const batDau = doiZone || !bot.tickCuoi ? now - 150 : Math.max(bot.tickCuoi, now - 450);
  const tr = [], danh = ["luyenCong", "sanBoss"].includes(bot.viec);
  let mocTruoc = batDau;
  for (let t = Math.min(now, mocTruoc + 150); ; t = Math.min(now, t + 150)) {
    const dt = Math.max(0, (t - mocTruoc) / 1000);
    let act = "run";
    if (bot.viec === "nghiNgoi") act = "sit";
    else if (mocTruoc < bot.danhDen) act = "attack";
    else if (mocTruoc < bot.dungDen) act = "stand";
    else {
      // Tới nơi thì nối ngay chặng xa kế tiếp trong cùng mốc 150 ms, không để một khung
      // đứng yên giả. Chỉ thỉnh thoảng dừng ngắn; việc luyện/săn vẫn dừng đánh như cũ.
      let conLai = bot.toc * dt;
      for (let lap = 0; lap < 3; lap++) {
        if (!bot.diemDi) chonDiemDi(bot);
        const dx = bot.diemDi[0] - bot.x, dy = bot.diemDi[1] - bot.y, d = Math.hypot(dx, dy * 2);
        if (d < 24 || d <= conLai) {
          bot.x = bot.diemDi[0]; bot.y = bot.diemDi[1]; conLai = Math.max(0, conLai - d); bot.diemDi = null;
          if (danh) { bot.danhDen = t + 700 + bot.rnd() * 600; bot.atk++; act = "attack"; break; }
          const tiLeDung = ["xaGiao", "diCho", "veThanh"].includes(bot.viec) ? .3 : .14;
          if (bot.rnd() < tiLeDung) { bot.dungDen = t + 400 + bot.rnd() * 500; act = "stand"; break; }
          if (conLai <= 0) break;
          continue;
        }
        const buoc = Math.min(d, conLai);
        bot.x += dx / d * buoc; bot.y += dy * 2 / d * buoc / 2; bot.dir = huongDi(dx, dy);
        break;
      }
    }
    tr.push([t, Math.round(bot.x * 10) / 10, Math.round(bot.y * 10) / 10, bot.dir, act, bot.atk, 1, danh ? 1 : 0]);
    mocTruoc = t;
    if (t >= now) break;
  }
  const dtTick = Math.min(3, Math.max(.05, (now - (bot.tickCuoi || now - 150)) / 1000));
  bot.tickCuoi = now;
  if (danh) bot.hp = Math.max(35, bot.hp - bot.rnd() * 4 * dtTick / 1.5); else bot.hp = Math.min(100, bot.hp + 3 * dtTick / 1.5);
  try {
    (TG.datBot || TG.nhip)(bot.tk, { o: bot.tk.nv.indexOf(bot.h), tin: null,
      s: { zone: bot.zone, lvl: bot.cap, look: bot.h.looks || {}, hp: Math.round(bot.hp), mp: 100, tr } });
  } catch (e) { /* một bot lỗi không làm sập dàn */ }
  bot._trCuoi = tr;
  if (now >= bot.chatLuc && bot.hoSo.trait.xaGiao > .35) {
    bot.chatLuc = now + (5 + bot.rnd() * 15) * 60000;
    const cau = CAU[bot.viec] || CAU.xaGiao;
    try { TG.chat(bot.tk, { o: bot.tk.nv.indexOf(bot.h), ch: "CH_WORLD", t: cau[Math.floor(bot.rnd() * cau.length)] }); } catch {}
  }
}

function batDau() {
  if (!BAT()) { console.log("[bot-tu-duy] TẮT (VL_BOT_TU_DUY=1 để bật)"); return null; }
  const { ds, nho } = dungDan(SO()); bots = ds;
  console.log(`[bot-tu-duy] BẬT ${bots.length} bot tư duy riêng (tính cách/trí nhớ/mục tiêu riêng từng con)`);
  let ghiLuc = 0;
  hen = setInterval(() => {
    const gio = new Date(Date.now() + 7 * 3600e3).getUTCHours();
    const latNay = bots.filter((_, i) => i % 3 === lat); lat = (lat + 1) % 3; // chia 3 lát/50 ms: mỗi bot hiện diện 150 ms, tối đa ~44/130 mỗi lượt
    for (const b of latNay) tickBot(b, nho, gio);
    if (Date.now() - ghiLuc > 60000) { ghiLuc = Date.now(); ghiNho(nho); }
  }, 50);
  if (hen.unref) hen.unref();
  return bots;
}
function dung() { if (hen) clearInterval(hen); hen = null; bots = []; }

module.exports = { batDau, dung, hoSo, chamDiem, chonViec, nhoSuKien, TRAIT, ARCH, VIEC,
  _test: { dungDan, tickBot, docNho, ghiNho, noi, huongDi, chonDiemDi } };
