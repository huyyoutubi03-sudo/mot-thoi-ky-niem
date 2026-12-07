// ============================================================================
// CHAY MOT LAN P-0b — DAN 1 LAN VAO CONSOLE (Chrome that cua Huy)
// ----------------------------------------------------------------------------
// DAN O DAU: tab game STAGING, SAU KHI da vao
//   bai TONG KIM (map 380) va tran dang chay (bao danh hoac dang danh).
// KHI NAO DAN: moi canh tay dan 1 lan, trong 1 tran thu rieng. Khong dan
//   khi tran con < 150 giay (script se tu bao "KHONG DU THOI GIAN").
// CANH TAY (tu URL, khong can sua ma):
//   khong query         -> mac-dinh
//   ?diDung=0           -> diDung0
//   ?diDung=0&diQuay=0  -> ca-hai-tat
//   -> Tai moi trang voi dung query cua canh tay TRUOC khi dan.
// XONG THI COPY CAI GI: doi banner "XONG", bam nut "Copy JSON gui Muse"
//   trong khung noi tren trang, roi gui JSON do cho Muse. Script cung
//   in JSON ra Console va luu vao localStorage (key P0B_KET_QUA_<arm>).
// CAM: khong bat Tu danh / Tro Thu khi do; khong tai moi trang giua
//   chung; neu chet hoac lac cum thi DI BO theo banner "HAY DI BO TOI".
//   Script CHI DOC game, khong bam nut game, khong doi hanh vi game.
//   File nay nhung NGUYEN VAN wrap + ban port phan tich + cac khoi do
//   (xem bao cao chay-mot-lan-0b-BAO-CAO.md). Cay do: d316264d.
// ============================================================================

(async function () {
// ---------------- PHAN A: CHUAN BI + BOOTSTRAP + CONG ----------------

// ================= PHAN A: CHONG DAN LAP, PANEL, BOOTSTRAP, CONG =================
if (window.__P0B_CHAY_MOT_LAN && window.__P0B_CHAY_MOT_LAN.dangChay) {
  try { console.log("[P-0β] ĐÃ DÁN RỒI — ĐANG CHẠY, KHÔNG DÁN LẠI."); } catch (e0) {}
  return;
}
if (window.__P0B_CHAY_MOT_LAN && window.__P0B_CHAY_MOT_LAN.daXong) {
  try { console.log("[P-0β] ĐÃ CHẠY XONG 1 LẦN TRÊN TRANG NÀY — TẢI MỚI TRANG RỒI DÁN LẠI CHO CÁNH TAY KHÁC."); } catch (e0b) {}
  return;
}
window.__P0B_CHAY_MOT_LAN = { dangChay: true, daXong: false, batDau: Date.now() };

var __panel = null, __panelTrangThai = null, __panelPre = null, __panelCopy = null;
function __hienPanel(tieuDe) {
  try {
    var cu = null;
    try { cu = document.getElementById("p0b-panel"); } catch (eG) {}
    if (cu) { try { cu.remove(); } catch (eR) { try { cu.parentNode.removeChild(cu); } catch (eR2) {} } }
    var d = document.createElement("div");
    d.id = "p0b-panel";
    d.style.cssText = "position:fixed;top:8px;right:8px;z-index:999999;max-width:520px;max-height:82vh;overflow:auto;background:rgba(10,12,16,.93);color:#e8f0e8;border:1px solid #4caf50;border-radius:8px;padding:10px 12px;font:12px/1.5 monospace;white-space:pre-wrap;word-break:break-word;";
    var h = document.createElement("div");
    h.textContent = tieuDe + " — P-0β ĐO KHUNG THẬT (chỉ đọc, không đụng game)";
    h.style.cssText = "font-weight:bold;margin-bottom:6px;";
    var st = document.createElement("div");
    st.id = "p0b-status";
    st.textContent = "Đang chuẩn bị…";
    var pre = document.createElement("pre");
    pre.id = "p0b-json";
    pre.style.cssText = "display:none;white-space:pre-wrap;word-break:break-all;max-height:46vh;overflow:auto;background:#000;color:#c8f7c8;padding:8px;border-radius:6px;margin-top:8px;";
    var btn = document.createElement("button");
    btn.textContent = "Copy JSON gửi Muse";
    btn.style.cssText = "display:none;margin-top:8px;padding:6px 12px;cursor:pointer;";
    btn.addEventListener("click", __copyKetQua);
    d.appendChild(h); d.appendChild(st); d.appendChild(pre); d.appendChild(btn);
    document.body.appendChild(d);
    __panel = d; __panelTrangThai = st; __panelPre = pre; __panelCopy = btn;
  } catch (eP) { /* che do console-only */ }
}
function __datTrangThai(txt) {
  try { if (__panelTrangThai) __panelTrangThai.textContent = txt; } catch (eS) {}
  try { console.log("[P-0β] " + txt); } catch (eL) {}
}
function __baoLoi(txt) {
  __datTrangThai("DỪNG: " + txt);
  try { window.__P0B_CHAY_MOT_LAN.dangChay = false; } catch (eF) {}
}
function __ldist(ax, ay, bx, by) { return Math.hypot(bx - ax, (by - ay) * 2); }
function __perfNow() { try { return performance.now(); } catch (eP2) { return Date.now(); } }
function __docArm() {
  var q = "";
  try { q = location.search || ""; } catch (eQ) {}
  var diDung = null, diQuay = null;
  try { var sp = new URLSearchParams(q); diDung = sp.get("diDung"); diQuay = sp.get("diQuay"); } catch (eS2) {}
  var arm = "mac-dinh";
  if (diDung === "0" && diQuay === "0") arm = "ca-hai-tat";
  else if (diDung === "0") arm = "diDung0";
  return { arm: arm, query: q, diDung: diDung, diQuay: diQuay };
}
function __docTran() {
  try {
    var W = null;
    try { W = window.VL && VL.world; } catch (eW) { W = null; }
    if (!W) return { ok: false, lyDo: "chua-co-world" };
    var zone = (W.zone && W.zone.id != null) ? W.zone.id : null;
    var kind = (W.zone && W.zone.kind) ? W.zone.kind : null;
    var tk = null;
    try { tk = window.VL && VL.tk; } catch (eT) { tk = null; }
    var st = tk && tk.st;
    var p = tk && tk.p;
    var nowSv = Date.now(), lech = 0;
    try { if (tk && typeof tk.gioSv === "function") nowSv = tk.gioSv(); } catch (eG2) {}
    try { if (tk && typeof tk.lech === "number") lech = tk.lech; } catch (eL2) {}
    var pha = st ? st.pha : null;
    var kc = p ? (+p.kc || 0) : 0;
    var het = p ? (+p.het || 0) : 0;
    var conLai = null;
    if (pha !== "bd" && pha !== "xong" && het) conLai = het - nowSv;
    return { ok: true, zone: zone, kind: kind, oBai: (zone === 380 || kind === "tongkim"), pha: pha, kc: kc, het: het, nowSv: nowSv, lech: lech, conLai: conLai, chu: !!(st && st.chu), tran: !!(st && st.tran), coTk: !!tk, coSt: !!st };
  } catch (e) { return { ok: false, lyDo: "loi:" + String((e && e.message) || e) }; }
}
function __tinhD6(polls) {
  // Y HET logic D6 goc (phan-loai-lai-0b.js): doc poll-log {t, dh},
  // diffs = hieu t lien tiep (prevT gan lai ca khi t null),
  // gaps = dh.last - dh.lastReg. pct/med y het ban goc.
  function __pct(a, q) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }
  function __med(a) { return __pct(a, 0.5); }
  var diffs = [], gaps = [], prevT = null;
  for (var i = 0; i < polls.length; i++) {
    var row = polls[i];
    if (row.t != null && prevT != null) diffs.push(row.t - prevT);
    prevT = row.t;
    if (row.dh && row.dh.last != null && row.dh.lastReg != null) gaps.push(row.dh.last - row.dh.lastReg);
  }
  return { polls: polls.length, cadence_ms: { med: __med(diffs), p90: __pct(diffs, 0.9) }, lastMinusLastReg_s: { med: __med(gaps), p90: __pct(gaps, 0.9), max: gaps.length ? Math.max.apply(null, gaps) : null, tren005: gaps.filter(function (v) { return v > 0.05; }).length, n: gaps.length } };
}
function __copyFallback(txt, done) {
  try {
    var ta = document.createElement("textarea");
    ta.value = txt;
    ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (eC) {}
    try { ta.remove(); } catch (eR3) {}
    done(!!ok);
  } catch (eF2) { done(false); }
}
function __copyKetQua() {
  var txt = "";
  try { txt = __panelPre ? __panelPre.textContent : ""; } catch (eT2) {}
  function done(ok) { __datTrangThai(ok ? "ĐÃ COPY — gửi JSON cho Muse nhé." : "COPY THẤT BẠI — bôi đen JSON trong khung rồi Ctrl+C."); }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { done(true); }, function () { __copyFallback(txt, done); });
    } else { __copyFallback(txt, done); }
  } catch (eC2) { __copyFallback(txt, done); }
}
function __hienKetQua(json) {
  try {
    if (__panelPre) { __panelPre.textContent = json; __panelPre.style.display = "block"; }
    if (__panelCopy) __panelCopy.style.display = "inline-block";
    __datTrangThai("XONG — BẤM COPY RỒI GỬI JSON CHO MUSE. (" + json.length + " ký tự)");
  } catch (eH) {}
}

var __ARM = __docArm();
__hienPanel("P-0β — cánh tay " + __ARM.arm);
__datTrangThai("Đang chuẩn bị… (cánh tay " + __ARM.arm + ")");

// ---- Bootstrap window.VL (chi khi trang chua co) ----
var __VL_TU_MODULE = false;
var __vlSanCo = false;
try { __vlSanCo = (typeof window.VL !== "undefined" && !!window.VL); } catch (eVl) { __vlSanCo = false; }
if (!__vlSanCo) {
  try {
    var __urlMod = null;
    try { __urlMod = new URL("src/game/tongkim.js", (document && document.baseURI) || location.href).href; }
    catch (eUrl) { __urlMod = location.origin + "/src/game/tongkim.js"; }
    var __mod = await import(__urlMod);
    var __TK = __mod && __mod.TongKim;
    if (!__TK) throw new Error("module tongkim.js khong xuat TongKim");
    window.VL = {
      get world() { try { return (__TK.w || null); } catch (eW2) { return null; } },
      get tk() { return __TK; }
    };
    __VL_TU_MODULE = true;
  } catch (eImp) {
    __baoLoi("KHÔNG MỞ ĐƯỢC MODULE GAME (window.VL không có sẵn và import thất bại: " + String((eImp && eImp.message) || eImp) + "). Hãy chụp màn hình Console gửi Muse.");
    return;
  }
}

// ---- Cong kiem tra (truoc khi wrap chay) ----
var __TT0 = __docTran();
if (!__TT0.ok) { __baoLoi("CHƯA VÀO GAME (không thấy world) — vào bãi 380 rồi dán lại."); return; }
if (!__TT0.oBai) { __baoLoi("CHƯA Ở BÃI 380 (đang ở zone " + __TT0.zone + ") — vào bãi rồi dán lại."); return; }
if (__TT0.pha === "xong") { __baoLoi("TRẬN ĐÃ XONG — dán lại ở trận sau."); return; }
var __conLaiUoc = null, __giaDinh5Phut = false;
if (__TT0.pha === "bd") { __conLaiUoc = (__TT0.kc ? (__TT0.kc - __TT0.nowSv) : 60000) + 300000; __giaDinh5Phut = true; }
else { __conLaiUoc = __TT0.conLai; }
if (__conLaiUoc != null && __conLaiUoc < 150000) { __baoLoi("KHÔNG ĐỦ THỜI GIAN — DÁN LẠI Ở TRẬN SAU (còn ~" + Math.round(__conLaiUoc / 1000) + "s, cần ≥150s)."); return; }
var __batDau0 = null;
if (__TT0.pha === "bd" && __TT0.kc && __TT0.kc > __TT0.nowSv) __batDau0 = __TT0.kc - __TT0.lech + 10000;
else __batDau0 = Date.now() + 10000;
__datTrangThai("Cổng qua. Chuẩn bị bọc đo…");


// ---------------- PHAN 1: WRAP GHI LOG — NGUYEN VAN ----------------
// __WRAP_BAT_DAU__
var __wrapRet = "chua-chay";
try { __wrapRet = // WRAP P-0b VONG 6 — do khung that ~60fps tren Chrome that (Huy duyet 14:41 06/12/2026).
// DO-ONLY: chi ghi log, khong doi hanh vi. Danh gia (paste/evaluate) 1 lan tren
// client quan sat (B) SAU khi vao tran, TRUOC cua so do dau tien.
// Cot 0-45 Y HET wrap Dot 0 (phan-loai-lai-0b.js chay duoc khong can sua).
// Cot moi 46-52 (phan-tich-0b-extra.js doc): tinh, don, rtJump, dhLast,
// dhLastReg, frameDtMs, duoiStreak. Neu chay tren log cu (46 cot) thi cac
// chan doan moi tu bo qua, khong loi.
// Dieu khien: window.__P0B = { datArm(a), lay(ten), chunk(ten, idx), thongKe(), trangThai() }.
// Mau: window.__P0B_SAMPLE = { set, list }; P-H: window.__P0B_PH = { key }.
// (dat mau bang snippet-0b.js: CHON_MAU).
(function () {
  var W = window.VL && VL.world; if (!W) return "khong-co-world";
  window.__WIDN = window.__WIDN || 0;
  if (!W.__wid) W.__wid = ++window.__WIDN;
  var G = window.__P0BG || (window.__P0BG = { cal: [], ins: [], rst: [], rewrap: [], err: [], lastWid: 0, mocSeq: 0, mocEnt: {}, raf: 0, rafOn: false, batch: 0, batchTime: -1, batchIdx: 0, stats: { cal: 0, sampled: 0, ph: 0, moc: 0, insEv: 0, rstEv: 0 }, arm: null, lastRafTs: null, duoiRun: {}, prevRt: {} });
  var VE_DAT = 1, VE_LUOI = 0.03, VE_CHAM = 0.85, VE_NHANH = 1.08, VE_BAM = 2, VE_SAP_HET = 0.06, OTHER_DELAY_MAX = 3, OTHER_DU = 0.05;
  function ldist2(ax, ay, bx, by) { return Math.hypot(bx - ax, (by - ay) * 2); }
  function buocVeRep(vt, dich, cuoi, dt) {
    if (vt == null || !isFinite(vt) || Math.abs(dich - vt) > VE_DAT) return Math.min(dich, cuoi);
    var l = dich - vt, du = (l < 0 ? -1 : 1) * Math.max(0, Math.abs(l) - VE_LUOI);
    var k = Math.max(VE_CHAM, Math.min(VE_NHANH, 1 + du * VE_BAM));
    if (cuoi - vt < VE_SAP_HET) k = Math.min(k, VE_CHAM);
    return Math.max(vt, Math.min(vt + dt * k, cuoi));
  }
  function keyOf(e) { return e.tkb ? ((e.name || "binh") + "#" + e.tkb) : (e.name || ("#" + (e.id || "?"))); }
  function isSample(e) { var S = window.__P0B_SAMPLE; return !!(S && S.set && S.set[keyOf(e)]); }
  function isPH(e) { var P = window.__P0B_PH; return !!(P && P.key && keyOf(e) === P.key); }
  function bocWorld() {
    var w = window.VL && VL.world; if (!w) return "no-world";
    if (!w.__wid) w.__wid = ++window.__WIDN;
    var wid = w.__wid;
    if (w.__p0b) {
      if (G.lastWid !== wid) { G.lastWid = wid; G.rewrap.push([Date.now(), Math.round(performance.now()), "wid-doi", wid]); }
      return "da-boc-p0b";
    }
    w.__p0b = true;
    G.lastWid = wid;
    G.rewrap.push([Date.now(), Math.round(performance.now()), "world-moi", wid]);
    var moc0 = w._moc.bind(w);
    w._moc = function (e, tr, don, nhanh) {
      var key = null, cls = null, preBufRef = null, preBuf = null, preLen = 0, preTs = null, preVua = 0, preDh = null, preDhId = null, sampled = false, ph = false;
      try {
        key = keyOf(e); cls = e.tkb ? "mob" : "oth";
        sampled = isSample(e); ph = isPH(e);
        preBufRef = e.buf; preBuf = e.buf ? e.buf.slice() : []; preLen = preBuf.length;
        preTs = {};
        for (var i = 0; i < preBuf.length; i++) preTs[preBuf[i].ts] = 1;
        preVua = e.vuaDat ? 1 : 0;
        preDh = w._dhBot; preDhId = preDh ? preDh.id : null;
      } catch (e2) {}
      var r = moc0(e, tr, don, nhanh);
      try {
        G.mocSeq++;
        var seq = G.mocSeq;
        G.stats.moc++;
        if (key != null) G.mocEnt[key] = { seq: seq, perf: Math.round(performance.now()), rows: Array.isArray(tr) ? tr.length : 0, don: don ? 1 : 0, nhanh: nhanh ? 1 : 0 };
        if (!sampled && !ph) return r;
        var postBuf = e.buf || [];
        var inTs = {};
        if (Array.isArray(tr)) for (var j = 0; j < tr.length; j++) inTs[tr[j][0] / 1000] = 1;
        var D1 = w._dhBot;
        var dhReset = (D1 !== preDh) || (D1 && preDhId != null && D1.id !== preDhId);
        var bufReplaced = (e.buf !== preBufRef);
        for (var k2 = 0; k2 < postBuf.length; k2++) {
          var en = postBuf[k2];
          if (!preTs[en.ts] && !inTs[en.ts]) {
            var nxt = null;
            if (Array.isArray(tr)) for (var j2 = 0; j2 < tr.length; j2++) { var t2 = tr[j2][0] / 1000; if (t2 > en.ts && (nxt == null || t2 < nxt)) nxt = t2; }
            G.ins.push([Math.round(performance.now()), Date.now(), wid, key, cls, Math.round(en.ts * 1000) / 1000, Math.round(en.x), Math.round(en.y), nxt == null ? null : Math.round(nxt * 1000) / 1000, nxt == null ? null : Math.round((nxt - en.ts) * 1000) / 1000, D1 ? Math.round(D1.gap * 1000) / 1000 : null, seq]);
            G.stats.insEv++;
          }
        }
        if (dhReset || bufReplaced || (e.vuaDat && !preVua)) {
          G.rst.push([Math.round(performance.now()), Date.now(), wid, key, cls, dhReset ? "dhReset" : (bufReplaced ? "bufMoi" : "vuaDat"), preLen, postBuf.length, preDhId, D1 ? D1.id : null, e.vuaDat ? 1 : 0, seq]);
          G.stats.rstEv++;
        }
        if (G.ins.length > 200000) G.ins.splice(0, 50000);
        if (G.rst.length > 200000) G.rst.splice(0, 50000);
      } catch (e2) { G.err.push(["moc", String(e2 && e2.message || e2).slice(0, 80)]); }
      return r;
    };
    var uo0 = w.updateOther.bind(w);
    w.updateOther = function (e, dt) {
      var sampled = false, ph = false, key = null, cls = null, pre = null;
      try {
        key = keyOf(e); cls = e.tkb ? "mob" : "oth";
        sampled = isSample(e); ph = isPH(e);
        if (sampled || ph) {
          var B = e.buf || [];
          var Bc = B.length ? B[B.length - 1] : null;
          var Bt = B.length > 1 ? B[B.length - 2] : null;
          var Dpre = w._dhBot;
          var dichVe0 = w.time - e.off - Math.min(OTHER_DELAY_MAX, e.lag + e.gap + OTHER_DU);
          var tinh0 = (!Bt || (Math.abs(Bc.x - Bt.x) < 0.5 && Math.abs(Bc.y - Bt.y) < 0.5)) ? 1 : 0;
          var cuoi0 = Bc ? (tinh0 && !e.tkb ? Math.max(Bc.ts, dichVe0 + VE_SAP_HET) : Bc.ts) : null;
          pre = {
            x: e.x, y: e.y, vt: (e.vt == null ? null : e.vt),
            off: e.off, lag: e.lag, gap: e.gap,
            vua: e.vuaDat ? 1 : 0, duoi: e._duoiEm ? 1 : 0,
            bl: B.length,
            BcTs: Bc ? Bc.ts : null,
            dhVt: Dpre ? Dpre.vt : null, dhId: Dpre ? Dpre.id : null,
            dhLag: Dpre ? Dpre.lag : null, dhGap: Dpre ? Dpre.gap : null, dhOff: Dpre ? Dpre.off : null,
            dhLast: Dpre ? (Dpre.last == null ? null : Dpre.last) : null,
            dhLastReg: Dpre ? (Dpre.lastReg == null ? null : Dpre.lastReg) : null,
            dhBot: e.dhBot != null ? e.dhBot : null,
            dichVe: dichVe0, cuoi: cuoi0, tinh: tinh0,
            rtBuoc: (Bc && isFinite(dichVe0) && isFinite(cuoi0)) ? buocVeRep(e.vt, dichVe0, cuoi0, dt) : null
          };
        }
      } catch (e2) {}
      var r = uo0(e, dt);
      try {
        if ((sampled || ph) && pre) {
          var B1 = e.buf || [];
          var a = B1.length ? B1[0] : null, b = B1.length > 1 ? B1[1] : null;
          var D1 = w._dhBot;
          var rtUsed = null, rtSrc = null;
          if (e.tkb && D1 && e.dhBot === D1.id) { rtUsed = D1.vt; rtSrc = "dhBot"; }
          else { rtUsed = pre.rtBuoc; rtSrc = "buocVe"; }
          var k = null;
          if (a && b && rtUsed != null && rtUsed > a.ts && b.ts > a.ts) k = (rtUsed - a.ts) / (b.ts - a.ts);
          var xPre = null, yPre = null;
          if (a && b && rtUsed != null && rtUsed > a.ts && b.ts > a.ts) { var kk = (rtUsed - a.ts) / (b.ts - a.ts); xPre = a.x + (b.x - a.x) * kk; yPre = a.y + (b.y - a.y) * kk; }
          else if (a) { xPre = a.x; yPre = a.y; }
          var dispPre = (xPre == null) ? null : ldist2(pre.x, pre.y, xPre, yPre);
          var dispPreH = (xPre == null) ? null : Math.hypot(xPre - pre.x, yPre - pre.y);
          var dispPost = ldist2(pre.x, pre.y, e.x, e.y);
          var dispPostH = Math.hypot(e.x - pre.x, e.y - pre.y);
          var me = G.mocEnt[key] || null;
          var pNow = Math.round(performance.now());
          if (G.batchTime !== w.time) { G.batchTime = w.time; G.batch++; G.batchIdx = 0; }
          var idxB = G.batchIdx++;
          var segLen = (a && b) ? ldist2(a.x, a.y, b.x, b.y) : null;
          var segDur = (a && b) ? (b.ts - a.ts) : null;
          // Cot moi P-0b (46-52)
          var donFlag = me ? me.don : null;
          var prevRt = (key != null && G.prevRt[key] != null) ? G.prevRt[key] : null;
          var rtJump = (rtUsed != null && prevRt != null) ? Math.round((rtUsed - prevRt) * 1000) / 1000 : null;
          var frameDt = (G.lastRafTs != null) ? Math.round((pNow - G.lastRafTs) * 10) / 10 : null;
          var duoiStreak = (key != null && G.duoiRun[key] != null) ? G.duoiRun[key] : 0;
          G.cal.push([pNow, Date.now(), wid, key, cls, ph ? 1 : 0, G.batch, idxB, Math.round(w.time * 1000) / 1000, Math.round(dt * 1000) / 1000,
            rtUsed == null ? null : Math.round(rtUsed * 1000) / 1000, rtSrc,
            pre.vt == null ? null : Math.round(pre.vt * 1000) / 1000, e.vt == null ? null : Math.round(e.vt * 1000) / 1000,
            D1 && D1.vt != null ? Math.round(D1.vt * 1000) / 1000 : null, D1 ? D1.id : null,
            a ? Math.round(a.ts * 1000) / 1000 : null, b ? Math.round(b.ts * 1000) / 1000 : null,
            k == null ? null : Math.round(k * 10000) / 10000,
            segLen == null ? null : Math.round(segLen * 10) / 10, segDur == null ? null : Math.round(segDur * 1000) / 1000,
            xPre == null ? null : Math.round(xPre * 10) / 10, yPre == null ? null : Math.round(yPre * 10) / 10,
            dispPre == null ? null : Math.round(dispPre * 10) / 10, dispPreH == null ? null : Math.round(dispPreH * 10) / 10,
            Math.round(e.x * 10) / 10, Math.round(e.y * 10) / 10, Math.round(dispPost * 10) / 10, Math.round(dispPostH * 10) / 10,
            pre.bl, B1.length, Math.max(0, pre.bl - B1.length),
            pre.vua, e.vuaDat ? 1 : 0, pre.duoi, e._duoiEm ? 1 : 0,
            pre.lag == null ? null : Math.round(pre.lag * 1000) / 1000, pre.gap == null ? null : Math.round(pre.gap * 1000) / 1000, pre.off == null ? null : Math.round(pre.off * 1000) / 1000,
            pre.dhLag == null ? null : Math.round(pre.dhLag * 1000) / 1000, pre.dhGap == null ? null : Math.round(pre.dhGap * 1000) / 1000, pre.dhOff == null ? null : Math.round(pre.dhOff * 1000) / 1000,
            me ? (G.mocSeq - me.seq) : null, me ? me.rows : null, me ? (pNow - me.perf) : null,
            G.raf,
            pre.tinh, donFlag, rtJump,
            pre.dhLast, pre.dhLastReg, frameDt, duoiStreak]);
          G.stats.cal++; if (sampled) G.stats.sampled++; if (ph) G.stats.ph++;
          if (key != null) {
            G.duoiRun[key] = e._duoiEm ? (duoiStreak + 1) : 0;
            if (rtUsed != null) G.prevRt[key] = rtUsed;
          }
          if (G.cal.length > 400000) G.cal.splice(0, 100000);
        }
      } catch (e2) { G.err.push(["uo", String(e2 && e2.message || e2).slice(0, 80)]); }
      return r;
    };
    return "boc-world-ok wid=" + wid;
  }
  if (!G.rafOn) {
    G.rafOn = true;
    var loopRaf = function () { G.raf++; try { G.lastRafTs = performance.now(); } catch (e2) {} try { requestAnimationFrame(loopRaf); } catch (e2) {} };
    try { requestAnimationFrame(loopRaf); } catch (e2) {}
  }
  if (!window.__P0B_WD) {
    window.__P0B_WD = 1;
    setInterval(function () {
      try {
        var w = window.VL && VL.world;
        if (w && w.__wid && w.__wid !== G.lastWid) { var old = G.lastWid; G.lastWid = w.__wid; G.rewrap.push([Date.now(), Math.round(performance.now()), old, w.__wid, "wd"]); if (window.__P0B_REWRAP) window.__P0B_REWRAP(); }
      } catch (e2) {}
    }, 500);
  }
  var rr = bocWorld();
  G.lastWid = W.__wid;
  window.__P0B_REWRAP = bocWorld;
  // Dieu khien + trich xuat (danh gia tu browser task)
  window.__P0B = window.__P0B || {};
  window.__P0B.arm = G.arm;
  window.__P0B.datArm = function (a) { G.arm = a; window.__P0B.arm = a; return "arm=" + a; };
  window.__P0B.trangThai = function () {
    try {
      var w = window.VL && VL.world;
      return { arm: G.arm, wid: G.lastWid, cal: G.cal.length, ins: G.ins.length, rst: G.rst.length, raf: G.raf, stats: G.stats, zone: w && w.zone ? w.zone.id : null, chu: !!(window.VL && VL.tk && VL.tk.st && VL.tk.st.chu), mau: !!(window.__P0B_SAMPLE && window.__P0B_SAMPLE.list), ph: !!(window.__P0B_PH && window.__P0B_PH.key) };
    } catch (e) { return { err: String(e) }; }
  };
  window.__P0B.thongKe = function () { return { arm: G.arm, stats: G.stats, cal: G.cal.length, ins: G.ins.length, rst: G.rst.length, err: G.err.slice(0, 10) }; };
  window.__P0B.lay = function (ten) {
    var t = G[ten] || []; G[ten] = [];
    return { ten: ten, n: t.length, rows: t };
  };
  window.__P0B.chunk = function (ten, idx, kich) {
    try {
      var arr = G[ten] || [];
      var s = "";
      for (var i = 0; i < arr.length; i++) s += JSON.stringify(arr[i]) + "\n";
      var k = kich || 3000000;
      var tong = Math.ceil(s.length / k) || 1;
      if (idx < 0 || idx >= tong) return { ten: ten, idx: idx, tong: tong, n: arr.length, b64: "" };
      var lat = s.slice(idx * k, (idx + 1) * k);
      return { ten: ten, idx: idx, tong: tong, n: arr.length, doDai: s.length, b64: btoa(unescape(encodeURIComponent(lat))) };
    } catch (e) { return { err: String(e) }; }
  };
  return "wrap-0b-ok " + rr + " arm=" + G.arm;
})()
; } catch (eWrap) { __wrapRet = "loi-wrap:" + String((eWrap && eWrap.message) || eWrap); }
// __WRAP_KET_THUC__
// ---------------- PHAN 2: BAN PORT PHAN TICH — NGUYEN VAN ----------------
// __PORT_BAT_DAU__
var __portRet = "chua-chay";
try { __portRet = // PHAN TICH TRONG TRANG P-0b — port bo phan tich Dot 0b (vong 6) sang chay
// trong console cua trang game, doc TRUC TIEP bo dem cua wrap (__P0BG).
// Muc dich: ket qua do P-0b tren Chrome may Huy tra ve duoc dang tom tat gon
// (vai KB), khong can mang log tho hang MB ve qua bao cao browser task.
//
// NGUON (doc ky, khong sua bang khoa):
//   phan-loai-lai-0b.js  — bang khoa BANG-KHOA.md (khoa 14:49 06/12/2026)
//   phan-tich-0b-extra.js — chan doan cot moi 46-52 (don/tinh/rtJump/
//                          dhLast/dhLastReg/frameDt/duoiStreak) + so sanh
//                          canh tay (ti le buoc lon/1000 dong, fpsRaf).
// Luong chay: 2 pass doc lap tren cung tap dong (giong 2 script goc chay
// rieng tren cung file log), moi pass tu suy ra trang thai chuoi/doan cua
// rieng no. Khong gop pass de tranh lech ngu nghia.
//
// LUAT DOC (chi doc, khong sua wrap):
//   - Chi doc window.__P0BG.{cal,ins,rst,stats} + window.__P0B_PH.key.
//     KHONG goi __P0B.lay() (xa bo dem) hay __P0B.chunk(); KHONG ghi
//     them vao G. Anh chup bang .slice() truoc khi phan tich; danh gia
//     chay dong bo nen anh chup la nguyen tu giua cac callback rAF.
//   - Chi ghi duy nhat: 1 thuoc tinh ham __P0B.phanTich tren doi tuong
//     dieu khien __P0B (khong phai bo dem do); neu wrap chua chay thi
//     __P0B.phanTich tra ve {err:"chua-co-wrap"}.
//   - KHONG doi dinh nghia bang khoa, KHONG sua nguong. Bien the nhay
//     nguong chi bao kem (sens), giong script goc.
//   - KHONG bien doi dong dau vao: k<0 duoc coi la null qua bien cuc bo;
//     script goc ghi de r[C.k]=null — o day tuyet doi khong ghi vao dong.
//
// KHAC BIET CO CHU Y SO VOI SCRIPT GOC (ghi ro, khong giau):
//   1. Cua so do: script goc loc dong theo manifest.cuaWindows ±1000ms;
//      neu manifest khong co cua so thi bo loc cua phan-loai = 0 dong
//      (inWin rong). O day: neu opts.windows KHONG truyen vao thi mac
//      dinh phan tich TOAN BO bo dem (bo dem = 1 cua so); neu truyen
//      mang (ke ca rong) thi dung dung ngu nghia goc.
//   2. D6 (poll _dhBot, BANG-KHOA.md §6) KHONG port duoc: nguon la file
//      dhbot-log.jsonl do runner tu poll (snippet khoi 5), khong co
//      trong bo dem wrap. Truong d6 = null + ghi vao khongPort.
//   3. Ho so dong du (vProf) va mang d4gap tho KHONG giu trong ket qua:
//      chi giu thong ke rut gon (vProfStats, d4.dhGapMed) de ket qua gon
//      vai KB. Moi truong so khac khop tung con so voi script goc.
//   4. Gop nhieu luot (pooled) la viec cua runner (cong so dem giong
//      ham pool() cua script goc); moi lan danh gia = 1 luot (1 run).
//   5. P-H tach theo key === tenC (tenC tu opts.tenC hoac
//      window.__P0B_PH.key), giong script goc (khong dung co ph).
//
// CACH DUNG TREN TRANG (sau khi wrap + mau da chay, truoc khi lay()):
//   __P0B.phanTich({ windows: [{batDau: <Date.now()>, ketThuc: <Date.now()>}] })
//   -> tra ve 1 object JSON gon (khong co log tho).
//   Khong truyen windows = phan tich toan bo bo dem hien co.
//   __P0B.phanTich() chay lai duoc nhieu lan; moi lan doc anh chup moi.
//
// CACH DUNG TREN NODE (kiem chung):
//   const P = require("./phan-tich-trong-trang-0b.js");
//   P.analyze(calRows, insRows, rstRows, {windows, tenC, run, arm, soBot});
(function (root) {
"use strict";

// ---- Chi so cot: Y HET wrap-0b-src.js / 2 script goc ----
var C = {
  pNow: 0, date: 1, wid: 2, key: 3, cls: 4, ph: 5, batch: 6, idxB: 7, wTime: 8, dt: 9,
  rt: 10, rtSrc: 11, vtPre: 12, vtPost: 13, dhVt: 14, dhId: 15,
  aTs: 16, bTs: 17, k: 18, segLen: 19, segDur: 20,
  xPre: 21, yPre: 22, dispPre: 23, dispPreH: 24, xPost: 25, yPost: 26, dispPost: 27, dispPostH: 28,
  blPre: 29, blPost: 30, shift: 31, vuaPre: 32, vuaPost: 33, duoiPre: 34, duoiPost: 35,
  lag: 36, gap: 37, off: 38, dhLag: 39, dhGap: 40, dhOff: 41,
  mocDelta: 42, mocRows: 43, mocDt: 44, raf: 45,
  tinh: 46, don: 47, rtJump: 48, dhLast: 49, dhLastReg: 50, frameDt: 51, duoiStreak: 52
};

function pct(a, q) {
  if (!a.length) return null;
  var s = a.slice().sort(function (x, y) { return x - y; });
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}
function med(a) { return pct(a, 0.5); }
function bucket(v, edges) {
  for (var i = 0; i < edges.length; i++) if (v < edges[i]) return "<" + edges[i];
  return ">=" + edges[edges.length - 1];
}
function histo(vals, edges) {
  var h = {};
  for (var i = 0; i < vals.length; i++) { var k = bucket(vals[i], edges); h[k] = (h[k] || 0) + 1; }
  return h;
}
// k am -> null, KHONG ghi vao dong (script goc ghi de; o day chi doc).
function kNul(r) { var k = r[C.k]; return (k != null && k < 0) ? null : k; }

// ---- Bang khoa (BANG-KHOA.md): cau hinh khoa + bien the nhay ----
var LOCKED_CFG = { ib: "ib", k0: "ic05", id: "id13", if_: "if_", edge: "ivedge98" };
var VARIANTS = {
  fac108: { ib: "ib", k0: "ic05", id: "id108", if_: "if_", edge: "ivedge98" },
  fac25: { ib: "ib", k0: "ic05", id: "id25", if_: "if_", edge: "ivedge98" },
  k015: { ib: "ib", k0: "ic15", id: "id13", if_: "if_", edge: "ivedge98" },
  kep95: { ib: "ib", k0: "ic05", id: "id13", if_: "if_", edge: "ivedge95" },
  kep90: { ib: "ib", k0: "ic05", id: "id13", if_: "if_", edge: "ivedge90" },
  ibNoseg: { ib: "ibNoseg", k0: "ic05", id: "id13", if_: "if_", edge: "ivedge98" },
  ifSeg: { ib: "ib", k0: "ic05", id: "id13", if_: "ifSeg", edge: "ivedge98" }
};
var LOCK_PREDS = ["reset", "chen", "ia", "ib", "ic05", "id13", "ie", "if_", "ivrun", "ivedge98"];

function emptyClassCounts() {
  return { reset: 0, chen: 0, "i-ia": 0, "i-ib": 0, "i-ic": 0, "i-id": 0, "i-ie": 0, "i-if": 0, "iv-run": 0, "iv-edge": 0, v: 0 };
}
function emptyOrigCounts() {
  return { reset: 0, chen: 0, kNhay: 0, kep: 0, chuaPhanLoai: 0 };
}
function classifyPriority(p, cfg) {
  if (p.reset) return "reset";
  if (p.chen) return "chen";
  var iSet = [
    ["ia", p.ia],
    ["ib", cfg.ib === "ibNoseg" ? p.ibNoseg : p.ib],
    ["ic", cfg.k0 === "ic15" ? p.ic15 : p.ic05],
    ["id", cfg.id === "id108" ? p.id108 : cfg.id === "id25" ? p.id25 : p.id13],
    ["ie", p.ie],
    ["if", cfg.if_ === "ifSeg" ? p.ifSeg : p.if_]
  ];
  for (var i = 0; i < iSet.length; i++) if (iSet[i][1]) return "i-" + iSet[i][0];
  if (p.ivrun) return "iv-run";
  var edge = cfg.edge === "ivedge95" ? p.ivedge95 : cfg.edge === "ivedge90" ? p.ivedge90 : p.ivedge98;
  if (edge) return "iv-edge";
  return "v";
}
function classifyOrig(p, kNhayOrig, kepOrig) {
  if (p.reset) return "reset";
  if (p.chen) return "chen";
  if (kNhayOrig) return "kNhay";
  if (kepOrig) return "kep";
  return "chuaPhanLoai";
}
// Vot-delta-k trong-doan, nguong theo segDur (KHONG +0,1 — bang khoa).
function kLeapFac(fac, segMoi, prevK, k, segDur, dtRow) {
  if (segMoi || prevK == null || k == null || segDur == null || segDur < 0.03 || dtRow == null || dtRow <= 0 || dtRow > 0.5) return false;
  return (k - prevK) > (dtRow * fac) / segDur;
}
// Bien the goc Dot 0: nhu kLeapFac(1,3) nhung CONG +0,1 (chi dung cho bang goc).
function kLeapOrig(segMoi, prevK, k, segDur, dtRow) {
  if (segMoi || prevK == null || k == null || segDur == null || segDur < 0.03 || dtRow == null || dtRow <= 0 || dtRow > 0.5) return false;
  return (k - prevK) > (dtRow * 1.3) / segDur + 0.1;
}
function share(n, d) { return d ? +(n / d).toFixed(4) : null; }

// ================= PASS 1: BANG KHOA (phan-loai-lai-0b.js) =================
// Y het logic goc: vu tru, chuoi, vi tu, thu tu uu tien, D1/D2/D3/D4/D5/
// D7/D8, nhay nguong. Chi khac: khong ghi de k<0, khong giu mang tho
// vProf/d4gap (chi thong ke rut gon), khong doc dhbot-log (D6: xem d6).
function passKhoa(cal, ins, rst, tenC, inWin) {
  var out = { calTongDong: cal.length, calTrongCua: 0, kAmVeNull: 0 };

  // Chi muc chen/reset (toan bo ins/rst, khong loc cua so — giong goc).
  var insTsByKey = Object.create(null);
  var i, r0, kk0;
  for (i = 0; i < ins.length; i++) {
    r0 = ins[i];
    if (!Array.isArray(r0)) continue;
    var s = insTsByKey[r0[C.key]];
    if (!s) { s = insTsByKey[r0[C.key]] = Object.create(null); }
    s[Math.round(r0[5] * 1000)] = 1;
  }
  var rstByKey = Object.create(null);
  var dhResetPerf = [];
  for (i = 0; i < rst.length; i++) {
    r0 = rst[i];
    if (!Array.isArray(r0)) continue;
    var arr = rstByKey[r0[C.key]];
    if (!arr) { arr = rstByKey[r0[C.key]] = []; }
    arr.push({ perf: r0[C.pNow], reason: r0[5] });
    if (r0[5] === "dhReset") dhResetPerf.push(r0[C.pNow]);
  }
  dhResetPerf.sort(function (a, b) { return a - b; });
  for (var rk in rstByKey) rstByKey[rk].sort(function (a, b) { return a.perf - b.perf; });

  var calF = [];
  for (i = 0; i < cal.length; i++) {
    r0 = cal[i];
    if (Array.isArray(r0) && r0.length > C.raf && inWin(r0[C.date])) calF.push(r0);
  }
  out.calTrongCua = calF.length;
  var kAm = 0;
  for (i = 0; i < calF.length; i++) { kk0 = calF[i][C.k]; if (kk0 != null && kk0 < 0) kAm++; }
  out.kAmVeNull = kAm;

  var byKey = Object.create(null);
  var order = [];
  for (i = 0; i < calF.length; i++) {
    r0 = calF[i];
    var g = byKey[r0[C.key]];
    if (!g) { g = byKey[r0[C.key]] = []; order.push(r0[C.key]); }
    g.push(r0);
  }
  function cmpRow(a, b) { return (a[C.pNow] - b[C.pNow]) || (a[C.batch] - b[C.batch]) || (a[C.idxB] - b[C.idxB]); }
  for (i = 0; i < order.length; i++) byKey[order[i]].sort(cmpRow);

  function mkAcc() {
    var a = {
      thucThe: 0, dong: 0, buocLon: 0, buocLonChuoi1: 0, snap: 0,
      orig: emptyOrigCounts(), locked: emptyClassCounts(),
      indep: {}, snapIndep: {},
      overlapPairs: {}, overlapHist: {},
      sens: {},
      ghim: 0, kepChay: 0, datNhay: 0,
      ratio: [], ratioBig: [], mocDtBig: [],
      d2: 0, d2v: 0, d3datBig: 0, d3datTrongI: 0, d3datTrongV: 0,
      d4ent: [],
      d7ratio: [],
      d8ifSegMoi: 0, d8ifKhongSegMoi: 0, d8vPinnedKhongSegMoi: 0,
      snapDisp: [],
      vDisp: [], vK: [], vSegDur: [], vShift: [], vK0cur: [], vSegAge: [], vMocDt: [], vDk: [], vRatio: [],
      vPrevPinned: 0, vSegMoi: 0, vKNull: 0, vDuoiPre: 0, vDuoiPost: 0, vDkTren08: 0
    };
    var pi;
    for (pi = 0; pi < LOCK_PREDS.length; pi++) { a.indep[LOCK_PREDS[pi]] = 0; a.snapIndep[LOCK_PREDS[pi]] = 0; }
    for (var vn in VARIANTS) a.sens[vn] = emptyClassCounts();
    return a;
  }
  var acc = { mob: mkAcc(), oth: mkAcc() };
  var ph = { dong: 0, buocLon: 0, orig: emptyOrigCounts(), locked: emptyClassCounts() };

  var batchEntry = Object.create(null), batchBig = Object.create(null);
  var rafEntry = Object.create(null), rafBig = Object.create(null);
  var joint = { mob: Object.create(null), oth: Object.create(null) };
  function ratioBucket(v) { return (v == null ? "na" : v < 1 ? "r<1" : v <= 1.3 ? "r1-1.3" : "r>1.3"); }
  function mocBucket(v) { return (v == null ? "na" : v < 100 ? "m<100" : v < 200 ? "m100-200" : v < 400 ? "m200-400" : "m>400"); }

  for (var ei = 0; ei < order.length; ei++) {
    var key = order[ei];
    var rows = byKey[key];
    var isPH = (tenC != null && key === tenC);
    var cls = rows[0][C.cls];
    var R = isPH ? ph : acc[cls];
    if (!R) continue;
    if (!isPH) { R.thucThe++; R.dong += rows.length; }
    else { R.dong += rows.length; }
    var insTs = insTsByKey[key] || null;
    var rstEv = rstByKey[key] || [];
    var ri = 0;
    var prevSeg = null, prevK = null, prevRow = null, chain = 0, segEntryAge = 99, k0cur = null;
    var prevWid = null, prevRt = null, prevWTime = null, prevPinned = false, prevDuoi = 0, prevSegLen = null;
    var prev2 = null, prev1 = null;
    var seenSeg = Object.create(null);
    var firstRowWid = true;
    for (var n = 0; n < rows.length; n++) {
      var r = rows[n];
      var widChanged = r[C.wid] !== prevWid;
      if (widChanged) {
        // Giong goc: prevPinned KHONG reset o day (ro ri tu dong cu).
        prevSeg = null; prevK = null; prevRt = null; prevWTime = null; chain = 0;
        segEntryAge = 99; prevWid = r[C.wid]; prevDuoi = 0; prevSegLen = null;
        prev2 = null; prev1 = null; firstRowWid = true;
      }
      var disp = r[C.dispPost];
      var aTs = r[C.aTs], bTs = r[C.bTs];
      var kk = kNul(r);
      var seg = (aTs == null) ? null : (aTs + "|" + (bTs == null ? "" : bTs));
      var segMoi = seg !== prevSeg;
      if (segMoi) { segEntryAge = 0; k0cur = kk; }
      else segEntryAge++;
      while (ri < rstEv.length && rstEv[ri].perf < r[C.pNow] - 150) ri++;
      var resetGan = false;
      for (var j = ri; j < rstEv.length && rstEv[j].perf <= r[C.pNow]; j++) resetGan = true;
      if (cls === "mob") {
        var lo = 0, hi = dhResetPerf.length - 1, found = false;
        while (lo <= hi) {
          var m = (lo + hi) >> 1;
          if (dhResetPerf[m] <= r[C.pNow]) { if (dhResetPerf[m] >= r[C.pNow] - 150) found = true; lo = m + 1; }
          else hi = m - 1;
        }
        if (found) resetGan = true;
      }
      var chenSeg = (aTs != null && insTs && insTs[Math.round(aTs * 1000)]);
      var dtRow = (prevWTime != null) ? (r[C.wTime] - prevWTime) : null;
      var segDur = r[C.segDur];
      var p = {
        reset: resetGan || r[C.vuaPre] === 1,
        chen: !!chenSeg,
        ia: r[C.shift] >= 2,
        ib: segMoi && r[C.shift] === 1,
        ibNoseg: r[C.shift] === 1,
        ic05: segEntryAge <= 1 && k0cur != null && k0cur >= 0.5,
        ic15: segEntryAge <= 1 && k0cur != null && k0cur >= 0.15,
        id108: kLeapFac(1.08, segMoi, prevK, kk, segDur, dtRow),
        id13: kLeapFac(1.3, segMoi, prevK, kk, segDur, dtRow),
        id25: kLeapFac(2.5, segMoi, prevK, kk, segDur, dtRow),
        ie: cls === "oth" && r[C.rt] != null && r[C.vtPre] != null && (r[C.rt] - r[C.vtPre]) > 0.15,
        if_: prevPinned && segDur != null && segDur > 0.25,
        ifSeg: prevPinned && segMoi && segDur != null && segDur > 0.25,
        ivrun: r[C.duoiPost] === 1 || r[C.duoiPre] === 1 || (r[C.dispPre] != null && disp != null && (r[C.dispPre] - disp) > 0.5),
        ivedge98: (bTs == null && aTs != null) || (kk != null && kk >= 0.98),
        ivedge95: (bTs == null && aTs != null) || (kk != null && kk >= 0.95),
        ivedge90: (bTs == null && aTs != null) || (kk != null && kk >= 0.9)
      };
      var kNhayOrig = p.ia || p.ic05 || kLeapOrig(segMoi, prevK, kk, segDur, dtRow);
      var kepOrig = p.ivrun || p.ivedge98;
      if (!isPH) {
        if (p.ivrun) R.kepChay++;
        if (kk == null && aTs != null) R.ghim++;
        if (cls === "oth" && r[C.rt] != null && r[C.vtPre] != null && (r[C.rt] - r[C.vtPre]) > 0.15) R.datNhay++;
      }
      // D1: ratio rt theo dong (moi dong trong cua).
      if (!isPH && r[C.rt] != null && prevRt != null && dtRow != null && dtRow > 0) {
        var ratio = (r[C.rt] - prevRt) / dtRow;
        if (Number.isFinite(ratio) && Math.abs(ratio) < 100) R.ratio.push(ratio);
      }
      // D5: vao doan theo batch/raf (tru dong dau sau doi wid).
      if (!isPH && segMoi && !firstRowWid) {
        var bk = r[C.wid] + "|" + r[C.batch];
        batchEntry[bk] = (batchEntry[bk] || 0) + 1;
        rafEntry[r[C.raf]] = (rafEntry[r[C.raf]] || 0) + 1;
        if (seg && !seenSeg[seg]) {
          seenSeg[seg] = 1;
          // Giong goc: dhGap chi thu cho linh (mob); oth de null -> dhGapMed null.
          R.d4ent.push({ k: kk, prevSegLen: prevSegLen, dhGap: cls === "mob" ? r[C.dhGap] : null, dhLag: r[C.dhLag] });
        }
      }
      var isSnap = disp != null && disp > 40;
      if (isSnap) {
        if (!isPH) {
          R.snap++;
          R.snapDisp.push(disp);
          for (var pi = 0; pi < LOCK_PREDS.length; pi++) if (p[LOCK_PREDS[pi]]) R.snapIndep[LOCK_PREDS[pi]]++;
        }
        chain = 0;
      } else if (disp != null && disp >= 5) {
        if (chain >= 1 && !isPH) R.buocLonChuoi1++;
        if (chain >= 2) {
          if (!isPH) {
            R.buocLon++;
            R.orig[classifyOrig(p, kNhayOrig, kepOrig)]++;
            var lopKhoa = classifyPriority(p, LOCKED_CFG);
            R.locked[lopKhoa]++;
            for (var vn in VARIANTS) R.sens[vn][classifyPriority(p, VARIANTS[vn])]++;
            for (var pj = 0; pj < LOCK_PREDS.length; pj++) if (p[LOCK_PREDS[pj]]) R.indep[LOCK_PREDS[pj]]++;
            var mem = [];
            for (var pk = 0; pk < LOCK_PREDS.length; pk++) if (p[LOCK_PREDS[pk]]) mem.push(LOCK_PREDS[pk]);
            for (var a2 = 0; a2 < mem.length; a2++) for (var b2 = a2 + 1; b2 < mem.length; b2++) {
              var pairK = mem[a2] + "+" + mem[b2];
              R.overlapPairs[pairK] = (R.overlapPairs[pairK] || 0) + 1;
            }
            R.overlapHist[mem.length] = (R.overlapHist[mem.length] || 0) + 1;
            // D1 tai buoc lon + bang cheo.
            if (r[C.rt] != null && prevRt != null && dtRow != null && dtRow > 0) {
              var ratioB = (r[C.rt] - prevRt) / dtRow;
              if (Number.isFinite(ratioB) && Math.abs(ratioB) < 100) {
                R.ratioBig.push(ratioB);
                var jk = ratioBucket(ratioB) + "/" + mocBucket(r[C.mocDt]);
                joint[cls][jk] = (joint[cls][jk] || 0) + 1;
              }
            }
            if (r[C.mocDt] != null) R.mocDtBig.push(r[C.mocDt]);
            // D2: xa no _duoiEm (mau 3 dong).
            if (prev1 && prev1.pinned && prev2 && prev2.duoiPost === 1) {
              R.d2++;
              if (lopKhoa === "v") R.d2v++;
            }
            // D3: DAT trong buoc lon / trong (i) / trong (v).
            if (p.ie) {
              R.d3datBig++;
              if (lopKhoa !== "v" && lopKhoa.indexOf("i-") === 0) R.d3datTrongI++;
              if (lopKhoa === "v") R.d3datTrongV++;
            }
            // D7: lien tuc qua bien.
            if (p.ib && prevK != null && prevSegLen != null && kk != null && r[C.segLen] != null) {
              var exp = (1 - prevK) * prevSegLen + kk * r[C.segLen];
              if (exp > 0 && r[C.dispPre] != null) R.d7ratio.push(r[C.dispPre] / exp);
            }
            // D8: (i-f) phan ra segMoi + (v) ghim khong doi doan.
            if (p.if_) { if (segMoi) R.d8ifSegMoi++; else R.d8ifKhongSegMoi++; }
            if (lopKhoa === "v" && prevPinned && !segMoi) R.d8vPinnedKhongSegMoi++;
            // Ho so du luong (v): chi giu gia tri vo huong, khong giu dong.
            if (lopKhoa === "v") {
              var dkRatio = null;
              if (!segMoi && prevK != null && kk != null && segDur != null && segDur >= 0.03 && dtRow != null && dtRow > 0 && dtRow <= 0.5) {
                var thr = (dtRow * 1.3) / segDur;
                dkRatio = thr > 0 ? (kk - prevK) / thr : null;
              }
              var ratioV = null;
              if (r[C.rt] != null && prevRt != null && dtRow != null && dtRow > 0) ratioV = (r[C.rt] - prevRt) / dtRow;
              R.vDisp.push(disp);
              if (kk != null) R.vK.push(kk); else R.vKNull++;
              if (segDur != null) R.vSegDur.push(segDur);
              R.vShift.push(r[C.shift]);
              if (prevPinned) R.vPrevPinned++;
              if (segMoi) R.vSegMoi++;
              if (k0cur != null) R.vK0cur.push(k0cur);
              R.vSegAge.push(segEntryAge);
              if (r[C.mocDt] != null) R.vMocDt.push(r[C.mocDt]);
              if (r[C.duoiPre] === 1) R.vDuoiPre++;
              if (r[C.duoiPost] === 1) R.vDuoiPost++;
              if (dkRatio != null) { R.vDk.push(dkRatio); if (dkRatio >= 0.8) R.vDkTren08++; }
              if (ratioV != null && Math.abs(ratioV) < 100) R.vRatio.push(ratioV);
            }
            // D5: buoc lon theo batch/raf.
            var bk2 = r[C.wid] + "|" + r[C.batch];
            batchBig[bk2] = (batchBig[bk2] || 0) + 1;
            rafBig[r[C.raf]] = (rafBig[r[C.raf]] || 0) + 1;
          } else {
            R.buocLon++;
            R.orig[classifyOrig(p, kNhayOrig, kepOrig)]++;
            R.locked[classifyPriority(p, LOCKED_CFG)]++;
          }
        }
        chain = 0;
      } else if (disp != null && disp <= 2) {
        chain++;
      } else {
        chain = 0;
      }
      prevSeg = seg; prevK = kk; prevRow = r;
      prevRt = r[C.rt]; prevWTime = r[C.wTime];
      prevPinned = (kk == null && aTs != null); prevDuoi = r[C.duoiPost] || 0;
      prevSegLen = r[C.segLen];
      prev2 = prev1; prev1 = { pinned: prevPinned, duoiPost: r[C.duoiPost] || 0 };
      firstRowWid = false;
    }
  }

  function histCount(map) {
    var h = {};
    for (var k in map) h[map[k]] = (h[map[k]] || 0) + 1;
    return h;
  }
  function jointBatch(entryMap, bigMap) {
    var tongBatch = 0, batchE5 = 0, bigTrongE5 = 0, bigTong = 0;
    var keys = Object.create(null);
    var k;
    for (k in entryMap) keys[k] = 1;
    for (k in bigMap) keys[k] = 1;
    for (k in keys) {
      tongBatch++;
      var e = entryMap[k] || 0, b = bigMap[k] || 0;
      bigTong += b;
      if (e >= 5) { batchE5++; bigTrongE5 += b; }
    }
    return { tongBatch: tongBatch, batchE5: batchE5, bigTrongE5: bigTrongE5, bigTong: bigTong, tiLeBigTrongE5: bigTong ? +(bigTrongE5 / bigTong).toFixed(4) : null };
  }
  var d5 = {
    batchEntryHist: histCount(batchEntry), batchBigHist: histCount(batchBig),
    rafEntryHist: histCount(rafEntry), rafBigHist: histCount(rafBig),
    batchTong: Object.keys(batchEntry).length,
    jointBatch: jointBatch(batchEntry, batchBig),
    jointRaf: jointBatch(rafEntry, rafBig)
  };

  function reduceAcc(R) {
    var ks = [], dc = [], cc = [], gaps = [];
    var q;
    for (q = 0; q < R.d4ent.length; q++) {
      var en = R.d4ent[q];
      if (en.k != null) {
        ks.push(en.k);
        if (en.prevSegLen != null && en.prevSegLen < 2) dc.push(en.k);
        else if (en.prevSegLen != null) cc.push(en.k);
      }
      if (en.dhGap != null) gaps.push(en.dhGap);
    }
    return {
      thucThe: R.thucThe, dong: R.dong, buocLon: R.buocLon, buocLonChuoi1: R.buocLonChuoi1, snap: R.snap,
      orig: R.orig, locked: R.locked, indep: R.indep, snapIndep: R.snapIndep,
      overlapPairs: R.overlapPairs, overlapHist: R.overlapHist, sens: R.sens,
      ghim: R.ghim, kepChay: R.kepChay, datNhay: R.datNhay,
      d2: R.d2, d2v: R.d2v, d3datBig: R.d3datBig, d3datTrongI: R.d3datTrongI, d3datTrongV: R.d3datTrongV,
      d4: {
        dungChay: { n: dc.length, med: med(dc), tren05: dc.filter(function (v) { return v >= 0.5; }).length, tren015: dc.filter(function (v) { return v >= 0.15; }).length },
        chayChay: { n: cc.length, med: med(cc), tren05: cc.filter(function (v) { return v >= 0.5; }).length, tren015: cc.filter(function (v) { return v >= 0.15; }).length },
        dhGapMed: med(gaps)
      },
      k0entryStats: { n: ks.length, med: med(ks), p90: pct(ks, 0.9), tren05: ks.filter(function (v) { return v >= 0.5; }).length, tren015: ks.filter(function (v) { return v >= 0.15; }).length },
      ratioStats: { n: R.ratio.length, med: med(R.ratio), p90: pct(R.ratio, 0.9), tren13: R.ratio.filter(function (v) { return v > 1.3; }).length },
      ratioBigStats: { n: R.ratioBig.length, med: med(R.ratioBig), p90: pct(R.ratioBig, 0.9), tren13: R.ratioBig.filter(function (v) { return v > 1.3; }).length },
      mocDtBigStats: { n: R.mocDtBig.length, med: med(R.mocDtBig), p90: pct(R.mocDtBig, 0.9) },
      d7: { n: R.d7ratio.length, med: med(R.d7ratio), p10: pct(R.d7ratio, 0.1), p90: pct(R.d7ratio, 0.9), trong10: R.d7ratio.filter(function (v) { return v >= 0.9 && v <= 1.1; }).length },
      snapDispStats: { n: R.snapDisp.length, med: med(R.snapDisp), p90: pct(R.snapDisp, 0.9), max: R.snapDisp.length ? Math.max.apply(null, R.snapDisp) : null },
      d8ifSegMoi: R.d8ifSegMoi, d8ifKhongSegMoi: R.d8ifKhongSegMoi, d8vPinnedKhongSegMoi: R.d8vPinnedKhongSegMoi,
      vProfStats: {
        n: R.vDisp.length,
        dispMed: med(R.vDisp), dispP90: pct(R.vDisp, 0.9),
        kNull: R.vKNull,
        kMed: med(R.vK),
        segDurMed: med(R.vSegDur),
        shiftHist: histo(R.vShift, [1, 2]),
        prevPinned: R.vPrevPinned,
        segMoi: R.vSegMoi,
        k0curMed: med(R.vK0cur),
        segEntryAgeMed: med(R.vSegAge),
        mocDtMed: med(R.vMocDt),
        duoiPre: R.vDuoiPre,
        duoiPost: R.vDuoiPost,
        dkRatioMed: med(R.vDk),
        dkRatioTren08: R.vDkTren08,
        ratioMed: med(R.vRatio)
      }
    };
  }

  out.bang = { mob: reduceAcc(acc.mob), oth: reduceAcc(acc.oth), ph: ph };
  out.joint = joint;
  out.d5 = d5;
  return out;
}

// ============ PASS 2: CHAN DOAN COT MOI (phan-tich-0b-extra.js) ============
// Y het logic goc: nhip khung, H4 (don/lastReg), tinh/entry-k0, rtJump,
// xa no _duoiEm (bien the A/B), ti le buoc lon/1000 dong. Log cu 46 cot
// -> coCotMoi=false, chan doan moi bo qua, chi bao toc do buoc lon.
function passExtra(cal, tenC, inWin) {
  var calF = [];
  var i, r0;
  for (i = 0; i < cal.length; i++) {
    r0 = cal[i];
    if (Array.isArray(r0) && r0.length > C.raf && inWin(r0[C.date])) calF.push(r0);
  }
  var coCotMoi = false;
  for (i = 0; i < calF.length; i++) if (calF[i].length > C.frameDt) { coCotMoi = true; break; }

  var byKey = Object.create(null);
  var order = [];
  for (i = 0; i < calF.length; i++) {
    r0 = calF[i];
    var g = byKey[r0[C.key]];
    if (!g) { g = byKey[r0[C.key]] = []; order.push(r0[C.key]); }
    g.push(r0);
  }
  function cmpRow(a, b) { return (a[C.pNow] - b[C.pNow]) || (a[C.batch] - b[C.batch]) || (a[C.idxB] - b[C.idxB]); }
  for (i = 0; i < order.length; i++) byKey[order[i]].sort(cmpRow);

  function mkRes() {
    return {
      dong: 0, buocLon: 0, snap: 0,
      frameDt: [], rafDau: null, rafCuoi: null, pNowDau: null, pNowCuoi: null,
      gapSeries: [], gapTren008: 0,
      bigGapTren008: 0, bigDon1: 0, bigDon0: 0, bigDonNull: 0,
      rtJumpAll: [], rtJumpBig: [],
      tinhDong: 0, tinhTong: 0,
      k0SauTinh: [], k0SauKhongTinh: [],
      duoiStreakAll: [], duoiStreakBig: [],
      xaNoDuoiRun: 0, xaNoDuoiRunB: 0,
      donDong: 0, donTong: 0
    };
  }
  var res = { mob: mkRes(), oth: mkRes() };

  for (var ei = 0; ei < order.length; ei++) {
    var key = order[ei];
    var rows = byKey[key];
    var isPH = (tenC != null && key === tenC);
    var cls = rows[0][C.cls];
    var R = res[cls];
    if (!R) continue;
    var prevWid = null, chain = 0, prevSeg = null, prevRow = null, prev2Row = null;
    for (var n = 0; n < rows.length; n++) {
      var r = rows[n];
      if (r[C.wid] !== prevWid) { prevWid = r[C.wid]; chain = 0; prevSeg = null; prevRow = null; prev2Row = null; }
      var disp = r[C.dispPost];
      var aTs = r[C.aTs], bTs = r[C.bTs];
      var kk = kNul(r);
      var seg = (aTs == null) ? null : (aTs + "|" + (bTs == null ? "" : bTs));
      var segMoi = seg !== prevSeg;
      var isSnap = disp != null && disp > 40;
      if (!isPH) {
        R.dong++;
        if (coCotMoi) {
          if (r[C.frameDt] != null) R.frameDt.push(r[C.frameDt]);
          if (R.rafDau == null) { R.rafDau = r[C.raf]; R.pNowDau = r[C.pNow]; }
          R.rafCuoi = r[C.raf]; R.pNowCuoi = r[C.pNow];
          if (r[C.dhLast] != null && r[C.dhLastReg] != null) {
            var gap = r[C.dhLast] - r[C.dhLastReg];
            R.gapSeries.push(gap);
            if (gap > 0.08) R.gapTren008++;
          }
          if (r[C.don] != null) { R.donTong++; if (r[C.don] === 1) R.donDong++; }
          if (r[C.rtJump] != null && Math.abs(r[C.rtJump]) < 10) R.rtJumpAll.push(r[C.rtJump]);
          R.tinhTong++;
          if (r[C.tinh] === 1) R.tinhDong++;
          if (r[C.duoiStreak] != null) R.duoiStreakAll.push(r[C.duoiStreak]);
        }
        if (segMoi && prevRow && kk != null) {
          if (prevRow[C.tinh] === 1) R.k0SauTinh.push(kk);
          else if (prevRow[C.tinh] === 0) R.k0SauKhongTinh.push(kk);
        }
      }
      if (isSnap) { if (!isPH) R.snap++; chain = 0; }
      else if (disp != null && disp >= 5) {
        if (chain >= 2 && !isPH) {
          R.buocLon++;
          if (coCotMoi) {
            if (r[C.dhLast] != null && r[C.dhLastReg] != null && (r[C.dhLast] - r[C.dhLastReg]) > 0.08) R.bigGapTren008++;
            if (r[C.don] === 1) R.bigDon1++;
            else if (r[C.don] === 0) R.bigDon0++;
            else R.bigDonNull++;
            if (r[C.rtJump] != null && Math.abs(r[C.rtJump]) < 10) R.rtJumpBig.push(r[C.rtJump]);
            if (r[C.duoiStreak] != null) R.duoiStreakBig.push(r[C.duoiStreak]);
            // Xa no _duoiEm bien the A: dong truoc bi ghim + streak truoc ghim >= 1.
            if (prevRow && kNul(prevRow) == null && prevRow[C.aTs] != null && (prevRow[C.duoiStreak] || 0) >= 1) R.xaNoDuoiRun++;
            // Bien the B (= D2 cua pass khoa): dong truoc ghim + 2 dong truoc duoiPost==1.
            if (prevRow && kNul(prevRow) == null && prevRow[C.aTs] != null && prev2Row && prev2Row[C.duoiPost] === 1) R.xaNoDuoiRunB++;
          }
        }
        chain = 0;
      } else if (disp != null && disp <= 2) chain++;
      else chain = 0;
      prevSeg = seg; prev2Row = prevRow; prevRow = r;
    }
  }

  function reduceExtra(R) {
    var giay = (R.pNowDau != null && R.pNowCuoi != null) ? (R.pNowCuoi - R.pNowDau) / 1000 : null;
    return {
      dong: R.dong, buocLon: R.buocLon, snap: R.snap,
      rafDau: R.rafDau, rafCuoi: R.rafCuoi, pNowDau: R.pNowDau, pNowCuoi: R.pNowCuoi,
      gapTren008: R.gapTren008,
      tinhDong: R.tinhDong, tinhTong: R.tinhTong,
      donDong: R.donDong, donTong: R.donTong,
      buocLonTren1000Dong: R.dong ? +((R.buocLon / R.dong) * 1000).toFixed(2) : null,
      fpsRaf: (giay && giay > 0 && R.rafDau != null) ? +((R.rafCuoi - R.rafDau) / giay).toFixed(1) : null,
      frameDtStats: { n: R.frameDt.length, med: med(R.frameDt), p90: pct(R.frameDt, 0.9), tren25: R.frameDt.filter(function (v) { return v > 25; }).length },
      gapStats: { n: R.gapSeries.length, med: med(R.gapSeries), p90: pct(R.gapSeries, 0.9), max: R.gapSeries.length ? Math.max.apply(null, R.gapSeries) : null, tren008: R.gapTren008 },
      rtJumpStats: { allMed: med(R.rtJumpAll), bigMed: med(R.rtJumpBig), bigTren01: R.rtJumpBig.filter(function (v) { return Math.abs(v) > 0.1; }).length, bigN: R.rtJumpBig.length },
      tinhTiLe: R.tinhTong ? +(R.tinhDong / R.tinhTong).toFixed(4) : null,
      donTiLe: R.donTong ? +(R.donDong / R.donTong).toFixed(4) : null,
      k0SauTinhStats: { n: R.k0SauTinh.length, med: med(R.k0SauTinh), tren05: R.k0SauTinh.filter(function (v) { return v >= 0.5; }).length },
      k0SauKhongTinhStats: { n: R.k0SauKhongTinh.length, med: med(R.k0SauKhongTinh), tren05: R.k0SauKhongTinh.filter(function (v) { return v >= 0.5; }).length },
      duoiStreakStats: { allMed: med(R.duoiStreakAll), bigMed: med(R.duoiStreakBig), bigMax: R.duoiStreakBig.length ? Math.max.apply(null, R.duoiStreakBig) : null },
      xaNoDuoiRun: R.xaNoDuoiRun, xaNoDuoiRunB: R.xaNoDuoiRunB,
      bigDon1: R.bigDon1, bigDon0: R.bigDon0, bigDonNull: R.bigDonNull, bigGapTren008: R.bigGapTren008
    };
  }
  return { coCotMoi: coCotMoi, calTong: cal.length, calTrongCua: calF.length, mob: reduceExtra(res.mob), oth: reduceExtra(res.oth) };
}

// ================= LAP RAP + XUAT KHAU =================
function analyze(calRows, insRows, rstRows, opts) {
  opts = opts || {};
  var cal = calRows || [], ins = insRows || [], rst = rstRows || [];
  var wins = opts.windows;
  var inWin;
  if (wins === undefined || wins === null) {
    // Mac dinh trong trang: toan bo bo dem = 1 cua so (xem ghi chu 1).
    inWin = function () { return true; };
  } else {
    inWin = function (t) {
      for (var i = 0; i < wins.length; i++) {
        var w = wins[i];
        if (t >= w.batDau - 1000 && t <= w.ketThuc + 1000) return true;
      }
      return false;
    };
  }
  var tenC = (opts.tenC !== undefined && opts.tenC !== null) ? opts.tenC : null;

  var k = passKhoa(cal, ins, rst, tenC, inWin);
  var x = passExtra(cal, tenC, inWin);

  function noiDuoc(locked, buocLon) { return share(buocLon - locked.v, buocLon); }
  function noiDuocGoc(orig, buocLon) { return share(buocLon - orig.chuaPhanLoai, buocLon); }
  var gopLocked = {}, gopOrig = {}, gopBuoc = 0;
  var kk2;
  for (kk2 in k.bang.mob.locked) gopLocked[kk2] = k.bang.mob.locked[kk2] + k.bang.oth.locked[kk2];
  for (kk2 in k.bang.mob.orig) gopOrig[kk2] = k.bang.mob.orig[kk2] + k.bang.oth.orig[kk2];
  gopBuoc = k.bang.mob.buocLon + k.bang.oth.buocLon;
  var nhay = {};
  for (var vn in VARIANTS) {
    var tongV = k.bang.mob.sens[vn].v + k.bang.oth.sens[vn].v;
    nhay[vn] = share(gopBuoc - tongV, gopBuoc);
  }

  return {
    phienBan: "phan-tich-trong-trang-0b/1",
    run: opts.run || null,
    arm: opts.arm || null,
    tenC: tenC,
    soBot: (opts.soBot !== undefined) ? opts.soBot : null,
    calTongDong: k.calTongDong,
    calTrongCua: k.calTrongCua,
    kAmVeNull: k.kAmVeNull,
    coCotMoi: x.coCotMoi,
    cuaSo: (wins === undefined || wins === null) ? null : wins,
    tyLe: {
      mob: { buocLon: k.bang.mob.buocLon, noiDuocKhoa: noiDuoc(k.bang.mob.locked, k.bang.mob.buocLon), noiDuocGoc: noiDuocGoc(k.bang.mob.orig, k.bang.mob.buocLon) },
      oth: { buocLon: k.bang.oth.buocLon, noiDuocKhoa: noiDuoc(k.bang.oth.locked, k.bang.oth.buocLon), noiDuocGoc: noiDuocGoc(k.bang.oth.orig, k.bang.oth.buocLon) },
      gop: { buocLon: gopBuoc, noiDuocKhoa: noiDuoc(gopLocked, gopBuoc), noiDuocGoc: noiDuocGoc(gopOrig, gopBuoc) },
      nhayNguong: nhay
    },
    bang: k.bang,
    joint: k.joint,
    d5: k.d5,
    d6: null,
    chanDoan: { mob: x.mob, oth: x.oth },
    khongPort: ["d6-poll-dhbot: khong co nguon poll trong bo dem wrap (can poll-log rieng cua runner)"],
    ghiChu: "Bang khoa BANG-KHOA.md khong doi. Cua so mac dinh = toan bo bo dem khi khong truyen opts.windows."
  };
}

function phanTichTrang(opts) {
  opts = opts || {};
  var G = root.__P0BG;
  if (!G || !Array.isArray(G.cal)) return { err: "chua-co-wrap", phienBan: "phan-tich-trong-trang-0b/1" };
  var cal = G.cal.slice();
  var ins = Array.isArray(G.ins) ? G.ins.slice() : [];
  var rst = Array.isArray(G.rst) ? G.rst.slice() : [];
  var tenC = (opts.tenC !== undefined && opts.tenC !== null) ? opts.tenC : null;
  if (tenC == null && root.__P0B_PH && root.__P0B_PH.key) tenC = root.__P0B_PH.key;
  var res = analyze(cal, ins, rst, {
    windows: opts.windows, tenC: tenC,
    run: opts.run || null, arm: opts.arm || G.arm || null, soBot: opts.soBot || null
  });
  res.buf = {
    cal: cal.length, ins: ins.length, rst: rst.length,
    arm: G.arm || null, raf: G.raf || 0,
    stats: G.stats || null,
    matDauUoc: (G.stats && typeof G.stats.cal === "number") ? Math.max(0, G.stats.cal - cal.length) : null
  };
  return res;
}

var api = { analyze: analyze, phanTichTrang: phanTichTrang, COLS: C, VERSION: "phan-tich-trong-trang-0b/1" };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (root) {
  root.__P0B = root.__P0B || {};
  root.__P0B.phanTich = phanTichTrang;
}
return "phan-tich-0b-ok";
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
; } catch (ePort) { __portRet = "loi-port:" + String((ePort && ePort.message) || ePort); }
// __PORT_KET_THUC__
// ---------------- PHAN 3: KHOI DO SNIPPET (than ham nguyen van) ----------------
// KHOI 4 — than ham NGUYEN VAN, chi doi wrapper IIFE -> function:
function __tamCum() { try { const W = VL.world; if (!W) return { err: "khong-co-world" }; const xs = [], ys = []; const gom = (e) => { if (e && isFinite(e.x) && isFinite(e.y)) { xs.push(e.x); ys.push(e.y); } }; if (W.mobs) for (const e of W.mobs) gom(e); if (W.others) for (const e of W.others.values()) gom(e); if (!xs.length) return { n: 0 }; xs.sort((a, b) => a - b); ys.sort((a, b) => a - b); const h = W.player || W.hero; return { n: xs.length, tam: [Math.round(xs[Math.floor(xs.length / 2)]), Math.round(ys[Math.floor(ys.length / 2)])], hero: h ? [Math.round(h.x), Math.round(h.y)] : null, hp: h ? (h.hp | 0) : null, zone: W.zone ? W.zone.id : null }; } catch (e) { return { err: String(e) }; } }
// KHOI 5 — than ham NGUYEN VAN, chi doi wrapper IIFE -> function:
function __pollDhb() { try { const W = VL.world, D = W._dhBot, h = (W.player || W.hero); let tkb = 0, n = 0; if (W.others) for (const e of W.others.values()) { n++; if (e.tkb) tkb++; } return { dh: D ? { id: D.id, off: Math.round(D.off * 1000) / 1000, lag: Math.round(D.lag * 1000) / 1000, gap: Math.round(D.gap * 1000) / 1000, last: D.last, lastReg: D.lastReg, vt: D.vt == null ? null : Math.round(D.vt * 1000) / 1000 } : null, dhN: W._dhBotN || 0, others: n, tkb, hero: h ? [Math.round(h.x), Math.round(h.y)] : null, hp: h ? (h.hp | 0) : null, chu: VL.tk && VL.tk.st ? !!VL.tk.st.chu : null, phe: VL.tk && VL.tk.st ? VL.tk.st.phe : null, k7: window.__K7 === true, clockOff: window.__CLOCK0 || (Date.now() - performance.now()), dem: (() => { try { return W.demTran(); } catch { return null; } })(), cam: (() => { try { const c = (window.VL && VL.cam) || { x: 0, y: 0 }; return { x: Math.round(c.x), y: Math.round(c.y), vw: window.innerWidth, vh: window.innerHeight, zoom: (window.VL && VL.zoom) || 1, dan: (W.mis || []).length, hieuUng: (W.vfx || []).length, wid: W.__wid || null }; } catch { return null; } })() }; } catch (e) { return { err: String(e) }; } }
// KHOI 6 — than ham NGUYEN VAN, chi doi wrapper IIFE -> function:
function __kiemTraMau() {
  try {
    var G = window.__P0BG || { cal: [] };
    var S = window.__P0B_SAMPLE;
    if (!S || !S.list) return { err: "chua-chon-mau" };
    var thay = {};
    for (var i = 0; i < G.cal.length; i++) thay[G.cal[i][3]] = 1;
    var co = 0;
    for (var j = 0; j < S.list.length; j++) if (thay[S.list[j]]) co++;
    return { mauKhai: S.list.length, mauThay: co, tiLe: S.list.length ? co / S.list.length : null, cal: G.cal.length };
  } catch (e) { return { err: String(e) }; }
}
// KHOI 7 — than ham NGUYEN VAN, chi doi wrapper IIFE -> function:
function __kiemTraKhung() {
  try {
    var G = window.__P0BG || { cal: [] };
    var v = [];
    for (var i = 0; i < G.cal.length; i++) { var f = G.cal[i][51]; if (f != null && f >= 0 && f < 1000) v.push(f); }
    if (!v.length) return { err: "khong-co-frameDt", cal: G.cal.length, raf: G.raf };
    v.sort(function (a, b) { return a - b; });
    var med = v[Math.floor(0.5 * v.length)], p90 = v[Math.floor(0.9 * v.length)];
    var tren = 0; for (var j = 0; j < v.length; j++) if (v[j] > 25) tren++;
    return { n: v.length, frameDt_med_ms: med, frameDt_p90_ms: p90, fps_uoc: med > 0 ? Math.round(1000 / med) : null, tiLeTren25ms: +(tren / v.length).toFixed(4), raf: G.raf };
  } catch (e) { return { err: String(e) }; }
}
// KHOI 8 — than ham NGUYEN VAN, chi doi wrapper IIFE -> function:
function __trangThai() { try { return window.__P0B.trangThai(); } catch (e) { return { err: String(e) }; } }
// ---------------- PHAN 4: CHON MAU (1 client: LOAI=null) + CHAY CUA ----------------
var __mau = { err: "chua-chay" };
try { __mau = (function () {
  try {
    var W = VL.world; if (!W) return { err: "khong-co-world" };
    function fnv(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
    function keyOf(e) { return e.tkb ? ((e.name || "binh") + "#" + e.tkb) : (e.name || ("#" + (e.id || "?"))); }
    var LOAI = null;
    var thay = new Map();
    function gom(e) { if (!e || !e.name) return; var k = keyOf(e); if (!thay.has(k)) thay.set(k, { key: k, mob: !!e.tkb }); }
    if (W.others) for (var e of W.others.values()) gom(e);
    if (W.ptKhac) for (var e2 of W.ptKhac.values()) gom(e2);
    if (W.mobs) for (var mi = 0; mi < W.mobs.length; mi++) { if (W.mobs[mi].tkb) gom(W.mobs[mi]); }
    if (W.tk && W.tk.bots) for (var b of W.tk.bots.values()) gom(b);
    if (W.tk && W.tk.binh) for (var b2 of W.tk.binh.values()) gom(b2);
    var mob = [], oth = [];
    for (var v of thay.values()) { if (LOAI && v.key === LOAI) continue; v.h = fnv(v.key); if (v.mob) mob.push(v); else oth.push(v); }
    mob.sort(function (a, b) { return a.h - b.h; }); oth.sort(function (a, b) { return a.h - b.h; });
    var chon = mob.slice(0, 10).concat(oth.slice(0, 10));
    var set = {};
    for (var ci = 0; ci < chon.length; ci++) set[chon[ci].key] = 1;
    window.__P0B_SAMPLE = { set: set, list: chon.map(function (c) { return c.key; }) };
    return { tong: thay.size, mob: mob.length, oth: oth.length, chonMob: Math.min(10, mob.length), chonOth: Math.min(10, oth.length), mau: chon.map(function (c) { return c.key; }) };
  } catch (e) { return { err: String(e) }; }
})();
 } catch (eChonMau) { __mau = { err: "chon-mau loi: " + String((eChonMau && eChonMau.message) || eChonMau) }; }

// ================= PHAN B: MAU, CUA DO, KET THUC =================
if (String(__wrapRet).indexOf("wrap-0b-ok") !== 0) { __baoLoi("WRAP KHÔNG CHẠY ĐƯỢC: " + String(__wrapRet)); return; }
if (String(__portRet).indexOf("phan-tich-0b-ok") !== 0) { __baoLoi("PORT PHÂN TÍCH KHÔNG CHẠY ĐƯỢC: " + String(__portRet)); return; }
var __datArmRet = "";
try { __datArmRet = window.__P0B.datArm(__ARM.arm); } catch (eArm) { __baoLoi("ĐẶT ARM LỖI: " + String((eArm && eArm.message) || eArm)); return; }
if (!__mau || __mau.err) { __baoLoi("CHỌN MẪU LỖI: " + ((__mau && __mau.err) || "không có mẫu")); return; }
if ((__mau.chonMob + __mau.chonOth) < 1) { __baoLoi("KHÔNG THẤY THỰC THỂ NÀO ĐỂ CHỌN MẪU."); return; }
if ((__mau.chonMob + __mau.chonOth) < 16) { try { console.log("[P-0β] CẢNH BÁO: mẫu nhỏ (" + (__mau.chonMob + __mau.chonOth) + " < 16). Vẫn chạy, ghi caveat."); } catch (eW3) {} }
var __tam0 = null;
try { __tam0 = __tamCum(); } catch (eT3) { __tam0 = null; }
var __S = { polls: [], windows: [], datLaiB: 0, lanChiDuong: 0, coHuong: false, tamCuoi: (__tam0 && __tam0.tam) || null, daBamCum: false, batDauChay: Date.now(), chu: __TT0.chu, roiBaiDem: 0 };
__datTrangThai("Đã bọc đo (" + __wrapRet + ", " + __datArmRet + "). Mẫu " + __mau.chonMob + " lính + " + __mau.chonOth + " bot-acc. Chờ cửa 0…");

function __choCua0() {
  var tt = __docTran();
  if (tt.ok && tt.pha === "xong") { __baoLoi("TRẬN ĐÃ XONG TRƯỚC CỬA 0."); return; }
  if (!tt.ok || !tt.oBai) {
    __S.roiBaiDem++;
    if (__S.roiBaiDem >= 3) { __baoLoi("ĐÃ RỜI BÃI / MẤT WORLD TRƯỚC CỬA 0."); return; }
  } else { __S.roiBaiDem = 0; }
  var now = Date.now();
  if (now >= __batDau0) { __chayCua(0); return; }
  if (now - __S.batDauChay > 180000) { __baoLoi("TRẬN KHÔNG KHAI CHIẾN SAU 180 GIÂY."); return; }
  setTimeout(__choCua0, 500);
}
function __chayCua(w) {
  var batDau = Date.now();
  var clockOff = Date.now() - __perfNow();
  __datTrangThai("Đang đo cửa " + w + "/2 — " + __ARM.arm + "…");
  __pollLap(w);
  var iv = setInterval(function () { __pollLap(w); }, 5000);
  setTimeout(function () {
    clearInterval(iv);
    var ketThuc = Date.now();
    var win = { w: w, batDau: batDau, ketThuc: ketThuc, clockOff: clockOff };
    var polls = __S.polls.filter(function (r) { return r.w === w; });
    var oBai = polls.filter(function (r) { return r.zone === 380; }).length;
    win.tiLeOBai = polls.length ? +(oBai / polls.length).toFixed(4) : null;
    win.huy = (win.tiLeOBai != null && win.tiLeOBai < 0.5);
    __S.windows.push(win);
    if (w < 2) { setTimeout(function () { __chayCua(w + 1); }, 4000); }
    else { __ketThuc(); }
  }, 40000);
}
function __pollLap(w) {
  var t = Date.now();
  var poll = null, tt2 = null, tam = null;
  try { poll = __pollDhb(); } catch (eP3) { poll = { err: String((eP3 && eP3.message) || eP3) }; }
  try { tt2 = __trangThai(); } catch (eT4) { tt2 = { err: String((eT4 && eT4.message) || eT4) }; }
  try { tam = __tamCum(); } catch (eT5) { tam = { err: String((eT5 && eT5.message) || eT5) }; }
  var row = { t: t, w: w };
  if (poll && typeof poll === "object") { for (var k in poll) row[k] = poll[k]; }
  row.tam = (tam && tam.tam) || null;
  row.hero = (tam && tam.hero) || null;
  row.hp = (tam && tam.hp != null) ? tam.hp : ((poll && poll.hp != null) ? poll.hp : null);
  row.zone = (tam && tam.zone != null) ? tam.zone : ((tt2 && tt2.zone != null) ? tt2.zone : null);
  row.trangThai = tt2;
  __S.polls.push(row);
  if (poll && poll.chu != null) __S.chu = !!poll.chu;
  var chet = (row.hp != null && row.hp <= 0);
  var d = null;
  if (row.tam && row.hero) d = __ldist(row.hero[0], row.hero[1], row.tam[0], row.tam[1]);
  if (d != null && d <= 600) __S.daBamCum = true;
  var lac = false;
  if (!chet) {
    if (row.zone != null && row.zone !== 380) lac = true;
    else if (d != null && (d > 1500 || (d > 600 && __S.daBamCum))) lac = true;
  }
  if (row.tam) __S.tamCuoi = row.tam;
  if ((chet || lac) && !__S.coHuong) {
    __S.coHuong = true;
    __S.lanChiDuong++;
    var tamChi = row.tam || __S.tamCuoi;
    var txt = "HÃY ĐI BỘ TỚI [" + (tamChi ? tamChi[0] + ", " + tamChi[1] : "?") + "] — BẠN ĐANG " + (chet ? "CHẾT (chờ hồi sinh rồi đi)" : "LẠC KHỎI CỤM") + " — ĐO VẪN CHẠY";
    __datTrangThai(txt);
  } else if (__S.coHuong && !chet && !lac && row.zone === 380 && d != null && d <= 600) {
    __S.coHuong = false;
    __S.datLaiB++;
    __datTrangThai("Đã về lại cụm (lần " + __S.datLaiB + "). Đang đo cửa " + w + "/2…");
  } else if (!__S.coHuong) {
    __datTrangThai("Đang đo cửa " + w + "/2 — " + __ARM.arm + " — poll " + __S.polls.length + " — cụm [" + (row.tam ? row.tam[0] + ", " + row.tam[1] : "?") + "]");
  }
}
function __ketThuc() {
  var mau = null, khung = null, ttCuoi = null;
  try { mau = __kiemTraMau(); } catch (eM) { mau = { err: String((eM && eM.message) || eM) }; }
  try { khung = __kiemTraKhung(); } catch (eK) { khung = { err: String((eK && eK.message) || eK) }; }
  try { ttCuoi = __trangThai(); } catch (eT6) { ttCuoi = { err: String((eT6 && eT6.message) || eT6) }; }
  var phanTich = null;
  try { phanTich = window.__P0B.phanTich({ windows: __S.windows, tenC: null, arm: __ARM.arm, soBot: 130 }); }
  catch (eP4) { phanTich = { err: "phanTich loi: " + String((eP4 && eP4.message) || eP4) }; }
  var d6 = __tinhD6(__S.polls);
  var mauDat = !!(mau && mau.tiLe != null && mau.tiLe >= 0.95);
  var khungDat = !!(khung && khung.frameDt_med_ms != null && khung.frameDt_med_ms <= 20 && khung.frameDt_p90_ms != null && khung.frameDt_p90_ms <= 33);
  var dhIds = [];
  var lagAll = [], gapAll = [];
  for (var i = 0; i < __S.polls.length; i++) {
    var r = __S.polls[i];
    if (r.dh && r.dh.id != null && dhIds.indexOf(r.dh.id) === -1) dhIds.push(r.dh.id);
    if (r.dh && r.dh.lag != null) lagAll.push(r.dh.lag);
    if (r.dh && r.dh.gap != null) gapAll.push(r.dh.gap);
  }
  function __med2(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(0.5 * s.length)]; }
  var ketQua = {
    phienBan: "chay-mot-lan-0b/1",
    arm: __ARM.arm,
    query: __ARM.query,
    url: (function () { try { return location.href; } catch (eU) { return null; } })(),
    cay: "d316264d",
    phuongAn: "1-client (chi B, khong P-H)",
    vlTuModule: __VL_TU_MODULE,
    thoiGian: { dan: new Date(__S.batDauChay).toISOString(), batDauChayMs: __S.batDauChay },
    cuaWindows: __S.windows,
    mau: __mau,
    kiemTraMau: mau,
    kiemTraKhung: khung,
    mauDat: mauDat,
    khungDat: khungDat,
    chu: (ttCuoi && ttCuoi.chu != null) ? !!ttCuoi.chu : __S.chu,
    datLaiB: __S.datLaiB,
    lanChiDuong: __S.lanChiDuong,
    phanTich: phanTich,
    d6: d6,
    pollTomTat: { soPoll: __S.polls.length, dhIds: dhIds, lagMed: __med2(lagAll), gapMed: __med2(gapAll), heroDau: (__S.polls[0] && __S.polls[0].hero) || null, heroCuoi: (__S.polls[__S.polls.length - 1] && __S.polls[__S.polls.length - 1].hero) || null },
    trangThaiCuoi: ttCuoi,
    ghiChu: [
      "Cua so: 3 x 40s, cach nhau 4s; cua 0 bat dau o khai chien +10s (hoac dan +10s neu dan muon).",
      "Bang khoa BANG-KHOA.md khong doi; phanTich.d6 = null la cua ban port goc (xem d6 o cap tren, tinh tu poll).",
      __giaDinh5Phut ? "Luc dan dang bao danh nen thoi gian con lai uoc theo tran thu 5 phut." : "",
      ((__mau.chonMob + __mau.chonOth) < 16) ? ("Mau nho: " + (__mau.chonMob + __mau.chonOth) + " < 16 — caveat.") : ""
    ].filter(function (s) { return !!s; })
  };
  // Dong bang anh chup: tranh tham chieu song (vd stats cua wrap) lam
  // ket qua doi sau khi in — chuoi JSON in ra phai bang object luu.
  try { ketQua = JSON.parse(JSON.stringify(ketQua)); } catch (eSnap) {}
  window.__P0B_KET_QUA = ketQua;
  var json = JSON.stringify(ketQua, null, 1);
  try { localStorage.setItem("P0B_KET_QUA_" + __ARM.arm, JSON.stringify({ savedAt: Date.now(), ketQua: ketQua, pollDayDu: __S.polls })); } catch (eL3) {}
  try { console.log("[P-0β] KET QUA:", ketQua); console.log("[P-0β] KET QUA JSON:"); console.log(json); } catch (eL4) {}
  try { window.__P0B_CHAY_MOT_LAN.dangChay = false; window.__P0B_CHAY_MOT_LAN.daXong = true; } catch (eF3) {}
  __hienKetQua(json);
}
__choCua0();

})();
