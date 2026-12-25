// Kiểu hiệu ứng mở rộng 24/12/2026 (file riêng, cùng cách vẽ sáng chồng của lop-hieu-ung.js
// của giám đốc — file gốc giữ nguyên không sửa). Vẽ CHỒNG lên hiệu ứng gốc, không thay thế.
// API: LopHieuUngMoRong.ra(kieu,x,y,tx,ty,he,lon) + ve(ctx,dt)->[dx,dy] rung.
// Kiểu mới: bang (băng), set (sét), doc (độc), songAm (đàn/sóng âm), kiemKhi (kiếm khí), phong (lốc gió).
// Giới hạn hạt: trần 500 hạt + 180 việc; hạt giảm một nửa khi pool quá nửa.
(function (g) {
  const HE = [['#fff3b0', '#ffb300'], ['#d9ffd0', '#22c55e'], ['#dff3ff', '#2f9bff'], ['#ffe0a8', '#ff4d1f'], ['#f4dcb4', '#b7793a']];
  const TRAN = 500, hat = [], viec = [], dem = new Map();
  let rung = 0;
  function dom(mau) {
    let c = dem.get(mau); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = 64;
    const k = c.getContext('2d'), r = k.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff'); r.addColorStop(.25, mau); r.addColorStop(1, 'rgba(0,0,0,0)');
    k.fillStyle = r; k.fillRect(0, 0, 64, 64); dem.set(mau, c); return c;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function h(x, y, vx, vy, s, t, mau, gr = 0) { if (hat.length < TRAN) hat.push({ x, y, vx, vy, s, t, t0: t, mau, gr }); }
  function toe(x, y, n, v, s, mau, gr = 300) {
    n = hat.length > TRAN / 2 ? n >> 1 : n;
    for (let i = 0; i < n; i++) { const a = rnd(0, 7), m = rnd(v * .3, v); h(x, y, Math.cos(a) * m, Math.sin(a) * m * .6 - 40, rnd(s * .5, s), rnd(.3, .8), mau, gr); }
  }
  const them = (t, ve, cho = 0) => { if (viec.length < 180) viec.push({ t: 0, d: t, cho, ve }); };
  function diem(k, x, y, s, mau, a) { k.globalAlpha = a; k.drawImage(dom(mau), x - s / 2, y - s / 2, s, s); }
  function cham(x, y, m, lon) {
    rung = Math.max(rung, lon ? 9 : 4);
    toe(x, y, lon ? 40 : 20, lon ? 320 : 210, 15, m[1]);
    them(.4, (k, p) => {
      diem(k, x, y, (lon ? 220 : 125) * (.4 + p), m[0], 1 - p);
      k.globalAlpha = 1 - p; k.strokeStyle = m[1]; k.lineWidth = 8 * (1 - p) + 1;
      k.beginPath(); k.ellipse(x, y + 14, (lon ? 145 : 82) * p + 8, ((lon ? 145 : 82) * p + 8) * .48, 0, 0, 7); k.stroke();
    });
  }
  function tran(x, y, m, r, t) {
    them(t, (k, p) => {
      const a = Math.min(1, p * 5, (1 - p) * 3);
      k.save(); k.translate(x, y); k.scale(1, .48); k.rotate(p * 4); k.globalAlpha = a; k.strokeStyle = m[1];
      for (const [rr, w] of [[r, 4], [r * .82, 2], [r * .45, 2]]) { k.lineWidth = w; k.beginPath(); k.arc(0, 0, rr, 0, 7); k.stroke(); }
      k.restore();
      if (Math.random() < .5) h(x + rnd(-r, r), y + rnd(-r, r) * .48, 0, rnd(-80, -25), rnd(6, 13), .7, m[1]);
    });
  }
  const KIEU = {
    bang(x, y, tx, ty, m, lon) { // cột băng + mảnh băng rơi quanh mục tiêu
      const n = lon ? 11 : 6, R = lon ? 120 : 72;
      tran(tx, ty, m, R, 1.1);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, px = tx + (i ? Math.cos(a) * R * .8 : 0), py = ty + (i ? Math.sin(a) * R * .38 : 0), cho = i * .06;
        them(.55, (k, p) => {
          const cao = (lon ? 190 : 120) * Math.min(1, p * 3.5) * (i ? .65 : 1), w = (lon ? 30 : 20) * (i ? .7 : 1);
          k.globalAlpha = (1 - p * .7); k.fillStyle = m[1];
          k.beginPath(); k.moveTo(px - w, py); k.lineTo(px, py - cao); k.lineTo(px + w, py); k.lineTo(px + w * .35, py); k.lineTo(px, py - cao * .55); k.lineTo(px - w * .35, py); k.closePath(); k.fill();
          k.fillStyle = m[0]; k.beginPath(); k.moveTo(px - w * .4, py); k.lineTo(px, py - cao); k.lineTo(px + w * .15, py); k.closePath(); k.fill();
          diem(k, px, py - cao, 42, m[0], (1 - p) * .8);
        }, cho);
      }
      for (let i = 0; i < (lon ? 26 : 14); i++) h(tx + rnd(-R, R), ty - rnd(120, 260), rnd(-25, 25), rnd(120, 230), rnd(7, 15), rnd(.6, 1.1), m[0], 60);
      them(.01, () => cham(tx, ty - 16, m, lon), .35);
    },
    set(x, y, tx, ty, m, lon) { // sét đánh từ trời xuống mục tiêu + tia nhánh
      const n = lon ? 5 : 3;
      tran(tx, ty, m, lon ? 120 : 74, .8);
      for (let i = 0; i < n; i++) {
        const ex = tx + rnd(-55, 55) * (lon ? 1.6 : 1), ey = ty + rnd(-18, 18), cho = i * .13;
        const pts = []; let px = ex + rnd(-50, 50), py = ey - (lon ? 340 : 250);
        pts.push([px, py]);
        for (let j = 1; j < 7; j++) { px += (ex - px) / (7 - j) + rnd(-26, 26); py += (ey - py) / (7 - j); pts.push([px, py]); }
        pts.push([ex, ey]);
        them(.22, (k, p) => {
          k.lineCap = 'round';
          for (const [w, mau, al] of [[11, m[1], .45], [5, m[0], .9], [2, '#ffffff', 1]]) {
            k.globalAlpha = al * (1 - p); k.strokeStyle = mau; k.lineWidth = w;
            k.beginPath(); pts.forEach(([qx, qy], j) => k[j ? 'lineTo' : 'moveTo'](qx, qy)); k.stroke();
          }
          diem(k, ex, ey - 8, 90, m[0], 1 - p);
        }, cho);
        them(.01, () => { toe(ex, ey, 12, 240, 12, m[1]); rung = Math.max(rung, lon ? 7 : 4); }, cho + .05);
      }
      them(.01, () => cham(tx, ty - 14, m, lon), n * .13);
    },
    doc(x, y, tx, ty, m, lon) { // sương độc + bong bóng độc quanh mục tiêu
      const R = lon ? 125 : 78;
      tran(tx, ty, m, R, 1.3);
      them(1.15, (k, p) => {
        const a = Math.min(1, p * 4, (1 - p) * 2.5);
        for (let i = 0; i < 7; i++) {
          const q = p * 5 + i * .9, px = tx + Math.cos(q) * R * .62, py = ty - 26 + Math.sin(q * 1.7) * 22 - p * 34;
          diem(k, px, py, (lon ? 105 : 72), m[1], a * .34);
        }
        diem(k, tx, ty - 40 - p * 26, R * 1.7, m[1], a * .3);
      });
      for (let i = 0; i < (lon ? 34 : 20); i++)
        h(tx + rnd(-R, R) * .85, ty + rnd(-12, 16), rnd(-18, 18), rnd(-95, -38), rnd(9, 20), rnd(.7, 1.3), i % 3 ? m[1] : m[0], -30);
      them(.01, () => cham(tx, ty - 22, m, false), .3);
    },
    songAm(x, y, tx, ty, m, lon) { // sóng âm vòng tròn lan từ người tung tới mục tiêu
      const n = lon ? 7 : 5;
      tran(x, y, m, lon ? 92 : 60, 1.0);
      for (let i = 0; i < n; i++) them(.75, (k, p) => {
        const cx = x + (tx - x) * p, cy = y - 34 + (ty - y) * p, r = (18 + p * (lon ? 120 : 80));
        k.globalAlpha = (1 - p) * .95; k.strokeStyle = i % 2 ? m[0] : m[1]; k.lineWidth = 4.5 - p * 2.5;
        k.beginPath(); k.ellipse(cx, cy, r, r * .62, 0, 0, 7); k.stroke();
        diem(k, cx + r * .7, cy - r * .45, 26, m[0], (1 - p) * .9);
      }, i * .12);
      them(.01, () => cham(tx, ty - 24, m, lon), n * .12 + .3);
    },
    kiemKhi(x, y, tx, ty, m, lon) { // kiếm khí: lưỡi kiếm sáng lao + cắm quanh mục tiêu
      const n = lon ? 9 : 5, R = lon ? 105 : 64;
      tran(tx, ty, m, R, 1.0);
      for (let i = 0; i < n; i++) {
        const ex = tx + rnd(-R, R) * .8, ey = ty + rnd(-R, R) * .34, cho = i * .09;
        them(.3, (k, p) => {
          const u = p * p, px = ex + (x - ex) * (1 - u) * .55, py = ey - 250 * (1 - u);
          k.save(); k.translate(px, py); k.rotate(.5);
          k.globalAlpha = 1; k.fillStyle = m[0];
          k.beginPath(); k.moveTo(0, 34); k.lineTo(7, -6); k.lineTo(3, -58); k.lineTo(-3, -58); k.lineTo(-7, -6); k.closePath(); k.fill();
          k.fillStyle = m[1]; k.fillRect(-13, -10, 26, 5);
          k.restore(); diem(k, px, py, 46, m[1], .75);
        }, cho);
        them(.01, () => { toe(ex, ey, 7, 150, 11, m[1]); if (i % 4 === 0) cham(ex, ey, m, false); }, cho + .3);
      }
      them(.01, () => cham(tx, ty - 18, m, lon), n * .09 + .25);
    },
    phong(x, y, tx, ty, m, lon) { // lốc gió xoáy quanh mục tiêu
      const R = lon ? 105 : 66;
      tran(tx, ty, m, R + 18, 1.15);
      them(1.0, (k, p) => {
        const a = Math.min(1, p * 4, (1 - p) * 2.5), cao = lon ? 230 : 150;
        for (let j = 0; j < 26; j++) {
          const u = j / 26, q = p * 16 + u * 9, rr = R * (.25 + u * .85);
          diem(k, tx + Math.cos(q) * rr, ty - u * cao, 30 + u * 34, j % 3 ? m[1] : m[0], a * .55);
        }
        k.globalAlpha = a * .8; k.strokeStyle = m[0]; k.lineWidth = 3;
        for (let j = 0; j < 3; j++) {
          k.beginPath();
          for (let s = 0; s <= 20; s++) { const u = s / 20, q = p * 16 + u * 9 + j * 2.1, rr = R * (.25 + u * .85);
            const px = tx + Math.cos(q) * rr, py = ty - u * cao; k[s ? 'lineTo' : 'moveTo'](px, py); }
          k.stroke();
        }
      });
      for (let i = 0; i < (lon ? 24 : 14); i++) h(tx + rnd(-R, R), ty + rnd(-8, 14), rnd(-70, 70), rnd(-170, -70), rnd(8, 16), rnd(.5, 1), m[0], -60);
      them(.01, () => cham(tx, ty - 20, m, lon), .55);
    }
  };
  g.LopHieuUngMoRong = {
    kieu: Object.keys(KIEU),
    ra(kieu, x, y, tx, ty, he, lon) { if (viec.length < 180) (KIEU[kieu] || KIEU.kiemKhi)(x, y, tx, ty, HE[he] || HE[0], !!lon); },
    ve(k, dt) {
      k.save(); k.globalCompositeOperation = 'lighter';
      for (let i = 0; i < viec.length; i++) {
        const v = viec[i];
        if (v.cho > 0) { v.cho -= dt; continue; }
        v.t += dt; const p = v.t / v.d;
        if (p >= 1 && v.d > .02) { viec.splice(i--, 1); continue; }
        k.save(); v.ve(k, Math.min(p, .999)); k.restore();
        if (v.d <= .02) viec.splice(i--, 1);
      }
      for (let i = hat.length - 1; i >= 0; i--) {
        const q = hat[i]; q.t -= dt;
        if (q.t <= 0) { hat[i] = hat[hat.length - 1]; hat.pop(); continue; }
        q.vy += q.gr * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        diem(k, q.x, q.y, q.s * (.4 + q.t / q.t0), q.mau, q.t / q.t0);
      }
      k.restore();
      const r = rung; rung = Math.max(0, rung - 40 * dt);
      return r > .5 ? [rnd(-r, r), rnd(-r, r)] : [0, 0];
    }
  };
})(window);
