// Lớp làm đẹp chiêu thức cho Canvas2D: vẽ CHỒNG lên hiệu ứng gốc, không thay thế.
// Dùng: LopHieuUng.ra(kieu, x, y, tx, ty, he, lon)  -> khi ra chiêu (toạ độ màn hình)
//       LopHieuUng.ve(ctx, dt)                      -> mỗi khung, sau khi vẽ nhân vật; trả về [dx,dy] để rung
(function (g) {
  const HE = [['#fff3b0', '#ffb300'], ['#d9ffd0', '#22c55e'], ['#dff3ff', '#2f9bff'], ['#ffe0a8', '#ff4d1f'], ['#f4dcb4', '#b7793a']];
  const TRAN = 700, hat = [], viec = [], dem = new Map();
  let rung = 0;

  function dom(mau) { // đốm sáng vẽ sẵn
    let c = dem.get(mau);
    if (c) return c;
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
  const them = (t, ve, cho = 0) => viec.push({ t: 0, d: t, cho: cho, ve });

  function diem(k, x, y, s, mau, a) { k.globalAlpha = a; k.drawImage(dom(mau), x - s / 2, y - s / 2, s, s); }

  function cham(x, y, m, lon) { // lóe sáng + sóng xung kích + tia
    rung = Math.max(rung, lon ? 9 : 4);
    toe(x, y, lon ? 46 : 22, lon ? 330 : 220, 16, m[1]);
    them(.4, (k, p) => {
      diem(k, x, y, (lon ? 230 : 130) * (.4 + p), m[0], 1 - p);
      k.globalAlpha = 1 - p; k.strokeStyle = m[1]; k.lineWidth = 9 * (1 - p) + 1;
      k.beginPath(); k.ellipse(x, y + 14, (lon ? 150 : 85) * p + 8, ((lon ? 150 : 85) * p + 8) * .48, 0, 0, 7); k.stroke();
    });
  }

  function tran(x, y, m, r, t) { // vòng phép dưới chân
    them(t, (k, p) => {
      const a = Math.min(1, p * 5, (1 - p) * 3), q = p * 4;
      k.save(); k.translate(x, y); k.scale(1, .48); k.rotate(q); k.globalAlpha = a; k.strokeStyle = m[1];
      for (const [rr, w] of [[r, 4], [r * .82, 2], [r * .45, 2]]) { k.lineWidth = w; k.beginPath(); k.arc(0, 0, rr, 0, 7); k.stroke(); }
      k.lineWidth = 2; k.beginPath();
      for (let i = 0; i <= 8; i++) { const g2 = i * 3 * Math.PI / 4; k[i ? 'lineTo' : 'moveTo'](Math.cos(g2) * r * .82, Math.sin(g2) * r * .82); }
      k.stroke();
      for (let i = 0; i < 12; i++) { k.rotate(Math.PI / 6); k.fillStyle = m[0]; k.fillRect(r * .87, -2, 9, 4); }
      k.restore();
      if (Math.random() < .6) h(x + rnd(-r, r), y + rnd(-r, r) * .48, 0, rnd(-90, -30), rnd(6, 14), .7, m[1]);
    });
  }

  const KIEU = {
    rong(x, y, tx, ty, m, lon) { // rồng khí uốn lượn
      const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, S = lon ? 1.6 : 1;
      const vt = u => { const w = Math.sin(u * 10) * 38 * S * Math.sin(Math.PI * Math.min(u, 1)); return [x + dx * u + nx * w, y - 30 + dy * u + ny * w]; };
      tran(x, y, m, 62 * S, .7);
      them(.6, (k, p) => {
        for (let i = 22; i >= 0; i--) {
          const u = p * 1.15 - i * .022; if (u < 0 || u > 1) continue;
          const [px, py] = vt(u), s = (52 - i * 1.8) * S;
          diem(k, px, py, s, m[1], .85);
          if (i % 3 === 0) { diem(k, px + nx * s * .35, py + ny * s * .35, s * .45, m[0], .9); diem(k, px - nx * s * .35, py - ny * s * .35, s * .45, m[0], .9); }
        }
        if (p < .87) { // đầu rồng: sừng, mắt, râu
          const [px, py] = vt(p * 1.15), [qx, qy] = vt(Math.max(0, p * 1.15 - .04)), a = Math.atan2(py - qy, px - qx);
          k.save(); k.translate(px, py); k.rotate(a); k.scale(S, S); if (Math.cos(a) < 0) k.scale(1, -1);
          k.globalAlpha = 1; k.fillStyle = m[1];
          k.beginPath(); k.moveTo(30, 0); k.lineTo(8, -14); k.lineTo(-14, -12); k.lineTo(-30, -28); k.lineTo(-20, -8); k.lineTo(-24, 8); k.lineTo(-8, 12); k.lineTo(6, 8); k.lineTo(26, 12); k.lineTo(14, 2); k.closePath(); k.fill();
          k.strokeStyle = m[0]; k.lineWidth = 2; k.beginPath(); k.moveTo(26, -2); k.quadraticCurveTo(10, -30, -34, -20); k.moveTo(24, 8); k.quadraticCurveTo(4, 30, -30, 22); k.stroke();
          k.fillStyle = '#fff'; k.beginPath(); k.arc(6, -6, 3.5, 0, 7); k.fill();
          k.restore(); h(px, py, rnd(-60, 60), rnd(-60, 60), rnd(8, 18), .45, m[0]);
        }
      });
      them(.01, () => cham(tx, ty - 20, m, lon), .5);
    },
    muaTen(x, y, tx, ty, m, lon) {
      const n = lon ? 34 : 14, R = lon ? 130 : 70;
      tran(tx, ty, m, R, 1.1);
      for (let i = 0; i < n; i++) {
        const ex = tx + rnd(-R, R) * .8, ey = ty + rnd(-R, R) * .35, cho = i * (.55 / n);
        them(.28, (k, p) => {
          const u = p * p, px = ex - 110 * (1 - u), py = ey - 300 * (1 - u);
          k.globalAlpha = 1; k.strokeStyle = m[0]; k.lineWidth = 3; k.beginPath(); k.moveTo(px, py); k.lineTo(px - 20, py - 54); k.stroke();
          k.strokeStyle = m[1]; k.lineWidth = 7; k.globalAlpha = .4; k.beginPath(); k.moveTo(px, py); k.lineTo(px - 34, py - 92); k.stroke();
          diem(k, px, py, 26, m[1], 1);
        }, cho);
        them(.01, () => { toe(ex, ey, 5, 120, 11, m[1]); rung = Math.max(rung, 2); if (i % 5 === 0) cham(ex, ey, m, false); }, cho + .28);
      }
    },
    chem(x, y, tx, ty, m, lon) { // côn ảnh / đao ảnh
      const a0 = Math.atan2(ty - y, tx - x), n = lon ? 5 : 3, R = lon ? 150 : 96;
      for (let i = 0; i < n; i++) them(.26, (k, p) => {
        const dau = i % 2 ? -1 : 1, a = a0 + dau * (-1.5 + 3 * p);
        k.save(); k.translate(x, y - 28); k.scale(1, .68); k.strokeStyle = m[1]; k.lineCap = 'round';
        for (let j = 0; j < 4; j++) {
          k.globalAlpha = (1 - p) * (1 - j * .22); k.lineWidth = 22 - j * 5; if (j === 3) k.strokeStyle = m[0];
          k.beginPath(); k.arc(0, 0, R - j * 8 + i * 6, a - dau * (1.6 - j * .25), a, dau < 0); k.stroke();
        }
        diem(k, Math.cos(a) * (R + i * 6), Math.sin(a) * (R + i * 6), 40, m[1], 1 - p);
        k.restore();
      }, i * .11);
      them(.01, () => cham(tx, ty - 20, m, lon), n * .11);
    },
    no(x, y, tx, ty, m, lon) { // cột lửa / bẫy nổ lần lượt
      const n = lon ? 9 : 5, R = lon ? 115 : 68;
      tran(tx, ty, m, R + 24, 1.2);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, px = tx + (i ? Math.cos(a) * R : 0), py = ty + (i ? Math.sin(a) * R * .48 : 0), cho = .2 + i * .09;
        them(.5, (k, p) => {
          const cao = (lon ? 210 : 130) * Math.min(1, p * 4);
          for (let j = 0; j < 7; j++) diem(k, px + Math.sin(p * 20 + j) * 4, py - cao * j / 7, (60 - j * 6) * (1 - p * .5), j < 2 ? m[0] : m[1], (1 - p) * .9);
        }, cho);
        them(.01, () => cham(px, py, m, false), cho);
      }
    },
    ho(x, y, tx, ty, m, lon) { // hộ thể / bổ trợ
      const R = lon ? 90 : 58;
      tran(x, y, m, R, 1.4);
      them(1.2, (k, p) => {
        const a = Math.min(1, p * 4, (1 - p) * 3);
        diem(k, x, y - 36, R * 2.6, m[1], a * .3);
        k.globalAlpha = a; k.strokeStyle = m[0]; k.lineWidth = 2.5; k.beginPath(); k.ellipse(x, y - 34, R * .72, R * .95, 0, 0, 7); k.stroke();
        for (let i = 0; i < 6; i++) { const q = p * 9 + i * 1.047; diem(k, x + Math.cos(q) * R * .8, y - 34 + Math.sin(q) * R * .3, 26, m[0], a); }
      });
    }
  };

  g.LopHieuUng = {
    kieu: Object.keys(KIEU),
    ra(kieu, x, y, tx, ty, he, lon) { if (viec.length < 260) (KIEU[kieu] || KIEU.chem)(x, y, tx, ty, HE[he] || HE[0], !!lon); },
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
