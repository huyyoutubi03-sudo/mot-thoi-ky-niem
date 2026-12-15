// Biện Kinh 11 vòng võ hiệp trong game thật (staging, server bật LUAT.bk8):
// quái 1-999 chỉ 10 vành đầu; vành 11 Bồng Lai Tiên Đảo trống/sương bí ẩn, không sinh quái.
// thành chính zone 37 giữ nguyên NPC/khu an toàn/cổng; đất vật lý mở rộng quanh thành,
// mỗi bãi loài >= diện tích thành, POI khám phá từng bãi, ngoài biên là vùng vô tận sinh theo chunk.
// Unity pattern: NavMesh bake, chunk streaming, spatial hash, LOD, pool hạt, sương chân trời, fog minimap.
import { RINGS, HABITATS, bakeRings, bakeHabitats, ringAt, habitatAt, seededRandom,
  frontierChunk, frontierAt, frontierWalkable, speciesBand, capCapGanThanh, capQuaiTai, cellOf,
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
    this.groundChunks = new Map(); this.groundCache = this.groundChunks;
    this.habRgb = this.hab.meta.map((h) => { const d = (c) => { const g = (c[0] + c[1] + c[2]) / 3; return c.map((v) => Math.round(g + (v - g) * .55)); }; return { mau: d(rgb(h.mau)), phu: d(rgb(h.mauPhu)) }; });
    this.poiHash = new Map();
    for (const q of this.hab.poi) { const k = Math.floor(q.x / 1024) + ":" + Math.floor(q.y / 1024); let a = this.poiHash.get(k); if (!a) this.poiHash.set(k, a = []); a.push(q); }
    this.lastPoiMsg = -99;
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
    if (changed) this.saveExplore();
    return changed;
  }
  minimapFog() { return { chunks: this.explored, w: CHUNK_W, h: CHUNK_H, ox: this.nav.ox, oy: this.nav.oy }; }
  poiId(p) { return p.frontier ? "f:" + p.chunk + ":" + p.type : "h" + p.habitat + ":" + p.type; }
  bossArena(r) {
    const H = this.hab.meta.find((h) => h.ring === r && h.mon === RINGS[r - 1].boss);
    const a = H && H.poi.find((q) => q.type === "arena");
    return a ? { x: a.x, y: a.y, ten: H.ten } : null;
  }
  minimapPoints() {
    const now = performance.now();
    if (this._mmPts && now - this._mmPtsT < 500) return this._mmPts;
    const out = [], bossAt = new Set();
    for (let r = 1; r <= MONSTER_RINGS; r++) { const a = this.bossArena(r);
      if (a) { bossAt.add(Math.round(a.x) + ":" + Math.round(a.y));
        out.push({ x: a.x, y: a.y, c: "#ff7043", r: 3, boss: true, ten: `♛ Vành ${r}`, tenDay: `♛ Thủ lĩnh ${RINGS[r - 1].region} · ${a.ten}` }); } }
    const icons = { arena: "#ff5040", landmark: "#ffd94e", viewpoint: "#7fd4ff", chest: "#ffb000", secret: "#d98aff" };
    for (const p of this.hab.poi) if (this.discovered.has(this.poiId(p)) && !bossAt.has(Math.round(p.x) + ":" + Math.round(p.y)))
      out.push({ x: p.x, y: p.y, c: icons[p.type], r: p.type === "arena" ? 3 : 2, ten: p.type === "arena" ? "Đấu trường" : null });
    this._mmPts = out; this._mmPtsT = now;
    return out;
  }
  worldLabels() { return this._worldLabels || []; }
  msg(s) { try { this.P.hud.msg(s); } catch {} }
  // ---------- minimap ----------
  makeMinimap() {
    const { nav, hab } = this;
    const W = 1500, Hh = Math.round(W * nav.h / nav.w);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = Hh;
    const g = cv.getContext("2d"), img = g.createImageData(W, Hh), d = img.data;
    const desat = (c) => { const m = (c[0] + c[1] + c[2]) / 3; return c.map((v) => Math.round(m + (v - m) * .5)); };
    const ringRgb = RINGS.map((R) => desat(rgb(R.color)));
    const habRgb = hab.meta.map((h) => desat(rgb(h.mau)));
    for (let py = 0; py < Hh; py++) {
      const wy = nav.oy + (py + .5) / Hh * nav.h;
      for (let px = 0; px < W; px++) {
        const wx = nav.ox + (px + .5) / W * nav.w, o = (py * W + px) * 4;
        const i = cellOf(nav, wx, wy);
        let c = [16, 32, 42];
        if (i >= 0 && nav.walk[i]) {
          if (nav.safe[i]) c = [214, 196, 140];
          else if (hab.habitat[i] >= 0) { const a = habRgb[hab.habitat[i]], b = ringRgb[nav.ring[i] - 1] || a; c = a.map((v, k) => Math.round(v * .45 + b[k] * .55)); }
          else c = ringRgb[nav.ring[i] - 1] || [90, 110, 70];
          if (hab.trailMask[i] || nav.trail[i]) c = [222, 206, 160];
          else if (hab.boundaryMask && hab.boundaryMask[i]) c = c.map((v) => Math.round(v * .74));
        } else if (i >= 0) c = nav.obstacle[i] === 3 ? [36, 64, 84] : [52, 66, 48];
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const SX = W / nav.w, SY = Hh / nav.h;
    // Nhãn vùng là metadata vector, HUD vẽ ở cỡ màn hình thật (không bake chữ vào ảnh nền)
    this._worldLabels = [];
    for (let r = 1; r <= TOTAL_RINGS; r++) {
      const cells = this.cells[r]; if (!cells || !cells.length) continue;
      let sx = 0, sy = 0, cnt = 0; const step = Math.max(1, Math.floor(cells.length / 4000));
      for (let k = 0; k < cells.length; k += step) { sx += cells[k] % nav.gw; sy += (cells[k] / nav.gw) | 0; cnt++; }
      const R = RINGS[r - 1];
      this._worldLabels.push({ ring: r, u: (sx / cnt) * nav.cw / nav.w, v: (sy / cnt) * nav.ch / nav.h,
        region: R.region, sub: r === TOTAL_RINGS ? "sương bí ẩn · chưa có quái" : `${(HABITAT_COUNTS[r - 1] || 0)} bãi · cấp theo khoảng cách` });
    }
    this._worldLabels.push({ ring: 0, u: (15661 - nav.ox) / nav.w, v: (9985 - nav.oy) / nav.h, region: "Biện Kinh", sub: "" });
    this.minimapScale = SX;
    return cv;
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
      const pool = H.mainCells && H.mainCells.length ? H.mainCells : this.habCells[H.global];
      const want = R.kind === "duong" ? 14 : 30; // biển: ít vật cảnh đất liền, nhỏ hơn
      while (placed < want && tries++ < 2500) {
        const i = pool[(drand() * pool.length) | 0];
        if (this.nav.trail[i] || this.hab.trailMask[i] || this.nav.connectorMask?.[i]) continue;
        const [x, y] = this.cellXY(i);
        if ((H.poi || []).some((q) => Math.hypot(x - q.x, (y - q.y) * 2) < 260)) continue;
        let bad = false;
        for (let dy = -2; dy <= 2 && !bad; dy++) for (let dx = -4; dx <= 4; dx++) {
          const j = cellOf(this.nav, x + dx * 24, y + dy * 12);
          if (j < 0 || !this.nav.walk[j] || this.nav.obstacle[j] === 3) { bad = true; break; } }
        if (bad) continue;
        const key = Math.floor(x / 256) + "_" + Math.floor(y / 256);
        let near = [];
        for (let gy = -1; gy <= 1; gy++) for (let gx = -1; gx <= 1; gx++)
          near.push(...(this.decorHash.get((Math.floor(x / 256) + gx) + "_" + (Math.floor(y / 256) + gy)) || []));
        if (near.some((d) => Math.abs(d.x - x) < 190 && Math.abs(d.y - y) < 110)) continue;
        const [mapId, idx] = R.decor[(H.idx + ((drand() * R.decor.length) | 0)) % R.decor.length];
        const m = imgOf(mapId, idx); if (!m) continue;
        const d = { x, y, ring: R.ring, habitat: H.global, im: m.im, w: m.w, h: m.h, scale: (R.kind === "duong" ? .45 : .72) + drand() * .4 };
        this.decor.push(d); const cell = this.decorHash.get(key) || []; cell.push(d); this.decorHash.set(key, cell); placed++;
      } }
  }
  frontierDecorFor(cx, cy) {
    const key = cx + "_" + cy;
    let list = this.frontierDecor.get(key);
    if (list) return list;
    list = [];
    if (this.decorImgOf) {
      const c = frontierChunk(cx, cy), R = RINGS[0]; // vành 11: vật cảnh sương thưa, không quái
      for (let i = 0; i < 7; i++) {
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
    const pool = this.hab.meta[h].mainCells?.length ? this.hab.meta[h].mainCells : this.habCells[h];
    for (let k = 0; k < 140; k++) { const i = pool[(Math.random() * pool.length) | 0], [x, y] = this.cellXY(i);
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
    if (!H && !at) {
      // Chon diem sinh truoc quanh nguoi choi, loai theo dung bai tai diem: khong tron loai/cap cuc bo.
      for (let t = 0; t < 90 && !at; t++) {
        const a = Math.random() * Math.PI * 2, dd = 520 + Math.random() * 1900;
        const x = p.x + Math.cos(a) * dd, y = p.y + Math.sin(a) * dd / 2;
        const i = cellOf(this.nav, x, y);
        if (i < 0 || !this.nav.walk[i] || this.nav.safe[i]) continue;
        const rr = this.nav.ring[i]; if (rr < 1 || rr > MONSTER_RINGS) continue;
        const hi = this.hab.habitat[i]; if (hi < 0) continue;
        H = this.hab.meta[hi]; at = [x, y]; r = rr;
      }
    }
    if (!H) {
      const here = this.habitat(p.x, p.y);
      H = (here >= 0 && this.hab.meta[here].ring === r && Math.random() < .75) ? this.hab.meta[here] : pick(inRing);
    }
    if (!at && boss) { const arena = (H.poi || []).find((q) => q.type === "arena"); if (arena) at = [arena.x, arena.y]; }
    if (!at) at = this.spotInHabitat(H.global, [p.x, p.y], boss ? 0 : 500, boss ? 1e9 : 2600);
    if (!at && !boss) for (const alt of inRing) { at = this.spotInHabitat(alt.global, [p.x, p.y]); if (at) { H = alt; break; } }
    if (!at) return null;
    // Loài theo địa lý bãi (biển không tràn đất liền), cấp theo khoảng cách geodesic:
    // sát cổng thấp, xa leo dần; thủ lĩnh = trần tại đấu trường +25.
    if (!this.inFinite(at[0], at[1])) return null;
    const lvl = capQuaiTai(this.nav, at[0], at[1], H.idx, HABITATS[H.ring - 1].length, boss)
      + (boss ? 0 : ((Math.random() * 7) | 0) - 3);
    const lvlClamp = Math.max(1, Math.min(999, lvl));
    const m = w.spawnMob(boss, 0, { id: H.mon, lvl: lvlClamp, at, src: RINGS[r - 1].sources[0], bk8: true });
    if (m) { m.bk8 = r; m.bk8Ring = r; m.bk8Habitat = H.global; m.bk8DiaHinh = H.diaHinh; m.home = at;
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
      if (boss) m.name = `Thủ lĩnh ${RINGS[r - 1].region} · ${m.name}`; }
    return m;
  }
  spawnBoss(r, baoTin = false) { if (!this.world.mobs.some((m) => m.alive && m.boss && m.bk8 === r)) { const m = this.spawnOne(r, true); if (m && baoTin && r >= 7) this.msg(`Thủ lĩnh ${RINGS[r - 1].name} đã xuất hiện — bãi vành cao ít, thưởng lớn, mau tranh giành!`); } }
  fill() {
    const w = this.world, p = w.player;
    for (const m of w.mobs) {
      if (!m.bk8 || !m.alive) continue;
      const rr = this.ring(m.x, m.y);
      if (rr === TOTAL_RINGS || !this.inFinite(m.x, m.y) || (m.bk8Ring && rr !== m.bk8Ring && !m.aggro)) {
        if (m.boss && m.home) { m.x = m.home[0]; m.y = m.home[1]; m.path = null; m.aggro = false; m.target = null; }
        else { m.alive = false; m.hp = 0; }
      }
    }
    const r = this.ring(p.x, p.y);
    if (r < 1 || r > MONSTER_RINGS) return; // vành 11 trống: không sinh quái quanh người chơi
    let alive = w.mobs.filter((m) => m.alive && m.bk8 && !m.boss).length;
    const target = Math.min(w.cap || 36, 42);
    for (let k = 0; k < 8 && alive < target; k++) if (this.spawnOne(r)) alive++;
  }
  // đường cục bộ vùng vô tận: A* cửa sổ quanh đoạn đi, xa thì waypoint theo hướng + lách vật cản
  frontierPath(ax, ay, bx, by) {
    const map = this.world.map, d = Math.hypot(bx - ax, (by - ay) * 2);
    if (!map.walkable(bx, by)) return null;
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
    if (W * H > 90000) return null;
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
    if (!closed[goal] && from[goal] < 0) return null;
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
      for (let r = 1; r <= MONSTER_RINGS; r++) {
        const aliveBoss = w.mobs.some((m) => m.alive && m.boss && m.bk8 === r);
        if (aliveBoss) { this.bossT[r] = rewardForRing(r).bossRespawn; this._bossSeen = this._bossSeen || {}; this._bossSeen[r] = true; }
        else if (!this._bossSeen?.[r]) { this.spawnBoss(r, true); }
        else if ((this.bossT[r] -= .7) <= 0) { this.bossT[r] = rewardForRing(r).bossRespawn; this.spawnBoss(r, true); } } }
    const r = this.ring(p.x, p.y);
    this._pAcc = (this._pAcc || 0) + dt * 14;
    while (this._pAcc >= 1) { this._pAcc--;
      if (r >= 1 && r <= TOTAL_RINGS && this.particles.length < 70)
        this.particles.push({ x: p.x + (Math.random() - .5) * 1600, y: p.y + (Math.random() - .5) * 800, t: 0, life: 2 + Math.random() * 3, ring: r, kind: RINGS[r - 1].particle, s: 1 + Math.random() * 2.5 }); }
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
      for (const q of this.poiNear(p.x, p.y, 900)) if (q.habitat !== h) near.push(q);
    } else {
      const cx = Math.floor(p.x / FRONTIER.w), cy = Math.floor(p.y / FRONTIER.h);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.push(frontierChunk(cx + dx, cy + dy).poi);
    }
    for (const q of near) {
      const d = Math.hypot(q.x - p.x, (q.y - p.y) * 2), id = this.poiId(q);
      const discoverD = q.type === "secret" ? 220 : q.type === "chest" ? 420 : q.type === "viewpoint" ? 500 : 650;
      if (d < discoverD && !this.discovered.has(id)) {
        this.discovered.add(id); this.saveExplore();
        if (now - this.lastPoiMsg >= 6) { this.lastPoiMsg = now;
          this.msg(q.type === "secret" ? `Phát hiện bí mật: ${q.ten}!` : q.type === "chest" ? `Thấy ${q.ten} — lại sát để mở.` : q.type === "arena" ? `Đấu trường ${q.ten} — thủ lĩnh trấn giữ, dấu ♛ trên bản đồ.` : `Khám phá: ${q.ten}`); }
        if (q.type === "viewpoint") this.reveal(q.x, q.y, true);
      }
      if (q.type === "chest" && d < 70 && !this.opened.has(id)) {
        this.opened.add(id); this.saveExplore();
        this.msg(`Đã mở ${q.ten} — dấu ấn khám phá đã ghi trên bản đồ nhỏ.`);
      }
      if (d < 240 && now - this.lastPoiMsg >= 6 && (this.poiMsgAt.get(id) || -99) < now - 45) {
        this.poiMsgAt.set(id, now); this.lastPoiMsg = now;
        if (q.type === "arena") this.msg(`${q.ten} — thủ lĩnh bãi này trấn giữ tại đây.`);
        else if (q.type === "viewpoint") this.msg(`${q.ten} — sương quanh vùng này đã tan trên bản đồ nhỏ.`);
        else if (q.type === "landmark") this.msg(`${q.ten} — điểm nhấn của ${q.diaHinh || q.ten}.`);
      }
    }
  }
  poiNear(x, y, rad) {
    const out = [], r = Math.ceil(rad / 1024), cx = Math.floor(x / 1024), cy = Math.floor(y / 1024);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const a = this.poiHash.get((cx + dx) + ":" + (cy + dy));
      if (a) for (const q of a) if (Math.abs(q.x - x) <= rad && Math.abs(q.y - y) <= rad) out.push(q);
    }
    return out;
  }
  drawPoi(ctx, q, cam, vw, vh) {
    const p = this.world.player, d = Math.hypot(q.x - p.x, (q.y - p.y) * 2);
    const discovered = this.discovered.has(this.poiId(q));
    if ((q.type === "secret" && d > 300 && !discovered) || (q.type === "chest" && d > 560 && !discovered)) return;
    ctx.save();
    if (q.type === "arena") {
      ctx.strokeStyle = "rgba(255,112,67,.8)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(q.x, q.y, 130, 65, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;
        const x = q.x + Math.cos(a) * 130, y = q.y + Math.sin(a) * 65;
        ctx.fillStyle = "#3a2c20"; ctx.fillRect(x - 3, y - 26, 6, 26);
        ctx.fillStyle = "rgba(255,160,60,.9)"; ctx.beginPath(); ctx.arc(x, y - 32, 6, 0, Math.PI * 2); ctx.fill(); }
    } else if (q.type === "landmark") {
      ctx.fillStyle = "rgba(90,84,78,.95)";
      for (const [dx, h, w] of [[-30, 70, 34], [0, 110, 40], [32, 58, 30]]) {
        ctx.beginPath(); ctx.moveTo(q.x + dx - w / 2, q.y); ctx.lineTo(q.x + dx, q.y - h); ctx.lineTo(q.x + dx + w / 2, q.y); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = "rgba(255,217,78,.9)"; ctx.beginPath(); ctx.arc(q.x, q.y - 118, 5, 0, Math.PI * 2); ctx.fill();
    } else if (q.type === "viewpoint") {
      ctx.fillStyle = "#6e5232"; ctx.fillRect(q.x - 30, q.y - 9, 60, 9); ctx.fillRect(q.x - 3, q.y - 86, 6, 80);
      ctx.fillStyle = "#7fd4ff"; ctx.beginPath(); ctx.moveTo(q.x + 3, q.y - 86);
      ctx.lineTo(q.x + 42 + Math.sin(this.t * 3) * 4, q.y - 74); ctx.lineTo(q.x + 3, q.y - 62); ctx.closePath(); ctx.fill();
    } else if (q.type === "chest") {
      const opened = this.opened.has(this.poiId(q));
      ctx.fillStyle = opened ? "#5b4632" : "#8a5a24"; ctx.fillRect(q.x - 20, q.y - 22, 40, 22);
      ctx.fillStyle = opened ? "#4a3826" : "#a8742e"; ctx.fillRect(q.x - 20, q.y - (opened ? 36 : 32), 40, 12);
      ctx.fillStyle = "#ffd94e"; ctx.fillRect(q.x - 4, q.y - 26, 8, 12);
    } else if (q.type === "secret") {
      for (let i = 0; i < 7; i++) { const a = this.t * 1.6 + i / 7 * Math.PI * 2;
        ctx.fillStyle = "rgba(216,138,255,.65)";
        ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * 28, q.y - 20 + Math.sin(a) * 11, 3.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "rgba(70,44,96,.9)"; ctx.beginPath(); ctx.ellipse(q.x, q.y, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
    if ((d < 900 && discovered) || (q.type === "arena" && d < 1400)) {
      ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(10,10,10,.85)";
      const ty = q.y - (q.type === "landmark" ? 132 : q.type === "arena" ? 150 : 104);
      ctx.strokeText(q.ten, q.x, ty); ctx.fillStyle = "#ffe9a8"; ctx.fillText(q.ten, q.x, ty);
    }
    ctx.restore();
  }
  // ---------- vẽ đất theo chunk ----------
  groundChunk(cx, cy) {
    const key = cx + ":" + cy;
    let cv = this.groundCache.get(key);
    if (cv) { this.groundCache.delete(key); this.groundCache.set(key, cv); return cv; }
    // tối đa 1 chunk mới/khung hình: khung sau mới dựng tiếp, tránh khựng
    const frame = this._frameNo || 0;
    if (this._bakeFrame === frame) return null;
    this._bakeFrame = frame;
    cv = document.createElement("canvas"); cv.width = 256; cv.height = 256;
    const g = cv.getContext("2d"), img = g.createImageData(256, 256), d = img.data;
    const { nav, hab } = this, x0 = cx * 768, y0 = cy * 384;
    const smooth = (x, y, seed) => { // value-noise bilinear + smoothstep, không caro khối cứng
      const gx = x / 384, gy = y / 192, ix = Math.floor(gx), iy = Math.floor(gy);
      let fx = gx - ix, fy = gy - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c2 = hash2(ix, iy + 1, seed), e = hash2(ix + 1, iy + 1, seed);
      return a + (b - a) * fx + (c2 - a) * fy + (a - b - c2 + e) * fx * fy;
    };
    let fcKey = "", fc = null;
    for (let py = 0; py < 256; py++) {
      const wy = y0 + py * 1.5;
      for (let px = 0; px < 256; px++) {
        const wx = x0 + px * 3, o = (py * 256 + px) * 4;
        const i = cellOf(nav, wx, wy);
        let c, alpha = 255;
        const v = smooth(wx, wy, 71) * .65 + smooth(wx * 2.7, wy * 2.7, 97) * .35;
        if (i >= 0 && nav.safe[i]) { c = [0, 0, 0]; alpha = 0; } // trong thành giữ art gốc
        else if (i >= 0 && nav.walk[i]) {
          const hi = hab.habitat[i];
          if (hi >= 0) {
            const H = this.habRgb[hi], t = .05 + v * .16;
            c = [H.mau[0] + (H.phu[0] - H.mau[0]) * t, H.mau[1] + (H.phu[1] - H.mau[1]) * t, H.mau[2] + (H.phu[2] - H.mau[2]) * t];
            if (hab.trailMask[i] || nav.connectorMask?.[i]) c = [198, 180, 134];
            else if (hab.boundaryMask?.[i]) c = c.map((z) => z * .86);
          } else if (nav.ring[i] === TOTAL_RINGS) c = [168, 196, 188].map((z) => z * (.92 + v * .14)); // Bồng Lai sương ngọc
          else c = [96, 118, 74].map((z) => z * (.92 + v * .14));
        } else if (i >= 0) {
          const ob = nav.obstacle[i];
          c = ob === 3 ? [44, 92, 116] : ob === 2 ? [104, 96, 84] : [58, 84, 52]; // nước/đá/rừng riêng
          c = c.map((z) => z * (.9 + v * .18));
        } else {
          const fk = Math.floor(wx / 768) + ":" + Math.floor(wy / 384);
          if (fk !== fcKey) { fcKey = fk; fc = frontierChunk(Math.floor(wx / 768), Math.floor(wy / 384)); }
          const base = rgb(fc.mau), phu = rgb(fc.mauPhu), t = .06 + v * .15;
          c = [base[0] + (phu[0] - base[0]) * t, base[1] + (phu[1] - base[1]) * t, base[2] + (phu[2] - base[2]) * t];
          if (!frontierWalkable(wx, wy)) c = c.map((z) => z * .62); // vật cản frontier hiện rõ, không vô hình
          else if (Math.abs(((wx % 768) + 768) % 768 - 384) < 46 || Math.abs(((wy % 384) + 384) % 384 - 192) < 24) c = [198, 180, 134];
        }
        d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = alpha;
      }
    }
    g.putImageData(img, 0, 0);
    this.groundCache.set(key, cv);
    if (this.groundCache.size > 48) this.groundCache.delete(this.groundCache.keys().next().value);
    return cv;
  }
  drawGround(ctx, cam, vw, vh) {
    const cx0 = Math.floor(cam.x / CHUNK_W), cx1 = Math.floor((cam.x + vw) / CHUNK_W);
    const cy0 = Math.floor(cam.y / CHUNK_H), cy1 = Math.floor((cam.y + vh) / CHUNK_H);
    this._frameNo = (this._frameNo || 0) + 1;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const cv = this.groundChunk(cx, cy);
      if (cv) ctx.drawImage(cv, cx * CHUNK_W, cy * CHUNK_H, CHUNK_W, CHUNK_H);
      else { ctx.fillStyle = "#5c6e4a"; ctx.fillRect(cx * CHUNK_W, cy * CHUNK_H, CHUNK_W, CHUNK_H); } }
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
    const pois = this.inFinite(p.x, p.y) ? this.poiNear(p.x, p.y, 5600)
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
