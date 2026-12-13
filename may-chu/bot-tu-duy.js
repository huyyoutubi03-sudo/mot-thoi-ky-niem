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

// --- nơi chốn gốc (maplist.json): thành + bãi theo cấp ---
let NOI = null;
function noi() {
  if (NOI) return NOI;
  const maps = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets/data/maplist.json"), "utf8")).maps;
  const thanh = [], bai = [];
  for (const [id, m] of Object.entries(maps)) {
    if (m.type === "City" || m.type === "Country") thanh.push({ zone: +id, ten: m.name });
    if ((m.type === "Field" || m.type === "Cave") && m.autoLevel) bai.push({ zone: +id, ten: m.name, cap: m.autoLevel[0] });
  }
  return (NOI = { thanh, bai: bai.sort((a, b) => a.cap - b.cap) });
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
    ds.push({ tk, h, hoSo: hs, rnd: r, cap: h.lvl || 1, hp: 100, viec: null, zone: 1, x: 800 + r() * 800, y: 800 + r() * 800,
      dich: null, doiViecLuc: 0, chatLuc: Date.now() + r() * 600000, atk: 0 });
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
function tickBot(bot, nho, gio) {
  const now = Date.now();
  if (now >= bot.doiViecLuc) {
    const moi = chonViec(bot, gio, bot.rnd);
    if (moi !== bot.viec) { bot.viec = moi; nhoSuKien(nho, bot.h.name, moi, bot.hoSo.arch); }
    bot.doiViecLuc = now + (3 + bot.rnd() * 7) * 60000;
    const { thanh, bai } = noi();
    if (["veThanh", "nghiNgoi", "diCho", "xaGiao"].includes(bot.viec)) bot.dich = thanh[Math.floor(bot.rnd() * thanh.length)];
    else if (bot.viec === "khamPha") bot.dich = bai[Math.floor(bot.rnd() * bai.length)] || thanh[0];
    else { const hop = bai.filter((b) => Math.abs(b.cap - bot.cap) <= 15); bot.dich = hop[Math.floor(bot.rnd() * hop.length)] || bai[bai.length - 1] || thanh[0]; }
    if (bot.viec === "luyenCong" && !bot.hoSo.baiQuen) bot.hoSo.baiQuen = bot.dich.zone;
    bot.zone = bot.dich.zone; bot.x = 600 + bot.rnd() * 1200; bot.y = 600 + bot.rnd() * 1200;
  }
  // di chuyển lang thang quanh điểm đích; luyện/săn thì có động tác đánh
  bot.x += (bot.rnd() - .5) * 90; bot.y += (bot.rnd() - .5) * 90;
  bot.x = Math.max(100, Math.min(3000, bot.x)); bot.y = Math.max(100, Math.min(3000, bot.y));
  const danh = ["luyenCong", "sanBoss"].includes(bot.viec);
  if (danh) { bot.atk++; bot.hp = Math.max(35, bot.hp - bot.rnd() * 4); } else bot.hp = Math.min(100, bot.hp + 3);
  const act = bot.viec === "nghiNgoi" ? "sit" : danh ? "attack" : "run";
  try {
    TG.nhip(bot.tk, { o: bot.tk.nv.indexOf(bot.h), tin: null,
      s: { zone: bot.zone, lvl: bot.cap, look: bot.h.looks || {}, hp: Math.round(bot.hp), mp: 100,
        tr: [[now, Math.round(bot.x), Math.round(bot.y), Math.floor(bot.rnd() * 8), act, bot.atk, 1, 0]] } });
  } catch (e) { /* một bot lỗi không làm sập dàn */ }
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
    const latNay = bots.filter((_, i) => i % 3 === lat); lat = (lat + 1) % 3; // chia 3 lát: mỗi bot nhịp 1,5 giây, tối đa ~44/130 mỗi lượt
    for (const b of latNay) tickBot(b, nho, gio);
    if (Date.now() - ghiLuc > 60000) { ghiLuc = Date.now(); ghiNho(nho); }
  }, 500);
  if (hen.unref) hen.unref();
  return bots;
}
function dung() { if (hen) clearInterval(hen); hen = null; bots = []; }

module.exports = { batDau, dung, hoSo, chamDiem, chonViec, nhoSuKien, TRAIT, ARCH, VIEC,
  _test: { dungDan, tickBot, docNho, ghiNho } };
