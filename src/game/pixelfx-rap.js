// PixelFX that (github patch-gg/pixelfx, MIT) cho 10 phai 205 chieu, Duong Mon lam truoc 24/12/2026.
// Sprite sheet xuat tu repo bang tools/render.mjs --sheet --no-actor (pixelfx-sheets.js), palette theo he.
// LICENSE/NOTICE kem theo: pixelfx-LICENSE.txt, pixelfx-NOTICE.md (Copyright Patch / Hugo Duprez).
// Ve thay hieu ung goc (vcDraw tat mac dinh, ?hieugoc=1 bat lai): bam vi tri dan that this.mis moi khung,
// no dung luc misHit, chieu khong dan (can chien/bi dong/bua) bung hinh tai muc tieu/nguoi tung,
// vong hao quang duoi chan khi co buff/aura. ?pixel=none tat lop nay de do nen.
import { PIXEL_SHEETS } from "./pixelfx-sheets.js";

// Duong Mon 23 chieu gan tung chieu -> hieu ung PixelFX ten goc
export const PIXEL_DUONG_MON = {
  43: "projectiles/bullet-tracer", // Duong Mon am khi
  45: "explosions/small-explosion", // Tich Lich don (bay no)
  347: "fire/flame-pillar", // Dia Diem Hoa
  303: "nature/poison-burst", // Doc Thich Cot
  47: "projectiles/magic-missile", // Doat Hon Tieu
  50: "projectiles/arrow", // Truy Tam Tien
  54: "nature/leaf-storm", // Man Thien Hoa Vu
  343: "melee/thrust", // Xuyen Tam Thich
  345: "ice/ice-lance", // Han Bang Thich
  349: "lightning/lightning-strike", // Loi Kich Thuat
  48: "arcane/rune-circle", // Tam Nhan
  58: "nature/root-snare", // Thien La Dia Vong
  249: "melee/dagger-flurry", // Tieu Ly Phi Dao
  341: "explosions/firework-burst", // Tan Hoa Tieu
  302: "projectiles/bullet-tracer", // Bao Vu Le Hoa
  339: "melee/double-slash", // Nhiep Hon Nguyet anh
  342: "arcane/arcane-missiles", // Cuu Cung Phi Tinh
  351: "explosions/grenade", // Loan Hoan Kich
  710: "arcane/blink-out", // Me anh Tung 120
  1069: "moves/arrow-shot", // Vo anh Xuyen 150
  1070: "melee/spin-slash", // Thiet Lien Tu Sat 150
  1071: "explosions/big-explosion", // Can Khon Nhat Trich 150
  1110: "explosions/barrel-explosion", // Tich Lich Loan Hoan Kich 150
};
// 9 phai con lai: gan theo phai + kieu (GAN_KIEU cua rap-hieu-ung), cung he khac kieu ro
const THEO_PHAI_KIEU = {
  shaolin: { rong: "moves/holy-smite", chem: "moves/ground-pound", no: "impacts/ground-slam", ho: "holy/divine-shield" },
  tianwang: { chem: "melee/hammer-smash", no: "moves/earth-stomp", set: "lightning/chain-lightning", phong: "nature/tornado", ho: "holy/divine-shield", rong: "moves/holy-smite" },
  wudu: { doc: "nature/poison-cloud", chem: "melee/dagger-flurry", bang: "ice/ice-crystal", set: "lightning/ball-lightning", no: "nature/acid-splash", songAm: "nature/poison-burst", ho: "arcane/rune-circle" },
  emei: { kiemKhi: "melee/sword-slash", bang: "ice/frost-nova", ho: "holy/divine-shield", no: "water/water-orb", chem: "melee/double-slash", songAm: "water/fountain" },
  cuiyan: { bang: "ice/frost-nova", chem: "melee/double-slash", phong: "nature/leaf-storm", no: "water/whirlpool", ho: "arcane/rune-circle" },
  gaibang: { rong: "fire/fireball", chem: "melee/hammer-smash", ho: "holy/divine-shield", no: "explosions/big-explosion" },
  tianren: { no: "fire/fire-ring", chem: "melee/dagger-flurry", songAm: "fire/fire-breath", ho: "arcane/rune-circle" },
  wudang: { kiemKhi: "arcane/arcane-orb", chem: "melee/sword-slash", set: "lightning/ball-lightning", ho: "arcane/magic-circle-cast", no: "arcane/arcane-beam" },
  kunlun: { set: "lightning/chain-lightning", phong: "nature/tornado", bang: "ice/frost-nova", kiemKhi: "arcane/arcane-beam", chem: "melee/thrust", ho: "arcane/rune-circle", no: "lightning/lightning-strike" },
};
const DU_PHONG = { muaTen: "projectiles/arrow", chem: "melee/sword-slash", no: "explosions/small-explosion", ho: "arcane/rune-circle", rong: "moves/holy-smite", bang: "ice/frost-nova", set: "lightning/chain-lightning", doc: "nature/poison-cloud", songAm: "arcane/magic-circle-cast", kiemKhi: "arcane/arcane-orb", phong: "nature/tornado" };
export function pixelSheetCua(id, phai, kieu) {
  if (PIXEL_DUONG_MON[+id]) return PIXEL_DUONG_MON[+id];
  const m = THEO_PHAI_KIEU[phai];
  return (m && m[kieu]) || DU_PHONG[kieu] || "impacts/crit-hit";
}
const XOAY = new Set(["projectiles/arrow", "projectiles/bullet-tracer", "projectiles/energy-disc", "projectiles/magic-missile", "projectiles/homing-missile", "ice/ice-lance", "fire/fireball", "melee/thrust", "moves/arrow-shot"]);
export const PIXEL_BAT = (() => { try { return new URLSearchParams(location.search).get("pixel") !== "none"; } catch { return true; } })();

const imgs = new Map();
function imgCua(key) {
  let im = imgs.get(key);
  if (!im) { im = new Image(); im.src = PIXEL_SHEETS[key].img; imgs.set(key, im); }
  return im;
}
const MAU_HE = ["#f3d35b", "#6fd46a", "#5fb8ff", "#ff6a3a", "#c8965a"];
// Hoanh trang VUA (chinh 19:31): thuong ~1,2-1,5 lan nhan vat, 90/120/150 toi da ~2,5 lan,
 // khong phu kin man/che ten-mau-quai; dep nho nhieu tang/chi tiet. Sheet ~150px, nhan vat ~130px.
export function heSoCap(req, own) {
  const base = req >= 150 ? 2.15 : req >= 120 ? 1.9 : req >= 80 ? 1.7 : 1.35;
  return own ? base : base * 0.6;
}
export function taoPixelFx() {
  const bursts = [], tang = []; let cast = 0, hit = 0, skip = 0, drawn = 0, rung = [0, 0], toiNen = 0;
  // tang phu: vong phep tu luc / song xung kich / loe sang / manh vang / du am tren dat
  function themTang(x, y, req, own, he, loai) {
    const mau = MAU_HE[he >= 0 && he <= 4 ? he : 0];
    const R = (req >= 150 ? 165 : req >= 120 ? 145 : req >= 80 ? 125 : 95) * (own ? 1 : 0.55);
    tang.push({ x, y, t: 0, dur: loai === "duam" ? 2.6 : loai === "tu" ? 0.55 : 0.8, R, mau, loai, own, seed: Math.random() * 6.28 });
    if (tang.length > 90) tang.splice(0, tang.length - 90);
  }
  function veTang(ctx, dt) {
    for (let i = tang.length - 1; i >= 0; i--) {
      const b = tang[i]; b.t += dt; const k = b.t / b.dur;
      if (k >= 1) { tang.splice(i, 1); continue; }
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = b.mau; ctx.fillStyle = b.mau;
      if (b.loai === "tu") { // vong phep tu luc duoi chan nguoi tung, co dan + xoay
        const r = b.R * 0.55 * (0.4 + 0.6 * k);
        ctx.globalAlpha = (b.own ? 0.85 : 0.4) * (1 - k * 0.4); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, r, r / 2, 0, 0, 6.283); ctx.stroke();
        ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, r * 0.7, r * 0.35, 0, b.seed + k * 3, b.seed + k * 3 + 4.2); ctx.stroke();
        for (let j = 0; j < 8; j++) { const a = b.seed + j * 0.785 + k * 2; ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * r, b.y + 4 + Math.sin(a) * r / 2, 3.5, 0, 6.283); ctx.fill(); }
      } else if (b.loai === "song") { // song xung kich + loe sang + manh vang
        const r = b.R * (0.25 + 0.95 * k);
        ctx.globalAlpha = (b.own ? 0.8 : 0.35) * (1 - k); ctx.lineWidth = 7 * (1 - k) + 1.5;
        ctx.beginPath(); ctx.ellipse(b.x, b.y, r, r / 2, 0, 0, 6.283); ctx.stroke();
        if (k < 0.3) { ctx.globalAlpha = (b.own ? 0.55 : 0.22) * (1 - k / 0.3); ctx.beginPath(); ctx.ellipse(b.x, b.y - 26, b.R * 0.42, b.R * 0.3, 0, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = (b.own ? 0.9 : 0.4) * (1 - k);
        for (let j = 0; j < 14; j++) { const a = b.seed + j * 0.449, d = b.R * k * (0.5 + (j % 5) * 0.16);
          ctx.fillRect(b.x + Math.cos(a) * d - 3, b.y - 18 - Math.sin(k * 3.14) * 46 + Math.sin(a) * d / 2, 6, 3); }
      } else { // du am tren dat: vet sang mo dan
        ctx.globalAlpha = (b.own ? 0.34 : 0.15) * (1 - k);
        ctx.beginPath(); ctx.ellipse(b.x, b.y + 2, b.R * 0.8, b.R * 0.4, 0, 0, 6.283); ctx.fill();
      }
      ctx.restore(); drawn++;
    }
  }
  function veSheet(ctx, key, x, y, t, scale, angle, alpha) {
    const s = PIXEL_SHEETS[key]; if (!s) return;
    const im = imgCua(key); if (!im.complete || !im.naturalWidth) return;
    const f = Math.min(s.n - 1, Math.floor(t * 24));
    const sx = (f % s.cols) * s.w, sy = Math.floor(f / s.cols) * s.h;
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.95 : alpha;
    ctx.globalCompositeOperation = "source-over"; // nen sang ban ngay: lighter bi rua mat
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(im, sx, sy, s.w, s.h, -s.px * scale, -s.py * scale, s.w * scale, s.h * scale);
    ctx.restore(); drawn++;
  }
  return {
    // bung hinh khi ra chieu (muc tieu/diem nham, ho tai nguoi tung)
    ra(key, x, y, lon, own, crowd, o) {
      if (!PIXEL_BAT) return;
      const req = o && o.req ? o.req : lon ? 120 : 0, he = o ? o.he : 0;
      const tran = crowd > 120 ? 10 : crowd > 60 ? 18 : 32;
      if (!own && bursts.length >= tran) { skip++; return; }
      bursts.push({ key, x, y, t: 0, dur: req >= 120 ? 1.15 : req >= 80 ? 1.0 : 0.85, scale: heSoCap(req, own), own, alpha: own ? 0.92 : 0.55 });
      if (bursts.length > 48) bursts.splice(0, bursts.length - 48);
      if (o && o.cx != null) themTang(o.cx, o.cy, req, own, he, "tu"); // vong phep tu luc tai nguoi tung
      themTang(x, y, req, own, he, "song");
      if (req >= 80) themTang(x, y, req, own, he, "duam");
      if (own && req >= 80) { toiNen = req >= 150 ? 0.16 : req >= 120 ? 0.13 : 0.1; rung = [(Math.random() - 0.5) * (req >= 150 ? 7 : 5), (Math.random() - 0.5) * 4]; }
      cast++;
    },
    no(key, x, y, lon, o) { // misHit: no dung luc trung
      if (!PIXEL_BAT) return;
      const req = o && o.req ? o.req : lon ? 120 : 0, own = !o || o.own !== false, he = o ? o.he : 0;
      bursts.push({ key: req >= 80 ? "explosions/big-explosion" : "explosions/small-explosion", x, y: y - 30, t: 0, dur: req >= 120 ? 1.0 : 0.75, scale: heSoCap(req, own) * 0.92, own, alpha: own ? 0.92 : 0.55 });
      themTang(x, y, req, own, he, "song");
      if (req >= 80) themTang(x, y, req, own, he, "duam");
      if (own && req >= 120) rung = [(Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4];
      hit++;
    },
    ve(ctx, w, cam, vw, vh, dt, sheetCuaDan) {
      if (!PIXEL_BAT) return;
      // dan that: bam vi tri missile moi khung (logic dan/sat thuong giu nguyen)
      let nDan = 0;
      for (const m of w.mis || []) {
        if (m.t < 0 || m.done) continue;
        if (nDan >= 60) break;
        if (m.x < cam.x - 200 || m.x > cam.x + vw + 200 || m.y < cam.y - 200 || m.y > cam.y + vh + 260) continue;
        const key = sheetCuaDan(m); if (!key) continue;
        const lon = m._pixelLon;
        veSheet(ctx, key, m.x, m.y - 42 - (m.z || 0) * 0.75, (performance.now() / 1000) % 0.66, heSoCap(m._pixelReq || (lon ? 120 : 0), m._pixelOwn !== false), XOAY.has(key) ? m.a : 0, m._pixelOwn === false ? 0.6 : 0.97);
        nDan++;
      }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]; b.t += dt;
        if (b.t >= b.dur) { bursts.splice(i, 1); continue; }
        if (b.x < cam.x - 260 || b.x > cam.x + vw + 260 || b.y < cam.y - 260 || b.y > cam.y + vh + 320) continue;
        veSheet(ctx, b.key, b.x, b.y - 36, (0.04 + 0.92 * (b.t / b.dur)) * 0.66, b.scale * (0.75 + 0.45 * Math.min(1, b.t / (b.dur * 0.45))), 0, (b.alpha || 0.98) * (1 - b.t / b.dur * 0.25)); // no ra to dan
      }
      veTang(ctx, dt);
      if (toiNen > 0.01) { ctx.save(); ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = `rgba(8,6,18,${toiNen})`;
        ctx.fillRect(cam.x - 80, cam.y - 80, vw + 160, vh + 160); ctx.restore(); toiNen *= Math.pow(0.02, dt); }
      // vong hao quang: buff/aura nguoi choi + bot co vong sang gan camera (bi dong/bua khong trong)
      const t = (performance.now() / 1000) % 0.66;
      try {
        if ((w.player && w.player.buffs && w.player.buffs.size) || (w.hero && w.hero.oChieu && w.hero.oChieu.phai))
          veSheet(ctx, "arcane/rune-circle", w.player.x, w.player.y + 6, t, 1.15, 0, 0.55);
        let n = 0;
        if (w.others) for (const e of w.others.values ? w.others.values() : w.others) {
          if (n >= 12) break;
          if (e && (e.vs || e.bl) && e.x > cam.x && e.x < cam.x + vw && e.y > cam.y && e.y < cam.y + vh) { veSheet(ctx, "arcane/rune-circle", e.x, e.y + 6, t, 1.0, 0, 0.45); n++; }
        }
      } catch { /* hao quang phu, loi thi bo qua */ }
    },
    info() { return { bat: PIXEL_BAT, sheets: Object.keys(PIXEL_SHEETS).length, cast, hit, skip, drawn, bursts: bursts.length, tang: tang.length, rung, toiNen }; }, layRung() { const r = rung; rung = [0, 0]; return r; },
  };
}
