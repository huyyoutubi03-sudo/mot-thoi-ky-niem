// Biện Kinh 8 vành trong game thật (staging, server bật LUAT.bk8):
// thành chính zone 37 giữ nguyên NPC/khu an toàn; ngoài thành 8 vành quái/boss/cảnh riêng.
// Unity pattern: NavMesh bake, spatial culling, LOD, pool hạt, tick chia lát, atlas/grade canvas.
import { RINGS, bakeRings, ringAt, seededRandom } from "./bien-kinh-8-vanh-core.js";
export { RINGS };
const pick = (a) => a[(Math.random() * a.length) | 0];
export class BienKinh8Vanh {
  constructor(P, world) {
    this.P = P; this.world = world;
    this.nav = bakeRings(P.maps.jmo.c37);
    this.cells = Array.from({ length: 9 }, () => []);
    for (let i = 0; i < this.nav.ring.length; i++) if (this.nav.walk[i] && this.nav.ring[i]) this.cells[this.nav.ring[i]].push(i);
    this.decor = []; this.particles = []; this.t = 0; this.spawnT = 0; this.bossT = Array(9).fill(0);
    this.grade = this.makeGrade(); this.minimap = this.makeMinimap();
    this.loadDecor();
    for (let r = 1; r <= 8; r++) this.spawnBoss(r);
    this.fill();
  }
  cellXY(i) { return [((i % this.nav.gw) + .5) * this.nav.cw, (((i / this.nav.gw) | 0) + .5) * this.nav.ch]; }
  ring(x, y) { return ringAt(this.nav, x, y); }
  makeGrade() {
    const c = document.createElement("canvas"); c.width = this.nav.gw; c.height = this.nav.gh;
    const g = c.getContext("2d"), im = g.createImageData(c.width, c.height);
    const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
    for (let i = 0; i < this.nav.ring.length; i++) { const r = this.nav.ring[i]; if (r < 1 || r > 8) continue;
      const R = RINGS[r - 1], [Rr, Gg, Bb] = rgb(R.grade);
      // feather theo khoảng cách geodesic tới ranh vành
      const d = this.nav.dist[i], th = this.nav.thresholds;
      const near = Math.min(r > 1 ? Math.abs(d - th[r - 2]) : 1e9, r < 8 ? Math.abs(d - th[r - 1]) : 1e9);
      const a = R.gradeAlpha * Math.min(1, .35 + near / 700);
      im.data[i * 4] = Rr; im.data[i * 4 + 1] = Gg; im.data[i * 4 + 2] = Bb; im.data[i * 4 + 3] = Math.round(a * 255); }
    g.putImageData(im, 0, 0); return c;
  }
  makeMinimap() {
    const c = document.createElement("canvas"); c.width = this.nav.gw * 2; c.height = this.nav.gh;
    const g = c.getContext("2d"); g.fillStyle = "#10160f"; g.fillRect(0, 0, c.width, c.height);
    const gw = this.nav.gw, gh = this.nav.gh;
    for (let i = 0; i < this.nav.ring.length; i++) { if (!this.nav.walk[i]) continue;
      const r = this.nav.ring[i]; g.fillStyle = r >= 1 && r <= 8 ? RINGS[r - 1].color : "#e8d9a0";
      g.globalAlpha = r >= 1 && r <= 8 ? .82 : .95; g.fillRect((i % gw) * 2, (i / gw) | 0, 2, 1); }
    // ranh vành sáng rõ (tự test live: bản cũ không thấy ranh): ô kề khác vành vẽ trắng dày 2px
    g.globalAlpha = .95; g.fillStyle = "#ffffff";
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (!this.nav.walk[i]) continue;
      const r = this.nav.ring[i];
      if ((x + 1 < gw && this.nav.walk[i + 1] && this.nav.ring[i + 1] !== r) || (y + 1 < gh && this.nav.walk[i + gw] && this.nav.ring[i + gw] !== r))
        g.fillRect(x * 2, y, 3, 2); }
    // số vành: nhiều huy hiệu/vành, giãn cách nhau để khung minimap 128px ở đâu cũng thấy số
    g.textAlign = "center"; g.textBaseline = "middle";
    for (let r = 1; r <= 8; r++) {
      const cells = this.cells[r], labels = [];
      for (let k = 0; k < cells.length && labels.length < 10; k += 613) {
        const i = cells[k], x = (i % gw) * 2, y = (i / gw) | 0;
        if (labels.some(([a, b]) => Math.hypot(a - x, b - y) < 300)) continue;
        labels.push([x, y]);
      }
      for (const [x, y] of labels) {
        g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2);
        g.fillStyle = RINGS[r - 1].color; g.globalAlpha = .95; g.fill();
        g.lineWidth = 3; g.strokeStyle = "#ffffff"; g.stroke();
        g.font = "bold 24px sans-serif"; g.fillStyle = "#10160f"; g.fillText(String(r), x, y + 1);
      }
    }
    // cổng thành: chấm vàng viền đen
    for (const cong of (this.P.maps.jmo.c37.cong || [])) for (const pt of [cong.trong, cong.ngoai]) {
      const x = pt[0] / 12, y = pt[1] / 12;
      g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(x - 5, y - 5, 11, 11);
      g.fillStyle = "#ffd94e"; g.fillRect(x - 3, y - 3, 7, 7);
    }
    g.globalAlpha = 1; return c;
  }
  async loadDecor() {
    const maps = [53, 336, 242, 380, 863, 853, 580], data = {};
    await Promise.all(maps.map(async (id) => { try { data[id] = await fetch(`assets/web/map/full/${id}/objects.json`).then((r) => r.json()); } catch {} }));
    const drand = seededRandom(14122026), imgs = new Map();
    for (const R of RINGS) { const placed = []; let tries = 0;
      while (placed.length < 520 && tries++ < 26000) {
        const i = pick(this.cells[R.ring]), [x, y] = this.cellXY(i);
        if (placed.some((d) => Math.abs(d.x - x) < 190 && Math.abs(d.y - y) < 110)) continue;
        const [mapId, idx] = pick(R.decor), meta = data[mapId] && data[mapId].imgs[idx]; if (!meta) continue;
        const src = `assets/web/map/full/${mapId}/${meta[0]}`;
        if (!imgs.has(src)) { const im = new Image(); im.src = src; imgs.set(src, im); }
        const d = { x, y, ring: R.ring, im: imgs.get(src), w: meta[1], h: meta[2], scale: .72 + drand() * .5 };
        placed.push(d); this.decor.push(d); } }
    this.decor.sort((a, b) => a.y - b.y);
  }
  spotInRing(r, near, minD = 350, maxD = 1500) {
    for (let k = 0; k < 90; k++) { const i = pick(this.cells[r]), [x, y] = this.cellXY(i);
      const d = Math.hypot(x - near[0], (y - near[1]) * 2);
      if (d >= minD && d <= maxD && !this.world.mobs.some((m) => m.alive && Math.hypot(m.x - x, (m.y - y) * 2) < 90)) return [x, y]; }
    return null;
  }
  spawnOne(r, boss = false) {
    const R = RINGS[r - 1], w = this.world, p = w.player;
    const at = boss ? this.spotInRing(r, [p.x, p.y], 0, 1e9) : this.spotInRing(r, [p.x, p.y]);
    if (!at) return null;
    const lvl = boss ? R.hi : R.lo + ((Math.random() * (R.hi - R.lo + 1)) | 0);
    const m = w.spawnMob(boss, 0, { id: boss ? R.boss : pick(R.mons), lvl, at, src: R.sources[0] });
    if (m) { m.bk8 = r; m.home = at; if (boss) m.name = `Thủ lĩnh ${R.name.split("·")[1].trim()} · ${m.name}`; }
    return m;
  }
  spawnBoss(r) { if (!this.world.mobs.some((m) => m.alive && m.boss && m.bk8 === r)) this.spawnOne(r, true); }
  fill() {
    const w = this.world, p = w.player, r = this.ring(p.x, p.y);
    if (r < 1) return;
    let alive = w.mobs.filter((m) => m.alive && m.bk8 && !m.boss).length;
    const target = Math.min(w.cap || 36, 42);
    for (let k = 0; k < 8 && alive < target; k++) if (this.spawnOne(r)) alive++;
  }
  tick(dt) {
    this.t += dt; const w = this.world, p = w.player;
    // bỏ quái thường xa (không bỏ boss/aggro/target), sinh lại quanh người chơi đúng vành
    if ((this.spawnT -= dt) <= 0) { this.spawnT = .7;
      w.mobs = w.mobs.filter((m) => !m.bk8 || m.boss || !m.alive || m.aggro || m === p.target || Math.hypot(m.x - p.x, (m.y - p.y) * 2) <= 2200);
      this.fill();
      for (let r = 1; r <= 8; r++) if (!w.mobs.some((m) => m.alive && m.boss && m.bk8 === r) && (this.bossT[r] -= .7) <= 0) { this.bossT[r] = 60; this.spawnBoss(r); } }
    // hạt khí quyển pool trần 90, chỉ quanh khung hình người chơi
    const r = this.ring(p.x, p.y);
    if (r >= 1 && this.particles.length < 90 && Math.random() < .5)
      this.particles.push({ x: p.x + (Math.random() - .5) * 1600, y: p.y + (Math.random() - .5) * 800, t: 0, life: 2 + Math.random() * 3, ring: r, s: 1 + Math.random() * 2.5 });
    for (const q of this.particles) { q.t += dt; q.x += Math.sin(this.t + q.y) * 12 * dt; q.y -= 8 * dt; }
    this.particles = this.particles.filter((q) => q.t < q.life);
  }
  drawGround(ctx, cam, vw, vh) {
    // phủ màu khí quyển feather (canvas grade bake sẵn — 1 drawImage, WebGL batch được)
    ctx.drawImage(this.grade, cam.x / this.nav.cw, cam.y / this.nav.ch, vw / this.nav.cw, vh / this.nav.ch, cam.x, cam.y, vw, vh);
    for (const d of this.decor) { if (d.x < cam.x - 260 || d.x > cam.x + vw + 260 || d.y < cam.y - 260 || d.y > cam.y + vh + 260) continue;
      if (d.im.complete && d.im.naturalWidth) ctx.drawImage(d.im, d.x - d.w * d.scale / 2, d.y - d.h * d.scale, d.w * d.scale, d.h * d.scale); }
  }
  drawParticles(ctx, cam, vw, vh) {
    for (const q of this.particles) { if (q.x < cam.x || q.x > cam.x + vw || q.y < cam.y || q.y > cam.y + vh) continue;
      ctx.globalAlpha = .5 * (1 - q.t / q.life); ctx.fillStyle = RINGS[q.ring - 1].color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
}
