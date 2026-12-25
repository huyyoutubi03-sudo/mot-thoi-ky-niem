// Hinh phu cho chieu khong goc/khong PixelFX: vong + loe mau he, tran hat, chi ve.
import { MAU_HE } from "./chieu-goc.js";
let ds = [];
export const soDangVe = () => ds.length;
export function raDauAn(phai, ten, vx, vy, x, y, lon, ho, id, own, vung) {
  if (ds.length > 24) ds.shift();
  ds.push({ x: vx, y: vy, mau: MAU_HE[phai] || "#ffffff", r: Math.max(46, vung || 0) * (lon ? 1.5 : 1), t: 0, ho: !!ho });
}
export function veDauAn(g, dt) {
  if (!ds.length) return;
  g.save(); g.globalCompositeOperation = "lighter";
  ds = ds.filter((e) => {
    e.t += dt; const u = e.t / .55; if (u >= 1) return false;
    g.globalAlpha = .75 * (1 - u); g.strokeStyle = e.mau; g.lineWidth = 3 * (1 - u) + 1;
    g.beginPath(); g.ellipse(e.x, e.y, e.r * (.35 + .65 * u), e.r * (.18 + .32 * u), 0, 0, 7); g.stroke();
    g.globalAlpha = .35 * (1 - u); g.fillStyle = e.mau;
    g.beginPath(); g.arc(e.x, e.y - 26, e.r * .32 * (1 - u * .5), 0, 7); g.fill();
    return true;
  });
  g.restore();
}
export function veDan(g, mis, thongTin, cam, vw, vh) {
  if (!mis || !mis.length) return;
  g.save(); g.globalCompositeOperation = "lighter"; let n = 0;
  for (const m of mis) {
    if (n >= 60 || m.t < 0) continue;
    if (m.x < cam.x - 80 || m.x > cam.x + vw + 80 || m.y < cam.y - 80 || m.y > cam.y + vh + 120) continue;
    const tt = thongTin(m); if (!tt) continue;
    n++; g.globalAlpha = .8; g.fillStyle = MAU_HE[tt[0]] || "#ffffff";
    g.beginPath(); g.arc(m.x, m.y - ((m.d && m.d.h) || 0) - (m.z || 0), 7, 0, 7); g.fill();
  }
  g.restore();
}
