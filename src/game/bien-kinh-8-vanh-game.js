// Biện Kinh 11 vòng võ hiệp trong game thật (staging, server bật LUAT.bk8):
// quái 1-999 chỉ 10 vành đầu; vành 11 Bồng Lai Tiên Đảo trống/sương bí ẩn, không sinh quái.
// thành chính zone 37 giữ nguyên NPC/khu an toàn/cổng; đất vật lý mở rộng quanh thành,
// mỗi bãi loài >= diện tích thành, POI khám phá từng bãi, ngoài biên là vùng vô tận sinh theo chunk.
// Unity pattern: NavMesh bake, chunk streaming, spatial hash, LOD, pool hạt, sương chân trời, fog minimap.
import { RINGS, HABITATS, bakeRings, bakeHabitats, ringAt, habitatAt, seededRandom,
  frontierChunk, frontierAt, frontierWalkable, speciesBand, capCapGanThanh,
  NEW_MONS, NEW_MON_BY_ID, hash2, FRONTIER, CITY_CELLS, MONSTER_RINGS, TOTAL_RINGS, rewardForRing, HABITAT_COUNTS } from "./bien-kinh-8-vanh-core.js";
export { RINGS, HABITATS, MONSTER_RINGS, TOTAL_RINGS, NEW_MONS, NEW_MON_BY_ID, rewardForRing, HABITAT_COUNTS };
const pick = (a) => a[(Math.random() * a.length) | 0];
const CHUNK_W = 768, CHUNK_H = 384; // chunk đất/minimap/fog: 32x32 ô
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
export class BienKinh8Vanh {
  constructor(P, world) {
    this.P = P; this.world = world;
    // loài mới 9001-9020: đăng ký vào bảng quái/chỉ số từ sprite + bảng gốc (goc)
    for (const nm of NEW_MONS) {
      if (P.mons[nm.id]) continue;
      const goc = P.mons[nm.goc]; if (!goc) continue;
      P.mons[nm.id] = { ...goc, n: nm.ten, s: nm.series };
      if (P.reach) P.reach[nm.id] = (P.reach[nm.goc] || 180) + (nm.hanhVi.tam || 0);
      const ms = P.mobstats && P.mobstats.mobs[nm.goc];
      if (ms) P.mobstats.mobs[nm.id] = { ...ms, series: nm.series };
    }
    const t0 = performance.now();
    this.nav = bakeRings(P.maps.jmo.c37, { expand: true });
    this.hab = bakeHabitats(this.nav);
    this.bakeMs = Math.round(performance.now() - t0);
    this.cells = this.nav.cells;
    this.habCells = this.hab.cellsByHab;
    if (world.map && world.map.applyBk8)
      world.map.applyBk8(this.nav, (x, y) => frontierWalkable(x, y), (ax, ay, bx, by) => this.frontierPath(ax, ay, bx, by));
    this.decor = []; this.decorHash = new Map(); this.decorMeta = null; this.frontierDecor = new Map();
    this.particles = []; this.t = 0; this.spawnT = 0; this.bossT = Array(MONSTER_RINGS + 1).fill(0);
    this.groundChunks = new Map();
    this.minimap = this.makeMinimap();
    // khám phá: minimap phủ sương, đi tới đâu mở tới đó; bí mật/rương không hiện trước
    this.explored = new Set(); this.discovered = new Set(); this.opened = new Set(); this.poiMsgAt = new Map();
    this.loadExplore();
    this.reveal(world.player.x, world.player.y, true);
    this.loadDecor();
    for (let r = 1; r <= MONSTER_RINGS; r++) this.spawnBoss(r);
    this.fill();
  }
  cellXY(i) { return [this.nav.ox + ((i % this.nav.gw) + .5) * this.nav.cw, this.nav.oy + (((i / this.nav.gw) | 0) + .5) * this.nav.ch]; }
  ring(x, y) { return ringAt(this.nav, x, y); }
  inFinite(x, y) { return x >= this.nav.ox && y >= this.nav.oy && x < this.nav.ox + this.nav.w && y < this.nav.oy + this.nav.h; }
  habitat(x, y) { return habitatAt(this.nav, this.hab, x, y); }
  currentHabitat() {
    const p = this.world.player;
    if (!this.inFinite(p.x, p.y)) { const c = frontierAt(p.x, p.y);
      return { global: c.habitat, ring: TOTAL_RINGS, ten: c.ten, diaHinh: c.diaHinh, frontier: true, empty: true }; }
    const h = this.habitat(p.x, p.y); return h >= 0 ? this.hab.meta[h] : null;
  }
  // ---------- khám phá / sương minimap ----------
  exploreKey() { return "bk8-kham-pha-" + ((this.world.hero && this.world.hero.name) || "chung"); }
  loadExplore() {
    try { const d = JSON.parse(localStorage.getItem(this.exploreKey()) || "null");
      if (d) { this.explored = new Set(d.e || []); this.discovered = new Set(d.d || []); this.opened = new Set(d.o || []); } } catch {}
  }
  saveExplore() {
    try { localStorage.setItem(this.exploreKey(), JSON.stringify({
      e: [...this.explored].slice(-4000), d: [...this.discovered].slice(-2000), o: [...this.opened].slice(-2000) })); } catch {}
  }
  reveal(x, y, wide = false) {
    const cx = Math.floor(x / CHUNK_W), cy = Math.floor(y / CHUNK_H); let changed = false;
    const R = wide ? 1 : 0;
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const k = (cx + dx) + "_" + (cy + dy);
      if (!this.explored.has(k)) { this.explored.add(k); changed = true; }
    }
    // chunk kề theo hướng nhìn xa: sương mở dần, không mở hết bản đồ
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = (cx + dx) + "_" + (cy + dy);
      if (!this.explored.has(k) && Math.random() < .5) { this.explored.add(k); changed = true; }
    }
    if (changed) this.saveExplore();
    return changed;
  }
  minimapFog() { return { chunks: this.explored, w: CHUNK_W, h: CHUNK_H, ox: this.nav.ox, oy: this.nav.oy }; }
  poiId(p) { return p.frontier ? "f:" + p.chunk + ":" + p.type : "h" + p.habitat + ":" + p.type; }
  minimapPoints() {
    const out = [], icons = { arena: "#ff5040", landmark: "#ffd94e", viewpoint: "#7fd4ff", chest: "#ffb000", secret: "#d98aff" };
    for (const p of this.hab.poi) if (this.discovered.has(this.poiId(p)))
      out.push({ x: p.x, y: p.y, c: icons[p.type], r: p.type === "arena" ? 3 : 2, ten: p.type === "arena" ? p.ten : null });
    return out;
  }
  msg(s) { try { this.P.hud.msg(s); } catch {} }
  // ---------- minimap ----------
  makeMinimap() {
    const gw = this.nav.gw, gh = this.nav.gh;
    const small = document.createElement("canvas"); small.width = gw; small.height = gh;
    const sg = small.getContext("2d"), im = sg.createImageData(gw, gh);
    const habRgb = this.hab.meta.map((H) => rgb(H.mau)), ringRgb = RINGS.map((R) => rgb(R.color));
    for (let i = 0; i < this.nav.ring.length; i++) {
      let c;
      if (this.nav.walk[i]) { const h = this.hab.habitat[i], r = this.nav.ring[i];
        c = h >= 0 ? habRgb[h] : (r >= 1 && r <= TOTAL_RINGS ? ringRgb[r - 1] : [232, 217, 160]); }
      else if (this.nav.newLand[i]) c = this.nav.obstacle[i] === 3 ? [36, 64, 84] : this.nav.obstacle[i] === 2 ? [74, 70, 66] : [30, 48, 32];
      else c = [16, 22, 15];
      if (this.nav.trail[i] || this.hab.trailMask[i]) c = [238, 220, 170];
      im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255;
    }
    sg.putImageData(im, 0, 0);
    const c = document.createElement("canvas"); c.width = gw * 2; c.height = gh;
    const g = c.getContext("2d"); g.imageSmoothingEnabled = false;
    g.drawImage(small, 0, 0, c.width, c.height);
    // ranh bãi + ranh vành
    g.globalAlpha = .85; g.fillStyle = "#1a140e";
    for (const i of this.hab.boundary) g.fillRect((i % gw) * 2, (i / gw) | 0, 2, 1);
    g.globalAlpha = .95; g.fillStyle = "#ffffff";
    for (let r = 1; r <= TOTAL_RINGS; r++) for (const i of this.cells[r]) {
      const x = i % gw;
      if ((x + 1 < gw && this.nav.walk[i + 1] && this.nav.ring[i + 1] !== r) || (i + gw < this.nav.ring.length && this.nav.walk[i + gw] && this.nav.ring[i + gw] !== r))
        g.fillRect(x * 2, (i / gw) | 0, 3, 2);
    }
    const mmX = (x) => (x - this.nav.ox) / 12, mmY = (y) => (y - this.nav.oy) / 12;
    g.textAlign = "center"; g.textBaseline = "middle";
    for (let r = 1; r <= TOTAL_RINGS; r++) {
      const cells = this.cells[r], labels = [];
      for (let k = 0; k < cells.length && labels.length < 12; k += 9973) {
        const [x, y] = this.cellXY(cells[k]), px = mmX(x), py = mmY(y);
        if (labels.some(([a, b]) => Math.hypot(a - px, b - py) < 340)) continue;
        labels.push([px, py]);
      }
      for (const [x, y] of labels) {
        g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2);
        g.fillStyle = RINGS[r - 1].color; g.globalAlpha = .95; g.fill();
        g.lineWidth = 3; g.strokeStyle = "#ffffff"; g.stroke();
        g.font = "bold 24px sans-serif"; g.fillStyle = "#10160f"; g.fillText(String(r), x, y + 1);
      }
    }
    // silhouette hình dáng châu/đại dương của từng vòng (2 phía đối diện, mờ)
    {
      const city = this.cells[0], ccx = city.reduce((a, i) => a + (i % gw), 0) / city.length * 2;
      const ccy = city.reduce((a, i) => a + ((i / gw) | 0), 0) / city.length;
      for (let r = 1; r <= TOTAL_RINGS; r++) {
        const cells = this.cells[r]; if (!cells.length) continue;
        const rad = cells.reduce((a, i) => a + Math.hypot((i % gw) * 2 - ccx, ((i / gw) | 0) - ccy), 0) / cells.length;
        for (const rep2 of [0, 1]) {
          const a = -Math.PI / 2 + r * .62 + rep2 * Math.PI;
          const px = ccx + Math.cos(a) * rad, py = ccy + Math.sin(a) * rad;
          const sw = 300, sh = 190, shape = RINGS[r - 1].shape || [];
          g.beginPath();
          shape.forEach(([u, v], k) => { const x = px + (u - .5) * sw, y = py + (v - .5) * sh; k ? g.lineTo(x, y) : g.moveTo(x, y); });
          g.closePath();
          g.globalAlpha = r === TOTAL_RINGS ? .30 : .20;
          g.fillStyle = RINGS[r - 1].kind === "duong" ? "#bfe9ff" : "#fff3c9"; g.fill();
          g.globalAlpha = .55; g.lineWidth = 3; g.strokeStyle = "#ffffff"; g.stroke();
        }
        // nhãn tên vùng dọc tia chéo dưới-trái
        const a = Math.PI * .78, x = ccx + Math.cos(a) * rad, y = ccy + Math.sin(a) * rad;
        g.globalAlpha = .95; g.font = "bold 25px sans-serif"; g.lineWidth = 5; g.strokeStyle = "rgba(10,10,10,.85)";
        const label = RINGS[r - 1].empty ? "11 · Bồng Lai Tiên Đảo · sương bí ẩn" : `${r} · ${RINGS[r - 1].region}`;
        g.strokeText(label, x, y); g.fillStyle = "#ffffff"; g.fillText(label, x, y);
      }
    }
    g.font = "bold 20px sans-serif";
    for (const H of this.hab.meta) {
      const [cx, cy] = this.hab.centers[H.global], x = mmX(cx), y = mmY(cy);
      g.globalAlpha = .95; g.lineWidth = 4; g.strokeStyle = "rgba(10,10,10,.85)";
      g.strokeText(H.ten, x, y); g.fillStyle = "#ffffff"; g.fillText(H.ten, x, y);
    }
    for (const cong of (this.P.maps.jmo.c37.cong || [])) for (const pt of [cong.trong, cong.ngoai]) {
      const x = mmX(pt[0]), y = mmY(pt[1]);
      g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(x - 5, y - 5, 11, 11);
      g.fillStyle = "#ffd94e"; g.fillRect(x - 3, y - 3, 7, 7);
    }
    g.globalAlpha = 1; return c;
  }
  // ---------- vật cảnh ----------
  async loadDecor() {
    const maps = [53, 336, 242, 380, 863, 853, 580], data = {};
    await Promise.all(maps.map(async (id) => { try { data[id] = await fetch(`assets/web/map/full/${id}/objects.json`).then((r) => r.json()); } catch {} }));
    this.decorMeta = data;
    const drand = seededRandom(14122026), imgs = new Map();
    const imgOf = (mapId, idx) => { const meta = data[mapId] && data[mapId].imgs[idx]; if (!meta) return null;
      const src = `assets/web/map/full/${mapId}/${meta[0]}`;
      if (!imgs.has(src)) { const im = new Image(); im.src = src; imgs.set(src, { im, w: meta[1], h: meta[2] }); }
      return imgs.get(src); };
    this.decorImgOf = imgOf;
    for (const H of this.hab.meta) { const R = RINGS[H.ring - 1]; let placed = 0, tries = 0;
      const arena = (H.poi || []).find((p) => p.type === "arena");
      while (placed < 80 && tries++ < 6000) { // 255 bãi x 80 vật cảnh = giữ tổng vật cảnh như bản 80 bãi
        const i = pick(this.habCells[H.global]);
        if (this.nav.trail[i] || this.hab.trailMask[i]) continue;
        const [x, y] = this.cellXY(i);
        if (arena && Math.hypot(x - arena.x, (y - arena.y) * 2) < 300) continue;
        const key = Math.floor(x / 256) + "_" + Math.floor(y / 256);
        const near = this.decorHash.get(key) || [];
        if (near.some((d) => Math.abs(d.x - x) < 190 && Math.abs(d.y - y) < 110)) continue;
        const [mapId, idx] = R.decor[(H.idx + ((drand() * R.decor.length) | 0)) % R.decor.length];
        const m = imgOf(mapId, idx); if (!m) continue;
        const d = { x, y, ring: R.ring, habitat: H.global, im: m.im, w: m.w, h: m.h, scale: .72 + drand() * .55 };
        this.decor.push(d); near.push(d); this.decorHash.set(key, near); placed++;
      } }
  }
  frontierDecorFor(cx, cy) {
    const key = cx + "_" + cy;
    let list = this.frontierDecor.get(key);
    if (list) return list;
    list = [];
    if (this.decorImgOf) {
      const c = frontierChunk(cx, cy), R = RINGS[TOTAL_RINGS - 1]; if (!R.decor.length) { this.frontierDecor.set(key, list); return list; } // vành 11 trống: không vật cảnh quái
      for (let i = 0; i < 16; i++) {
        const x = (cx + hash2(cx, cy, 900 + i)) * FRONTIER.w, y = (cy + hash2(cx, cy, 920 + i)) * FRONTIER.h;
        if (!frontierWalkable(x, y) || Math.hypot(x - c.poi.x, (y - c.poi.y) * 2) < 240) continue;
        const [mapId, idx] = R.decor[Math.floor(hash2(cx, cy, 940 + i) * R.decor.length) % R.decor.length];
        const m = this.decorImgOf(mapId, idx); if (!m) continue;
        list.push({ x, y, im: m.im, w: m.w, h: m.h, scale: .7 + hash2(cx, cy, 960 + i) * .6 });
      }
    }
    if (this.frontierDecor.size > 160) this.frontierDecor.clear();
    this.frontierDecor.set(key, list);
    return list;
  }
  // ---------- sinh quái ----------
  spotInHabitat(h, near, minD = 500, maxD = 2600) {
    for (let k = 0; k < 140; k++) { const i = pick(this.habCells[h]), [x, y] = this.cellXY(i);
      const d = Math.hypot(x - near[0], (y - near[1]) * 2);
      if (d >= minD && d <= maxD && !this.world.mobs.some((m) => m.alive && Math.hypot(m.x - x, (m.y - y) * 2) < 90)) return [x, y]; }
    return null;
  }
  spotFrontier(near) {
    for (let k = 0; k < 120; k++) {
      const a = Math.random() * Math.PI * 2, d = 500 + Math.random() * 1200;
      const x = near[0] + Math.cos(a) * d, y = near[1] + Math.sin(a) * d / 2;
      if (frontierWalkable(x, y) && !this.world.mobs.some((m) => m.alive && Math.hypot(m.x - x, (m.y - y) * 2) < 90)) return [x, y];
    }
    return null;
  }
  spawnOne(r, boss = false, at = null, habGlobal = null) {
    if (r < 1 || r > MONSTER_RINGS) return null; // vành 11 trống/sương bí ẩn: không sinh quái thường/boss
    const R = RINGS[r - 1], w = this.world, p = w.player;
    const inRing = this.hab.meta.filter((H) => H.ring === r);
    let H = habGlobal != null ? this.hab.meta[habGlobal]
      : boss ? inRing.find((x) => x.mon === R.boss) || inRing[0] : null;
    if (!H) {
      const here = this.habitat(p.x, p.y);
      H = (here >= 0 && this.hab.meta[here].ring === r && Math.random() < .75) ? this.hab.meta[here] : pick(inRing);
    }
    if (!at && boss) { const arena = (H.poi || []).find((q) => q.type === "arena"); if (arena) at = [arena.x, arena.y]; }
    if (!at) at = this.spotInHabitat(H.global, [p.x, p.y], boss ? 0 : 500, boss ? 1e9 : 2600);
    if (!at && !boss) for (const alt of inRing) { at = this.spotInHabitat(alt.global, [p.x, p.y]); if (at) { H = alt; break; } }
    if (!at) return null;
    // cấp theo dải riêng của loài trong vành; ngoài biên đất vật lý leo theo độ sâu tới 999
    const idx = HABITATS[r - 1].findIndex((x) => x.mon === H.mon && x.ten === H.ten);
    const band = speciesBand(r, Math.max(0, idx));
    if (!this.inFinite(at[0], at[1])) return null; // ngoài biên = vành 11, không quái
    const capGan = capCapGanThanh(this.nav, at[0], at[1]);
    const lvl = boss ? R.hi : Math.max(1, Math.min(band.lo + ((Math.random() * (band.hi - band.lo + 1)) | 0), capGan - ((Math.random() * 10) | 0)));
    const m = w.spawnMob(boss, 0, { id: H.mon, lvl, at, src: R.sources[0], bk8: true });
    if (m) { m.bk8 = r; m.bk8Habitat = H.global; m.bk8DiaHinh = H.diaHinh; m.home = at;
      const nm = NEW_MON_BY_ID[H.mon];
      if (nm) { // hình biến thể + chiêu/hành vi riêng của loài mới
        m.name = nm.ten; m.bk8Tint = nm.tint; m.bk8Scale = nm.scale * (boss ? 1.25 : 1);
        m.bk8Chieu = nm.chieu; m.heSt = nm.heSt; m.series = nm.series;
        m.hpMax = Math.round(m.hpMax * nm.hanhVi.mau); m.hp = m.hpMax;
        m.dmg = [m.dmg[0] * nm.hanhVi.st, m.dmg[1] * nm.hanhVi.st];
        m.def = Math.round(m.def * nm.hanhVi.ne);
        if (m.run) m.run = m.run * nm.hanhVi.toc;
        if (m.reach) m.reach = m.reach + (nm.hanhVi.tam || 0);
      } else if (boss) m.bk8Scale = 1.25;
      if (boss) m.name = `Thủ lĩnh ${R.name.split("·")[1].trim()} · ${m.name}`; }
    return m;
  }
  spawnBoss(r, baoTin = false) { if (!this.world.mobs.some((m) => m.alive && m.boss && m.bk8 === r)) { const m = this.spawnOne(r, true); if (m && baoTin && r >= 7) this.msg(`Thủ lĩnh ${RINGS[r - 1].name} đã xuất hiện — bãi vành cao ít, thưởng lớn, mau tranh giành!`); } }
  fill() {
    const w = this.world, p = w.player, r = this.ring(p.x, p.y);
    if (r < 1 || r > MONSTER_RINGS) return; // vành 11 trống: không sinh quái quanh người chơi
    let alive = w.mobs.filter((m) => m.alive && m.bk8 && !m.boss).length;
    const target = Math.min(w.cap || 36, 42);
    for (let k = 0; k < 8 && alive < target; k++) if (this.spawnOne(r)) alive++;
  }
  // đường cục bộ vùng vô tận: A* cửa sổ quanh đoạn đi, xa thì waypoint theo hướng + lách vật cản
  frontierPath(ax, ay, bx, by) {
    const map = this.world.map, d = Math.hypot(bx - ax, (by - ay) * 2);
    if (map.clear(ax, ay, bx, by)) return [[bx, by]];
    if (d > 3600) {
      const out = [], steps = Math.min(40, Math.ceil(d / 1200));
      for (let s = 1; s <= steps; s++) {
        let x = ax + (bx - ax) * s / steps, y = ay + (by - ay) * s / steps;
        if (!map.walkable(x, y)) for (const off of [140, -140, 280, -280, 420, -420]) {
          const nx = x + off, ny = y + off / 2;
          if (map.walkable(nx, ny)) { x = nx; y = ny; break; }
        }
        out.push([x, y]);
      }
      out[out.length - 1] = [bx, by];
      return out;
    }
    const cw = 24, ch = 12, pad = 26;
    const x0 = Math.floor((Math.min(ax, bx) - pad * cw) / cw), x1 = Math.floor((Math.max(ax, bx) + pad * cw) / cw);
    const y0 = Math.floor((Math.min(ay, by) - pad * ch) / ch), y1 = Math.floor((Math.max(ay, by) + pad * ch) / ch);
    const W = x1 - x0 + 1, H = y1 - y0 + 1;
    if (W * H > 90000) return [[bx, by]];
    const s = [Math.floor(ax / cw) - x0, Math.floor(ay / ch) - y0], t = [Math.floor(bx / cw) - x0, Math.floor(by / ch) - y0];
    const g = new Float32Array(W * H).fill(Infinity), from = new Int32Array(W * H).fill(-1), closed = new Uint8Array(W * H);
    const heap = [[0, s[1] * W + s[0]]]; g[s[1] * W + s[0]] = 0;
    const goal = t[1] * W + t[0]; let seen = 0;
    while (heap.length && seen++ < 60000) {
      let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i;
      const [, i] = heap.splice(bi, 1)[0];
      if (closed[i]) continue; closed[i] = 1;
      if (i === goal) break;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const wx = (x0 + X + .5) * cw, wy = (y0 + Y + .5) * ch;
        if (!map.walkable(wx, wy)) continue;
        const j = Y * W + X, ng = g[i] + Math.hypot(dx * cw, dy * ch * 2);
        if (ng < g[j]) { g[j] = ng; from[j] = i;
          heap.push([ng + Math.hypot((X - t[0]) * cw, (Y - t[1]) * ch * 2), j]); }
      }
    }
    if (!closed[goal] && from[goal] < 0) return [[bx, by]];
    const pts = []; let cur = goal;
    while (cur >= 0) { pts.push([(x0 + (cur % W) + .5) * cw, (y0 + (((cur / W) | 0)) + .5) * ch]); cur = from[cur]; }
    pts.reverse(); pts.push([bx, by]);
    const out = []; let cx = ax, cy = ay;
    for (let i = 0; i < pts.length; i++) {
      if (i === pts.length - 1 || !map.clear(cx, cy, pts[i + 1][0], pts[i + 1][1])) { out.push(pts[i]); [cx, cy] = pts[i]; }
    }
    return out.length ? out : [[bx, by]];
  }
  // ---------- nhịp ----------
  tick(dt) {
    this.t += dt; const w = this.world, p = w.player;
    if ((this.revealT = (this.revealT || 0) - dt) <= 0) { this.revealT = .8; this.reveal(p.x, p.y); }
    if ((this.poiT = (this.poiT || 0) - dt) <= 0) { this.poiT = .25; this.poiTick(); }
    if ((this.spawnT -= dt) <= 0) { this.spawnT = .7;
      w.mobs = w.mobs.filter((m) => !m.bk8 || m.boss || !m.alive || m.aggro || m === p.target || Math.hypot(m.x - p.x, (m.y - p.y) * 2) <= 3400);
      this.fill();
      for (let r = 1; r <= MONSTER_RINGS; r++) if (!w.mobs.some((m) => m.alive && m.boss && m.bk8 === r) && (this.bossT[r] -= .7) <= 0) { this.bossT[r] = rewardForRing(r).bossRespawn; this.spawnBoss(r, true); } }
    const r = this.ring(p.x, p.y);
    if (r >= 1 && this.particles.length < 90 && Math.random() < .5)
      this.particles.push({ x: p.x + (Math.random() - .5) * 1600, y: p.y + (Math.random() - .5) * 800, t: 0, life: 2 + Math.random() * 3, ring: r, s: 1 + Math.random() * 2.5 });
    for (const q of this.particles) { q.t += dt; q.x += Math.sin(this.t + q.y) * 12 * dt; q.y -= 8 * dt; }
    this.particles = this.particles.filter((q) => q.t < q.life);
  }
  poiTick() {
    const p = this.world.player, now = this.t;
    const near = [];
    if (this.inFinite(p.x, p.y)) {
      const h = this.habitat(p.x, p.y);
      if (h >= 0) near.push(...(this.hab.meta[h].poi || []));
      // POI bãi kề cũng phát hiện được khi đứng sát ranh
      for (const q of this.hab.poi) if (q.habitat !== h && Math.hypot(q.x - p.x, (q.y - p.y) * 2) < 700) near.push(q);
    } else {
      const cx = Math.floor(p.x / FRONTIER.w), cy = Math.floor(p.y / FRONTIER.h);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.push(frontierChunk(cx + dx, cy + dy).poi);
    }
    for (const q of near) {
      const d = Math.hypot(q.x - p.x, (q.y - p.y) * 2), id = this.poiId(q);
      const discoverD = q.type === "secret" ? 340 : q.type === "chest" ? 520 : 900;
      if (d < discoverD && !this.discovered.has(id)) {
        this.discovered.add(id); this.saveExplore();
        this.msg(q.type === "secret" ? `Phát hiện bí mật: ${q.ten}!` : q.type === "chest" ? `Thấy ${q.ten} — lại gần để mở.` : `Khám phá: ${q.ten}`);
        if (q.type === "viewpoint") this.reveal(q.x, q.y, true);
      }
      if (q.type === "chest" && d < 130 && !this.opened.has(id)) {
        this.opened.add(id); this.saveExplore();
        this.msg(`Đã mở ${q.ten} — dấu ấn khám phá đã ghi trên bản đồ nhỏ.`);
      }
      if (d < 240 && (this.poiMsgAt.get(id) || -99) < now - 45) {
        this.poiMsgAt.set(id, now);
        if (q.type === "arena") this.msg(`${q.ten} — thủ lĩnh bãi này trấn giữ tại đây.`);
        else if (q.type === "viewpoint") this.msg(`${q.ten} — sương quanh vùng này đã tan trên bản đồ nhỏ.`);
        else if (q.type === "landmark") this.msg(`${q.ten} — điểm nhấn của bãi ${q.diaHinh || ""}.`);
      }
    }
  }
  // ---------- vẽ đất theo chunk ----------
  groundChunk(cx, cy) {
    const key = cx + "_" + cy;
    let c = this.groundChunks.get(key);
    if (c) { this.groundChunks.delete(key); this.groundChunks.set(key, c); return c; }
    c = document.createElement("canvas"); c.width = 256; c.height = 256;
    const g = c.getContext("2d"), im = g.createImageData(256, 256);
    const x0 = cx * CHUNK_W, y0 = cy * CHUNK_H;
    for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
      const wx = x0 + px / 256 * CHUNK_W, wy = y0 + py / 256 * CHUNK_H;
      const cell = this.inFinite(wx, wy) ? (() => {
        const gx = Math.floor((wx - this.nav.ox) / this.nav.cw), gy = Math.floor((wy - this.nav.oy) / this.nav.ch);
        return gy * this.nav.gw + gx; })() : -1;
      let A, B, alpha = 255, mix;
      const v = hash2(Math.floor(wx / 96), Math.floor(wy / 48), 71);
      const wave = Math.sin((wx + wy * 2) / 210) * .5 + .5;
      if (cell >= 0 && this.nav.safe[cell]) { alpha = 0; A = B = [0, 0, 0]; mix = 0; }
      else if (cell >= 0 && this.nav.walk[cell]) {
        const h = this.hab.habitat[cell], H = h >= 0 ? this.hab.meta[h] : null, r = this.nav.ring[cell];
        A = rgb(H ? H.mau : RINGS[r - 1].grade); B = rgb(H ? H.mauPhu : RINGS[r - 1].color);
        mix = .16 + v * .26;
        if (H && /song|nuoc|ho-bang|ben-da|oc-dao|suong/.test(H.hoaVan)) mix = .14 + wave * .48;
        else if (H && /cat|con-cat|duong/.test(H.hoaVan)) mix = .12 + wave * .52;
        else if (H && /hoa|sen|tuyet|may/.test(H.hoaVan)) mix = v > .86 ? .85 : .12 + v * .18;
        else if (H && /da|hang|nut|hem|vach|mo-/.test(H.hoaVan)) mix = v > .78 ? .7 : .1 + v * .2;
        else if (H && /tre|thong|tan|la-|rung/.test(H.hoaVan)) mix = .2 + ((Math.floor(wx / 24) + Math.floor(wy / 12)) % 7 === 0 ? .45 : v * .2);
        alpha = this.nav.newLand[cell] ? 246 : 92; // đất mới nền đặc; đất gốc phủ màu nhẹ trên ảnh thật
        if (this.nav.trail[cell] || this.hab.trailMask[cell]) { A = [196, 164, 112]; B = [238, 220, 170]; mix = .25 + v * .4; alpha = Math.max(alpha, 210); }
        // ranh bãi: ô kề khác bãi vẽ tối
        const gx = cell % this.nav.gw;
        if (h >= 0 && ((gx + 1 < this.nav.gw && this.hab.habitat[cell + 1] >= 0 && this.hab.habitat[cell + 1] !== h) ||
            (cell + this.nav.gw < this.hab.habitat.length && this.hab.habitat[cell + this.nav.gw] >= 0 && this.hab.habitat[cell + this.nav.gw] !== h)))
          { A = [24, 20, 16]; B = A; mix = 0; alpha = 235; }
      } else if (cell >= 0 && this.nav.newLand[cell]) {
        const kind = this.nav.obstacle[cell];
        A = kind === 3 ? [34, 74, 96] : kind === 2 ? [92, 86, 80] : [34, 66, 38];
        B = kind === 3 ? [110, 190, 220] : kind === 2 ? [150, 142, 130] : [74, 120, 62];
        mix = .15 + v * .45; alpha = 255;
      } else if (cell >= 0) { alpha = 0; A = B = [0, 0, 0]; mix = 0; }
      else { // vùng vô tận
        const fc = frontierAt(wx, wy);
        A = rgb(fc.mau); B = rgb(fc.mauPhu); mix = .14 + v * .3 + wave * .18; alpha = 255;
        const trailX = (fc.cx + .5) * FRONTIER.w + Math.sin(fc.cy * 1.7) * 130;
        const trailY = (fc.cy + .5) * FRONTIER.h + Math.cos(fc.cx * 1.3) * 70;
        if (Math.abs(wx - trailX) < 58 || Math.abs((wy - trailY) * 2) < 58) { A = [196, 164, 112]; B = [238, 220, 170]; mix = .3 + v * .35; }
        else if (!frontierWalkable(wx, wy)) { A = [30, 44, 36]; B = [86, 104, 88]; mix = .2 + v * .4; }
      }
      const o = (py * 256 + px) * 4;
      im.data[o] = A[0] + (B[0] - A[0]) * mix;
      im.data[o + 1] = A[1] + (B[1] - A[1]) * mix;
      im.data[o + 2] = A[2] + (B[2] - A[2]) * mix;
      im.data[o + 3] = alpha;
    }
    g.putImageData(im, 0, 0);
    if (this.groundChunks.size > 72) this.groundChunks.delete(this.groundChunks.keys().next().value);
    this.groundChunks.set(key, c);
    return c;
  }
  drawPoi(ctx, q, cam, vw, vh) {
    const p = this.world.player, d = Math.hypot(q.x - p.x, (q.y - p.y) * 2);
    const discovered = this.discovered.has(this.poiId(q));
    if ((q.type === "secret" && d > 460 && !discovered) || (q.type === "chest" && d > 760 && !discovered)) return;
    ctx.save();
    if (q.type === "arena") {
      ctx.strokeStyle = "rgba(255,90,64,.85)"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(q.x, q.y, 150, 75, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(255,217,78,.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(q.x, q.y, 118, 59, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + this.t * .15;
        const x = q.x + Math.cos(a) * 150, y = q.y + Math.sin(a) * 75;
        ctx.fillStyle = "#3a2c20"; ctx.fillRect(x - 4, y - 34, 8, 34);
        ctx.fillStyle = `rgba(255,${140 + Math.sin(this.t * 7 + i) * 50 | 0},50,.92)`;
        ctx.beginPath(); ctx.arc(x, y - 42, 9 + Math.sin(this.t * 9 + i * 2) * 2, 0, Math.PI * 2); ctx.fill(); }
    } else if (q.type === "landmark") {
      ctx.fillStyle = "rgba(38,34,40,.92)";
      ctx.beginPath(); ctx.moveTo(q.x - 46, q.y); ctx.lineTo(q.x - 14, q.y - 190); ctx.lineTo(q.x + 18, q.y - 240);
      ctx.lineTo(q.x + 48, q.y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,217,78,.9)"; ctx.beginPath(); ctx.arc(q.x + 4, q.y - 218, 7, 0, Math.PI * 2); ctx.fill();
    } else if (q.type === "viewpoint") {
      ctx.fillStyle = "#6e5232"; ctx.fillRect(q.x - 42, q.y - 12, 84, 12);
      ctx.fillRect(q.x - 4, q.y - 120, 8, 112);
      ctx.fillStyle = "#7fd4ff"; ctx.beginPath(); ctx.moveTo(q.x + 4, q.y - 120);
      ctx.lineTo(q.x + 58 + Math.sin(this.t * 3) * 6, q.y - 104); ctx.lineTo(q.x + 4, q.y - 88); ctx.closePath(); ctx.fill();
    } else if (q.type === "chest") {
      const opened = this.opened.has(this.poiId(q));
      ctx.fillStyle = opened ? "#5b4632" : "#8a5a24"; ctx.fillRect(q.x - 24, q.y - 26, 48, 26);
      ctx.fillStyle = opened ? "#4a3826" : "#a8742e"; ctx.fillRect(q.x - 24, q.y - (opened ? 44 : 38), 48, 14);
      ctx.fillStyle = "#ffd94e"; ctx.fillRect(q.x - 5, q.y - 30, 10, 14);
      if (!opened) { ctx.fillStyle = `rgba(255,240,170,${.55 + Math.sin(this.t * 5) * .3})`;
        ctx.beginPath(); ctx.arc(q.x, q.y - 52, 5, 0, Math.PI * 2); ctx.fill(); }
    } else if (q.type === "secret") {
      for (let i = 0; i < 7; i++) { const a = this.t * 1.6 + i / 7 * Math.PI * 2;
        ctx.fillStyle = `rgba(216,138,255,${.5 + Math.sin(this.t * 4 + i) * .3})`;
        ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * 34, q.y - 26 + Math.sin(a) * 14, 4, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "rgba(70,44,96,.9)"; ctx.beginPath(); ctx.ellipse(q.x, q.y, 30, 15, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (d < 1000 && discovered) {
      ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(10,10,10,.85)";
      const ty = q.y - (q.type === "landmark" ? 258 : q.type === "arena" ? 104 : 138);
      ctx.strokeText(q.ten, q.x, ty); ctx.fillStyle = "#ffe9a8"; ctx.fillText(q.ten, q.x, ty);
    }
    ctx.restore();
  }
  drawGround(ctx, cam, vw, vh) {
    const cx0 = Math.floor(cam.x / CHUNK_W), cx1 = Math.floor((cam.x + vw) / CHUNK_W);
    const cy0 = Math.floor(cam.y / CHUNK_H), cy1 = Math.floor((cam.y + vh) / CHUNK_H);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++)
      ctx.drawImage(this.groundChunk(cx, cy), cx * CHUNK_W, cy * CHUNK_H, CHUNK_W, CHUNK_H);
    // vật cảnh trong khung hình (spatial hash)
    const seen = new Set();
    for (let gy = Math.floor((cam.y - 300) / 256); gy <= Math.floor((cam.y + vh + 300) / 256); gy++)
      for (let gx = Math.floor((cam.x - 300) / 256); gx <= Math.floor((cam.x + vw + 300) / 256); gx++)
        for (const d of this.decorHash.get(gx + "_" + gy) || []) {
          if (seen.has(d) || d.x < cam.x - 300 || d.x > cam.x + vw + 300 || d.y < cam.y - 300 || d.y > cam.y + vh + 300) continue;
          seen.add(d);
          if (d.im.complete && d.im.naturalWidth) ctx.drawImage(d.im, d.x - d.w * d.scale / 2, d.y - d.h * d.scale, d.w * d.scale, d.h * d.scale);
        }
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      if (this.inFinite((cx + .5) * CHUNK_W, (cy + .5) * CHUNK_H)) continue; // vật cảnh vô tận chỉ ngoài biên đất vật lý
      for (const d of this.frontierDecorFor(cx, cy))
        if (d.im.complete && d.im.naturalWidth) ctx.drawImage(d.im, d.x - d.w * d.scale / 2, d.y - d.h * d.scale, d.w * d.scale, d.h * d.scale);
    }
    // POI gần khung hình + bóng điểm lạ ở mép sương (gợi tò mò, chưa lộ bí mật)
    const p = this.world.player;
    const pois = this.inFinite(p.x, p.y) ? this.hab.poi
      : (() => { const out = [], cx = Math.floor(p.x / FRONTIER.w), cy = Math.floor(p.y / FRONTIER.h);
          for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) out.push(frontierChunk(cx + dx, cy + dy).poi);
          return out; })();
    for (const q of pois) {
      if (q.x > cam.x - 320 && q.x < cam.x + vw + 320 && q.y > cam.y - 320 && q.y < cam.y + vh + 320) this.drawPoi(ctx, q, cam, vw, vh);
    }
    let lure = null, ld = Infinity;
    for (const q of pois) {
      if (q.type === "secret" || q.type === "chest" || this.discovered.has(this.poiId(q))) continue;
      const d = Math.hypot(q.x - p.x, (q.y - p.y) * 2);
      if (d > 1100 && d < 5200 && d < ld) { ld = d; lure = q; }
    }
    if (lure) {
      const ex = Math.max(cam.x + 70, Math.min(cam.x + vw - 70, lure.x));
      const ey = Math.max(cam.y + 90, Math.min(cam.y + vh - 70, lure.y));
      ctx.save(); ctx.globalAlpha = .34 + Math.sin(this.t * 2.2) * .1;
      ctx.fillStyle = "#dfe9e4";
      ctx.beginPath(); ctx.moveTo(ex - 54, ey); ctx.lineTo(ex - 16, ey - 150); ctx.lineTo(ex + 20, ey - 190);
      ctx.lineTo(ex + 56, ey); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = .8; ctx.fillStyle = "#ffe9a8";
      ctx.beginPath(); ctx.arc(ex + 3, ey - 168, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // sương chân trời: mép khung hình mờ dần, càng ra vành xa/vô tận càng dày
  drawFog(ctx, cam, vw, vh) {
    const p = this.world.player, r = this.ring(p.x, p.y);
    if (r === 0) return;
    const frontier = !this.inFinite(p.x, p.y);
    const strength = frontier || r === TOTAL_RINGS ? .62 : r >= 8 ? .42 : r >= 5 ? .32 : r >= 3 ? .22 : .14; // vành 11 sương dày nhất
    const cx = cam.x + vw / 2, cy = cam.y + vh / 2, rad = Math.max(vw, vh) * .72;
    const g = ctx.createRadialGradient(cx, cy, rad * .42, cx, cy, rad);
    g.addColorStop(0, "rgba(214,228,224,0)");
    g.addColorStop(.72, `rgba(214,228,224,${strength * .45})`);
    g.addColorStop(1, `rgba(206,222,220,${strength})`);
    ctx.fillStyle = g; ctx.fillRect(cam.x, cam.y, vw, vh);
    // dải sương trôi ngang chân trời phía bắc
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const y = cam.y + 36 + i * 44 + Math.sin(this.t * .35 + i * 2) * 10;
      const lg = ctx.createLinearGradient(cam.x, y - 30, cam.x, y + 30);
      lg.addColorStop(0, "rgba(224,238,234,0)");
      lg.addColorStop(.5, `rgba(224,238,234,${strength * .5})`);
      lg.addColorStop(1, "rgba(224,238,234,0)");
      ctx.fillStyle = lg; ctx.fillRect(cam.x, y - 30, vw, 60);
    }
    ctx.restore();
  }
  drawParticles(ctx, cam, vw, vh) {
    for (const q of this.particles) { if (q.x < cam.x || q.x > cam.x + vw || q.y < cam.y || q.y > cam.y + vh) continue;
      ctx.globalAlpha = .5 * (1 - q.t / q.life); ctx.fillStyle = RINGS[q.ring - 1].color;
      ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
}
export { CITY_CELLS };
