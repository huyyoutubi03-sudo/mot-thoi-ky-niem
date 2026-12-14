// Lõi Biện Kinh 8 vành — dùng chung prototype trình duyệt và QA Node.
// Kiến thức áp dụng: Unity NavMesh bake (lưới đi được + geodesic), spatial hash,
// LOD theo khoảng cách/mật độ, object pool, autotile ranh vành, tick chia lát.

export const RINGS = [
  { ring: 1, name: "Vành 1 · Đồng cỏ ngoài thành", lo: 1, hi: 25, sources: [140, 2], mons: [34, 42, 38, 12, 11, 33], boss: 33, color: "#7ec850", grade: "#a8d95a", gradeAlpha: .10, particle: "phan-hoa", decor: [[53,6],[53,7],[53,8],[53,10],[53,13],[53,25]] },
  { ring: 2, name: "Vành 2 · Rừng sương", lo: 26, hi: 50, sources: [3, 92, 21], mons: [5, 6, 7, 17, 36, 37, 24, 25, 26], boss: 17, color: "#58b7a5", grade: "#3f8f86", gradeAlpha: .17, particle: "suong", decor: [[336,37],[336,41],[336,42],[336,48],[336,49],[336,50],[336,55],[336,72]] },
  { ring: 3, name: "Vành 3 · Đồi đá xám", lo: 51, hi: 75, sources: [42, 56], mons: [154, 162, 149, 24, 26, 37], boss: 154, color: "#b8a888", grade: "#9a8a72", gradeAlpha: .19, particle: "bui", decor: [[242,2],[242,3],[242,4],[242,5],[242,6],[242,57],[242,58],[242,64],[242,65],[242,67]] },
  { ring: 4, name: "Vành 4 · Núi đá đen", lo: 76, hi: 100, sources: [319, 320, 225], mons: [588, 589, 591, 590, 592, 593, 559, 561, 560], boss: 591, color: "#8d7bb8", grade: "#4a3f66", gradeAlpha: .23, particle: "tro", decor: [[380,26],[380,28],[380,29],[380,30],[380,32],[380,39],[380,42],[380,45],[380,73],[380,74],[380,75]] },
  { ring: 5, name: "Vành 5 · Đầm lầy xanh", lo: 101, hi: 125, sources: [226, 93, 75], mons: [561, 560, 559, 146, 147, 148, 155, 156, 157], boss: 146, color: "#4fae62", grade: "#2f7a4a", gradeAlpha: .19, particle: "dom-dom", decor: [[863,8],[863,16],[863,29],[863,37],[863,38],[863,41],[863,48],[863,57],[863,60]] },
  { ring: 6, name: "Vành 6 · Hoang mạc lửa", lo: 126, hi: 150, sources: [227, 321], mons: [536, 535, 538, 537, 598, 599, 601, 600], boss: 598, color: "#e08a3c", grade: "#c25a1e", gradeAlpha: .25, particle: "than-lua", decor: [[853,0],[853,1],[853,2],[853,3],[380,73],[380,74],[380,42],[380,45]] },
  { ring: 7, name: "Vành 7 · Băng nguyên", lo: 151, hi: 175, sources: [322, 336], mons: [596, 595, 594, 597, 707, 708], boss: 707, color: "#7fc7e8", grade: "#9fd4ee", gradeAlpha: .27, particle: "tuyet", decor: [[242,29],[242,34],[242,64],[242,58],[336,93],[336,95]] },
  { ring: 8, name: "Vành 8 · Bờ biển đen", lo: 176, hi: 200, sources: [340, 201, 205], mons: [704, 703, 705, 706, 169, 159, 149], boss: 704, color: "#d95757", grade: "#571f24", gradeAlpha: .27, particle: "tro-do", decor: [[580,66],[580,67],[580,81],[580,86],[580,92],[580,93],[580,94],[853,0],[853,1]] },
];

export const ldist = (ax, ay, bx, by) => Math.hypot(bx - ax, (by - ay) * 2);

export function decodeBits(b64, n) {
  const bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return out;
}

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; k.push(key); v.push(val);
    let i = k.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
  }
  pop() {
    const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop();
    if (k.length) {
      k[0] = lk; v[0] = lv; let i = 0;
      for (;;) { let l = i * 2 + 1, r = l + 1, m = i; if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break; [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; }
    }
    return top;
  }
}

// Bake NavMesh: vùng liên thông lớn nhất + Dijkstra đa nguồn từ khu an toàn.
// 8 vành chia đều diện tích đất đi được ngoài khu an toàn (không chia đều bán kính).
export function bakeRings(jmo) {
  const gw = jmo.gw, gh = jmo.gh, cw = jmo.cw, ch = jmo.ch, n = gw * gh;
  const blocked = decodeBits(jmo.obs, n);
  const safe = jmo.an ? decodeBits(jmo.an, n) : new Uint8Array(n);
  const free = new Uint8Array(n);
  for (let i = 0; i < n; i++) free[i] = blocked[i] ? 0 : 1;

  const comp = new Int32Array(n).fill(-1), sizes = [], q = new Int32Array(n);
  const nb = (i, fn) => {
    const x = i % gw, y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
      const j = Y * gw + X;
      if (!free[j]) continue;
      if (dx && dy && !(free[y * gw + X] && free[Y * gw + x])) continue;
      fn(j, dx, dy);
    }
  };
  for (let s = 0; s < n; s++) {
    if (!free[s] || comp[s] >= 0) continue;
    const c = sizes.length; let head = 0, tail = 0; q[tail++] = s; comp[s] = c;
    while (head < tail) { const i = q[head++]; nb(i, (j) => { if (comp[j] < 0) { comp[j] = c; q[tail++] = j; } }); }
    sizes.push(tail);
  }
  const main = sizes.indexOf(Math.max(...sizes));
  const walk = new Uint8Array(n);
  for (let i = 0; i < n; i++) walk[i] = free[i] && comp[i] === main ? 1 : 0;

  const dist = new Float32Array(n).fill(Infinity), heap = new Heap();
  let safeCells = 0;
  for (let i = 0; i < n; i++) if (walk[i] && safe[i]) { dist[i] = 0; heap.push(0, i); safeCells++; }
  if (!safeCells) { // dự phòng: tâm map
    const c = ((gh >> 1) * gw + (gw >> 1)); dist[c] = 0; heap.push(0, c);
  }
  const step = (dx, dy) => Math.hypot(dx * cw, dy * ch * 2);
  while (heap.size) {
    const i = heap.pop(), d = dist[i];
    nb(i, (j, dx, dy) => {
      if (!walk[j]) return;
      const nd = d + step(dx, dy);
      if (nd < dist[j]) { dist[j] = nd; heap.push(nd, j); }
    });
  }

  const outside = [];
  for (let i = 0; i < n; i++) if (walk[i] && !safe[i] && Number.isFinite(dist[i])) outside.push(dist[i]);
  outside.sort((a, b) => a - b);
  const thresholds = [];
  for (let k = 1; k < 8; k++) thresholds.push(outside[Math.floor(outside.length * k / 8)]);
  const ring = new Uint8Array(n).fill(255), counts = Array(9).fill(0);
  for (let i = 0; i < n; i++) {
    if (!walk[i]) continue;
    let r = 0;
    if (!safe[i]) { r = 1; while (r < 8 && dist[i] > thresholds[r - 1]) r++; }
    ring[i] = r; counts[r]++;
  }
  // Autotile ranh vành: mặt nạ 4 hàng xóm khác vành, dùng vẽ đường mòn/feather.
  const boundary = [];
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x; if (!walk[i] || ring[i] === 0) continue;
    let mask = 0;
    if (y > 0 && ring[i - gw] !== ring[i]) mask |= 1;
    if (x + 1 < gw && ring[i + 1] !== ring[i]) mask |= 2;
    if (y + 1 < gh && ring[i + gw] !== ring[i]) mask |= 4;
    if (x > 0 && ring[i - 1] !== ring[i]) mask |= 8;
    if (mask) boundary.push({ i, x: (x + .5) * cw, y: (y + .5) * ch, ring: ring[i], mask });
  }
  return { gw, gh, cw, ch, w: jmo.w, h: jmo.h, walk, safe, dist, ring, counts, thresholds, boundary, safeCells, mainCells: sizes[main] };
}

export function cellOf(nav, x, y) {
  const cx = Math.floor(x / nav.cw), cy = Math.floor(y / nav.ch);
  return cx < 0 || cy < 0 || cx >= nav.gw || cy >= nav.gh ? -1 : cy * nav.gw + cx;
}
export function walkable(nav, x, y) { const i = cellOf(nav, x, y); return i >= 0 && nav.walk[i] === 1; }
export function ringAt(nav, x, y) { const i = cellOf(nav, x, y); return i >= 0 && nav.walk[i] ? nav.ring[i] : -1; }
export function snapWalkable(nav, x, y, maxCells = 80) {
  const cx = Math.floor(x / nav.cw), cy = Math.floor(y / nav.ch);
  for (let r = 0; r <= maxCells; r++) {
    let best = null, bd = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh) continue;
      const i = Y * nav.gw + X; if (!nav.walk[i]) continue;
      const px = (X + .5) * nav.cw, py = (Y + .5) * nav.ch, d = ldist(x, y, px, py);
      if (d < bd) { bd = d; best = { x: px, y: py, i }; }
    }
    if (best) return best;
  }
  return null;
}
export function clearLine(nav, ax, ay, bx, by) {
  const d = ldist(ax, ay, bx, by), steps = Math.max(1, Math.ceil(d / 12));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    if (!walkable(nav, ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
  }
  return true;
}

// A* NavMesh + waypoint smoothing. Trần nút bảo vệ khung hình (tick budget).
export function findPath(nav, ax, ay, bx, by, maxNodes = 60000) {
  const start = snapWalkable(nav, ax, ay), goal = snapWalkable(nav, bx, by);
  if (!start || !goal) return null;
  if (clearLine(nav, start.x, start.y, goal.x, goal.y)) return [{ x: goal.x, y: goal.y }];
  const gw = nav.gw, gh = nav.gh, n = gw * gh;
  const g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const heap = new Heap(); g[start.i] = 0; heap.push(0, start.i);
  const gx = goal.i % gw, gy = (goal.i / gw) | 0;
  let seen = 0, found = false;
  while (heap.size && seen++ < maxNodes) {
    const i = heap.pop(); if (closed[i]) continue; closed[i] = 1;
    if (i === goal.i) { found = true; break; }
    const x = i % gw, y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
      const j = Y * gw + X; if (!nav.walk[j] || closed[j]) continue;
      if (dx && dy && !(nav.walk[y * gw + X] && nav.walk[Y * gw + x])) continue;
      const ng = g[i] + Math.hypot(dx * nav.cw, dy * nav.ch * 2);
      if (ng < g[j]) { g[j] = ng; from[j] = i; heap.push(ng + Math.hypot((X - gx) * nav.cw, (Y - gy) * nav.ch * 2), j); }
    }
  }
  if (!found && !closed[goal.i]) return null;
  const cells = []; let cur = goal.i;
  while (cur >= 0) { cells.push(cur); if (cur === start.i) break; cur = from[cur]; }
  cells.reverse();
  const pts = cells.map((i) => ({ x: ((i % gw) + .5) * nav.cw, y: (((i / gw) | 0) + .5) * nav.ch }));
  const out = []; let anchor = { x: start.x, y: start.y };
  for (let i = 1; i < pts.length; i++) {
    if (!clearLine(nav, anchor.x, anchor.y, pts[i].x, pts[i].y)) { out.push(pts[i - 1]); anchor = pts[i - 1]; }
  }
  out.push({ x: goal.x, y: goal.y });
  return out;
}

export class SpatialHash {
  constructor(cell = 768) { this.cell = cell; this.map = new Map(); }
  clear() { this.map.clear(); }
  key(x, y) { return Math.floor(x / this.cell) + "_" + Math.floor(y / this.cell); }
  insert(o) { const k = this.key(o.x, o.y); let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(o); }
  query(x, y, w, h, out = []) {
    const x0 = Math.floor(x / this.cell), y0 = Math.floor(y / this.cell);
    const x1 = Math.floor((x + w) / this.cell), y1 = Math.floor((y + h) / this.cell);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const a = this.map.get(cx + "_" + cy); if (a) for (const o of a) out.push(o);
    }
    return out;
  }
}

export class Pool {
  constructor(make) { this.make = make; this.free = []; this.active = []; }
  spawn(init) { const o = this.free.pop() || this.make(); init(o); o._dead = false; this.active.push(o); return o; }
  update(fn) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i]; fn(o);
      if (o._dead) { this.active.splice(i, 1); this.free.push(o); }
    }
  }
}

// LOD Unity-style: 0 đầy đủ, 1 giảm nhãn/hiệu ứng, 2 chỉ thân, 3 ngủ/interest xa.
export function lodLevel(distance, density = 0) {
  if (distance < 900 && density < 70) return 0;
  if (distance < 1600) return 1;
  if (distance < 2600) return 2;
  return 3;
}

// Tick chia lát: mỗi khung chỉ xử lý một lát, ngân sách mili-giây.
export class TickSlicer {
  constructor(items, budgetMs = 2) { this.items = items; this.i = 0; this.budgetMs = budgetMs; }
  run(fn, now = () => performance.now()) {
    const t0 = now(); let done = 0;
    while (this.items.length && done < this.items.length) {
      fn(this.items[this.i % this.items.length], this.i);
      this.i++; done++;
      if (now() - t0 >= this.budgetMs) break;
    }
    return done;
  }
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
