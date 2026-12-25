// Hiệu ứng chiêu mới 10 phái (bản chép chơi cá nhân 24/12/2026) — CHỈ lớp hình + tiếng tự sinh,
// không đổi lối chơi / sát thương / nội lực / hồi chiêu cũ: móc castStart (mình), chieuAo (bot/người khác
// cùng bãi phát lại để vẽ), misHit (chạm) của vocong.js rồi vẽ thêm hạt/vòng/vệt theo phái.
// Ý tưởng học từ Eteru ThreeJS VFX (Apache-2.0/MIT, công thức windup-release-flight-impact-linger,
// pool có trần, LOD) và PixelFX (MIT, hạt nhỏ/palette/atlas) — không chép asset/mã/font của hai nguồn;
// mọi sprite vẽ sẵn bằng code vào atlas offscreen lúc chạy. Ghi công giữ tại đây + file xem thử.
const SERIES_COL = ["#f3d35b", "#6fd46a", "#5fb8ff", "#ff6a3a", "#c8965a"]; // Kim Mộc Thủy Hỏa Thổ
const SECT = {
  shaolin:  { n: "Thiếu Lâm", col: "#f3d35b", col2: "#fff3c4", shape: "ring",  snd: 196 },
  tianwang: { n: "Thiên Vương", col: "#ffd23a", col2: "#ff8a3a", shape: "arc", snd: 174 },
  tangmen:  { n: "Đường Môn", col: "#6fd46a", col2: "#d8ffb0", shape: "needle", snd: 880 },
  wudu:     { n: "Ngũ Độc", col: "#57d93a", col2: "#b04ae0", shape: "bubble", snd: 220 },
  emei:     { n: "Nga My", col: "#5fb8ff", col2: "#ffd7ec", shape: "petal", snd: 660 },
  cuiyan:   { n: "Thúy Yên", col: "#7fe7ff", col2: "#ffffff", shape: "snow", snd: 740 },
  gaibang:  { n: "Cái Bang", col: "#ff6a3a", col2: "#ffd23a", shape: "wave", snd: 262 },
  tianren:  { n: "Thiên Nhẫn", col: "#ff4a2a", col2: "#ffb03a", shape: "lotus", snd: 233 },
  wudang:   { n: "Võ Đang", col: "#c8965a", col2: "#8fd8ff", shape: "taiji", snd: 330 },
  kunlun:   { n: "Côn Lôn", col: "#e0aa5a", col2: "#b48cff", shape: "bolt", snd: 440 },
};
// Đợt làm: bật dần 2 phái/đợt (đợt 1 Thiếu Lâm + Đường Môn); ?chieu10=all bật cả 10, ?chieu10=none tắt để đo nền.
const BATCHES = [["shaolin", "tangmen"], ["tianwang", "wudu"], ["emei", "cuiyan"], ["gaibang", "tianren"], ["wudang", "kunlun"]];
function enabledSects() {
  try {
    const q = new URLSearchParams(location.search).get("chieu10");
    if (q === "none") return new Set();
    if (q === "all") return new Set(Object.keys(SECT));
    const b = Math.max(1, Math.min(5, parseInt(q || "5", 10) || 5)); // mặc định đủ 5 đợt khi hoàn tất
    return new Set(BATCHES.slice(0, b).flat());
  } catch { return new Set(Object.keys(SECT)); }
}
const ENABLED = enabledSects();

function makeAtlas() {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 64;
  const g = cv.getContext("2d"), keys = Object.keys(SECT);
  keys.forEach((k, i) => {
    const s = SECT[k], x = i * 51.2 + 25.6, y = 32;
    const gr = g.createRadialGradient(x, y, 1, x, y, 24);
    gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.35, s.col2); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill();
    g.strokeStyle = s.col; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 13, 0, 7); g.stroke();
  });
  return { cv, keys };
}

export function installChieu10(World) {
  const P = World.prototype;
  if (P._c10Installed) return; P._c10Installed = true;
  const sectOf = (w, id) => {
    if (!w._c10Map) {
      w._c10Map = new Map();
      for (const f of (w.P.factions || [])) for (const sid of (f.skills || [])) w._c10Map.set(+sid, f.key);
    }
    return w._c10Map.get(+id);
  };
  const state = (w) => w._c10 || (w._c10 = { fx: [], pool: [], atlas: null, lastSnd: 0, cast: 0, hit: 0 });
  function spawn(w, id, x, y, tx, ty, own) {
    const key = sectOf(w, id); if (!key || !ENABLED.has(key)) return;
    // lớp làm đẹp giám đốc (rap-hieu-ung.js) đã phủ cả 10 phái (205 chiêu): lớp tự vẽ này nhường hết
    // để không chồng hai lớp/che hiệu ứng gốc; ?lop=none thì lớp này vẽ lại như cũ để đo nền.
    if (!(w._lopOff ??= (() => { try { return new URLSearchParams(location.search).get("lop") === "none"; } catch { return false; } })())) return;
    const s = w.skDef ? w.skDef(id) : null; if (!s) return;
    const st = state(w), sty = SECT[key];
    const crowd = (w.others ? w.others.size : 0) + (w.mobs ? w.mobs.length : 0);
    const lod = crowd > 120 ? 0.3 : crowd > 60 ? 0.55 : 1; // LOD khi đông: giảm hạt, giữ silhouette
    const tier = s.req >= 150 ? 3 : s.req >= 120 ? 2 : s.req >= 80 ? 1.5 : 1;
    const prop = String(s.prop || "");
    const kind = s.aura ? "aura" : /hồi phục/.test(prop) ? "heal" : /bị động|bị  động/.test(prop) ? "passive"
      : /Công kích/.test(prop) ? (s.phys ? "slash" : "magic") : "buff";
    st.cast++;
    st.fx.push({ key, sty, kind, x, y, tx: tx ?? x, ty: ty ?? y, t: 0, dur: kind === "aura" ? 1.6 : 0.85,
      r: Math.min(190, Math.max(46, (s.radius || 90) * 0.42)) * tier, tier, own: !!own, seed: (id * 2654435761) % 997 });
    // hạt từ pool dùng lại (trần 900), closed-form theo tuổi như PixelFX
    const n = Math.round((kind === "passive" ? 8 : 26) * tier * lod);
    for (let i = 0; i < n; i++) {
      let p = st.pool.find((q) => q.t >= q.dur);
      if (!p) { if (st.pool.length >= 900) break; p = {}; st.pool.push(p); }
      const a = (i / Math.max(1, n)) * Math.PI * 2 + (st.cast % 7) * 0.3;
      Object.assign(p, { x, y, vx: Math.cos(a) * (40 + (i % 5) * 22), vy: Math.sin(a) * 26 - 34,
        t: 0, dur: 0.55 + (i % 4) * 0.12, col: i % 3 ? sty.col : sty.col2, sz: 2 + (i % 3) });
    }
    // tiếng tự sinh theo phái (chỉ chiêu mình + throttle bot), không file âm thanh ngoài
    const now = performance.now();
    if ((own || now - st.lastSnd > 240) && w.P.audio && w.P.audio.ctx) {
      st.lastSnd = now;
      try {
        const ctx = w.P.audio.ctx, o = ctx.createOscillator(), gn = ctx.createGain();
        o.type = kind === "magic" ? "sine" : "triangle";
        o.frequency.setValueAtTime(sty.snd * (kind === "heal" ? 1.5 : 1), ctx.currentTime);
        o.frequency.exponentialRampToValueAtTime(Math.max(60, sty.snd * 0.55), ctx.currentTime + 0.22);
        gn.gain.setValueAtTime(own ? 0.06 : 0.02, ctx.currentTime);
        gn.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.24);
        o.connect(gn).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.25);
      } catch {}
    }
  }
  const _cast = P.castStart, _ao = P.chieuAo, _hit = P.misHit, _upd = P.update, _draw = P.draw;
  if (_cast) P.castStart = function (id, lv, target, point) {
    const r = _cast.call(this, id, lv, target, point);
    spawn(this, id, this.player.x, this.player.y, target ? target.x : point && point[0], target ? target.y : point && point[1], true);
    return r;
  };
  if (_ao) P.chieuAo = function (id, lv, e, pt) {
    const r = _ao.call(this, id, lv, e, pt);
    if (e) spawn(this, id, e.x, e.y, pt && pt[0], pt && pt[1], false); // bot/người khác dùng chiêu phái mình cũng hiện hiệu ứng mới
    return r;
  };
  if (_hit) P.misHit = function (m, e) {
    const r = _hit.call(this, m, e);
    if (m && m.src && e) { const st = state(this); st.hit++; spawn(this, m.src.id, e.x, e.y - 24, e.x, e.y, false); }
    return r;
  };
  P.update = function (dt) {
    const r = _upd.call(this, dt), st = this._c10;
    if (st) {
      for (const f of st.fx) f.t += dt;
      st.fx = st.fx.filter((f) => f.t < f.dur);
      for (const p of st.pool) if (p.t < p.dur) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; }
    }
    return r;
  };
  P.draw = function (ctx, cam, vw, vh) {
    const r = _draw.call(this, ctx, cam, vw, vh), st = this._c10;
    if (!st || (!st.fx.length && !st.pool.some((p) => p.t < p.dur))) return r;
    if (!st.atlas) st.atlas = makeAtlas();
    ctx.save(); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    ctx.globalCompositeOperation = "lighter";
    for (const f of st.fx) {
      if (f.x < cam.x - 260 || f.x > cam.x + vw + 260 || f.y < cam.y - 260 || f.y > cam.y + vh + 260) continue; // culling
      const k = f.t / f.dur, a = Math.sin(Math.min(1, k) * Math.PI), R = f.r * (0.35 + 0.65 * k);
      ctx.globalAlpha = 0.75 * a; ctx.strokeStyle = f.sty.col; ctx.lineWidth = 3 * f.tier;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, R, R / 2, 0, 0, 7); ctx.stroke(); // vòng đất elip ry=rx/2
      ctx.globalAlpha = 0.5 * a; ctx.strokeStyle = f.sty.col2; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(f.x, f.y, R * 0.62, R * 0.31, 0, 0, 7); ctx.stroke();
      // vệt tới điểm nhắm (flight) + sprite atlas tại tâm (impact)
      if (f.tx !== f.x || f.ty !== f.y) {
        ctx.globalAlpha = 0.55 * a; ctx.strokeStyle = f.sty.col; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(f.x, f.y - 42); ctx.quadraticCurveTo((f.x + f.tx) / 2, Math.min(f.y, f.ty) - 90, f.tx, f.ty - 24); ctx.stroke();
      }
      const idx = st.atlas.keys.indexOf(f.key), sz = 92 * f.tier * (0.7 + 0.5 * k);
      ctx.globalAlpha = 0.8 * a;
      ctx.drawImage(st.atlas.cv, idx * 51.2, 0, 51.2, 64, f.x - sz / 2, f.y - 58 - sz / 2, sz, sz * 1.25);
      // hình riêng theo phái: kim châm / sen / thái cực / tuyết… vẽ nét đơn giản quanh vòng
      ctx.globalAlpha = 0.9 * a; ctx.fillStyle = f.sty.col2;
      const spokes = f.sty.shape === "needle" ? 12 : f.sty.shape === "lotus" ? 5 : 8;
      for (let i = 0; i < spokes; i++) {
        const ang = (i / spokes) * Math.PI * 2 + k * 2.2;
        const px = f.x + Math.cos(ang) * R * 0.82, py = f.y + Math.sin(ang) * R * 0.41 - 18;
        ctx.beginPath(); ctx.arc(px, py, 3.2 * f.tier, 0, 7); ctx.fill();
      }
    }
    for (const p of st.pool) {
      if (p.t >= p.dur) continue;
      ctx.globalAlpha = 0.85 * (1 - p.t / p.dur); ctx.fillStyle = p.col;
      ctx.fillRect(p.x - p.sz / 2, p.y - 40 - p.sz / 2, p.sz, p.sz);
    }
    ctx.restore(); ctx.globalAlpha = 1;
    return r;
  };
  // cho probe/kiểm: số chiêu đã phủ theo phái đang bật
  P.chieu10Info = function () {
    const counts = {};
    for (const f of (this.P.factions || [])) counts[f.key] = { total: (f.skills || []).length, enabled: ENABLED.has(f.key) };
    return { enabled: [...ENABLED], counts, cast: this._c10 ? this._c10.cast : 0, hit: this._c10 ? this._c10.hit : 0 };
  };
}
export { SECT, SERIES_COL, BATCHES };
