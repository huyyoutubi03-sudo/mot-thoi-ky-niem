// Bảng chỉ huy tổ đội Tống Kim (Huy lệnh 22:09/22:11/22:13/22:21 ngày 27/11/2026).
//   - Mỗi phe 8 đội × 8 acc bot, hỗn hợp đủ phái, chia rắn theo phái + sức để 2 phe điều nhau.
//     (Huy chốt 30/11/2026: khớp 8 party vào trận của Hunk B
//     npc-choi.js tkDuocVao; 13 đội cũ đúng cho 104 bot/bên, nay chỉ 64 bot/bên vào trận.)
//   - Chiến thuật cổng (Huy lệnh 13:09 ngày 29/11/2026; sửa 00:07 30/11/2026):
//     3 cổng mỗi phe lấy từ dữ liệu chiến trường thật (phe.cong.bay — cụm bẫy
//     cổng đại doanh). 2 cổng CÁNH mỗi cổng 1 đội THỦ đứng TẢN RA thành hàng
//     ngang trước cổng (không chụm 1 điểm); tất cả đội còn lại CÔNG cổng giữa
//     địch (xuất phát từ cổng giữa phe mình 45 giây đầu rồi đánh ra). Đội công
//     bị đánh chết hết thì đổi vai về thủ, đội thủ ra đánh — xoay tua để đội
//     nào cũng được đánh. Cổng nào bị công mạnh (nhiều địch áp sát) thì có 1
//     đội qua ứng cứu. GIỮ NGUYÊN "đánh tới chết, không rút lui" (29/11/2026):
//     không còn lệnh "rut" tự động — "rut" chỉ còn từ lệnh tay quản trị.
//   - Đội là nhóm chỉ huy (chiaDoi), KHÔNG phải tổ đội thật trong game
//     (vào trận bot rời tổ đội — tong-kim.js roiDoi). Dàn bot thật
//     (botVao/botVaoThu) theo bảng chỉ huy này qua npc-choi.js hdTkTick;
//     bot giả đã gỡ hẳn (Huy 14:06 03/12/2026).
//   - Cổng: đúng tên test1/test2 như camera (thuong-de.js TEN_DUOC_CAMERA) + tàng hình (tang-hinh.js DUOC_TANG_HINH).
//     test2 không phải admin nên KHÔNG đi qua đường tk.admin.
//   - Logic chỉ huy đặt ở đây; móc tối thiểu vào tong-kim.js (export vị trí + cờ thu) và npc-choi.js (1 điểm
//     đọc lệnh trong hdTkTick). Không động vào buocToi/buocToiTan/diemTan/tkDiDuoc (worker khác đã sửa).
"use strict";
const TK = () => require("./tong-kim");
const NK = () => require("./nhat-ky");

const DUOC = new Set(["test1", "test2"]);
const SO_DOI = 8; // khớp 8 party vào trận (Hunk B) — xem ghi chú đầu file
const NEO_TEN = { soaiTa: "Nguyên Soái ta", traiTa: "Hậu doanh ta", tienTa: "Tiền tuyến ta", soaiDich: "Nguyên Soái địch", traiDich: "Hậu doanh địch", tienDich: "Tiền tuyến địch",
  congTa1: "Cổng 1 ta", congTa2: "Cổng 2 ta", congTa3: "Cổng 3 ta", congDich1: "Cổng 1 địch", congDich2: "Cổng 2 địch", congDich3: "Cổng 3 địch" };
const BK = { giu: 400, cong: 600, ungCuu: 600, rut: 300 }; // bán kính giao chiến quanh neo
// Giáo án dự phòng khi không đọc được cụm cổng (thiếu/hỏng dữ liệu cong.bay): neo cũ, đủ 8 đội (6 công + 2 thủ).
const GIAO_AN_CU = [
  { cheDo: "cong", neo: "tienDich" }, { cheDo: "cong", neo: "tienDich" }, { cheDo: "cong", neo: "soaiDich" },
  { cheDo: "cong", neo: "traiDich" }, { cheDo: "cong", neo: "tienDich" }, { cheDo: "cong", neo: "soaiDich" },
  { cheDo: "giu", neo: "traiTa" }, { cheDo: "giu", neo: "tienTa" },
];
const XUAT_MS = 45000;      // đội công tập trung ở cổng giữa phe mình trong 45 giây đầu trận rồi mới đánh ra
const CONG_BK = 700;        // bán kính tính áp lực địch quanh 1 cổng (ldist — dy nhân đôi như mọi khoảng cách trong game)
const NGUONG_CONG = 8;      // địch (bot mẫu + quân, vị trí do chủ trận báo) trong CONG_BK -> cổng bị công mạnh
const NGUONG_CONG_VE = 4;   // áp lực xuống mức này + giữ đủ lâu -> đội ứng cứu cổng về vai
const CUU_CONG_GIU_MS = 30000;  // đội ứng cứu cổng giữ tối thiểu 30 giây mới được về
const CUU_CONG_NGHI_MS = 30000; // mỗi cổng nghỉ 30 giây sau 1 lượt ứng cứu, khỏi gọi cứu liên tục
const CONG_GAP = 500;       // 2 điểm bẫy cổng nối nhau thành 1 cụm nếu ldist < 500
const CONG_TOI_THIEU = 3;   // cụm bẫy ít hơn 3 điểm thì bỏ qua (điểm lẻ, không phải cổng)
const QD_MS = 5000;        // nhịp quyết định chỉ huy (throttle — không tính mỗi nhịp phòng/bot)
const XOAY_MS = 180000;    // chu kỳ xoay tua công/thủ
const NGUONG_THUA = 0.3;   // đội công còn sống dưới 30% -> thua, cần ứng cứu
const NGUONG_CUU = 0.7;    // đội thủ còn sống từ 70% mới đi ứng cứu; đội thua sống lại 70% là tái lập
const NGUONG_DIEM = 500;   // thua/thắng hơn 500 điểm thì đổi giáo án (1 mạng ~75–150 điểm)
const TRUY_KHOE = 0.7;     // đội rượt còn sống từ 70% mới truy kích
const TIEP_TUYEN = { tienDich: "traiDich", traiDich: "soaiDich", congDich1: "traiDich", congDich2: "traiDich", congDich3: "traiDich" }; // phòng tuyến tiếp theo theo hướng công (tên neo tương đối theo phe)

const loi = (msg, code) => { throw Object.assign(new Error(msg), { code: code || 400 }); };

let S = null; // trạng thái theo phòng: { mo, doi, byAcct, neoCache, lastQD, lastXoay, suKien }
const phong = () => { try { return TK()._thu.D; } catch { return null; } };
const sucCua = (m) => Math.max(1, Math.floor(+m.hpMax || 0) || ((m.snap && m.snap.lvl) | 0) * 1000 || 1);
// snap.fac là SỐ phái (phan-than.js chup: fac: h.fac), không có facKey — ánh xạ số -> khóa PHAI để nhóm đúng thứ tự phái.
const facCua = (m, PHAI) => {
  const s = (m && m.snap) || {};
  const f = s.facKey ?? s.fac ?? s.series;
  if (f == null) return "?";
  if (typeof f === "number") return (PHAI && PHAI[f]) || ("fac" + f);
  return String(f);
};

// ----- Cụm cổng (Huy lệnh 13:09 ngày 29/11/2026) -----
// Mỗi phe có 3 cổng = 3 cụm điểm bẫy cong.bay trong dữ liệu chiến trường
// (assets/data/tong-kim.json). Gom chuỗi lân cận theo ldist (dy nhân đôi),
// sắp xếp cụm theo x rồi y để ổn định giữa các lần tính. Cổng giữa = cụm
// gần đường thẳng nối 2 tâm đại doanh nhất (trục chính giữa 2 phe).
// Không đủ 3 cụm -> null: giáo án dự phòng (neo cũ) chạy thay, không bịa tọa độ.
// congCua giữ thêm diem = điểm bẫy từng cụm (cùng thứ tự với cong) để đội thủ tản ra.
const ldist = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) * 2);
let CONG_CACHE = { mo: -1, data: null };
// Gom cụm điểm bẫy cổng: trả từng cụm (mảng điểm), lọc cụm < CONG_TOI_THIEU,
// sắp xếp theo tâm cụm để ổn định giữa các lần tính. cumCong chỉ lấy tâm cụm.
function cumCum(bay) {
  const pts = (Array.isArray(bay) ? bay : []).filter((v) => Array.isArray(v) && Number.isFinite(+v[0]) && Number.isFinite(+v[1]))
    .map((v) => [Math.round(+v[0]), Math.round(+v[1])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cum = [];
  for (const p of pts) {
    let g = null;
    for (const c of cum) { if (c.some((q) => ldist(p[0], p[1], q[0], q[1]) < CONG_GAP)) { g = c; break; } }
    if (g) g.push(p); else cum.push([p]);
  }
  const tam = (c) => [Math.round(c.reduce((t, p) => t + p[0], 0) / c.length), Math.round(c.reduce((t, p) => t + p[1], 0) / c.length)];
  return cum.filter((c) => c.length >= CONG_TOI_THIEU).sort((a, b) => { const A = tam(a), B = tam(b); return A[0] - B[0] || A[1] - B[1]; });
}
function cumCong(bay) {
  return cumCum(bay).map((c) => [Math.round(c.reduce((t, p) => t + p[0], 0) / c.length), Math.round(c.reduce((t, p) => t + p[1], 0) / c.length)]);
}
function congCua(D) {
  if (!D) return null;
  if (CONG_CACHE.mo === D.mo) return CONG_CACHE.data; // cả null cũng cache (khỏi tính + spam cảnh báo mỗi nhịp)
  let data = null;
  try {
    const td = D.td, tam = [0, 1].map((p) => {
      const T = td && Array.isArray(td.phe) ? td.phe[p] || {} : {};
      const s = (T.dai || {}).tam;
      return Array.isArray(s) && Number.isFinite(+s[0]) && Number.isFinite(+s[1]) ? [Math.round(+s[0]), Math.round(+s[1])] : null;
    });
    if (tam[0] && tam[1]) {
      const cum = [0, 1].map((p) => {
        const T = td.phe[p] || {};
        return cumCum((T.cong || {}).bay);
      });
      if (cum[0].length === 3 && cum[1].length === 3) {
        // Khoảng cách vuông góc (không gian ldist: y nhân đôi) từ cụm tới trục 2 tâm đại doanh.
        const [ax, ay] = [tam[0][0], tam[0][1] * 2], [bx, by] = [tam[1][0], tam[1][1] * 2];
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
        const kcTruc = (c) => { const px = c[0], py = c[1] * 2; return Math.abs(dy * px - dx * py + bx * ay - by * ax) / Math.sqrt(L2); };
        data = [0, 1].map((p) => {
          const tamCua = (c) => [Math.round(c.reduce((t, q) => t + q[0], 0) / c.length), Math.round(c.reduce((t, q) => t + q[1], 0) / c.length)];
          const cs = cum[p].map(tamCua);
          let giua = 0; for (let i = 1; i < 3; i++) if (kcTruc(cs[i]) < kcTruc(cs[giua])) giua = i;
          return { cong: cs, diem: cum[p], giua };
        });
      }
    }
  } catch (e) { console.error("Tống Kim: đọc cụm cổng", e && e.message); data = null; }
  if (!data) try { console.error("Tống Kim: không đủ 3 cụm cổng/phe — dùng giáo án dự phòng (neo cũ)."); } catch {}
  CONG_CACHE = { mo: D.mo, data };
  return data;
}

// Tọa độ neo (cache theo phòng — diemDong bốc ngẫu nhiên nên chỉ tính 1 lần).
function viTri(neo, phe, D) {
  const k = phe + "|" + neo;
  if (S.neoCache.has(k)) return S.neoCache.get(k);
  const T = TK()._thu;
  let p;
  if (neo === "soaiTa") p = T.viTriSoai(phe);
  else if (neo === "soaiDich") p = T.viTriSoai(1 - phe);
  else if (neo === "traiTa") p = D.trai[phe].slice();
  else if (neo === "traiDich") p = D.trai[1 - phe].slice();
  else if (neo === "tienTa") p = T.diemDong(phe);
  else if (neo === "tienDich") p = T.diemDong(1 - phe);
  else if (/^cong(Ta|Dich)[123]$/.test(neo)) {
    const g = congCua(D), pp = neo.startsWith("congTa") ? phe : 1 - phe, idx = +neo.slice(-1) - 1;
    p = (g && g[pp] && g[pp].cong[idx]) ? g[pp].cong[idx].slice() : T.diemDong(pp);
  }
  else p = D.trai[phe].slice();
  p = [Math.round(+p[0] || 0), Math.round(+p[1] || 0)];
  S.neoCache.set(k, p);
  return p;
}

// Giáo án chiến thuật cổng (Huy lệnh 00:07 ngày 30/11/2026; SO_DOI = 8: 6 công + 2 thủ): 2 cổng cánh mỗi
// cổng 1 đội THỦ đứng tản ra; tất cả đội còn lại CÔNG cổng giữa địch. Cổng
// giữa phe mình không còn đội thủ thường trực — cổng bị công mạnh thì cơ chế
// ứng cứu (cuuCong) vẫn điều đội qua. Không đọc được cụm cổng thì dùng giáo
// án dự phòng (neo cũ), đủ 8 đội (6 công + 2 thủ).
function giaoAn(D, phe) {
  const g = congCua(D);
  if (!g) return GIAO_AN_CU.map((v) => ({ ...v }));
  const giuaD = g[1 - phe].giua + 1, bienTa = [1, 2, 3].filter((i) => i !== g[phe].giua + 1);
  const ga = [];
  for (let i = 0; i < SO_DOI; i++) ga.push({ cheDo: "cong", neo: "congDich" + giuaD });
  ga[SO_DOI - 2] = { cheDo: "giu", neo: "congTa" + bienTa[0] };
  ga[SO_DOI - 1] = { cheDo: "giu", neo: "congTa" + bienTa[1] };
  return ga;
}

function taoDoi(phe, tv, D) {
  const ga = giaoAn(D, phe);
  return tv.map((ds, id) => ({ id, phe, tv: ds.map((m) => m.tk), cheDo: ga[id].cheDo, neo: ga[id].neo, vai: { ...ga[id] }, tay: false, danhGiay: 0, daDanh: false, trang: "auto", nhap: null, dangCuu: null, duoi: null, khoa: 1, xoayN: 0, cuuCong: null, cuuCongTu: 0 }));
}

// Chia rắn: gom theo phái (thứ tự PHAI), trong phái xếp sức giảm dần, chia lần lượt theo dãy rắn 0..4..0.
function chiaDoi(D) {
  const PHAI = (TK()._thu && TK()._thu.PHAI) || [];
  const doi = [[], []], byAcct = new Map();
  for (const phe of [0, 1]) {
    const bots = [...D.nguoi.values()].filter((m) => m.bot && m.phe === phe);
    const nhom = new Map();
    for (const m of bots) { const f = String(facCua(m, PHAI)); if (!nhom.has(f)) nhom.set(f, []); nhom.get(f).push(m); }
    const thuTu = [...nhom.keys()].sort((a, b) => {
      const ia = PHAI.indexOf(a), ib = PHAI.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1; if (ib >= 0) return 1;
      return (nhom.get(b).length - nhom.get(a).length) || (a < b ? -1 : 1);
    });
    const ds = Array.from({ length: SO_DOI }, () => []);
    // Rắn cân bằng: dãy dài 2*SO_DOI, mỗi đội xuất hiện đúng 2 lần/chu kỳ
    // (đầu/cuối lặp) để 64 bot chia đúng 8/đội. 104 bot/bên (cổng party mở hết)
    // chia 13/đội — vượt trần tổ đội 8, khi đó phải xem lại SO_DOI.
    const day = []; for (let i = 0; i < SO_DOI; i++) day.push(i); for (let i = SO_DOI - 1; i >= 0; i--) day.push(i);
    let k = 0;
    for (const f of thuTu) {
      const g = nhom.get(f).sort((a, b) => sucCua(b) - sucCua(a));
      for (const m of g) { ds[day[k % day.length]].push(m); k++; }
    }
    doi[phe] = taoDoi(phe, ds, D);
    for (const sq of doi[phe]) for (const tk of sq.tv) byAcct.set(tk, sq);
  }
  return { doi, byAcct };
}

function taoState(D) {
  const { doi, byAcct } = chiaDoi(D);
  return { mo: D.mo, doi, byAcct, neoCache: new Map(), lastQD: 0, lastXoay: 0, suKien: [], congNghi: {} };
}

function damBao(D) {
  if (!D) return null;
  if (!S || S.mo !== D.mo) S = taoState(D);
  return S;
}

const songCua = (D, sq) => sq.tv.reduce((n, tk) => { const m = D.nguoi.get(tk); return n + (m && (m.hp | 0) > 0 ? 1 : 0); }, 0);
const key = (phe, id) => phe + "|" + id;

// Đổi lệnh 1 đội (tăng khoa để bot giãn xuất phát ở tầng npc-choi).
function datLenhSq(sq, cheDo, neo) {
  sq.cheDo = cheDo; sq.neo = neo; sq.khoa++;
}
function suKien(text) { S.suKien.push({ luc: Date.now(), text }); if (S.suKien.length > 20) S.suKien.shift(); }

// Xoay tua: đội công nhiều giờ đánh nhất đổi vai với đội thủ ít giờ đánh nhất (trừ đội tay/đang cứu).
// Hòa giờ đánh thì ưu tiên đội ít lần xoay tua nhất (xoayN) để đội nào cũng được đánh.
function xoay(D, phe) {
  const ds = S.doi[phe];
  const cong = ds.filter((q) => q.cheDo === "cong" && !q.tay && q.trang === "auto");
  const thu = ds.filter((q) => q.cheDo === "giu" && !q.tay && q.trang === "auto");
  if (!cong.length || !thu.length) return false;
  const a = cong.reduce((x, q) => (q.danhGiay > x.danhGiay || (q.danhGiay === x.danhGiay && q.xoayN < x.xoayN) ? q : x), cong[0]);
  const b = thu.reduce((x, q) => (q.danhGiay < x.danhGiay || (q.danhGiay === x.danhGiay && q.xoayN < x.xoayN) ? q : x), thu[0]);
  const vA = a.vai; a.vai = b.vai; b.vai = vA; // xoay tua đổi VAI (giữ qua các nhịp quyết định), không chỉ đổi lệnh nhất thời
  a.xoayN++; b.xoayN++;
  datLenhSq(a, a.vai.cheDo, a.vai.neo); datLenhSq(b, b.vai.cheDo, b.vai.neo);
  suKien(`Xoay tua phe ${phe ? "Kim" : "Tống"}: đội ${a.id + 1} <-> đội ${b.id + 1}`);
  return true;
}

// Xoay tua khi bị diệt: đội công bị đánh chết hết (0 sống) đổi vai với đội
// thủ ít giờ đánh nhất — đội vừa chết về thủ cổng, đội thủ ra đánh.
function xoayBiDuyet(D, phe, sq) {
  const ds = S.doi[phe];
  const thu = ds.filter((q) => q.cheDo === "giu" && !q.tay && q.trang === "auto" && q !== sq);
  if (!thu.length) return false;
  const b = thu.reduce((x, q) => (q.danhGiay < x.danhGiay || (q.danhGiay === x.danhGiay && q.xoayN < x.xoayN) ? q : x), thu[0]);
  const vA = sq.vai; sq.vai = b.vai; b.vai = vA;
  sq.xoayN++; b.xoayN++;
  datLenhSq(sq, sq.vai.cheDo, sq.vai.neo); datLenhSq(b, b.vai.cheDo, b.vai.neo);
  suKien(`Đội ${sq.id + 1} phe ${phe ? "Kim" : "Tống"} bị diệt hết -> về thủ, đội ${b.id + 1} ra đánh`);
  return true;
}

// Áp lực địch ở 1 cổng phe mình: quân địch còn sống mà chủ trận
// báo vị trí (D.vt) trong bán kính CONG_BK quanh tâm cổng. D.nguoi (người +
// bot acc) không có tọa độ sống phía máy chủ nên không đếm được ở đây
// (bot giả đã gỡ — trước đây đếm cả bot mẫu qua D.bot).
function apLucCong(D, phe, tamCong) {
  if (!tamCong) return 0;
  const [gx, gy] = tamCong;
  let n = 0;
  const gan = (x, y) => x != null && y != null && ldist(x, y, gx, gy) <= CONG_BK;
  for (const b of D.bot.values()) {
    if (b.phe === phe || b.chet) continue;
    const v = D.vt && D.vt.get(b.id);
    if (v ? gan(v[0], v[1]) : false) n++;
  }
  for (const e of D.binh.values()) {
    if (e.phe === phe || (e.mau | 0) <= 0) continue;
    const v = D.vt && D.vt.get(e.id);
    if (v ? gan(v[0], v[1]) : gan(e.x, e.y)) n++;
  }
  return n;
}

// Quyết định chỉ huy (throttle 5 giây/phòng). Trả về S.
function capNhat(D, t, buoc) {
  if (!S || S.mo !== D.mo) S = taoState(D);
  if (t - S.lastQD < QD_MS && !buoc) return S;
  const dt = S.lastQD ? Math.min(30, (t - S.lastQD) / 1000) : 0;
  S.lastQD = t;
  // Chưa khai chiến: chỉ chia lại khi danh sách bot vào đổi (giữ lệnh tay đã bấm trong lúc chờ).
  if (!D.batDau || D.ket) {
    if (!D.batDau && !D.ket) {
      const hien = new Set([...D.nguoi.values()].filter((m) => m.bot).map((m) => m.tk));
      const cu = new Set(S.byAcct.keys());
      if (hien.size !== cu.size || [...hien].some((tk) => !cu.has(tk))) { const { doi, byAcct } = chiaDoi(D); S.doi = doi; S.byAcct = byAcct; }
    }
    return S;
  }
  if (!S.lastXoay) S.lastXoay = t;
  // Giờ đánh + cờ đã đánh.
  for (const phe of [0, 1]) for (const sq of S.doi[phe]) {
    const song = songCua(D, sq), tong = sq.tv.length || 1;
    if (song / tong >= 0.5 && (sq.cheDo === "cong" || sq.cheDo === "ungCuu")) sq.daDanh = true;
    if (sq.cheDo === "cong" || sq.cheDo === "ungCuu") sq.danhGiay += dt;
  }
  // Tái lập (29/11/2026 — Huy lệnh "đánh tới chết, không rút lui"): đội thua
  // KHÔNG rút nữa nên không còn trạng thái "cuu". Đội ứng cứu về vai khi đội
  // được cứu sống lại đủ 70%; đội từng chờ cứu mà sống lại đủ 70% thì xóa dấu
  // chờ cứu để lần thua sau lại gọi cứu được.
  // Đội truy kích: địch tái lập đủ 70% thì dừng rượt về vai; địch bị quét sạch thì giữ phòng tuyến vừa chiếm làm vai mới.
  // Đội ứng cứu cổng (Huy lệnh 13:09 ngày 29/11/2026): áp lực cổng xuống thấp + giữ đủ
  // CUU_CONG_GIU_MS thì về vai; cổng nghỉ CUU_CONG_NGHI_MS trước lượt cứu sau.
  for (const phe of [0, 1]) for (const sq of S.doi[phe]) {
    if (sq.trang === "cuuCong") {
      const g = congCua(D);
      const gi = sq.cuuCong ? +String(sq.cuuCong).split("|")[1] - 1 : -1;
      const ap = (g && gi >= 0) ? apLucCong(D, phe, g[phe].cong[gi]) : 0;
      if (ap <= NGUONG_CONG_VE && t - (sq.cuuCongTu || 0) >= CUU_CONG_GIU_MS) {
        const key = sq.cuuCong;
        sq.trang = "auto"; sq.cuuCong = null; sq.cuuCongTu = 0;
        if (key) S.congNghi[key] = t + CUU_CONG_NGHI_MS;
        datLenhSq(sq, sq.vai.cheDo, sq.vai.neo);
        suKien(`Đội ${sq.id + 1} phe ${phe ? "Kim" : "Tống"} ứng cứu cổng xong, về ${NEO_TEN[sq.vai.neo]}`);
      }
      continue;
    }
    if (sq.trang === "truy") {
      const dich = S.doi[1 - phe][sq.duoi];
      const tlD = dich ? songCua(D, dich) / Math.max(1, dich.tv.length) : 0;
      if (dich && tlD >= NGUONG_CUU) {
        sq.trang = "auto"; sq.duoi = null;
        datLenhSq(sq, sq.vai.cheDo, sq.vai.neo);
        suKien(`Đội ${sq.id + 1} phe ${phe ? "Kim" : "Tống"} dừng truy kích (địch tái lập), về ${NEO_TEN[sq.vai.neo]}`);
      } else if (!dich || tlD <= 0) {
        sq.vai = { cheDo: sq.cheDo, neo: sq.neo };
        sq.trang = "auto"; sq.duoi = null;
        suKien(`Đội ${sq.id + 1} phe ${phe ? "Kim" : "Tống"} chiếm ${NEO_TEN[sq.neo]}, giữ phòng tuyến`);
      }
      continue;
    }
    if (sq.trang === "ungCuu") {
      const cuu = S.doi[phe][sq.dangCuu];
      const tl = cuu ? songCua(D, cuu) / Math.max(1, cuu.tv.length) : 1;
      if (tl < NGUONG_CUU) continue;
      sq.trang = "auto"; sq.dangCuu = null;
      datLenhSq(sq, sq.vai.cheDo, sq.vai.neo);
      if (cuu) cuu.nhap = null;
      suKien(`Đội ${sq.id + 1} phe ${phe ? "Kim" : "Tống"} ứng cứu xong, về ${NEO_TEN[sq.vai.neo]}`);
      xoay(D, phe);
      continue;
    }
    if (sq.nhap != null && sq.trang === "auto") {
      const song = songCua(D, sq), tong = sq.tv.length || 1;
      if (song / tong >= NGUONG_CUU) sq.nhap = null;
    }
  }
  // Thua đội -> ứng cứu tại chỗ (29/11/2026 — Huy lệnh "đánh tới chết, không
  // rút lui"): đội thua GIỮ NGUYÊN lệnh công, ở lại neo đánh tiếp tới chết;
  // chỉ gọi đội thủ đủ quân tới ứng cứu tại neo của đội thua. Không còn lệnh
  // "rut" tự động — "rut" chỉ còn từ lệnh tay của quản trị (lam).
  for (const phe of [0, 1]) {
    for (const sq of S.doi[phe]) {
      if ((sq.trang !== "auto" && sq.trang !== "truy") || sq.daDanh === false) continue;
      if (sq.cheDo !== "cong" && sq.cheDo !== "ungCuu") continue;
      if (sq.nhap != null) continue; // đã gọi cứu: chờ đội cứu tới, không gọi thêm
      const song = songCua(D, sq), tong = sq.tv.length || 1;
      if (song === 0) continue; // chết hết thì đổi vai về thủ (khối dưới), không gọi cứu tại chỗ nữa
      if (song / tong >= NGUONG_THUA) continue;
      const ung = S.doi[phe].filter((q) => q.cheDo === "giu" && q.trang === "auto" && !q.tay && songCua(D, q) / Math.max(1, q.tv.length) >= NGUONG_CUU)
        .sort((a, b) => a.danhGiay - b.danhGiay)[0];
      if (!ung) continue; // không còn đội thủ đủ quân: không ứng cứu, đội thua vẫn đánh tiếp
      ung.dangCuu = sq.id; datLenhSq(ung, "ungCuu", sq.neo); ung.trang = "ungCuu";
      sq.nhap = ung.id;
      suKien(`Đội ${sq.id + 1} phe ${phe ? "Kim" : "Tống"} thua (còn dưới 30%) -> đội ${ung.id + 1} ứng cứu tại ${NEO_TEN[sq.neo]}, đội thua đánh tiếp tới chết`);
    }
  }
  // Đội công bị diệt hết -> đổi vai về thủ, đội thủ ra đánh (Huy lệnh 13:09 ngày 29/11/2026).
  for (const phe of [0, 1]) {
    for (const sq of S.doi[phe]) {
      if (sq.trang !== "auto" || sq.tay || sq.daDanh === false) continue;
      if (sq.cheDo !== "cong") continue;
      if (songCua(D, sq) !== 0) continue;
      xoayBiDuyet(D, phe, sq);
    }
  }
  // Cổng bị công mạnh -> 1 đội qua ứng cứu (Huy lệnh 13:09 ngày 29/11/2026):
  // ưu tiên đội thủ ở cổng ít áp lực nhất (đủ 70% sống, không phải cổng đang
  // bị công); không còn thì đội công còn sống nhiều nhất. Đội cứu giữ cổng
  // tới khi áp lực xuống thấp (xem nhánh "cuuCong" ở trên).
  {
    const g = congCua(D);
    if (g) for (const phe of [0, 1]) {
      const apGate = [0, 1, 2].map((gi) => apLucCong(D, phe, g[phe].cong[gi]));
      for (let gi = 0; gi < 3; gi++) {
        const key = phe + "|" + (gi + 1);
        if (apGate[gi] < NGUONG_CONG) continue;
        if (S.doi[phe].some((q) => q.trang === "cuuCong" && q.cuuCong === key)) continue;
        if ((S.congNghi[key] || 0) > t) continue;
        const neoBi = "congTa" + (gi + 1);
        const apCuaVai = (q) => { const m = /^congTa([123])$/.exec(String(q.vai.neo || "")); return m ? apGate[+m[1] - 1] : 99; };
        const thu = S.doi[phe].filter((q) => q.cheDo === "giu" && q.trang === "auto" && !q.tay && q.vai.neo !== neoBi
          && songCua(D, q) / Math.max(1, q.tv.length) >= NGUONG_CUU)
          .sort((a, b) => apCuaVai(a) - apCuaVai(b)
            || songCua(D, b) / Math.max(1, b.tv.length) - songCua(D, a) / Math.max(1, a.tv.length))[0];
        const ung = thu || S.doi[phe].filter((q) => q.cheDo === "cong" && q.trang === "auto" && !q.tay
          && songCua(D, q) / Math.max(1, q.tv.length) >= NGUONG_CUU)
          .sort((a, b) => songCua(D, b) / Math.max(1, b.tv.length) - songCua(D, a) / Math.max(1, a.tv.length))[0];
        if (!ung) continue;
        ung.cuuCong = key; ung.cuuCongTu = t; ung.trang = "cuuCong";
        datLenhSq(ung, "ungCuu", neoBi);
        suKien(`Cổng ${gi + 1} phe ${phe ? "Kim" : "Tống"} bị công mạnh (${apGate[gi]} địch) -> đội ${ung.id + 1} qua ứng cứu`);
      }
    }
  }
  // Bên thắng rượt (Huy dặn 22:50): đội công thắng giao tranh -> CẢ ĐỘI truy kích có đội hình tới phòng tuyến
  // tiếp theo của địch rồi dừng giữ. Khác chạy lẻ: lệnh cấp đội, cả đội cùng đi, có điểm dừng cố định (neo),
  // không dí theo từng mục tiêu riêng. Mỗi phe tối đa 1 đội rượt mới mỗi nhịp quyết định.
  for (const phe of [0, 1]) {
    if (S.doi[phe].some((q) => q.trang === "truy")) continue;
    for (const sq of S.doi[phe]) {
      if (sq.trang !== "auto" || sq.tay || sq.daDanh === false) continue;
      if (sq.cheDo !== "cong") continue; // đội thủ thắng giao tranh thì GIỮ điểm, không rượt
      const song = songCua(D, sq), tong = sq.tv.length || 1;
      if (song / tong < TRUY_KHOE) continue;
      const tiep = TIEP_TUYEN[sq.neo];
      if (!tiep) continue; // đang ở sâu nhất (soaiDich): giữ, không rượt thêm
      let gan = null, ganD = Infinity;
      for (const e of S.doi[1 - phe]) {
        if (!e.daDanh) continue;
        const tl = songCua(D, e) / Math.max(1, e.tv.length);
        if (tl >= NGUONG_THUA) continue; // địch tan rã: còn sống <30% sau khi đã đánh
        const pa = viTri(sq.neo, phe, D), pb = viTri(e.neo, 1 - phe, D);
        const d = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]);
        if (d < ganD) { ganD = d; gan = e; }
      }
      if (!gan) continue;
      sq.trang = "truy"; sq.duoi = gan.id;
      datLenhSq(sq, "cong", tiep);
      suKien(`Đội ${sq.id + 1} phe ${phe ? "Kim" : "Tống"} thắng giao tranh -> truy kích tới ${NEO_TEN[tiep]}`);
      break;
    }
  }
  // Tự ứng biến theo điểm/giờ (chỉ đội tự động, không động đội tay/đang cứu).
  for (const phe of [0, 1]) {
    const diff = (D.diem[phe] | 0) - (D.diem[1 - phe] | 0);
    const con = Math.max(0, D.het - t);
    const ds = S.doi[phe];
    const gC = congCua(D);
    if (diff < -NGUONG_DIEM) {
      const thu = ds.filter((q) => q.cheDo === "giu" && !q.tay && q.trang === "auto").sort((a, b) => a.danhGiay - b.danhGiay)[0];
      if (thu) datLenhSq(thu, "cong", gC ? "congDich" + (gC[1 - phe].giua + 1) : "tienDich");
    } else if (con < 300000 && diff > NGUONG_DIEM) {
      const cong = ds.filter((q) => q.cheDo === "cong" && !q.tay && q.trang === "auto").sort((a, b) => b.danhGiay - a.danhGiay)[0];
      if (cong) datLenhSq(cong, "giu", "soaiTa");
    } else {
      // Đội công tập trung ở cổng giữa phe mình trong 45 giây đầu trận rồi mới đánh ra.
      const dangXuat = !!(D.kc && t < D.kc + XUAT_MS);
      for (const sq of ds) {
        if (sq.tay || sq.trang !== "auto") continue;
        if (dangXuat && sq.cheDo === "cong" && gC) {
          const neoXuat = "congTa" + (gC[phe].giua + 1);
          if (sq.neo !== neoXuat) datLenhSq(sq, "cong", neoXuat);
          continue;
        }
        const g = sq.vai; // về VAI hiện tại của đội (đã xoay tua thì giữ vai mới, không về giáo án gốc)
        if (sq.cheDo !== g.cheDo || sq.neo !== g.neo) datLenhSq(sq, g.cheDo, g.neo);
      }
    }
  }
  // Xoay tua theo chu kỳ.
  if (t - S.lastXoay >= XOAY_MS) { S.lastXoay = t; for (const phe of [0, 1]) xoay(D, phe); }
  return S;
}

// Lệnh cho 1 bot (npc-choi gọi mỗi nhịp): tra cứu O(1). Trả null khi không có phòng/không thuộc đội nào.
// Điểm đứng thủ TẢN RA ở cổng cánh (Huy lệnh 00:07 ngày 30/11/2026): đội giữ
// cổng cánh không chụm 1 điểm tâm cổng nữa — mỗi bot 1 điểm trên hàng ngang
// trước cổng, dọc phương vuông góc trục 2 đại doanh, lùi về phía doanh mình.
// Điểm theo thứ tự bot trong đội, ổn định qua các nhịp (không random) — chỉ
// tính lại khi đổi lệnh (khoa). Cổng giữa trả null: đội công tập trung như cũ,
// đội cứu giữ tâm cổng như cũ.
const THU_LUI = 120;   // lùi về phía doanh mình (ldist — y nhân đôi như mọi khoảng cách trong game)
const THU_BUOC = 90;   // cách nhau giữa 2 bot kề trên hàng thủ (ldist)
function diemThu(D, phe, neo, acct, sq) {
  const m = /^congTa([123])$/.exec(String(neo || ""));
  if (!m) return null;
  const g = congCua(D);
  if (!g || !g[phe] || !Array.isArray(g[phe].diem)) return null;
  const gi = +m[1] - 1;
  if (gi === g[phe].giua) return null;
  const C = g[phe].cong[gi];
  if (!C) return null;
  const td = D && D.td, T0 = td && Array.isArray(td.phe) ? td.phe[phe] || {} : {}, T1 = td && Array.isArray(td.phe) ? td.phe[1 - phe] || {} : {};
  const tam0 = (T0.dai || {}).tam, tam1 = (T1.dai || {}).tam;
  let ax, ay, bx, by;
  if (Array.isArray(tam0) && Array.isArray(tam1)) { ax = +tam0[0]; ay = +tam0[1] * 2; bx = +tam1[0]; by = +tam1[1] * 2; }
  else if (D && Array.isArray(D.trai[phe]) && Array.isArray(D.trai[1 - phe])) { ax = D.trai[phe][0]; ay = D.trai[phe][1] * 2; bx = D.trai[1 - phe][0]; by = D.trai[1 - phe][1] * 2; }
  else return null;
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, vx = -uy, vy = ux;
  const k = sq && Array.isArray(sq.tv) ? sq.tv.indexOf(acct) : -1;
  if (k < 0) return null;
  const n = sq.tv.length || 1, t = (k - (n - 1) / 2) * THU_BUOC;
  const sx = C[0] + vx * t - ux * THU_LUI, sy2 = C[1] * 2 + vy * t - uy * THU_LUI;
  return [Math.round(sx), Math.round(sy2 / 2)];
}

function lenCho(acct, D, phe) {
  if (!D || D.loai !== "tran" || D.ket) return null;
  const st = damBao(D);
  capNhat(D, Date.now(), false);
  const sq = st.byAcct.get(acct);
  if (!sq) return null;
  // Bot chưa khai chiến: đứng chờ theo chỗ riêng của worker khác (không lệnh đội).
  if (!D.batDau) return null;
  // Đội giữ cổng cánh: neo riêng từng bot trên hàng thủ tản ra (giuTan) thay
  // vì chung 1 tâm cổng; đội khác: neo chung như cũ.
  let neo = null, giuTan = false;
  if (sq.cheDo === "giu") { neo = diemThu(D, phe, sq.neo, acct, sq); if (neo) giuTan = true; }
  if (!neo) neo = viTri(sq.neo, phe, D);
  return { doi: sq.id, cheDo: sq.cheDo, neo, bk: BK[sq.cheDo] || 400, khoa: sq.khoa, giuTan };
}

function xem() {
  const D = phong();
  if (!D || D.loai !== "tran") return { mo: false };
  const st = damBao(D);
  capNhat(D, Date.now(), false);
  const t = Date.now();
  const doi = [0, 1].map((phe) => st.doi[phe].map((sq) => ({
    id: sq.id, tv: sq.tv.map((tk) => { const m = D.nguoi.get(tk); return m ? m.ten : tk; }),
    song: songCua(D, sq), tong: sq.tv.length, cheDo: sq.cheDo, neo: sq.neo, neoTen: NEO_TEN[sq.neo] || sq.neo,
    tay: !!sq.tay, danhPhut: Math.round(sq.danhGiay / 6) / 10, trang: sq.trang, nhap: sq.nhap, duoi: sq.duoi != null ? sq.duoi : null,
    cuuCong: sq.cuuCong, xoayN: sq.xoayN || 0,
  })));
  const botMay = [0, 1].map((phe) => [...D.nguoi.values()].filter((m) => m.bot && m.phe === phe && (m.hp == null || m.hp > 0)).length); // bot thật còn sống mỗi phe (bot giả đã gỡ)
  const gC = congCua(D);
  return { mo: true, thu: !!D.thu, pha: D.ket ? "xong" : t < D.kc ? "bd" : "danh", diem: D.diem.slice(), het: D.het, kc: D.kc,
    doi, botMay, suKien: st.suKien.slice(-5), cong: gC ? gC.map((g) => ({ cong: g.cong, giua: g.giua + 1 })) : null };
}

function lam(tk, b) {
  if (!DUOC.has(tk.ten)) loi("Chỉ test1/test2 mới điều khiển tổ đội Tống Kim được.", 403);
  b = b && typeof b === "object" ? b : {};
  const viec = String(b.viec || "xem");
  const D = phong();
  if (viec === "xem") return xem();
  if (!D || D.loai !== "tran") loi("Không có trận Tống Kim nào đang mở.");
  const st = damBao(D);
  if (viec === "chiaLai") {
    const { doi, byAcct } = chiaDoi(D);
    st.doi = doi; st.byAcct = byAcct; st.neoCache = new Map();
    NK().ghi("qt", tk.ten, null, "Chỉ huy Tống Kim: chia lại đội");
    return xem();
  }
  const phe = b.phe === 1 || b.phe === "1" ? 1 : b.phe === 0 || b.phe === "0" ? 0 : -1;
  const id = +b.doi;
  if (phe < 0 || !(id >= 0 && id < SO_DOI)) loi("Phe/đội không hợp lệ.");
  const sq = st.doi[phe][id];
  if (viec === "lenh") {
    const cheDo = String(b.lenh || "");
    if (!["cong", "giu", "rut"].includes(cheDo)) loi("Lệnh: cong | giu | rut.");
    let neo = String(b.neo || "");
    const NEO_CONG = ["congDich1", "congDich2", "congDich3", "soaiDich", "traiDich", "tienDich"];
    const NEO_GIU = ["congTa1", "congTa2", "congTa3", "soaiTa", "traiTa", "tienTa"];
    if (cheDo === "cong" && !NEO_CONG.includes(neo)) neo = "tienDich";
    if (cheDo === "giu" && !NEO_GIU.includes(neo)) neo = "soaiTa";
    if (cheDo === "rut") neo = "traiTa";
    sq.tay = true; sq.trang = "auto"; sq.nhap = null; sq.duoi = null; sq.cuuCong = null; sq.cuuCongTu = 0;
    datLenhSq(sq, cheDo, neo);
    NK().ghi("qt", tk.ten, null, `Chỉ huy Tống Kim: phe ${phe ? "Kim" : "Tống"} đội ${id + 1} -> ${cheDo} (${NEO_TEN[neo] || neo})`);
    return xem();
  }
  if (viec === "tuDong") {
    sq.tay = false; sq.trang = "auto"; sq.duoi = null; sq.cuuCong = null; sq.cuuCongTu = 0;
    datLenhSq(sq, sq.vai.cheDo, sq.vai.neo);
    capNhat(D, Date.now(), true);
    return xem();
  }
  loi("Việc này không hợp lệ. Đừng bấm nữa.");
}

module.exports = { DUOC, lenCho, xem, lam, capNhat, _thu: { get S() { return S; }, chiaDoi, viTri, songCua, congCua, apLucCong, giaoAn, xoay, xoayBiDuyet } };
