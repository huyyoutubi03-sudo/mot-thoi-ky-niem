// Ráp lớp làm đẹp của giám đốc (lop-hieu-ung.js, nguyên văn không sửa) vào bản chép 24/12/2026.
// Vẽ CHỒNG lên hiệu ứng gốc: hiệu ứng gốc đạn/vận công vẽ ở vcDraw (world.js) trước,
// lớp này vẽ ngay sau vcDraw trong cùng hệ toạ độ world px (ctx đã translate(-cam)),
// trước nhãn tên/chữ sát thương nên không phủ nhãn. Không đổi lối chơi/sát thương.
// Đợt 1: Thiếu Lâm + Đường Môn (43 chiêu); đợt 2 (24/12 tối): 8 phái còn lại, đủ 205/205.
// Kiểu mới ở lop-hieu-ung-mo-rong.js (file riêng): bang/set/doc/songAm/kiemKhi/phong.
// ?lop=none tắt lớp này để đo nền/so sánh.
import "./lop-hieu-ung.js"; // IIFE đặt window.LopHieuUng, API ra(kieu,x,y,tx,ty,he,lon) + ve(ctx,dt)->[dx,dy] rung
import "./lop-hieu-ung-mo-rong.js"; // window.LopHieuUngMoRong, cùng API, kiểu bang/set/doc/songAm/kiemKhi/phong
import { cauHinhXemChieu } from "./xem-chieu.js"; // phím F8: xem từng chiêu
import { PHAI_GOC, gheNhanPhai, veChieuGoc } from "./chieu-goc.js"; // Thiếu Lâm + Cái Bang: hình gốc + lớp điện ảnh
import { pixelTheoTen, raPixel, vePixel, soPixel, raCham } from "./pixel-chieu.js"; // PixelFX theo tên chiêu
import { lopMem } from "./lop-mem.js"; // làm mềm: tán sáng + vệt đuôi
import { raDauAn, veDauAn, veDan, soDangVe } from "./dau-an-phai.js"; // hình theo tên chiêu, màu + ấn theo phái
import { taoPixelFx, pixelSheetCua, PIXEL_BAT } from "./pixelfx-rap.js"; // PixelFX that MIT, Duong Mon truoc, du 205 chieu

// Bảng gán kiểu theo tên chiêu + vũ khí phái: rong (rồng khí), muaTen (mưa ám khí/tên),
// chem (côn/đao/quyền ảnh), no (bẫy/nổ/cột lửa), ho (hộ thể/bổ trợ/vòng sáng).
export const GAN_KIEU = {
  // Thiếu Lâm (Kim, series 0) — 20 chiêu
  4: "chem",   // Thiếu Lâm côn pháp
  6: "chem",   // Thiếu Lâm đao pháp
  8: "chem",   // Thiếu Lâm quyền pháp
  10: "chem",  // Kim Cang Phục Ma (côn/đao)
  14: "rong",  // Hàng Long Bất Vũ
  15: "ho",    // Bất động Minh Vương
  16: "ho",    // La Hán Trận (vòng sáng)
  20: "no",    // Sư Tử Hống (sóng nổ)
  11: "chem",  // Hoành Tảo Lục Hợp (côn quét)
  19: "no",    // Ma Ha Vô Lượng (vùng nổ)
  271: "rong", // Long Trảo Hổ Trảo
  21: "ho",    // Dịch Cân kinh
  273: "ho",   // Như Lai Thiên Diệp
  318: "chem", // Đạt Ma Độ Giang
  319: "chem", // Hoành Tảo Thiên Quân
  321: "chem", // Vô Tướng Trảm
  709: "ho",   // Đại Thừa Như Lai Chú (120, lon)
  1055: "no",  // Đại Lực Kim Cang Chưởng (150, lon, chưởng nổ)
  1056: "chem",// Vi Đà Hiến Xử (150, lon, xử/côn)
  1057: "no",  // Tam Giới Quy Thiền (150, lon, vùng nổ)
  // Đường Môn (Mộc, series 1) — 23 chiêu
  43: "muaTen",  // Đường Môn ám khí
  45: "no",      // Tích Lịch đơn (bẫy nổ)
  347: "no",     // Địa Diệm Hỏa
  303: "muaTen", // Độc Thích Cốt
  47: "muaTen",  // Đoạt Hồn Tiêu
  50: "muaTen",  // Truy Tâm Tiễn
  54: "muaTen",  // Mạn Thiên Hoa Vũ
  343: "muaTen", // Xuyên Tâm Thích
  345: "muaTen", // Hàn Băng Thích
  349: "no",     // Lôi Kích Thuật
  48: "ho",      // Tâm Nhãn
  58: "muaTen",  // Thiên La Địa Võng
  249: "muaTen", // Tiểu Lý Phi Đao
  341: "muaTen", // Tán Hoa Tiêu
  302: "muaTen", // Bạo Vũ Lê Hoa
  339: "chem",   // Nhiếp Hồn Nguyệt ảnh (đao ảnh)
  342: "muaTen", // Cửu Cung Phi Tinh
  351: "no",     // Loạn Hoàn Kích
  710: "ho",     // Mê ảnh Tung (120, lon)
  1069: "muaTen",// Vô ảnh Xuyên (150, lon)
  1070: "chem",  // Thiết Liên Tứ Sát (150, lon)
  1071: "no",    // Càn Khôn Nhất Trịch (150, lon)
  1110: "no",    // Tích Lịch Loạn Hoàn Kích (150, lon)
  // Thiên Vương (Kim, series 0) — 23 chiêu; khác Thiếu Lâm: thương/chùy chem + set Kinh Lôi, ít rong
  23: "chem", 24: "chem", 26: "no", 29: "chem", 30: "chem", 34: "set", 33: "ho",
  31: "chem", 35: "chem", 37: "phong", 40: "chem", 42: "ho", 32: "chem", 36: "ho",
  41: "no", 324: "rong", 322: "chem", 323: "chem", 325: "phong", 708: "ho",
  1058: "chem", 1059: "no", 1060: "chem",
  // Ngũ Độc (Mộc, series 1) — 23 chiêu; khác Đường Môn muaTen: doc là chính
  60: "chem", 62: "doc", 63: "doc", 65: "chem", 67: "set", 66: "ho", 70: "no",
  64: "bang", 68: "doc", 69: "doc", 384: "doc", 73: "doc", 356: "doc", 72: "doc",
  71: "no", 74: "songAm", 75: "ho", 353: "doc", 355: "chem", 390: "doc", 711: "ho",
  1066: "doc", 1067: "doc",
  // Nga My (Thủy, series 2) — 21 chiêu; kiếm khí + hồi phục ho + songAm phạn xướng
  77: "kiemKhi", 79: "chem", 80: "bang", 85: "kiemKhi", 93: "ho", 82: "no", 89: "ho",
  385: "kiemKhi", 86: "ho", 92: "ho", 88: "kiemKhi", 91: "ho", 252: "ho", 282: "songAm",
  328: "bang", 332: "ho", 380: "bang", 712: "ho", 1061: "kiemKhi", 1062: "bang", 1114: "ho",
  // Thúy Yên (Thủy, series 2) — 17 chiêu; khác Nga My: bang là chính + song đao chem
  95: "chem", 97: "chem", 99: "bang", 102: "phong", 269: "ho", 105: "bang", 113: "bang",
  100: "bang", 109: "bang", 108: "no", 111: "bang", 114: "bang", 336: "bang", 337: "bang",
  713: "ho", 1063: "bang", 1065: "bang",
  // Cái Bang (Hỏa, series 3) — 17 chiêu; rong Giáng Long + bổng chem
  115: "chem", 116: "chem", 119: "chem", 122: "chem", 129: "ho", 124: "chem", 274: "rong",
  277: "ho", 125: "chem", 128: "rong", 130: "ho", 360: "ho", 357: "rong", 359: "no",
  714: "ho", 1073: "rong", 1074: "chem",
  // Thiên Nhẫn (Hỏa, series 3) — 20 chiêu; khác Cái Bang: no lửa sen + songAm ma âm
  131: "chem", 132: "chem", 135: "chem", 136: "no", 145: "no", 137: "ho", 138: "no",
  140: "ho", 141: "chem", 364: "ho", 143: "ho", 142: "chem", 148: "no", 150: "ho",
  361: "chem", 362: "no", 391: "songAm", 715: "songAm", 1075: "no", 1076: "no",
  // Võ Đang (Thổ, series 4) — 17 chiêu; kiemKhi là chính + ho thái cực
  151: "kiemKhi", 152: "chem", 153: "set", 155: "kiemKhi", 159: "ho", 158: "kiemKhi",
  164: "kiemKhi", 160: "ho", 157: "ho", 165: "kiemKhi", 166: "ho", 267: "kiemKhi",
  365: "no", 368: "kiemKhi", 716: "ho", 1078: "ho", 1079: "kiemKhi",
  // Côn Lôn (Thổ, series 4) — 24 chiêu; khác Võ Đang: set lôi + phong là chính, phù ho
  167: "chem", 168: "kiemKhi", 169: "phong", 171: "ho", 179: "set", 392: "ho", 174: "ho",
  172: "set", 173: "ho", 178: "ho", 393: "ho", 175: "bang", 181: "ho", 90: "ho",
  176: "set", 182: "set", 275: "bang", 630: "ho", 372: "phong", 375: "set", 394: "ho",
  717: "ho", 1080: "phong", 1081: "set",
};
const LOP_CU = (() => { try { return new URLSearchParams(location.search).get("lopcu") === "1"; } catch { return false; } })(); // ?lopcu=1 bật lại vòng tròn cũ
const KIEU_MO_RONG = new Set(["bang", "set", "doc", "songAm", "kiemKhi", "phong"]);
const PHAI_HE = { shaolin: 0, tianwang: 0, tangmen: 1, wudu: 1, emei: 2, cuiyan: 2, gaibang: 3, tianren: 3, wudang: 4, kunlun: 4 };
const BAT = (() => { try { return new URLSearchParams(location.search).get("lop") !== "none"; } catch { return true; } })();

export function installLopHieuUng(World) {
  const P = World.prototype;
  if (P._lopInstalled) return; P._lopInstalled = true;
  const st = (w) => w._lop || (w._lop = { cast: 0, skip: 0, active: [], cam: null, vw: 0, vh: 0, lastVe: 0, rung: [0, 0], pixel: taoPixelFx() });
  const phaiCua = (w, id) => {
    if (!w._lopMap) {
      w._lopMap = new Map();
      for (const f of (w.P.factions || [])) if (f.key in PHAI_HE) for (const sid of (f.skills || [])) w._lopMap.set(+sid, f.key);
    }
    return w._lopMap.get(+id);
  };  // hình gốc: Thiếu Lâm, Cái Bang, và mọi chiêu tên không khớp PixelFX (giám đốc giao tự quyết 25/12). Khiên / bùa giữ hình vẽ.
  const _gocCache = new Map(); // laGoc bi goi moi dan moi khung: cache theo id, tranh regex pixelTheoTen lap
  const laGoc = (w, id) => {
    const k = +id; if (_gocCache.has(k)) return _gocCache.get(k);
    let r = false;
    if (PHAI_GOC.size && GAN_KIEU[k] !== "ho") {
      if (PHAI_GOC.has(phaiCua(w, id))) r = true;
      else { const sd = w.skDef ? w.skDef(id) : null; const vc = w.P.vc && w.P.vc.sk(id);
        r = !!sd && !!vc && vc.mis != null && !pixelTheoTen(sd.n || sd.name); }
    }
    _gocCache.set(k, r); return r;
  };
  const nguon = (w, id) => (laGoc(w, id) ? "goc:" + (phaiCua(w, id) || "") : "moi");

  function ra(w, id, x, y, tx, ty, own) {
    if (!BAT || !window.LopHieuUng) return;
    const kieu = GAN_KIEU[+id]; if (!kieu) return; // đủ 205 chiêu 10 phái
    const s = w.skDef ? w.skDef(id) : null; if (!s) return;
    const a = st(w), now = performance.now();
    a.active = a.active.filter((t) => now - t < 1200);
    const crowd = (w.others ? w.others.size : 0) + (w.mobs ? w.mobs.length : 0);
    // giới hạn đông/200 bot: trần hiệu ứng đồng thời co theo đám đông, chiêu mình luôn qua
    const tran = crowd > 120 ? 8 : crowd > 60 ? 14 : 24;
    if (!own && a.active.length >= tran) { a.skip++; return; }
    // chỉ gần camera (cam khung vẽ gần nhất), lề 260px; chiêu mình luôn qua
    if (!own && a.cam && (x < a.cam.x - 260 || x > a.cam.x + a.vw + 260 || y < a.cam.y - 260 || y > a.cam.y + a.vh + 320)) { a.skip++; return; }
    const he = s.series >= 0 && s.series <= 4 ? s.series : PHAI_HE[phaiCua(w, id)] ?? 0;
    const lon = (s.req || 0) >= 120;
    if (tx == null || ty == null) { tx = x + 120; ty = y + 30; }
    if (kieu === "ho") { tx = x; ty = y; }
    // PixelFX that la lop chinh du 205 chieu; lop cu chi giu kieu rong (rong khi) de khong roi/che nhau
    if (LOP_CU) a.pixel.ra(pixelSheetCua(id, phaiCua(w, id), kieu), kieu === "ho" ? x : tx, kieu === "ho" ? y : ty, lon, own, crowd, { req: s.req || 0, he, cx: x, cy: y });
    if (LOP_CU && kieu === "rong") window.LopHieuUng.ra(kieu, x, y, tx, ty, he, lon);
    // CHỈ ĐỌC số gốc để vẽ cho khớp: tầm chiêu (điểm nổ không vượt tầm) và vùng trúng của đạn (cỡ hình)
    let vx = tx, vy = ty, vung = 0;
    try { const R = w.skRange(id, w.skLv(id) || 20), d = Math.hypot(tx - x, (ty - y) * 2); if (kieu !== "ho" && R > 0 && d > R) { vx = x + (tx - x) * R / d; vy = y + (ty - y) * R / d; } } catch { /* hình phụ */ }
    try { let k = w.P.vc.sk(id); for (let i = 0; k && !k.mis && k.kid && i < 3; i++) k = w.P.vc.sk(k.kid); const mi = k && k.mis != null && w.P.vc.mi(k.mis); if (mi) vung = 52 + Math.min(8, Math.max(1, (mi.range ? mi.dmgR : mi.colR) || 1)) * 7; } catch { /* hình phụ */ }
    const goc = laGoc(w, id);
    const pk = !LOP_CU && !goc && kieu !== "ho" ? pixelTheoTen(s.n || s.name) : null;
    if (pk) raPixel(pk, vx, vy, vung, phaiCua(w, id));
    else if (LOP_CU || !goc) raDauAn(phaiCua(w, id), s.n || s.name, vx, vy, x, y, lon || (s.req || 0) >= 90, kieu === "ho", +id, own, vung);
    a.active.push(now); a.cast++;
  }
  const _cast = P.castStart, _ao = P.chieuAo;
  if (_cast) P.castStart = function (id, lv, target, point) {
    const r = _cast.call(this, id, lv, target, point);
    ra(this, id, this.player.x, this.player.y, target ? target.x : point && point[0], target ? target.y : point && point[1], true);
    return r;
  };
  if (_ao) P.chieuAo = function (id, lv, e, pt) {
    const r = _ao.call(this, id, lv, e, pt);
    if (e) ra(this, id, e.x, e.y, pt && pt[0], pt && pt[1], false); // bot dùng chiêu phái mình cũng hiện lớp mới
    return r;
  };
  const _hit = P.misHit;
  if (_hit) P.misHit = function (m, e) {
    const r = _hit.call(this, m, e); // logic sat thuong/thoi diem cham giu nguyen, chi them hinh no
    try { const root = (m && m.src && (m.src.root || m.src.id)) || 0; const sd = this.skDef ? this.skDef(root) : null;
      if (e && laGoc(this, root) && !LOP_CU) { if (phaiCua(this, root) !== "tangmen") raCham(e.x, e.y, phaiCua(this, root)); else { const a = st(this), now = performance.now(); if (now - (a.noDM || 0) > 110) { a.noDM = now; raPixel("impacts/crit-hit", e.x, e.y - 30, 62, "tangmen"); raPixel("explosions/small-explosion", e.x, e.y - 24, 46, "tangmen"); } } } else if (e && GAN_KIEU[+root] && !LOP_CU) { const a = st(this); const now = performance.now(); if (now - (a.noLuc || 0) > 90) { a.noLuc = now; raDauAn(phaiCua(this, root), sd && (sd.n || sd.name), e.x, e.y, e.x, e.y, false, false, +root, false); } } else if (e && GAN_KIEU[+root]) st(this).pixel.no(pixelSheetCua(root, phaiCua(this, root), GAN_KIEU[+root]), e.x, e.y, sd && (sd.req || 0) >= 120, { req: sd ? sd.req || 0 : 0, he: sd && sd.series >= 0 ? sd.series : 0, own: !(m.src && m.src.ao) }); } catch { /* hinh phu */ }
    return r;
  };
  // gọi từ world.js ngay sau vcDraw(ctx): cùng ctx đã translate(-cam) -> toạ độ world px khớp ra()
  P._lopVe = function (ctx, cam, vw, vh) {
    if (!BAT || !window.LopHieuUng) return;
    const a = st(this), now = performance.now();
    const dt = a.lastVe ? Math.min(0.05, (now - a.lastVe) / 1000) : 1 / 60;
    a.lastVe = now; a.cam = cam; a.vw = vw; a.vh = vh;
    const thongTin = (m) => { const root = (m.src && (m.src.root || m.src.id)) || 0; if (m._ttRoot === root) return m._tt; m._ttRoot = root; if (!GAN_KIEU[+root] || laGoc(this, root)) return (m._tt = null); const sd = this.skDef ? this.skDef(root) : null; return (m._tt = [phaiCua(this, root), sd && (sd.n || sd.name)]); }; // cache tren dan, khong skDef moi khung
    if (!this._xemChieu) { this._xemChieu = true; cauHinhXemChieu(this); }
    if (!LOP_CU) veChieuGoc(this, ctx, nguon, cam, vw, vh); // bản rõ nét; lượt trong lopMem chỉ thêm mềm + sáng
    if (!LOP_CU) lopMem(ctx, dt, soDangVe() > 0 || soPixel() > 0 || (this.mis && this.mis.length > 0) || (this.vfx && this.vfx.length > 0), (h) => { veDan(h, this.mis, thongTin, cam, vw, vh); veDauAn(h, dt); vePixel(h, dt); });
    else a.pixel.ve(ctx, this, cam, vw, vh, dt, (m) => { const root = (m.src && (m.src.root || m.src.id)) || 0; const k = GAN_KIEU[+root]; if (!k) return null; const sd = this.skDef ? this.skDef(root) : null; m._pixelLon = !!(sd && (sd.req || 0) >= 120); m._pixelReq = sd ? sd.req || 0 : 0; m._pixelOwn = !(m.src && m.src.ao); return pixelSheetCua(root, phaiCua(this, root), k); });
    if (LOP_CU) veDauAn(ctx, dt);
    const r1 = window.LopHieuUng.ve(ctx, dt) || [0, 0];
    const r2 = window.LopHieuUngMoRong ? (window.LopHieuUngMoRong.ve(ctx, dt) || [0, 0]) : [0, 0];
    const r3 = a.pixel.layRung ? a.pixel.layRung() : [0, 0]; a.rung = [r1[0] + r3[0], r1[1] + r3[1]]; // rung chieu lon nguoi choi + lop cu, ap cam khung sau
  };
  gheNhanPhai(P, nguon);
  P.lopInfo = function () {
    const a = this._lop;
    return { bat: BAT, gan: Object.keys(GAN_KIEU).length, cast: a ? a.cast : 0, skip: a ? a.skip : 0, rung: a ? a.rung : [0, 0], pixel: a ? a.pixel.info() : null };
  };
}
export { BAT as LOP_BAT };
