// Thiếu Lâm + Cái Bang: dùng chính hình chiêu gốc (đúng đường bay, tầm, vùng) không thêm lớp nào (giám đốc 25/12: rồng để hình gốc). Chỉ đổi hình, không đụng đạn / sát thương. ?goc=0 tắt.
export const PHAI_GOC = (() => { try { return new URLSearchParams(location.search).get("goc") === "0" ? new Set() : new Set(["shaolin", "gaibang"]); } catch { return new Set(); } })();

// ghi phái vào từng hình trúng / vận công của game (vfx) để biết hình nào thuộc hai phái này
export function gheNhanPhai(P, phaiCua) {
  for (const ten of ["castStart", "castFire", "chieuAo", "trigCast", "misStep", "misHit", "misEnd", "misCollide", "misArea"]) {
    const goc = P[ten]; if (!goc) continue;
    P[ten] = function (...a) {
      const cu = this._phaiVe, x = a[0];
      const id = x && x.src ? x.src.root || x.src.id : typeof x === "number" ? x : ten === "castFire" ? this.player?.cast?.id : null;
      if (id != null) this._phaiVe = phaiCua(this, id);
      try { return goc.apply(this, a); } finally { this._phaiVe = cu; }
    };
  }
  const v = P.vfxAt;
  if (v) P.vfxAt = function (...a) { const n = this.vfx?.length || 0, r = v.apply(this, a); for (let i = n; i < (this.vfx?.length || 0); i++) this.vfx[i]._phai = this._phaiVe; return r; };
}

const DEP = (() => { try { return new URLSearchParams(location.search).get("dep") !== "0"; } catch { return true; } })(); // ?dep=0: xem bản gốc trơn
// quầng sáng mềm: vẽ lại vào khung nhỏ 1/6 rồi phóng lên cộng sáng (nhẹ máy, không cần filter blur)
let NHO = null, NHO_CTX = null, _quangDem = 0;
function quangSang(w, g) {
  const W0 = g.canvas.width, H0 = g.canvas.height, k = 1 / 6;
  if (!NHO) NHO = document.createElement("canvas");
  const nw = Math.ceil(W0 * k), nh = Math.ceil(H0 * k);
  if (NHO.width !== nw || NHO.height !== nh) { NHO.width = nw; NHO.height = nh; }
  const n = NHO_CTX || (NHO_CTX = NHO.getContext("2d")), t = g.getTransform();
  n.setTransform(1, 0, 0, 1, 0, 0); n.clearRect(0, 0, nw, nh);
  n.setTransform(t.a * k, t.b * k, t.c * k, t.d * k, t.e * k, t.f * k);
  w.vcDraw(n);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.globalCompositeOperation = "lighter";
  g.globalAlpha = .28; g.drawImage(NHO, 0, 0, nw / k, nh / k);
  g.restore();
}

// màu theo hệ (giám đốc 25/12): Kim vàng, Mộc lục, Thủy lam, Hỏa đỏ, Thổ nâu vàng; rồng Cái Bang = Hỏa long đỏ (mẫu 2). ?mau=0 giữ màu gốc
export const MAU_HE = { shaolin: "#ffd45a", tianwang: "#ffd45a", tangmen: "#3fd65a", wudu: "#3fd65a", emei: "#3fa9ff", cuiyan: "#3fa9ff", gaibang: "#ff5a2a", tianren: "#ff5a2a", wudang: "#c98f35", kunlun: "#c98f35" };
const TO_MAU = (() => { try { return new URLSearchParams(location.search).get("mau") !== "0"; } catch { return true; } })();
const KHO = new WeakMap();
function nhuom(cv, key, phai) {
  const rong = key === "47da93932c" && phai === "gaibang", mau = MAU_HE[phai];
  if (!TO_MAU || (!rong && !mau)) return cv;
  const nhan = rong ? "rong" : mau; let m = KHO.get(cv); if (!m) KHO.set(cv, (m = {}));
  if (m[nhan]) return m[nhan];
  const c = document.createElement("canvas"); c.width = cv.width || 1; c.height = cv.height || 1;
  const x = c.getContext("2d");
  if (rong) { x.filter = "hue-rotate(-32deg) saturate(2) brightness(0.95)"; x.drawImage(cv, 0, 0); }
  else {
    x.drawImage(cv, 0, 0); x.globalCompositeOperation = "color"; x.globalAlpha = .85; x.fillStyle = mau; x.fillRect(0, 0, c.width, c.height);
    x.globalAlpha = 1; x.globalCompositeOperation = "destination-in"; x.drawImage(cv, 0, 0); // giữ đúng viền trong suốt của hình gốc
  }
  return (m[nhan] = c);
}

// Đường Môn: vòng sáng dưới bẫy đứng yên (giám đốc 25/12 bỏ vệt) (chỉ vẽ, không đụng đạn)
function veVetAmKhi(w, g, ds) {
  const s = w.P.vc.M.scale || 1, gio = performance.now() / 1000;
  g.save(); g.lineCap = "round";
  for (const m of ds) {
    if (m.t < 0) continue;
    const y = m.y - ((m.d && m.d.h) || 0) * s - (m.z || 0);
    if (m.life > 100) { // bẫy: vòng lớn + cột sáng
      const nhip = .5 + .5 * Math.sin(gio * 6);
      g.globalCompositeOperation = "lighter"; g.strokeStyle = "#5dff7a"; g.globalAlpha = .6 + .4 * nhip; g.lineWidth = 4;
      g.beginPath(); g.ellipse(m.x, m.y, 36 + 7 * nhip, 17 + 3 * nhip, 0, 0, 7); g.stroke();
      const cot = g.createLinearGradient(0, m.y, 0, m.y - 80); cot.addColorStop(0, "#5dff7a"); cot.addColorStop(1, "rgba(93,255,122,0)");
      g.globalAlpha = .28 + .2 * nhip; g.fillStyle = cot; g.fillRect(m.x - 18, m.y - 80, 36, 80);
    }
  }
  g.restore();
}
// ám khí bay, hình gốc nhỏ: chỉ vẽ phi tiêu mới, không vẽ hình gốc nữa (khỏi thành 2 lớp). Bẫy và đòn lớn giữ hình gốc.
function laPhiTieu(w, m) {
  if (m._phiTieu != null) return m._phiTieu; // cache tren dan, tranh tra frame 2 lan/khung
  if (m.life > 100 || !m.d) return (m._phiTieu = false);
  const an = m.d.a[1] || m.d.a[0], f = an && w.P.vc.frame(an.spr, 0);
  return (m._phiTieu = !(f && f.cv && f.cv.width >= 100));
}
// đầu đạn: quầng sáng + phi tiêu 4 cánh xoay
function veDauAmKhi(w, g, ds) {
  const s = w.P.vc.M.scale || 1, gio = performance.now() / 1000;
  g.save();
  const daVe = []; // đạn dính sát nhau (nhiều tiêu một lượt) chỉ vẽ một
  for (const m of ds) {
    if (m.t < 0 || !laPhiTieu(w, m)) continue;
    const y = m.y - ((m.d && m.d.h) || 0) * s - (m.z || 0);
    if (daVe.some((q) => Math.hypot(q[0] - m.x, q[1] - y) < 24)) continue;
    daVe.push([m.x, y]);
    g.globalCompositeOperation = "lighter"; g.globalAlpha = .9;
    const q = g.createRadialGradient(m.x, y, 1, m.x, y, 15);
    q.addColorStop(0, "#ffffff"); q.addColorStop(.3, "rgba(60,255,110,.85)"); q.addColorStop(1, "rgba(20,200,70,0)");
    g.fillStyle = q; g.beginPath(); g.arc(m.x, y, 15, 0, 7); g.fill();
    g.save(); g.translate(m.x, y); g.rotate(gio * 22);
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 10, a = i * Math.PI / 4; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = "#eafff0"; g.fill(); g.lineWidth = 1.5; g.strokeStyle = "#0d7a2c"; g.stroke();
    g.restore();
  }
  g.restore();
}

export function veChieuGoc(w, g, phaiCua, cam, vw, vh) {
  const misDu = w.mis, vfxDu = w.vfx, VC = w.P.vc; if (!VC) return 0;
  const trong = (x, y) => x > cam.x - 220 && x < cam.x + vw + 220 && y > cam.y - 220 && y < cam.y + vh + 300;
  const mis = (misDu || []).filter((m) => trong(m.x, m.y) && String(m._phai ??= phaiCua(w, (m.src && (m.src.root || m.src.id)) || 0)).startsWith("goc"));
  const vfx = (vfxDu || []).filter((f) => f.e && trong(f.e.x, f.e.y) && String(f._phai).startsWith("goc"));
  if (!mis.length && !vfx.length) return 0;
  const phaiCuaHinh = (o) => String(o._phai).slice(4);
  const nhom = new Set([...mis, ...vfx].map(phaiCuaHinh));
  const veKhung = VC.frame;
  const dong = (misDu || []).length > 40; // đông người đánh: bỏ lớp phụ cho nhẹ
  for (const phai of nhom) {
  const mis1 = mis.filter((o) => phaiCuaHinh(o) === phai), vfx1 = vfx.filter((o) => phaiCuaHinh(o) === phai);
  w.mis = mis1; w.vfx = vfx1;
  VC.frame = function (k, i) { const f = veKhung.call(this, k, i); return f && f.cv ? { ...f, cv: nhuom(f.cv, k, phai) } : f; };
  try {
    // rồng Cái Bang: chính hình gốc, chỉ phóng 1,5 lần cho thấy rõ đầu (tầm / sát thương không đổi)
    const veGoc = VC.draw;
    VC.draw = function (c, k, i, x, y, h, al, to = 1) { const z = k === "47da93932c" ? 1.5 : phai === "tangmen" ? 1.4 : 1; // ám khí Đường Môn gốc bé quá
      return veGoc.call(this, c, k, i, x, y, phai === "tangmen" ? h / z : h, al, to * z); };
    try {
      if (DEP && !dong && mis1.length <= 4 && phai !== "tangmen" && g instanceof CanvasRenderingContext2D) {
        // vệt bóng: chính hình đạn gốc vẽ mờ lùi lại phía sau
        g.save();
        for (const [lui, al] of [[34, .08], [17, .18]]) {
          g.globalAlpha = al;
          w.mis = mis1.filter((m) => m.t > .06).map((m) => ({ ...m, x: m.x - Math.cos(m.a) * lui, y: m.y - Math.sin(m.a) * lui })); w.vfx = [];
          w.vcDraw(g);
        }
        g.restore(); w.mis = mis1; w.vfx = vfx1;
      }
      if (phai === "tangmen") veVetAmKhi(w, g, mis1);
      if (phai === "tangmen") w.mis = mis1.filter((m) => !laPhiTieu(w, m));
      // chiêu bắn chùm (quạt rồng...): chỉ VẼ thưa 1/3 cho khỏi dính thành mảng; đạn và sát thương giữ đủ
      if (mis1.length > 6) { let d = 0; for (const m of mis1) m._an ??= d++ % 3 !== 0; w.mis = w.mis.filter((m) => !m._an); }
      w.vcDraw(g); // bản gốc rõ nét
      if (phai === "tangmen") veDauAmKhi(w, g, mis1);
      if (DEP && !dong && mis1.length <= 6 && g instanceof CanvasRenderingContext2D && (_quangDem++ & 1) === 0) quangSang(w, g); // quang sang cach 1 khung: bot 1 luot vcDraw + drawImage toan man
    } finally { VC.draw = veGoc; }
  } finally { w.mis = misDu; w.vfx = vfxDu; VC.frame = veKhung; }
  }
  return mis.length + vfx.length;
}
