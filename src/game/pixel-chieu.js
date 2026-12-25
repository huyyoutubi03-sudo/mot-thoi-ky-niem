// Gắn hiệu ứng PixelFX (MIT, pixelfx-LICENSE.txt) cho chiêu có tên khớp. Chỉ vẽ, không đụng đạn / sát thương. ?px=0 tắt.
import { PIXEL_SHEETS } from "./pixelfx-sheets.js";
import { MAU_HE } from "./chieu-goc.js"; // cùng bảng màu hệ với chiêu gốc
const TAT = (() => { try { return new URLSearchParams(location.search).get("px") === "0"; } catch { return false; } })();
// thứ tự: khớp trước thắng
const BANG = [
  [/sương/, "ice/frost-nova"], [/băng|tuyết|hàn(?!g)/, "ice/ice-crystal"],
  [/ngũ lôi|thiên lôi|lôi|điện|sét/, "lightning/lightning-strike"],
  [/độc sa|độc vụ|vụ|khói|chướng/, "nature/poison-cloud"], [/độc|cổ chưởng|thi /, "nature/poison-burst"],
  [/liên hoàn|hỏa liên|liên diệm/, "fire/fire-ring"], [/hỏa|viêm|diệm/, "fire/flame-pillar"],
  [/diệp|hoa vũ|phiêu hoa/, "nature/leaf-storm"], [/toàn phong|cuồng phong|truy phong|phong/, "nature/tornado"],
  [/hải|triều|thủy|lãng|giang/, "water/whirlpool"],
  [/thái cực|vô cực|vô ngã|lưỡng nghi|bát quái/, "arcane/rune-circle"],
  [/kiếm/, "melee/spin-slash"], [/đao|trảm/, "melee/heavy-cleave"], [/chùy|chuỳ/, "melee/hammer-smash"],
  [/thương|mâu/, "melee/thrust"], [/sơn|địa|thạch/, "moves/earth-stomp"],
];
export function pixelTheoTen(ten) {
  if (TAT) return null;
  const t = String(ten || "").toLowerCase();
  if (/(đao|kiếm|chưởng|thương|chùy|tiên|bổng) pháp$/.test(t)) return null; // chiêu bị động
  for (const [re, k] of BANG) if (re.test(t) && PIXEL_SHEETS[k]) return k;
  return null;
}
const anh = new Map();
function lay(k) { let a = anh.get(k); if (!a) { a = new Image(); a.src = PIXEL_SHEETS[k].img; anh.set(k, a); } return a; }
const TO_MAU = (() => { try { return new URLSearchParams(location.search).get("mau") !== "0"; } catch { return true; } })();
const nhuomKho = new Map();
function nhuom(k, a, mau) { // tô cả tấm hình một lần cho mỗi (hiệu ứng, màu)
  if (!TO_MAU || !mau) return a;
  const nhan = k + mau; let c = nhuomKho.get(nhan); if (c) return c;
  c = document.createElement("canvas"); c.width = a.naturalWidth; c.height = a.naturalHeight;
  const x = c.getContext("2d");
  x.drawImage(a, 0, 0); x.globalCompositeOperation = "color"; x.globalAlpha = .8; x.fillStyle = mau; x.fillRect(0, 0, c.width, c.height);
  x.globalAlpha = 1; x.globalCompositeOperation = "destination-in"; x.drawImage(a, 0, 0);
  nhuomKho.set(nhan, c); return c;
}
let ds = [];
export const soPixel = () => ds.length + cham.length;
export function raPixel(k, x, y, vung, phai) {
  if (ds.length > 24) ds.shift();
  lay(k); ds.push({ k, x, y, r: vung, t: -0.18, mau: MAU_HE[phai] }); // trễ chút cho khớp lúc đòn tới
}
// chạm mới loé: chớp 100ms + sóng elip 280ms + 6 mảnh
let cham = [], lucCham = 0;
const _gradCham = new Map(); // gradient tai goc toa do, cache theo mau thay vi tao moi khung
function gradCham(mau) { let q = _gradCham.get(mau); if (!q) { q = document.createElement("canvas").getContext("2d").createRadialGradient(0, 0, 1, 0, 0, 34); q.addColorStop(0, "#ffffff"); q.addColorStop(.4, mau); q.addColorStop(1, "rgba(0,0,0,0)"); _gradCham.set(mau, q); } return q; }
export function raCham(x, y, phai) {
  const gio = performance.now();
  if (gio - lucCham < 90 || cham.length >= 12) return;
  lucCham = gio; cham.push({ x, y, mau: MAU_HE[phai] || "#ffffff", t: 0 });
}
function veCham(g, dt) {
  if (!cham.length) return;
  g.save(); g.globalCompositeOperation = "lighter";
  cham = cham.filter((c) => {
    c.t += dt; const u = c.t / .28; if (u >= 1) return false;
    const y = c.y - 24;
    if (c.t < .1) {
      g.save(); g.translate(c.x, y);
      g.globalAlpha = .8 * (1 - c.t / .1); g.fillStyle = gradCham(c.mau); g.beginPath(); g.arc(0, 0, 34, 0, 7); g.fill();
      g.restore();
    }
    g.strokeStyle = c.mau; g.fillStyle = c.mau;
    g.globalAlpha = .7 * (1 - u); g.lineWidth = 3 * (1 - u) + 1;
    g.beginPath(); g.ellipse(c.x, c.y, 14 + 48 * u, 7 + 24 * u, 0, 0, 7); g.stroke();
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + c.x, r = 10 + 34 * u; g.fillRect(c.x + Math.cos(a) * r - 1.5, y + Math.sin(a) * r * .7 - 1.5, 3, 3); }
    return true;
  });
  g.restore();
}
export function vePixel(g, dt) {
  veCham(g, dt);
  if (!ds.length) return;
  g.save(); g.imageSmoothingEnabled = true;
  ds = ds.filter((e) => {
    e.t += dt; const S = PIXEL_SHEETS[e.k], a = lay(e.k);
    const dai = Math.max(.7, S.n / S.fps), u = e.t / dai;
    if (u >= 1) return false;
    if (u < 0 || !a.complete || !a.naturalWidth) return true;
    const i = Math.min(S.n - 1, Math.floor(u * S.n)), s = (e.r * 2.1) / S.w;
    g.globalAlpha = Math.min(1, u * 7, (1 - u) * 3) * .92;
    g.drawImage(nhuom(e.k, a, e.mau), (i % S.cols) * S.w, Math.floor(i / S.cols) * S.h, S.w, S.h, e.x - (S.px ?? S.w / 2) * s, e.y - (S.py ?? S.h / 2) * s, S.w * s, S.h * s);
    return true;
  });
  g.restore();
}
