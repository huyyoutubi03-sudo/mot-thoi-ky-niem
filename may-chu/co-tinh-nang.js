// co-tinh-nang.js — 1 NGUỒN DUY NHẤT cho cờ tính năng VL_* (PA-5, chặng 1, 05/12/2026).
//
// Mọi lượt đọc process.env.VL_* trong may-chu/ đi qua CO.doc(ten) — đọc TRỰC TIẾP
// process.env mỗi lần gọi, KHÔNG snapshot lúc require, để giữ nguyên thời điểm đọc
// của từng chỗ cũ (lượt đọc KHI GỌI vẫn đọc khi gọi; lượt đọc lúc NẠP vẫn đọc lúc
// nạp vì biểu thức gán const chạy lúc nạp như cũ).
//
// CO.hieuDung(ten, cfg) tính GIÁ TRỊ HIỆU DỤNG của từng cờ theo đúng biểu thức cũ
// (đã đối chiếu kiểm kê §2 — kể cả các bẫy: "" ≠ chưa đặt ở 4 cờ, "0" truthy ở
// VL_NPC_CHOI_CONFIG, "abc" → NaN, VL_NPC_CHOI_EXP_NGAY="0" → Infinity,
// 2 quy ước mặc định trái nhau !== "0" BẬT và === "1" TẮT đều giữ qua bảng).
// cfg là object tùy chọn cho các cờ lấy mặc định từ file cấu hình (xem DS_CAN_CFG);
// thiếu cfg thì lấy đúng nhánh "thiếu cấu hình" như code cũ.
// CO.choClient(cfg) là payload cho GET /api/co: chỉ cờ thường (67 cờ, kèm giá trị
// VL_TEN_MAY vì đã công khai qua /api/toi + /api/trang-thai), 10 cờ nhạy cảm chỉ
// báo "đã đặt" — KHÔNG BAO GIỜ lộ giá trị khóa/mật khẩu.
// Module này KHÔNG require gì từ may-chu (tránh vòng tròn require).
"use strict";

const doc = (ten) => process.env[ten];
const catKhoa = (v) => String(v || "").trim();
const soKep = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const phutHHMM = (s) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(s || "")); return m ? (+m[1]) * 60 + (+m[2]) : null; };
const TEN_NHA_AI = ["pollinations", "gemini", "groq"];
function nhaAiCo() { // đúng NHA/CO_NHA trong ai-quan-ly.js (kể cả chuỗi thứ tự lọc nhà)
  const co = {
    pollinations: !!((catKhoa(doc("VL_AI_QUAN_LY_POLL_KEY")) || catKhoa(doc("VL_AI_QUAN_LY_KEY")))),
    gemini: !!catKhoa(doc("VL_AI_QUAN_LY_GEMINI_KEY")),
    groq: !!catKhoa(doc("VL_AI_QUAN_LY_GROQ_KEY")),
  };
  return co;
}
function thuTuAi() {
  const co = nhaAiCo();
  const tt = [...new Set(String(doc("VL_AI_QUAN_LY_THU_TU") || "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => TEN_NHA_AI.includes(s)))];
  if (!tt.length) tt.push("pollinations", "gemini", "groq");
  return { tt, co };
}

// Bảng 78 cờ. loai:
//  bat1: raw === "1" (opt-in, mặc định TẮT) | bat0: raw !== "0" (opt-out, mặc định BẬT)
//  batCfg: raw === "0" ? false : (cfg !== false) | batCfgEp: raw === "1" || !!cfg
//  so: Math.max(min, +raw || def) * nhan | soCong: +(raw || def)
//  soInt: Math.max(min, parseX(raw || chuoiMac) || def)
//  kep: Math.min(hi, Math.max(lo, +raw || def))
//  soCfg: Math.max(min, +raw || +cfg || def)
//  kepCfg: soKep(raw, soKep(cfg, def, cfgLo, cfgHi), lo, hi)
//  chuoi: raw || def (catDuoi: bỏ dấu / cuối) | tho: raw (null khi chưa đặt)
//  dacBiet: fn(cfg) — biểu thức riêng, ghi rõ nguồn trong comment.
const BANG = {
  VL_AI_QUAN_LY_BAT: { loai: "dacBiet", fn: () => { const t = thuTuAi(); return doc("VL_AI_QUAN_LY_BAT") === "1" && t.tt.some((x) => t.co[x]); } },
  VL_AI_QUAN_LY_THU_TU: { loai: "dacBiet", fn: () => thuTuAi().tt },
  VL_AI_QUAN_LY_POLL_URL: { loai: "dacBiet", fn: () => doc("VL_AI_QUAN_LY_POLL_URL") || doc("VL_AI_QUAN_LY_URL") || "https://gen.pollinations.ai/v1/chat/completions" },
  VL_AI_QUAN_LY_POLL_MODEL: { loai: "dacBiet", fn: () => doc("VL_AI_QUAN_LY_POLL_MODEL") || doc("VL_AI_QUAN_LY_MODEL") || "openai/gpt-5.4-nano" },
  VL_AI_QUAN_LY_POLL_KEY: { loai: "dacBiet", nhay: true, fn: () => catKhoa(doc("VL_AI_QUAN_LY_POLL_KEY")) || catKhoa(doc("VL_AI_QUAN_LY_KEY")) },
  VL_AI_QUAN_LY_URL: { loai: "chuoi", def: "" },
  VL_AI_QUAN_LY_KEY: { loai: "dacBiet", nhay: true, fn: () => catKhoa(doc("VL_AI_QUAN_LY_KEY")) },
  VL_AI_QUAN_LY_MODEL: { loai: "chuoi", def: "" },
  VL_AI_QUAN_LY_GEMINI_URL: { loai: "chuoi", def: "https://generativelanguage.googleapis.com/v1beta", catDuoi: true },
  VL_AI_QUAN_LY_GEMINI_KEY: { loai: "dacBiet", nhay: true, fn: () => catKhoa(doc("VL_AI_QUAN_LY_GEMINI_KEY")) },
  VL_AI_QUAN_LY_GEMINI_MODEL: { loai: "chuoi", def: "gemini-3.7-flash" },
  VL_AI_QUAN_LY_GROQ_URL: { loai: "chuoi", def: "https://api.groq.com/openai/v1/chat/completions" },
  VL_AI_QUAN_LY_GROQ_KEY: { loai: "dacBiet", nhay: true, fn: () => catKhoa(doc("VL_AI_QUAN_LY_GROQ_KEY")) },
  VL_AI_QUAN_LY_GROQ_MODEL: { loai: "chuoi", def: "openai/gpt-oss-120b" },
  VL_AI_QUAN_LY_TIMEOUT: { loai: "so", min: 1000, def: 8000 },
  VL_AI_QUAN_LY_CACH: { loai: "so", min: 1000, def: 30000 },
  VL_AI_QUAN_LY_HANG: { loai: "so", min: 1, def: 3 },
  VL_AI_QUAN_LY_TRO_CHUYEN_GIOI: { loai: "so", min: 1, def: 24 },
  VL_BM_KHOA_MS: { loai: "so", min: 1000, def: 900000, nhay: true }, // nhạy cảm theo tên: endpoint chỉ báo dat
  VL_BOT_DIEU_KHIEN_KEY: { loai: "dacBiet", nhay: true, fn: () => doc("VL_BOT_DIEU_KHIEN_KEY") || "" },
  VL_BREVO_KEY: { loai: "dacBiet", nhay: true, fn: () => doc("VL_BREVO_KEY") || "" },
  VL_BREVO_URL: { loai: "chuoi", def: "https://api.brevo.com/v3/smtp/email" },
  VL_CH_CUA: { loai: "so", def: 60, nhan: 1000 },
  VL_DU_LIEU: { loai: "tho" },
  VL_MAIL_HOST: { loai: "chuoi", def: "smtp.gmail.com" },
  VL_MAIL_PORT: { loai: "soCong", def: 465 },
  VL_MAIL_USER: { loai: "dacBiet", nhay: true, fn: () => doc("VL_MAIL_USER") || "" },
  VL_MAIL_PASS: { loai: "dacBiet", nhay: true, fn: () => doc("VL_MAIL_PASS") || "" },
  VL_MAIL_FROM: { loai: "dacBiet", nhay: true, fn: () => doc("VL_MAIL_FROM") || doc("VL_MAIL_USER") || "" },
  VL_MAIL_TLS: { loai: "bat0" },
  VL_NPC_CHOI: { loai: "bat1" },
  VL_NPC_CHOI_BAN_RAC: { loai: "bat0" },
  VL_NPC_CHOI_CAP1: { loai: "bat0" },
  VL_NPC_CHOI_CHAT: { loai: "kep", lo: 0, hi: 1, def: 0.7 },
  VL_NPC_CHOI_CHAT_CHUNG: { loai: "so", min: 1000, def: 30000 },
  VL_NPC_CHOI_CHIEUBOT: { loai: "bat0" }, // code cũ đặt tên ngược: CHIEUBOT_TAT = raw === "0"; hiệu dụng "bật" = raw !== "0"
  VL_NPC_CHOI_CONFIG: { loai: "tho" },
  VL_NPC_CHOI_CUM: { loai: "batCfg", cfg: "cumBat" },
  VL_NPC_CHOI_CUM_CA: { loai: "dacBiet", fn: () => { const ep = +doc("VL_NPC_CHOI_CUM_CA"); return Number.isInteger(ep) && ep >= 0 && ep <= 2 ? ep : null; } }, // null = tính theo giờ
  VL_NPC_CHOI_CUM_CHAT: { loai: "batCfg", cfg: "cumChat" },
  VL_NPC_CHOI_DO: { loai: "bat1" },
  VL_NPC_CHOI_DONG: { loai: "so", min: 1, def: 6 }, // 2 chỗ đọc (bot-kinh-te.js, npc-choi.js) đều || 6
  VL_NPC_CHOI_EXP_NGAY: { loai: "dacBiet", fn: () => { const raw = doc("VL_NPC_CHOI_EXP_NGAY"); if (raw === "0") return Infinity; const v = +raw; return Number.isFinite(v) && v > 0 ? v : 1000000000; } },
  VL_NPC_CHOI_GIET: { loai: "so", def: 40 },
  VL_NPC_CHOI_HIEN: { loai: "so", min: 500, def: 1500 },
  VL_NPC_CHOI_HOI_THOAI: { loai: "bat0" },
  VL_NPC_CHOI_HT_BOT_PHUT: { loai: "so", min: 1, def: 30 },
  VL_NPC_CHOI_HT_GIAN_CACH: { loai: "so", min: 30, def: 600, nhan: 1000 },
  VL_NPC_CHOI_HT_LUOT: { loai: "so", min: 2, def: 4 }, // Math.max(2, Math.min(6, ...)) — trần 6 chỉ cắt khi > 6, xem hieuDung
  VL_NPC_CHOI_HT_LUOT_GIAY: { loai: "so", min: 3, def: 25 },
  VL_NPC_CHOI_MUA: { loai: "bat0" },
  VL_NPC_CHOI_MUA_NGAY: { loai: "soInt", kieu: "int", chuoiMac: "10", def: 10, min: 0 },
  VL_NPC_CHOI_MUA_TIEN: { loai: "soInt", kieu: "int", chuoiMac: "5000000", def: 5000000, min: 0 },
  VL_NPC_CHOI_NHUONG_TAM: { loai: "so", min: 1, def: 1200 },
  VL_NPC_CHOI_RAO: { loai: "bat1" },
  VL_NPC_CHOI_SAP: { loai: "so", def: 120, nhan: 1000 },
  VL_NPC_CHOI_SAT_NGHI: { loai: "so", def: 600, nhan: 1000 },
  VL_NPC_CHOI_SO: { loai: "dacBiet", fn: (cfg) => { const n = cfg ? cfg.botsN : undefined; if (n == null) return null; return Math.max(1, Math.min(n, +doc("VL_NPC_CHOI_SO") || n)); } },
  VL_NPC_CHOI_TRA_TOI_DA: { loai: "soInt", kieu: "float", chuoiMac: "1", def: 1, min: 0 },
  VL_NPC_CHOI_TRANH_THANH: { loai: "so", min: 1, def: 10 },
  VL_PHAT: { loai: "tho" },
  VL_PLD_LECH: { loai: "so", def: 0, nhan: 60000 },
  VL_PQ_THU: { loai: "bat1" },
  VL_QUAI_VO_CONG: { loai: "batCfgEp", cfg: "quaiBat" },
  VL_SAO_NGUONG: { loai: "so", def: 800 },
  VL_TEN_MAY: { loai: "dacBiet", nhay: true, congKhai: true, fn: (cfg) => String(doc("VL_TEN_MAY") || (cfg ? cfg.tenMay : undefined) || "").slice(0, 40) }, // dạng api.js:155; đã công khai qua /api/toi nên endpoint kèm giá trị
  VL_TK_PARTY_VAO: { loai: "so", min: 1, def: 8 },
  VL_TN_NGAY: { loai: "so", def: 12000 },
  VL_TN_NGUONG: { loai: "so", def: 6000 },
  VL_TYVO_CHO_GIAY: { loai: "kepCfg", def: 30, cfgLo: 10, cfgHi: 120, lo: 5, hi: 120, cfg: "tyvoCho" },
  VL_TYVO_DEM_GIAY: { loai: "kepCfg", def: 5, cfgLo: 1, cfgHi: 30, lo: 1, hi: 30, cfg: "tyvoDem" },
  VL_TYVO_THIDAU_GIAY: { loai: "kepCfg", def: 300, cfgLo: 30, cfgHi: 1800, lo: 10, hi: 1800, cfg: "tyvoThiDau" },
  VL_XOAY: { loai: "batCfg", cfg: "xoayBat" },
  VL_XOAY_BAT_DAU: { loai: "dacBiet", fn: (cfg) => { const p = phutHHMM(doc("VL_XOAY_BAT_DAU") || (cfg ? cfg.xoayBatDau : undefined)); return p == null ? 60 : p; } },
  VL_XOAY_KET_THUC: { loai: "dacBiet", fn: (cfg) => { const p = phutHHMM(doc("VL_XOAY_KET_THUC") || (cfg ? cfg.xoayKetThuc : undefined)); return p == null ? 1320 : p; } },
  VL_XOAY_PHA_BUOC: { loai: "soCfg", min: 1, def: 20, cfg: "xoayPha" },
  VL_XOAY_TIEU_DOI: { loai: "soCfg", min: 0, def: 10, cfg: "xoayTieuDoi" },
  VL_XOAY_TRONG_NHOM: { loai: "soCfg", min: 0, def: 2, cfg: "xoayTrongNhom" },
};

// VL_NPC_CHOI_HT_LUOT là trường hợp duy nhất của họ "so" có thêm trần trên:
// Math.max(2, Math.min(6, +raw || 4)) — xử lý riêng trong hieuDung.
function hieuDung(ten, cfg) {
  const e = BANG[ten];
  if (!e) return undefined;
  const raw = doc(ten);
  switch (e.loai) {
    case "bat1": return raw === "1";
    case "bat0": return raw !== "0";
    case "batCfg": { const cb = cfg ? cfg[e.cfg] : undefined; return raw === "0" ? false : cb !== false; }
    case "batCfgEp": { const cb = cfg ? cfg[e.cfg] : undefined; return raw === "1" || !!cb; }
    case "so": {
      if (ten === "VL_NPC_CHOI_HT_LUOT") return Math.max(2, Math.min(6, +raw || 4));
      let v = +raw || e.def;
      if (e.min != null) v = Math.max(e.min, v);
      return v * (e.nhan || 1);
    }
    case "soCong": return +(raw || e.def);
    case "soInt": {
      const p = e.kieu === "float" ? parseFloat(raw || e.chuoiMac) : parseInt(raw || e.chuoiMac, 10);
      return Math.max(e.min, p || e.def);
    }
    case "kep": return Math.min(e.hi, Math.max(e.lo, +raw || e.def));
    case "soCfg": { const cv = cfg ? cfg[e.cfg] : undefined; return Math.max(e.min, +raw || +cv || e.def); }
    case "kepCfg": { const cv = cfg ? cfg[e.cfg] : undefined; const g = soKep(cv, e.def, e.cfgLo, e.cfgHi); return soKep(raw, g, e.lo, e.hi); }
    case "chuoi": { const v = raw || e.def; return e.catDuoi ? v.replace(/\/$/, "") : v; }
    case "tho": return raw === undefined ? null : raw;
    case "dacBiet": return e.fn(cfg);
    default: return undefined;
  }
}

// Cờ lấy mặc định từ file cấu hình — giá trị trong /api/co là nhánh "thiếu cấu hình".
const DS_CAN_CFG = ["VL_NPC_CHOI_CUM", "VL_NPC_CHOI_CUM_CHAT", "VL_XOAY", "VL_QUAI_VO_CONG", "VL_NPC_CHOI_SO", "VL_TYVO_CHO_GIAY", "VL_TYVO_THIDAU_GIAY", "VL_TYVO_DEM_GIAY", "VL_XOAY_BAT_DAU", "VL_XOAY_KET_THUC", "VL_XOAY_PHA_BUOC", "VL_XOAY_TIEU_DOI", "VL_XOAY_TRONG_NHOM"];

function daDat(ten) { // cờ nhạy cảm: chỉ báo "đã đặt", theo đúng phép thử của code cũ
  const raw = doc(ten);
  if (ten === "VL_BOT_DIEU_KHIEN_KEY") return String(raw || "").length >= 16;
  if (ten === "VL_BM_KHOA_MS") return true; // luôn có giá trị hiệu dụng (mặc định 900000)
  if (ten === "VL_MAIL_FROM") return !!((raw || "") || (doc("VL_MAIL_USER") || ""));
  if (ten === "VL_AI_QUAN_LY_POLL_KEY" || ten === "VL_AI_QUAN_LY_GEMINI_KEY" || ten === "VL_AI_QUAN_LY_GROQ_KEY" || ten === "VL_AI_QUAN_LY_KEY") return !!hieuDung(ten);
  return !!(raw || "");
}

function choClient(cfg) { // payload GET /api/co — JSON-an-toàn (Infinity/NaN → chuỗi/null)
  const co = {}, tho = {}, nhay = {};
  for (const ten of Object.keys(BANG)) {
    const e = BANG[ten];
    if (e.nhay && !e.congKhai) { nhay[ten] = { dat: daDat(ten) }; continue; }
    let v = hieuDung(ten, cfg);
    if (typeof v === "number" && Number.isNaN(v)) v = null;
    else if (v === Infinity) v = "Infinity";
    else if (v === -Infinity) v = "-Infinity";
    co[ten] = v;
    const r = doc(ten);
    tho[ten] = r === undefined ? null : r;
  }
  return { co, tho, cfg: DS_CAN_CFG.slice(), nhay };
}

module.exports = { doc, BANG, DS_CAN_CFG, hieuDung, choClient, DS_TEN: Object.keys(BANG) };
