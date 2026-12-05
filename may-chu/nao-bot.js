// Não bot Pha 1 — lõi utility (QĐ-1–QĐ-14, tổng hợp cố vấn não bot 05/12/2026).
//   "Nơ-ron" ở đây là mô phỏng quyết định kiểu utility, KHÔNG phải mạng nơ-ron thật.
//   Não chỉ XẾP HẠNG hành động đã qua cổng cứng; cổng (tầm theo tầng, vtSong, trần
//   3 bot/mục tiêu, trần Soái 6, ân hạn đang-khép) đứng TRÊN utility và không bao giờ bị lật.
//   Mặc định TẮT: mọi hàm đều trả về hành vi cũ khi cổng Pha 0 (naoDuocChay) đóng.
//   Không gọi LLM (Pha 2). Không sở hữu nhiệm vụ (chỉ mục ĐỌC-ONLY). Không ghi h.*.
//   Trí nhớ: RAM có trần cứng (mỗi bot) + bảng chung bền (corroboration ≥3 + TTL 24h).
//   Trí nhớ xã hội với người thật TẮT (D3); kẻ vừa đánh chưa có móc tin cậy — KHÔNG làm ở Pha 1.
"use strict";
const fs = require("fs");
const path = require("path");

// ---------- hằng số (đo được, không bịa) ----------
const NHO_TOI_DA = 40;            // trần mục trí nhớ/bot (bằng _chetLich: tối đa 40 mục)
const THAT_BAI_NGUONG = 3;        // ngưỡng học thất bại (QĐ-9): ≥3 lần trong cửa sổ
const THAT_BAI_CUA_SO_MS = 10 * 60 * 1000; // cửa sổ thất bại chiêu: 10 phút
const CHET_CUA_SO_MS = 60 * 60 * 1000;     // cửa sổ chết: 60 phút (bằng demChet)
const THAN_TRONG_MS = 60 * 60 * 1000;      // thận trọng kéo dài 60 phút sau lần chết thứ 3
const QUYET_DINH_TOI_DA = 20;     // trần nhật ký quyết định/bot (QĐ-12: xem được lý do)
const KIEN_THUC_TOI_DA = 200;    // trần bảng chung bền
const KIEN_THUC_TTL_MS = 24 * 60 * 60 * 1000; // TTL kiến thức chung: 24 giờ
const KIEN_THUC_XA_MS = 15 * 60 * 1000;       // xả bền tối đa 15 phút/lần (giống nhịp caiDat)
const NHIP_NGHI_TOI_DA = 8;       // trần nghỉ-nhịp: tối đa 8 nhịp/10 phút/bot

// ---------- băm xác định FNV-1a (cùng họ với tkHash có sẵn trong npc-choi.js) ----------
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// ---------- cá tính gieo xác định (QĐ-4): cùng acct → cùng vector, không RNG phiên ----------
function tinhCaTinh(acct) {
  const h1 = fnv1a("nao:" + String(acct || "?"));
  const h2 = fnv1a("nao2:" + String(acct || "?"));
  const lay = (h, dich) => ((h >>> dich) % 1000) / 1000;
  return {
    hungHang: lay(h1, 0),   // thích áp sát / chiêu mạnh
    tietKiem: lay(h1, 10),  // giữ nội lực, chiêu rẻ
    canThan: lay(h1, 20),   // rút sớm, giữ khoảng cách
    kienNhan: lay(h2, 0),   // chịu đứng nghỉ nhịp, chờ thời cơ
    xaHoi: lay(h2, 10),     // (Pha 1 chưa dùng — giữ chỗ cho Pha 2, không ảnh hưởng xếp hạng)
    mucTieu: lay(h2, 20),   // bám mục tiêu dài hạn
  };
}

// ---------- trạng thái não mỗi bot (RAM-only, trừ bảng chung bền) ----------
function lay(bot) {
  if (!bot) return null;
  if (!bot._nao) {
    bot._nao = {
      caTinh: tinhCaTinh(bot.cfg && bot.cfg.acct),
      mucTieu: null,            // mục tiêu dài hạn (đặt bởi mucTieuDaiHan / datMucTieu)
      thatBai: new Map(),       // skillId -> {dem, lanCuoi}
      chet: [],                 // [{zone, t}] — gương _chetLich, tối đa NHO_TOI_DA
      thanTrongDen: 0,          // hết hạn thận trọng (ms)
      dangRut: false,           // đang trong trạng thái rút (hysteresis)
      rutDen: 0,                // hết hạn rút (ms) — rút tối đa 20 giây/lượt
      _chieuMemo: null,         // pick chiêu memo theo (tickN, vongChieu) — peek≡cast
      nghi: { cuaSo: 0, dung: 0 }, // ngân sách nghỉ-nhịp theo cửa sổ 10 phút
      quyetDinh: [],            // [{t, loai, noiDung, lyDo}] — tối đa QUYET_DINH_TOI_DA
    };
  }
  return bot._nao;
}
function ghiQuyetDinh(bot, loai, noiDung, lyDo) {
  const n = lay(bot); if (!n) return;
  n.quyetDinh.push({ t: Date.now(), loai, noiDung, lyDo: lyDo || "" });
  if (n.quyetDinh.length > QUYET_DINH_TOI_DA) n.quyetDinh.splice(0, n.quyetDinh.length - QUYET_DINH_TOI_DA);
}
function thanTrong(bot, now) {
  const n = lay(bot); if (!n) return false;
  return (now || Date.now()) < n.thanTrongDen;
}

// ---------- trí nhớ thất bại ----------
// Ghi 1 lần chiêu cast nhưng không trúng (miss/none từ donChieu). Chỉ RAM, có trần.
function ghiThatBaiChieu(bot, id) {
  const n = lay(bot); if (!n || !id) return;
  const now = Date.now();
  const m = n.thatBai.get(id) || { dem: 0, lanCuoi: 0 };
  m.dem += 1; m.lanCuoi = now;
  n.thatBai.set(id, m);
  // Trần cứng: giữ tối đa NHO_TOI_DA kỹ năng — xóa mục cũ nhất.
  if (n.thatBai.size > NHO_TOI_DA) {
    let cuNhat = null, cuT = Infinity;
    for (const [k, v] of n.thatBai) if (v.lanCuoi < cuT) { cuT = v.lanCuoi; cuNhat = k; }
    if (cuNhat != null) n.thatBai.delete(cuNhat);
  }
}
function thatBaiNhieu(bot, id, now) {
  const n = lay(bot); if (!n) return false;
  const m = n.thatBai.get(id); if (!m) return false;
  return m.dem >= THAT_BAI_NGUONG && (now || Date.now()) - m.lanCuoi < THAT_BAI_CUA_SO_MS;
}

// ---------- trí nhớ chết + học thất bại ngưỡng ≥3 (QĐ-9) ----------
function ghiChet(bot, zone) {
  const n = lay(bot); if (!n) return;
  const now = Date.now();
  n.chet.push({ zone: zone | 0, t: now });
  if (n.chet.length > NHO_TOI_DA) n.chet.splice(0, n.chet.length - NHO_TOI_DA);
  const gan = n.chet.filter((c) => now - c.t < CHET_CUA_SO_MS).length;
  if (gan >= THAT_BAI_NGUONG && !thanTrong(bot, now)) {
    n.thanTrongDen = now + THAN_TRONG_MS;
    ghiQuyetDinh(bot, "chet-3", `thận trọng 60 phút (chết ${gan} lần/60 phút)`, "ngưỡng ≥3: rút sớm hơn, chiêu rẻ hơn, mục tiêu gần hơn");
  }
}

// ---------- scorer chiêu (QĐ-1): chỉ xếp hạng danh sách SẴN SÀNG đã qua cổng ----------
// Ứng viên: {id, lv, k, tam, phi, loai} — do npc-choi.js dựng từ cùng 1 lượt quét
// (mp, hồi chiêu, kind) như chonChieu cũ; scorer không tự đọc thêm trạng thái chiêu.
// Điểm chỉ dùng ngữ cảnh CỦA BOT (hp/mp/cá tính/trí nhớ) — peek và cast dùng chung
// nên peek≡cast 1-1 vẫn giữ.
function diemChieu(c, bot) {
  const n = lay(bot);
  const hpFrac = bot.hpMax > 0 ? bot.hpCur / bot.hpMax : 1;
  const mpFrac = bot.mpMax > 0 ? bot.mpCur / bot.mpMax : 1;
  const ct = n ? n.caTinh : tinhCaTinh(bot.cfg && bot.cfg.acct);
  const phiN = Math.min(1, (c.phi || 0) / 500); // chuẩn hóa phí: 500 nội lực ≈ 1
  let d = 1;
  d += ct.hungHang * ((c.lv || 0) / 20) * 0.4;      // hăng: chiêu cấp cao hơn
  d -= ct.tietKiem * phiN * 0.5;                     // tiết kiệm: chiêu rẻ hơn
  if (mpFrac < 0.35) d -= phiN * 2;                  // sắp hết nội lực: rẻ trước
  if (hpFrac < 0.5) d += ct.canThan * ((c.tam || 0) / 960) * 0.5; // yếu máu: tầm xa hơn
  if (n && thanTrong(bot)) d -= phiN * 0.5;          // đang thận trọng: rẻ hơn
  if (thatBaiNhieu(bot, c.id)) d -= 1.0;             // thất bại ≥3: hạ mạnh, KHÔNG cấm
  d -= (c.k || 0) * 0.001;                           // ổn định: ưu tiên sớm trong vòng xoay
  return d;
}
function chonChieu(ds, bot, ctx) {
  if (!Array.isArray(ds) || !ds.length) return null;
  // ctx (lớp phủ khắc chế, D9) chỉ cộng điểm tương đối; không ctx → đúng y hệt cũ.
  // Vòng lặp duy nhất tính cả điểm cơ bản lẫn điểm có lớp phủ để ghi nhận khi
  // lớp phủ đổi pick (kiểm chứng + xem QĐ-12), không quét lại danh sách.
  const coBan0 = diemChieu(ds[0], bot);
  let tot = ds[0], totD = coBan0 + diemKhacChe(ds[0], ctx);
  let totCoBan = ds[0], totCoBanD = coBan0;
  for (let i = 1; i < ds.length; i++) {
    const coBan = diemChieu(ds[i], bot);
    const d = coBan + diemKhacChe(ds[i], ctx);
    if (d > totD) { totD = d; tot = ds[i]; }
    if (coBan > totCoBanD) { totCoBanD = coBan; totCoBan = ds[i]; }
  }
  if (ctx) {
    const n = lay(bot);
    if (n) {
      if (!n.khacChe) n.khacChe = { apDung: 0, doiPick: 0, quanHe: null };
      n.khacChe.apDung += 1; n.khacChe.quanHe = ctx.quanHe;
      if (tot !== totCoBan) {
        n.khacChe.doiPick += 1;
        ghiQuyetDinh(bot, "khac-che",
          `${ctx.phaiMinh} ${ctx.quanHe} ${ctx.phaiDich}: chọn ${tot.id} thay ${totCoBan.id}`,
          ctx.goiY || "");
      }
    }
  }
  return tot;
}

// ---------- scorer mục tiêu (QĐ-1): chỉ xếp hạng danh sách ĐÃ LỌC CỨNG ----------
// Ứng viên: {key, d, ...} — d là khoảng cách đã tính; thứ bậc Soái > người > quân
// do npc-choi.js giữ (nhánh riêng), scorer chỉ sắp trong từng tầng.
// Jitter xác định theo (bot, mục tiêu) ≤0,05: phá hòa khác nhau giữa các bot,
// không bao giờ lật chênh lệch khoảng cách ≥50.
function diemMuc(t, bot) {
  const n = lay(bot);
  const ct = n ? n.caTinh : tinhCaTinh(bot.cfg && bot.cfg.acct);
  const key = t.key != null ? t.key : (t.tk != null ? t.tk : "b" + t.id);
  let d = -(t.d || 0) / 1000;
  if (n && thanTrong(bot)) d -= (t.d || 0) / 1000 * 0.5; // thận trọng: gần hơn nữa
  d += (fnv1a(String(bot.cfg && bot.cfg.acct) + "|" + String(key)) % 100) / 100 * 0.05 * (0.5 + ct.hungHang);
  return d;
}
function chonMuc(ds, bot) {
  if (!Array.isArray(ds) || !ds.length) return null;
  let tot = ds[0], totD = diemMuc(ds[0], bot);
  for (let i = 1; i < ds.length; i++) {
    const d = diemMuc(ds[i], bot);
    if (d > totD) { totD = d; tot = ds[i]; }
  }
  return tot;
}

// ---------- lớp phủ ma trận khắc chế/build (D9 — Huy DUYỆT 17:16 05/12/2026) ----------
// File ma trận (nao-bot-ma-tran-nhap.json, 10 phái, 90 cặp) là dữ liệu ĐÃ DUYỆT:
// chỉ đọc, không sửa giá trị nào. Lớp phủ chỉ XẾP HẠNG trong danh sách ứng viên
// đã qua cổng cứng — không đổi danh sách, không lật cổng, không đụng DUNG_SAI_TAM.
// Quan hệ suy từ KHAC ngũ hành (vocong.js:86) + phái/chiêu/sách từ skills.json.
// Ngoài TK (không có phái địch) hoặc phái chưa rõ → ctx null → đúng y hệt cũ.
let _maTran = undefined; // undefined = chưa nạp; null = không đọc được → trung tính
let _chieuManhCache = null;
function _napMaTran() {
  if (_maTran !== undefined) return _maTran;
  _maTran = null;
  try {
    const raw = fs.readFileSync(path.join(__dirname, "nao-bot-ma-tran-nhap.json"), "utf8");
    const m = JSON.parse(raw);
    if (m && m.khacChe && typeof m.khacChe === "object" && Array.isArray(m.phai) && m.build) _maTran = m;
  } catch (e) { console.log("[nao-bot] không nạp được ma trận khắc chế:", e.message); }
  return _maTran;
}
function phaiCua(bot) {
  const fk = (bot && bot.cfg && bot.cfg.facKey) || (bot && bot.chiSo && bot.chiSo.H && bot.chiSo.H.facKey) || null;
  const m = _napMaTran();
  if (!m || !fk || !m.khacChe[fk]) return null;
  return fk;
}
function quanHeKhacChe(phaiMinh, phaiDich) {
  const m = _napMaTran();
  if (!m || !phaiMinh || !phaiDich) return null;
  if (phaiMinh === phaiDich) return "cung-he";
  const hang = m.khacChe[phaiMinh] && m.khacChe[phaiMinh][phaiDich];
  return hang ? hang.quanHe : null;
}
function _tapChieuManh(phai) {
  if (!_chieuManhCache) _chieuManhCache = new Map();
  if (!_chieuManhCache.has(phai)) {
    const m = _napMaTran();
    const p = m && (m.phai || []).find((x) => x.key === phai);
    _chieuManhCache.set(phai, new Set(((p && p.chieuManh) || []).map((c) => c.id)));
  }
  return _chieuManhCache.get(phai);
}
// Ngữ cảnh lớp phủ cho 1 lượt chọn chiêu: phái mình + phái địch + quan hệ + tập chiêu mạnh.
function ctxKhacChe(bot, phaiDich) {
  const minh = phaiCua(bot);
  if (!minh) return null;
  const quanHe = quanHeKhacChe(minh, phaiDich);
  if (!quanHe) return null;
  const m = _napMaTran();
  const hang = m.khacChe[minh] && m.khacChe[minh][phaiDich];
  return { phaiMinh: minh, phaiDich, quanHe, chieuManh: _tapChieuManh(minh),
    goiY: (hang && hang.goiY) || "" };
}
// Điểm lớp phủ: chỉ chênh lệch tương đối, trần ±1 (bằng 1 mức hạ thất bại ≥3).
// "khac": +0,6 cho chiêu mạnh của phái mình (dồn chiêu mạnh — đúng goiY ma trận).
// "bi-khac": rẻ hơn + xa hơn (giữ khoảng cách, du kích — đúng goiY ma trận).
// "cung-he"/"binh": 0 — không đổi quyết định.
function diemKhacChe(c, ctx) {
  if (!ctx) return 0;
  if (ctx.quanHe === "khac") return (ctx.chieuManh && ctx.chieuManh.has(c.id)) ? 0.6 : 0;
  if (ctx.quanHe === "bi-khac") {
    const phiN = Math.min(1, (c.phi || 0) / 500);
    return -0.6 * phiN + 0.3 * ((c.tam || 0) / 960);
  }
  return 0;
}

// ---------- rút lui thận trọng trong TK (QĐ-1): chỉ khi KHÔNG có lệnh chỉ huy ----------
// Lệnh chỉ huy thắng não (lịch/sự kiện luôn thắng — QĐ-8): neoL có cheDo khác
// "cong"/"ungCuu" (giữ/rút theo đội) thì não không rút thêm.
// Hysteresis + có hạn: đã rút thì rút tối đa 20 giây hoặc tới khi hp > ngưỡng + 0,15
// mới quay lại — khỏi rút vĩnh viễn khi máu không hồi trong trận.
const RUT_MS = 20 * 1000;
function danhGiaRut(bot, hpFrac, neoL) {
  const n = lay(bot);
  if (!n) return { rut: false, lyDo: "khong-co-nao" };
  if (neoL && neoL.cheDo !== "cong" && neoL.cheDo !== "ungCuu") return { rut: false, lyDo: "lenh-chi-huy" };
  const now = Date.now();
  const ct = n.caTinh;
  const nguong = Math.min(0.5, 0.28 + ct.canThan * 0.1 + (thanTrong(bot, now) ? 0.12 : 0));
  if (n.dangRut) {
    if (hpFrac > nguong + 0.15 || now >= (n.rutDen || 0)) { n.dangRut = false; return { rut: false, lyDo: now >= (n.rutDen || 0) ? "het-han-rut" : "hoi-du-mau" }; }
    return { rut: true, lyDo: "dang-rut" };
  }
  if (hpFrac < nguong) { n.dangRut = true; n.rutDen = now + RUT_MS; ghiQuyetDinh(bot, "rut", `rút về neo (hp ${(hpFrac * 100).toFixed(0)}% < ${(nguong * 100).toFixed(0)}%)`, "máu thấp + không lệnh chỉ huy giữ/rút"); return { rut: true, nguong, lyDo: "hp-thap" }; }
  return { rut: false, nguong, lyDo: "hp-du" };
}

// ---------- nhịp người có trần (QĐ-10): đứng nghỉ 1 nhịp khi rảnh ----------
// Chỉ khi: không có mục tiêu, còn ngân sách cửa sổ 10 phút, và băm xác định
// (acct, tick) dưới ngưỡng theo kienNhan. Không động vào hồi máu/uống thuốc/quái đánh.
function nghiNhip(bot, tickN) {
  const n = lay(bot); if (!n) return false;
  if (bot.mucTieu) return false;
  const now = Date.now();
  const cuaSo = Math.floor(now / (10 * 60 * 1000));
  if (n.nghi.cuaSo !== cuaSo) { n.nghi.cuaSo = cuaSo; n.nghi.dung = 0; }
  const hanMuc = 2 + Math.floor(n.caTinh.kienNhan * 6); // 2..8 nhịp/10 phút
  if (n.nghi.dung >= Math.min(hanMuc, NHIP_NGHI_TOI_DA)) return false;
  const p = 0.15 + n.caTinh.kienNhan * 0.35;
  const rut = (fnv1a(String(bot.cfg && bot.cfg.acct) + "|" + String(tickN | 0)) % 1000) / 1000;
  if ((tickN + bot.idx) % 7 !== 0 || rut >= p) return false;
  n.nghi.dung += 1;
  return true;
}

// ---------- mục tiêu dài hạn dưới lịch xoay (QĐ-8) ----------
// Lịch xoay/sự kiện luôn thắng: mục tiêu chỉ ảnh hưởng thứ tự việc dài khi rảnh.
// Tính từ cấp + bước chuyển sinh (h.cs.buoc) — không đọc thêm dữ liệu nào khác.
const MUC_TIEU_HOP_LE = ["len-cap", "chuyen-sinh", "hoan-thanh-nhiem-vu", "kiem-tien"];
function mucTieuDaiHan(bot) {
  const n = lay(bot); if (!n) return "len-cap";
  if (n.mucTieu) return n.mucTieu;
  const h = bot.h || {};
  const lvl = h.lvl | 0;
  const buoc = h.cs && h.cs.buoc ? h.cs.buoc | 0 : 0;
  let m;
  if (lvl < 200) m = "len-cap";
  else if (buoc < 3) m = "chuyen-sinh";
  else m = n.caTinh.xaHoi > 0.6 ? "hoan-thanh-nhiem-vu" : "kiem-tien";
  n.mucTieu = m;
  return m;
}
function datMucTieu(bot, muc) {
  const n = lay(bot); if (!n) return null;
  if (!MUC_TIEU_HOP_LE.includes(muc)) return null;
  n.mucTieu = muc;
  ghiQuyetDinh(bot, "muc-tieu", muc, "đặt tay (drill/quản trị)");
  return muc;
}

// ---------- chỉ mục nhiệm vụ ĐỌC-ONLY (QĐ-5): 1 bản chung, não không sở hữu ----------
// Nguồn: tên module + export đã đọc đúng code (không require module nhiệm vụ —
// tránh require vòng; chỉ mục chỉ mô tả, không gọi lam()/nhanGiet()).
const CHI_MUC_NHIEM_VU = Object.freeze([
  Object.freeze({ id: "sat", ten: "Sát thủ", module: "sat-thu.js", vao: "lam", tienDo: "h.satThu.{dem,he} + bot.hdNgay.sat", gio: "theo phiên boss", toiDaNgay: 8 }),
  Object.freeze({ id: "dt", ten: "Dã Tẩu", module: "da-tau.js", vao: "lam", tienDo: "h.daTau + DT.chiTiet(h)", gio: "mở khóa Xu, 40 nhiệm vụ/ngày", toiDaNgay: 40 }),
  Object.freeze({ id: "mc", ten: "Minh Chủ", module: "minh-chu.js", vao: "lam", tienDo: "bot.hdNgay.mc", gio: "cần cấp 120", toiDaNgay: 1 }),
  Object.freeze({ id: "va", ten: "Vượt Ải", module: "vuot-ai.js", vao: "lam", tienDo: "bot.hdNgay.va + bộ 3 idx%3", gio: "đội 3, đội trưởng idx%3==0", toiDaNgay: 1 }),
]);
function chiMucNhiemVu() { return CHI_MUC_NHIEM_VU; }
function tienDoNhiemVu(bot) {
  // Gương tiến trình CHỈ ĐỌC từ trường đã có: h.daTau, h.satThu, bot.hdNgay.
  const h = (bot && bot.h) || {};
  const ngay = bot && bot.hdNgay ? bot.hdNgay : {};
  return {
    sat: { dem: (h.satThu && h.satThu.dem) | 0, he: (h.satThu && h.satThu.he) | 0, xongHomNay: !!ngay.sat },
    dt: { buoc: (h.daTau && h.daTau.buoc) | 0, xongHomNay: !!ngay.dt },
    mc: { xongHomNay: !!ngay.mc },
    va: { xongHomNay: !!ngay.va },
  };
}

// ---------- lớp phủ lịch (QĐ-8): sắp lại việc dài CÒN LẠI theo mục tiêu ----------
// Trả về thứ tự thử việc dài. Khi mục tiêu không phải "hoan-thanh-nhiem-vu" thì
// giữ nguyên thứ tự XOAY (não không đổi quyết định — ghi audit "khong-doi").
// Khi mục tiêu là nhiệm vụ: hoán vị xác định theo (acct, việc) — thứ tự thử đổi,
// nhưng vòng lặp vẫn thử HẾT các việc tới khi 1 việc vào được (không bỏ việc nào,
// không vượt lịch: lịch xoay/sự kiện đã thắng trước khi tới đây).
function thuTuViec(bot, hangConLai) {
  const hang = Array.isArray(hangConLai) ? hangConLai.slice() : [];
  if (hang.length < 2) return hang;
  const muc = mucTieuDaiHan(bot);
  if (muc !== "hoan-thanh-nhiem-vu") {
    ghiQuyetDinh(bot, "lop-phu", "giữ thứ tự XOAY", `mục tiêu ${muc} — lớp phủ không đổi quyết định`);
    return hang;
  }
  const sap = hang.slice().sort((a, b) => {
    const ha = fnv1a(String(bot.cfg && bot.cfg.acct) + "|viec|" + a);
    const hb = fnv1a(String(bot.cfg && bot.cfg.acct) + "|viec|" + b);
    return ha - hb;
  });
  const doi = JSON.stringify(sap) !== JSON.stringify(hang);
  ghiQuyetDinh(bot, "lop-phu", doi ? `đổi thứ tự: ${hang.join(",")} → ${sap.join(",")}` : "thứ tự trùng XOAY",
    `mục tiêu hoan-thanh-nhiem-vu — chỉ đổi thứ tự thử, vẫn thử hết, lịch thắng trước`);
  return sap;
}

// ---------- kiến thức 3 tầng (QĐ-6): RAM → bảng chung bền → h.* bền sẵn ----------
// Tầng 3 (h.*) đã bền sẵn qua ghiTk — não KHÔNG ghi thêm vào h.*.
// Tầng 2: bảng chung bền — chỉ ghi khi ≥3 bot khác nhau báo cùng 1 fact + TTL 24h.
let _bangKienThuc = null;   // Map key -> {key, loai, noiDung, baoCao:Set, lanDau, lanCuoi, daDuyet}
let _bangBan = false;       // đã nạp từ đĩa trong phiên này
let _xaLanCuoi = 0;
let _bangDo = false;        // có thay đổi chưa xả
function _duongBang() {
  try {
    const D = require("./du-lieu");
    return path.join(D.ROOT, "nao-bot-kien-thuc.json");
  } catch { return path.join(__dirname, "..", "du-lieu", "nao-bot-kien-thuc.json"); }
}
function _napBang() {
  if (_bangBan) return _bangKienThuc;
  _bangBan = true;
  _bangKienThuc = new Map();
  try {
    const raw = fs.readFileSync(_duongBang(), "utf8");
    const arr = JSON.parse(raw);
    if (Array.isArray(arr)) for (const f of arr) {
      if (!f || typeof f.key !== "string") continue;
      _bangKienThuc.set(f.key, { key: f.key, loai: f.loai || "", noiDung: f.noiDung || "",
        baoCao: new Set(Array.isArray(f.baoCao) ? f.baoCao : []),
        // Timestamp ms vượt 2^31 — KHÔNG dùng "| 0" (cắt 32-bit, sai TTL).
        lanDau: Number(f.lanDau) || 0, lanCuoi: Number(f.lanCuoi) || 0, daDuyet: !!f.daDuyet });
    }
  } catch (e) { if (e && e.code !== "ENOENT") console.log("[nao-bot] không nạp được bảng kiến thức:", e.message); }
  return _bangKienThuc;
}
function _tiaBang(now) {
  const bang = _napBang();
  for (const [k, f] of [...bang]) if (now - f.lanCuoi > KIEN_THUC_TTL_MS) { bang.delete(k); _bangDo = true; }
  if (bang.size > KIEN_THUC_TOI_DA) {
    const sap = [...bang.values()].sort((a, b) => a.lanCuoi - b.lanCuoi);
    for (const f of sap.slice(0, bang.size - KIEN_THUC_TOI_DA)) { bang.delete(f.key); _bangDo = true; }
  }
}
function ghiNhanKienThuc(bot, loai, noiDung) {
  // 1 báo cáo từ 1 bot. Chỉ thăng lên bảng bền khi ≥3 bot khác nhau báo cùng key.
  if (!bot || !loai || !noiDung) return null;
  const key = String(loai) + "::" + String(noiDung);
  const bang = _napBang();
  const now = Date.now();
  _tiaBang(now);
  let f = bang.get(key);
  if (!f) {
    f = { key, loai: String(loai), noiDung: String(noiDung), baoCao: new Set(), lanDau: now, lanCuoi: now, daDuyet: false };
    bang.set(key, f);
  }
  const acct = (bot.cfg && bot.cfg.acct) || "?";
  f.baoCao.add(acct);
  f.lanCuoi = now;
  const truoc = f.daDuyet;
  if (!f.daDuyet && f.baoCao.size >= 3) f.daDuyet = true;
  if (f.daDuyet && !truoc) _bangDo = true;
  return { key, daDuyet: f.daDuyet, baoCao: f.baoCao.size };
}
function docKienThuc() {
  const now = Date.now();
  _tiaBang(now);
  return [..._napBang().values()].filter((f) => f.daDuyet).map((f) => ({
    key: f.key, loai: f.loai, noiDung: f.noiDung, baoCao: f.baoCao.size, lanCuoi: f.lanCuoi }));
}
function xaKienThuc(buoc) {
  const now = Date.now();
  if (!buoc && (!_bangDo || now - _xaLanCuoi < KIEN_THUC_XA_MS)) return false;
  _tiaBang(now);
  const arr = [..._napBang().values()].filter((f) => f.daDuyet).map((f) => ({
    key: f.key, loai: f.loai, noiDung: f.noiDung, baoCao: [...f.baoCao], lanDau: f.lanDau, lanCuoi: f.lanCuoi, daDuyet: true }));
  try {
    const duong = _duongBang();
    fs.mkdirSync(path.dirname(duong), { recursive: true });
    const tam = duong + ".tmp";
    fs.writeFileSync(tam, JSON.stringify(arr, null, 2), "utf8");
    fs.renameSync(tam, duong);
  } catch (e) { console.log("[nao-bot] xả bảng kiến thức lỗi:", e.message); return false; }
  _xaLanCuoi = now; _bangDo = false;
  return true;
}
// Chỉ dùng cho drill: đặt lại bảng trong bộ nhớ (không đụng đĩa).
function _datLaiBangChoDrill() { _bangKienThuc = new Map(); _bangBan = true; _bangDo = false; _xaLanCuoi = 0; }

// ---------- gợi ý build của phái mình (D9 — chỉ đọc, dữ liệu đã duyệt) ----------
// Build dài hạn do người xem/quản trị quyết; não chỉ dùng tập chieuManh trong
// lớp phủ khắc chế ở trên. Trả về bản sao — không cho caller sửa ma trận.
function goiYBuild(bot) {
  const m = _napMaTran(); const minh = phaiCua(bot);
  if (!m || !minh) return null;
  const p = (m.phai || []).find((x) => x.key === minh);
  const b = m.build && m.build[minh];
  if (!p || !b) return null;
  const sao = (arr) => (arr || []).map((c) => ({ id: c.id, ten: c.ten, cap: c.cap }));
  return { phai: minh, ten: p.ten, he: p.he, chieuManh: sao(p.chieuManh), sach: sao(p.sach),
    huong: b.huong, luuY: b.luuY };
}

// ---------- xem não 1 bot (QĐ-12: xem được lý do quyết định) ----------
function tomTat(bot) {
  const n = lay(bot); if (!n) return null;
  const thatBai = [...n.thatBai.entries()].map(([id, m]) => ({ id, dem: m.dem, lanCuoi: m.lanCuoi }));
  return {
    acct: bot.cfg && bot.cfg.acct, idx: bot.idx,
    caTinh: { ...n.caTinh },
    mucTieu: mucTieuDaiHan(bot),
    thanTrong: thanTrong(bot),
    dangRut: n.dangRut,
    chet60p: n.chet.filter((c) => Date.now() - c.t < CHET_CUA_SO_MS).length,
    chetTong: n.chet.length,
    thatBai,
    nghiDaDung: n.nghi.dung,
    quyetDinh: n.quyetDinh.slice(-8),
    tienDoNhiemVu: tienDoNhiemVu(bot),
    khacChe: n.khacChe ? { ...n.khacChe } : { apDung: 0, doiPick: 0, quanHe: null },
    build: goiYBuild(bot),
  };
}

module.exports = {
  lay, tomTat, tinhCaTinh, fnv1a,
  chonChieu, chonMuc, diemChieu, diemMuc,
  ghiThatBaiChieu, thatBaiNhieu, ghiChet, thanTrong,
  danhGiaRut, nghiNhip, mucTieuDaiHan, datMucTieu, MUC_TIEU_HOP_LE,
  chiMucNhiemVu, tienDoNhiemVu, thuTuViec,
  ghiNhanKienThuc, docKienThuc, xaKienThuc,
  phaiCua, quanHeKhacChe, ctxKhacChe, diemKhacChe, goiYBuild, // D9 (duyệt 17:16 05/12/2026)
  MA_TRAN_DUYET: "D9 — Huy duyệt 17:16 05/12/2026",
  NHO_TOI_DA, THAT_BAI_NGUONG, THAT_BAI_CUA_SO_MS, CHET_CUA_SO_MS,
  KIEN_THUC_TOI_DA, KIEN_THUC_TTL_MS,
  _test: { datLaiBangChoDrill: _datLaiBangChoDrill, napBang: _napBang, duongBang: _duongBang, napMaTran: _napMaTran },
};
