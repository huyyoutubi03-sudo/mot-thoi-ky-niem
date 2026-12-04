// Lịch hoạt động (anh 05/11: "làm 1 giao diện hiển thị các hoạt động và khung giờ cũng như yêu cầu cho người chơi biết … thêm vào trong quản
// lý server để anh tuỳ ý chỉnh thời gian của các hoạt động, GM chỉnh xong thì theo lịch đó").
//   - 7 hoạt động theo giờ: Phong Hỏa Liên Thành, Boss Hoàng Kim, Săn Nhím Béo Phì, Rương Thần Bí, Phong Lăng Độ, Phú Quý Cẩm Hạp, Tống Kim (anh 06/11
//     — 4 trận / ngày, may-chu/tong-kim.js). Bộ hẹn giờ của
//     từng tệp đọc CF của tệp đó mỗi nhịp -> đổi CF là lịch đổi ngay (không khởi động lại). Hoạt động đang diễn ra giữ giờ kết thúc đã tính lúc mở.
//   - GM chỉnh ở F10 → Lịch hoạt động (quan-tri.js "lich-hd"): bật / tắt, giờ, thời lượng, ngày trong tuần (CF.thu). Lưu du-lieu/lich-hd.json (gửi
//     mã lên VPS không ghi đè). Phú Quý: đổi giờ quay / hạn nhận áp dụng từ ngày mai (đổi giữa ngày làm số đã chọn lệch đợt).
//   - chung()     -> lịch + trạng thái mọi hoạt động (công khai: khung Hướng dẫn hoạt động, lệnh khởi động lại máy chủ kiểm tra có hoạt động không)
//   - cuaToi(h,tk)-> số lần đã làm hôm nay của nhân vật (Vượt Ải, Sát thủ, Dã Tẩu, Minh Chủ, nhím, Online, Thiết La Hán, Ủy thác, Đăng nhập)
//   - quanTri(qt, b) b = { viec: "xem" | "luu" (id, bat, gio, thu, các số) | "macDinh" (id) }
"use strict";
const fs = require("fs");
const path = require("path");
const D = require("./du-lieu");
const GV = require("./gio-vn.js");

const TEP = path.join(D.ROOT, "lich-hd.json");
const NK = () => require("./nhat-ky");
const WS = () => require("./ws.js");
// tệp của từng hoạt động: gọi lúc dùng (các tệp đó require do.js — nạp sau tệp này)
const MOD = {
  phongHoa: () => require("./phong-hoa.js"), bossTg: () => require("./boss-tg.js"), sanNhim: () => require("./san-nhim.js"),
  ruongTb: () => require("./ruong-tb.js"), pld: () => require("./phong-lang-do.js"), phuQuy: () => require("./phu-quy.js"),
  tongKim: () => require("./tong-kim.js"), bauCua: () => require("./bau-cua.js"),
  duaNgua: () => require("./dua-ngua.js"), // Truy Phong Đại Loạn Đấu — đua ngựa (anh 16/11)
};
// kieu: "mot" = 1 giờ "HH:MM" (CF.gio chuỗi) · "ds" = nhiều giờ "HH:MM" · "gio" = giờ chẵn số (Phong Lăng Độ) · "pq" = giờ quay + hạn nhận (Phú Quý)
// so: [khóa, nhãn, nhỏ nhất, lớn nhất] — ô số chỉnh được ở F10
const HD = [
  { id: "phongHoa", ten: "Phong Hỏa Liên Thành", kieu: "mot", so: [["baoTruoc", "Báo trước (phút)", 0, 30], ["baoDanh", "Báo danh (phút)", 1, 30], ["danh", "Đánh (phút)", 5, 120], ["chuSoai", "Chủ soái ra ở phút", 1, 119]] },
  { id: "bossTg", ten: "Boss Hoàng Kim", kieu: "ds", so: [["baoTruoc", "Báo trước (phút)", 0, 30], ["song", "Boss sống (phút)", 10, 240], ["so", "Số boss mỗi khung giờ", 1, 6]] }, // so: anh 13/11 lượt 86
  { id: "sanNhim", ten: "Săn Nhím Béo Phì", kieu: "ds", so: [["phut", "Mỗi đợt (phút)", 5, 60], ["baoTruoc", "Báo trước (phút)", 0, 30]] },
  { id: "ruongTb", ten: "Rương Thần Bí", kieu: "mot", so: [["baoTruoc", "Báo trước (phút)", 0, 30], ["song", "Rương còn (phút)", 10, 240]] },
  { id: "pld", ten: "Phong Lăng Độ", kieu: "gio", so: [["baoTruoc", "Báo trước (phút)", 0, 30]] },
  { id: "phuQuy", ten: "Phú Quý Cẩm Hạp", kieu: "pq", so: [] },
  { id: "tongKim", ten: "Tống Kim", kieu: "ds", so: [["baoTruoc", "Báo trước (phút)", 0, 30], ["baoDanh", "Báo danh (phút)", 1, 30], ["danh", "Đánh (phút)", 10, 120],
    ["soai1", "Nguyên soái phe ít điểm (phút)", 1, 119], ["soai2", "Nguyên soái phe kia (phút)", 1, 119],
    ["heSoSt", "Hệ số sát thương PK", 0.01, 2, 0.01]] }, // anh 09/11 "bảng admin cho thêm điều chỉnh số lượng bot, số sát thương" — số bot giả đã gỡ hẳn (Huy 14:06 03/12/2026: trận dùng dàn 130 bot thật); [khóa, chữ, min, max, bước (số lẻ)]
  // đua ngựa (anh 16/11 — may-chu/dua-ngua.js): giờ = lúc mở báo danh (như Tống Kim); báo danh rồi đua tối đa — áp dụng từ lượt sau
];
const BY = new Map(HD.map((x) => [x.id, x]));
const THU = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
const p2 = (n) => String(n).padStart(2, "0");
const sao = (v) => (Array.isArray(v) ? v.slice() : v);
const CFcua = (id) => { try { return MOD[id]().CF || null; } catch (e) { console.error("Lịch hoạt động — không nạp được", id, e.message); return null; } };
// các khóa lịch của 1 hoạt động (để lưu / mặc định / so sánh)
const khoa = (H) => ["bat", ...(H.kieu === "pq" ? ["quay", "hetNhan"] : ["gio"]), ...(H.kieu === "pq" ? [] : ["thu"]), ...H.so.map((s) => s[0])];
const chup = (H, CF) => { const o = {}; for (const k of khoa(H)) if (CF[k] !== undefined) o[k] = sao(CF[k]); if (o.bat === undefined) o.bat = true; return o; };

let S = (() => { try { return JSON.parse(fs.readFileSync(TEP, "utf8")); } catch { return {}; } })();
S.sua = S.sua || {};
const MAC = {}; // lịch gốc (cau-hinh.json + mặc định của tệp) — nút "Về mặc định"
let napXong = false;
function ghi() {
  try { fs.mkdirSync(D.ROOT, { recursive: true }); const tmp = TEP + "." + process.pid + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(S)); fs.renameSync(tmp, TEP); }
  catch (e) { console.error("Ghi lịch hoạt động lỗi: " + e.message); }
}
// đặt lịch vào CF (mảng: bản sao; thu đủ 7 ngày / rỗng = mọi ngày -> bỏ khóa)
function ap(H, CF, v) {
  for (const k of khoa(H)) {
    if (!(k in v)) continue;
    if (k === "thu") { if (Array.isArray(v.thu) && v.thu.length && v.thu.length < 7) CF.thu = v.thu.slice(); else delete CF.thu; continue; }
    CF[k] = sao(v[k]);
  }
}
function nap() {
  if (napXong) return; napXong = true;
  for (const H of HD) {
    const CF = CFcua(H.id); if (!CF) continue;
    MAC[H.id] = chup(H, CF);
    if (S[H.id]) try { ap(H, CF, S[H.id]); } catch (e) { console.error("Lịch hoạt động — áp lịch đã lưu lỗi", H.id, e.message); }
  }
  doiNgay();
}
// Phú Quý: lịch mới chờ tới ngày áp dụng
function doiNgay() {
  const c = S.cho && S.cho.phuQuy; if (!c) return;
  if (GV.vn().ngay < c.tu) return;
  const H = BY.get("phuQuy"), CF = CFcua("phuQuy"); if (!CF) return;
  S.phuQuy = { ...(S.phuQuy || chup(H, CF)), quay: c.quay, hetNhan: c.hetNhan };
  ap(H, CF, { quay: c.quay, hetNhan: c.hetNhan }); delete S.cho.phuQuy; ghi();
  try { require("./tra-cuu.js").lamMoi(); } catch {}
}
setImmediate(nap);
setInterval(doiNgay, 30000).unref();

// ---------- giờ của từng hoạt động ----------
const dsGio = (H, CF) => H.kieu === "mot" ? (GV.hopLe(CF.gio) ? [CF.gio] : []) : H.kieu === "ds" ? (Array.isArray(CF.gio) ? CF.gio.filter(GV.hopLe) : [])
  : H.kieu === "gio" ? (Array.isArray(CF.gio) ? CF.gio.map((g) => p2(g | 0) + ":00") : []) : (GV.hopLe(CF.quay) ? [CF.quay] : []);
// thời lượng 1 lần (phút): cửa sổ "đang diễn ra"
const daiCua = (H, CF) => H.id === "phongHoa" || H.id === "tongKim" ? (+CF.baoDanh || 0) + (+CF.danh || 0) : H.id === "bossTg" ? +CF.song || 0 : H.id === "sanNhim" ? +CF.phut || 0
  : H.id === "ruongTb" ? +CF.song || 0 : H.id === "pld" ? +CF.capBo || 39 : H.id === "bauCua" ? Math.max(1, Math.floor((+CF.dai || 30) / 2)) * 2
  : H.id === "duaNgua" ? (+CF.baoDanh || 1) + (+CF.dua || 14) : 0;
// lần đang diễn ra / lần tới theo lịch (từ hôm qua — lần qua nửa đêm — tới 8 ngày sau, bỏ ngày tắt)
function lanCua(H, CF, now) {
  const L = dsGio(H, CF).slice().sort(), dai = daiCua(H, CF) * 60000, hom = GV.vn(now).ngay;
  let dang = null, toi = null, xongHom = false, coHom = false;
  for (let d = -1; d <= 8 && !toi; d++) {
    const ngay = GV.sangNgay(hom, d);
    for (const hm of L) {
      const tu = GV.lucCua(ngay, hm);
      if (H.kieu !== "pq" && !GV.thuOk(CF, tu)) continue;
      if (ngay === hom) coHom = true;
      if (tu <= now && now < tu + dai) { if (!dang) dang = { tu, den: tu + dai }; continue; }
      if (tu > now) { if (!toi) toi = tu; break; }
      if (ngay === hom) xongHom = true;
    }
  }
  // "đã kết thúc hôm nay": hôm nay có lần đã qua, không còn lần nào nữa trong hôm nay, không đang diễn ra (nhiều giờ một ngày: còn giờ sau -> chưa)
  if (dang || (toi && GV.vn(toi).ngay === hom)) xongHom = false;
  return { dang, toi, xongHom, coHom };
}
const conPhut = (t, now) => { const p = Math.max(0, Math.ceil((t - now) / 60000)); return p >= 60 ? `${Math.floor(p / 60)} giờ${p % 60 ? " " + (p % 60) + " phút" : ""}` : `${p} phút`; };
// trạng thái 1 hoạt động: { id, ten, bat, thu, gio, dang, tu, den, toi, xongHom, nghi, chu }
function trang(H, now) {
  const CF = CFcua(H.id); if (!CF) return null;
  const bat = CF.bat !== false, L = lanCua(H, CF, now), o = { id: H.id, ten: H.ten, bat, thu: H.kieu === "pq" ? null : (Array.isArray(CF.thu) && CF.thu.length < 7 ? CF.thu.slice() : null), gio: dsGio(H, CF),
    dang: false, tu: 0, den: 0, toi: L.toi || 0, xongHom: L.xongHom, nghi: H.kieu !== "pq" && !GV.thuOk(CF, now), chu: "", dai: daiCua(H, CF) };
  try {
    if (H.id === "phongHoa") {
      const p = MOD.phongHoa().lich();
      if (p.pha === "bd" || p.pha === "danh") { o.dang = true; o.tu = p.kc - (+CF.baoDanh || 0) * 60000; o.den = p.het; o.chu = p.pha === "bd" ? `Đang báo danh. Khai chiến sau ${conPhut(p.kc, now)}.` : `Đang đánh. Còn ${conPhut(p.het, now)}.`; }
      else if (L.dang) { o.xongHom = true; o.chu = "Trận hôm nay kết thúc rồi."; }
    } else if (H.id === "bossTg") {
      // nhiều boss mỗi khung giờ (lượt 86 — boss-tg.js dsTT)
      const M = MOD.bossTg(), ds = M.dangCo() ? (M.dsTT ? M.dsTT("") || [] : [M.trangThai("")]).filter((b) => b && !b.ket) : [];
      if (ds.length) { o.dang = true; o.tu = L.dang ? L.dang.tu : now; o.den = Math.max(...ds.map((b) => b.het)); o.chu = ds.map((b) => `${b.ten} ở ${b.tenBai} — máu còn ${Math.max(1, Math.round((b.mau * 100) / Math.max(1, b.mauMax)))} %`).join("; "); }
      else if (L.dang) { o.xongHom = true; o.chu = "Boss bị hạ rồi."; }
    } else if (H.id === "sanNhim") {
      const M = MOD.sanNhim(), s = M.dangCo() ? M.trangThai("") : null;
      if (s && !s.ket) { o.dang = true; o.tu = L.dang ? L.dang.tu : now; o.den = s.het; o.chu = `Còn ${s.con}/${s.so} con nhím chưa bắt`; }
      else if (L.dang) o.chu = "Nhím đợt này bắt hết rồi.";
    } else if (H.id === "ruongTb") {
      const ds = MOD.ruongTb().dong() || [];
      if (ds.length) { o.dang = true; o.tu = L.dang ? L.dang.tu : now; o.den = L.dang ? L.dang.den : now; o.chu = `Còn ${ds.length} rương chưa ai mở. Mau đi tìm.`; }
      else if (L.dang) { o.xongHom = true; o.chu = "Rương hôm nay mở hết rồi."; }
    } else if (H.id === "pld") {
      const M = MOD.pld(), l = M.lich(now);
      if (!l.nghi && l.t >= 0 && l.t < (+CF.capBo || 39)) {
        o.dang = true; o.tu = l.chuyen; o.den = l.chuyen + (+CF.capBo || 39) * 60000;
        o.chu = l.t < (+CF.baoDanh || 10) ? `Đang báo danh. Thuyền chạy sau ${conPhut(l.chuyen + (+CF.baoDanh || 10) * 60000, now)}.` : `Thuyền đang chạy. Cập bờ Bắc sau ${conPhut(o.den, now)}.`;
      }
      if (l.ep) o.chu += `${o.chu ? " · " : ""}Lượt ép chạy (Bật ngay).`;
    } else if (H.id === "tongKim") {
      // nhiều trận một ngày (như Săn Nhím): không ép xongHom; trận đã xong / không ai báo danh thì chỉ ghi chữ cho lần đang trong cửa sổ
      const p = MOD.tongKim().lich(now);
      if (p.pha === "bd" || p.pha === "danh") {
        o.dang = true; o.tu = p.u || (L.dang ? L.dang.tu : now); o.den = p.het;
        o.chu = p.pha === "bd" ? `Đang báo danh. Khai chiến sau ${conPhut(p.kc, now)}.` : `Đang đánh — Tống ${p.diem[0]} : Kim ${p.diem[1]}. Còn ${conPhut(p.het, now)}.`;
      } else if (L.dang) o.chu = p.pha === "xong" ? "Trận này kết thúc rồi." : "Trận này không ai báo danh.";
      if (p.thienTu) o.chu += `${o.chu ? " · " : ""}Thiên Tử ×2`;
      if (p.thu) o.chu += `${o.chu ? " · " : ""}Phiên thử — không thưởng`;
    } else if (H.id === "bauCua") {
      // Bầu Cua (anh 10/11): 1 ván 2 phút — 1 phút đặt cửa, 1 phút xem kết quả
      const v = MOD.bauCua().lich(now);
      if (v.pha !== "nghi") { o.dang = true; o.tu = v.tu; o.den = v.het; o.chu = `Ván ${v.k + 1}/${v.n} — ${v.pha === "dat" ? "đang nhận cược" : "vừa lắc, chờ ván sau"}`; }
      else if (L.dang) o.chu = "Sòng đóng rồi.";
    } else if (H.id === "duaNgua") {
      // đua ngựa (anh 16/11): mỗi khung 1 lượt — báo danh ở Truy Phong Sứ Giả (Ba Lăng) rồi đua; lượt thử của quản trị không hiện
      const p = MOD.duaNgua().lich();
      if (p.pha === "bd" || p.pha === "dua") {
        o.dang = true; o.tu = p.u || (L.dang ? L.dang.tu : now); o.den = p.pha === "bd" ? p.bat + (+CF.dua || 14) * 60000 : p.het;
        o.chu = p.pha === "bd" ? `Đang báo danh (${p.n} người). Xuất phát sau ${conPhut(p.bat, now)}.` : `Đang đua — ${p.ve}/${p.soVe} người về đích. Còn ${conPhut(p.het, now)}.`;
      } else if (L.dang) o.chu = p.pha === "ket" ? (p.huy === "khong" ? "Lượt này không ai báo danh." : "Lượt đua này kết thúc rồi.") : "Lượt đua này kết thúc rồi.";
    } else if (H.id === "phuQuy") {
      const hom = GV.vn(now).ngay, quay = GV.lucCua(hom, CF.quay);
      o.chu = now < quay ? `Chọn số tới ${CF.quay} hôm nay. Nhanh lên.` : `Quay số rồi. Nhận thưởng tới ${CF.hetNhan} mai.`;
      if (S.cho && S.cho.phuQuy) o.chu += ` · từ ${S.cho.phuQuy.tu.slice(8, 10)}/${S.cho.phuQuy.tu.slice(5, 7)}: quay ${S.cho.phuQuy.quay}`;
    }
  } catch (e) { console.error("Lịch hoạt động — trạng thái", H.id, e.message); }
  if (!o.bat && !o.dang) { o.chu = "Đang tạm dừng. Chờ đã."; o.toi = 0; }
  return o;
}
// anh 16/11 — Báo Đáp Ân Sư (may-chu/bao-dap-an-su.js, nạp lúc dùng — map-c phương án A): sự kiện theo NGÀY, không theo giờ, không có trong HD (không ở F10 → Lịch
// hoạt động, không lưu lịch, không chặn khởi động lại — CHAN / kiem-lich chỉ xét id của mình; ngày sửa ở F10 → Cấu hình baoDapAnSu). 1 dòng thêm vào danh sách theo
// giờ (khung Hướng dẫn hoạt động vẽ như các dòng khác, chi tiết lấy mục Tra cứu lich "baoDapAnSu") — CHỈ trong cửa sổ ngày tu ≤ hôm nay < moHet: tới hết den "thu
// thập / làm / dâng", sau đó tới hết moHet chỉ còn mở hương bao. Ngoài cửa sổ / tắt (bat false) / module thiếu: không có dòng
const BD = () => require("./bao-dap-an-su");
const ddmm = (ngay) => `${String(ngay).slice(8, 10)}/${String(ngay).slice(5, 7)}`;
const laNgay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
function chung() {
  if (!napXong) nap();
  const now = Date.now(), v = GV.vn(now);
  let tcv = "", ld = 0;
  try { tcv = require("./tra-cuu.js").lay().v; } catch {}
  return { t: now, hom: v.ngay, thu: v.thu, ds: HD.map((H) => trang(H, now)).filter(Boolean), tcv, ld: { ban: ld } };
}

// ---------- số lần đã làm hôm nay của 1 nhân vật ----------
function cuaToi(h, tk) {
  const hom = GV.vn().ngay, o = {};
  const thu = (f) => { try { return f(); } catch { return null; } };
  o.vuotAi = thu(() => { const VA = require("./vuot-ai.js"), S2 = h.vuotAi || {}; return [S2.ngay === hom ? S2.luot | 0 : 0, +VA.CF.luot || 4]; });
  o.satThu = thu(() => { const ST = require("./sat-thu.js"), S2 = h.satThu || {}; return [S2.ngay === hom ? S2.dem | 0 : 0, +ST.CF.moiNgay || 8]; });
  o.daTau = thu(() => { const DT = h.daTau || {}, gh = +((require("./do.js").NOI.CFG.daTau || {}).gioiHan) || 40; return [DT.ngay === hom ? DT.soNgay | 0 : 0, gh]; });
  o.minhChu = thu(() => { const MC = require("./minh-chu.js"); if ((h.lvl || 1) < (+MC.CF.cap || 120)) return null; const P = h.mc && typeof h.mc === "object" ? h.mc : {}, x = P.ngay === hom ? P.xong || {} : {}; return [["giet", "thu", "hai"].filter((k) => x[k]).length, 3]; });
  o.sanNhim = thu(() => { const SN = require("./san-nhim.js"); return [SN.demNgay ? SN.demNgay(h.name) : 0, +SN.CF.ngay || 10]; });
  o.online = thu(() => { const ON = require("./online.js"), O = h.onl || {}; return [O.ngay === hom ? (O.nhan || []).length : 0, (ON.MOC || []).length || 3]; });
  o.laHan = thu(() => { const d = require("./do.js").NOI.BY.get("ms:23"), T = h.tlh || {}; return [T.ngay === hom ? T.n | 0 : 0, (d && d.dung && d.dung.lanNgay) || 10]; });
  o.uyThac = thu(() => { const U = h.uyThac || {}, gh = +((require("./do.js").NOI.CFG.uyThac || {}).gioNgay) || 12; return [U.ngay === hom ? Math.floor((U.dung || 0) / 3600) : 0, gh]; });
  o.dangNhap = thu(() => (tk ? !require("./do.js").dnCho(tk) : null));
  // Huân công bài Tống Kim nhận hôm nay / tối đa (may-chu/tong-kim.js traoThuong — h.tkNgay)
  o.tkHc = thu(() => { const T = h.tkNgay || {}; return [T.ngay === hom ? T.hc | 0 : 0, +((MOD.tongKim().CF.thuong || {}).hcNgay) || 2]; });
  // Tế Đàn bang hội (bang hội đợt 2 — may-chu/bang-hoi.js teDanNay): [đã điểm danh 0|1, 1] khi là thành viên bang cấp ≥ 1 (không ẩn sỹ); còn lại null
  // Báo Đáp Ân Sư (anh 16/11 — bao-dap-an-su.js h.bdas): [Ngũ Sắc Hương Bao đã dâng Võ Sư hôm nay, tối đa dang.lanNgay] khi sự kiện đang thu thập / làm / dâng; ngoài: null
  // (khung Hướng dẫn chỉ đọc khi có dòng NGAY "baoDapAnSu" — chưa có thì bỏ qua)
  return o;
}

// ---------- quản trị (F10 → Lịch hoạt động) ----------
const loi = (msg) => { throw Object.assign(new Error(msg), { code: 400 }); };
const chuoiGio = (H, CF) => H.kieu === "mot" ? CF.gio || "" : H.kieu === "ds" ? (CF.gio || []).join(", ") : H.kieu === "gio" ? (CF.gio || []).join(", ") : "";
function xem() {
  if (!napXong) nap();
  const now = Date.now();
  return {
    gio: now, ds: HD.map((H) => {
      const CF = CFcua(H.id); if (!CF) return null;
      const t = trang(H, now), M = MAC[H.id] || {};
      if (EP_CHAY.has(H.id) && !(t && t.dang)) EP_CHAY.delete(H.id);
      return { id: H.id, ten: H.ten, kieu: H.kieu, bat: CF.bat !== false, gio: chuoiGio(H, CF), quay: CF.quay, hetNhan: CF.hetNhan,
        thu: H.kieu === "pq" ? null : Array.isArray(CF.thu) && CF.thu.length < 7 ? CF.thu.slice() : [0, 1, 2, 3, 4, 5, 6],
        thuDang: THU_DANG.has(H.id) ? 1 : 0, // phiên thử đang mở (bộ nhớ, không ghi file)
        so: H.so.map(([k, n, a, b, buoc]) => [k, n, a, b, +CF[k] || 0, buoc || 1]), mac: { gio: chuoiGio(H, M), quay: M.quay, hetNhan: M.hetNhan, so: H.so.map(([k]) => M[k]) },
        daSua: !!S[H.id], sua: S.sua[H.id] || null, cho: H.id === "phuQuy" && S.cho && S.cho.phuQuy ? S.cho.phuQuy : null, tt: t, ep: EP_CHAY.get(H.id) || null };
    }).filter(Boolean),
  };
}
// đọc + kiểm b thành giá trị lịch của H (ném lỗi 400 nếu sai)
function docB(H, CF, b) {
  const v = { bat: b.bat !== false && b.bat !== 0 && b.bat !== "0" };
  if (H.kieu === "mot") { const g = String(b.gio || "").trim(); if (!GV.hopLe(g)) loi(`${H.ten}: giờ phải dạng HH:MM, ví dụ 19:00. Sửa lại.`); v.gio = g; }
  if (H.kieu === "ds") {
    const L = [...new Set(String(b.gio || "").split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean))];
    if (!L.length || L.length > 24) loi(`${H.ten}: nhập 1–24 giờ dạng HH:MM, cách nhau dấu phẩy`);
    for (const g of L) if (!GV.hopLe(g)) loi(`${H.ten}: "${g}" không phải giờ HH:MM. Sửa lại.`);
    v.gio = L.sort();
  }
  if (H.kieu === "gio") {
    const L = [...new Set(String(b.gio || "").split(/[,;\s]+/).filter(Boolean).map((x) => x.trim()))];
    if (!L.length || L.length > 24) loi(`${H.ten}: nhập 1–24 giờ (số 0–23), cách nhau dấu phẩy`);
    const so = L.map((x) => { if (!/^\d{1,2}$/.test(x) || +x > 23) loi(`${H.ten}: "${x}" không phải giờ 0–23. Sửa lại.`); return +x; });
    v.gio = so.sort((a, c) => a - c);
  }
  if (H.kieu === "pq") {
    for (const k of ["quay", "hetNhan"]) { const g = String(b[k] || "").trim(); if (!GV.hopLe(g)) loi(`${H.ten}: giờ phải dạng HH:MM. Sửa lại.`); v[k] = g; }
  } else {
    const T = Array.isArray(b.thu) ? [...new Set(b.thu.map((x) => x | 0).filter((x) => x >= 0 && x <= 6))].sort() : [0, 1, 2, 3, 4, 5, 6];
    if (!T.length) loi(`${H.ten}: chọn ít nhất 1 ngày trong tuần. Muốn ngừng hẳn thì bỏ ô Bật.`);
    v.thu = T;
  }
  for (const [k, n, a, c, buoc] of H.so) {
    const b0 = b[k] == null ? CF[k] : b[k], x = buoc ? +(Math.round(+b0 / buoc) * buoc).toFixed(2) : Math.round(+b0); // thiếu ô (trang cũ chưa có ô mới): giữ số đang chạy
    if (!Number.isFinite(x) || x < a || x > c) loi(`${H.ten}: ${n.toLowerCase()} phải từ ${a} tới ${c}. Sửa lại.`);
    v[k] = x;
  }
  if (H.id === "phongHoa" && v.chuSoai >= v.danh) loi(`${H.ten}: Chủ soái phải ra trước khi hết giờ đánh (nhỏ hơn ${v.danh} phút)`);
  if (H.id === "tongKim") {
    // Nguyên soái: phe ít điểm ≤ phe kia < giờ đánh; 2 trận liền nhau (cả qua nửa đêm) cách ít nhất báo danh + đánh + giữ bảng kết quả — không thì giờ
    // trận sau tới khi trận trước chưa xong (tong-kim.js bỏ qua giờ đó)
    if (!(v.soai1 <= v.soai2 && v.soai2 < v.danh)) loi(`${H.ten}: phút Nguyên soái phải thỏa phe ít điểm ≤ phe kia < giờ đánh (${v.danh} phút)`);
    const can = v.baoDanh + v.danh + Math.ceil((+CF.giuKq || 120) / 60), P = v.gio.map(GV.phutCua).sort((a, c) => a - c);
    for (let i = 0; i < P.length; i++) { const sau = i + 1 < P.length ? P[i + 1] : P[0] + 1440; if (sau - P[i] < can) loi(`${H.ten}: 2 trận phải cách nhau ít nhất ${can} phút (báo danh + đánh + giữ bảng kết quả)`); }
  }
  if (H.id === "duaNgua") {
    // đua ngựa: 2 lượt liền nhau (cả qua nửa đêm) cách ít nhất báo danh + đua + 1 phút giữ kết quả — không thì giờ lượt sau tới khi lượt trước chưa xong (dua-ngua.js bỏ khung đó)
    const can = Math.ceil(v.baoDanh + v.dua + 1), P = v.gio.map(GV.phutCua).sort((a, c) => a - c);
    for (let i = 0; i < P.length; i++) { const sau = i + 1 < P.length ? P[i + 1] : P[0] + 1440; if (sau - P[i] < can) loi(`${H.ten}: 2 lượt phải cách nhau ít nhất ${can} phút (báo danh + đua + giữ kết quả)`); }
  }
  return v;
}
const moTa = (H, v) => [v.bat ? "bật" : "TẮT", H.kieu === "pq" ? `quay ${v.quay}, nhận tới ${v.hetNhan}` : `giờ ${Array.isArray(v.gio) ? v.gio.join(", ") : v.gio}`,
  v.thu && v.thu.length < 7 ? v.thu.map((d) => THU[d]).join(", ") : "", ...H.so.map(([k, n]) => `${n.toLowerCase()} ${v[k]}`)].filter(Boolean).join(" · ");
function sauKhiDoi() {
  try { require("./tra-cuu.js").lamMoi(); } catch {}
  try { WS().guiHet({ t: "lichHd" }); } catch {}
  try { WS().guiHet({ t: "phLich", l: MOD.phongHoa().lich() }); } catch {}
}
function luu(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  const CF = CFcua(H.id); if (!CF) loi("Hoạt động chưa nạp được. Thử lại sau.");
  const v = docB(H, CF, b);
  if (H.kieu === "pq") {
    // Phú Quý: bật / tắt ngay; giờ quay / hạn nhận đổi -> áp dụng từ ngày mai
    S.cho = S.cho || {};
    const doiGio = v.quay !== CF.quay || v.hetNhan !== CF.hetNhan;
    if (doiGio) S.cho.phuQuy = { quay: v.quay, hetNhan: v.hetNhan, tu: GV.sangNgay(GV.vn().ngay, 1) }; else delete S.cho.phuQuy;
    S.phuQuy = { ...(S.phuQuy || chup(H, CF)), bat: v.bat };
    ap(H, CF, { bat: v.bat });
  } else {
    S[H.id] = v; ap(H, CF, v);
  }
  S.sua[H.id] = { ai: qt.ten, luc: Date.now() }; ghi();
  NK().ghi("qt", qt.ten, null, `Lịch hoạt động — ${H.ten}: ${moTa(H, { ...v, thu: v.thu })}${H.kieu === "pq" && S.cho && S.cho.phuQuy ? " (giờ mới áp dụng từ ngày mai)" : ""}`);
  sauKhiDoi();
  return xem();
}
function macDinh(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  const CF = CFcua(H.id), M = MAC[H.id]; if (!CF || !M) loi("Hoạt động chưa nạp được. Thử lại sau.");
  if (H.kieu === "pq") {
    // Phú Quý: bật lại ngay; giờ quay / hạn nhận về mặc định từ ngày mai (như Lưu — đổi giữa ngày làm số đã chọn lệch đợt)
    S.cho = S.cho || {};
    if (M.quay !== CF.quay || M.hetNhan !== CF.hetNhan) S.cho.phuQuy = { quay: M.quay, hetNhan: M.hetNhan, tu: GV.sangNgay(GV.vn().ngay, 1) }; else delete S.cho.phuQuy;
    ap(H, CF, { bat: M.bat !== false });
    if (S.cho.phuQuy) S.phuQuy = { ...(S.phuQuy || chup(H, CF)), bat: M.bat !== false }; else delete S.phuQuy;
  } else {
    delete S[H.id]; if (S.cho) delete S.cho[H.id];
    ap(H, CF, { ...M, thu: M.thu || [0, 1, 2, 3, 4, 5, 6] });
  }
  S.sua[H.id] = { ai: qt.ten, luc: Date.now(), mac: 1 }; ghi();
  NK().ghi("qt", qt.ten, null, `Lịch hoạt động — ${H.ten}: về mặc định (${moTa(H, { ...M, thu: M.thu || [0, 1, 2, 3, 4, 5, 6] })})`);
  sauKhiDoi();
  return xem();
}
function quanTri(qt, b) {
  const viec = String(b.viec || "xem");
  if (viec === "xem") return xem();
  if (viec === "luu") return luu(qt, b);
  if (viec === "macDinh") return macDinh(qt, b);
  if (viec === "moThu") return moThu(qt, b);
  if (viec === "dongThu") return dongThu(qt, b);
  if (viec === "batNgay") return batNgay(qt, b);
  if (viec === "chiTiet") return chiTiet(qt, b);
  if (viec === "testLich") return testLich(qt, b);
  if (viec === "veLichCung") return veLichCung(qt, b);
  loi("Việc này không hợp lệ. Đừng bấm nữa.");
}

// ---------- mở thử (Huy lệnh 22:18 27/11/2026): phiên thử tách biệt — không đổi lịch, không thưởng, tới giờ thật tự cắt ----------
const THU_DANG = new Map(); // id -> { ai, luc } — chỉ trong bộ nhớ, máy chủ chạy lại là mất
const EP_CHAY = new Map(); // id -> { ai, luc } — lượt ép đang chạy của 5 hoạt động có pha (Bật ngay), chỉ trong bộ nhớ
const TEST_LOG = new Map(); // id -> { ai, luc, dat } — kết quả test lịch cứng gần nhất; chỉ bộ nhớ, bản bền là nhật ký quản trị
// cảnh báo khi lượt ép có thể ăn mất khung giờ theo lịch kế tiếp (lượt ép chạy chồng lên giờ đó)
function canhBao(H, CF) {
  const dur = H.id === "phongHoa" || H.id === "tongKim" ? (1 + CF.danh) * 60000 : H.id === "bossTg" ? CF.song * 60000 : H.id === "sanNhim" ? CF.phut * 60000
    : H.id === "pld" ? CF.capBo * 60000 : 0;
  if (!dur || dur <= 0) return "";
  const L = lanCua(H, CF, Date.now());
  if (L.toi && Date.now() + dur > L.toi) return `Lượt theo lịch lúc ${GV.vn(L.toi).hm} (giờ VN) có thể mất vì lượt ép chạy còn đang diễn ra.`;
  return "";
}
// Bật ngay (quản trị bấm nút ở F10 → Lịch hoạt động): hoạt động chạy THẬT ngay, có thưởng đầy đủ như lượt theo lịch, là lượt THÊM không đổi lịch
// thường. Cổng quyền tk.admin đã chặn ở api.js trước khi tới đây — không kiểm lại.
function batNgay(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  const M = MOD[H.id]();
  if (typeof M.batNgay !== "function") loi(`${H.ten}: chưa ép chạy ngay được.`);
  const CF = CFcua(H.id); if (!CF) loi("Hoạt động chưa nạp được. Thử lại sau.");
  if (CF.bat === false) loi(`${H.ten} đang tắt. Bật lên ở tab Lịch hoạt động rồi bấm Bật ngay.`);
  const r = M.batNgay(qt, b);
  if (["phongHoa", "bossTg", "sanNhim", "tongKim", "pld"].includes(H.id)) EP_CHAY.set(H.id, { ai: qt.ten, luc: Date.now() });
  NK().ghi("qt", qt.ten, null, `Điều khiển hoạt động — Bật ngay ${H.ten} (lượt thêm, không đổi lịch)`);
  sauKhiDoi();
  return { ...xem(), batOk: { id: H.id, ten: H.ten, canhBao: canhBao(H, CF) } };
}
// ===== CHI TIẾT TỪNG SỰ KIỆN + TEST LỊCH CỨNG (bổ sung 28/11/2026 — lệnh Huy "càng chi tiết càng tốt") =====
// Chỉ đọc dữ liệu thật từ cấu hình/module/nhật ký; testLich là kiểm tra khô — không đổi trạng thái game,
// không thưởng, không thông báo toàn server (không gọi sauKhiDoi). Nhật ký quản trị vẫn ghi test/sửa/về
// lịch cứng để quản trị xem lại. Khối này tự-contained: không sửa hàm cũ nào, không đụng module khác.
const DO = () => { try { return require("./do.js"); } catch { return null; } };
const tenVat = (k) => { try { const d = DO(); const it = d && d.NOI && d.NOI.BY && d.NOI.BY.get(k); return (it && it.n) || String(k); } catch { return String(k); } };
const tienFmt = (n) => Math.round(+n || 0).toLocaleString("vi-VN");
const fmtLuc = (t) => { const v = GV.vn(t); return `${v.hm} ngày ${v.ngay.slice(8, 10)}/${v.ngay.slice(5, 7)}`; };
const pct = (v) => `${String(Math.round(v * 1000) / 10).replace(".", ",")}%`;
const thuChuan = (t) => (!Array.isArray(t) || !t.length || t.length >= 7 ? "tat" : t.map(Number).sort((a, b) => a - b).join(","));
const TEN_THU = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
// Chênh lệch lịch đang chạy so với lịch cứng (chỉ giờ/ngày/quay/hết nhận — không so số khác, số khác do "Về mặc định" lo).
function khacLich(H, M, CF) {
  const ds = [];
  if (H.kieu !== "pq") { const gC = chuoiGio(H, M), gH = chuoiGio(H, CF); if (gC !== gH) ds.push({ khoa: "gio", cung: gC, hien: gH }); }
  if (H.kieu === "pq") {
    if ((M.quay || "") !== (CF.quay || "")) ds.push({ khoa: "quay", cung: M.quay || "", hien: CF.quay || "" });
    if ((M.hetNhan || "") !== (CF.hetNhan || "")) ds.push({ khoa: "hetNhan", cung: M.hetNhan || "", hien: CF.hetNhan || "" });
  }
  const tC = thuChuan(M.thu), tH = thuChuan(CF.thu);
  if (tC !== tH) ds.push({ khoa: "thu", cung: tC === "tat" ? "mọi ngày" : tC.split(",").map((i) => TEN_THU[+i]).join(", "), hien: tH === "tat" ? "mọi ngày" : tH.split(",").map((i) => TEN_THU[+i]).join(", ") });
  return ds;
}
// Luật / điều kiện / thưởng từng mốc — số liệu lấy thẳng từ CF + chú thích đầu module, không bịa.
function moTaChiTiet(H, CF) {
  const monDs = (L) => (Array.isArray(L) ? L.map((e) => Array.isArray(e) ? `${tenVat(e[0])} ×${e[1]}` : tenVat(e)).join(", ") : "");
  if (H.id === "phongHoa") {
    const T = CF.thuong || {}, R = CF.roi || {};
    return {
      luat: ["Báo danh rồi khai chiến: quân Tống từ 3 doanh trại đi theo 3 đường về thành; mỗi phút ra lính (Tiểu hiệu / Đội trưởng / Tiên phong), mỗi 10 phút thêm Chủ tướng, mỗi 5 phút 3 Công Thành Chiến Xa; gần cuối ra 10 Chủ soái và đóng báo danh.",
        "Thắng: hết giờ mà thành còn, hoặc hạ đủ 10 Chủ soái. Thua: 3 Tướng quân thủ thành tử trận, hoặc điểm thủ thành về 0 (mỗi chiến xa tới cổng trừ 1).",
        "Chết không mất gì, hồi sinh ở đại doanh. Quân bị hạ rơi bùa, nhặt là dùng ngay (hiệu lực 30 giây – 1 phút).",
        `3 đợt quân: Tiền quân / Trung quân / Đại quân — càng về cuối càng đông, càng nhanh; Chủ soái ra ở phút ${CF.chuSoai}, cao trào 6 phút cuối.`],
      dieuKien: [`Cấp ${CF.cap} trở lên.`, `Phí báo danh ${tienFmt(CF.phi)} lượng.`, `Báo danh ${CF.baoDanh} phút, đánh ${CF.danh} phút.`, `Báo trước ${CF.baoTruoc} phút; kết quả giữ ${CF.giuKq} phút sau khi xong.`],
      thuong: ["Kinh nghiệm giết quái trong trận (không tiền / đồ).",
        `Thắng và còn trong trận: thêm kinh nghiệm (tối đa ${T.nhan} lần) theo kinh nghiệm kiếm trong trận — từ ${tienFmt(T.tren)} thì +${tienFmt(T.toiDa)}, từ ${tienFmt(T.duoi)} thì +floor(tổng/100 nghìn) triệu; trần mỗi lần ${tienFmt(T.toiDa)}; mức cao nhất thêm ${T.ruongXanh} Bảo rương đồ xanh.`,
        ...((R.ds || []).map((e) => Array.isArray(e) ? `Hạ quân có ${pct(e[0])} rơi thêm 1 món trong: ${(Array.isArray(e[1]) ? e[1] : [e[1]]).map(tenVat).join(", ")}.` : null).filter(Boolean)),
        ...(R.xu ? [`${pct(R.xu[0])} người đánh nhiều nhất được ${R.xu[1]}–${R.xu[2]} Xu.`] : []),
        ...(CF.hiem && CF.hiem.length ? [`Rơi hiếm có thể có: ${monDs(CF.hiem)}.`] : [])],
    };
  }
  if (H.id === "bossTg") {
    return {
      luat: ["Boss xuất hiện ở bãi theo khung giờ; ai đánh đầu tiên là người phát hiện, mọi người cùng đánh.",
        "Sát thương chia theo % máu boss; boss có vòng độc theo % máu còn lại, miễn choáng.",
        `Boss sống ${CF.song} phút thì rời, không có thưởng.`],
      dieuKien: ["Không yêu cầu cấp/phí trong cấu hình.", `${CF.so} boss mỗi khung giờ.`, `Sống ${CF.song} phút.`],
      thuong: [`Kinh nghiệm ${tienFmt(CF.kn)} chia theo % sát thương (người tham gia tối thiểu ${tienFmt(CF.knIt)}).`,
        `Mọi người có sát thương: ${CF.thamGia} Bảo rương đồ xanh (chờ nhận).`,
        `${CF.xuTl}% người tham gia +1 Xu.`,
        ...((CF.hang || []).map((h) => { const ms = `Hạng ${h.den}: ${monDs(h.mon)}${h.mot ? `, hoặc 1 trong: ${monDs(h.mot)}` : ""}`; return h.hiem ? `${ms} + 1 lượt bốc rơi hiếm.` : `${ms}.`; })),
        `Kích sát: +${tienFmt(CF.kich.kn)} kinh nghiệm${CF.kich.hiem ? " + 1 lượt bốc rơi hiếm" : ""}${CF.kich.ma ? " + 1 Mã bài danh mã" : ""}.`,
        ...(CF.hiem && CF.hiem.length ? [`Bảng rơi hiếm: ${monDs(CF.hiem)}.`] : [])],
    };
  }
  if (H.id === "sanNhim") {
    const soMap = CF.so && typeof CF.so === "object" ? Object.entries(CF.so) : [];
    const tong = soMap.reduce((s, [, n]) => s + (+n || 0), 0);
    return {
      luat: [`Mỗi đợt ${CF.phut} phút, ${tong} con Nhím béo phì (máu ${tienFmt(CF.mau)}) xuất hiện ở chỗ ngẫu nhiên ngoài khu an toàn (${soMap.map(([bai, n]) => `bãi ${bai}: ${n} con`).join(", ")}).`,
        "Nhím đứng yên, không đánh trả, cấp nào cũng đánh được. Ai đánh trúng đầu tiên là người phát hiện; mọi người cùng đánh, ai kết liễu thì bắt được.",
        `Mỗi nhân vật tối đa ${CF.ngay} con/ngày.`],
      dieuKien: [`Nhím cấp ${CF.lv}.`, `Tối đa ${CF.ngay} con/ngày/người.`, "Không yêu cầu phí."],
      thuong: [`Mỗi con: ${tienFmt(CF.kn)} kinh nghiệm + đồ (bảng rơi).`,
        `Người phát hiện: +${tienFmt(CF.phatKn)} kinh nghiệm, ${CF.phatXu}% +1 Xu.`,
        `Người tham gia: +${tienFmt(CF.thamKn)} kinh nghiệm, ${CF.thamXu}% +1 Xu.`,
        `Rơi thường: ${monDs(CF.mon)}.`,
        `Rơi hiếm: ${monDs(CF.hiem)}.`],
    };
  }
  if (H.id === "ruongTb") {
    return {
      luat: [`Mỗi lượt ra ${CF.so} rương ở các bãi (chỉ bãi người đủ cấp vào được; cấp vào bãi không vượt cấp cao nhất đang chơi, sàn ${CF.capMo}).`,
        `Rương tồn tại ${CF.song} phút; mở rương nhận 1 thưởng bốc ngẫu nhiên. Mở hết thì đợi lượt sau.`],
      dieuKien: [`Cấp mở rương theo cấp vào bãi (sàn ${CF.capMo}).`, "Không yêu cầu phí."],
      thuong: ["Mỗi rương bốc 1 trong bảng sau (tỉ lệ theo trọng số):",
        ...((CF.thuong || []).map((e) => { const [loai, gt, ts] = e; const tl = `${String(ts).replace(".", ",")}%`; if (loai === "kn") return `+${tienFmt(gt)} kinh nghiệm (${tl}).`; if (loai === "xu") return `+${gt} Xu (${tl}).`; return `${tenVat(gt)} ×1 (${tl}).`; }))],
    };
  }
  if (H.id === "pld") {
    return {
      luat: ["Thuyền chạy mỗi giờ chẵn: báo danh ở 3 bến, phút 10 thuyền chạy; phút 25/30/35 ra Thủy tặc đầu lĩnh; phút 39 cập bờ Bắc.",
        "Trên thuyền đánh Thủy tặc + đầu lĩnh của riêng mình; chết trên thuyền thì lên bờ Bắc luôn.",
        `Bờ Bắc: kinh nghiệm ×${String(CF.bacKinhNghiem).replace(".", ",")}; về bờ Nam ${tienFmt(CF.veNamGia)} lượng (mở lại Thổ Địa Phù).`],
      dieuKien: ["Lên thuyền phải có môn phái.",
        `Vé: 1 ${tenVat(CF.lenhBai)} hoặc đúng ${CF.matDoCan} ${tenVat(CF.matDo)}.`,
        `Mỗi thuyền tối đa ${CF.toiDa} người.`,
        "Trên thuyền không dùng Thổ Địa Phù."],
      thuong: [`Hạ đầu lĩnh: +${tienFmt(CF.thuongDauLinh)} kinh nghiệm.`,
        `Đánh quái bờ Bắc: kinh nghiệm ×${String(CF.bacKinhNghiem).replace(".", ",")}.`,
        "Cống hiến bang hội mỗi chuyến cập bờ Bắc.",
        `Về bờ Nam: ${tienFmt(CF.veNamGia)} lượng.`],
    };
  }
  if (H.id === "phuQuy") {
    return {
      luat: [`Mua hộp Phú quý cẩm hạp ở Thần Tài (Biện Kinh, bãi ${CF.baiNpc}) giá ${CF.gia} Xu/hộp; chuột phải hộp ở thôn/thành, chọn số ${CF.soMin}–${CF.soMax}.`,
        `Chọn số trước ${CF.quay} mỗi ngày thuộc đợt hôm nay; sau giờ quay thuộc đợt ngày mai.`,
        `Máy chủ bốc ${CF.soTrung} số: ${CF.soThuong} số thường + 1 số đặc biệt; nhận thưởng ở Thần Tài tới ${CF.hetNhan} hôm sau.`],
      dieuKien: [`Cấp ≥ ${CF.cap}.`, `Tối đa ${CF.toiDa} hộp/đợt/người.`, "Chọn trùng số: mỗi lần trúng tính 1."],
      thuong: [`Mỗi hộp lúc chọn số: +${tienFmt(CF.kn)} kinh nghiệm.`,
        `Trúng số thường: +${tienFmt(CF.thuong.kn)} kinh nghiệm + ${monDs(CF.thuong.mon)} (tối đa ${CF.thuong.toiDa}/đợt).`,
        `Trúng số đặc biệt: +${tienFmt(CF.dacBiet.kn)} kinh nghiệm + ${monDs(CF.dacBiet.mon)} (tối đa ${CF.dacBiet.toiDa}/đợt).`],
    };
  }
  if (H.id === "tongKim") {
    const T = CF.thuong || {};
    return {
      luat: ["Hai phe Tống – Kim đánh nhau ở chiến trường 380: hạ địch/tướng/binh +điểm; liên trảm 3 mạng +150 điểm.",
        "Nguyên Soái ra ở phút 15 (phe ít điểm) và phút 20 (phe kia); hạ Nguyên Soái địch thì thắng ngay, không thì xét điểm — hòa: Tống thắng.",
        "Báo danh ở Điểm báo danh (Mộ binh quan), vào hậu doanh chờ khai chiến; trọng thương không mất gì, 8 giây sau trở lại hậu doanh.",
        "Trận cuối ngày thứ 3/5/7 là Đêm Rực Rỡ: điểm + kinh nghiệm ×2."],
      dieuKien: [`Cấp ≥ ${CF.cap}.`, `Phí báo danh ${tienFmt(CF.phi)} lượng/trận.`, `Báo danh ${CF.baoDanh} phút, đánh ${CF.danh} phút; vào muộn tới phút ${CF.vaoMuon} (mở vào tự do thì vào suốt trận).`, `Dàn 130 bot thật của máy chủ vào trận cùng người chơi (không còn bot giả). Phiên thử: đánh 5 phút, thưởng như trận thật.`],
      thuong: [`Điểm Tống Kim = điểm trận + ${tienFmt(T.thang)} nếu thắng / +${tienFmt(T.thua)} nếu thua (từ ${T.diemMin} điểm trận).`,
        `+Nhạc Vương Hồn Thạch (${tenVat(T.htMon)}): thắng +${(T.ht || [])[0] || 0} / thua +${(T.ht || [])[1] || 0}, từ mốc ${tienFmt(T.htMoc)} điểm +${T.htThem}, người đánh Nguyên Soái địch nhiều nhất +${T.htSoai}; top 3 mỗi phe +1.`,
        `+kinh nghiệm theo điểm trận × hệ số cấp × ${String(T.knHs).replace(".", ",")} (tối đa ${tienFmt(T.knToiDa)}).`,
        `Đủ ${tienFmt(T.hcDiem)} điểm: +1 Huân công bài (${tenVat(T.hcMon)}), tối đa ${T.hcNgay}/ngày.`],
    };
  }
  return { luat: [], dieuKien: [], thuong: [] };
}
// Số người đang tham gia lúc này (chỉ khi module phơi được; không phơi được thì null — không đoán).
function thamGia(H) {
  try {
    const M = MOD[H.id]();
    if (H.id === "phongHoa") { const D = M._thu && M._thu.D; return D ? { n: D.trong.size, chu: "người đang trong trận lúc này" } : null; }
    if (H.id === "bossTg") { const ds = (M.dsTT ? M.dsTT("") : []) || []; if (!ds.length) return null; let n = 0; for (const b of ds) n += b.dmg ? b.dmg.size : 0; return { n, chu: "người đang đánh boss lúc này" }; }
    if (H.id === "tongKim") { const L = M.lich ? M.lich(Date.now()) : null; return L && L.pha ? { n: L.soNguoi || 0, chu: "người đã báo danh lúc này" } : null; }
    if (H.id === "phuQuy") { const x = M.quanTri ? M.quanTri({}) : null; if (!x || !x.dotCu) return null; const tong = x.tong && x.tong[x.dotCu]; return tong == null ? null : { n: tong, chu: "lượt chọn số cả máy chủ của đợt đang chờ" }; }
  } catch { /* không phơi được thì bỏ qua */ }
  return null;
}
// Lịch sử 7 ngày gần đây từ nhật ký: lượt ép chạy (ai bấm, giờ nào) + kết quả đã ghi + sửa lịch + test.
function lichSu(H) {
  const out = { ep: [], ketQua: [], suaLich: [], test: [] };
  let days = [];
  try { days = NK().ngays().slice(0, 7); } catch { days = []; }
  if (!days.length) { try { days = [NK().ngayVN(Date.now())]; } catch { days = []; } }
  const lay = (loai, q, n) => {
    const ds = [];
    for (const d of days) { try { const r = NK().doc({ ngay: d, loai, q, n }); for (const o of r.ds || []) ds.push(o); } catch { /* ngày chưa có nhật ký */ } }
    ds.sort((a, b) => b.t - a.t);
    return ds.slice(0, n).map((o) => ({ t: o.t, tk: o.tk || null, nv: o.nv || null, m: String(o.m || "").slice(0, 220) }));
  };
  out.ep = lay(["qt"], `Bật ngay ${H.ten}`, 8);
  out.ketQua = lay(["hd", "hiem", "xu"], H.ten, 8);
  out.suaLich = lay(["qt"], `Lịch hoạt động — ${H.ten}`, 5);
  out.test = lay(["qt"], `Test lịch cứng ${H.ten}`, 5);
  return out;
}
// Chi tiết đầy đủ một sự kiện (lười tải khi quản trị bấm Chi tiết).
function chiTiet(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  const CF = CFcua(H.id); if (!CF) loi("Hoạt động chưa nạp được. Thử lại sau.");
  const M = MAC[H.id] || {};
  const chi = moTaChiTiet(H, CF);
  const t = trang(H, Date.now());
  const soCung = H.so.map(([k]) => M[k]), soHien = H.so.map(([k]) => CF[k]);
  return {
    id: H.id, ten: H.ten, kieu: H.kieu, bat: CF.bat !== false, dai: daiCua(H, CF),
    lichCung: { gio: chuoiGio(H, M), quay: M.quay, hetNhan: M.hetNhan, thu: thuChuan(M.thu) === "tat" ? null : M.thu, so: soCung },
    lichHien: { gio: chuoiGio(H, CF), quay: CF.quay, hetNhan: CF.hetNhan, thu: thuChuan(CF.thu) === "tat" ? null : CF.thu, so: soHien },
    khac: khacLich(H, M, CF),
    luat: chi.luat, dieuKien: chi.dieuKien, thuong: chi.thuong,
    tt: t, ep: EP_CHAY.get(H.id) || null, sua: S.sua[H.id] || null, thamGia: thamGia(H),
    lichSu: lichSu(H), testGanNhat: TEST_LOG.get(H.id) || null,
  };
}
// Test lịch cứng: KIỂM TRA KHÔ — không đổi trạng thái, không thưởng, không thông báo (không sauKhiDoi).
// Chỉ ghi nhật ký quản trị + nhớ kết quả gần nhất để xem lại.
function testLich(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  const CF = CFcua(H.id); if (!CF) loi("Hoạt động chưa nạp được. Thử lại sau.");
  const M = MAC[H.id] || {};
  const now = Date.now();
  const CFcung = { ...CF, gio: sao(M.gio !== undefined ? M.gio : CF.gio), thu: Array.isArray(M.thu) ? M.thu.slice() : M.thu };
  if (H.kieu === "pq") { CFcung.quay = M.quay || CF.quay; CFcung.hetNhan = M.hetNhan || CF.hetNhan; }
  const Lcung = lanCua(H, CFcung, now), Lhien = lanCua(H, CF, now);
  const kiem = [];
  let hopLe = true, lyDo = "";
  try { docB(H, CF, { bat: CF.bat !== false, gio: chuoiGio(H, M), thu: M.thu, quay: M.quay, hetNhan: M.hetNhan }); } catch (e) { hopLe = false; lyDo = e.message || "Lịch cứng không hợp lệ."; }
  kiem.push({ ok: hopLe, ten: "Lịch cứng hợp lệ (giờ đúng dạng, đủ khoảng cách giữa các lượt)", chiTiet: hopLe ? "Đạt." : lyDo });
  kiem.push({ ok: !!Lcung.toi, ten: "Tính được lượt kế tiếp từ lịch cứng", chiTiet: Lcung.toi ? `Lượt kế tiếp: ${fmtLuc(Lcung.toi)}.` : "Không có lượt nào trong 8 ngày tới — xem lại ngày trong tuần của lịch cứng." });
  const tat = CF.bat === false;
  kiem.push({ ok: !tat, ten: "Hoạt động đang bật (cờ Bật)", chiTiet: tat ? "Đang TẮT — lượt theo lịch sẽ không chạy cho tới khi bật lại ở tab Lịch hoạt động." : "Đang bật." });
  let napDuoc = true; try { const Mm = MOD[H.id](); if (!Mm || typeof Mm !== "object") napDuoc = false; } catch { napDuoc = false; }
  kiem.push({ ok: napDuoc, ten: "Module hoạt động nạp được, đọc được cấu hình", chiTiet: napDuoc ? "Đạt." : "Không nạp được module — kiểm tra log máy chủ." });
  const thuCung = thuChuan(M.thu);
  if (thuCung !== "tat") { const nghi = TEN_THU.filter((_, i) => !thuCung.split(",").includes(String(i))); kiem.push({ ok: true, ten: "Ngày nghỉ trong lịch cứng", chiTiet: `Nghỉ: ${nghi.join(", ")}.` }); }
  const dat = kiem.every((k) => k.ok);
  const kq = { id: H.id, ten: H.ten, luc: now, ai: qt.ten, dat, kiem, toiCung: Lcung.toi || 0, toiHien: Lhien.toi || 0, dangCung: !!Lcung.dang, khac: khacLich(H, M, CF) };
  TEST_LOG.set(H.id, { ai: qt.ten, luc: now, dat });
  NK().ghi("qt", qt.ten, null, `Test lịch cứng ${H.ten}: ${dat ? "ĐẠT" : "CHƯA ĐẠT"} — lượt kế tiếp theo lịch cứng ${Lcung.toi ? fmtLuc(Lcung.toi) : "không có"} (kiểm tra khô, không đổi trạng thái)`);
  return { ...xem(), testOk: kq };
}
// Về lịch cứng: chỉ trả giờ/ngày/quay/hết-nhận về đúng giá trị cố định trong code; các số khác giữ nguyên, không ép chạy.
function veLichCung(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  const CF = CFcua(H.id); if (!CF) loi("Hoạt động chưa nạp được. Thử lại sau.");
  const M = MAC[H.id] || {};
  if (H.kieu !== "pq" && M.gio === undefined) loi("Không có lịch cứng cho hoạt động này.");
  const truoc = JSON.stringify(khacLich(H, M, CF));
  let doi = false;
  if (H.kieu === "pq") {
    const cho = (S.cho && S.cho.phuQuy) || null;
    const dangCho = cho && (cho.quay !== CF.quay || cho.hetNhan !== CF.hetNhan);
    if (M.quay !== CF.quay || M.hetNhan !== CF.hetNhan) { S.cho = S.cho || {}; S.cho.phuQuy = { quay: M.quay, hetNhan: M.hetNhan, tu: GV.sangNgay(GV.vn().ngay, 1) }; doi = true; }
    else if (dangCho) { delete S.cho.phuQuy; doi = true; }
  } else {
    const v = { ...(S[H.id] || chup(H, CF)), gio: sao(M.gio), thu: Array.isArray(M.thu) ? M.thu.slice() : M.thu };
    S[H.id] = v;
    ap(H, CF, v);
    // So sánh đã chuẩn hóa: ap()/docB chuẩn hóa gio kiểu "ds" thành mảng đã sắp, còn MAC chụp lúc đầu có thể là chuỗi;
    // ap() cũng bỏ khóa thu khi đủ 7 ngày (nghĩa là mọi ngày) — cả hai đều phải coi là bằng nhau.
    const chuanLich = (o) => {
      const c = { ...(o || {}) };
      if (H.kieu === "ds") c.gio = Array.isArray(c.gio) ? [...new Set(c.gio)].sort() : [...new Set(String(c.gio || "").split(/[,;\s]+/).filter(Boolean))].sort();
      if (H.kieu === "mot" && Array.isArray(c.gio)) c.gio = c.gio[0];
      if (thuChuan(c.thu) === "tat") delete c.thu;
      return c;
    };
    if (JSON.stringify(chuanLich(chup(H, CF))) === JSON.stringify(chuanLich(M))) delete S[H.id];
    doi = JSON.stringify(khacLich(H, M, CF)) !== truoc;
  }
  if (doi) {
    S.sua[H.id] = { ai: qt.ten, luc: Date.now(), cung: 1 };
    ghi(); // bền như luu() — sauKhiDoi() chỉ broadcast, không ghi tệp
    NK().ghi("qt", qt.ten, null, `Lịch hoạt động — ${H.ten}: về lịch cứng (giờ ${chuoiGio(H, M)})`);
    sauKhiDoi();
  }
  return { ...xem(), cungOk: { id: H.id, ten: H.ten, doi } };
}
function moThu(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  const M = MOD[H.id]();
  if (typeof M.moThu !== "function") loi(`${H.ten}: không mở thử được qua lịch — ${H.id === "pld" ? "Phong Lăng Độ mở thử bằng chuyến riêng (nút Mở thử lên thuyền ngay)." : "xem THIET-KE.md để biết phương án thay thế."}`);
  const r = M.moThu(qt, b);
  // Chỉ ghi phiên thử đang mở khi module có đóng thử (Phú Quý là quay xem trước không trạng thái — không ghi, khỏi kẹt cờ "Đang mở thử").
  if (typeof M.dongThu === "function") THU_DANG.set(H.id, { ai: qt.ten, luc: Date.now() });
  NK().ghi("qt", qt.ten, null, `Lịch hoạt động — Mở thử ${H.ten} (phiên thử 5 phút, thưởng như trận thật; tới giờ thật tự cắt)`);
  return { ...xem(), thuOk: { id: H.id, ten: H.ten, r: r == null ? null : r } };
}
function dongThu(qt, b) {
  if (!napXong) nap();
  const H = BY.get(String(b.id || "")); if (!H) loi("Không có hoạt động này. Kiểm tra lại.");
  if (!THU_DANG.has(H.id)) loi(`${H.ten}: không có phiên thử nào đang mở.`);
  const M = MOD[H.id]();
  if (typeof M.dongThu !== "function") loi(`${H.ten}: phiên thử tự kết thúc, không cần đóng.`);
  // Đóng thử lũy tiến (Huy 29/11/2026): module báo "không còn phiên" (phiên đã tự kết thúc, phòng đã mất) thì vẫn xóa cờ và thành công; lỗi thật khác vẫn ném lên, cờ giữ nguyên.
  let r;
  try { r = M.dongThu(qt, b); } catch (e) { if (e && typeof e.message === "string" && /^Không có phiên thử/.test(e.message)) r = { dong: 0, daHet: 1 }; else throw e; }
  THU_DANG.delete(H.id);
  NK().ghi("qt", qt.ten, null, `Lịch hoạt động — Đóng thử ${H.ten}`);
  return { ...xem(), thuOk: { id: H.id, ten: H.ten, dong: 1, r: r == null ? null : r } };
}

module.exports = { chung, cuaToi, quanTri, nap, HD };
