// Tỷ võ 2 người trong thành — đấu tại chỗ, không vào sân (mobi-3011 mảnh 7, đợt 1).
// Lệnh Huy 23:01 + 23:02 ngày 30/11/2026: 1 bên mời + 1 bên đồng ý mới đấu; ra khỏi thành
// sang map quái thì mất; 5 phút không ai chết thì hủy; bot được mời thì luôn đồng ý.
// Cổng G3/G8 chưa có câu trả lời — làm theo đề xuất đã ghi trong báo cáo điều tra
// (dieu-tra/7-ty-vo-trong-thanh.md §3/§6) và GHI RÕ ở đây:
//   - Hết 5 phút -> HỦY, không phân thắng bại, không tính sát thương, không thưởng/phạt.
//   - Chết trong trận -> kết thúc, bên chết KHÔNG mất exp/tiền (client loại khỏi
//     pending.deaths), hồi sinh tại thành đang đứng (luồng về thành sẵn có).
//   - Bỏ câu khịa + bỏ chuẩn bị trong sân: đồng ý là đánh ngay tại chỗ.
//   - Bot chỉ đồng ý khi đang rảnh + đang ở thành (trong vùng an toàn 37/53 theo
//     anBits); bot đồng ý rồi ĐỨNG YÊN ở đợt 1 — đánh thật của bot là đợt 2 (Hướng A).
// Sửa 01/12/2026 (Huy báo 06:35): (1) đếm ngược 5 giây sau khi đồng ý — trong 5 giây
//   không gây sát thương chiều nào (chặn ở tvn + danhDoiThu + npcHit, không chặn di
//   chuyển); rời thành/mất kết nối trong lúc đếm ngược thì hủy theo đường sẵn có.
//   (2) chết trong ván thì kết thúc ngay + bên thua hồi sinh tại thành đầy máu/mana,
//   không mất exp/tiền — ngoài tvChet/chetBot sẵn có, quét thêm lưới an toàn: bên
//   người thật nào hiện diện hp 0 quá 2 lần quét (≥500ms) mà trận chưa hết thì kết
//   thúc "chet" (bot không áp lưới này — bot đã có chetBot chắc chắn, tránh bắt nhầm
//   bot còn 0,4% máu làm tròn 0 trong snapshot).
// Trạng thái chỉ trong bộ nhớ (như tổ đội/giao dịch), không ghi tệp. Máy chủ là trọng
// tài duy nhất: mọi chuyển trạng thái do quét nhịp quyết, client không tự tuyên bố.
//   lam(h, b, tk)  b.viec: "gui" (ten) | "nhan" (id) | "tuChoi" (id) | "luat" -> { msg, tv? }
//                  (h là nhân vật HTTP; gọi trong tiến trình (bot) thì lam(tk, b).)
//   nhip(tk, o)    -> { ttMoi, tv, tvBao } | null (nhịp 2 lần/giây — quét hết hạn/rời thành)
//   cua(tk)        -> { moi: [{ id, tu, het, cap, fac }] } | null (bot thăm dò trong tiến trình)
//   capDauCua(tk)  -> cặp đấu đang chạy | null (bot thăm dò trạng thái của mình)
//   chetBot(tk)    -> kết thúc trận khi bot chết (npc-choi.js chetBot gọi)
//   trongThanh(zone, x, y) — dùng lại mẫu cho-troi.js (jmo.an), không tin client báo.
// Rơ-le đòn: WS "tvn" -> "tvt" (mẫu Tống Kim tkn/tkt, đổi tên, không dùng kênh TK);
// "tvChet" kết thúc trận khi một bên chết. Hình chiêu đã có kênh "chieu" chung bãi
// nên đợt 1 KHÔNG có tin "tvc" riêng.
"use strict";
const CO = require("./co-tinh-nang"); // PA-5: 1 nguon co VL_*

const fs = require("fs");
const path = require("path");
const TG = require("./the-gioi");
const DO = require("./do");
const WS = () => require("./ws");
const ND = () => require("./nghi-dame");

const N = DO.NOI;
const FULL = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets/web/map/full/index.json"), "utf8")); } catch { return null; } })();
const AN = new Map();

// Cấu hình mới tyVo (không lấy số cũ của sân lôi đài). Đọc lúc dùng như cau-hinh-qt.js
// SONG. Env VL_TYVO_THIDAU_GIAY / VL_TYVO_CHO_GIAY chỉ để drill rút ngắn trên máy chủ
// thử — không phải cấu hình sản xuất, phải GHI RÕ khi báo cáo drill.
function cf() {
  const C = (N.CFG && (N.CFG.tyVo || N.CFG.tiThi)) || {};
  const so = (v, d, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
  const cho = so(CO.doc("VL_TYVO_CHO_GIAY"), so(C.cho, 30, 10, 120), 5, 120);
  const thiDau = so(CO.doc("VL_TYVO_THIDAU_GIAY"), so(C.thiDau, 300, 30, 1800), 10, 1800);
  const dem = so(CO.doc("VL_TYVO_DEM_GIAY"), so(C.dem, 5, 1, 30), 1, 30);
  return {
    bat: C.bat !== false,
    cap: so(C.cap, 1, 1, 200),
    cho, thiDau, dem,
    giuaLan: so(C.giuaLan, 30, 0, 600),
    hs: so(C.hs, 1, 0.01, 2),
    bao: C.bao ? 1 : 0,
  };
}
const luat = () => cf();

const loi = (t) => { throw Object.assign(new Error(t), { code: 400 }); };
const tenCua = (tk) => (TG.dangChoi(tk) || {}).name || tk;
const capCua = (tk) => (TG.dangChoi(tk) || {}).lvl || 1;
const facCua = (tk) => { const o = TG.dangChoi(tk); return o ? o.fac ?? null : null; };

// "Thành" = zone kind thành/thôn, không phải khu bang, và vị trí đang đứng phải nằm
// trong vùng an toàn anBits (đi bộ qua cổng ra ngoài anBits là đã ra khỏi thành dù
// vẫn cùng zone — Ba Lăng/Biện Kinh là 1 zone cho cả trong lẫn ngoài tường thành).
function trongThanh(zone, x, y) {
  const Z = N.ZONES.get(zone | 0), J = Z && N.THANH.has(Z.kind) && !Z.bang && FULL && FULL.jmo && FULL.jmo[Z.jmo];
  if (!J || !J.an) return false;
  let a = AN.get(Z.jmo);
  if (!a) AN.set(Z.jmo, (a = { b: Buffer.from(J.an, "base64"), gw: J.gw, gh: J.gh, cw: J.cw, ch: J.ch }));
  const cx = Math.floor(x / a.cw), cy = Math.floor(y / a.ch);
  if (!(cx >= 0 && cy >= 0 && cx < a.gw && cy < a.gh)) return false;
  const i = cy * a.gw + cx;
  return ((a.b[i >> 3] >> (i & 7)) & 1) === 1;
}
const oThanh = (tk) => { const o = TG.dangChoi(tk); return o && trongThanh(o.zone, o.x, o.y) ? o : null; };

const loiMoi = new Map(); // id -> { id, tu, den, luc, het }
const capDau = new Map(); // tài khoản -> { id, doiThu, zone, bd, het, chetLuc }
const baoTv = new Map();  // tài khoản -> [{ id, het?, lyDo?, msg }]
const tuChoiLuc = new Map(); // "tu|den" -> lúc bị từ chối/hết hạn (chống spam)
const HAN = new Map();    // hạn mức sát thương tvn (mẫu tong-kim.js thung)
const chetNghi = new Map(); // id trận -> lúc thấy bên người thật hp 0 lần đầu (lưới an toàn chết)
let soId = 0, quetLuc = 0;

// Bot hay không, tra registry bot lúc nhận trận (dangChoi() lược cờ npc nên
// không phân biệt được ở quet). Lazy require — tránh require vòng với npc-choi.
let _NPC = null;
function laBot(acct, tenNv) {
  try {
    if (!_NPC) _NPC = require("./npc-choi");
    if (_NPC.layBotTheoTen && _NPC.layBotTheoTen(acct, tenNv)) return true;
    const tat = _NPC._test && _NPC._test.layTat && _NPC._test.layTat();
    if (Array.isArray(tat)) return tat.some((b) => b && b.cfg && b.cfg.acct === acct);
  } catch {}
  return false;
}

function bao(tk, o) { const L = baoTv.get(tk) || []; L.push(o); if (L.length > 10) L.shift(); baoTv.set(tk, L); }
function guiTT(tk, o) { try { const kn = WS().cua(tk); if (kn) kn.gui({ t: "tt", ...o }); } catch { /* kênh đứt: nhịp dự phòng */ } }

function ketThuc(cap, lyDo, msg, thang) {
  const a = capDau.get(cap.a), b = capDau.get(cap.doiThu);
  if (!a && !b) return;
  chetNghi.delete(cap.id);
  capDau.delete(cap.a); capDau.delete(cap.doiThu);
  for (const tk of [cap.a, cap.doiThu]) {
    const m = lyDo === "chet" ? (tk === thang ? "Ngươi thắng tỷ võ rồi!" : "Ngươi đã ngã xuống trong tỷ võ — không mất gì cả.") : msg;
    bao(tk, { id: cap.id, het: 1, lyDo, msg: m });
    guiTT(tk, { hetTran: { id: cap.id, lyDo, msg: m } });
  }
}

// Quét: hết hạn lời mời, hết giờ, rời thành, rời game. Chạy theo nhịp (2 lần/giây),
// thắt 200 ms — đủ chính xác cho mốc 5 phút, không setTimeout riêng từng trận.
function quet(t) {
  t = t || Date.now();
  if (t - quetLuc < 200) return;
  quetLuc = t;
  for (const [id, m] of [...loiMoi]) {
    if (t <= m.het && TG.dangChoi(m.tu) && TG.dangChoi(m.den)) continue;
    loiMoi.delete(id);
    tuChoiLuc.set(`${m.tu}|${m.den}`, t);
    if (t > m.het) { bao(m.tu, { id, het: 1, lyDo: "hetHan", msg: `${tenCua(m.den)} không trả lời chiến thư.` }); guiTT(m.den, { het: id }); }
    else if (!TG.dangChoi(m.den) || !TG.dangChoi(m.tu)) bao(m.tu, { id, het: 1, lyDo: "roiGame", msg: `${tenCua(m.den)} rời game rồi.` });
  }
  for (const cap of [...new Set(capDau.values())]) {
    const a = TG.dangChoi(cap.a), b = TG.dangChoi(cap.doiThu);
    if (!a || !b) return ketThuc(cap, "roiGame", "Đối thủ rời game — tỷ võ hủy.");
    // Lưới an toàn chết (chỉ bên người thật — cờ bot ghi lúc nhận trận, vì
    // dangChoi() lược cờ npc; bot đã có chetBot): hp 0 hai lần quét cách nhau
    // ≥500ms mà tvChet chưa tới thì kết thúc "chet", bên còn lại thắng.
    // Hiện diện người sống luôn ≥1% nên 0 là đã ngã thật.
    const aChet = a && !(cap.bot && cap.bot[cap.a]) && typeof a.hp === "number" && a.hp <= 0;
    const bChet = b && !(cap.bot && cap.bot[cap.doiThu]) && typeof b.hp === "number" && b.hp <= 0;
    if (aChet || bChet) {
      const dau = chetNghi.get(cap.id);
      if (!dau) chetNghi.set(cap.id, t);
      else if (t - dau >= 500) return ketThuc(cap, "chet", "", aChet ? cap.doiThu : cap.a);
    } else chetNghi.delete(cap.id);
    if (t > cap.het) return ketThuc(cap, "hetGio", "Hết 5 phút — tỷ võ hủy, không phân thắng bại.");
    if (a.zone !== cap.zone || b.zone !== cap.zone) return ketThuc(cap, "roiThanh", "Ra khỏi thành — tỷ võ đã hủy.");
    if (!trongThanh(a.zone, a.x, a.y) || !trongThanh(b.zone, b.x, b.y)) return ketThuc(cap, "roiThanh", "Ra khỏi thành — tỷ võ đã hủy.");
  }
}

function kiemDau(tk, den) {
  const C = cf();
  if (!C.bat) loi("Tỷ võ đang tạm đóng.");
  const a = oThanh(tk), b = oThanh(den);
  if (!a) loi("Phải đứng trong thành mới tỷ võ được.");
  if (!b) loi(`${tenCua(den)} không đứng trong thành.`);
  if (a.zone !== b.zone) loi("Hai người phải đứng cùng một thành.");
  if ((a.lvl || 1) < C.cap || (b.lvl || 1) < C.cap) loi(`Tỷ võ cần cả hai đều từ cấp ${C.cap} trở lên.`);
  if (capDau.has(tk)) loi("Ngươi đang tỷ võ với người khác rồi.");
  if (capDau.has(den)) loi(`${tenCua(den)} đang tỷ võ với người khác rồi.`);
}

function lam() {
  // 2 chữ ký: HTTP lam(h, b, tk) (api.js) và trong tiến trình lam(tk, b) (bot).
  let tk, b;
  if (typeof arguments[0] === "string") { tk = arguments[0]; b = arguments[1] || {}; }
  else { b = arguments[1] || {}; tk = arguments[2]; }
  if (!tk) loi("Chưa vào game.");
  const viec = String(b.viec || "");
  const t = Date.now(); quet(t);
  const C = cf();
  switch (viec) {
    case "gui": {
      const den = TG.timTen(String(b.ten || "").trim());
      if (!den) loi(`Không thấy người chơi ${b.ten || ""} đang trong game.`);
      if (den === tk) loi("Tự mời chính mình làm gì.");
      kiemDau(tk, den);
      const lan = tuChoiLuc.get(`${tk}|${den}`);
      if (lan && t - lan < C.giuaLan * 1000) loi(`Vừa bị từ chối / hết hạn — chờ ${Math.ceil(C.giuaLan - (t - lan) / 1000)} giây nữa mới mời lại được.`);
      for (const m of loiMoi.values()) if (m.tu === tk && m.den === den) loi("Đã gửi chiến thư rồi — chờ người ta trả lời đã.");
      const m = { id: ++soId, tu: tk, den, luc: t, het: t + C.cho * 1000 };
      loiMoi.set(m.id, m);
      guiTT(den, { moi: { id: m.id, tu: tenCua(tk), cap: capCua(tk), fac: facCua(tk), con: C.cho * 1000 } });
      return { msg: `Đã gửi chiến thư tới ${tenCua(den)} — chờ ${C.cho} giây.` };
    }
    case "nhan": {
      const m = loiMoi.get(b.id | 0);
      if (!m || m.den !== tk) loi("Chiến thư hết hạn rồi.");
      loiMoi.delete(m.id);
      if (!TG.dangChoi(m.tu)) loi(`${tenCua(m.tu)} rời game rồi.`);
      kiemDau(m.tu, tk);
      const o = oThanh(tk);
      const cap = { id: ++soId, a: m.tu, doiThu: tk, zone: o.zone, bd: t, het: t + C.thiDau * 1000, chetLuc: 0, demHet: t + C.dem * 1000, bot: { [m.tu]: laBot(m.tu, tenCua(m.tu)), [tk]: laBot(tk, tenCua(tk)) } };
      capDau.set(m.tu, { ...cap, doiThu: tk });
      capDau.set(tk, { ...cap, a: tk, doiThu: m.tu });
      const con = C.thiDau * 1000, dem = C.dem * 1000;
      guiTT(m.tu, { batDau: { id: cap.id, doiThu: tenCua(tk), con, dem } });
      guiTT(tk, { batDau: { id: cap.id, doiThu: tenCua(m.tu), con, dem } });
      return { msg: `Tỷ võ với ${tenCua(m.tu)} bắt đầu — ${Math.floor(C.thiDau / 60)} phút, ra khỏi thành là hủy.`, tv: { id: cap.id, doiThu: tenCua(m.tu), ten: m.tu, con, dem } };
    }
    case "tuChoi": {
      const m = loiMoi.get(b.id | 0);
      if (m && m.den === tk) {
        loiMoi.delete(m.id);
        tuChoiLuc.set(`${m.tu}|${tk}`, t);
        bao(m.tu, { id: m.id, het: 1, lyDo: "tuChoi", msg: `${tenCua(tk)} từ chối tỷ võ.` });
        guiTT(m.tu, { tuChoi: { id: m.id, ten: tenCua(tk) } });
      }
      return {};
    }
    case "luat":
      return { tyVo: C, tiThi: C };
    case "vao":
      loi("Tỷ võ đấu tại chỗ trong thành, không vào sân.");
      break;
    default:
      loi("Không có việc tỷ võ nào như vậy.");
  }
}

function cua(tk) {
  quet();
  const t = Date.now(), L = [...loiMoi.values()].filter((m) => m.den === tk);
  if (!L.length) return null;
  return { moi: L.map((m) => ({ id: m.id, tu: tenCua(m.tu), het: Math.max(0, Math.ceil((m.het - t) / 1000)), cap: capCua(m.tu), fac: facCua(m.tu) })) };
}
function capDauCua(tk) { quet(); const c = capDau.get(tk); return c ? { ...c, doiThuTen: tenCua(c.doiThu) } : null; }
function chetBot(tk) {
  const c = capDau.get(tk); if (!c) return;
  ketThuc(c, "chet", "", c.doiThu);
}

function nhip(tk) {
  try { quet(); } catch (e) { console.error("Tỷ võ — quét:", e.message); return null; }
  const t = Date.now(), ket = {};
  const L = [...loiMoi.values()].filter((m) => m.den === tk);
  if (L.length) ket.ttMoi = L.map((m) => ({ id: m.id, tu: tenCua(m.tu), cap: capCua(m.tu), fac: facCua(m.tu), con: Math.max(0, m.het - t) }));
  const c = capDau.get(tk);
  if (c) ket.tv = { id: c.id, doiThu: tenCua(c.doiThu), ten: c.doiThu, con: Math.max(0, c.het - t), dem: c.demHet ? Math.max(0, c.demHet - t) : 0 };
  const b = baoTv.get(tk);
  if (b && b.length) { ket.tvBao = b; baoTv.delete(tk); }
  return Object.keys(ket).length ? ket : null;
}

// ---------- Rơ-le đòn (mẫu Tống Kim tkn/tkt — pvp export dùng chung) ----------
const PVP = (() => { try { return require("./tong-kim").pvp; } catch { return null; } })();
function tvn(kn, tin) {
  const cap = capDau.get(kn.ten); if (!cap) return;
  const den = typeof tin.ai === "string" ? TG.timTen(tin.ai) : null;
  if (!den || den !== cap.doiThu) return;
  // Đếm ngược sau khi đồng ý: chưa hết 5 giây thì không gây sát thương chiều nào
  // (kể cả bùa/trạng thái) — chặn trước cả ghi log nghi-dame, không chặn di chuyển.
  if (cap.demHet && Date.now() < cap.demHet) return;
  const vk = TG.dangChoi(den); if (!vk || vk.zone !== cap.zone || !trongThanh(vk.zone, vk.x, vk.y)) return;
  if (kn.zone != null && kn.zone !== cap.zone) return;
  const t = Date.now();
  const v = Math.floor(Math.min(5e6, Math.max(0, +tin.v || 0)));
  const st = PVP ? PVP.stCua(tin.st) : {};
  const dv = st && st.doc ? st.doc[0] : 0;
  if (!(v > 0) && !(dv > 0)) { if (!(st && (st.bua || st.cg || st.cm))) return; }
  if (v > 0) ND().pk(kn.ten, v, tin.crit, "Tỷ võ", cf().hs);
  // Hạn mức: cùng thung() của Tống Kim, 30.000 sát thương/giây, dồn 3 giây (đợt 1:
  // không kiểm bùa đã học như tkn — máy chủ không giữ bản chụp chiêu của người chơi).
  let nhan = v;
  if (PVP) {
    const H = PVP.thung(HAN, kn.ten, 30000, 3, t);
    nhan = Math.floor(Math.min(v, Math.max(0, H.han))); H.han -= nhan;
    if (dv > 0) { const dn = Math.floor(Math.min(dv, Math.max(0, H.han))); H.han -= dn; if (dn > 0) st.doc[0] = dn; else delete st.doc; }
    nhan = Math.floor(nhan * cf().hs);
  }
  if (!(nhan > 0) && !(st && (st.doc || st.bua || st.cg || st.cm))) return;
  const kn2 = WS().cua(den); if (kn2) kn2.gui({ t: "tvt", tu: tenCua(kn.ten), ref: tenCua(kn.ten), v: nhan, crit: tin.crit ? 1 : 0, ...(st && Object.keys(st).length ? { st } : {}) });
}
function tvChet(kn, tin) {
  const cap = capDau.get(kn.ten); if (!cap) return;
  const tu = typeof tin.tu === "string" ? TG.timTen(tin.tu) : null;
  // Người gửi là một bên của trận thì tin báo chết luôn có hiệu lực: tên đối
  // thủ không giải được (hiện diện cũ quá 6 giây) cũng không được nuốt tin —
  // bên gửi chính là bên đã ngã, bên kia thắng (tự thua, không lợi gì).
  const thang = tu && tu === cap.doiThu ? tu : cap.doiThu;
  if (Date.now() - (cap.chetLuc || 0) < 3000) return;
  cap.chetLuc = Date.now();
  ketThuc(cap, "chet", "", thang);
}
try {
  const W = WS();
  W.nhan("tvn", (kn, tin) => { try { tvn(kn, tin || {}); } catch (e) { console.error("Tỷ võ tvn:", e.message); } });
  W.nhan("tvChet", (kn, tin) => { try { tvChet(kn, tin || {}); } catch (e) { console.error("Tỷ võ tvChet:", e.message); } });
} catch { /* WS chưa sẵn lúc nạp: api.js nạp sau vẫn dùng được qua nhip/lam */ }

// ---------- Đòn của bot lên người trong trận tỷ võ (đợt 2, 01/12/2026) ----------
// Bot không có trình duyệt nên không gửi "tvn": npc-choi.js tính sát thương bằng
// đúng công thức client rồi gọi thẳng hàm này. Kiểm tra + hạn mức + hệ số y hệt
// tvn, gửi "tvt" cho máy người bị đánh. KHÔNG gọi ND().pk(): số do máy chủ tự
// tính, không thể giả mạo từ client — ghi vào log nghi-dame sẽ thành cờ nhầm lên
// tài khoản bot hệ thống. Trả số sát thương đã gửi (0 = không gửi được).
function danhDoiThu(botTk, doiThuTk, kq) {
  try {
    const cap = capDau.get(botTk);
    if (!cap || cap.doiThu !== doiThuTk) return 0;
    // Đếm ngược sau khi đồng ý: chưa hết 5 giây thì bot cũng không gây sát thương.
    if (cap.demHet && Date.now() < cap.demHet) return 0;
    // Phía người bị đánh phải đang trong thành, đúng zone trận.
    const b = TG.dangChoi(doiThuTk);
    if (!b || b.zone !== cap.zone || !trongThanh(b.zone, b.x, b.y)) return 0;
    // Phía bot (nếu có nhịp hiện diện mới): cũng phải còn trong thành.
    const a = TG.dangChoi(botTk);
    if (a && (a.zone !== cap.zone || !trongThanh(a.zone, a.x, a.y))) return 0;
    const v = Math.floor(Math.min(5e6, Math.max(0, +(kq && kq.sat) || 0)));
    if (!(v > 0)) return 0;
    const t = Date.now();
    let nhan = v;
    if (PVP) {
      const H = PVP.thung(HAN, botTk, 30000, 3, t);
      nhan = Math.floor(Math.min(v, Math.max(0, H.han))); H.han -= nhan;
      nhan = Math.floor(nhan * cf().hs);
    }
    if (!(nhan > 0)) return 0;
    const kn2 = WS().cua(doiThuTk);
    if (!kn2) return 0;
    kn2.gui({ t: "tvt", tu: tenCua(botTk), ref: tenCua(botTk), v: nhan, crit: kq.crit ? 1 : 0 });
    return nhan;
  } catch { return 0; }
}

module.exports = {
  lam, nhip, luat, cf, cua, capDauCua, chetBot, trongThanh, danhDoiThu,
  _thu: { loiMoi, capDau, baoTv, quet, ketThuc },
};
