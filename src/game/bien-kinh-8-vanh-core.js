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

// Mỗi loài quái một bãi địa hình riêng trong vành (Huy lệnh 22:03 14/12/2026).
// ten = loài, diaHinh = sinh cảnh, mau/mauPhu = nền bãi, hoaVan = họa tiết nền.
export const HABITATS = [
  [ // vành 1
    { mon:34, ten:"Linh Miêu", diaHinh:"Đồng cỏ hoa", mau:"#86cf4e", mauPhu:"#c9ef7a", hoaVan:"hoa" },
    { mon:42, ten:"Hươu đốm", diaHinh:"Cỏ ven suối", mau:"#5fb84f", mauPhu:"#9fe3c0", hoaVan:"song" },
    { mon:38, ten:"Kim Tơ Hầu", diaHinh:"Rừng cây quả", mau:"#3f9e4d", mauPhu:"#f2c94c", hoaVan:"tan-cay" },
    { mon:12, ten:"Nhím", diaHinh:"Bụi gai khô", mau:"#a8b84b", mauPhu:"#6e7f2e", hoaVan:"gai" },
    { mon:11, ten:"Heo rừng", diaHinh:"Đất ẩm bùn", mau:"#7a9a3e", mauPhu:"#5b4632", hoaVan:"bun" },
    { mon:33, ten:"Hoán hùng", diaHinh:"Hang đá cỏ", mau:"#8fae56", mauPhu:"#8d8577", hoaVan:"da" },
  ],
  [ // vành 2
    { mon:5, ten:"Sói xám", diaHinh:"Rừng thông sương", mau:"#3e8f7a", mauPhu:"#d7f0e8", hoaVan:"thong" },
    { mon:6, ten:"Sói đỏ", diaHinh:"Đất đỏ lá khô", mau:"#9e6b3f", mauPhu:"#c94f30", hoaVan:"la-kho" },
    { mon:7, ten:"Sói xanh", diaHinh:"Rừng tre", mau:"#2f9e63", mauPhu:"#b7e26b", hoaVan:"tre" },
    { mon:17, ten:"Trâu rừng", diaHinh:"Đồng lầy cỏ nước", mau:"#4fae8a", mauPhu:"#7fd4c1", hoaVan:"nuoc" },
    { mon:36, ten:"Khỉ xám", diaHinh:"Tán rừng đá", mau:"#5a9e6f", mauPhu:"#9aa39b", hoaVan:"tan-cay" },
    { mon:37, ten:"Hắc Diệp Hầu", diaHinh:"Rừng lá đen", mau:"#245c46", mauPhu:"#101f18", hoaVan:"la-den" },
    { mon:24, ten:"Kim Điêu", diaHinh:"Vách đá cao", mau:"#8aa39b", mauPhu:"#f2c94c", hoaVan:"vach-da" },
    { mon:25, ten:"Thương ưng", diaHinh:"Đồi cỏ gió", mau:"#79b98a", mauPhu:"#e8f2c9", hoaVan:"gio" },
    { mon:26, ten:"Kền Kền", diaHinh:"Bãi đá khô", mau:"#a39a7a", mauPhu:"#6b6250", hoaVan:"da-kho" },
  ],
  [ // vành 3
    { mon:154, ten:"Lưu Lương", diaHinh:"Trại gỗ đồi", mau:"#a68a5f", mauPhu:"#6e4f2e", hoaVan:"trai-go" },
    { mon:162, ten:"Đoản Kích", diaHinh:"Bãi đá sỏi", mau:"#9a958a", mauPhu:"#cfc8b8", hoaVan:"soi" },
    { mon:149, ten:"Trường Thương", diaHinh:"Đường mòn đất cứng", mau:"#b39a6b", mauPhu:"#7a6248", hoaVan:"duong-mon" },
    { mon:24, ten:"Kim Điêu", diaHinh:"Đỉnh đá xám", mau:"#8d9299", mauPhu:"#e8c85a", hoaVan:"vach-da" },
    { mon:26, ten:"Kền Kền", diaHinh:"Hẻm đá khô", mau:"#8a7a63", mauPhu:"#4f4638", hoaVan:"hem-da" },
    { mon:37, ten:"Hắc Diệp Hầu", diaHinh:"Rừng đá", mau:"#5f7a5a", mauPhu:"#2e3b2e", hoaVan:"la-den" },
  ],
  [ // vành 4
    { mon:588, ten:"Bôn Lôi", diaHinh:"Sườn đá sét", mau:"#6b5a8f", mauPhu:"#c9b8ff", hoaVan:"set" },
    { mon:589, ten:"Ngân Nha", diaHinh:"Hang đá đen", mau:"#3a3548", mauPhu:"#cfd6e4", hoaVan:"hang" },
    { mon:591, ten:"Độc Bộ", diaHinh:"Đầm độc núi", mau:"#4f7a4a", mauPhu:"#b8e26b", hoaVan:"doc" },
    { mon:590, ten:"Đông Bắc hổ", diaHinh:"Rừng núi lạnh", mau:"#4a6b5f", mauPhu:"#e8f0e8", hoaVan:"thong" },
    { mon:592, ten:"Xích Chưởng", diaHinh:"Đất đỏ núi lửa", mau:"#8f4a3a", mauPhu:"#e07a3c", hoaVan:"nham" },
    { mon:593, ten:"Tuyết ảnh", diaHinh:"Sườn tuyết đá", mau:"#aebfd0", mauPhu:"#ffffff", hoaVan:"tuyet" },
    { mon:559, ten:"Thanh Phong", diaHinh:"Rừng thông núi", mau:"#3f6b4f", mauPhu:"#9fd4a8", hoaVan:"thong" },
    { mon:561, ten:"Lưu Vân", diaHinh:"Bãi mây đá", mau:"#7a86a8", mauPhu:"#e8ecff", hoaVan:"may" },
    { mon:560, ten:"Lưu Quang", diaHinh:"Thung lũng đá sáng", mau:"#9a8f6b", mauPhu:"#ffe9a8", hoaVan:"da-sang" },
  ],
  [ // vành 5
    { mon:561, ten:"Lưu Vân", diaHinh:"Bờ đầm sương", mau:"#5f9e7a", mauPhu:"#d8f0e0", hoaVan:"suong" },
    { mon:560, ten:"Lưu Quang", diaHinh:"Bãi sen sáng", mau:"#4fae62", mauPhu:"#f7a8c4", hoaVan:"sen" },
    { mon:559, ten:"Thanh Phong", diaHinh:"Rừng ngập nước", mau:"#2f7a5f", mauPhu:"#7fd4a8", hoaVan:"nuoc" },
    { mon:146, ten:"Đoạt Mệnh Liêm", diaHinh:"Đầm lau sậy", mau:"#6b9e4f", mauPhu:"#e8d98a", hoaVan:"lau-say" },
    { mon:147, ten:"Đao khách", diaHinh:"Trại gỗ đầm", mau:"#7a8f5a", mauPhu:"#5b4632", hoaVan:"trai-go" },
    { mon:148, ten:"Báo đốm", diaHinh:"Rừng đầm", mau:"#3e8f4f", mauPhu:"#2e2e1e", hoaVan:"dom" },
    { mon:155, ten:"Hắc Cân", diaHinh:"Bãi bùn đen", mau:"#4a5548", mauPhu:"#1e241e", hoaVan:"bun" },
    { mon:156, ten:"Ảnh Côn", diaHinh:"Bụi tre nước", mau:"#3f9e6b", mauPhu:"#c9ef7a", hoaVan:"tre" },
    { mon:157, ten:"Đông Bắc sơn tặc", diaHinh:"Doanh trại đầm", mau:"#8f9e5a", mauPhu:"#6e4f2e", hoaVan:"doanh-trai" },
  ],
  [ // vành 6
    { mon:536, ten:"Tật Vũ", diaHinh:"Cát gió", mau:"#e0b45f", mauPhu:"#fff0c0", hoaVan:"cat-gio" },
    { mon:535, ten:"Tật Phong", diaHinh:"Cồn cát", mau:"#d99a3c", mauPhu:"#f7d98a", hoaVan:"con-cat" },
    { mon:538, ten:"Tật Điện", diaHinh:"Đất nứt sét", mau:"#b87a4a", mauPhu:"#ffe98a", hoaVan:"nut-set" },
    { mon:537, ten:"Tật Viêm", diaHinh:"Dung nham", mau:"#8f3a1e", mauPhu:"#ff7a2e", hoaVan:"nham" },
    { mon:598, ten:"Sương Đao", diaHinh:"Ốc đảo sương", mau:"#c9b86b", mauPhu:"#9fe3d4", hoaVan:"oc-dao" },
    { mon:599, ten:"Lãnh Cung", diaHinh:"Đá cát lạnh", mau:"#b8a88f", mauPhu:"#dfeaf2", hoaVan:"da-cat" },
    { mon:601, ten:"Sãn Vũ", diaHinh:"Rừng khô", mau:"#a88f4f", mauPhu:"#6e5a2e", hoaVan:"rung-kho" },
    { mon:600, ten:"Giáng Chùy", diaHinh:"Mỏ đá đỏ", mau:"#9e5a3a", mauPhu:"#e0a86b", hoaVan:"mo-da" },
  ],
  [ // vành 7
    { mon:596, ten:"Hàn Thương", diaHinh:"Đồng tuyết", mau:"#dfeef7", mauPhu:"#ffffff", hoaVan:"tuyet" },
    { mon:595, ten:"Lạc Quang", diaHinh:"Hồ băng", mau:"#9fd4ee", mauPhu:"#e8fbff", hoaVan:"ho-bang" },
    { mon:594, ten:"Đao Trảm", diaHinh:"Rừng thông tuyết", mau:"#7fa8b8", mauPhu:"#2f5f4f", hoaVan:"thong-tuyet" },
    { mon:597, ten:"Đoạt Phách", diaHinh:"Hang băng", mau:"#6b9ec4", mauPhu:"#dff4ff", hoaVan:"hang-bang" },
    { mon:707, ten:"Thần Tý", diaHinh:"Đỉnh băng", mau:"#bfe3f7", mauPhu:"#ffffff", hoaVan:"dinh-bang" },
    { mon:708, ten:"Lãnh Thương", diaHinh:"Bãi tuyết đá", mau:"#a8c4d4", mauPhu:"#6b7f8f", hoaVan:"tuyet-da" },
  ],
  [ // vành 8
    { mon:704, ten:"Tẩu Thạch", diaHinh:"Bãi đá biển đen", mau:"#3a3238", mauPhu:"#8f7a6b", hoaVan:"da-bien" },
    { mon:703, ten:"Phi Sa", diaHinh:"Cát đen gió", mau:"#4a3a32", mauPhu:"#c9a86b", hoaVan:"cat-den" },
    { mon:705, ten:"Sa Đạo", diaHinh:"Cồn cát biển", mau:"#6b4a3a", mauPhu:"#e0b45f", hoaVan:"con-cat" },
    { mon:706, ten:"Mạc Tặc", diaHinh:"Trại cát đen", mau:"#2e2626", mauPhu:"#8f3a2e", hoaVan:"trai-cat" },
    { mon:169, ten:"Sơn tặc", diaHinh:"Doanh trại bờ đá", mau:"#55463e", mauPhu:"#a88f7a", hoaVan:"doanh-trai" },
    { mon:159, ten:"Hoa Bắc sơn tặc", diaHinh:"Bến đá", mau:"#3f4a52", mauPhu:"#9fd4ee", hoaVan:"ben-da" },
    { mon:149, ten:"Trường Thương", diaHinh:"Đường ven biển", mau:"#7a5a4a", mauPhu:"#f2d98a", hoaVan:"duong-bien" },
  ],
];
export const HABITAT_COUNT = HABITATS.reduce((a, r) => a + r.length, 0);

// --- Mở rộng đất vật lý + vùng vô tận (Huy lệnh 22:12-22:15 14/12/2026) ---
// Thành/khu an toàn/NPC/cổng giữ nguyên tọa độ; đất mới bao quanh map gốc.
// Chuẩn tối thiểu: mỗi bãi loài >= diện tích thành (34.185 ô khu an toàn).
export const CITY_CELLS = 34185;
export const BK8_EXPAND = { mx: 352, my: 704 }; // ô; 352*24 = 704*12 = 8.448px mỗi phía
export const FRONTIER = { w: 768, h: 384 }; // chunk đất vô tận ngoài biên đất vật lý

export function hash2(x, y, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function valueNoise(x, y, scale, seed) {
  const gx = Math.floor(x / scale), gy = Math.floor(y / scale);
  let fx = x / scale - gx, fy = y / scale - gy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(gx, gy, seed), b = hash2(gx + 1, gy, seed), c = hash2(gx, gy + 1, seed), d = hash2(gx + 1, gy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const STRANGE = [
  { ten: "Sương trắng vô tận", mau: "#cfd8d2", mauPhu: "#ffffff", hoaVan: "suong" },
  { ten: "Đá bay lặng", mau: "#5a5566", mauPhu: "#c9b8ff", hoaVan: "da-sang" },
  { ten: "Hồ gương đen", mau: "#24343e", mauPhu: "#9fd4ee", hoaVan: "nuoc" },
  { ten: "Rừng phát sáng", mau: "#1e4638", mauPhu: "#b8ffb0", hoaVan: "dom-dom" },
  { ten: "Đồng tro đỏ", mau: "#4a2620", mauPhu: "#ff7a4a", hoaVan: "nham" },
  { ten: "Bãi cát hát", mau: "#8f7648", mauPhu: "#ffe9a8", hoaVan: "cat-gio" },
];
const _chunkCache = new Map();
export function frontierChunk(cx, cy) {
  const key = cx + "_" + cy;
  let c = _chunkCache.get(key);
  if (c) return c;
  const ring8 = HABITATS[7], hi = Math.floor(hash2(cx, cy, 801) * ring8.length) % ring8.length;
  const H = ring8[hi], strange = hash2(cx, cy, 802) < 1 / 7 ? STRANGE[Math.floor(hash2(cx, cy, 803) * STRANGE.length) % STRANGE.length] : null;
  const blobs = [];
  for (let i = 0; i < 4; i++) blobs.push({
    x: (cx + .12 + hash2(cx, cy, 810 + i) * .76) * FRONTIER.w,
    y: (cy + .12 + hash2(cx, cy, 820 + i) * .76) * FRONTIER.h,
    r: 42 + hash2(cx, cy, 830 + i) * 82,
    kind: 1 + (Math.floor(hash2(cx, cy, 840 + i) * 3) % 3),
  });
  const poiTypes = ["secret", "chest", "viewpoint", "landmark", "arena"];
  const pt = poiTypes[Math.floor(hash2(cx, cy, 850) * poiTypes.length) % poiTypes.length];
  const px = (cx + .22 + hash2(cx, cy, 851) * .56) * FRONTIER.w;
  const py = (cy + .22 + hash2(cx, cy, 852) * .56) * FRONTIER.h;
  const poiTen = { secret: "Bí mật", chest: "Rương", viewpoint: "Điểm ngắm", landmark: "Điểm nhấn", arena: "Đấu trường" }[pt];
  c = { cx, cy, habitat: 53 + hi, mon: H.mon, ten: H.ten, diaHinh: strange ? strange.ten : H.diaHinh,
    mau: strange ? strange.mau : H.mau, mauPhu: strange ? strange.mauPhu : H.mauPhu, hoaVan: strange ? strange.hoaVan : H.hoaVan,
    strange: !!strange, blobs, poi: { type: pt, x: px, y: py, ten: `${poiTen} ${strange ? strange.ten : H.diaHinh}`, habitat: 53 + hi, ring: 8, frontier: true, chunk: key } };
  if (_chunkCache.size > 900) _chunkCache.clear();
  _chunkCache.set(key, c);
  return c;
}
export function frontierAt(x, y) { return frontierChunk(Math.floor(x / FRONTIER.w), Math.floor(y / FRONTIER.h)); }
export function frontierWalkable(x, y) {
  const c = frontierAt(x, y);
  // đường mòn vô tận: trục dọc/ngang qua tâm chunk lệch dần theo chunk — luôn nối chunk kề
  const trailX = (c.cx + .5) * FRONTIER.w + Math.sin(c.cy * 1.7) * 130;
  const trailY = (c.cy + .5) * FRONTIER.h + Math.cos(c.cx * 1.3) * 70;
  if (Math.abs(x - trailX) < 58 || Math.abs((y - trailY) * 2) < 58) return true;
  if (Math.hypot(x - c.poi.x, (y - c.poi.y) * 2) < 110) return true;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
    for (const b of frontierChunk(c.cx + dx, c.cy + dy).blobs)
      if (((x - b.x) / b.r) ** 2 + (((y - b.y) * 2) / b.r) ** 2 < 1) return false;
  return true;
}

// Bake bãi sinh cảnh: cụm đất liên thông nguyên vẹn gán cho loài, cân diện tích + hướng góc.
// Đất mở rộng: sửa cân bằng tới khi bãi nhỏ nhất >= diện tích thành; mỗi bãi có POI + đường mòn thật.
export function bakeHabitats(nav) {
  const gw = nav.gw, gh = nav.gh, n = gw * gh, ox = nav.ox || 0, oy = nav.oy || 0;
  const habitat = new Int16Array(n).fill(-1);
  let sx = 0, sy = 0, sn = 0;
  for (let i = 0; i < n; i++) if (nav.walk[i] && nav.ring[i] === 0) { sx += i % gw; sy += (i / gw) | 0; sn++; }
  const cx = sn ? sx / sn : gw / 2, cy = sn ? sy / sn : gh / 2;
  const counts = [], centers = [], seeds = [], meta = [], cellsByHab = [];
  HABITATS.forEach((list, ri) => list.forEach((h, j) => { meta.push({ ...h, ring: ri + 1, idx: j, global: meta.length }); counts.push(0); centers.push([0, 0]); seeds.push(0); cellsByHab.push([]); }));
  const seenStamp = new Int32Array(n), queue = new Int32Array(n);
  let stamp = 0, base = 0;
  for (let r = 1; r <= 8; r++) {
    const k = HABITATS[r - 1].length, chunks = [];
    stamp++;
    for (const s0 of nav.cells[r]) {
      if (seenStamp[s0] === stamp) continue;
      let head = 0, tail = 0; queue[tail++] = s0; seenStamp[s0] = stamp;
      while (head < tail) {
        const i = queue[head++], x = i % gw;
        if (x > 0) { const j = i - 1; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
        if (x + 1 < gw) { const j = i + 1; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
        if (i >= gw) { const j = i - gw; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
        if (i + gw < n) { const j = i + gw; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
      }
      const comp = queue.slice(0, tail);
      const chunkTarget = nav.expanded ? 7000 : 2000;
      const nChunk = Math.max(1, Math.round(comp.length / chunkTarget));
      for (let c = 0; c < nChunk; c++) {
        const cells = comp.slice(Math.floor(c * comp.length / nChunk), Math.floor((c + 1) * comp.length / nChunk));
        if (!cells.length) continue;
        let mx = 0, my = 0;
        for (const i of cells) { mx += i % gw; my += (i / gw) | 0; }
        chunks.push({ cells, size: cells.length, angle: Math.atan2((my / cells.length - cy) * 2, mx / cells.length - cx), owner: -1 });
      }
    }
    const total = chunks.reduce((a, c) => a + c.size, 0), target = total / k;
    const area = new Float64Array(k), rot = ((r * 37) % 100) / 100 * Math.PI * 2;
    chunks.sort((a, b) => b.size - a.size);
    for (const c of chunks) {
      let best = 0, bs = Infinity;
      for (let j = 0; j < k; j++) {
        const want = rot + (j + .5) / k * Math.PI * 2 - Math.PI;
        let da = Math.abs(c.angle - want); da = Math.min(da, Math.PI * 2 - da);
        const score = area[j] / target + da * .035;
        if (score < bs) { bs = score; best = j; }
      }
      c.owner = best; area[best] += c.size;
    }
    // bảo đảm chuẩn thành: chuyển cụm từ bãi lớn sang bãi dưới chuẩn (giữ bãi cho >= chuẩn)
    if (nav.expanded) for (let guard = 0; guard < 400; guard++) {
      let mn = 0, mx = 0;
      for (let j = 1; j < k; j++) { if (area[j] < area[mn]) mn = j; if (area[j] > area[mx]) mx = j; }
      if (area[mn] >= CITY_CELLS || mn === mx) break;
      const cand = chunks.filter((c) => c.owner === mx && area[mx] - c.size >= CITY_CELLS)
        .sort((a, b) => Math.abs(area[mn] + a.size - target) - Math.abs(area[mn] + b.size - target))[0];
      if (!cand) break;
      area[mx] -= cand.size; area[mn] += cand.size; cand.owner = mn;
    }
    for (const c of chunks) { const h = base + c.owner;
      for (const i of c.cells) { habitat[i] = h; cellsByHab[h].push(i);
        centers[h][0] += ox + ((i % gw) + .5) * nav.cw; centers[h][1] += oy + (((i / gw) | 0) + .5) * nav.ch; }
      counts[h] += c.size; if (!seeds[h] && c.cells.length) seeds[h] = c.cells[0]; }
    base += k;
  }
  const medoid = centers.map((c, h) => counts[h] ? [c[0] / counts[h], c[1] / counts[h], Infinity, 0, 0] : [0, 0, Infinity, 0, 0]);
  for (let h = 0; h < meta.length; h++) for (const i of cellsByHab[h]) {
    const x = ox + ((i % gw) + .5) * nav.cw, y = oy + (((i / gw) | 0) + .5) * nav.ch;
    const d = Math.hypot(x - medoid[h][0], (y - medoid[h][1]) * 2);
    if (d < medoid[h][2]) medoid[h] = [medoid[h][0], medoid[h][1], d, x, y]; }
  medoid.forEach((m, h) => { centers[h] = [m[3] || m[0], m[4] || m[1]]; meta[h].area = counts[h]; });
  const boundary = [];
  for (let h = 0; h < meta.length; h++) for (const i of cellsByHab[h]) { const x = i % gw;
    if ((x + 1 < gw && habitat[i + 1] >= 0 && habitat[i + 1] !== h) || (i + gw < n && habitat[i + gw] >= 0 && habitat[i + gw] !== h)) boundary.push(i); }
  // POI khám phá từng bãi + đường mòn BFS trong đúng bãi
  const poi = [], trailMask = new Uint8Array(n), parent = new Int32Array(n), pStamp = new Int32Array(n);
  let pGen = 0;
  const cellXY = (i) => [ox + ((i % gw) + .5) * nav.cw, oy + (((i / gw) | 0) + .5) * nav.ch];
  for (const H of meta) {
    const cells = cellsByHab[H.global];
    if (!cells.length) { H.poi = []; continue; }
    // mảnh liên thông lớn nhất của bãi
    pGen++; let bestComp = null;
    for (const s0 of cells) {
      if (pStamp[s0] === pGen) continue;
      let head = 0, tail = 0; queue[tail++] = s0; pStamp[s0] = pGen;
      while (head < tail) { const i = queue[head++], x = i % gw;
        if (x > 0 && pStamp[i - 1] !== pGen && habitat[i - 1] === H.global) { pStamp[i - 1] = pGen; queue[tail++] = i - 1; }
        if (x + 1 < gw && pStamp[i + 1] !== pGen && habitat[i + 1] === H.global) { pStamp[i + 1] = pGen; queue[tail++] = i + 1; }
        if (i >= gw && pStamp[i - gw] !== pGen && habitat[i - gw] === H.global) { pStamp[i - gw] = pGen; queue[tail++] = i - gw; }
        if (i + gw < n && pStamp[i + gw] !== pGen && habitat[i + gw] === H.global) { pStamp[i + gw] = pGen; queue[tail++] = i + gw; } }
      if (!bestComp || tail > bestComp.length) bestComp = queue.slice(0, tail);
    }
    const comp = bestComp && bestComp.length ? bestComp : Int32Array.from(cells);
    const stride = Math.max(1, Math.floor(comp.length / 1400)), cand = [];
    for (let s = 0; s < comp.length; s += stride) {
      const i = comp[s], x = i % gw, y = (i / gw) | 0; let same = 0, tot = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
        tot++; if (habitat[Y * gw + X] === H.global) same++;
      }
      const [px, py] = cellXY(i);
      cand.push({ i, x: px, y: py, density: same / tot });
    }
    const [mx, my] = centers[H.global];
    const dTo = (c, x, y) => Math.hypot(c.x - x, (c.y - y) * 2);
    const chosen = [];
    const choose = (scoreFn, minSep) => {
      let best = null, bs = -Infinity;
      for (const c of cand) {
        if (chosen.some((o) => dTo(c, o.x, o.y) < minSep)) continue;
        const s = scoreFn(c); if (s > bs) { bs = s; best = c; }
      }
      if (!best) best = cand[0];
      chosen.push(best); return best;
    };
    const arena = choose((c) => c.density * 2600 - dTo(c, mx, my) * .55, 0);
    const landmark = choose((c) => dTo(c, arena.x, arena.y) + c.density * 900, 1500);
    const viewpoint = choose((c) => Math.min(dTo(c, arena.x, arena.y), dTo(c, landmark.x, landmark.y)) + (1 - c.density) * 1400, 1300);
    const chest = choose((c) => Math.min(...chosen.map((o) => dTo(c, o.x, o.y))) + c.density * 1100, 1100);
    const secret = choose((c) => Math.min(...chosen.map((o) => dTo(c, o.x, o.y))) + c.density * 1300, 1100);
    const defs = [
      ["arena", arena, `Đấu trường ${H.ten}`], ["landmark", landmark, `Điểm nhấn ${H.diaHinh}`],
      ["viewpoint", viewpoint, `Điểm ngắm ${H.diaHinh}`], ["chest", chest, `Rương ${H.diaHinh}`],
      ["secret", secret, `Bí mật ${H.diaHinh}`],
    ];
    H.poi = defs.map(([type, c, ten]) => ({ type, habitat: H.global, ring: H.ring, ten, diaHinh: H.diaHinh, x: c.x, y: c.y, cell: c.i, hidden: type === "secret" || type === "chest" }));
    poi.push(...H.poi);
    // BFS từ đấu trường tới mọi POI, đánh dấu đường mòn
    pGen++; let head = 0, tail = 0; queue[tail++] = arena.i; pStamp[arena.i] = pGen; parent[arena.i] = -1;
    const targets = new Set(H.poi.map((p) => p.cell)); let found = 0;
    while (head < tail && found < targets.size) {
      const i = queue[head++]; if (targets.has(i)) found++;
      const x = i % gw;
      if (x > 0 && pStamp[i - 1] !== pGen && habitat[i - 1] === H.global) { pStamp[i - 1] = pGen; parent[i - 1] = i; queue[tail++] = i - 1; }
      if (x + 1 < gw && pStamp[i + 1] !== pGen && habitat[i + 1] === H.global) { pStamp[i + 1] = pGen; parent[i + 1] = i; queue[tail++] = i + 1; }
      if (i >= gw && pStamp[i - gw] !== pGen && habitat[i - gw] === H.global) { pStamp[i - gw] = pGen; parent[i - gw] = i; queue[tail++] = i - gw; }
      if (i + gw < n && pStamp[i + gw] !== pGen && habitat[i + gw] === H.global) { pStamp[i + gw] = pGen; parent[i + gw] = i; queue[tail++] = i + gw; }
    }
    for (const p of H.poi) {
      if (pStamp[p.cell] !== pGen) { p.trail = false; continue; }
      p.trail = true; let cur = p.cell, guard = 0;
      while (cur >= 0 && guard++ < n) { trailMask[cur] = 1; if (cur === arena.i) break; cur = parent[cur]; }
    }
  }
  return { habitat, seeds, counts, centers, boundary, meta, cellsByHab, poi, trailMask,
    center: [ox + cx * nav.cw, oy + cy * nav.ch] };
}
export function habitatAt(nav, hab, x, y) {
  const i = cellOf(nav, x, y);
  if (i >= 0) return hab.habitat[i];
  return nav.frontier ? frontierAt(x, y).habitat : -1;
}

export const ldist = (ax, ay, bx, by) => Math.hypot(bx - ax, (by - ay) * 2);

export function decodeBits(b64, n) {
  const bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return out;
}

// Dựng lưới mở rộng: map gốc đặt nguyên tọa độ, đất mới sinh procedural quanh nó.
function expandGrid(jmo) {
  const mx = BK8_EXPAND.mx, my = BK8_EXPAND.my;
  const gw = jmo.gw + mx * 2, gh = jmo.gh + my * 2, n = gw * gh;
  const ox = -mx * jmo.cw, oy = -my * jmo.ch;
  const free = new Uint8Array(n), safe = new Uint8Array(n), trail = new Uint8Array(n);
  const newLand = new Uint8Array(n), obstacle = new Uint8Array(n); // 1 rừng, 2 đá, 3 nước
  const obs0 = decodeBits(jmo.obs, jmo.gw * jmo.gh), safe0 = jmo.an ? decodeBits(jmo.an, jmo.gw * jmo.gh) : new Uint8Array(jmo.gw * jmo.gh);
  for (let y = 0; y < jmo.gh; y++) for (let x = 0; x < jmo.gw; x++) {
    const i0 = y * jmo.gw + x, i = (y + my) * gw + x + mx;
    free[i] = obs0[i0] ? 0 : 1; safe[i] = safe0[i0];
  }
  const markTrail = (x, y, r = 54) => {
    const cx0 = Math.floor((x - r - ox) / jmo.cw), cx1 = Math.floor((x + r - ox) / jmo.cw);
    const cy0 = Math.floor((y - r / 2 - oy) / jmo.ch), cy1 = Math.floor((y + r / 2 - oy) / jmo.ch);
    for (let cy = Math.max(0, cy0); cy <= Math.min(gh - 1, cy1); cy++)
      for (let cx = Math.max(0, cx0); cx <= Math.min(gw - 1, cx1); cx++) {
        const px = ox + (cx + .5) * jmo.cw, py = oy + (cy + .5) * jmo.ch;
        if (Math.hypot(px - x, (py - y) * 2) <= r) trail[cy * gw + cx] = 1;
      }
  };
  const trailLine = (ax, ay, bx, by, wiggle = 0, phase = 0) => {
    const d = Math.hypot(bx - ax, (by - ay) * 2), steps = Math.max(2, Math.ceil(d / 42));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, w = wiggle ? Math.sin(t * Math.PI * 3 + phase) * wiggle * Math.sin(t * Math.PI) : 0;
      const dx = bx - ax, dy = (by - ay) * 2, L = Math.hypot(dx, dy) || 1;
      markTrail(ax + dx * t + (-dy / L) * w, ay + (by - ay) * t + (dx / L) * w / 2);
    }
  };
  // điểm nối từ mép map gốc ra đất mới: chọn chỗ lớp chặn mép mỏng nhất gần vị trí chia đều
  const connectors = [];
  const sides = [
    { name: "Bắc", len: jmo.gw, at: (s, d) => [s, d], out: (s) => [s * jmo.cw, oy] },
    { name: "Nam", len: jmo.gw, at: (s, d) => [s, jmo.gh - 1 - d], out: (s) => [s * jmo.cw, oy + gh * jmo.ch] },
    { name: "Tây", len: jmo.gh, at: (s, d) => [d, s], out: (s) => [ox, s * jmo.ch] },
    { name: "Đông", len: jmo.gh, at: (s, d) => [jmo.gw - 1 - d, s], out: (s) => [ox + gw * jmo.cw, s * jmo.ch] },
  ];
  for (const side of sides) for (const f of [.10, .26, .42, .58, .74, .90]) {
    const want = Math.floor(side.len * f); let best = null;
    for (let s = Math.max(8, want - 90); s <= Math.min(side.len - 9, want + 90); s++) {
      let depth = 0;
      while (depth < 260) { const [x, y] = side.at(s, depth); if (!obs0[y * jmo.gw + x]) break; depth++; }
      if (!best || depth < best.depth) best = { s, depth };
    }
    const [ex, ey] = side.at(best.s, 0), [fx, fy] = side.at(best.s, Math.min(best.depth + 8, 268));
    const edge = [ex * jmo.cw, ey * jmo.ch], inner = [fx * jmo.cw, fy * jmo.ch], outer = side.out(best.s);
    trailLine(outer[0], outer[1], edge[0], edge[1], 150, best.s);
    trailLine(edge[0], edge[1], inner[0], inner[1], 0);
    connectors.push({ side: side.name, x: edge[0], y: edge[1], depth: best.depth });
  }
  // đường mòn vòng quanh map gốc + chéo góc: đi vòng khám phá không phải quay lại thành
  for (const d of [1500, 3300, 5300]) {
    const x0 = -d, y0 = -d, x1 = jmo.w + d, y1 = jmo.h + d;
    trailLine(x0, y0, x1, y0, 120, d); trailLine(x1, y0, x1, y1, 120, d + 1);
    trailLine(x1, y1, x0, y1, 120, d + 2); trailLine(x0, y1, x0, y0, 120, d + 3);
  }
  trailLine(0, 0, ox, oy, 180, 7); trailLine(jmo.w, 0, ox + gw * jmo.cw, oy, 180, 8);
  trailLine(jmo.w, jmo.h, ox + gw * jmo.cw, oy + gh * jmo.ch, 180, 9); trailLine(0, jmo.h, ox, oy + gh * jmo.ch, 180, 10);
  // sinh đất mới: rừng/đá/nước theo nhiễu nhiều lớp, khoảng trống + đường mòn luôn đi được
  // lưới lattice nướng sẵn: lấy mẫu nhiễu bằng tra mảng, không hash lại từng ô
  const lattice = (scale, seed) => {
    const lw = Math.ceil(gw / scale) + 2, lh = Math.ceil(gh / scale) + 2, a = new Float32Array(lw * lh);
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) a[y * lw + x] = hash2(x, y, seed);
    return { a, lw, scale };
  };
  const sample = (L, x, y) => {
    const gx = Math.floor(x / L.scale), gy = Math.floor(y / L.scale);
    let fx = x / L.scale - gx, fy = y / L.scale - gy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const i = gy * L.lw + gx, a = L.a[i], b = L.a[i + 1], c = L.a[i + L.lw], d = L.a[i + L.lw + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const latL = lattice(72, 11), latM = lattice(26, 23), latS = lattice(8, 37), latW = lattice(40, 53);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x;
    if (x >= mx && x < mx + jmo.gw && y >= my && y < my + jmo.gh) {
      if (trail[i] && !safe[i]) { free[i] = 1; obstacle[i] = 0; }
      continue;
    }
    newLand[i] = 1;
    const nL = sample(latL, x, y), nM = sample(latM, x, y), nS = sample(latS, x, y);
    const water = sample(latW, x, y);
    let blocked = 0, kind = 0;
    if (water > .80 && nM > .42) { blocked = 1; kind = 3; }
    else if (nL > .74 || (nL > .66 && nM > .72)) { blocked = 1; kind = nL > .80 ? 2 : 1; }
    else if (nM > .82 && nS > .55) { blocked = 1; kind = 1; }
    if (x < 5 || y < 9 || x >= gw - 5 || y >= gh - 9) blocked = nM > .90 ? 1 : 0; // mép mở ra vùng vô tận
    if (trail[i]) blocked = 0;
    free[i] = blocked ? 0 : 1; obstacle[i] = blocked ? kind : 0;
  }
  return { gw, gh, ox, oy, free, safe, trail, newLand, obstacle, connectors };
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
// Mở rộng: 8 vành chia theo số loài (mỗi bãi loài xấp xỉ bằng nhau, >= diện tích thành).
export function bakeRings(jmo, opts = {}) {
  const expanded = !!opts.expand;
  const ex = expanded ? expandGrid(jmo) : null;
  const gw = ex ? ex.gw : jmo.gw, gh = ex ? ex.gh : jmo.gh, cw = jmo.cw, ch = jmo.ch, n = gw * gh;
  const ox = ex ? ex.ox : 0, oy = ex ? ex.oy : 0;
  let free, safe;
  if (ex) { free = ex.free; safe = ex.safe; }
  else {
    const blocked = decodeBits(jmo.obs, n);
    safe = jmo.an ? decodeBits(jmo.an, n) : new Uint8Array(n);
    free = new Uint8Array(n);
    for (let i = 0; i < n; i++) free[i] = blocked[i] ? 0 : 1;
  }
  const comp = new Int32Array(n).fill(-1);
  const walk = free; // Dijkstra từ khu an toàn chỉ tới vùng liên thông chính; ô không tới được dist=-1
  // Dijkstra bucket nguyên (chi phí ô 24/24/34): nhanh hơn heap trên lưới ~4,9 triệu ô
  const dist = new Int32Array(n).fill(-1);
  const buckets = Array.from({ length: 256 }, () => []);
  let safeCells = 0, pending = 0, cur = 0;
  for (let i = 0; i < n; i++) if (free[i] && safe[i]) { dist[i] = 0; buckets[0].push(i); safeCells++; pending++; }
  if (!safeCells) { const c = ((gh >> 1) * gw + (gw >> 1)); dist[c] = 0; buckets[0].push(c); pending++; }
  while (pending > 0) {
    const bucket = buckets[cur & 255];
    if (!bucket.length) { cur++; continue; }
    const i = bucket.pop(); pending--;
    if (dist[i] !== cur) continue;
    const x = i % gw, y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
      const j = Y * gw + X;
      if (!free[j]) continue;
      if (dx && dy && !(free[y * gw + X] && free[Y * gw + x])) continue;
      const nd = cur + (dx && dy ? 34 : 24);
      if (dist[j] < 0 || nd < dist[j]) { dist[j] = nd; buckets[nd & 255].push(j); pending++; }
    }
  }
  let mainCells = 0, outsideCount = 0, maxDist = 0;
  for (let i = 0; i < n; i++) { const ok = free[i] && dist[i] >= 0 ? 1 : 0; walk[i] = ok; comp[i] = ok ? 0 : -1; mainCells += ok;
    if (ok && !safe[i]) { outsideCount++; if (dist[i] > maxDist) maxDist = dist[i]; } }
  // ngưỡng vành bằng histogram khoảng cách (không sort 3,3 triệu ô)
  const hist = new Uint32Array(maxDist + 1);
  for (let i = 0; i < n; i++) if (walk[i] && !safe[i]) hist[dist[i]]++;
  const weights = HABITATS.map((h) => h.length), wTotal = weights.reduce((a, b) => a + b, 0);
  const thresholds = []; let acc = 0, cum = 0, dcur = 0;
  for (let k = 0; k < 7; k++) {
    acc += expanded ? weights[k] / wTotal : 1 / 8;
    const want = Math.floor(outsideCount * acc);
    while (dcur <= maxDist && cum + hist[dcur] <= want) { cum += hist[dcur]; dcur++; }
    thresholds.push(Math.min(dcur, maxDist));
  }
  const ring = new Uint8Array(n).fill(255), counts = Array(9).fill(0), cells = Array.from({ length: 9 }, () => []);
  for (let i = 0; i < n; i++) {
    if (!walk[i]) continue;
    let r = 0;
    if (!safe[i]) { r = 1; while (r < 8 && dist[i] > thresholds[r - 1]) r++; }
    ring[i] = r; counts[r]++; if (r) cells[r].push(i);
  }
  const boundary = [];
  if (!expanded) for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x; if (!walk[i] || ring[i] === 0) continue;
    let mask = 0;
    if (y > 0 && ring[i - gw] !== ring[i]) mask |= 1;
    if (x + 1 < gw && ring[i + 1] !== ring[i]) mask |= 2;
    if (y + 1 < gh && ring[i + gw] !== ring[i]) mask |= 4;
    if (x > 0 && ring[i - 1] !== ring[i]) mask |= 8;
    if (mask) boundary.push({ i, x: ox + (x + .5) * cw, y: oy + (y + .5) * ch, ring: ring[i], mask });
  }
  return { gw, gh, cw, ch, ox, oy, w: gw * cw, h: gh * ch, expanded, frontier: expanded,
    orig: { gw: jmo.gw, gh: jmo.gh, w: jmo.w, h: jmo.h, cong: jmo.cong || [] },
    walk, grid: walk, safe, dist, ring, counts, thresholds, boundary, cells, comp,
    trail: ex ? ex.trail : new Uint8Array(n), newLand: ex ? ex.newLand : new Uint8Array(n),
    obstacle: ex ? ex.obstacle : new Uint8Array(n), connectors: ex ? ex.connectors : [],
    safeCells, cityCells: safeCells, mainCells };
}

export function cellOf(nav, x, y) {
  const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch);
  return cx < 0 || cy < 0 || cx >= nav.gw || cy >= nav.gh ? -1 : cy * nav.gw + cx;
}
export function cellCenter(nav, i) {
  return [(nav.ox || 0) + ((i % nav.gw) + .5) * nav.cw, (nav.oy || 0) + (((i / nav.gw) | 0) + .5) * nav.ch];
}
export function walkable(nav, x, y) {
  const i = cellOf(nav, x, y);
  if (i >= 0) return nav.walk[i] === 1;
  return !!nav.frontier && frontierWalkable(x, y);
}
export function ringAt(nav, x, y) {
  const i = cellOf(nav, x, y);
  if (i >= 0) return nav.walk[i] ? nav.ring[i] : -1;
  return nav.frontier ? 8 : -1; // ngoài biên đất vật lý = vùng vô tận vành 8
}
export function snapWalkable(nav, x, y, maxCells = 80) {
  if (walkable(nav, x, y)) return { x, y, i: cellOf(nav, x, y) };
  const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch);
  for (let r = 0; r <= maxCells; r++) {
    let best = null, bd = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh) continue;
      const i = Y * nav.gw + X; if (!nav.walk[i]) continue;
      const [px, py] = cellCenter(nav, i), d = ldist(x, y, px, py);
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
  if (start.i < 0 || goal.i < 0) return null; // vùng vô tận: manager lập đường cục bộ riêng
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
  const pts = cells.map((i) => { const [x, y] = cellCenter(nav, i); return { x, y }; });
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
