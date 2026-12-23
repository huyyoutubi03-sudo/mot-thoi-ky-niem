// Biện Kinh 11 vòng võ hiệp trong game thật (staging, server bật LUAT.bk8):
// quái 1-999 chỉ 10 vành đầu; vành 11 Bồng Lai Tiên Đảo trống/sương bí ẩn, không sinh quái.
// thành chính zone 37 giữ nguyên NPC/khu an toàn/cổng; đất vật lý mở rộng quanh thành,
// mỗi bãi loài >= diện tích thành, POI khám phá từng bãi, ngoài biên là vùng vô tận sinh theo chunk.
// Unity pattern: NavMesh bake, chunk streaming, spatial hash, LOD, pool hạt, sương chân trời, fog minimap.
import { RINGS, HABITATS, bakeRings, bakeHabitats, ringAt, habitatAt, seededRandom,
  frontierChunk, frontierAt, frontierWalkable, trailDistFrontier, speciesBand, capCapGanThanh, capQuaiTai, cellOf,
  NEW_MONS, NEW_MON_BY_ID, hash2, FRONTIER, CITY_CELLS, MONSTER_RINGS, TOTAL_RINGS, rewardForRing, HABITAT_COUNTS,
  BOSS_GAP, CITY_TELEPORT, clampHp } from "./bien-kinh-8-vanh-core.js";
export { RINGS, HABITATS, MONSTER_RINGS, TOTAL_RINGS, NEW_MONS, NEW_MON_BY_ID, rewardForRing, HABITAT_COUNTS,
  BOSS_GAP, CITY_TELEPORT, clampHp };
const pick = (a) => a[(Math.random() * a.length) | 0];
const CHUNK_W = 768, CHUNK_H = 384; // chunk đất/minimap/fog: 32x32 ô
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// dot28: khoang cach toi hanh lang cong goc keo dai theo truc cong (duong dat ngoai cong cua ve phia nam/dong):
// dung chung de alpha khong phu co len duong goc + decor khong moc tren duong cong.
const gateDist28 = (cong, x, y, extra = 1900) => { let best = 1e9;
  for (const c of cong || []) { if (!c.trong || !c.ngoai) continue;
    const dx0 = c.ngoai[0] - c.trong[0], dy0 = (c.ngoai[1] - c.trong[1]) * 2, L0 = Math.hypot(dx0, dy0) || 1;
    const ux = dx0 / L0, uy = dy0 / L0;
    const ax = c.trong[0] - ux * 160, ay = (c.trong[1] - uy * 80) * 2;
    const bx = c.ngoai[0] + ux * extra, by = (c.ngoai[1] + uy * extra / 2) * 2;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y * 2 - ay) * dy) / L2));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), y * 2 - (ay + dy * t))); }
  return best; };
// dot48: khoang cach iso toi da giac tuong bao + trong/ngoai tuong (apron chan tuong, decor void ngoai tuong)
const wallSegDist48 = (nav, x, y) => { const V = nav && nav.wall && nav.wall.vertices; if (!V) return 1e9;
  let best = 1e9;
  for (let e = 0; e < V.length; e++) { const a = V[e], b = V[(e + 1) % V.length];
    const vx = b[0] - a[0], vy = (b[1] - a[1]) * 2, L2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * 2 * vy) / L2));
    best = Math.min(best, Math.hypot(x - (a[0] + vx * t), (y - (a[1] + (b[1] - a[1]) * t)) * 2)); }
  return best; };
const insideWall48 = (nav, x, y) => { const V = nav && nav.wall && nav.wall.vertices; if (!V) return false;
  let inside = false;
  for (let a = 0, b = V.length - 1; a < V.length; b = a++) {
    const [xa, ya] = V[a], [xb, yb] = V[b];
    if ((ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa) inside = !inside; }
  return inside; };
const _rgbCache = new Map();
const rgbC = (hex) => { let c = _rgbCache.get(hex); if (!c) { c = rgb(hex); _rgbCache.set(hex, c); } return c; };
// value-noise mượt theo tọa độ thế giới (không theo chunk -> không seam chunk)
function valueNoise(x, y, sx, sy, seed) {
  const gx = x / sx, gy = y / sy, ix = Math.floor(gx), iy = Math.floor(gy);
  let fx = gx - ix, fy = gy - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed), c = hash2(ix, iy + 1, seed), e = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + e) * fx * fy;
}
// Họa tiết nền theo habitat (hoaVan của core): trả -1..1, dương = ngả màu phụ/sáng, âm = tối/bóng.
// Mọi họa tiết đều theo tọa độ thế giới + hash mượt, không khối chữ nhật, không lặp theo chunk.
function hoaVan(kind, wx, wy, macro, mid, fine) {
  switch (kind) {
    case "hoa": case "dom": case "sen": case "oc-dao": case "dom-dom": { // đốm hoa/đốm sáng có tâm lệch hash
      const gx = Math.floor(wx / 84), gy = Math.floor(wy / 42);
      const cx = (gx + .25 + hash2(gx, gy, 601) * .5) * 84, cy = (gy + .25 + hash2(gx, gy, 602) * .5) * 42;
      const dot = Math.max(0, 1 - Math.hypot(wx - cx, (wy - cy) * 2) / 27);
      return dot * dot * 1.15 + (fine - .5) * .35; }
    case "song": case "nuoc": case "ho-bang": // dot12 song 2 lop uon noise + gon nho, het mat nuoc phang nhu nhua
      return Math.sin((wx * .55 + wy * 1.35) / 34 + macro * 7) * .52
        + Math.sin((wx * .23 - wy * .61) / 15 + mid * 9) * .38 + (fine - .5) * .55; // dot13 song sau
    case "gio": case "may": case "suong": // sương trôi lớp: dải mềm chéo + vân mịn
      return Math.sin((wx * .34 + wy * .9) / 52 + macro * 6) * .38
        + Math.sin((wx * .18 - wy * .4) / 23 + mid * 8) * .24 + (fine - .5) * .30;
    case "gai": case "tre": case "lau-say": { // vệt gai/tre/lau chéo mảnh
      const f = ((wx + wy * 2.4) / 30) % 1, fr = f < 0 ? f + 1 : f;
      return Math.max(0, 1 - Math.abs(fr - .5) * 5) * .75 - .28 + (fine - .5) * .3; }
    case "thong": case "thong-tuyet": case "tan-cay": case "la-den": case "la-kho":
    case "rung-kho": case "doanh-trai": case "trai-go": case "trai-cat": // tán cây/lá khô: mảng blob mềm
      return sstep(.38, .78, fine) * .95 - .42 + (mid - .5) * .35;
    case "cat-gio": case "con-cat": case "cat-den": case "da-cat": // cồn cát dài
      return Math.sin((wx * .8 - wy * 1.1) / 95 + macro * 5) * .5 + (fine - .5) * .28;
    case "tuyet": case "dinh-bang": case "hang-bang": case "tuyet-da": { // tuyết: trôi mềm + điểm lấp lánh thưa
      const sp = hash2(Math.floor(wx / 14), Math.floor(wy / 7), 701);
      return (sp > .965 ? .7 : 0) + (macro - .5) * .55
        + Math.sin((wx * .4 - wy * .8) / 46 + mid * 6) * .26 + (fine - .5) * .34; }
    case "bun": case "doc": case "set": case "nut-set": case "nham": { // bùn/độc/sét/nham: gân ridged-noise
      const ridge = 1 - Math.abs(2 * mid - 1);
      return Math.pow(ridge, 6) * .95 - .3 + (fine - .5) * .3; }
    case "da": case "vach-da": case "hem-da": case "hang": case "mo-da": case "soi":
    case "ben-da": case "da-bien": case "da-kho": case "da-sang": case "duong-mon": case "duong-bien": // đá: mặt facet bậc mềm
      return (Math.floor(fine * 5) / 4 - .5) * .85 + (mid - .5) * .3;
    default: return (fine - .5) * .7 + (mid - .5) * .35;
  }
}

// dot9: texture/ô nền GỐC theo sinh cảnh (mảng cắt từ tile map gốc, gương 2x2 cho liền mạch)
const GROUND_TEX = {
  grass: [53, "1_5.jpg", 90, 90], forest: [336, "3_4.jpg", 90, 90],
  dry: [380, "15_3.jpg", 140, 140],
  sand: [580, "29_8.jpg", 90, 90], water: [242, "1_4.jpg", 80, 80],
  rock: [380, "15_3.jpg", 300, 300], lava: [853, "1_2.jpg", 90, 90],
  mist: [863, "11_7.jpg", 90, 90], // dot27 bo dirt/stone: TEX_CAT khong bao gio tra 2 cat nay, tai ve chi kich bao rebake
};
const TEX_CAT = (hv) => ["nuoc","song","sen","ho-bang"].includes(hv) ? "water"
  : ["cat-gio","con-cat","cat-den","da-cat"].includes(hv) ? "sand"
  : ["tuyet","tuyet-da","dinh-bang","hang-bang"].includes(hv) ? "mist"
  : ["nham","nut-set"].includes(hv) ? "lava"
  : ["da","vach-da","hem-da","hang","mo-da","soi","ben-da","da-bien","da-kho","da-sang"].includes(hv) ? "rock"
  : ["thong","thong-tuyet","tan-cay","tre","rung-kho","la-den"].includes(hv) ? "forest"
  : ["bun","doc","set","la-kho","gai","duong-mon","duong-bien","doanh-trai","trai-go","trai-cat"].includes(hv) ? "dry"
  : ["suong","may","gio"].includes(hv) ? "mist" : "grass";
// cây lớn gốc theo vành (sprite objects.json thật, có bóng sẵn trong sprite)
const TEX_ID = { grass:1, forest:2, dirt:3, dry:4, sand:5, water:6, rock:7, lava:8, stone:9, mist:10 }; // dot27 dung chung loadGroundTex/groundChunk
// dot52 grain 1px bang tile lap theo toa do the gioi + source-atop (giu alpha): moi chunk vung
// goc deu co grain nhu nhau (dot51 grain chi trong vong alpha-restore, chunk dac amin=255 khong
// grain -> nhay hat dung bien chunk bac/dong) va bo hash tung pixel trong vong readback (FPS).
let _grainTile52 = null;
function applyGrain52(ctx, W, H, wx, wy, k78 = 1) { // dot78 k78 ha grain hash (clone tile native da co grain that, grain52 day = hat manh gap doi art)
  if (!_grainTile52) { const c = document.createElement("canvas"); c.width = 512; c.height = 512;
    const g = c.getContext("2d"), im = g.createImageData(512, 512);
    for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const o = (y * 512 + x) * 4;
      const v = hash2(x, y, 977) - .5, bw = v > 0 ? 255 : 0;
      im.data[o] = bw; im.data[o + 1] = bw; im.data[o + 2] = bw; im.data[o + 3] = Math.abs(v) * 92; }
    g.putImageData(im, 0, 0); _grainTile52 = c; }
  ctx.save(); ctx.globalCompositeOperation = "source-atop"; ctx.imageSmoothingEnabled = false; ctx.globalAlpha = k78;
  const ox = -(((wx % 512) + 512) % 512), oy = -(((wy % 512) + 512) % 512);
  for (let ty = oy; ty < H; ty += 512) for (let tx = ox; tx < W; tx += 512) ctx.drawImage(_grainTile52, tx, ty);
  ctx.restore();
}
const TREE_POOL = { 1:[[53,205],[53,334]], 2:[[580,286]], 3:[[336,20],[336,19],[336,60],[336,64]],
  4:[[242,223],[242,130],[242,23]], 5:[[380,34],[380,2]], 6:[[863,207],[336,64]],
  7:[[380,34],[380,2]], 8:[[863,207]], 9:[[863,43],[336,20]], 10:[[580,286],[863,207]], 11:[[336,64]] };

// dot35 mask void THAT tu tile goc (584x408, 48 world/px, bit= tile lum<20 chiem >1/2 o):
// mini.jpg ve phu kin rect goc nen lum mini sang o cho tile den (47,3% map) -> do void bang
// lum mini (dot34) khong bao gio dung, alpha=0 lo tile den nua man. Mask bake offline tu tile.
const VOID_MASK35_B64 =
'/////////////////////////////////////////wAAAP//////////////////////////////////////////////////////\n//////////////////////////////////////8AAAD/////////////////////////////////////////////////////////\n////////////////////////////////////AAAA////////////////////////////////////////////////////////////\n/////////////////////////////////wAAAP//////////////////////////////////////////////////////////////\n//////////////////////////////8AAAD/////////////////////////////////////////////////////////////////\n////////////////////////////AAAA////////////////////////////////////////////////////////////////////\n/////////////////////////wAAAP//////////////////////////////////////////////////////////////////////\n//////////////////////8AAAD/////////////////////////////////////////////////////////////////////////\n//////8AAAD///////8AAAAAAAAAAAD/////////////////////////////////////////////////////////////////////\n////AAAA////////AAAAAAAAAAAA////////////////////////////////////////////////////////////////////////\n/wAAAP///////wAAAAAAAAAAAP////////////////////////////////////////////////////////////////////////8A\nAAD///////8AAAAAAAAAAAD/////////////////////////////////////////////////////////////////////////AAAA\n////////AAAAAAAAAAAA/////////////////////////////////////////////////////////////////////////wAAAP//\n/////wAAAAAAAAAAAP////////////////////////////////////////////////////////////////////////8AAAD/////\n//8AAAAAAAAAAAD/////////////////////////////////////////////////////////////////////////AAAA////////\nAAAAAAAAAAAA//////////////////////////////////////////////////////////////////////8AAAAAAAD/////AAAA\nAAAAAAAAAAD/////////////////////////////////////////////////////////////////////AAAAAAAA/////wAAAAAA\nAAAAAAAA/////////////////////////////////////////////////////////////////////wAAAAAAAP////8AAAAAAAAA\nAAAAAP////////////////////////////////////////////////////////////////////8AAAAAAAD/////AAAAAAAAAAAA\nAAD/////////////////////////////////////////////////////////////////////AAAAAAAA/////wAAAAAAAAAAAAAA\n/////////////////////////////////////////////////////////////////////wAAAAAAAP////8AAAAAAAAAAAAAAP//\n//////////////////////////////////////////////////////////////////8AAAAAAAD/////AAAAAAAAAAAAAAD/////\n////////////////////////////////////////////////////////////////AAAAAAAA/////wAAAAAAAAAAAAAA////////\n/////////////////////////////////////////////////////////////wAAAAAAAP///wAAAAAAAAAAAAAAAAD/////////\n/////wAA//////////////////////////////////////////////////8AAAAAAAD///8AAAAAAAAAAAAAAAAA////////////\n//8AAP//////////////////////////////////////////////////AAAAAAAA////AAAAAAAAAAAAAAAAAP//////////////\nAAD//////////////////////////////////////////////////wAAAAAAAP///wAAAAAAAAAAAAAAAAD//////////////wAA\n//////////////////////////////////////////////////8AAAAAAAD///8AAAAAAAAAAAAAAAAA//////////////8AAP//\n////////////////////////////////////////////////AAAAAAAA////AAAAAAAAAAAAAAAAAP//////////////AAD/////\n/////////////////////////////////////////////wAAAAAAAP///wAAAAAAAAAAAAAAAAD//////////////wAA////////\n//////////////////////////////////////////8AAAAAAAD///8AAAAAAAAAAAAAAAAA//////////////8AAP//////////\n////////////////////////////////////////AAAAAAAA////AAAAAAAAAAAAAAAAAAD///////8AAAAAAAAA////////AAAA\nAP///////////////////////////////////wAAAAAAAP///wAAAAAAAAAAAAAAAAAA////////AAAAAAAAAP///////wAAAAD/\n//////////////////////////////////8AAAAAAAD///8AAAAAAAAAAAAAAAAAAP///////wAAAAAAAAD///////8AAAAA////\n////////////////////////////////AAAAAAAA////AAAAAAAAAAAAAAAAAAD///////8AAAAAAAAA////////AAAAAP//////\n/////////////////////////////wAAAAAAAP///wAAAAAAAAAAAAAAAAAA////////AAAAAAAAAP///////wAAAAD/////////\n//////////////////////////8AAAAAAAD///8AAAAAAAAAAAAAAAAAAP///////wAAAAAAAAD///////8AAAAA////////////\n////////////////////////AAAAAAAA////AAAAAAAAAAAAAAAAAAD///////8AAAAAAAAA////////AAAAAP//////////////\n/////////////////////wAAAAAAAP///wAAAAAAAAAAAAAAAAAA////////AAAAAAAAAP///////wAAAAD/////////////////\n//////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAA////////////////////\n////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAP//////////////////////\n/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAD/////////////////////////\n//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAA////////////////////////////\n////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAP//////////////////////////////\n/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAD/////////////////////////////////\n//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAA////////////////////////////////////\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAP////////////////////////////////////8A\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAD/////////////////////////////////////AAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAA/////////////////////////////////////wAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAAAAAAAP////////////////////////////////////8AAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAD/////////////////////////////////////AAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAA/////////////////////////////////////wAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAAAAAAAP////////////////////////////////////8AAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAD/////////////////////////////////////AAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAA/////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAAAAAA//////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAAAP//////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAD//////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAD/AAAAAAAA//////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAA/wAAAAAAAP//////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAP8AAAAAAAD//////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAD/AAAAAAAA//////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAA/wAAAAAAAP////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAP8AAAAAAAD/////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAD/AAAAAAAA/////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\n/wAAAAAAAP////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8A\nAAAAAAD/////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAA\nAAAA/////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wAAAAAA\nAP////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAD/\n////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/AAAAAAAA////\n////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA////////\n/////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAP//////////\n//////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAD/////////////\n////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA////////////////\n/////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAP//////////////////\n//////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAD/////////////////////\n////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA////////////////////////\n/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAP//////////////////////////\n/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAD/////////////////////////////\n//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAA////////////////////////////////\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////AAAAAAAAAP///////////////////////////////wAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAD///////////////////////////////8AAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAA////////////////////////////////AAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////AAAAAAAAAP///////////////////////////////wAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAD///////////////////////////////8AAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAA////////////////////////////AAAAAAAAAAAAAAAA/wMA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA/////////////////////////////wAAAAAAAAAAAAAAAP8HAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAP////////////////////////////8AAAAAAAAAAAAAAAD/HwAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAD/////////////////////////////AAAAAAAAAAAAAAAA/z8AAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA/////////////////////////////wAAAAAAAAAAAAAAAP//AAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAP////////////////////////////8AAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAD/////////////////////////////AAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAP//////AAAAAAAA/////////////////////////////wAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAD//////wAAAAAAAP///////////////////////////wAAAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAP///wAAAAAAAAAA//////////////////////////8AAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAD///8AAAAAAAAAAP//////////////////////////AAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAA////AAAAAAAAAAD//////////////////////////wAAAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAP///wAAAAAAAAAA//////////////////////////8AAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAD///8AAAAAAAAAAP//////////////////////////AAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\n////AAAAAAAAAAD//////////////////////////wAAAAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//\n/wAAAAAAAAAA//////////////////////////8AAAAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8A\nAAAAAAAAAP///////////////////////wAAAAAAAAAAAAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAP8AAAAA\nAAAAAAD///////////////////////8AAAAAAAAAAAAAAAAAAAD//////wAAAAAAAAAAAAAAAAAAAAD/AAAAAAAAAAD/AAAAAAAA\nAAAA////////////////////////AAAAAAAAAAAAAAAAAAAA//////8AAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAAA/wAAAAAAAAAA\nAP///////////////////////wAAAAAAAAAAAAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAP8AAAAAAAAAAAD/\n//////////////////////8AAAAAAAAAAAAAAAAAAAD//////wAAAAAAAAAAAAAAAAAAAAD/AAAAAAAAAAD/AAAAAAAAAAAA////\n////////////////////AAAAAAAAAAAAAAAAAAAA//////8AAAAAAAAAAAAAAAAAAAAA/wAAAAAAAAAA/wAAAAAAAAAAAP//////\n/////////////////wAAAAAAAAAAAAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAP8AAAAAAAAAAAD/////////\n//////////////8AAAAAAAAAAAAAAAAAAAD//////wAAAAAAAAAAAAAAAAAAAAD/AAAAAAAAAAD/AAAAAAAAAAAA////////////\n/////////wAAAAAAAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAAAAAAA////////////////\n//////8AAAAAAAAAAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAAAAAAAP//////////////////\n////AAAAAAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAAAAAAD/////////////////////\n/wAAAAAAAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAAAAAAA//////////////////////8A\nAAAAAAAAAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAAAAAAAP//////////////////////AAAA\nAAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAD/////AAAAAAAAAAAAAAAAAAAAAAD//////////////////////wAAAAAA\nAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAA/////wAAAAAAAAAAAAAAAAAAAAAA//////////////////////8AAAAAAAAA\nAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAAAAAAAP//////////////////////AAAAAAAAAAAA\nAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAD//////////////////////wAAAAAAAAAAAAAA\nAAAAAAAAAAD/////AAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAA//////////////////////8AAAAAAAAAAAAAAAAA\nAAAAAAAA/////wAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAP//////////////////////AAAAAAAAAAAAAAAAAAAA\nAAAAAP////8AAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAD//////////////////////wAAAAAAAAAAAAAAAAAAAAAA\nAAD/////AAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAA//////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAA\n/////wAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAP//////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAP//\n//8AAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAD//////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAD/////\nAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAA////////////////////////AAAAAAAAAAAAAAAAAAAAAAAA/////wAA\nAAAAAAAA//////////////8AAAAAAAAAAAAAAAAAAP///////////////////////wAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAA\nAAAAAP//////////////AAAAAAAAAAAAAAAAAAD///////////////////////8AAAAAAAAAAAAAAAAAAAAAAAD/////AAAAAAAA\nAAD//////////////wAAAAAAAAAAAAAAAAAA////////////////////////AAAAAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAAA\n//////////////8AAAAAAAAAAAAAAAAAAP///////////////////////wAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAP//\n////////////AAAAAAAAAAAAAAAAAAD///////////////////////8AAAAAAAAAAAAAAAAAAAAAAAD/////AAAAAAAAAAD/////\n/////////wAAAAAAAAAAAAAAAAAA////////////////////////AAAAAAAAAAAAAAAAAAAAAAAA/////wAAAAAAAAAA////////\n//////8AAAAAAAAAAAAAAAAAAP///////////////////////wAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAP//////////\n////AAAAAAAAAAAAAAAAAAD///////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAA////////////////\n//8AAAAAAAAAAAAAAAAAAAD/////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAP//////////////////\nAAAAAAAAAAAAAAAAAAAA/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAD//////////////////wAA\nAAAAAAAAAAAAAAAAAP////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAA//////////////////8AAAAA\nAAAAAAAAAAAAAAD/////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAP//////////////////AAAAAAAA\nAAAAAAAAAAAA/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAD//////////////////wAAAAAAAAAA\nAAAAAAAAAP////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAA//////////////////8AAAAAAAAAAAAA\nAAAAAAD/////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAP//////////////////AAAAAAAAAAAAAAAA\nAAAA//////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////AAAAAAAAAAAAAAAAAAAAAAAA\nAAD/////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAA\n/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAP//\n//////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////AAAAAAAAAAAAAAAAAAAAAAAAAAD/////\n////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAA////////\n/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAP//////////\n//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////AAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////\n////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////\n/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////\n//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////wAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////8AAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////AAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////wAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////8AAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////wAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAP//AAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAA//8AAAAAAAD/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAD//wAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAP//AAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\n//8AAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAD//wAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//\nAAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAA//8AAAAAAAD/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAA\nAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAP//AAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAA\nAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAD//wAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAA\nAAAAAAAAAAAAAP////////8AAAAAAAAAAAAA//8AAAAAAAD/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAA\nAAAAAAAAAAD/////////AAAAAAAAAAAAAP//AAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAA\nAAAAAAAA////////////AAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAA\nAAAAAP///////////wAAAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAA\nAAD///////////8AAAAAAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAAAA\n////////////AAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAAAAP//\n/////////wAAAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAD/////\n//////8AAAAAAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAAAA////////\n////AAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAAAAP//////////\n/wAAAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAD//////////wAA\nAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAP////////////8AAAAA\nAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAD/////////////AAAAAAAA\nAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAA/////////////wAAAAAAAAAA\nAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAP////////////8AAAAAAAAAAAAA\nAAAAAAD///////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAD/////////////AAAAAAAAAAAAAAAA\nAAAA////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAA/////////////wAAAAAAAAAAAAAAAAAA\nAP///////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAP////////////8AAAAAAAAAAAAAAAAAAAD/\n//////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAA////\n/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAAAP//////\n//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAD/////////\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAA/////////wAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAAAP////////8AAAAA\nAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAA\nAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAAAA\nAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAAAA\nAAAAAAAAAP///wAAAAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAA\nAAAAAAD///8AAAAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAAA\nAAAA////AAAAAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAAAAAA\nAP///wAAAAAAAAAAAAAAAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAD/\n//8AAAAAAAAAAAAAAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA////\nAAAAAAAAAAAAAAAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAA\nAAAAAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAAAAAAD///////////8AAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAA\nAAAAAAAAAP8AAAAAAAAA//////8AAAAAAAAAAAAAAAAAAAAA////////////AAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAA\nAAAAAAD/AAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAAAP///////////wAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAA\nAAAA/wAAAAAAAAD//////wAAAAAAAAAAAAAAAAAAAAD///////////8AAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAA\nAP8AAAAAAAAA//////8AAAAAAAAAAAAAAAAAAAAA////////////AAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAD/\nAAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAAAP///////////wAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAA/wAA\nAAAAAAD//////wAAAAAAAAAAAAAAAAAAAAD///////////8AAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAP8AAAAA\nAAAA/v////8AAAAAAAAAAAAAAAAAAAAA////////////AAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAD/AAAAAAAA\nAPz/AAAAAAAAAAAA//8AAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAA/wAAAAAA/wAAAAAA////AAAAAAAA\n/wAAAAAAAAAAAP//AAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAP8AAAAAAP8AAAAAAP///wAAAAAAAP8A\nAAAAAAAAAAD//wAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAD/AAAAAAD/AAAAAAD///8AAAAAAAD/AAAA\nAAAAAAAA//8AAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAA/wAAAAAA/wAAAAAA////AAAAAAAA/wAAAAAA\nAAAAAP//AAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAP8AAAAAAP8AAAAAAP///wAAAAAAAP8AAAAAAAAA\nAAD//wAAAAAAAAAA/////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAD/AAAAAAD/AAAAAAD///8AAAAAAAD/AAAAAAAAAAAA\n//8AAAAAAAAAAP////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAA/wAAAAAA/wAAAAAA////AAAAAAAA/wAAAAAAAAAAAP//\nAAAAAAAAAAD/////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAP8AAAAAAP8AAAAAAP///wAAAAAAAP8AAAAAAAAAAAD///8A\nAAAAAAAAAP///wAAAAAAAAAA/wAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAD/////////////AAAAAAD/AAAAAAAAAAAA////AAAA\nAAAAAAD///8AAAAAAAAAAP8AAAAAAAAAAAAAAAD///8AAAAAAAAAAAAA/////////////wAAAAAA/wAAAAAAAAAAAP///wAAAAAA\nAAAA////AAAAAAAAAAD/AAAAAAAAAAAAAAAA////AAAAAAAAAAAAAP////////////8AAAAAAP8AAAAAAAAAAAD///8AAAAAAAAA\nAP///wAAAAAAAAAAvAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAD/////////////AAAAAAD/AAAAAAAAAAAA////AAAAAAAAAAD/\n//8AAAAAAAAAAAgAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAA/////////////wAAAAAA/wAAAAAAAAAAAP///wAAAAAAAAAA////\nAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAP////////////8AAAAAAP8AAAAAAAAAAAD///8AAAAAAAAAAP///wAA\nAAAAAAAAgAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAD/////////////AAAAAAD/AAAAAAAAAAAA////AAAAAAAAAAD///8AAAAA\nAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAA/////////////wAAAAAA/wAAAAAAAAAAAP////8AAAAAAAAAAP8AAAAAAAAA\nAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAA////////////////AAAAAP8AAAAAAAAAAAD/////AAAAAAAAAAD/AAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAP///////////////wAAAAD/AAAAAAAAAAAA/////wAAAAAAAAAA/wAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAD//wAAAAAAAAAAAAD///////////////8AAAAA/wAAAAAAAAAAAP////8AAAAAAAAAAP8AAAAAAAAAAAAAAAAA\nAAAAAAAAAAAA//8AAAAAAAAAAAAA////////////////AAAAAP8AAAAAAAAAAAD/////AAAAAAAAAAD/AAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAP//AAAAAAAAAAAAAP///////////////wAAAAD/AAAAAAAAAAAA/////wAAAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAD//wAAAAAAAAAAAAD///////////////8AAAAA/wAAAAAAAAAAAP////8AAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAAAA\nAAAA//8AAAAAAAAAAAAA////////////////AAAAAP8AAAAAAAAAAAD/////AAAAAAAAAAD/AAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAP//AAAAAAAAAAAAAP///////////////wAAAAD/AAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAPj//wAAAAAAAAAA\n/wAAAAAAAAAAAAD//////////////////////wAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD4//8AAAAAAAAAAP8A\nAAAAAAAAAAAA//////////////////////8AAAAA//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA+P//AAAAAAAAAAD/AAAA\nAAAAAAAAAP//////////////////////AAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAPz//wAAAAAAAAAA/wAAAAAA\nAAAAAAD//////////////////////wAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAP8AAAAAAAAA\nAAAA//////////////////////8AAAAA//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA/v//AAAAAAAAAAD/AAAAAAAAAAAA\nAP//////////////////////AAAAAP//////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAA/wAAAAAAAAAAAAD/\n/////////////////////wAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAP8AAAAAAAAAAAAA////\n//////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAD/AAAAAAAAAP//////////\n////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAA/wAAAAAAAAD/////////////\n/////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAP8AAAAAAAAA////////////////\n//////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAD/AAAAAAAAAP//////////////////\n////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAA/wAAAAAAAAD/////////////////////\n/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAP8AAAAAAAAA////////////////////////\n//////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA////AAAAAAAAAAD/AAAAAAAAAP//////////////////////////\n////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAA/wAAAAAAAAD/////////////////////////////\n/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAA////////////////////////////////\n//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAAAAAAAAAAAAAP//////////////////////////////////\n////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAAAAAAAAAAAAAD/////////////////////////////////////\n/////wAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAA////////////////////////////////////////\n//8AAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////////\nAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAAAAAAAAAAAAAD//////////////////////////////////////////wAA\nAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAAAAAAAAAAAAAA//////////////////////////////////////////8AAAAA\nAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////8AAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAA////////////////////////////////////////////AAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAP///////////////////////////////////////////wAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAA////AAAAAAAAAAAAAAAAAAD///////////////////////////////////////////8AAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAP///wAAAAAAAAAAAAAAAAAA////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAD///8AAAAAAAAAAAAAAAAAAP///////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAA////AAAAAAAAAAAAAAAAAAD///////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAP///wAAAAAAAAAAAAAAAAAA////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAD///8AAAAAAAAAAAAAAAAAAP///////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAP///////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAD///////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAA////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAP///////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAD///////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAA////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAP///////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/\n//////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////\n////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////\n/////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////\n//////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////\n////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////\n/////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////\n//////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////\n////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////\n/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////\n//////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////\n////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////\n/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////\n//////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////\n////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////\n//////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////\n////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////////\n/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////8A\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////AAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////wAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////8AAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////AAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////////////AAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////wAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////////8AAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAAAAAAAAAAAAAAAP////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAAAA//8AAAAAAAD/////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA\nAP//AAAAAAAA/////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/\n/wAAAAAAAP////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8A\nAAAAAAD/////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAA\nAAAA/////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAA\nAP////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAD/\n////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAA////\n//////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAD/////\n////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA////////\n/////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAP//////////\n//////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAD/////////////\n////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA////////////////\n/////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////wAAAAAAAP//////////////////\n//////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////8AAAAAAAD/////////////////////\n////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////AAAAAAAA////////////////////////\n//////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAD//////////////wAAAAAAAAAA////////////////////////\n////////////////////////AAAAAAAAAAAAAAAAAAAAAAAA//////////////8AAAAAAAAAAP//////////////////////////\n/////////////////////wAAAAAAAAAAAAAAAAAAAAAAAP//////////////AAAAAAAAAAD/////////////////////////////\n//////////////////8AAAAAAAAAAAAAAAAAAAAAAAD//////////////wAAAAAAAAAA////////////////////////////////\n////////////////AAAAAAAAAAAAAAAAAAAAAAAA//////////////8AAAAAAAAAAP//////////////////////////////////\n/////////////wAAAAAAAAAAAAAAAAAAAAAAAP//////////////AAAAAAAAAAD/////////////////////////////////////\n//////////8AAAAAAAAAAAAAAAAAAAAAAAD//////////////wAAAAAAAAAA////////////////////////////////////////\n////////AAAAAAAAAAAAAAAAAAAAAAAA//////////////8AAAAAAAAAAP//////////////////////////////////////////\n/////wAAAAAAAAAAAAAAAAAAAAAA//////////////8AAAAAAAAAAAAA////////////////////////////////////////////\n//8AAAAAAAAAAAAAAAAAAAAAAP//////////////AAAAAAAAAAAAAP//////////////////////////////////////////////\nAAAAAAAAAAAAAAAAAAAAAAD//////////////wAAAAAAAAAAAAD//////////////////////////////////////////////wAA\nAAAAAAAAAAAAAAAAAAAA//////////////8AAAAAAAAAAAAA//////////////////////////////////////////////8AAAAA\nAAAAAAAAAAAAAAAAAP//////////////AAAAAAAAAAAAAP//////////////////////////////////////////////AAAAAAAA\nAAAAAAAAAAAAAAD//////////////wAAAAAAAAAAAAD//////////////////////////////////////////////wAAAAAAAAAA\nAAAAAAAAAAAA//////////////8AAAAAAAAAAAAA//////////////////////////////////////////////8AAAAAAAAAAAAA\nAAAAAAAAAP//////////////AAAAAAAAAAAAAP////////////////////////////////////////////////////////8AAAAA\nAAAA/////////////////wAAAAAAAAAAAAD/////////////////////////////////////////////////////////AAAAAAAA\nAP////////////////8AAAAAAAAAAAAA/////////////////////////////////////////////////////////wAAAAAAAAD/\n////////////////AAAAAAAAAAAAAP////////////////////////////////////////////////////////8AAAAAAAAA////\n/////////////wAAAAAAAAAAAAD/////////////////////////////////////////////////////////AAAAAAAAAP//////\n//////////8AAAAAAAAAAAAA/////////////////////////////////////////////////////////wAAAAAAAAD/////////\n////////AAAAAAAAAAAAAP////////////////////////////////////////////////////////8AAAAAAAAA////////////\n/////wAAAAAAAAAAAAD/////////////////////////////////////////////////////////AAAAAAAAAP//////////////\n//8AAAAAAAAAAAAA//////////////////////////////////////////////////////////8AAAAAAP//////////////////\nAAAAAAAAAAAAAP//////////////////////////////////////////////////////////AAAAAAD//////////////////wAA\nAAAAAAAAAAD//////////////////////////////////////////////////////////wAAAAAA//////////////////8AAAAA\nAAAAAAAA//////////////////////////////////////////////////////////8AAAAAAP//////////////////AAAAAAAA\nAAAAAP//////////////////////////////////////////////////////////AAAAAAD//////////////////wAAAAAAAAAA\nAAD//////////////////////////////////////////////////////////wAAAAAA//////////////////8AAAAAAAAAAAAA\n//////////////////////////////////////////////////////////8AAAAAAP//////////////////AAAAAAAAAAAAAP//\n////////////////////////////////////////////////////////AAAAAAD//////////////////wAAAAAAAAAAAAD/////\n//////////////////////////////////////////////////////8AAAAA//////////////////8AAAD//wAAAAAAAAAA////\n////////////////////////////////////////////////////AAAAAP//////////////////AAAA//8AAAAAAAAAAP//////\n/////////////////////////////////////////////////wAAAAD//////////////////wAAAP//AAAAAAAAAAD/////////\n//////////////////////////////////////////////8AAAAA//////////////////8AAAD//wAAAAAAAAAA////////////\n////////////////////////////////////////////AAAAAP//////////////////AAAA//8AAAAAAAAAAP//////////////\n/////////////////////////////////////////wAAAAD//////////////////wAAAP//AAAAAAAAAAD/////////////////\n//////////////////////////////////////8AAAAA//////////////////8AAAD//wAAAAAAAAAA////////////////////\n////////////////////////////////////AAAAAP//////////////////AAAA//8AAAAAAAAAAP//////////////////////\n/////////////////////////////////////////////////////////////////wAAAAAAAAD/////////////////////////\n//////////////////////////////////////////////////////////////8AAAAAAAAA////////////////////////////\n////////////////////////////////////////////////////////////AAAAAAAAAP//////////////////////////////\n/////////////////////////////////////////////////////////wAAAAAAAAD/////////////////////////////////\n//////////////////////////////////////////////////////8AAAAAAAAA////////////////////////////////////\n////////////////////////////////////////////////////AAAAAAAAAP//////////////////////////////////////\n/////////////////////////////////////////////////wAAAAAAAAD/////////////////////////////////////////\n//////////////////////////////////////////////8AAAAAAAAA////////////////////////////////////////////\n////////////////////////////////////////////AAAAAAAAAP//////////////////////////////////////////////\n/////////////////////////////////////////wAAAAAAAAD/////////////////////////////////////////////////\n//////////////////////////////////////8AAAAAAAAA////////////////////////////////////////////////////\n////////////////////////////////////AAAAAAAAAP//////////////////////////////////////////////////////\n/////////////////////////////////wAAAAAAAAD/////////////////////////////////////////////////////////\n//////////////////////////////8AAAAAAAAA////////////////////////////////////////////////////////////\n////////////////////////////AAAAAAAAAP//////////////////////////////////////////////////////////////\n/////////////////////////wAAAAAAAAD/////////////////////////////////////////////////////////////////\n//////////////////////8AAAAAAAD/////////////////////////////////////////////////////////////////////\n////////////////////AAAAAAAA////////////////////////////////////////////////////////////////////////\n/////////////////wAAAAAAAP//////////////////////////////////////////////////////////////////////////\n//////////////8AAAAAAAD/////////////////////////////////////////////////////////////////////////////\n////////////AAAAAAAA////////////////////////////////////////////////////////////////////////////////\n/////////wAAAAAAAP//////////////////////////////////////////////////////////////////////////////////\n//////8AAAAAAAD/////////////////////////////////////////////////////////////////////////////////////\n////AAAAAAAA////////////////////////////////////////////////////////////////////////////////////////\n/wAAAAAA//////////////////////////////////////////////////////////////////////////////////////////8A\nAAAAAP//////////////////////////////////////////////////////////////////////////////////////////AAAA\nAAD//////////////////////////////////////////////////////////////////////////////////////////wAAAAAA\n//////////////////////////////////////////////////////////////////////////////////////////8AAAAAAP//\n////////////////////////////////////////////////////////////////////////////////////////AAAAAAD/////\n/////////////////////////////////////////////////////////////////////////////////////wAAAAAA////////\n//////////////////////////////////////////////////////////////////////////////////8AAAAAAP//////////\n////////////'.replace(/\n/g, "");
let _voidMask35 = null;
const voidAt35 = (x, y) => { // 0=art that, 1=void den; ngoai rect goc = 1; noi suy song tuyen feather
  if (x < 0 || y < 0 || x >= 28032 || y >= 19584) return 1;
  if (!_voidMask35) { try { const bin = atob(VOID_MASK35_B64); _voidMask35 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) _voidMask35[i] = bin.charCodeAt(i); } catch { return 1; } }
  const fx = Math.max(0, Math.min(582.001, x / 48 - .5)), fy = Math.max(0, Math.min(406.001, y / 48 - .5));
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const bit = (xx, yy) => { const i = yy * 584 + xx; return (_voidMask35[i >> 3] >> (i & 7)) & 1; };
  return bit(x0, y0) * (1 - tx) * (1 - ty) + bit(x0 + 1, y0) * tx * (1 - ty)
    + bit(x0, y0 + 1) * (1 - tx) * ty + bit(x0 + 1, y0 + 1) * tx * ty; };
export { voidAt35 };
// dot79 coverage dilation: blur field o goc loi void bi pha loang (field~.25) nen alpha
// warp+blur khong bao gio dat 255, tile den lo thanh goc toi bot04/09/27/31. cov79 =
// max void35 tren vong ban kinh noise (60-300 world): alpha dat 255 tren toan bo tile den
// + dai dilate phia art, bien ngoai uon theo ban kinh noise thay vi thang truc tile.
const voidCov79 = (x, y, macro, fine) => {
  const r = 100 + macro * 160 + (fine - .5) * 80, ry = r * .5, dx = r * .72, dy = r * .36;
  return Math.max(voidAt35(x, y), voidAt35(x - r, y), voidAt35(x + r, y),
    voidAt35(x, y - ry), voidAt35(x, y + ry), voidAt35(x - dx, y - dy),
    voidAt35(x + dx, y - dy), voidAt35(x - dx, y + dy), voidAt35(x + dx, y + dy));
};
// luoi coverage 584x408 (48 world/o) tinh 1 lan khi mini tai, sample song tuyen khi bake
const sampleCov79 = (g, x, y) => {
  if (!g) return voidAt35(x, y);
  const fx = Math.min(583.001, Math.max(0, x / 48 - .5)), fy = Math.min(407.001, Math.max(0, y / 48 - .5));
  const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, i = iy * 584 + ix;
  return (g[i] * (1 - tx) + g[i + 1] * tx) * (1 - ty) + (g[i + 584] * (1 - tx) + g[i + 585] * tx) * ty;
};
const POI_LABEL = { arena: "Đấu trường", landmark: "Điểm nhấn", viewpoint: "Điểm ngắm", chest: "Rương", secret: "Bí mật" };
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
    this.nav = bakeRings(P.maps.jmo.c37, { expand: true, objects: (world.map && world.map.objs) || null }); // tường/vật lớn chặn như máy chủ
    this.hab = bakeHabitats(this.nav);
    this.bakeMs = Math.round(performance.now() - t0);
    this.cells = this.nav.cells;
    this.habCells = this.hab.cellsByHab;
    if (world.map && world.map.applyBk8)
      world.map.applyBk8(this.nav, (x, y) => frontierWalkable(x, y), (ax, ay, bx, by) => this.frontierPath(ax, ay, bx, by));
    this.decor = []; this.decorHash = new Map(); this.decorMeta = null; this.frontierDecor = new Map();
    this.particles = []; this.t = 0; this.spawnT = 0; this.bossT = Array(MONSTER_RINGS + 1).fill(0);
    this.groundChunks = new Map(); this.groundCache = this.groundChunks;
    this.habRgb = this.hab.meta.map((h) => { const d = (c) => { const g = (c[0] + c[1] + c[2]) / 3; return c.map((v) => Math.round(g + (v - g) * .98)); }; // dot31 giu bao hoa, het o-liu phang
      let mau = d(rgb(h.mau)), phu = d(rgb(h.mauPhu));
      // dot14 nuoc/sen/suong sau tu nhien: ha sang + day xanh lam, het xanh ngoc sang pastel (vanh 3)
      if (["nuoc","song","sen","ho-bang"].includes(h.hoaVan)) { mau = [mau[0]*.84|0, mau[1]*.94|0, Math.min(255,mau[2]*.90|0)]; phu = [phu[0]*.86|0, phu[1]*.95|0, phu[2]*.92|0]; } // dot28 bai song la bo co, khong nhuom ca bai thanh nuoc xanh ngoc
      else if (["suong","may","gio"].includes(h.hoaVan)) { mau = mau.map(v=>v*.80|0); phu = phu.map(v=>v*.88|0); }
      // dot30: phu qua sang (bun #b9d09b) tao dai tint doc o ranh bai vung4 -> keo phu ve mau, cap chenh sang
      { const lm=(mau[0]+mau[1]+mau[2])/3, lp=(phu[0]+phu[1]+phu[2])/3;
        if (lp-lm>44) { const k=(lp-lm-44)/(lp-lm)*.7; phu=phu.map((v,c)=>Math.round(v+(mau[c]-v)*k)); } }
      return { mau, phu }; });
    // dot27: tien tinh theo habitat, vong pixel khong goi TEX_CAT/includes moi pixel
    this._habTexId = this.hab.meta.map((h) => ["song", "sen"].includes(h.hoaVan) ? TEX_ID.grass : TEX_ID[TEX_CAT(h.hoaVan)] || 1); // dot28 bo song la co, khong phu texture nuoc len dat di duoc (da giac tint bac ha live)
    this._habWet = this.hab.meta.map((h) => ["nuoc","song","sen","ho-bang","suong","may","tuyet","tuyet-da","dinh-bang"].includes(h.hoaVan));
    this.poiHash = new Map();
    for (const q of this.hab.poi) { const k = Math.floor(q.x / 1024) + ":" + Math.floor(q.y / 1024); let a = this.poiHash.get(k); if (!a) this.poiHash.set(k, a = []); a.push(q); }
    this.lastPoiMsg = -99;
    this.minimap = this.makeMinimap();
    // dot28: minimap trong map goc dung anh mini goc (pho/ho/nha that), procedural chi ngoai map goc
    try { const _mini28 = new Image();
      _mini28.onload = () => { try {
        // dot29: lay mau mini goc 584x408 (48 world/px) de mau/alpha chunk hoi tu ve art goc
        // o bien map goc (seam ngang y=0 + tint 35% tren tile den la loi live dot28).
        const _oc = document.createElement("canvas"); _oc.width = 584; _oc.height = 408;
        const _og = _oc.getContext("2d"); _og.drawImage(_mini28, 0, 0, 584, 408);
        this._origMini = { w: 584, h: 408, d: _og.getImageData(0, 0, 584, 408).data };
        this._origVer = (this._origVer || 0) + 1; // dot116 version don dieu: mini tai sau co clone khong ha version, chunk thieu tint/inpaint duoc stale rebake
        // dot50 inpaint mini: loang mau art vao void (BFS nearest + blur) -> mau void khop art ke,
        // underlay alpha theo mask blur phu tile den de alpha chunk warp doi xung khong lo den.
        { const _W50 = 584, _H50 = 408, _src50 = this._origMini.d;
          const _fill50 = new Uint8ClampedArray(_src50), _known50 = new Uint8Array(_W50 * _H50);
          const _q50 = [];
          for (let _y = 0; _y < _H50; _y++) for (let _x = 0; _x < _W50; _x++) {
            const _i = _y * _W50 + _x;
            if (voidAt35((_x + .5) * 48, (_y + .5) * 48) < .5) { _known50[_i] = 1; _q50.push(_i); } }
          for (let _h = 0; _h < _q50.length; _h++) { const _i = _q50[_h], _x = _i % _W50, _y = (_i / _W50) | 0;
            for (const [_dx, _dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const _nx = _x + _dx, _ny = _y + _dy;
              if (_nx < 0 || _ny < 0 || _nx >= _W50 || _ny >= _H50) continue;
              const _j = _ny * _W50 + _nx; if (_known50[_j]) continue; _known50[_j] = 1; _q50.push(_j);
              for (let _c = 0; _c < 3; _c++) _fill50[_j * 4 + _c] = _fill50[_i * 4 + _c]; } }
          for (let _pass = 0; _pass < 6; _pass++) { const _prev = new Uint8ClampedArray(_fill50);
            for (let _y = 1; _y < _H50 - 1; _y++) for (let _x = 1; _x < _W50 - 1; _x++) {
              if (voidAt35((_x + .5) * 48, (_y + .5) * 48) < .5) continue;
              const _i = (_y * _W50 + _x) * 4;
              for (let _c = 0; _c < 3; _c++) _fill50[_i + _c] =
                (_prev[_i + _c] * 2 + _prev[_i - 4 + _c] + _prev[_i + 4 + _c] + _prev[_i - _W50 * 4 + _c] + _prev[_i + _W50 * 4 + _c]) / 6; } }
          this._origFill = { w: _W50, h: _H50, d: _fill50 };
          // underlay: RGB inpaint, alpha = mask void blur (dilate mem ra art ~2 cell)
          // dot78 alpha underlay theo field warp+blur nhu voidA53 cua chunk (mask thang
          // blur3 dot77 in contour song song bien void, bo san chunk van lo canh underlay):
          // cung noise macro/mid/fine + warp/blur9 nhu field25 -> bien uon, dai chuyen rong.
          const _cov79 = new Float32Array(_W50 * _H50); // dot79 luoi coverage goc void
          for (let _y = 0; _y < _H50; _y++) for (let _x = 0; _x < _W50; _x++) {
            const _wx = (_x + .5) * 48, _wy = (_y + .5) * 48;
            _cov79[_y * _W50 + _x] = voidCov79(_wx, _wy,
              valueNoise(_wx, _wy, 460, 230, 71), valueNoise(_wx, _wy, 52, 26, 131)); }
          this._cov79 = _cov79;
          const _mask50 = new Float32Array(_W50 * _H50);
          for (let _y = 0; _y < _H50; _y++) for (let _x = 0; _x < _W50; _x++) {
            const _wx78 = (_x + .5) * 48, _wy78 = (_y + .5) * 48;
            const _ma78 = valueNoise(_wx78, _wy78, 460, 230, 71), _mi78 = valueNoise(_wx78, _wy78, 165, 82, 97),
              _fi78 = valueNoise(_wx78, _wy78, 52, 26, 131);
            const _mix78 = voidAt35(_wx78 + (_ma78 - .5) * 400 + (_fi78 - .5) * 200,
              _wy78 + (_mi78 - .5) * 200 + (_fi78 - .5) * 100) * .65 + voidAt35(_wx78, _wy78) * .35;
            const _bx78 = _wx78 + (_ma78 - .5) * 560 + (_fi78 - .5) * 220,
              _by78 = _wy78 + (_mi78 - .5) * 280 + (_fi78 - .5) * 110;
            let _bv78 = 0;
            for (const [_ox78, _oy78, _w78] of [[0,0,2],[-288,0,1],[288,0,1],[0,-144,1],[0,144,1],[-144,-72,1],[144,-72,1],[-144,72,1],[144,72,1]])
              _bv78 += voidAt35(_bx78 + _ox78, _by78 + _oy78) * _w78;
            _mask50[_y * _W50 + _x] = Math.max(_mix78 * .20 + (_bv78 / 10) * .80,
              sstep(.40, .56, voidAt35(_wx78, _wy78)) * .5,
              sstep(.25, .60, _cov79[_y * _W50 + _x]) * .55); } // dot79 underlay dac tren tile den + dilate noise } // dot78 san coverage hep trong void chong lo tile den khi warp co (sau78a); feather coverage rong sau78j gay dai ngang bot28, da bo
          const _uc50 = document.createElement("canvas"); _uc50.width = _W50; _uc50.height = _H50;
          const _ug50 = _uc50.getContext("2d"), _ui50 = _ug50.createImageData(_W50, _H50);
          for (let _i = 0; _i < _W50 * _H50; _i++) {
            for (let _c = 0; _c < 3; _c++) _ui50.data[_i * 4 + _c] = _fill50[_i * 4 + _c] * .45 + [88, 87, 50][_c] * .55; // dot77 underlay tong co goc la chinh (inpaint toi/olive lo qua feather = contour bot09/28 sau77m)
            _ui50.data[_i * 4 + 3] = Math.round(255 * sstep(.06, .50, _mask50[_i])); } // dot78 alpha underlay dac trong void, feather uon noise phia art (grain clone ve de len o drawGround)
          _ug50.putImageData(_ui50, 0, 0); this._voidUnder = _uc50; }
        // dot49 khong clear-all khi mini tai (trong/placeholder toan khung): _origVer stale rebake tung chunk 1/8 khung
        if (this.world.map) { this.world.map.miniImg = _mini28; // dot29 underlay mini thay tile den hinh thoi (drawBg da co code, chua ai gan)
          this.world.map.bk8OrigAt = (x, y) => this._origAt(x, y);
          this.world.map._objCacheRect = null; this.world.map._objCache = null; } // dot30 mini ve sau objectsIn: xoa cache de loc vat tren duong nau
        // dot30 decor dat truoc khi mini ve chua ne duong nau -> loc lai trong map goc
        if (this.decor && this.decor.length) { const _keep30=[];
          for (const d of this.decor) { const oc=(d.x>=0&&d.y>=0&&d.x<28032&&d.y<19584)?this._origAt(d.x,d.y):null;
            if (oc && oc[0]>72 && oc[0]-oc[1]>4 && oc[1]-oc[2]>20) continue; _keep30.push(d); }
          if (_keep30.length!==this.decor.length) { this.decor=_keep30; this.decorHash=new Map();
            for (const d of this.decor) { const k=Math.floor(d.x/256)+"_"+Math.floor(d.y/256);
              if(!this.decorHash.has(k))this.decorHash.set(k,[]); this.decorHash.get(k).push(d); }
            this._visDecor=null; } }
        // minimap: chi phu mini o pixel co art (lum>~14), pixel den void khong de procedural
        const _mc = document.createElement("canvas"); _mc.width = 584; _mc.height = 408;
        const _mg = _mc.getContext("2d"); _mg.drawImage(_mini28, 0, 0, 584, 408);
        const _mi = _mg.getImageData(0, 0, 584, 408), _md = _mi.data;
        for (let _y29 = 0; _y29 < 408; _y29++) for (let _x29 = 0; _x29 < 584; _x29++) {
          const k = (_y29 * 584 + _x29) * 4, _lum = (_md[k] + _md[k + 1] + _md[k + 2]) / 3;
          const _edge29 = Math.min(_x29, _y29, 583 - _x29, 407 - _y29);
          _md[k + 3] = Math.round(255 * (1 - voidAt35((_x29 + .5) * 48, (_y29 + .5) * 48)) * sstep(0, 7, _edge29)); } // dot35 minimap chi phu mini o art that (mask), void de procedural
        _mg.putImageData(_mi, 0, 0);
        const g28 = this.minimap.getContext("2d"), k28 = this.minimapScale;
        g28.save(); g28.globalAlpha = .94;
        g28.drawImage(_mc, (0 - this.nav.ox) * k28, (0 - this.nav.oy) * k28,
          (this.nav.orig?.w || 28032) * k28, (this.nav.orig?.h || 19584) * k28);
        g28.restore(); this.minimap._miniVer = 1; } catch {} };
      _mini28.src = "assets/web/map/full/37/mini.jpg"; } catch {}
    // khám phá: minimap phủ sương, đi tới đâu mở tới đó; bí mật/rương không hiện trước
    this.explored = new Set(); this.discovered = new Set(); this.opened = new Set(); this.poiMsgAt = new Map();
    this.loadExplore();
    // dot25: hash vat lon trong thanh de landingPoint tranh diem nam duoi sprite nha/tuong
    // (nav thong thoang nhung mat thay dung tren mai/bo tuong trang vien).
    this._bigObjHash = new Map();
    for (const o of (world.map && world.map.objs) || []) {
      if (!o || o.w < 140 || !this.inCity(o.ax, o.ay)) continue;
      const k = Math.floor(o.x / 256) + "_" + Math.floor(o.y / 256);
      if (!this._bigObjHash.has(k)) this._bigObjHash.set(k, []);
      this._bigObjHash.get(k).push(o); }
    this.reveal(world.player.x, world.player.y, true);
    this.loadDecor(); this.loadGroundTex();
    this._strip55Build(); // dot55A nap tile nguon strip som, dung canvas 1 lan
    this._congDongKit55({ x: 13900, y: 10850 }, 3400, 2050); // dot55-B tai tile kit cong Dong som, vao khung la co
    // dot103 preload kit Bac/Tay hoan idle: live102 tai 510/1895, preload ngay
    // tranh bang thong voi tai-truoc/sprite tuong -> kit tam olive + pop-in.
    const _pre103 = () => { this._kitCong102({ x: 17625, y: 6198 }, 3100, 2300);
      setTimeout(() => this._kitCong102({ x: 10279, y: 7240 }, 3100, 2300), 2500); };
    if (window.requestIdleCallback) requestIdleCallback(_pre103, { timeout: 9000 });
    else setTimeout(_pre103, 6000);
    this.metaByRing = Array.from({ length: TOTAL_RINGS + 1 }, (_, r) => this.hab.meta.filter((H) => H.ring === r));
    // Chỉ thủ lĩnh vùng người chơi đang đứng mới tồn tại (đợt4: spawn cả 10 boss từ đầu làm
    // bộ đếm toàn cục ở Bồng Lai hiện 10 quái); đổi vùng thì dọn quái/boss vùng cũ.
    this._lastRing = this.ring(world.player.x, world.player.y);
    if (this._lastRing >= 1 && this._lastRing <= MONSTER_RINGS) this.spawnBoss(this._lastRing);
    this.fill();
  }
  cellXY(i) { return [this.nav.ox + ((i % this.nav.gw) + .5) * this.nav.cw, this.nav.oy + (((i / this.nav.gw) | 0) + .5) * this.nav.ch]; }
  ring(x, y) { return ringAt(this.nav, x, y); }
  inFinite(x, y) { return x >= this.nav.ox && y >= this.nav.oy && x < this.nav.ox + this.nav.w && y < this.nav.oy + this.nav.h; }
  inCity(x, y) { const C = this.nav.city; return !!(C && x >= C.x0 && x <= C.x1 && y >= C.y0 && y <= C.y1); }
  // dot29: mau art goc tai (x,y) kep trong rect map goc (ngoai bien lay mau mep -> keo dai lien mach)
  _origAt(x, y) { const m = this._origMini; if (!m) return null;
    // dot29 noi suy song tuyen 48 world/px: lay mau nearest tao soc doc 48px o bien bac
    const fx = Math.max(0, Math.min(m.w - 1.001, x / 48)), fy = Math.max(0, Math.min(m.h - 1.001, y / 48));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, out = [0, 0, 0];
    for (let c = 0; c < 3; c++) { const v = (xx, yy) => m.d[(yy * m.w + xx) * 4 + c];
      out[c] = v(x0, y0) * (1 - tx) * (1 - ty) + v(x0 + 1, y0) * tx * (1 - ty) +
        v(x0, y0 + 1) * (1 - tx) * ty + v(x0 + 1, y0 + 1) * tx * ty; }
    return out; }
  _fillAt(x, y) { const m = this._origFill; if (!m) return this._origAt(x, y);
    const fx = Math.max(0, Math.min(m.w - 1.001, x / 48)), fy = Math.max(0, Math.min(m.h - 1.001, y / 48));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, out = [0, 0, 0];
    for (let c = 0; c < 3; c++) { const v = (xx, yy) => m.d[(yy * m.w + xx) * 4 + c];
      out[c] = v(x0, y0) * (1 - tx) * (1 - ty) + v(x0 + 1, y0) * tx * (1 - ty) +
        v(x0, y0 + 1) * (1 - tx) * ty + v(x0 + 1, y0 + 1) * tx * ty; }
    return [out[0] * .72 + 128 * .28, out[1] * .72 + 106 * .28, out[2] * .72 + 66 * .28]; } // dot76 kep am nhu dot75 (inpaint thuan toi xanh -20)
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
    // Luôn trả điểm cho đủ 10 vành quái: đấu trường bãi boss -> đấu trường bất kỳ trong vành
    // -> tâm bãi boss -> trọng tâm ô vành (snap walkable). Thiếu bãi boss không còn mất chấm boss.
    this._bossArenas = this._bossArenas || {};
    if (this._bossArenas[r]) return this._bossArenas[r];
    const R = RINGS[r - 1]; let out = null;
    const H = this.hab.meta.find((h) => h.ring === r && h.mon === R.boss);
    const a = H && (H.poi || []).find((q) => q.type === "arena");
    if (a) out = { x: a.x, y: a.y, ten: H.ten, ring: r, region: R.region };
    if (!out) { // đấu trường gần tâm bãi boss nhất trong cùng vành
      const c = H ? this.hab.centers[H.global] : null; let bd = Infinity;
      for (const h2 of this.hab.meta) { if (h2.ring !== r) continue;
        const q = (h2.poi || []).find((z) => z.type === "arena"); if (!q) continue;
        const d = c ? Math.hypot(q.x - c[0], (q.y - c[1]) * 2) : 0;
        if (d < bd) { bd = d; out = { x: q.x, y: q.y, ten: h2.ten, ring: r, region: R.region }; } }
    }
    if (!out && H && this.hab.centers[H.global]) {
      const c = this.hab.centers[H.global], sn = this.nearestWalkable(c[0], c[1]);
      out = { x: sn.x, y: sn.y, ten: H.ten, ring: r, region: R.region };
    }
    if (!out) {
      const cells = this.cells[r] || []; let x = 15661, y = 9985;
      if (cells.length) { let sx = 0, sy = 0; const step = Math.max(1, Math.floor(cells.length / 2000));
        for (let k = 0; k < cells.length; k += step) { const [px, py] = this.cellXY(cells[k]); sx += px; sy += py; }
        const cnt = Math.ceil(cells.length / step); x = sx / cnt; y = sy / cnt; }
      const sn = this.nearestWalkable(x, y);
      out = { x: sn.x, y: sn.y, ten: R.region, ring: r, region: R.region };
    }
    this._bossArenas[r] = out;
    return out;
  }
  minimapPoints() {
    const now = performance.now();
    if (this._mmPts && now - this._mmPtsT < 500) return this._mmPts;
    const out = [], bossAt = new Set();
    for (let r = 1; r <= MONSTER_RINGS; r++) { const a = this.bossArena(r); // đủ 10 boss, không thiếu vùng
      bossAt.add(Math.round(a.x) + ":" + Math.round(a.y));
      out.push({ x: a.x, y: a.y, c: "#ff7043", r: 3, boss: true, ring: r, region: RINGS[r - 1].region,
        ten: `♛ Vành ${r}`, tenDay: `♛ Thủ lĩnh ${RINGS[r - 1].region} · ${a.ten}` }); }
    const icons = { arena: "#ff5040", landmark: "#ffd94e", viewpoint: "#7fd4ff", chest: "#ffb000", secret: "#d98aff" };
    for (const p of this.hab.poi) if (this.discovered.has(this.poiId(p)) && !bossAt.has(Math.round(p.x) + ":" + Math.round(p.y)))
      out.push({ x: p.x, y: p.y, c: icons[p.type], r: p.type === "arena" ? 3 : 2, type: p.type, ring: p.ring,
        ten: POI_LABEL[p.type] || null, tenDay: p.ten }); // POI đã khám phá: nhãn ngắn + tên đầy đủ
    this._mmPts = out; this._mmPtsT = now;
    return out;
  }
  // Thông tin vùng tại điểm: {ring, region, habitat, diaHinh, cap}. Ô chặn -> theo ô đi được gần nhất.
  zoneInfo(x, y) {
    if (!this.inFinite(x, y)) { const c = frontierAt(x, y);
      return { ring: TOTAL_RINGS, region: RINGS[TOTAL_RINGS - 1].region, habitat: -1, diaHinh: c.diaHinh, cap: 0 }; }
    let i = cellOf(this.nav, x, y);
    if (i >= 0 && !this.nav.walk[i]) { const sn = this.nearestWalkable(x, y); x = sn.x; y = sn.y; i = cellOf(this.nav, x, y); }
    if (i < 0) return this.zoneInfo(x, y);
    if (this.nav.safe[i] || this.nav.ring[i] === 0)
      return { ring: 0, region: "Biện Kinh", habitat: -1, diaHinh: "Thành Biện Kinh", cap: 0 };
    const ring = this.nav.ring[i] >= 1 && this.nav.ring[i] <= TOTAL_RINGS ? this.nav.ring[i] : TOTAL_RINGS;
    const hi = this.hab.habitat[i];
    if (ring === TOTAL_RINGS)
      return { ring, region: RINGS[ring - 1].region, habitat: -1, diaHinh: "Bồng Lai Tiên Đảo · sương bí ẩn", cap: 0 };
    if (hi >= 0) { const H = this.hab.meta[hi];
      return { ring, region: RINGS[ring - 1].region, habitat: hi, diaHinh: H.diaHinh,
        cap: capQuaiTai(this.nav, x, y, H.idx, (HABITATS[ring - 1] || []).length, false, H),
        capLo: H.levelLo, capHi: H.levelHi, bossCap: RINGS[ring - 1].hi }; }
    return { ring, region: RINGS[ring - 1].region, habitat: -1, diaHinh: RINGS[ring - 1].region,
      cap: capCapGanThanh(this.nav, x, y) };
  }
  // Điểm dịch chuyển: về thành (khóa CITY_TELEPORT.id) + 11 vành + đấu trường thủ lĩnh 1-10
  // (entry loai:"boss" để menu Sứ giả dùng điểm đáp an toàn này, không đáp đè điểm spawn boss).
  // Điểm đáp cách đấu trường >= 900 (iso), cùng vành, không bao giờ trùng điểm boss.
  teleportPoints() {
    if (this._teleport) return this._teleport.map((q) => ({ ...q }));
    const citySn = this.nearestWalkable(CITY_TELEPORT.x, CITY_TELEPORT.y);
    const out = [{ ...CITY_TELEPORT, x: citySn.x, y: citySn.y }];
    for (let r = 1; r <= MONSTER_RINGS; r++) {
      const a = this.bossArena(r); let land = null;
      outer: for (const rad of [950, 1250, 1600, 2200, 3000, 4200])
        for (let k = 0; k < 24; k++) { const ang = k / 24 * Math.PI * 2 + r;
          const sn = this.landingPoint(a.x + Math.cos(ang) * rad, a.y + Math.sin(ang) * rad / 2); // dot25 dap thong thoang, khong bo tuong/bo nuoc
          if (Math.hypot(sn.x - a.x, (sn.y - a.y) * 2) >= 900 && this.clearAt(sn.x, sn.y) >= 7 && this.zoneInfo(sn.x, sn.y).ring === r) { land = sn; break outer; } }
      if (!land) { // dự phòng cuối: điểm đi được xa đấu trường nhất trong vành, vẫn không đáp đè boss
        let bd = -1; const cells = this.cells[r] || [], step = Math.max(1, Math.floor(cells.length / 4000));
        for (let k = 0; k < cells.length; k += step) { const [px, py] = this.cellXY(cells[k]);
          const d = Math.hypot(px - a.x, (py - a.y) * 2); if (d > bd) { bd = d; land = { x: px, y: py }; } }
      }
      out.push({ ring: r, region: RINGS[r - 1].region, x: land.x, y: land.y,
        ten: `${RINGS[r - 1].region} · ${a.ten}`, bossX: a.x, bossY: a.y });
      out.push({ ring: r, region: RINGS[r - 1].region, x: land.x, y: land.y, loai: "boss", boss: true,
        ten: `Đấu trường thủ lĩnh ${RINGS[r - 1].region} · ${a.ten}`, bossX: a.x, bossY: a.y });
    }
    let fog = null;
    const cells11 = this.cells[TOTAL_RINGS] || [];
    if (cells11.length) { let sx = 0, sy = 0; const step = Math.max(1, Math.floor(cells11.length / 3000)); let cnt = 0;
      for (let k = 0; k < cells11.length; k += step) { const [px, py] = this.cellXY(cells11[k]); sx += px; sy += py; cnt++; }
      let bd = Infinity;
      for (let k = 0; k < cells11.length; k += step) { const [px, py] = this.cellXY(cells11[k]);
        const d = Math.hypot(px - sx / cnt, (py - sy / cnt) * 2); if (d < bd) { bd = d; fog = { x: px, y: py }; } } }
    if (!fog) fog = this.nearestWalkable(this.nav.ox - 900, this.nav.oy + this.nav.h / 2);
    out.push({ ring: TOTAL_RINGS, region: RINGS[TOTAL_RINGS - 1].region, x: fog.x, y: fog.y,
      ten: "Bồng Lai Tiên Đảo · sương bí ẩn", bossX: null, bossY: null });
    this._teleport = out;
    return out.map((q) => ({ ...q }));
  }
  // dot25: do thong thoang quanh diem (so o di duoc trong 3x3) + co nam tren doan
  // tuong trang vien (loi khoet qua tuong, sprite tuong van ve) hay khong.
  clearAt(x, y) {
    const { nav } = this; let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const i = cellOf(nav, x + dx * nav.cw, y + dy * nav.ch);
      if (i >= 0 && nav.walk[i]) n++; }
    return n;
  }
  onManorWall(x, y) {
    for (const m of this.nav.manors || []) {
      const ax = m.yard[0], ay = m.yard[1] * 2, bx = m.street[0], by = m.street[1] * 2;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const t = ((x - ax) * dx + (y * 2 - ay) * dy) / L2;
      if (t > .18 && t < .82 && Math.hypot(x - (ax + dx * t), y * 2 - (ay + dy * t)) < 92) return true; }
    return false;
  }
  // Diem co nam trong bbox sprite nha/tuong lon, phia sau chan vat (mat thay tren mai) khong.
  underSprite(x, y) {
    if (!this._bigObjHash || !this.inCity(x, y)) return false;
    for (let gy = Math.floor((y - 560) / 256); gy <= Math.floor(y / 256); gy++)
      for (let gx = Math.floor((x - 560) / 256); gx <= Math.floor(x / 256); gx++)
        for (const o of this._bigObjHash.get(gx + "_" + gy) || [])
          if (x > o.x + 14 && x < o.x + o.w - 14 && y > o.y + 10 && y < Math.min(o.y + o.h, o.ay - 6)) return true;
    return false;
  }
  // Diem dap an toan: di duoc + thong thoang (clear>=7) + khong tren bo tuong trang vien/mai nha.
  // Dich da tot thi giu nguyen; khong thi quet vong tim o tot gan nhat (fallback o di duoc gan nhat).
  landingPoint(x, y) {
    const { nav } = this, i0 = cellOf(nav, x, y);
    const good = (px, py) => { const i = cellOf(nav, px, py);
      return i >= 0 && nav.walk[i] && this.clearAt(px, py) >= 7 && !this.onManorWall(px, py) && !this.underSprite(px, py); };
    if (good(x, y)) return { x, y };
    if (i0 >= 0) {
      const cx = Math.floor((x - nav.ox) / nav.cw), cy = Math.floor((y - nav.oy) / nav.ch);
      let fallback = null;
      for (let r = 1; r <= 90; r++) {
        let best = null, bd = Infinity;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const X = cx + dx, Y = cy + dy;
          if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh) continue;
          const j = Y * nav.gw + X; if (!nav.walk[j]) continue;
          const [px, py] = this.cellXY(j), d = dx * dx + dy * dy;
          if (!fallback) fallback = { x: px, y: py };
          if (d < bd && good(px, py)) { bd = d; best = { x: px, y: py }; }
        }
        if (best) return best;
        if (r > 14 && fallback) return fallback; // vung hep (cong/hanh lang): khong day ra xa dich
      }
      if (fallback) return fallback;
    }
    return this.nearestWalkable(x, y);
  }
  // Ô đi được gần nhất (iso: dy nhân 2). Trong biên: quét vòng ô; ngoài biên: xoắn ốc frontier.
  nearestWalkable(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 15661, y: 9985 };
    const { nav } = this, i0 = cellOf(nav, x, y);
    if (i0 >= 0 && nav.walk[i0]) return { x, y };
    if (i0 < 0 && frontierWalkable(x, y)) return { x, y };
    const dxOut = Math.max(nav.ox - x, x - (nav.ox + nav.w), 0), dyOut = Math.max(nav.oy - y, y - (nav.oy + nav.h), 0);
    if (i0 >= 0 || Math.hypot(dxOut, dyOut * 2) <= 1400) {
      const cx = Math.floor((x - nav.ox) / nav.cw), cy = Math.floor((y - nav.oy) / nav.ch);
      const maxR = 340 + Math.ceil(Math.max(dxOut / nav.cw, dyOut / nav.ch));
      for (let r = 1; r <= maxR; r++) {
        let best = null, bd = Infinity;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const X = cx + dx, Y = cy + dy;
          if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh) continue;
          const j = Y * nav.gw + X; if (!nav.walk[j]) continue;
          const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = j; }
        }
        if (best != null) { const [px, py] = this.cellXY(best); return { x: px, y: py }; }
      }
    } else {
      for (let rad = 48; rad <= 3200; rad *= 1.3) {
        const steps = Math.max(16, Math.floor(rad / 36));
        for (let k = 0; k < steps; k++) { const ang = k / steps * Math.PI * 2;
          const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad / 2;
          if (frontierWalkable(px, py)) return { x: px, y: py }; }
      }
    }
    return { x: 15661, y: 9985 };
  }
  worldLabels() { return this._worldLabels || []; }
  msg(s) { try { this.P.hud.msg(s); } catch {} }
  // ---------- minimap ----------
  makeMinimap() {
    const { nav, hab } = this;
    const W = 1500, Hh = Math.round(W * nav.h / nav.w);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = Hh;
    const g = cv.getContext("2d"), img = g.createImageData(W, Hh), d = img.data;
    // Minimap dùng ĐÚNG bảng màu nền thật (habRgb mau/phu + obstacle/trail của groundChunk),
    // chỉ nhuốm nhẹ màu vành 12% để đọc vùng; không còn lệch tông so với đất đang đứng.
    const desat = (c) => { const m = (c[0] + c[1] + c[2]) / 3; return c.map((v) => Math.round(m + (v - m) * .62)); };
    const ringRgb = RINGS.map((R) => desat(rgb(R.color)));
    const OBS = { 1: [66, 94, 56], 2: [120, 110, 96], 3: [48, 104, 130] }; // dot6 rừng/đá/nước sáng như groundChunk
    // dot7: truong mau bai lan huu co (diffusion) xuyen vung map goc khong co habitat:
    // mau quanh thanh la mau bai keo dai theo huong that, KHONG con lop dong que trong bbox
    // tao hinh chu nhat. O trong duoc lap bang trung binh lang gieng lap lai (Laplace).
    const FB = 24, fW = Math.ceil(nav.gw / FB), fH = Math.ceil(nav.gh / FB);
    const fCol = new Float32Array(fW * fH * 3), fWgt = new Float32Array(fW * fH);
    for (let gy = 0; gy < nav.gh; gy++) { const fy = Math.min(fH - 1, (gy / FB) | 0);
      for (let gx = 0; gx < nav.gw; gx++) { const i = gy * nav.gw + gx, hj = hab.habitat[i];
        if (hj < 0 || !nav.walk[i]) continue;
        const fx = Math.min(fW - 1, (gx / FB) | 0), o = (fy * fW + fx) * 3, H = this.habRgb[hj];
        fCol[o] += (H.mau[0] + H.phu[0]) / 2; fCol[o + 1] += (H.mau[1] + H.phu[1]) / 2;
        fCol[o + 2] += (H.mau[2] + H.phu[2]) / 2; fWgt[fy * fW + fx]++; } }
    for (let k = 0; k < fW * fH; k++) if (fWgt[k] > 0) {
      fCol[k * 3] /= fWgt[k]; fCol[k * 3 + 1] /= fWgt[k]; fCol[k * 3 + 2] /= fWgt[k]; }
    const fKnown = new Uint8Array(fW * fH);
    for (let k = 0; k < fW * fH; k++) fKnown[k] = fWgt[k] >= 24 ? 1 : 0;
    for (let it = 0; it < 160; it++) { let filled = 0;
      for (let fy = 0; fy < fH; fy++) for (let fx = 0; fx < fW; fx++) { const k = fy * fW + fx;
        if (fKnown[k] && it > 0) continue;
        let r = 0, g = 0, b = 0, n = 0;
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]) {
          const x2 = fx + dx, y2 = fy + dy; if (x2 < 0 || y2 < 0 || x2 >= fW || y2 >= fH) continue;
          const k2 = y2 * fW + x2; if (!fWgt[k2]) continue;
          r += fCol[k2 * 3]; g += fCol[k2 * 3 + 1]; b += fCol[k2 * 3 + 2]; n++; }
        if (!n) continue;
        if (!fKnown[k]) { fCol[k * 3] = r / n; fCol[k * 3 + 1] = g / n; fCol[k * 3 + 2] = b / n; fWgt[k] = 1; filled++; }
        else if (it === 0) { /* o biet giu nguyen mau bai that */ } }
      if (!filled) break; }
    const fieldAt = (wx, wy) => {
      const gx = Math.min(fW - 1.001, Math.max(0, (wx - nav.ox) / nav.cw / FB - .5));
      const gy = Math.min(fH - 1.001, Math.max(0, (wy - nav.oy) / nav.ch / FB - .5));
      const ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
      const ix1 = Math.min(fW - 1, ix + 1), iy1 = Math.min(fH - 1, iy + 1);
      const c = (x, y, ch) => fCol[(y * fW + x) * 3 + ch];
      return [0, 1, 2].map((ch) => lerp(lerp(c(ix, iy, ch), c(ix1, iy, ch), fx),
                                         lerp(c(ix, iy1, ch), c(ix1, iy1, ch), fx), fy)); };
    const nW = Math.ceil(W / 8) + 2, nH = Math.ceil(Hh / 8) + 2, nGrid = new Float32Array(nW * nH);
    for (let gy = 0; gy < nH; gy++) for (let gx = 0; gx < nW; gx++) nGrid[gy * nW + gx] = hash2(gx, gy, 71);
    for (let py = 0; py < Hh; py++) {
      const wy = nav.oy + (py + .5) / Hh * nav.h;
      const ngy = py / 8, iy = Math.floor(ngy), fy = ngy - iy;
      for (let px = 0; px < W; px++) {
        const wx = nav.ox + (px + .5) / W * nav.w, o = (py * W + px) * 4;
        const ngx = px / 8, ix = Math.floor(ngx), fx = ngx - ix;
        const nz = lerp(lerp(nGrid[iy * nW + ix], nGrid[iy * nW + ix + 1], fx),
                        lerp(nGrid[(iy + 1) * nW + ix], nGrid[(iy + 1) * nW + ix + 1], fx), fy);
        const i = cellOf(nav, wx, wy);
        const inCity28 = nav.city && wx >= nav.city.x0 && wx <= nav.city.x1 && wy >= nav.city.y0 && wy <= nav.city.y1; // dot28 minimap thanh: pho/ho/nha ro, khong xanh co
        let R = 16, G = 32, B = 42;
        if (i >= 0 && nav.walk[i]) {
          if (nav.safe[i]) { R = 186; G = 166; B = 122; } // dot28 duong da thanh sang ro tren minimap
          else if (hab.habitat[i] >= 0) {
            const H = this.habRgb[hab.habitat[i]], t = .18 + nz * .54; // dot27 hoa tiet minimap ro hon, het phang nhat
            R = lerp(H.mau[0], H.phu[0], t); G = lerp(H.mau[1], H.phu[1], t); B = lerp(H.mau[2], H.phu[2], t);
            { const _m27 = (R + G + B) / 3; R = _m27 + (R - _m27) * .85; G = _m27 + (G - _m27) * .85; B = _m27 + (B - _m27) * .85; } // dot27 giam xanh gat minimap
            const rc = ringRgb[nav.ring[i] - 1];
            if (rc) { R = lerp(R, rc[0], .12); G = lerp(G, rc[1], .12); B = lerp(B, rc[2], .12); }
          } else if (nav.ring[i] === TOTAL_RINGS) { const b = .92 + nz * .14; R = 168 * b; G = 196 * b; B = 188 * b; }
          else if (inCity28) { const b = .86 + nz * .22; R = 142 * b; G = 132 * b; B = 96 * b; } // dot28 dat trong thanh: dat nau, khong diffusion xanh
          else { const fc = fieldAt(wx, wy), b = .70 + nz * .42, rc2 = ringRgb[nav.ring[i] - 1]; // dot27 toi hon, het nhat diffusion quanh thanh
            R = lerp(fc[0] * b, rc2 ? rc2[0] : 118, .28); G = lerp(fc[1] * b, rc2 ? rc2[1] : 140, .28); B = lerp(fc[2] * b, rc2 ? rc2[2] : 84, .28); }
          if (hab.trailMask[i] || nav.trail[i] || nav.connectorMask?.[i]) {
            const _ta28 = inCity28 ? .78 : .62; R = lerp(R, 204, _ta28); G = lerp(G, 158, _ta28); B = lerp(B, 96, _ta28); // dot28 duong mon cam-nau ro nhu mat dat
          } else if (hab.boundaryMask && hab.boundaryMask[i]) { R *= .90; G *= .90; B *= .90; } // dot27 bien bai doc duoc
        } else if (i >= 0) {
          const ob = nav.obstacle[i] || 1, c = inCity28 ? (ob === 3 ? [52, 112, 152] : [138, 108, 86]) : OBS[ob]; // dot28 ho xanh / mai nha nau trong thanh
          // dot7: hoa tiet vat can that tren minimap: tan cay cum, da van lop, nuoc gon song
          const cl = hash2(Math.floor(wx / 90), Math.floor(wy / 45), 733);
          let b = .90 + nz * .24;
          if (ob === 1) b *= .82 + cl * .38 + (nz > .72 ? .14 : 0);       // cum tan cay sang/toi
          else if (ob === 2) b *= .88 + Math.sin((wx + wy * 2) / 130 + cl * 5) * .13; // van da
          else b *= .92 + Math.sin((wx - wy * 2) / 170 + nz * 7) * .12;   // gon nuoc
          R = c[0] * b; G = c[1] * b; B = c[2] * b;
          if (!inCity28 && hab.habitat[i] >= 0) { const H = this.habRgb[hab.habitat[i]];
            R = lerp(R, H.mau[0], .52); G = lerp(G, H.mau[1], .52); B = lerp(B, H.mau[2], .52); }
          else if (nav.ring[i] === TOTAL_RINGS) { R = lerp(R, 150, .78); G = lerp(G, 196, .78); B = lerp(B, 186, .78); }
          else if (!inCity28) { const fc = fieldAt(wx, wy); // dot7b: chi giu cum vat can theo noise, con lai tan vao nen
            const keepMax = ob === 1 ? .36 : ob === 2 ? .48 : .66;
            const keep = clamp01((cl - .30) / .55) * keepMax, f = 1 - keep * .58;
            R = lerp(R, fc[0] * .98, f); G = lerp(G, fc[1] * .98, f); B = lerp(B, fc[2] * .98, f); } // dot27
        }
        // nâng sáng gamma nhẹ: minimap đọc rõ địa hình, không tối đen (ảnh Huy gửi)
        { const _gr27 = .93 + hash2(Math.floor(wx / 48), Math.floor(wy / 24), 733) * .14; // dot27 hat dia hinh minimap, het mang phang
          R *= _gr27; G *= _gr27; B *= _gr27; }
        { const _lum27 = (R + G + B) / 3; // dot27 bao hoa + tuong phan minimap, het nhat trong o crop thanh
          R = _lum27 + (R - _lum27) * 1.12; G = _lum27 + (G - _lum27) * 1.12; B = _lum27 + (B - _lum27) * 1.12;
          R = 128 + (R - 128) * 1.15; G = 128 + (G - 128) * 1.15; B = 128 + (B - 128) * 1.15; }
        R = 255 * Math.pow(Math.max(0, Math.min(255, R)) / 255, 1.08); G = 255 * Math.pow(Math.max(0, Math.min(255, G)) / 255, 1.08); B = 255 * Math.pow(Math.max(0, Math.min(255, B)) / 255, 1.08); // dot27 gamma dam
        d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const SX = W / nav.w, SY = Hh / nav.h;
    // Nhãn vùng là metadata vector, HUD vẽ ở cỡ màn hình thật (không bake chữ vào ảnh nền)
    this._worldLabels = [];
    for (let r = 1; r <= TOTAL_RINGS; r++) {
      const cells = this.cells[r]; if (!cells || !cells.length) continue;
      // nhãn đặt tại tâm bãi lớn nhất của vành (centroid vành biển bao quanh thành rơi sai chỗ, chồng nhãn)
      let lx = null, ly = null;
      const hs = this.hab.meta.filter((H) => H.ring === r && this.hab.centers && this.hab.centers[H.global]);
      if (hs.length) { let tw = 0, ax = 0, ay = 0;
        for (const H of hs) { const c = this.hab.centers[H.global]; tw += H.area; ax += c[0] * H.area; ay += c[1] * H.area; }
        ax /= tw; ay /= tw;
        // dot28: neo theo sector rieng tung vanh (goc vang), khong tu quanh trong tam thanh
        const _ang28 = r * 2.399963, _ux28 = Math.cos(_ang28), _uy28 = Math.sin(_ang28);
        const big = hs.sort((a, b) => { const ca = this.hab.centers[a.global], cb = this.hab.centers[b.global];
          const sa = ((ca[0]-15661)*_ux28 + (ca[1]-9985)*2*_uy28) + Math.sqrt(a.area)*8;
          const sb = ((cb[0]-15661)*_ux28 + (cb[1]-9985)*2*_uy28) + Math.sqrt(b.area)*8;
          return sb - sa; })[0];
        const c = this.hab.centers[big.global]; lx = c[0]; ly = c[1]; }
      if (lx == null) { let sx = 0, sy = 0, cnt = 0; const step = Math.max(1, Math.floor(cells.length / 4000));
        for (let k = 0; k < cells.length; k += step) { sx += cells[k] % nav.gw; sy += (cells[k] / nav.gw) | 0; cnt++; }
        lx = nav.ox + (sx / cnt) * nav.cw; ly = nav.oy + (sy / cnt) * nav.ch; }
      const R = RINGS[r - 1];
      this._worldLabels.push({ ring: r, u: (lx - nav.ox) / nav.w, v: (ly - nav.oy) / nav.h,
        region: R.region, sub: r === TOTAL_RINGS ? "sương bí ẩn · chưa có quái" : `${(HABITAT_COUNTS[r - 1] || 0)} bãi · cấp theo khoảng cách` });
    }
    this._worldLabels.unshift({ ring: 0, u: (15661 - nav.ox) / nav.w, v: (9985 - nav.oy) / nav.h, region: "Biện Kinh", sub: "" }); // dot28 Bien Kinh dat truoc
    this.minimapScale = SX;
    return cv;
  }
  // ---------- vật cảnh ----------

  loadGroundTex() {
    this.groundTex = {};
    for (const [cat, [mapId, file, sx, sy]] of Object.entries(GROUND_TEX)) {
      const im = new Image();
      im.onload = () => { // mảng 384x384 gương 2x2 -> texture 768 world liền mạch, không seam lặp
        const cv = document.createElement("canvas"); cv.width = 192; cv.height = 192;
        const g = cv.getContext("2d");
        if (cat === "lava") g.filter = "saturate(.42) brightness(.82)"; // nham gốc đỏ gắt, hạ tông khớp màu bãi
        for (const [dx, dy, fx, fy] of [[0,0,1,1],[96,0,-1,1],[0,96,1,-1],[96,96,-1,-1]]) {
          g.save(); g.translate(dx + (fx < 0 ? 96 : 0), dy + (fy < 0 ? 96 : 0)); g.scale(fx, fy);
          g.drawImage(im, sx, sy, 192, 192, 0, 0, 96, 96); g.restore(); } // dot31 crop native
        // dot50 chuan hoa mean texture ve 128/kenh: overlay chi them van, khong nghien B/lum
        // (tex mean 62-108 <128: overlay alpha .62 keo mau art (84,85,49)->(76,70,33) = tron lech void)
        try { const _ti50 = g.getImageData(0, 0, 192, 192), _td50 = _ti50.data, _sum50 = [0, 0, 0];
          for (let _k = 0; _k < _td50.length; _k += 4) for (let _c = 0; _c < 3; _c++) _sum50[_c] += _td50[_k + _c];
          const _gain50 = _sum50.map((v) => Math.min(2, 116 / Math.max(1, v / (192 * 192))));
          for (let _k = 0; _k < _td50.length; _k += 4) for (let _c = 0; _c < 3; _c++)
            _td50[_k + _c] = Math.min(255, _td50[_k + _c] * _gain50[_c]);
          g.putImageData(_ti50, 0, 0); } catch {}
        this.groundTex[cat] = cv; this._texVer = (this._texVer || 0) + 1; this._texLoadedMask = (this._texLoadedMask || 0) | (1 << (TEX_ID[cat] || 0)); // dot27 stale theo category, khong bao rebake toan cache
      };
      im.src = `assets/web/map/full/${mapId}/${file}`;
    }
    const _gt76 = new Image(); _gt76.onload = () => { this._grassTile76 = _gt76; this._texVer = (this._texVer || 0) + 1; this._origVer = (this._origVer || 0) + 1; };
    _gt76.src = "assets/web/map/full/53/1_5.jpg"; // dot76 tile co goc nguyen tam clone vao void
  }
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
    // dot9: bố cục cụm — tâm cụm (cây lớn/đá lớn) + bụi/đá quanh chân, giữa các cụm là khoảng trống
    const footOk = (H, x, y, rad) => {
      if (this.inCity(x, y)) return false; // dot29 decor khong moc trong khung thanh/pho goc
      if (gateDist28(this.nav.orig?.cong, x, y) < 360) return false; // dot28 decor khong moc tren duong cong goc
      // dot29: duong dat nau art goc (220/203) khong nam trong trailMask -> doc mau mini, decor ne duong
      const _oc29 = (x >= 0 && y >= 0 && x < (this.nav.orig?.w || 28032) && y < (this.nav.orig?.h || 19584)) ? this._origAt(x, y) : null;
      if (_oc29 && _oc29[0] > 72 && _oc29[0] - _oc29[1] > 4 && _oc29[1] - _oc29[2] > 20) return false; // dot32 nguong duong nau do that, cu R-G>16 khong bao gio khop
      for (let dy = -rad / 2; dy <= rad / 2; dy += 24) for (let dx = -rad; dx <= rad; dx += 48) {
        const j = cellOf(this.nav, x + dx, y + dy);
        if (j < 0 || !this.nav.walk[j] || this.nav.safe[j] || this.nav.obstacle[j] === 3 ||
            this.hab.habitat[j] !== H.global || this.nav.trail[j] || this.hab.trailMask[j] ||
            this.nav.connectorMask?.[j]) return false; }
      return !(H.poi || []).some((q) => Math.hypot(x - q.x, (y - q.y) * 2) < 380);
    };
    // dot10: do nuoc quanh chan: cay chi dat/bo, giua bien thi dao nho duoi cum
    const waterFrac = (x, y, rad) => { let w = 0, n = 0;
      for (let dy = -rad / 2; dy <= rad / 2; dy += 36) for (let dx = -rad; dx <= rad; dx += 72) {
        const j = cellOf(this.nav, x + dx, y + dy); if (j < 0) continue; n++;
        const hj = this.hab.habitat[j];
        if ((!this.nav.walk[j] && this.nav.obstacle[j] === 3) ||
            (hj >= 0 && ["nuoc","song","sen","ho-bang"].includes(this.hab.meta[hj].hoaVan))) w++; }
      return n ? w / n : 0; };
    const put = (H, R, x, y, mapId, idx, scale, tree, island = 0) => {
      const m = imgOf(mapId, idx); if (!m) return false;
      scale = Math.min(scale, (tree ? 300 : 215) / Math.max(m.w, m.h, 1));
      if (scale < .16) return false;
      const d = { x, y, ring: R.ring, habitat: H.global, im: m.im, w: m.w, h: m.h, scale, tree: !!tree, island, src48: [mapId, idx] }; // dot48 src de QA render decor
      this.decor.push(d);
      const key = Math.floor(x / 256) + "_" + Math.floor(y / 256);
      const cell = this.decorHash.get(key) || []; cell.push(d); this.decorHash.set(key, cell);
      return true;
    };
    for (const H of this.hab.meta) { const R = RINGS[H.ring - 1]; let placed = 0, tries = 0;
      const pool = H.mainCells && H.mainCells.length ? H.mainCells : this.habCells[H.global];
      const waterHab = ["nuoc", "song", "sen", "ho-bang"].includes(H.hoaVan);
      const dryHab = ["cat-gio", "con-cat", "cat-den", "tuyet", "tuyet-da", "dinh-bang"].includes(H.hoaVan);
      const forestRing = R.ring === 8 || R.ring === 10;
      const want = waterHab ? 64 : R.ring === 6 ? 224 : R.ring === 7 ? 160 : dryHab ? 96 : forestRing ? 248 : R.kind === "duong" ? 96 : 176; // dot12: bien it cum nhung cum nao cung co dao/dat; rung 8/10 day cum
      const anchors = [];
      while (placed < want && tries++ < 9000) {
        const i = pool[(drand() * pool.length) | 0];
        if (this.nav.trail[i] || this.hab.trailMask[i] || this.nav.connectorMask?.[i] || this.nav.safe[i]) continue;
        const [ax, ay] = this.cellXY(i);
        const spX = forestRing || R.ring === 6 ? 255 : R.ring === 7 ? 285 : waterHab ? 430 : 330, spY = forestRing || R.ring === 6 ? 148 : R.ring === 7 ? 165 : waterHab ? 245 : 190;
        if (anchors.some((a) => Math.abs(a[0] - ax) < spX && Math.abs(a[1] - ay) < spY)) continue; // cụm cách nhau, có khoảng trống
        if (!footOk(H, ax, ay, 96)) continue;
        const wf = waterFrac(ax, ay, 220);
        // dot12 CAM vat canh troi nuoc: dat lien gan nuoc (wf>.45) bo cum; cum bien wf>.34
        // BAT BUOC co dao du lon do ca cum (khong con 45% cum troi), bo/bai can wf<=.34 moi dung dat that
        if (!waterHab && wf > .45) continue;
        anchors.push([ax, ay]);
        const island = (waterHab && wf > .18)
          ? { r: 125 + drand() * 120, elong: 1.15 + drand() * 1.25, rot: drand() * Math.PI,
              tone: ["tuyet","tuyet-da","dinh-bang","ho-bang"].includes(H.hoaVan) || R.ring >= 8 ? "bang"
                : dryHab ? "cat" : "co", seed: (drand() * 997) | 0 } : 0;
        let islandDrawn = false;
        // tam cum: cay lon chi dat/bo; giua bien cay tren dao nho, khong moc giua nuoc
        if (drand() < (dryHab ? .5 : .92) && (island || wf <= .30)) { // dot12 cay chi tren dao hoac dat/bo that
          const tp = TREE_POOL[R.ring] || TREE_POOL[1];
          const [tm, ti] = tp[(drand() * tp.length) | 0];
          if (put(H, R, ax, ay, tm, ti, .62 + drand() * .26, true, island)) { placed++; islandDrawn = !!island; }
        }
        if ((forestRing || R.ring === 6) && !island) { const extra = 1 + ((drand() * 2) | 0); // dot12 rung 8/10: cum 2-3 cay, co bo cuc rung
          for (let e = 0; e < extra && placed < want; e++) {
            const ea = drand() * Math.PI * 2, er = 95 + drand() * 115;
            const ex = ax + Math.cos(ea) * er, ey = ay + Math.sin(ea) * er / 2;
            if (!footOk(H, ex, ey, 80) || waterFrac(ex, ey, 140) > .30) continue;
            const tp2 = TREE_POOL[R.ring] || TREE_POOL[1];
            const [tm2, ti2] = tp2[(drand() * tp2.length) | 0];
            if (put(H, R, ex, ey, tm2, ti2, .55 + drand() * .28, true, 0)) placed++; } }
        const under = 5 + ((drand() * 5) | 0); // 5-9 bui/da quanh chan
        for (let k = 0; k < under && placed < want; k++) {
          const a = drand() * Math.PI * 2, rr = island ? 55 + drand() * 150 : R.ring === 7 ? 55 + drand() * 120 : 90 + drand() * 190; // dot13 vanh7 gom cum
          const x = ax + Math.cos(a) * rr, y = ay + Math.sin(a) * rr / 2;
          if (!footOk(H, x, y, 64)) continue;
          if (island) { const dxI = x - ax, dyI = (y - ay) * 2; // bui nam trong ellipse dao da xoay, khong tran bo
            const uI = dxI * Math.cos(island.rot) + dyI * Math.sin(island.rot);
            const vI = -dxI * Math.sin(island.rot) + dyI * Math.cos(island.rot);
            if ((uI / (island.r * island.elong * .70)) ** 2 + (vI / (island.r * .70)) ** 2 > 1) continue; }
          if (!island && waterFrac(x, y, 120) > .28) continue; // dot12 khong bui/da/go giua nuoc
          const [mapId, idx] = R.decor[(H.idx + ((drand() * R.decor.length) | 0)) % R.decor.length];
          if (put(H, R, x, y, mapId, idx, (waterHab ? .5 : .58) + drand() * .34, false, islandDrawn ? 0 : island)) { placed++; islandDrawn = islandDrawn || !!island; }
        }
      } }
    // dot48: decor trong void NGOAI tuong (vanh dai quanh thanh): footOk cam bbox thanh +
    // doi walk/habitat nen void ngoai tuong (hab=-1, obs=1) khong bao gio co cay/bui pha
    // mat phang xanh (bot15/30). Dat cum cay/bui goc theo luoi hash xac dinh, chi tren
    // void dac, ngoai da giac tuong, xa cong/duong/vat goc. Void TRONG tuong khong dung
    // (bo cuc trong thanh cho Huy chot rieng). Ve trong drawGround truoc entity nen khong che bot.
    try {
      const R48 = RINGS[0], H48 = { global: -1 };
      const objHash48 = new Map();
      for (const o of (this.world.map && this.world.map.objs) || []) {
        const k = Math.floor(o.ax / 256) + "_" + Math.floor(o.ay / 256);
        if (!objHash48.has(k)) objHash48.set(k, []); objHash48.get(k).push(o); }
      const nearObj48 = (x, y, r) => {
        for (let gy = Math.floor((y - r / 2) / 256); gy <= Math.floor((y + r / 2) / 256); gy++)
          for (let gx = Math.floor((x - r) / 256); gx <= Math.floor((x + r) / 256); gx++)
            for (const o of objHash48.get(gx + "_" + gy) || [])
              if (Math.hypot(x - o.ax, (y - o.ay) * 2) < r) return true;
        return false; };
      const okVoid48 = (x, y, wallMin) => voidAt35(x, y) > .72 && !insideWall48(this.nav, x, y)
        && wallSegDist48(this.nav, x, y) > wallMin && wallSegDist48(this.nav, x, y) < 2800
        && gateDist28(this.nav.orig?.cong, x, y) > 460 && !nearObj48(x, y, 110) // dot49 gan vat goc hon
        && (() => { const j = cellOf(this.nav, x, y); return j < 0 || (this.nav.obstacle[j] !== 3 && !this.nav.safe[j]); })();
      let placed48 = 0;
      for (let gy = 37; gy <= 104; gy++) for (let gx = 26; gx <= 78; gx++) { // dot49 luoi day hon 260x130 (340x170 cu: EDT trong toi 850px)
        if (hash2(gx, gy, 480) > .55) continue;
        const x = gx * 260 + 40 + hash2(gx, gy, 481) * 180;
        const y = gy * 130 + 20 + hash2(gx, gy, 482) * 90;
        if (!okVoid48(x, y, 950)) continue; // dot109 cay void xa tuong950 (tan300 de mat tuong la noi); dot68 >700
        if (hash2(gx, gy, 483) < .58) {
          const tp = TREE_POOL[4], [tm, ti] = tp[Math.floor(hash2(gx, gy, 484) * tp.length) % tp.length];
          if (put(H48, R48, x, y, tm, ti, .48 + hash2(gx, gy, 485) * .20, true, 0)) placed48++;
        }
        const under48 = 3 + Math.floor(hash2(gx, gy, 486) * 3); // dot49 3-5 bui/cum
        for (let k = 0; k < under48; k++) {
          const a = hash2(gx * 7 + k, gy, 487) * Math.PI * 2, rr = 55 + hash2(gx, gy * 7 + k, 488) * 135;
          const ux = x + Math.cos(a) * rr, uy = y + Math.sin(a) * rr / 2;
          if (!okVoid48(ux, uy, 700)) continue; // dot68 bui void cung ngoai bo hao
          const bush48 = [[336, 37], [336, 41], [336, 42], [336, 48], [336, 49], [336, 50]]; // bui co goc, khong da/go RINGS[0]
          const [mapId, idx] = bush48[Math.floor(hash2(gx + k, gy + k, 489) * bush48.length) % bush48.length];
          if (put(H48, R48, ux, uy, mapId, idx, .82 + hash2(gx, gy + k, 490) * .36, false, 0)) placed48++;
        }
      }
      this._voidDecor48 = placed48;
    } catch {}
  }
  frontierDecorFor(cx, cy) {
    const key = cx + "_" + cy;
    let list = this.frontierDecor.get(key);
    if (list) return list;
    list = [];
    if (this.decorImgOf) {
      const c = frontierChunk(cx, cy); // vành 11 Bồng Lai: đảo sương theo CỤM, không rải gỗ/đá trên sương phẳng
      const bushPool = [[336, 37], [336, 41], [336, 42], [336, 48], [336, 49], [336, 50]];
      const centers = [];
      for (let i = 0; i < 26 && centers.length < 5; i++) {
        const x = (cx + .12 + hash2(cx, cy, 900 + i) * .76) * FRONTIER.w;
        const y = (cy + .12 + hash2(cx, cy, 920 + i) * .76) * FRONTIER.h;
        if (Math.hypot(x - c.poi.x, (y - c.poi.y) * 2) < 420) continue; // chừa sân POI sương
        if (trailDistFrontier(x, y) < 220) continue; // đảo không đè đường mòn
        let bad = false;
        for (const [dx, dy] of [[0, 0], [-120, 0], [120, 0], [0, -60], [0, 60], [-80, 40], [80, 40]])
          if (!frontierWalkable(x + dx, y + dy)) { bad = true; break; }
        if (bad) continue;
        if (centers.some((a) => Math.abs(a[0] - x) < 460 && Math.abs(a[1] - y) < 260)) continue;
        centers.push([x, y]);
        const island = { r: 150 + hash2(cx, cy, 980 + i) * 110, elong: 1.2 + hash2(cx, cy, 990 + i) * 1.1,
          rot: hash2(cx, cy, 1000 + i) * Math.PI, tone: 'suong', seed: (hash2(cx, cy, 1010 + i) * 997) | 0 };
        const tm = this.decorImgOf(TREE_POOL[11][0][0], TREE_POOL[11][0][1]);
        if (tm) { let scale = Math.min(.62 + hash2(cx, cy, 960 + i) * .22, 280 / Math.max(tm.w, tm.h, 1));
          list.push({ x, y, im: tm.im, w: tm.w, h: tm.h, scale, tree: true, island });
          const ox2 = (hash2(cx, cy, 1070 + i) - .5) * 190, oy2 = (hash2(cx, cy, 1080 + i) - .5) * 80;
          list.push({ x: x + ox2, y: y + oy2, im: tm.im, w: tm.w, h: tm.h, scale: scale * .78, tree: true, island: 0 }); }
        const under = 3 + Math.floor(hash2(cx, cy, 1020 + i) * 3); // 3-5 bụi/đá TRÊN cùng đảo
        for (let k = 0; k < under; k++) {
          const a = hash2(cx, cy, 1030 + i * 7 + k) * Math.PI * 2;
          const rr = 60 + hash2(cx, cy, 1040 + i * 7 + k) * 130;
          const ux = x + Math.cos(a) * rr, uy = y + Math.sin(a) * rr / 2;
          const dxI = ux - x, dyI = (uy - y) * 2;
          const uI = dxI * Math.cos(island.rot) + dyI * Math.sin(island.rot);
          const vI = -dxI * Math.sin(island.rot) + dyI * Math.cos(island.rot);
          if ((uI / (island.r * island.elong * .68)) ** 2 + (vI / (island.r * .68)) ** 2 > 1) continue;
          const [mapId, idx] = bushPool[Math.floor(hash2(cx, cy, 1050 + i * 7 + k) * bushPool.length) % bushPool.length];
          const m = this.decorImgOf(mapId, idx); if (!m) continue;
          let scale = Math.min(.58 + hash2(cx, cy, 1060 + i * 7 + k) * .26, 215 / Math.max(m.w, m.h, 1));
          if (scale < .16) continue;
          list.push({ x: ux, y: uy, im: m.im, w: m.w, h: m.h, scale, tree: false, island: 0 });
        }
      }
    }
    if (this.frontierDecor.size > 160) this.frontierDecor.clear();
    this.frontierDecor.set(key, list);
    return list;
  }
  // ---------- sinh quái ----------
  spotInHabitat(h, near, minD = 500, maxD = 2600) {
    const pool = this.hab.meta[h].mainCells?.length ? this.hab.meta[h].mainCells : this.habCells[h];
    for (let k = 0; k < 70; k++) { const i = pool[(Math.random() * pool.length) | 0], [x, y] = this.cellXY(i);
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
    const inRing = this.metaByRing ? this.metaByRing[r] : this.hab.meta.filter((H) => H.ring === r);
    let H = habGlobal != null ? this.hab.meta[habGlobal]
      : boss ? inRing.find((x) => x.mon === R.boss) || inRing[0] : null;
    if (!H && !at) {
      // Chon diem sinh truoc quanh nguoi choi, loai theo dung bai tai diem: khong tron loai/cap cuc bo.
      for (let t = 0; t < 90 && !at; t++) {
        const a = Math.random() * Math.PI * 2, dd = 520 + Math.random() * 1900;
        const x = p.x + Math.cos(a) * dd, y = p.y + Math.sin(a) * dd / 2;
        const i = cellOf(this.nav, x, y);
        if (i < 0 || !this.nav.walk[i] || this.nav.safe[i] || this.inCity(x, y)) continue;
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
    // Boss không spawn chồng người chơi: người đang đứng sát đấu trường thì boss xuất hiện
    // lệch 460-1600 trong đúng bãi boss; không tìm được điểm lệch mà người quá sát thì hoãn nhịp sau.
    if (boss && Math.hypot(at[0] - p.x, (at[1] - p.y) * 2) < 340) {
      const off = this.spotInHabitat(H.global, [p.x, p.y], 460, 1600);
      if (off) at = off;
      else if (Math.hypot(at[0] - p.x, (at[1] - p.y) * 2) < 200) return null;
    }
    // Loài theo địa lý bãi, cấp trong dải hẹp của bãi (jitter ±2 vẫn kẹp trong dải,
    // không bao giờ chạm/vượt cấp boss); thủ lĩnh đúng trần vùng.
    if (!this.inFinite(at[0], at[1])) return null;
    const baseLvl = capQuaiTai(this.nav, at[0], at[1], H.idx, HABITATS[H.ring - 1].length, boss, H);
    const lvlClamp = boss ? RINGS[H.ring - 1].hi
      : Math.max(H.levelLo || 1, Math.min(H.levelHi || (RINGS[H.ring - 1].hi - BOSS_GAP),
          baseLvl + ((Math.random() * 5) | 0) - 2));
    if (w.P && w.P.npc) w.P.npc.ensure((w.P.mons[(NEW_MON_BY_ID[H.mon]||{}).goc]||{}).anim || H.mon, "stand1"); // dot33 ensure nhan anim chuoi, goc so 558 bi type() tra null
    const m = w.spawnMob(boss, 0, { id: H.mon, lvl: lvlClamp, at, src: RINGS[r - 1].sources[0], bk8: true });
    if (m) { m.bk8 = r; m.bk8Ring = r; m.bk8Habitat = H.global; m.bk8DiaHinh = H.diaHinh; m.home = at;
      const nm = NEW_MON_BY_ID[H.mon];
      if (nm) { // hình biến thể + chiêu/hành vi riêng của loài mới
        m.name = nm.ten; m.bk8Tint = nm.tint; m.bk8Scale = nm.scale * (boss ? 1.25 : 1); m.bk8Dy = (nm.dy || 0) * m.bk8Scale; // dot35 than bay/thap keo ve chan
        m.bk8Chieu = nm.chieu; m.heSt = nm.heSt; m.series = nm.series;
        m.hpMax = Math.round(m.hpMax * nm.hanhVi.mau); m.hp = m.hpMax; clampHp(m);
        m.dmg = [m.dmg[0] * nm.hanhVi.st, m.dmg[1] * nm.hanhVi.st];
        m.def = Math.round(m.def * nm.hanhVi.ne);
        if (m.run) m.run = m.run * nm.hanhVi.toc;
        if (m.reach) m.reach = m.reach + (nm.hanhVi.tam || 0);
      } else if (boss) m.bk8Scale = 1.25;
      if (boss) m.name = `Thủ lĩnh ${RINGS[r - 1].region} · ${m.name}`;
      clampHp(m); } // mọi đường spawn: hp <= hpMax
    return m;
  }
  spawnBoss(r, baoTin = false) { if (!this.world.mobs.some((m) => m.alive && m.boss && m.bk8 === r)) { const m = this.spawnOne(r, true); if (m && baoTin && r >= 7) this.msg(`Thủ lĩnh ${RINGS[r - 1].name} đã xuất hiện — bãi vành cao ít, thưởng lớn, mau tranh giành!`); } }
  // Đếm quái thật quanh người chơi trong vùng hiện tại (nguồn đếm chuẩn cho HUD):
  // thành/vành 11/vô tận = 0, không lấy danh sách toàn cục.
  countMobsHere() {
    const p = this.world.player, r = this.ring(p.x, p.y);
    if (r < 1 || r > MONSTER_RINGS) return 0;
    let n = 0;
    for (const m of this.world.mobs)
      if (m.alive && m.bk8 && !m.boss && m.bk8Ring === r && Math.hypot(m.x - p.x, (m.y - p.y) * 2) <= 3400) n++;
    return n;
  }
  // Đổi vùng/dịch chuyển: dọn sạch quái + boss vùng cũ (kể cả đang aggro đuổi theo),
  // boss vùng cũ sẽ spawn lại khi quay vào vùng đó. Bồng Lai/thành còn đúng 0 quái bk8.
  onZoneChange(newRing) {
    for (const m of this.world.mobs) {
      if (!m.bk8 || !m.alive || m.bk8Ring === newRing) continue;
      if (m.boss && this._bossSeen) this._bossSeen[m.bk8Ring] = false;
      m.alive = false; m.hp = 0; m.aggro = false; m.target = null; m.path = null;
    }
    this._lastRing = newRing;
  }
  fill() {
    const w = this.world, p = w.player;
    const r = this.ring(p.x, p.y);
    if (r >= 0 && r !== this._lastRing) this.onZoneChange(r);
    for (const m of w.mobs) {
      if (!m.bk8 || !m.alive) continue;
      clampHp(m);
      const rr = this.ring(m.x, m.y);
      if (rr === TOTAL_RINGS || !this.inFinite(m.x, m.y) || (m.bk8Ring && rr !== m.bk8Ring && !m.aggro)) {
        if (m.boss && m.home && m.bk8Ring === r) { m.x = m.home[0]; m.y = m.home[1]; m.path = null; m.aggro = false; m.target = null; }
        else { m.alive = false; m.hp = 0; m.aggro = false; m.target = null; }
      }
    }
    if (r < 1 || r > MONSTER_RINGS) return; // vành 11 trống: không sinh quái quanh người chơi
    let alive = this.countMobsHere();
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
    const rNow = this.ring(p.x, p.y);
    if (rNow >= 0 && rNow !== this._lastRing) this.onZoneChange(rNow); // dịch chuyển là dọn vùng cũ ngay
    for (const m of w.mobs) if (m.bk8 && m.alive) clampHp(m); // hồi máu/buff không vượt max
    if ((this.revealT = (this.revealT || 0) - dt) <= 0) { this.revealT = .8; this.reveal(p.x, p.y); }
    if ((this.poiT = (this.poiT || 0) - dt) <= 0) { this.poiT = .25; this.poiTick(); }
    if ((this.spawnT -= dt) <= 0) { this.spawnT = .7;
      w.mobs = w.mobs.filter((m) => !m.bk8 || m.boss || !m.alive || m.aggro || m === p.target || Math.hypot(m.x - p.x, (m.y - p.y) * 2) <= 3400);
      this.fill();
      // Chỉ spawn/giữ boss vùng hiện tại; đồng hồ hồi sinh các vùng khác vẫn chạy nền.
      for (let r = 1; r <= MONSTER_RINGS; r++) {
        const aliveBoss = w.mobs.some((m) => m.alive && m.boss && m.bk8 === r);
        if (aliveBoss) { this.bossT[r] = rewardForRing(r).bossRespawn; this._bossSeen = this._bossSeen || {}; this._bossSeen[r] = true; }
        else if (!this._bossSeen?.[r]) { if (r === rNow) this.spawnBoss(r, true); }
        else if ((this.bossT[r] -= .7) <= 0) { this.bossT[r] = rewardForRing(r).bossRespawn; if (r === rNow) this.spawnBoss(r, true); } } }
    const r = rNow;
    const dense = this.countMobsHere() > 26; // đông quái: giảm hạt để giữ FPS
    this._pAcc = (this._pAcc || 0) + dt * (dense ? 5 : 14);
    while (this._pAcc >= 1) { this._pAcc--;
      if (r >= 1 && r <= TOTAL_RINGS && this.particles.length < (dense ? 26 : 70))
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
    // Màu POI lấy từ chính bãi đang đứng (mau/mauPhu) pha vật liệu: savan vàng cỏ, băng lam trắng...
    const H = q.habitat >= 0 ? this.habRgb[q.habitat] : null;
    const mau = H ? H.mau : rgbC(frontierAt(q.x, q.y).mau), phu = H ? H.phu : rgbC(frontierAt(q.x, q.y).mauPhu);
    const mix = (a, b, t, al = 1) => `rgba(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))},${al})`;
    const da = [96, 90, 82], go = [110, 82, 52];
    ctx.save();
    // bóng + sân đất nhuốm màu phụ: POI ngồi trên nền, không nổi
    ctx.fillStyle = "rgba(18,26,16,.12)"; // dot28 bong POI nhe, het oval xam
    ctx.beginPath(); ctx.ellipse(q.x, q.y + 4, q.type === "arena" ? 138 : 52, q.type === "arena" ? 30 : 15, 0, 0, Math.PI * 2); ctx.fill();
    if (q.type !== "secret" && q.type !== "chest") {
      ctx.fillStyle = mix(phu, mau, .45, .15); // dot28 san POI tan nen, het mang ellipse
      ctx.beginPath(); ctx.ellipse(q.x, q.y, q.type === "arena" ? 148 : 76, q.type === "arena" ? 74 : 38, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (q.type === "arena") {
      ctx.strokeStyle = mix(phu, [255, 112, 67], .55, .85); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(q.x, q.y, 130, 65, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2;
        const x = q.x + Math.cos(a) * 130, y = q.y + Math.sin(a) * 65;
        ctx.fillStyle = mix(go, mau, .35); ctx.fillRect(x - 3, y - 24, 6, 24);
        ctx.fillStyle = mix(phu, [255, 160, 60], .5, .92); ctx.beginPath(); ctx.arc(x, y - 29, 5.5, 0, Math.PI * 2); ctx.fill(); }
    } else if (q.type === "landmark") {
      // Hình điểm nhấn theo đúng sinh cảnh bãi: nước = lau/sen, cát = cồn/bụi khô,
      // băng/tuyết = tinh thể băng, còn lại mới là đá (không dựng đá giữa đầm/savan).
      const hv = q.habitat >= 0 ? this.hab.meta[q.habitat].hoaVan : frontierAt(q.x, q.y).hoaVan;
      if (["nuoc", "song", "sen", "ho-bang", "lau-say", "bun"].includes(hv)) {
        ctx.strokeStyle = mix(mau, [70, 130, 80], .5); ctx.lineWidth = 3;
        for (const [dx, h] of [[-30, 62], [-14, 84], [2, 72], [18, 90], [32, 58]]) {
          ctx.beginPath(); ctx.moveTo(q.x + dx, q.y + 4);
          ctx.quadraticCurveTo(q.x + dx + 6, q.y - h * .6, q.x + dx + 12, q.y - h); ctx.stroke();
          ctx.fillStyle = mix(phu, [255, 183, 197], .45, .95);
          ctx.beginPath(); ctx.ellipse(q.x + dx + 12, q.y - h, 6, 9, .4, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = mix(mau, [60, 140, 90], .45, .9);
        for (const [dx, dy] of [[-24, 8], [16, 12], [34, 4]]) {
          ctx.beginPath(); ctx.ellipse(q.x + dx, q.y + dy, 17, 6, 0, 0, Math.PI * 2); ctx.fill(); }
      } else if (["cat-gio", "con-cat", "cat-den", "da-cat", "rung-kho"].includes(hv)) {
        ctx.fillStyle = mix(phu, mau, .35, .95);
        ctx.beginPath(); ctx.ellipse(q.x, q.y, 58, 17, 0, Math.PI, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = mix(go, mau, .4); ctx.lineWidth = 3;
        for (const [dx, h] of [[-8, 52], [6, 66], [20, 44]]) {
          ctx.beginPath(); ctx.moveTo(q.x + dx, q.y - 8);
          ctx.quadraticCurveTo(q.x + dx - 10, q.y - h * .6, q.x + dx - 18, q.y - h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(q.x + dx, q.y - 8);
          ctx.quadraticCurveTo(q.x + dx + 12, q.y - h * .55, q.x + dx + 20, q.y - h * .85); ctx.stroke(); }
      } else if (["tuyet", "tuyet-da", "dinh-bang", "hang-bang"].includes(hv)) {
        for (const [dx, h, w] of [[-24, 56, 24], [0, 92, 32], [26, 48, 22]]) {
          ctx.fillStyle = mix(phu, [190, 226, 244], .55, .96);
          ctx.beginPath(); ctx.moveTo(q.x + dx - w / 2, q.y); ctx.lineTo(q.x + dx, q.y - h); ctx.lineTo(q.x + dx + w / 2, q.y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.85)";
          ctx.beginPath(); ctx.moveTo(q.x + dx, q.y - h); ctx.lineTo(q.x + dx + w / 2, q.y); ctx.lineTo(q.x + dx + 3, q.y); ctx.closePath(); ctx.fill(); }
      } else {
        for (const [dx, h, w] of [[-26, 58, 30], [0, 92, 36], [28, 48, 26]]) {
          ctx.fillStyle = mix(da, mau, .42);
          ctx.beginPath(); ctx.moveTo(q.x + dx - w / 2, q.y); ctx.lineTo(q.x + dx, q.y - h); ctx.lineTo(q.x + dx + w / 2, q.y); ctx.closePath(); ctx.fill();
          ctx.fillStyle = mix(da, phu, .45, .8);
          ctx.beginPath(); ctx.moveTo(q.x + dx, q.y - h); ctx.lineTo(q.x + dx + w / 2, q.y); ctx.lineTo(q.x + dx + 4, q.y); ctx.closePath(); ctx.fill(); }
      }
      ctx.fillStyle = mix(phu, [255, 217, 78], .45, .92); ctx.beginPath(); ctx.arc(q.x, q.y - 99, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (q.type === "viewpoint") {
      ctx.fillStyle = mix(go, mau, .3); ctx.fillRect(q.x - 26, q.y - 8, 52, 8); ctx.fillRect(q.x - 3, q.y - 74, 6, 70);
      ctx.fillStyle = mix(phu, [127, 212, 255], .4);
      ctx.beginPath(); ctx.moveTo(q.x + 3, q.y - 74);
      ctx.lineTo(q.x + 38 + Math.sin(this.t * 3) * 4, q.y - 64); ctx.lineTo(q.x + 3, q.y - 52); ctx.closePath(); ctx.fill();
    } else if (q.type === "chest") {
      const opened = this.opened.has(this.poiId(q));
      ctx.fillStyle = opened ? mix(go, da, .5) : mix(go, mau, .25); ctx.fillRect(q.x - 18, q.y - 20, 36, 20);
      ctx.fillStyle = opened ? mix(go, da, .65) : mix(go, phu, .3); ctx.fillRect(q.x - 18, q.y - (opened ? 33 : 29), 36, 11);
      ctx.fillStyle = mix(phu, [255, 217, 78], .5); ctx.fillRect(q.x - 4, q.y - 24, 8, 11);
    } else if (q.type === "secret") {
      for (let i = 0; i < 7; i++) { const a = this.t * 1.6 + i / 7 * Math.PI * 2;
        ctx.fillStyle = mix(phu, [216, 138, 255], .45, .65);
        ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * 26, q.y - 18 + Math.sin(a) * 10, 3.2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = mix(mau, [70, 44, 96], .55, .9); ctx.beginPath(); ctx.ellipse(q.x, q.y, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
    }
    if ((d < 900 && discovered) || (q.type === "arena" && d < 1400)) {
      ctx.font = "bold 14px sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(10,10,10,.85)";
      const ty = q.y - (q.type === "landmark" ? 112 : q.type === "arena" ? 132 : 90);
      ctx.strokeText(q.ten, q.x, ty); ctx.fillStyle = "#ffe9a8"; ctx.fillText(q.ten, q.x, ty);
    }
    ctx.restore();
  }
  // ---------- vẽ đất theo chunk ----------
  groundChunk(cx, cy) {
    const key = cx + ":" + cy;
    let cv = this.groundCache.get(key);
    if (cv) { this.groundCache.delete(key); this.groundCache.set(key, cv); return cv; }
    // dot27: chunk tron trong khung thanh alpha=0 tuyet doi -> khong bake, khong drawImage
    // (placeholder/overlay tung de co xanh len duong da + blend toan dien tich moi khung).
    const _CITY0 = this.nav.city;
    let _cityTrail28 = false;
    { // dot40 quet trail moi chunk (prescan void duoi can biet chunk co vet duong)
      // dot28: chunk trong khung thanh nhung co duong mon ngoai safe (ngoai cong dong nam):
      // van nuong de ve vet duong dat len co goc, alpha chi o vet duong (duoi).
      const _nav28 = this.nav, _gx0 = Math.max(0, Math.floor((cx * CHUNK_W - _nav28.ox) / _nav28.cw)),
        _gx1 = Math.min(_nav28.gw - 1, Math.floor(((cx + 1) * CHUNK_W - _nav28.ox) / _nav28.cw)),
        _gy0 = Math.max(0, Math.floor((cy * CHUNK_H - _nav28.oy) / _nav28.ch)),
        _gy1 = Math.min(_nav28.gh - 1, Math.floor(((cy + 1) * CHUNK_H - _nav28.oy) / _nav28.ch));
      outer28: for (let gy = _gy0; gy <= _gy1; gy++) for (let gx = _gx0; gx <= _gx1; gx++) {
        const j = gy * _nav28.gw + gx;
        if (!_nav28.safe[j] && (this.hab.trailMask[j] || _nav28.trail[j] || _nav28.connectorMask?.[j])) { _cityTrail28 = true; break outer28; } }
    }
    { // dot40 prescan void 48px trong rect map goc: vmax<=.35 + khong trail -> art goc hien nguyen,
      // khong nuong (truoc: mau 8x8 nguong .5 trong khung thanh sot void .41-.72 -> manh den lo,
      // chunk art ngoai khung thanh nuong thua ton ngan sach bake -> placeholder/chunk ke doi)
      const _ow40 = this.nav.orig?.w || 28032, _oh40 = this.nav.orig?.h || 19584;
      if (!_cityTrail28 && cx * CHUNK_W >= 0 && cy * CHUNK_H >= 0 &&
          (cx + 1) * CHUNK_W <= _ow40 && (cy + 1) * CHUNK_H <= _oh40) {
        let _vmax40 = 0;
        // dot41 mau moi node bilinear anh huong chunk (18x10, -48..816/-48..432): mau lech 24
        // dot40 bo sot node ngoai mep -> cityEmpty vinh vien, chunk ke nuong -> vet chu nhat live40
        // dot49 cityEmpty chi khi alpha chac chan 0 (.35 cu: bac alpha 102-220 dung bien chunk)
        // dot73 mang co chu nhat bot31 (live72): alpha chunk keo tu void warp toi
        // ~724px (warp macro/fine 500 + blur field25 224) nhung prescan dot52 chi
        // mo 192px -> chunk ke cityEmpty khong ve, alpha chunk nuong dung bien
        // chunk thanh canh thang. Prescan phu tron tam voi alpha (x +-768, y +-384):
        // vmax<=.12 thi alpha moi diem trong chunk chac chan 0, bien chunk lien.
        for (let _sy = -8; _sy <= 19 && _vmax40 <= .12; _sy++) for (let _sx = -16; _sx <= 31; _sx++) {
          const _v40 = voidAt35(cx * CHUNK_W + _sx * 48, cy * CHUNK_H + _sy * 48);
          if (_v40 > _vmax40) _vmax40 = _v40; }
        if (_vmax40 <= .12) { cv = { cityEmpty: true, width: 0, height: 0, _texVer: this._texVer || 0, _catMask: 0, _texMask: 0, _texWant: 0 };
          this.groundCache.set(key, cv); return cv; } } }
    // dot25: ngan sach bake theo ms/khung (khong cung 1 chunk): may nhanh nuong 2-3 chunk,
    // het mang phang cho lau sau dich chuyen; may cham van it nhat 1 chunk/khung.
    const frame = this._frameNo || 0;
    if (this._bakeFrame !== frame) { this._bakeFrame = frame; this._bakeMsFrame = 0; this._bakeCountFrame = 0; }
    if (this._bakeCountFrame >= 1 && (this._bakeMsFrame || 0) + (this._bakeAvgMs || 999) > 10) return null; // dot72 ngan sach ms THAT: tran 24ms dot71 chi kiem truoc bake, 1 bake cloud ~100ms x4 = ve 400ms FPS 2-4 live71; du doan bang EMA, tong bake <=10ms/khung, may cham 1/khung, may nhanh nhieu hon
    if (this._reserve53 && !this._allowBake53) { (this._p105 = this._p105 || {}).chanReserve = (this._p105.chanReserve || 0) + 1; return null; } // dot105 counter chan bake theo ly do
    if ((this._dtSm89 || this._dt35 || 16) > 34 && frame % ((this._bakeAvgMs || 0) > 180 ? 32 : (this._bakeAvgMs || 0) > 90 ? 24 : 16) !== 0 && (this._bakeAvgMs || 999) > 18 && !this._allowBake53) { (this._p105 = this._p105 || {}).chanDt = (this._p105.chanDt || 0) + 1; return null; } // dot105 bake nhin thay 1/16 khi dt cao (reserve het chan oan) // dot100 bake chia lat theo khung: dot103 dt cao van 1 bake/4 khung (dot100 1/12 khoa hoi phuc o FPS11-22 live102, chunk/underlay olive keo dai), placeholder/underlay phu, het spike 5 FPS dinh ky (CV1/CV4: spike bake 443ms la nut that, khong phai draw tuong)
    const _bakeT0 = performance.now(); this._bakeCountFrame++;
    cv = document.createElement("canvas"); cv.width = 384; cv.height = 192; // dot49 texel vuong 2x2 (192x192 cu texel 4x2: van void 1/6 art, di huong, seam chunk 4x)
    const g = cv.getContext("2d"), img = g.createImageData(384, 192), d = img.data;
    const { nav, hab } = this, x0 = cx * CHUNK_W, y0 = cy * CHUNK_H;
    const ringRgb = this._ringRgb || (this._ringRgb = RINGS.map((R) => rgbC(R.color)));
    const gw = nav.gw, gh = nav.gh, ox = nav.ox, oy = nav.oy, cw = nav.cw, ch = nav.ch;
    const navWalk = nav.walk, navSafe = nav.safe, navRing = nav.ring, navObs = nav.obstacle;
    const navTrail = nav.trail, conn = nav.connectorMask, habArr = hab.habitat, trailMask = hab.trailMask;
    const cellIdx = (x, y) => { const gx = Math.floor((x - ox) / cw), gy = Math.floor((y - oy) / ch);
      return gx < 0 || gy < 0 || gx >= gw || gy >= gh ? -1 : gy * gw + gx; };
    const OBS_BASE = { 1: [84, 118, 68], 2: [118, 114, 94], 3: [48, 104, 130] }; // dot28 rung sang ngang co, het dai toi thang mep map goc // dot28 da am xanh, het mang xam // dot6: vật cản sáng/ấm hơn, là địa hình chứ không blob tối
    const OBS_PHU = { 1: [124, 160, 94], 2: [156, 152, 126], 3: [96, 160, 178] };
    const OBS_KIND = { 1: "tan-cay", 2: "da", 3: "song" };
    const OBS_RIM = { 1: [126, 150, 92], 2: [190, 178, 158], 3: [226, 238, 232] }; // bìa rừng/đá, bọt bờ nước
    const fc = frontierChunk(cx, cy), fcTexId = TEX_ID[TEX_CAT(fc.hoaVan)] || 10; // dot27
    // sân POI hiện hình (không lộ rương/bí mật) trong chunk + lân cận
    const pois = [];
    if (this.inFinite(x0 + CHUNK_W / 2, y0 + CHUNK_H / 2) || this.inFinite(x0, y0) ||
        this.inFinite(x0 + CHUNK_W, y0 + CHUNK_H))
      for (const q of this.poiNear(x0 + CHUNK_W / 2, y0 + CHUNK_H / 2, 1200))
        if ((q.type === "arena" || q.type === "landmark" || q.type === "viewpoint") && q.habitat >= 0)
          pois.push({ x: q.x, y: q.y, arena: q.type === "arena", phu: this.habRgb[q.habitat].phu });
    const fcGrid = [], fcBlobs = [], fcPois = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c2 = frontierChunk(cx + dx, cy + dy), a = rgbC(c2.mau), b = rgbC(c2.mauPhu);
      fcGrid.push([a[0], a[1], a[2], b[0], b[1], b[2]]);
      for (const bl of c2.blobs) fcBlobs.push(bl);
      if (c2.poi.type !== "secret") fcPois.push({ x: c2.poi.x, y: c2.poi.y, phu: rgbC(c2.mauPhu) });
    }
    const colGx = new Int32Array(384), rowGy = new Int32Array(192);
    for (let k = 0; k < 384; k++) colGx[k] = Math.floor((x0 + k * 2 - ox) / cw); // dot49 texel 2px
    for (let k = 0; k < 192; k++) rowGy[k] = Math.floor((y0 + k * 2 - oy) / ch);
    // --- trường màu/tỉ lệ trên lưới thô 33x33 (bước 24x12 world, khớp biên chunk):
    // blend habitat (domain-warp + lấy mẫu lân cận), tỉ lệ trail/obstacle/nước/thành,
    // màu frontier song tuyến giữa tâm chunk, blob/POI frontier. Nội suy từng pixel -> mềm, không seam.
    // kênh: 0-2 mau, 3-5 phu, 6 có habitat, 7 trailF, 8 obsF, 9 waterF, 10 safeF, 11 kindHab,
    //       12-14 blob premult RGB, 15 blobAmt, 16-18 poi frontier premult RGB, 19 poiAmt,
    //       20 habitat thứ hai ở ranh bãi, 21 tỉ lệ trộn họa tiết qua ranh (hết seam họa tiết)
    const FGX = 25, FGY = 25, NF = 26, field = new Float32Array(FGX * FGY * NF); // dot48 kenh 23 apron, 24 dai mep void; dot53 kenh 25 void lam mo+warp (mask void la bac thang truc 384px, alpha bam mask = canh thang chu nhat)
    // lattice hash nướng sẵn cho 3 lớp noise (cùng giá trị valueNoise, tra mảng thay hash lặp)
    const makeNoise = (sx, sy, seed) => {
      const ix0 = Math.floor(x0 / sx) - 1, iy0 = Math.floor(y0 / sy) - 1; // dot27 lattice vua chunk, cat ~14k hash/chunk
      const lw = Math.ceil(CHUNK_W / sx) + 3, lh = Math.ceil(CHUNK_H / sy) + 3;
      const a = new Float32Array(lw * lh);
      for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) a[y * lw + x] = hash2(ix0 + x, iy0 + y, seed);
      return (x, y) => {
        const gx = x / sx, gy = y / sy, ix = Math.floor(gx), iy = Math.floor(gy);
        let fx = gx - ix, fy = gy - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        const i = (iy - iy0) * lw + (ix - ix0);
        const v00 = a[i], v10 = a[i + 1], v01 = a[i + lw], v11 = a[i + lw + 1];
        return v00 + (v10 - v00) * fx + (v01 - v00) * fy + (v00 - v10 - v01 + v11) * fx * fy;
      };
    };
    const noiseMacro = makeNoise(460, 230, 71), noiseMid = makeNoise(165, 82, 97), noiseFine = makeNoise(52, 26, 131);
    const noiseDetail = makeNoise(21, 11, 167), noiseMicro = makeNoise(9, 5, 211); // dot8: chi tiết cỏ/đá/bờ ở cỡ người chơi
    const HABX = [0, 430, -430, 0, 0, 300, -300], HABY = [0, 0, 0, 215, -215, 150, -150]; // dot30 feather ranh bai rong hon, het dai tint doc
    const HABW = [1.15, 1, 1, 1, 1, .7, .7];
    const NBX = [108, -108, 0, 0, 76, -76, 76, -76], NBY = [0, 0, 54, -54, 38, 38, -38, -38]; // bán kính rộng: feather quanh thành/biên vật cản mềm dài, hết seam thẳng
    for (let gy = 0; gy < FGY; gy++) for (let gx = 0; gx < FGX; gx++) {
      const wx = x0 + gx * 32, wy = y0 + gy * 16, fo = (gy * FGX + gx) * NF;
      const macro = noiseMacro(wx, wy), mid = noiseMid(wx, wy);
      const fine = noiseFine(wx, wy);
      const warpX = wx + (macro - .5) * 430 + (fine - .5) * 90;
      const warpY = wy + (mid - .5) * 215 + (fine - .5) * 45;
      let mR = 0, mG = 0, mB = 0, pR = 0, pG = 0, pB = 0, hw = 0, firstHab = -1;
      let habW1 = 0, secondHab = -1, habW2 = 0;
      for (let k = 0; k < 7; k++) {
        const j = cellIdx(warpX + HABX[k], warpY + HABY[k]); if (j < 0) continue;
        const hj = habArr[j]; if (hj < 0) continue;
        const H = this.habRgb[hj], w = HABW[k];
        if (hj === firstHab) habW1 += w;
        else if (hj === secondHab) habW2 += w;
        else if (w > habW1) { secondHab = firstHab; habW2 = habW1; firstHab = hj; habW1 = w; }
        else if (w > habW2) { secondHab = hj; habW2 = w; }
        mR += H.mau[0] * w; mG += H.mau[1] * w; mB += H.mau[2] * w;
        pR += H.phu[0] * w; pG += H.phu[1] * w; pB += H.phu[2] * w; hw += w;
      }
      if (habW2 > habW1) { const th = firstHab; firstHab = secondHab; secondHab = th;
        const tw = habW1; habW1 = habW2; habW2 = tw; }
      let trailN = 0, obsN = 0, waterN = 0, safeN = 0, totN = 0, artN = 0;
      for (let k = 0; k < 8; k++) {
        const j = cellIdx(wx + NBX[k], wy + NBY[k]); if (j < 0) continue; totN++;
        if (habArr[j] >= 0 || navSafe[j] || navRing[j] < 20) artN++; // dot31 o co art/bai/thanh that
        if (trailMask[j] || (conn && conn[j]) || navTrail[j]) trailN++;
        if (!navWalk[j]) { obsN++; if (navObs[j] === 3) waterN++; }
        if (navSafe[j]) safeN++;
      }
      if (hw > 0) {
        field[fo] = mR / hw; field[fo + 1] = mG / hw; field[fo + 2] = mB / hw;
        field[fo + 3] = pR / hw; field[fo + 4] = pG / hw; field[fo + 5] = pB / hw; field[fo + 6] = 1;
      } else { // ngoài biên/vành 11: màu frontier nội suy giữa tâm chunk kề
        const uu = gx / 24 - .5, vv = gy / 24 - .5;
        const iu = uu < 0 ? 0 : 1, iv = vv < 0 ? 0 : 1;
        let fu = uu - (iu - 1), fv = vv - (iv - 1);
        fu = fu * fu * (3 - 2 * fu); fv = fv * fv * (3 - 2 * fv);
        const c00 = fcGrid[iv * 3 + iu], c10 = fcGrid[iv * 3 + iu + 1];
        const c01 = fcGrid[(iv + 1) * 3 + iu], c11 = fcGrid[(iv + 1) * 3 + iu + 1];
        for (let c = 0; c < 6; c++)
          field[fo + c] = lerp(lerp(c00[c], c10[c], fu), lerp(c01[c], c11[c], fu), fv);
        field[fo + 6] = 0;
      }
      field[fo + 7] = totN ? trailN / totN : 0;
      field[fo + 8] = totN ? obsN / totN : 0;
      field[fo + 9] = totN ? waterN / totN : 0;
      field[fo + 10] = totN ? safeN / totN : 0;
      field[fo + 11] = firstHab;
      field[fo + 20] = secondHab;
      // dot25: ti le tron hoa tiet = w2/(w1+w2) (khong phai w2/hw): qua ranh bai vai
      // first/second doi cho nhau thi pat=lerp(pat1,pat2,tiLe) lien tuc, het seam ngang/doc.
      field[fo + 21] = secondHab >= 0 && habW1 + habW2 > 0 ? habW2 / (habW1 + habW2) : 0;
      { const jc31 = cellIdx(wx, wy);
        const centerArt31 = jc31 >= 0 && (habArr[jc31] >= 0 || navSafe[jc31] || navRing[jc31] < 20);
        field[fo + 22] = centerArt31 ? 1 : (totN ? artN / totN * .4 : 0); } // dot31 artF theo o tam, void dac
      field[fo + 23] = 1 - sstep(60, 320, wallSegDist48(nav, wx, wy)); // dot48 apron dat chan tuong, het tuong troi tren co phang
      { const _vc48 = voidAt35(wx, wy);
        const _vm48 = Math.min(voidAt35(wx - 96, wy), voidAt35(wx + 96, wy), voidAt35(wx, wy - 48), voidAt35(wx, wy + 48));
        field[fo + 24] = sstep(.35, .65, _vc48) * sstep(.95, .55, _vm48); // dot48 dai dat kho ~96px doc mep void, pha duong thang mask
        // dot53 void lam mo ban kinh ~224x112 + warp macro/fine: bien alpha thanh dai chuyen ~300px
        // uon theo noise, het canh thang 384-768px cua mask bac thang (vet chu nhat bot12-14 live52
        // con nguyen sau 120 khung da nuong xong, khong phai chi chenh trang thai chunk).
        const _bx53 = wx + (macro - .5) * 560 + (fine - .5) * 220, _by53 = wy + (mid - .5) * 280 + (fine - .5) * 110; // dot76 warp vua: warp/blur rong dot75 = dai alpha ~700px phang olive song song contour chu nhat live75
        let _bv53 = 0;
        for (const [_ox53, _oy53, _w53] of [[0,0,2],[-288,0,1],[288,0,1],[0,-144,1],[0,144,1],[-144,-72,1],[144,-72,1],[-144,72,1],[144,72,1]]) // dot78 blur rong x1.5, feather mem o goc void
          _bv53 += voidAt35(_bx53 + _ox53, _by53 + _oy53) * _w53;
        field[fo + 25] = _bv53 / 10; } // dot78 warp thuan: underlay grain + san hep phu tile den, chunk trong suot o cho warp co van thay grain clone
      // blob vật cản frontier (premult để nội suy không tối viền)
      let bAmt = 0, bR = 0, bG = 0, bB = 0;
      for (let k = 0; k < fcBlobs.length; k++) {
        const bl = fcBlobs[k], dx = wx - bl.x;
        if (dx > bl.r * 1.35 || dx < -bl.r * 1.35) continue;
        const dy = (wy - bl.y) * 2;
        if (dy > bl.r * 1.35 || dy < -bl.r * 1.35) continue;
        const nd = Math.hypot(dx / bl.r, dy / bl.r);
        if (nd > 1.3) continue;
        const base = OBS_BASE[bl.kind] || OBS_BASE[1], phu = OBS_PHU[bl.kind] || OBS_PHU[1];
        // hình blob khớp đúng biên va chạm nd=1: trong biên đậm rõ vật cản, ngoài biên tan nhanh
        const amt = sstep(1.05, .93, nd + (fine - .5) * .05) * .85;
        const e = (nd - 1) / .05, rimC = OBS_RIM[bl.kind] || OBS_RIM[1];
        const rim = e > -3 && e < 3 ? Math.exp(-e * e) * .30 : 0;
        const tot = Math.min(1, amt + rim);
        if (tot > bAmt) { bAmt = tot;
          bR = lerp(lerp(base[0], phu[0], .45), rimC[0], rim) * tot;
          bG = lerp(lerp(base[1], phu[1], .45), rimC[1], rim) * tot;
          bB = lerp(lerp(base[2], phu[2], .45), rimC[2], rim) * tot; }
      }
      field[fo + 12] = bR; field[fo + 13] = bG; field[fo + 14] = bB; field[fo + 15] = bAmt;
      let qAmt = 0, qR = 0, qG = 0, qB = 0;
      for (let k = 0; k < fcPois.length; k++) {
        const q = fcPois[k], dx = wx - q.x; if (dx > 290 || dx < -290) continue;
        const dy = (wy - q.y) * 2; if (dy > 290 || dy < -290) continue;
        const dq = Math.hypot(dx, dy); if (dq > 280) continue;
        const amt = sstep(280, 85, dq + (fine - .5) * 55) * .36;
        if (amt > qAmt) { qAmt = amt; qR = q.phu[0] * amt; qG = q.phu[1] * amt; qB = q.phu[2] * amt; }
      }
      field[fo + 16] = qR; field[fo + 17] = qG; field[fo + 18] = qB; field[fo + 19] = qAmt;
    }
    // --- noise chi tiết lưới 65x65 theo tọa độ thế giới, nội suy từng pixel
    const NG = 49, nMacro = new Float32Array(NG * NG), nMid = new Float32Array(NG * NG), nFine = new Float32Array(NG * NG);
    const nDetail = new Float32Array(NG * NG), nMicro = new Float32Array(NG * NG);
    const nGrain = new Float32Array(NG * NG); // hạt nền theo lưới thế giới, không hash từng pixel (FPS)
    for (let gy = 0; gy < NG; gy++) for (let gx = 0; gx < NG; gx++) {
      const wx = x0 + gx * 16, wy = y0 + gy * 8, o = gy * NG + gx;
      nMacro[o] = noiseMacro(wx, wy);
      nMid[o] = noiseMid(wx, wy);
      nFine[o] = noiseFine(wx, wy);
      nDetail[o] = noiseDetail(wx, wy); nMicro[o] = noiseMicro(wx, wy);
      nGrain[o] = hash2(Math.floor(wx / 7), Math.floor(wy / 4), 401) - .5;
    }
    const rowField = new Float32Array(FGX * NF), Fv = new Float32Array(NF);
    // họa tiết tính hàng chẵn, hàng lẻ dùng lại khi cùng bãi (lệch 1,5 world): nửa chi phí hoaVan
    const patRow = new Float32Array(384), patKindRow = new Int32Array(384).fill(-999);
    const texMask = new Uint8Array(384 * 192); let _amax31 = 0, _amin37 = 255; // dot37 amin de khoi phuc alpha chunk mixed
    // dot112 stale-rebake ep step1, khong thi nuong lai van blocky = vong vo han
    const _step100 = ((this._dtSm89 || this._dt35 || 16) > 34 && !this._forceFull112 && !(x0 > 9000 && x0 < 21000 && y0 > 5000 && y0 < 15000)) ? 2 : 1; // dot113 gan thanh nuong step1 tu dau, het blocky roi rebake %30 seam216/220 // dot100 bake chia lat phan giai: dt cao texel 4px (1/4 vong pixel), _lod100 rebake day du khi dt<28
    for (let py = 0; py < 192; py += _step100) {
      const wy = y0 + py * 2;
      const ngy = py / 4, iy = Math.floor(ngy); let fy = ngy - iy; fy = fy * fy * (3 - 2 * fy); // dot8: nội suy mượt, hết seam gãy đạo hàm
      const rowA = iy * NG, rowB = (iy + 1) * NG;
      const fgy = py / 8, ify = Math.floor(fgy); let ffy = fgy - ify; ffy = ffy * ffy * (3 - 2 * ffy);
      for (let gx = 0; gx < FGX; gx++) {
        const a = (ify * FGX + gx) * NF, b = ((ify + 1) * FGX + gx) * NF, o = gx * NF;
        for (let c = 0; c < NF; c++) rowField[o + c] = field[a + c] + (field[b + c] - field[a + c]) * ffy;
        // dot25: kenh id bai (11/20) khong noi suy so (id trung binh lam pat nhay bac seam ngang):
        // lay hang field gan nhat, ti le tron kenh 21 van noi suy mem.
        const src = ffy < .5 ? a : b; rowField[o + 11] = field[src + 11]; rowField[o + 20] = field[src + 20];
      }
      for (let px = 0; px < 384; px += _step100) {
        const wx = x0 + px * 2, o = (py * 384 + px) * 4; // dot49 texel 2x2
        const ngx = px / 8, ix = Math.floor(ngx); let fx = ngx - ix; fx = fx * fx * (3 - 2 * fx);
        const macro = lerp(lerp(nMacro[rowA + ix], nMacro[rowA + ix + 1], fx), lerp(nMacro[rowB + ix], nMacro[rowB + ix + 1], fx), fy);
        const mid = lerp(lerp(nMid[rowA + ix], nMid[rowA + ix + 1], fx), lerp(nMid[rowB + ix], nMid[rowB + ix + 1], fx), fy);
        const fine = lerp(lerp(nFine[rowA + ix], nFine[rowA + ix + 1], fx), lerp(nFine[rowB + ix], nFine[rowB + ix + 1], fx), fy);
        const grain = lerp(lerp(nGrain[rowA + ix], nGrain[rowA + ix + 1], fx), lerp(nGrain[rowB + ix], nGrain[rowB + ix + 1], fx), fy);
        const detail = lerp(lerp(nDetail[rowA + ix], nDetail[rowA + ix + 1], fx), lerp(nDetail[rowB + ix], nDetail[rowB + ix + 1], fx), fy);
        const micro = lerp(lerp(nMicro[rowA + ix], nMicro[rowA + ix + 1], fx), lerp(nMicro[rowB + ix], nMicro[rowB + ix + 1], fx), fy);
        const fgx = px / 16, ifx = Math.floor(fgx); let ffx = fgx - ifx; ffx = ffx * ffx * (3 - 2 * ffx);
        const fa = ifx * NF, fb = (ifx + 1) * NF;
        const gxC = colGx[px], gyC = rowGy[py];
        const i = gxC < 0 || gyC < 0 || gxC >= gw || gyC >= gh ? -1 : gyC * gw + gxC;
        if (i >= 0) { for (let c = 0; c <= 10; c++) Fv[c] = rowField[fa + c] + (rowField[fb + c] - rowField[fa + c]) * ffx;
          const fc2 = (ffx < .5 ? fa : fb); Fv[11] = rowField[fc2 + 11]; Fv[20] = rowField[fc2 + 20]; // dot25 id bai cot gan nhat
          Fv[21] = rowField[fa + 21] + (rowField[fb + 21] - rowField[fa + 21]) * ffx;
          Fv[22] = rowField[fa + 22] + (rowField[fb + 22] - rowField[fa + 22]) * ffx;
          Fv[23] = rowField[fa + 23] + (rowField[fb + 23] - rowField[fa + 23]) * ffx;
          Fv[24] = rowField[fa + 24] + (rowField[fb + 24] - rowField[fa + 24]) * ffx;
          Fv[25] = rowField[fa + 25] + (rowField[fb + 25] - rowField[fa + 25]) * ffx; } // dot48 apron + mep void; dot53 void mo
        else { for (let c = 0; c <= 5; c++) Fv[c] = rowField[fa + c] + (rowField[fb + c] - rowField[fa + c]) * ffx;
               for (let c = 12; c < NF; c++) Fv[c] = rowField[fa + c] + (rowField[fb + c] - rowField[fa + c]) * ffx; }
        let R = 0, G = 0, B = 0, alpha = 255;
        if (i >= 0) {
          const trailF = Fv[7], obsF = Fv[8], waterF = Fv[9], safeF = Fv[10], hasHab = Fv[6] > .35;
          const centerHab = navWalk[i] ? habArr[i] : -1;
          // dot25: hoa tiet theo bai field (firstHab) chu khong theo o roi rac centerHab:
          // o doi bai dot ngot o ranh ngang lam seam; field + ti le tron thi tan mem.
          const kindHab = Fv[11] >= 0 ? Math.round(Fv[11]) : centerHab;
          if (navWalk[i] || navSafe[i]) {
            if (hasHab && kindHab >= 0) {
              let pat;
              const hab2 = Math.round(Fv[20]), mixHab = Fv[21], patKey = kindHab * 512 + hab2 + 1;
              if ((py & 1) && patKindRow[px] === patKey) pat = patRow[px];
              else {
                pat = hoaVan(hab.meta[kindHab].hoaVan, wx, wy, macro, mid, fine);
                // dot25: tron dung ti le w2/(w1+w2): o giua ranh pat la trung binh 2 hoa tiet,
                // qua ranh vai doi cho nhau van cung gia tri -> het seam ngang vung4.
                if (hab2 >= 0 && hab2 !== kindHab && hab.meta[hab2] && mixHab > .02)
                  pat = lerp(pat, hoaVan(hab.meta[hab2].hoaVan, wx, wy, macro, mid, fine), mixHab);
                if (!(py & 1)) { patRow[px] = pat; patKindRow[px] = patKey; }
              }
              const wetK = this._habWet[kindHab]; // dot27
              const t = wetK ? clamp01(.06 + macro * .32 + mid * .20 + pat * .60 + (detail - .5) * .32) // dot12 song/van bang/suong ro lop
                : clamp01(.10 + macro * .40 + mid * .22 + pat * .44 + (detail - .5) * .20);
              R = lerp(Fv[0], Fv[3], t); G = lerp(Fv[1], Fv[4], t); B = lerp(Fv[2], Fv[5], t);
              texMask[py * 384 + px] = this._habTexId[centerHab >= 0 ? centerHab : kindHab]; // dot51 cat that cua o nhu catAt apron: warp trong chunk vs that ngoai chunk = bac mask dung bien chunk bac/dong
              // dot25: nhuom mau vung tron theo 2 bai ke (khong theo o ring roi rac -> seam ngang ranh vung)
              const rc1 = ringRgb[hab.meta[kindHab].ring - 1];
              const rc2 = hab2 >= 0 && hab.meta[hab2] ? ringRgb[hab.meta[hab2].ring - 1] : rc1;
              if (rc1) { const rt = .04 + macro * .05, mx = rc2 ? mixHab : 0;
                R = lerp(R, lerp(rc1[0], rc2[0], mx), rt); G = lerp(G, lerp(rc1[1], rc2[1], mx), rt);
                B = lerp(B, lerp(rc1[2], rc2[2], mx), rt); }
            } else if (navRing[i] === TOTAL_RINGS) { texMask[py * 384 + px] = TEX_ID.mist; // Bồng Lai sương ngọc nhiều lớp: ngọc sâu -> sương -> trân châu + vệt vàng thưa
              const pat = hoaVan("suong", wx, wy, macro, mid, fine), t = clamp01(.18 + macro * .48 + pat * .36);
              R = lerp(30, 112, t); G = lerp(88, 170, t); B = lerp(92, 164, t); // dot14 Bong Lai ngoc sau tu nhien
              const lop2 = sstep(.52, .88, mid + pat * .18) * .17; // dot14 suong mong // lớp sương thứ hai trôi theo mid-noise
              R = lerp(R, 240, lop2); G = lerp(G, 248, lop2); B = lerp(B, 240, lop2);
              const vang = sstep(.86, .97, fine) * .16; R = lerp(R, 238, vang); G = lerp(G, 214, vang); B = lerp(B, 150, vang);
            } else { const t = clamp01(.08 + macro * .42 + mid * .22 + (fine - .5) * .3); // dot31 void trong orig: mau bai ke (Fv) co van, khong be phang
              R = lerp(Fv[0], Fv[3], t); G = lerp(Fv[1], Fv[4], t); B = lerp(Fv[2], Fv[5], t);
              texMask[py * 384 + px] = TEX_ID.grass; }
            // ánh sáng có hướng (tây-bắc sáng, đông-nam trầm) + lớp sâu macro/mid:
            // nền có khối, không mảng phẳng (chuẩn hình ảnh VL1)
            const light = .90 + macro * .12 + (mid - .5) * .10 + (fine - .5) * .08 + (detail - .5) * .15 + (micro - .5) * .09
              + Math.sin((wx - wy * 2) / 1400) * .025; // giu nguyen cong thuc sang goc
            const br = light + (grain - .5) * .23; // dot33 tach dong: comment dot32 nuot R*=br lam nen phang tint
            R *= br; G *= br; B *= br;
            // dot8: bụi cỏ/sỏi/hoa + bọt bờ nước theo sinh cảnh, hạt thật ở cỡ người chơi
            // dot9: speckle thưa + gom cụm theo detail-noise (không chấm đều), bờ nước có dải cát ướt + bọt
            const spk = micro * .62 + grain + .19; // dot25: speckle tu noise san co, bo hash2 tung pixel (bake nhanh hon)
            if (waterF > .06 && waterF < .72) {
              const wet = sstep(.06, .30, waterF) * (1 - sstep(.45, .72, waterF)) * .38; // cát/bùn ướt ven bờ
              R = lerp(R, 172, wet); G = lerp(G, 152, wet); B = lerp(B, 110, wet);
              const foam = sstep(.58, .98, detail + (micro - .5) * .65) * sstep(.04, .55, waterF) * .20; // dot22 (giu tu dot16) bo mem het bac thang
              R = lerp(R, 236, foam); G = lerp(G, 242, foam); B = lerp(B, 230, foam); }
            else if (detail > .60 && spk > .980) { const a = .11 + micro * .08; R = lerp(R, 42, a); G = lerp(G, 66, a); B = lerp(B, 36, a); } // dot12 speckle rat thua gom cum
            else if (detail < .40 && spk < .015) { const a = .09 + detail * .07; R = lerp(R, 226, a); G = lerp(G, 214, a); B = lerp(B, 170, a); }
            // bóng bìa vật cản đổ lên đất đi được: hết mảng chữ nhật dưới cây/đá
            const shade = sstep(.06, .55, obsF + (fine - .5) * .28) * .12; // bóng bìa nhẹ, không mảng tối // đất đi được không tối như vật cản
            R = lerp(R, 34, shade); G = lerp(G, 46, shade); B = lerp(B, 30, shade);
            // dot25: phia dat hoi tu ve mau bo uot khi gan vat can/nuoc (obsF~.5 o mep o):
            // hai phia branch gap nhau cung tong, het seam ngang thang theo o o bo song vung4.
            if (obsF > .14 && waterF > .02) { const shore = sstep(.14, .52, obsF + (detail - .5) * .20) * .62; // dot27 hoi tu manh hon ve mau bo chung, het seam doc mep o
              const sR = 130, sG = 148, sB = 109; // dot26 mot mau bo duy nhat moi phia (khac mau theo loai = seam 62)
              R = lerp(R, sR, shore); G = lerp(G, sG, shore); B = lerp(B, sB, shore); }
            if (!navSafe[i] && safeF > 0) { const st = safeF * .32; // mềm biên thành
              R = lerp(R, 206, st); G = lerp(G, 190, st); B = lerp(B, 148, st); }
          } else {
            // --- obstacle nước/đá/rừng: họa tiết riêng + nhuốm màu habitat quanh + viền bờ/bìa
            const ob = navObs[i] || 1, base = OBS_BASE[ob], phu = OBS_PHU[ob];
            texMask[py * 384 + px] = ob === 3 ? TEX_ID.water : ob === 2 ? TEX_ID.rock : TEX_ID.grass; // dot28 vat can rung dung texture co, het mang toi thang
            let pat;
            if ((py & 1) && patKindRow[px] === 1000 + ob) pat = patRow[px];
            else { pat = hoaVan(OBS_KIND[ob], wx, wy, macro, mid, fine);
              if (!(py & 1)) { patRow[px] = pat; patKindRow[px] = 1000 + ob; } }
            const t = clamp01(.12 + macro * .32 + mid * .17 + pat * .38 + (detail - .5) * .22);
            R = lerp(base[0], phu[0], t); G = lerp(base[1], phu[1], t); B = lerp(base[2], phu[2], t);
            if (hasHab) { const tt = ob === 3 ? .40 : .58; // dot31 vat can giu tong rieng // dot28 vat can tan vao tong bai, het mang xam chu nhat // dot6: vật cản là địa hình nhuộm tông bãi, không blob tối độc lập
              R = lerp(R, Fv[0], tt); G = lerp(G, Fv[1], tt); B = lerp(B, Fv[2], tt); }
            else if (navRing[i] === TOTAL_RINGS) { // vật cản Bồng Lai: đá/hồ ngọc trong sương, không blob nâu đen
              const tt = ob === 3 ? .72 : .82;
              R = lerp(R, ob === 3 ? 96 : 128, tt); G = lerp(G, ob === 3 ? 168 : 182, tt); B = lerp(B, ob === 3 ? 176 : 168, tt); }
            // dot12: vat can trong/ngoai map goc xu ly GIONG NHAU (feather/rim duoi), khong con dai hoa bien bbox tao canh chu nhat
            const br = .82 + fine * .16 + detail * .22 + micro * .10 + grain * .07; R *= br; G *= br; B *= br; // dot8 tán/vân đá có hạt
            const walkF = 1 - obsF;
            // dot25: feather manh hon o mep (walkF cao) de phia vat can gap mau bo phia dat
            const feather = Math.min(.72, sstep(.02, .50, walkF + (detail - .5) * .38) * .75); // dot31 feather vua, khong hoa tan vat can // dot27
            if (hasHab && feather > 0) { R = lerp(R, Fv[0], feather); G = lerp(G, Fv[1], feather); B = lerp(B, Fv[2], feather); }
            // dot27: vat can khong habitat (nuoc hab=-1) truoc day khong feather -> seam ngang
            // thang o mep song; hoi tu ve cung mau bo voi phia dat theo walkF.
            const _shore27 = ob === 3 ? sstep(.02, .50, walkF + (detail - .5) * .30) * .58 : 0; // dot28
            R = lerp(R, 130, _shore27); G = lerp(G, 148, _shore27); B = lerp(B, 109, _shore27);
            // dot25: rim bot bo ti le nghich feather: mep o khong con dai sang cat ngang seam
            const rim = sstep(.04, .78, walkF + (mid - .5) * .34) * (ob === 3 ? .20 : .12) * (1 - feather * .75);
            const rimC = OBS_RIM[ob];
            R = lerp(R, rimC[0], rim); G = lerp(G, rimC[1], rim); B = lerp(B, rimC[2], rim);
          }
          // --- đường mòn/cầu mềm: đậm ở tâm, vai đường tan dần, mép xói theo noise (không nổi)
          const centerTrail = !!(trailMask[i] || (conn && conn[i]) || navTrail[i]);
          let trailAmt = clamp01(trailF * 2.4) * .9; // dot31 duong lien tuc
          trailAmt = clamp01(trailAmt * (.86 + .28 * sstep(.18, .82, fine + (macro - .5) * .3)));
          if (centerTrail) trailAmt = Math.max(trailAmt, .78); // dot31 tam duong khong dut theo noise
          if (trailAmt > .02 && !navSafe[i]) { if (centerTrail) texMask[py * 384 + px] = TEX_ID.dry; // dot51 trail cat theo o that, khop catAt apron
            const bridge = waterF > .32; // qua nước = cầu gỗ/đá, có vệt ván
            let tR = 208, tG = 170, tB = 112; // dot28 duong dat nau ro
            if (hasHab) { tR = lerp(tR, Fv[3], .15); tG = lerp(tG, Fv[4], .15); tB = lerp(tB, Fv[5], .15); }
            if (bridge) { const plank = .86 + Math.sin(wx / 15) * .10 + grain * .08;
              tR = 152 * plank; tG = 130 * plank; tB = 98 * plank; }
            const wear = .92 + fine * .14 + grain * .05;
            R = lerp(R, tR * wear, trailAmt); G = lerp(G, tG * wear, trailAmt); B = lerp(B, tB * wear, trailAmt);
            if (!bridge) { const rut = sstep(.55, .95, trailF) * .16; // rãnh mòn giữa đường, vai sáng hai bên
              R *= 1 - rut; G *= 1 - rut; B *= 1 - rut;
              const shoulder = sstep(.12, .38, trailF) * (1 - sstep(.5, .8, trailF)) * .10;
              R = lerp(R, 232, shoulder); G = lerp(G, 218, shoulder); B = lerp(B, 178, shoulder); }
          }
          // --- sân POI tan vào nền theo màu phụ của bãi; đấu trường có vòng sân
          for (let k = 0; k < pois.length; k++) {
            const q = pois[k], dx = wx - q.x; if (dx > 310 || dx < -310) continue;
            const dy = (wy - q.y) * 2; if (dy > 310 || dy < -310) continue;
            const dq2 = dx * dx + dy * dy; if (dq2 > 90000) continue;
            const dq = Math.sqrt(dq2);
            const amt = sstep(300, 90, dq + (fine - .5) * 60) * (q.arena ? .5 : .34);
            R = lerp(R, q.phu[0], amt); G = lerp(G, q.phu[1], amt); B = lerp(B, q.phu[2], amt);
            if (q.arena && Math.abs(dq - 132) < 60) { const e = (dq - 132) / 17, ringAmt = Math.exp(-e * e) * .45;
              R = lerp(R, 232, ringAmt); G = lerp(G, 196, ringAmt); B = lerp(B, 140, ringAmt); }
          }
          // dot15: alpha=0 trong khung thanh kin (art goc day du nha/tuong/cong), feather mem ngoai khung.
          // Ban cu theo safeF phu xanh ~72% bbox thanh vi nha/tuong la o chan khong phai safe.
          const CD = nav.cityDist, CITY = nav.city;
          if (CITY) { // dot26: trong khung thanh alpha=0 tuyet doi (anh Huy goc dong nam: co phu loang duong da vi feather theo dist-to-safe)
            const dxr = Math.max(CITY.x0 - wx, 0, wx - CITY.x1), dyr = Math.max(CITY.y0 - wy, 0, wy - CITY.y1);
            const dr = Math.hypot(dxr, dyr * 2), dc = dr + (dr > 0 ? (fine - .5) * 120 + (mid - .5) * 70 : -999);
            alpha = Math.round(255 * sstep(0, 560, dc));
            // dot30 bo alpha trail trong thanh: chunk thanh trong, art duong goc hien nguyen
            // dot28: trong map goc alpha nen chi 35% cho art goc (duong/co/cay) hien qua,
            // feather ra ngoai bien goc 560: het mang phang/seam thang o mep bac + mang xam 198/210
            const _ow28 = nav.orig ? nav.orig.w : 28032, _oh28 = nav.orig ? nav.orig.h : 19584;
            const _odx28 = Math.max(-wx, 0, wx - _ow28), _ody28 = Math.max(-wy, 0, wy - _oh28);
            const _od29 = Math.hypot(_odx28, _ody28 * 2);
            // dot29: trong map goc alpha chi 12% (35% cu nhuom tint tren tile/mini + mang toi);
            // feather ngoai bien 2400 iso (560 cu tao dai seam ngang sat y=0), mau hoi tu mau mep mini.
            // dot31 alpha theo ART that, khong theo rect goc: trong orig ma void (tile den hinh thoi,
            // ring/hab=-1) thi procedural dac; ngoai orig dac ngay (feather 1400 cu nhan chet van
            // tren fill #5c6e4a o-liu phang dai bac 165/216). Art that trong orig alpha=0 nguyen.
            const _art31 = Math.max(Fv[22] || 0, navSafe[i] ? 1 : 0);
            const _void35 = voidAt35(wx, wy); // dot35 void that tu mask tile
            if (_od29 === 0) { // dot36 alpha trong map goc = mask void, bo art31 (198/210 alpha 241-255 phu art that)
              // dot48 bien void uon theo noise the gioi (chi xoi vao phia void, alpha=0 tren art):
              // mask goc la doan thang truc toa do dai 768-1488px o bot15/30, feather 14px cu
              // de vien o vuong thang tuyet doi ke ca khi da nuong xong.
              const _voidF48 = sstep(.35, .65, _void35);
              // dot49 warp DOI bien alpha chinh (dot48 max() giu bien thang tuyet doi, warp chi them quang):
              // offset da octave ~+-160/80 world, alpha theo void da warp tron 25% goc; void sau dac, art sau 0.
              const _voidWarp48 = voidAt35(wx + (macro - .5) * 400 + (fine - .5) * 200 + (detail - .5) * 72, // dot71 warp gap doi: bien void thang truc toa do = o co chu nhat live70
                                           wy + (mid - .5) * 200 + (fine - .5) * 100 + (detail - .5) * 36);
              const _voidMix49 = _voidWarp48 * .65 + _void35 * .35; // dot50 warp doi xung vua, het quang sang tren art
              // dot53 alpha theo void MO (kenh field 25) tron warp: dai chuyen rong uon noise,
              // san hep .45/.58 cu giu phu tile den o loi void sau (void35~1 thi alpha=255).
              const _voidA53 = _voidMix49 * .20 + (Fv[25] || 0) * .80; // dot75 alpha bam field blur/warp la chinh
              // dot73 mang co chu nhat bot31: san alpha theo void35 (mask nhi phan, bien
              // thang truc tile goc x=10752) lam alpha nhay 253->29 dung bien chunk/tile
              // du voidA53 mo lien tuc. Bo san void35: alpha chi theo voidA53 (warp+blur
              // 224px) thi dai chuyen ~300px uon noise, underlay inpaint phu tile den
              // o dai alpha<255. Sau void voidA53~1 alpha van 255.
              alpha = Math.max(Math.round(255 * sstep(.08, .55, _voidA53)), Math.round(255 * sstep(.25, .60, sampleCov79(this._cov79, wx, wy)))); // dot79 coverage goc void // dot78 feather rong hon o goc void (sau78f goc chu nhat toi bot04) // dot78 BO san void35 (mask thang = contour bot04/09/27/28/31 dot77): alpha chi theo field warp+blur, underlay grain clone cung tile/mapping phu dai feather nen khong lo blob olive nhu sau77a
              if ((Fv[25] || 0) > .5 || alpha > 64) texMask[py * 384 + px] = TEX_ID.grass; // dot77 pixel alpha cao trong rect goc phai la co clone (texMask rock/dry habitat + overlay chuan hoa mean116 = dai xam bien chunk bot09/31); apron chan tuong Fv23 gan sau van ghi de
              const _voidCol48 = sstep(.15, .70, _voidA53); // dot77 mau void doc theo alpha dot77
              if (_void35 > .12 && hasHab) { const _kv36 = _voidCol48 * .08; // dot50 giam hoi tu mau bai bao hoa
                R = lerp(R, Fv[0], _kv36); G = lerp(G, Fv[1], _kv36); B = lerp(B, Fv[2], _kv36); }
              if (_void35 > .12 && this._origFill) { const _oc35 = this._fillAt(wx, wy); // dot50 mau art inpaint dia phuong thay mini void toi (27,34,12)
                if (_oc35) { const _kv35 = (.72 + .23 * Math.min(1, (Fv[24] || 0) * 1.6)) * _voidCol48; // dot53 mau void bam inpaint art manh hon
                  R = lerp(R, _oc35[0], _kv35); G = lerp(G, _oc35[1], _kv35); B = lerp(B, _oc35[2], _kv35); } }
              if (_voidCol48 > 0) { // dot48 pha mang lon co kho/la rung + sang co + apron mep/chan tuong: ruot void co khoi nhu art ke
                const _patch48 = sstep(.32, .78, macro * .52 + mid * .48);
                const _dry48 = .06 * _voidCol48 * (.35 + .65 * _patch48); // dot50 dich kho gan mean art (84,85,49)
                R = lerp(R, 104, _dry48); G = lerp(G, 94, _dry48); B = lerp(B, 60, _dry48);
                const _mp76 = .22 * _voidCol48; // dot76 bien thien macro nau/xanh nhu art (void deu mau = mang phang du mean khop)
                R = lerp(R, lerp(68, 112, _patch48), _mp76); G = lerp(G, lerp(92, 88, _patch48), _mp76); B = lerp(B, lerp(42, 58, _patch48), _mp76);
                const _bright48 = 0 * _voidCol48 * sstep(.45, .85, detail * .6 + fine * .4);
                R = lerp(R, 104, _bright48); G = lerp(G, 118, _bright48); B = lerp(B, 62, _bright48); // dot74 bot xanh void
                const _apron48 = Math.max(.10 * (Fv[24] || 0), .08 * _voidCol48 * (1 - _voidCol48) * 4) * (.55 + .45 * mid); // dot50 bo vien toi bam contour alpha
                R = lerp(R, 94, _apron48); G = lerp(G, 94, _apron48); B = lerp(B, 58, _apron48);
                const _wall48 = .12 * (Fv[23] || 0) * _voidCol48 * (.6 + .4 * fine);
                R = lerp(R, 124, _wall48); G = lerp(G, 104, _wall48); B = lerp(B, 64, _wall48);
                const _moist48 = .05 * _voidCol48 * sstep(.68, .25, _patch48);
                R = lerp(R, 78, _moist48); G = lerp(G, 84, _moist48); B = lerp(B, 48, _moist48); // dot74 bot xanh void
                const _tone48 = 0 * _voidCol48; // dot75 tone void nhe (dot74 .18 + kep am = nau hon art)
                R = lerp(R, 128, _tone48); G = lerp(G, 106, _tone48); B = lerp(B, 66, _tone48); // dot74 tong void am nhu co kho
                const _sp48 = 1 + ((micro - .5) * .25 + (detail - .5) * .15 + (hash2(px + cx * 384, py + cy * 192, 733) - .5) * .10) * _voidCol48; // dot74 speckle void manh nhu hat co kho art ke, het mang min
                R *= _sp48; G *= _sp48; B *= _sp48;
                const _h49 = hash2(px + cx * 384, py + cy * 192, 1499); // dot49 hat mau tung texel nhu co kho art goc
                if (_h49 > .80) { const _k49 = .08 * _voidCol48; R = lerp(R, 136, _k49); G = lerp(G, 114, _k49); B = lerp(B, 62, _k49); }
                else if (_h49 < .20) { const _k49 = .07 * _voidCol48; R = lerp(R, 40, _k49); G = lerp(G, 58, _k49); B = lerp(B, 30, _k49); }
                R *= 1 + .08 * _voidCol48; G *= 1 - .04 * _voidCol48; } // dot76 void R>=G nhu art co kho (grass overlay lam G>R xanh bao hoa) // dot75 bot day R void (audit75 void +20R so art)
              if (alpha > 64) { const _kg77 = .82 * alpha / 255; R = lerp(R, 88, _kg77); G = lerp(G, 87, _kg77); B = lerp(B, 50, _kg77); } // dot77 nen pixel alpha cao = tong co goc (nen habitat da xam lo qua mask co ~.5 o bien chunk = dai xam 114,114,96 bot09 probe77)
              if (trailF <= .12 && this._origMini && _void35 < .5) { const _oc31 = this._origAt(Math.max(24, Math.min(_ow28 - 24, wx)), Math.max(24, Math.min(_oh28 - 24, wy)));
                if (_oc31) { const _edge32 = Math.min(wx, wy * 2, _ow28 - wx, (_oh28 - wy) * 2);
                  const _k31 = Math.max(_art31 * .45, (1 - _art31) * (1 - sstep(0, 2600, _edge32)) * .85) * (1 - _void35);
                  R = lerp(R, _oc31[0], _k31); G = lerp(G, _oc31[1], _k31); B = lerp(B, _oc31[2], _k31); } } }
            if (_od29 > 0 && _od29 < 5200 && trailF <= .12 && this._origMini) { const _oc29 = this._origAt(Math.max(24, Math.min(_ow28 - 24, wx)), Math.max(24, Math.min(_oh28 - 24, wy)));
              // dot35 mep void (mask mep cao) khong keo mau ve mini toi: giu mau bai lien voi void da phu phia trong
              const _edgeVoid35 = voidAt35(Math.max(24, Math.min(_ow28 - 24, wx)), Math.max(24, Math.min(_oh28 - 24, wy)));
              if (_edgeVoid35 > .5 && hasHab) { const _kv37 = .7 * (1 - sstep(0, 1536, _od29)); // dot37 hoi tu mau bai ca phia ngoai bien, khop .7 phia trong
                R = lerp(R, Fv[0], _kv37); G = lerp(G, Fv[1], _kv37); B = lerp(B, Fv[2], _kv37); }
              if (_oc29) { const _k29 = _edgeVoid35 > .5 ? .38 * (1 - sstep(0, 1536, _od29)) : (1 - sstep(0, 5200, _od29)) * .85 * (1 - _edgeVoid35); // dot36 khop pha 38% phia nam, het bac mau y=0
                R = lerp(R, _oc29[0], _k29); G = lerp(G, _oc29[1], _k29); B = lerp(B, _oc29[2], _k29); const _sp32 = 1 + (hash2(px + cx * 384, py + cy * 192, 977) - .5) * .12 * (1 - sstep(0, 2600, _od29)); R *= _sp32; G *= _sp32; B *= _sp32; } }
            // dot54 apron chan tuong o vung void (bot23/26/27 apron sang dut cut, chan
            // tuong clone dung tren co phang): tint dat da kho sat truc tuong. Hao/ho
            // nuoc goc trong thanh (bot16/17/26/27) KHONG lap o day: thu lap dai 520px
            // tao vet apron chu nhat ro hon nuoc (khung sau bot17), can Huy chot lap ho
            // hay giu ho trong thanh truoc khi lam tiep.
            if (_od29 === 0 && (Fv[23] || 0) > .02 && _void35 > .3) {
              const _k54 = .45 * (Fv[23] || 0);
              R = lerp(R, 122, _k54); G = lerp(G, 106, _k54); B = lerp(B, 68, _k54);
              if ((Fv[23] || 0) > .55) texMask[py * 384 + px] = TEX_ID.dry;
            }
            // dot28: hanh lang cong/duong goc alpha ve 0 o tam duong, feather 560 hai ben:
            // duong dat ngoai cong dong nam hien nguyen art goc, khong con lop co 35% phu len.
            if (_od29 === 0 && wx > CITY.x0 - 2600 && wx < CITY.x1 + 2600 && wy > CITY.y0 - 1600 && wy < CITY.y1 + 1600) {
              const _gd28 = gateDist28(nav.orig?.cong, wx, wy);
              if (_gd28 < 720) alpha = Math.max(alpha,
                Math.round(alpha * sstep(300, 720, _gd28))); } } // dot48 giu alpha warp, hanh lang cong khong khoet den o void
          else if (CD) { const gx = gxC - CD.gx0, gy = gyC - CD.gy0;
            const dc = (gx >= 0 && gy >= 0 && gx < CD.W && gy < CD.H ? CD.d[gy * CD.W + gx] : 4000)
              + (fine - .5) * 180 + (mid - .5) * 110;
            alpha = Math.round(255 * sstep(140, 560, dc)); }
          else alpha = Math.round(255 * sstep(.80, -.02, safeF + (fine - .5) * .24 + (mid - .5) * .14));
        } else {
          // --- frontier/vành 11 vô tận: màu chunk blend + họa tiết + blob/POI trường + đường mòn mềm
          texMask[py * 384 + px] = fcTexId; // dot27
          const pat = hoaVan(fc.hoaVan, wx, wy, macro, mid, fine);
          const t = clamp01(.10 + macro * .42 + mid * .24 + pat * .46);
          R = lerp(Fv[0], Fv[3], t); G = lerp(Fv[1], Fv[4], t); B = lerp(Fv[2], Fv[5], t);
          const br = .90 + fine * .16 + grain * .06; R *= br; G *= br; B *= br;
          const bAmt = Fv[15];
          if (bAmt > .01) { R = R * (1 - bAmt) + Fv[12]; G = G * (1 - bAmt) + Fv[13]; B = B * (1 - bAmt) + Fv[14]; }
          const dTrail = trailDistFrontier(wx, wy); // cùng công thức va chạm: vệt đường khớp bề rộng đi được
          const trailAmt = sstep(70, 38, dTrail + (fine - .5) * 24) * .78;
          if (trailAmt > .02) { R = lerp(R, 198, trailAmt); G = lerp(G, 180, trailAmt); B = lerp(B, 134, trailAmt); }
          const qAmt = Fv[19];
          if (qAmt > .01) { R = R * (1 - qAmt) + Fv[16]; G = G * (1 - qAmt) + Fv[17]; B = B * (1 - qAmt) + Fv[18]; }
        }
        { const _gr38 = 1 + (hash2(px + cx * 384, py + cy * 192, 977) - .5) * .20; R *= _gr38; G *= _gr38; B *= _gr38; } // dot49 grain manh hon bu upscale // dot43 grain manh hon, void co hat nhu art ke, het be phang xanh mo chu nhat live42
        for (let _by100 = 0; _by100 < _step100; _by100++) for (let _bx100 = 0; _bx100 < _step100; _bx100++) {
          const _o100 = ((py + _by100) * 384 + px + _bx100) * 4;
          d[_o100] = R; d[_o100 + 1] = G; d[_o100 + 2] = B; d[_o100 + 3] = alpha;
          texMask[(py + _by100) * 384 + px + _bx100] = texMask[py * 384 + px]; }
        if (alpha > _amax31) _amax31 = alpha; if (alpha < _amin37) _amin37 = alpha;
      }
    }
    g.putImageData(img, 0, 0);
    // dot50 chunk vung goc: nang canvas 768x384 (1px/world) truoc overlay -> van texture native,
    // gradient 1px void/art 0,23 cu do texel 2px + overlay keo 2x. Chunk xa goc giu 384x192.
    const _S50 = (((this._dtSm89 || this._dt35 || 16) <= 34 || (x0 > 9000 && x0 < 21000 && y0 > 5000 && y0 < 15000)) && x0 < 28032 + 384 && x0 + CHUNK_W > -384 && y0 < 19584 + 192 && y0 + CHUNK_H > -192) ? 2 : 1; // dot109 chunk quanh thanh native bat ke dt (het LOD lan seam216/202, bake1 lan ngan sach10ms); xa thanh dt cao nua phan giai dot100
    if (_S50 === 2 && _amax31 > 0) { const _big50 = document.createElement("canvas");
      _big50.width = 768; _big50.height = 384; const _bg50 = _big50.getContext("2d");
      _bg50.imageSmoothingEnabled = true; _bg50.drawImage(cv, 0, 0, 768, 384);
      cv = _big50; }
    const _g50 = cv.getContext("2d");
    // dot9: phủ texture ô nền gốc theo mặt nạ sinh cảnh (overlay+multiply nhẹ, offset theo world)
    // dot27: chunk nam tron trong khung thanh (alpha=0) thi bo overlay han: overlay/multiply
    // tren pixel trong suot van cong alpha xanh la phu duong da goc (QA stub drawImage no-op sot).
    const _CITY27 = nav.city;
    const _trongThanh27 = _CITY27 && x0 >= _CITY27.x0 && y0 >= _CITY27.y0 && x0 + CHUNK_W <= _CITY27.x1 && y0 + CHUNK_H <= _CITY27.y1;
    if (_amax31 === 0) { cv = { cityEmpty: true, width: 0, height: 0, _texVer: this._texVer || 0, _catMask: 0, _texMask: 0 };
      this.groundCache.set(key, cv); return cv; } // dot31 chunk alpha0 (art goc) khong ve/bake lai
    if (this.groundTex) { // dot37 overlay ca void trong khung thanh (chunk alpha0 da return tren, art duoc khoi phuc alpha duoi)
      const _alphaGoc27 = new Uint8Array(384 * 192);
      for (let k = 0; k < 384 * 192; k++) _alphaGoc27[k] = d[k * 4 + 3];
      const _preOverlay48 = _amin37 < 255 ? _g50.getImageData(0, 0, 384 * _S50, 192 * _S50).data : null; // dot72 bo copy thua
      // dot26: apron 16 texel moi phia lay texMask that cua chunk ke (cell lookup theo toa do
      // the gioi) -> mask blur khong bi cat o bien chunk (goc seam khung + mang xam dot25).
      // Bo nguong counts (nhi phan theo chunk), nz chi pha vung chuyen tiep (khong ghost),
      // period texture 173/157 khac kich thuoc chunk (pha khong khoa luoi chunk).
      const APX = 32, APY = 16, AW = 384 + APX * 2, AH = 192 + APY * 2; // dot49 apron 64x32 world o texel 2px
      const catAt = (wx2, wy2) => { // dot77 apron tinh field25 warp+blur nhu texMask trong chunk (blur khong warp cu lech nguong .5 = bac category dung bien chunk, dai xam dry tran vao void bot09/31)
        if (wx2 >= 0 && wy2 >= 0 && wx2 < (nav.orig?.w || 28032) && wy2 < (nav.orig?.h || 19584)) {
          const _vb77 = (voidAt35(wx2, wy2) * 2 + voidAt35(wx2 - 192, wy2) + voidAt35(wx2 + 192, wy2)
            + voidAt35(wx2, wy2 - 96) + voidAt35(wx2, wy2 + 96)) / 6;
          if (_vb77 > .85) return TEX_ID.grass;
          if (_vb77 > .15) { const _ma77 = valueNoise(wx2, wy2, 460, 230, 71), _mi77 = valueNoise(wx2, wy2, 165, 82, 97), _fi77 = valueNoise(wx2, wy2, 52, 26, 131);
            const _bx77 = wx2 + (_ma77 - .5) * 560 + (_fi77 - .5) * 220, _by77 = wy2 + (_mi77 - .5) * 280 + (_fi77 - .5) * 110;
            let _bv77 = 0; for (const [_ox77, _oy77, _w77] of [[0,0,2],[-288,0,1],[288,0,1],[0,-144,1],[0,144,1],[-144,-72,1],[144,-72,1],[-144,72,1],[144,72,1]])
              _bv77 += voidAt35(_bx77 + _ox77, _by77 + _oy77) * _w77;
            if (_bv77 / 10 > .5) return TEX_ID.grass; } }
        const j = cellIdx(wx2, wy2); if (j < 0) return fcTexId; // dot27
        if (!navSafe[j] && (nav.trail[j] || this.hab.trailMask[j] || nav.connectorMask?.[j])) return TEX_ID.dry; // dot51 apron cung cat trail nhu trong chunk
        if (!navWalk[j] && !navSafe[j]) { const ob = navObs[j] || 1; return ob === 3 ? TEX_ID.water : ob === 2 ? TEX_ID.rock : TEX_ID.grass; }
        const hj = habArr[j]; return hj >= 0 ? this._habTexId[hj] : TEX_ID.grass; }; // dot48 hab=-1 khong tra 0 (mask tut o bien chunk = vien vuong)
      const texApron = new Uint8Array(AW * AH);
      for (let py = 0; py < AH; py++) for (let px = 0; px < AW; px++) {
        const cxp = px - APX, cyp = py - APY;
        texApron[py * AW + px] = (cxp >= 0 && cyp >= 0 && cxp < 384 && cyp < 192)
          ? texMask[cyp * 384 + cxp] : catAt(x0 + cxp * 2, y0 + cyp * 2); }
      let _catMask27 = 0; for (let k = 0; k < texApron.length; k++) if (texApron[k]) _catMask27 |= 1 << texApron[k];
      cv._catMask = _catMask27; cv._texMask = _catMask27 & (this._texLoadedMask || 0);
      // dot27: dem mask 1 luot cho moi category (truoc: moi cat quet apron 224x224 hai lan)
      const _maskCnt27 = new Uint16Array(56 * 56 * 11); // dot77 o mask 8x4 texel = 16x8 world (28 cu lan category 64px qua bien chunk = dai xam)
      for (let my = 0; my < 56; my++) for (let mx = 0; mx < 56; mx++)
        for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 8; dx++) {
          const _id27 = texApron[(my * 4 + dy) * AW + mx * 8 + dx];
          if (_id27) _maskCnt27[(my * 56 + mx) * 11 + _id27]++; }
      const _want40 = Object.entries(TEX_ID).map(([cat, id]) => { let cnt = 0;
        for (let k = 0; k < 56 * 56; k++) cnt += _maskCnt27[k * 11 + id]; return [cat, id, cnt]; })
        .filter((c) => c[2] > 0).sort((a, b) => b[2] - a[2]).slice(0, 8); // dot43 bo nguong cnt: chunk giua 3 diem live42 texWant=2 (chi co) trong khi chunk ke 130 (co+da) -> thieu lop da nguyen chunk = chu nhat xanh mo; mask apron lien tuc nen ve moi cat co mat thi overlay lien qua bien
      // dot72 GOC stale vinh vien live71: dot71 ep 8 cat vao _texMask nhung _texWant chi ep grass/dry
      // -> (want&loaded)!==mask mai mai, moi chunk stale rebake moi khung, FPS 2-4 + seam tron trang thai.
      // Overlay dung MOI cat co mask that (cnt>0, bo cat top8) - cat cnt=0 lop trong suot, ve chi ton bake.
      const _allCat72 = Object.entries(TEX_ID).map(([cat, id]) => { let cnt = 0;
        for (let k = 0; k < 56 * 56; k++) cnt += _maskCnt27[k * 11 + id]; return [cat, id, cnt]; }).filter((c) => c[2] > 0);
      cv._texWant = _allCat72.reduce((m2, c) => m2 | (1 << c[1]), 0);
      let _cats31 = _allCat72.filter((c) => this.groundTex[c[0]]);
      if (x0 > -768 && y0 > -384 && x0 < (nav.orig?.w || 28032) && y0 < (nav.orig?.h || 19584) && _cats31.some((c) => c[0] === "grass"))
        _cats31 = _cats31.filter((c) => c[0] === "grass"); // dot77 chunk rect goc chi lop co clone: overlay rock/dry chuan hoa mean116 tren nen co = dai xam bien chunk bot09/31 (probe77 texWant grass+rock, px 116,110,93)
      _cats31.sort((a, b) => (a[0] === "grass") - (b[0] === "grass") || a[1] - b[1]); // dot77 lop co clone ve CUOI phu overlay dry/rock tran vao void o bien chunk (mask apron catAt lech texMask = dai xam 64px bot09/31); thu tu co dinh nhu dot51
      cv._texMask = _allCat72.filter((c) => this.groundTex[c[0]]).reduce((m2, c) => m2 | (1 << c[1]), 0); // dot77 cat bi bo co y o chunk rect goc van tinh da ve, khong stale rebake vinh vien; stale chi khi texture muon da tai ma chua ve (dot38)
      for (const [cat, id] of _cats31) { const tex = this.groundTex[cat];
        const _LS77 = (cat === "grass" && this._grassTile76 && _S50 === 2) ? 2 : 1; // dot77 lop co native 1px/world (nua do phan giai dot76 = void mo hon art ke)
        const layer = document.createElement("canvas"); layer.width = AW * _LS77; layer.height = AH * _LS77;
        const lg = layer.getContext("2d");
        const PW = 128 * _LS77, PH = 116 * _LS77; // dot76 period 256x232 world, texture co chi tiet native hon
        const oxT = -((((x0 - APX * 2) / 2 * _LS77) % PW) + PW) % PW, oyT = -((((y0 - APY * 2) / 2 * _LS77) % PH) + PH) % PH;
        if (cat === "grass" && this._grassTile76) { const _mx76 = (cx & 1) ? -1 : 1, _my76 = (cy & 1) ? -1 : 1;
          lg.save(); lg.translate((APX + (_mx76 < 0 ? 384 : 0)) * _LS77, (APY + (_my76 < 0 ? 192 : 0)) * _LS77); lg.scale(_mx76, _my76);
          lg.drawImage(this._grassTile76, 0, 0, 768, 384, 0, 0, 384 * _LS77, 192 * _LS77); lg.restore(); // dot77 guong Y cung nua tile (dot76 doi nua theo parity = canh thang bot09 y=7680); restore PHAI truoc comment, sau comment thi transform guong an vao pattern apron+mask = dai xam bien chunk
          for (let ty = oyT - PH; ty < AH * _LS77; ty += PH) for (let tx = oxT - PW; tx < AW * _LS77; tx += PW)
            if (tx + PW <= APX * _LS77 || tx >= (APX + 384) * _LS77 || ty + PH <= APY * _LS77 || ty >= (APY + 192) * _LS77) lg.drawImage(tex, tx, ty, PW, PH);
        } else for (let ty = oyT - PH; ty < AH * _LS77; ty += PH) for (let tx = oxT - PW; tx < AW * _LS77; tx += PW)
          lg.drawImage(tex, tx, ty, PW, PH);
        const MW = 56, maskCv = document.createElement("canvas"); maskCv.width = MW; maskCv.height = MW;
        const mg = maskCv.getContext("2d"), mimg = mg.createImageData(MW, MW);
        for (let my = 0; my < MW; my++) for (let mx = 0; mx < MW; mx++) {
          const hit = _maskCnt27[(my * 56 + mx) * 11 + id]; // dot77 mask min nhu dem
          const o = (my * MW + mx) * 4, hf = hit / 32;
          const nz = hash2(Math.floor((x0 + (mx * 8 - APX) * 2) / 16), Math.floor((y0 + (my * 4 - APY) * 2) / 8), 733) - .5;
          mimg.data[o + 3] = Math.max(0, Math.min(255, Math.round((hf + nz * hf * (1 - hf) * 1.2) * 255))); }
        mg.putImageData(mimg, 0, 0);
        lg.globalCompositeOperation = "destination-in";
        lg.imageSmoothingEnabled = true; lg.drawImage(maskCv, 0, 0, AW * _LS77, AH * _LS77);
        const texA = { water: [.36, .08], mist: [.30, .06], forest: [.42, .04], grass: [.38, .03], dry: [.40, .03] }[cat] || [.27, .03];
        if (cat === "grass" && this._grassTile76) this._tintGrad79(lg, AW * _LS77, AH * _LS77, x0 - APX * 2, y0 - APY * 2, AW * 2, AH * 2); // dot79 nhuom gradient lien bien chunk
        _g50.save(); const _clone77 = cat === "grass" && !!this._grassTile76; // dot77 chua co tile clone thi overlay nhu cat khac (source-over pattern chuan hoa mean116 = dai xam bien chunk khi chunk nuong truoc tile tai, rebake 1/khung khong kip khung lanh)
        _g50.globalCompositeOperation = _clone77 ? "source-over" : "overlay"; _g50.globalAlpha = _clone77 ? .9 : Math.min(.75, texA[0] * (_S50 === 2 ? 1.28 : 1)); // dot50 van native manh hon
        _g50.imageSmoothingEnabled = true; _g50.drawImage(layer, APX * _LS77, APY * _LS77, 384 * _LS77, 192 * _LS77, 0, 0, 384 * _S50, 192 * _S50); _g50.restore(); // dot72
      }
      // dot27: khoi phuc alpha goc sau overlay/multiply (blend cong alpha ca tren pixel
      // alpha=0/feather thanh -> co xanh phu duong + tint). Mau giu, alpha ve dung thiet ke.
      try { const _nearCity28 = !_CITY27 || (x0 < _CITY27.x1 + 700 && x0 + CHUNK_W > _CITY27.x0 - 700 && y0 < _CITY27.y1 + 700 && y0 + CHUNK_H > _CITY27.y0 - 700) || (x0 < (nav.orig?.w || 28032) + 700 && x0 + CHUNK_W > -700 && y0 < (nav.orig?.h || 19584) + 700 && y0 + CHUNK_H > -700); // dot28 alpha feather map goc cung phai khoi phuc
        if (_nearCity28 && _amin37 < 255) { const _W50 = 384 * _S50, _H50 = 192 * _S50; // dot51 chunk dac bo vong 295k px
          let _bx0 = 384, _bx1 = -1, _by0 = 192, _by1 = -1; // dot52 chi lap bbox alpha<255 (dai feather), khong quet 295k px moi bake mixed
          for (let _y = 0; _y < 192; _y++) for (let _x = 0; _x < 384; _x++)
            if (_alphaGoc27[_y * 384 + _x] < 255) { if (_x < _bx0) _bx0 = _x; if (_x > _bx1) _bx1 = _x; if (_y < _by0) _by0 = _y; if (_y > _by1) _by1 = _y; }
          const _rx0 = Math.max(0, (_bx0 - 2) * _S50), _rx1 = Math.min(_W50 - 1, (_bx1 + 3) * _S50 - 1);
          const _ry0 = Math.max(0, (_by0 - 2) * _S50), _ry1 = Math.min(_H50 - 1, (_by1 + 3) * _S50 - 1);
          const _im27 = _g50.getImageData(_rx0, _ry0, _rx1 - _rx0 + 1, _ry1 - _ry0 + 1); // dot72 chi bbox feather, khong get/put 768x384
          const _rw72 = _rx1 - _rx0 + 1;
          for (let _y = _ry0; _y <= _ry1; _y++) for (let _x = _rx0; _x <= _rx1; _x++) {
            const _fx = Math.max(0, Math.min(382.001, (_x + .5) / _S50 - .5)), _fy = Math.max(0, Math.min(190.001, (_y + .5) / _S50 - .5));
            const _ix = Math.floor(_fx), _iy = Math.floor(_fy), _tx = _fx - _ix, _ty = _fy - _iy;
            const _a48 = _alphaGoc27[_iy * 384 + _ix] * (1 - _tx) * (1 - _ty) + _alphaGoc27[_iy * 384 + _ix + 1] * _tx * (1 - _ty)
              + _alphaGoc27[(_iy + 1) * 384 + _ix] * (1 - _tx) * _ty + _alphaGoc27[(_iy + 1) * 384 + _ix + 1] * _tx * _ty;
            const k = (_y - _ry0) * _rw72 + (_x - _rx0), _kFull72 = _y * _W50 + _x; _im27.data[k * 4 + 3] = _a48;
            if (_preOverlay48 && _a48 < 255) { const _k48 = Math.pow(_a48 / 255, .35); // dot77 giu contrast texture trong dai feather (pha tuyen tinh = mang mo mat grain bot09 band grad 10.8 vs art 20-30)
              for (let c = 0; c < 3; c++) _im27.data[k * 4 + c] = _preOverlay48[_kFull72 * 4 + c] * (1 - _k48) + _im27.data[k * 4 + c] * _k48; } } // dot52 grain chuyen sang applyGrain52 dong nhat moi chunk
          _g50.putImageData(_im27, _rx0, _ry0); } } catch {}
    }
    if (_S50 === 2) applyGrain52(_g50, 384 * _S50, 192 * _S50, x0, y0, .55); // dot78 // dot52 grain ca chunk dac/chua co texture
    cv._amin90 = _amin37; cv._texVer = this._texVer || 0; cv._origVer = this._origVer || 0; cv._lod100 = (_S50 === 1 || _step100 > 1) && x0 < 28032 + 384 && x0 + CHUNK_W > -384 && y0 < 19584 + 192 && y0 + CHUNK_H > -192; // dot100 chunk LOD cho rebake native khi nhanh // dot90 amin de bo underlay duoi chunk dac (FPS + sang chong lop)
    this.groundCache.set(key, cv);
    if (this.groundCache.size > 96) this.groundCache.delete(this.groundCache.keys().next().value);
    { let _big50 = 0; for (const _v50 of this.groundCache.values()) if (_v50.width > 384) _big50++;
      while (_big50 > 36) { for (const [_k50, _v50] of this.groundCache) if (_v50.width > 384) { this.groundCache.delete(_k50); _big50--; break; } } } // dot52 tran native 24->36, het evict/rebake khi di vong thanh
    { const _bms72 = performance.now() - _bakeT0; this._bakeMsFrame = (this._bakeMsFrame || 0) + _bms72;
      this._bakeAvgMs = this._bakeAvgMs ? this._bakeAvgMs * .6 + _bms72 * .4 : _bms72; if (this._p107) { this._p107.bakeMs += _bms72; this._p107.bakeN++; } } // dot108 bake tich luy cua so; dot72 EMA chi phi bake cho ngan sach ms
    return cv;
  }
  // dot25: placeholder chunk chua nuong: van noise mau<->phu cua bai (cache theo mau),
  // nhin nhu dat mem chu khong phai mang phang xam chu nhat.
  _placeholderChunk(mau, phu, wx0 = 0, wy0 = 0, cat47 = "grass") { // dot26 noise toa do the gioi + toi nhu ban nuong co texture
    const key = mau.join(",") + "|" + phu.join(",") + "|" + Math.floor(wx0 / 768) + ":" + Math.floor(wy0 / 384) + "|" + cat47 + "|" + (this.groundTex?.[cat47] ? 1 : 0) + "|" + (this._origVer || 0) + "|79" // dot78 placeholder alpha bo san void35; // dot52 placeholder overlay 2 lop mask void nhu chunk nuong
    this._phCache = this._phCache || new Map();
    let cv = this._phCache.get(key); if (cv) { this._phCache.delete(key); this._phCache.set(key, cv); return cv; } // dot49 LRU refresh, placeholder vung dang dung khong bi evict
    if ((this._phNewFrame || 0) >= (this._bakeCountFrame >= 1 ? 1 : (this._dt35 || 16) > 34 ? 2 : 3)) return null; // dot89 ngan sach chung: bake+3 placeholder cung khung = spike ve 80-187ms live88, bake roi chi 1 placeholder // dot87 khung cham 3 placeholder, underlay grain phu phan con lai (dot85 4 gay spike) (underlay grain phu phan con lai), giam spike FPS vanh // dot80 khung cham dich chuyen: 3 placeholder/khung (cu 1) het canh thang chunk/underlay lo lau sau teleport bot04 live79 // dot53 toi thieu 1 placeholder/khung ke ca khung cham (dot52 =0 khi da bake -> o underlay-only chu nhat dung luc FPS 16-27); placeholder ha do phan giai duoi de bu chi phi
    this._phNewFrame = (this._phNewFrame || 0) + 1;
    cv = document.createElement("canvas"); cv.width = 384; cv.height = 192; // dot49 placeholder texel 2x2 nhu chunk nuong
    const g = cv.getContext("2d"), img = g.createImageData(384, 192), d = img.data;
    const _phVoid52 = new Float32Array(96 * 48); // dot52 mask void placeholder cho overlay 2 lop
    for (let y = 0; y < 192; y++) for (let x = 0; x < 384; x++) {
      const t = clamp01(.32 + (valueNoise(wx0 + x * 2, wy0 + y * 2, 120, 60, 733) - .5) * 1.15
        + (valueNoise(wx0 + x * 2, wy0 + y * 2, 34, 17, 739) - .5) * .55
        + (valueNoise(wx0 + x * 2, wy0 + y * 2, 13, 7, 743) - .5) * .34); // dot47 van chi tiet nho nhu hoaVan/detail chunk nuong, het be xanh phang
      const o = (y * 384 + x) * 4;
      let _pr = lerp(mau[0], phu[0], t), _pg = lerp(mau[1], phu[1], t), _pb = lerp(mau[2], phu[2], t);
      let _macro48 = .5, _mid48 = .5, _vd48 = 0, _fine49 = .5, _detail49 = .5;
      { const _px37 = wx0 + x * 2, _py37 = wy0 + y * 2; // dot48 placeholder DUNG cong thuc void kho chunk nuong: hoi tu .45, mini .30, patch kho/apron
        const _od33 = Math.hypot(Math.max(-_px37, 0, _px37 - 28032), Math.max(-_py37, 0, _py37 - 19584) * 2);
        const _vd37 = voidAt35(Math.max(24, Math.min(28008, _px37)), Math.max(24, Math.min(19560, _py37)));
        _vd48 = _vd37;
        if ((x & 3) === 0 && (y & 3) === 0) _phVoid52[(y >> 2) * 96 + (x >> 2)] = (voidAt35(_px37, _py37) * 2 + voidAt35(_px37 - 192, _py37) + voidAt35(_px37 + 192, _py37) + voidAt35(_px37, _py37 - 96) + voidAt35(_px37, _py37 + 96)) / 6; // dot76 mask overlay blur 96 nhu chunk nuong
        const _f37 = _od33 === 0 ? Math.max(sstep(.35, .65, _vd37), sstep(.12, .5, _vd37) * .85) : _vd37 > .5 ? 1 - sstep(0, 1536, _od33) : 0; // dot48 mau bam alpha warp
        if (_f37 > 0) { const _kv37 = .08 * _f37; _pr = lerp(_pr, mau[0], _kv37); _pg = lerp(_pg, mau[1], _kv37); _pb = lerp(_pb, mau[2], _kv37); }
        if (this._origFill || this._origMini) { const _oc33 = this._fillAt(Math.max(160, Math.min(27872, _px37)), Math.max(160, Math.min(19424, _py37)));
          if (_oc33) { const _k33 = _f37 > 0 ? .72 * _f37 : (1 - sstep(0, 5200, _od33)) * .85 * (1 - _vd37); // dot74 placeholder fill .72 nhu chunk nuong (cu .42 = bac tong bien chunk bot31)
            _pr = lerp(_pr, _oc33[0], _k33); _pg = lerp(_pg, _oc33[1], _k33); _pb = lerp(_pb, _oc33[2], _k33); } }
        if (_od33 === 0 && (_f37 > 0 || _vd37 > .02)) { // dot53 tinh noise warp ca dai art sat void (cu: macro/mid/fine=0.5 -> warp=0, bien alpha placeholder thang cat dung bien chunk)
          _macro48 = valueNoise(_px37, _py37, 460, 230, 71); _mid48 = valueNoise(_px37, _py37, 165, 82, 97);
          const _detail48 = valueNoise(_px37, _py37, 21, 11, 167), _fine48 = valueNoise(_px37, _py37, 52, 26, 131); _fine49 = _fine48; _detail49 = _detail48;
          const _patch48 = sstep(.32, .78, _macro48 * .52 + _mid48 * .48);
          const _dry48 = .06 * _f37 * (.35 + .65 * _patch48);
          _pr = lerp(_pr, 104, _dry48); _pg = lerp(_pg, 94, _dry48); _pb = lerp(_pb, 60, _dry48);
          const _mp76 = .22 * _f37;
          _pr = lerp(_pr, lerp(68, 112, _patch48), _mp76); _pg = lerp(_pg, lerp(92, 88, _patch48), _mp76); _pb = lerp(_pb, lerp(42, 58, _patch48), _mp76);
          const _bright48 = 0 * _f37 * sstep(.45, .85, _detail48 * .6 + _fine48 * .4);
          _pr = lerp(_pr, 104, _bright48); _pg = lerp(_pg, 118, _bright48); _pb = lerp(_pb, 62, _bright48);
          const _vm48 = Math.min(voidAt35(_px37 - 96, _py37), voidAt35(_px37 + 96, _py37), voidAt35(_px37, _py37 - 48), voidAt35(_px37, _py37 + 48));
          const _apron48 = Math.max(.10 * _f37 * sstep(.95, .55, _vm48), .08 * _f37 * (1 - _f37) * 4) * (.55 + .45 * _mid48);
          _pr = lerp(_pr, 94, _apron48); _pg = lerp(_pg, 94, _apron48); _pb = lerp(_pb, 58, _apron48);
          const _wall48 = .12 * (1 - sstep(60, 320, wallSegDist48(this.nav, _px37, _py37))) * _f37 * (.6 + .4 * _fine48);
          _pr = lerp(_pr, 124, _wall48); _pg = lerp(_pg, 104, _wall48); _pb = lerp(_pb, 64, _wall48);
          const _moist48 = .05 * _f37 * sstep(.68, .25, _patch48);
          _pr = lerp(_pr, 78, _moist48); _pg = lerp(_pg, 84, _moist48); _pb = lerp(_pb, 48, _moist48);
          const _tone48 = 0 * _f37; // dot75 placeholder tone nhu chunk nuong
          _pr = lerp(_pr, 128, _tone48); _pg = lerp(_pg, 106, _tone48); _pb = lerp(_pb, 66, _tone48);
          const _sp48 = 1 + ((valueNoise(_px37, _py37, 9, 5, 211) - .5) * .25 + (_detail48 - .5) * .15 + (hash2(Math.floor(_px37 / 2), Math.floor(_py37 / 2), 733) - .5) * .10) * _f37; // dot74 speckle placeholder nhu chunk nuong
          _pr *= _sp48; _pg *= _sp48; _pb *= _sp48;
          const _h49 = hash2(Math.floor(_px37 / 2), Math.floor(_py37 / 2), 1499);
          if (_h49 > .80) { const _k49 = .08 * _f37; _pr = lerp(_pr, 136, _k49); _pg = lerp(_pg, 114, _k49); _pb = lerp(_pb, 62, _k49); }
          else if (_h49 < .20) { const _k49 = .07 * _f37; _pr = lerp(_pr, 40, _k49); _pg = lerp(_pg, 58, _k49); _pb = lerp(_pb, 30, _k49); }
          _pr *= 1 + .08 * _f37; _pg *= 1 - .04 * _f37; } // dot75 nhu chunk nuong
        const _gr47 = 1 + (hash2(x + Math.floor(wx0 / 2), y + Math.floor(wy0 / 2), 977) - .5) * .20; // dot51 bo .96 lam placeholder toi hon chunk nuong 4% = vet chu nhat khac tong // dot49 grain texel 2px
        _pr *= _gr47; _pg *= _gr47; _pb *= _gr47; }
      if (_vd48 > .3) { const _kg77 = .82 * sstep(.3, .7, _vd48); _pr = lerp(_pr, 88, _kg77); _pg = lerp(_pg, 87, _kg77); _pb = lerp(_pb, 50, _kg77); } // dot77 placeholder nen void tong co nhu chunk nuong
      d[o] = _pr; d[o + 1] = _pg; d[o + 2] = _pb;
      // dot27: placeholder KHONG duoc duc (alpha 255) de len tile goc trong thanh/feather:
      // alpha theo dung feather khung thanh nhu chunk that (trong thanh = 0, xa thanh = 255).
      const _C27 = this.nav && this.nav.city, _wx27 = wx0 + x * 2, _wy27 = wy0 + y * 2; // dot49 texel 2x2
      let _a27 = 255;
      if (_C27) { const _dx27 = Math.max(_C27.x0 - _wx27, 0, _wx27 - _C27.x1);
        const _dy27 = Math.max(_C27.y0 - _wy27, 0, _wy27 - _C27.y1);
        _a27 = Math.round(255 * sstep(0, 560, Math.hypot(_dx27, _dy27 * 2))); }
      const _ow28 = this.nav.orig ? this.nav.orig.w : 28032, _oh28 = this.nav.orig ? this.nav.orig.h : 19584;
      const _odx28 = Math.max(-_wx27, 0, _wx27 - _ow28), _ody28 = Math.max(-_wy27, 0, _wy27 - _oh28);
      let _pa28 = _a27; // dot31 ngoai orig dac ngay, het dai o-liu phang
      if (_odx28 === 0 && _ody28 === 0) { // dot48 alpha bien void uon noise nhu chunk nuong, alpha=0 tren art
        const _vdWarp48 = voidAt35(_wx27 + (_macro48 - .5) * 400 + (_fine49 - .5) * 200 + (_detail49 - .5) * 72,
                                   _wy27 + (_mid48 - .5) * 200 + (_fine49 - .5) * 100 + (_detail49 - .5) * 36); // dot72 warp gap doi nhu chunk nuong dot71 (placeholder cu warp nua = bac alpha bien chunk)
        const _vdMix49 = _vdWarp48 * .65 + _vd48 * .35;
        // dot53 alpha placeholder cung void mo nhu chunk nuong (5 mau lech +-224/112 quanh diem warp)
        const _wpx53 = _wx27 + (_macro48 - .5) * 560 + (_fine49 - .5) * 220, _wpy53 = _wy27 + (_mid48 - .5) * 280 + (_fine49 - .5) * 110; // dot76 warp placeholder nhu field25
        const _bv53 = (voidAt35(_wpx53, _wpy53) * 2 + voidAt35(_wpx53 - 288, _wpy53) + voidAt35(_wpx53 + 288, _wpy53)
          + voidAt35(_wpx53, _wpy53 - 144) + voidAt35(_wpx53, _wpy53 + 144)
          + voidAt35(_wpx53 - 144, _wpy53 - 72) + voidAt35(_wpx53 + 144, _wpy53 - 72)
          + voidAt35(_wpx53 - 144, _wpy53 + 72) + voidAt35(_wpx53 + 144, _wpy53 + 72)) / 10; // dot78 placeholder warp thuan nhu field25
        _pa28 = Math.max(255 * sstep(.08, .55, _vdMix49 * .20 + _bv53 * .80), 255 * sstep(.25, .60, sampleCov79(this._cov79, _wx27, _wy27))); } // dot79 placeholder coverage nhu chunk // dot78 placeholder bo san void35 nhu chunk nuong, underlay grain phu feather
      const _gd28 = gateDist28(this.nav.orig?.cong, _wx27, _wy27);
      if (_odx28 === 0 && _ody28 === 0 && _gd28 < 720)
        _pa28 = Math.max(_pa28, _pa28 * sstep(300, 720, _gd28));
      d[o + 3] = Math.round(_pa28); } // dot28 placeholder cung alpha map goc
    g.putImageData(img, 0, 0);
    const _PS50 = 1; // dot53 placeholder giu 384x192 (keo mem 2x khi ve): overlay/readback/grain re 4x,
    // tong mau van khop chunk nuong, chi van mem hon tam thoi den khi nuong xong (bu ngan sach 1/khung khung cham)
    // dot52 overlay placeholder 2 lop theo mask void (cat goc + dry o void) nhu chunk nuong:
    // dot51 1 lop toan khung manh gap doi cho mask baked hf~.5 + pha lech 64px = o co sam chu nhat.
    try { const _base52 = cat47 === "dry" ? "grass" : cat47;
      const _cats52 = [];
      if (this.groundTex?.grass) _cats52.push(["grass", 1]); // dot77 placeholder chi lop co (overlay base rock/dry = dai xam nhu chunk nuong)
      else if (this.groundTex?.[_base52]) _cats52.push([_base52, 0]);
      if (_cats52.length) { const _a47 = new Uint8Array(384 * 192);
        for (let k = 0; k < 384 * 192; k++) _a47[k] = d[k * 4 + 3];
        const _pg50 = cv.getContext("2d"), _PW50 = 384 * _PS50, _PH50 = 192 * _PS50;
        let _amin47 = 255; for (let k = 0; k < 384 * 192; k++) if (_a47[k] < _amin47) _amin47 = _a47[k];
        const _pre48 = _amin47 < 255 ? new Uint8ClampedArray(_pg50.getImageData(0, 0, _PW50, _PH50).data) : null;
        const PW = (_PS50 === 2 ? 256 : 128), PH = (_PS50 === 2 ? 232 : 116); // dot76 placeholder period nhu chunk nuong
        const oxT = -((((wx0 * (_PS50 / 2)) % PW) + PW) % PW), oyT = -((((wy0 * (_PS50 / 2)) % PH) + PH) % PH); // dot52 pha khop chunk nuong (dot51 tru 64/32 lam lech pha)
        for (const [_cat52, _isDry52] of _cats52) {
          const _layer52 = document.createElement("canvas"); _layer52.width = _PW50; _layer52.height = _PH50;
          const _lg52 = _layer52.getContext("2d");
          if (_cat52 === "grass" && this._grassTile76) { const _pcx76 = Math.floor(wx0 / 768), _pcy76 = Math.floor(wy0 / 384);
            const _mx76 = (_pcx76 & 1) ? -1 : 1, _my76 = (_pcy76 & 1) ? -1 : 1;
            _lg52.save(); _lg52.translate(_mx76 < 0 ? _PW50 : 0, _my76 < 0 ? _PH50 : 0); _lg52.scale(_mx76, _my76);
            _lg52.drawImage(this._grassTile76, 0, 0, 768, 384, 0, 0, _PW50, _PH50); _lg52.restore(); // dot77 placeholder guong Y cung nua tile nhu chunk nuong
          } else for (let ty = oyT - PH; ty < _PH50; ty += PH) for (let tx = oxT - PW; tx < _PW50; tx += PW)
            _lg52.drawImage(this.groundTex[_cat52], tx, ty, PW, PH);
          const _mask52 = document.createElement("canvas"); _mask52.width = 96; _mask52.height = 48;
          const _mg52 = _mask52.getContext("2d"), _mi52 = _mg52.createImageData(96, 48);
          for (let k = 0; k < 96 * 48; k++) { const _f52 = sstep(.35, .65, _phVoid52[k]); // dot74 mask overlay theo void mo nhu alpha
            _mi52.data[k * 4 + 3] = Math.round(255 * (_isDry52 ? _f52 : 1 - _f52)); }
          _mg52.putImageData(_mi52, 0, 0);
          _lg52.globalCompositeOperation = "destination-in"; _lg52.imageSmoothingEnabled = true;
          _lg52.drawImage(_mask52, 0, 0, _PW50, _PH50);
          if (_cat52 === "grass" && this._grassTile76 && this._origFill) { const _fc78 = this._fillAt(wx0 + 384, wy0 + 192); // dot78 placeholder nhuom nhu chunk nuong
            if (_fc78) { _lg52.globalCompositeOperation = "source-atop";
              _lg52.fillStyle = `rgba(${_fc78[0] | 0},${_fc78[1] | 0},${_fc78[2] | 0},.22)`; _lg52.fillRect(0, 0, _PW50, _PH50); } }
          _pg50.save(); const _clone77 = _cat52 === "grass" && !!this._grassTile76; // dot77 placeholder chua tile thi overlay, het dai xam
          _pg50.globalCompositeOperation = _clone77 ? "source-over" : "overlay";
          _pg50.globalAlpha = _clone77 ? .9 : Math.min(.75, ({ water: .36, mist: .30, forest: .42, grass: .38, dry: .40 }[_cat52] || .27) * (_PS50 === 2 ? 1.28 : 1));
          _pg50.drawImage(_layer52, 0, 0); _pg50.restore(); }
        if (_amin47 < 255) { const _im47 = _pg50.getImageData(0, 0, _PW50, _PH50);
        let _bx0 = 384, _bx1 = -1, _by0 = 192, _by1 = -1; // dot52 chi lap bbox alpha<255
        for (let _y = 0; _y < 192; _y++) for (let _x = 0; _x < 384; _x++)
          if (_a47[_y * 384 + _x] < 255) { if (_x < _bx0) _bx0 = _x; if (_x > _bx1) _bx1 = _x; if (_y < _by0) _by0 = _y; if (_y > _by1) _by1 = _y; }
        const _rx0 = Math.max(0, (_bx0 - 2) * _PS50), _rx1 = Math.min(_PW50 - 1, (_bx1 + 3) * _PS50 - 1);
        const _ry0 = Math.max(0, (_by0 - 2) * _PS50), _ry1 = Math.min(_PH50 - 1, (_by1 + 3) * _PS50 - 1);
        for (let _y = _ry0; _y <= _ry1; _y++) for (let _x = _rx0; _x <= _rx1; _x++) {
          const _fx = Math.max(0, Math.min(382.001, (_x + .5) / _PS50 - .5)), _fy = Math.max(0, Math.min(190.001, (_y + .5) / _PS50 - .5));
          const _ix = Math.floor(_fx), _iy = Math.floor(_fy), _tx = _fx - _ix, _ty = _fy - _iy;
          const _a48 = _a47[_iy * 384 + _ix] * (1 - _tx) * (1 - _ty) + _a47[_iy * 384 + _ix + 1] * _tx * (1 - _ty)
            + _a47[(_iy + 1) * 384 + _ix] * (1 - _tx) * _ty + _a47[(_iy + 1) * 384 + _ix + 1] * _tx * _ty;
          const k = _y * _PW50 + _x; _im47.data[k * 4 + 3] = _a48;
          if (_a48 < 255) { const _k48 = Math.pow(_a48 / 255, .35); // dot77 placeholder nhu chunk nuong
            for (let c = 0; c < 3; c++) _im47.data[k * 4 + c] = _pre48[k * 4 + c] * (1 - _k48) + _im47.data[k * 4 + c] * _k48; } }
        _pg50.putImageData(_im47, 0, 0); } } } catch {}
    applyGrain52(cv.getContext("2d"), 384 * _PS50, 192 * _PS50, wx0 / (2 / _PS50), wy0 / (2 / _PS50), .55); // dot78 placeholder grain nhu chunk
    { const _pg90 = cv.getContext("2d"); _pg90.globalCompositeOperation = "destination-in"; // dot90 feather mep placeholder: alpha cat dung bien chunk = vien chu nhat sang xanh bot31/03 live89, chunk ke nuong/art alpha thap hon
      const _fh90 = _pg90.createLinearGradient(0, 0, cv.width, 0);
      _fh90.addColorStop(0, "rgba(0,0,0,0)"); _fh90.addColorStop(14 / cv.width, "rgba(0,0,0,1)");
      _fh90.addColorStop(1 - 14 / cv.width, "rgba(0,0,0,1)"); _fh90.addColorStop(1, "rgba(0,0,0,0)");
      _pg90.fillStyle = _fh90; _pg90.fillRect(0, 0, cv.width, cv.height);
      const _fv90 = _pg90.createLinearGradient(0, 0, 0, cv.height);
      _fv90.addColorStop(0, "rgba(0,0,0,0)"); _fv90.addColorStop(7 / cv.height, "rgba(0,0,0,1)");
      _fv90.addColorStop(1 - 7 / cv.height, "rgba(0,0,0,1)"); _fv90.addColorStop(1, "rgba(0,0,0,0)");
      _pg90.fillStyle = _fv90; _pg90.fillRect(0, 0, cv.width, cv.height); } // dot74 grain placeholder ca PS50=1 nhu chunk nuong (cu chi PS50=2 nen mang min o-liu bot31)
    while (this._phCache.size > 32) this._phCache.delete(this._phCache.keys().next().value); // dot27 LRU, khong clear-all
    this._phCache.set(key, cv); return cv;
  }
  // dot25: dao duoi cum cay bien nuong 1 lan thanh sprite (gradient mem, scale .5),
  // moi khung chi drawImage thay 3 thuy x 14 buoc x 31 diem blob.
  _islandSprite(d) {
    if (d._islSprite) return d._islSprite;
    const isl = d.island, seed = isl.seed || 7;
    const hw = Math.ceil(isl.r * isl.elong * 2.05), hh = Math.ceil(isl.r * 1.12);
    const cv = document.createElement("canvas");
    cv.width = Math.max(8, hw); cv.height = Math.max(8, hh); // nua kich thuoc that (hw,hh la nua khung)
    const ctx = cv.getContext("2d"); ctx.scale(.5, .5); ctx.translate(hw, hh);
    const tones = { co: [[198,214,190],[206,182,130],[92,146,80],[66,116,60]],
      cat: [[206,216,196],[210,182,122],[170,144,88],[136,112,70]],
      bang: [[214,232,240],[198,226,240],[164,202,228],[132,178,208]],
      suong: [[204,220,210],[218,206,172],[112,172,138],[84,142,112]] }[isl.tone || "co"]; // dot28 bo lop gan trang tao oval xam
    const blob = (cx2, cy2, rad, col, alpha, ph) => { ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${alpha})`; ctx.beginPath();
      for (let k = 0; k <= 30; k++) { const a = k / 30 * Math.PI * 2;
        const rr = rad * (.86 + Math.sin(a * 2 + seed + ph) * .10 + Math.sin(a * 5 + seed * 1.7 + ph * 1.3) * .085 + Math.sin(a * 9 + seed * .3 + ph) * .05);
        const ex = Math.cos(a) * rr * isl.elong, ey = Math.sin(a) * rr * .5;
        const px = cx2 + ex * Math.cos(isl.rot) - ey * Math.sin(isl.rot) * 2;
        const py = cy2 + (ex * Math.sin(isl.rot) + ey * Math.cos(isl.rot) * 2) * .5;
        k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.closePath(); ctx.fill(); };
    const lobes = [[0, 0, 1], [Math.cos(isl.rot) * isl.r * isl.elong * .52, Math.sin(isl.rot) * isl.r * .27, .34],
                   [-Math.cos(isl.rot) * isl.r * isl.elong * .48, -Math.sin(isl.rot) * isl.r * .23, .26]];
    for (const [lx, ly, ls] of lobes) {
      for (let step = 0; step < 14; step++) { const u = step / 13;
        const rad = isl.r * ls * (1.38 - u * .78);
        const seg = Math.min(2, (u * 3) | 0), fu = u * 3 - seg;
        const col = tones[seg].map((v, c) => Math.round(v + (tones[seg + 1][c] - v) * fu));
        const alpha = step === 0 ? .05 : .13 + u * .06; // dot28 dao mem, khong mang sang
        blob(lx + Math.sin(seed + step * 1.7) * 3, ly + Math.cos(seed * 1.3 + step) * 2, rad, col, alpha, ls * 3 + step * .55); }
      for (let m2 = 0; m2 < 5; m2++) { const a2 = seed + m2 * 2.4, rr2 = isl.r * ls * (.18 + (m2 % 3) * .14);
        blob(lx + Math.cos(a2) * rr2 * isl.elong, ly + Math.sin(a2) * rr2 * .5,
             isl.r * ls * .20, tones[2 + (m2 % 2)], .13, m2 * 1.9); } }
    return d._islSprite = { cv, hw, hh };
  }
  // dot52 xep hang nuong chunk quanh diem dich teleport: drawGround nuong dan khi khung
  // chua bake chunk moi (dung yen sau teleport), het khut bake don luc di doc tuong bac/dong.
  warmChunks(x, y) { const cx = Math.floor(x / CHUNK_W), cy = Math.floor(y / CHUNK_H), q = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      if (!this.groundCache.get((cx + dx) + ":" + (cy + dy)))
        q.push([Math.hypot(dx * CHUNK_W, dy * CHUNK_H * 2), cx + dx, cy + dy]); }
    q.sort((a, b) => a[0] - b[0]); this._warmQueue52 = q.map((e) => [e[1], e[2]]); }
  // dot55A (Huy chot: loi di trong tuong, hao ngoai giap tuong): clone kit hao/apron
  // GOC (art o nen c37 canh Tay Nam t750-3400: apron d35-150, hao d~180-220, bo ngoai
  // d240-330; chu ky kit ~425 do tu tuong quan) noi lien 2 dau cut ve goc Nam/Tay
  // (bot22/23, 27-29); lap nuoc trong da giac tuong sat chan tuong (Dong Nam bot16/17
  // nuoc t4200-5150 d-500..60, Tay Nam bot25-27 ho t2400-3300 d-500..-300) bang dai
  // loi di bo clone tu art goc: bo ke da (bo ngoai kit) + co ven (trong tuong TN) +
  // duong da (apron, guong theo chan tuong). Dai dung 1 lan tu tile goc thanh canvas
  // theo (t doc canh, d vuong goc, + = ngoai tuong), ve trong drawGround sau chunk
  // truoc decor/vat/entity: tuong/bot de len dung lop, khong ve tay, khong doi art goc.
  _strip55Build() {
    if (this._strip55 !== undefined) return this._strip55;
    if (this._abl119walk === undefined) { this._abl119walk = 0; try { for (const v of new URLSearchParams(location.search).getAll("abl")) for (let k of v.split(/[,+;|\s]+/)) if (k.trim().toLowerCase().replace(/-/g, "") === "walkold") this._abl119walk = 1; } catch {} }
    this._strip55 = null;
    const V = this.nav.wall && this.nav.wall.vertices;
    if (!V || V.length < 4) return null;
    const edgeUV = (e) => { const a = V[e], b = V[(e + 1) % 4];
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      return { a, ux: dx / L, uy: dy / L, nx: dy / L, ny: -dx / L, L }; };
    const SW = edgeUV(2); // nguon kit/co ven goc
    // tile goc phu vung nguon t900-3200, d-520..340 tren canh Tay Nam
    const corners = [[900, -520], [3200, -520], [900, 340], [3200, 340]]
      .map(([t, d]) => [SW.a[0] + SW.ux * t + SW.nx * d, SW.a[1] + SW.uy * t + SW.ny * d]);
    const tx0 = Math.floor(Math.min(...corners.map((c) => c[0])) / 768), tx1 = Math.floor(Math.max(...corners.map((c) => c[0])) / 768);
    const ty0 = Math.floor(Math.min(...corners.map((c) => c[1])) / 768), ty1 = Math.floor(Math.max(...corners.map((c) => c[1])) / 768);
    const tiles = new Map(); let left = (tx1 - tx0 + 1) * (ty1 - ty0 + 1);
    const sample = (t, d) => { // song tuyen tu tile goc, toa do (t,d) tren canh Tay Nam
      const x = SW.a[0] + SW.ux * t + SW.nx * d, y = SW.a[1] + SW.uy * t + SW.ny * d;
      const tx = Math.floor(x / 768), ty = Math.floor(y / 768), td = tiles.get(tx + "_" + ty);
      if (!td) return [0, 0, 0];
      const fx = Math.max(0, Math.min(766.001, x - tx * 768)), fy = Math.max(0, Math.min(766.001, y - ty * 768));
      const ix = Math.floor(fx), iy = Math.floor(fy), ax = fx - ix, ay = fy - iy, out = [0, 0, 0];
      for (let c = 0; c < 3; c++) { const v = (xx, yy) => td[(yy * 768 + xx) * 4 + c];
        out[c] = v(ix, iy) * (1 - ax) * (1 - ay) + v(ix + 1, iy) * ax * (1 - ay)
          + v(ix, iy + 1) * (1 - ax) * ay + v(ix + 1, iy + 1) * ax * ay; }
      return out; };
    const mod850 = (v) => ((v % 850) + 850) % 850; // 850 = 2 chu ky kit, pha khop art goc o vung chong
    const kitAt = (t, d, e98 = 1) => { // dot98 canh sau nen hao vao sat chan tuong // dot96 hao het be tong: apron d0-165 nen vao 0-118,
      // nuoc goc d165-235 gian ra 118-248 (rong 130 thay 70), bo ngoai 248-330;
      // mep gon song +-14px theo t, pha kit lech sin de lap 850 bot lo.
      const wob96 = 14 * Math.sin(t * .006 + 1.3) + 8 * Math.sin(t * .017);
      const dd = d + wob96;
      // dot100 apron nguon 2D warp+grain (nhu stone97 walkAt) + remap mem hon:
      // canh sau apron 0-80 lay nguon 20-150 (1,63x thay nen 2,06x dot99), nuoc
      // 80-175 lay 150-235 lien tuc; canh truoc apron 0-118 lay 20-165. Warp t
      // theo d pha vet keo song song chan tuong, grain tat dinh pha banding.
      // dot101 remap TRON (dot100 gay do doc tai 80/175 canh sau, 118/248
      // canh truoc -> duong band song song tuong): tich phan doc da lam mem
      // quanh moc +-24px, cung moc nguon 20/150/235/330 nhu cu.
      const _sm101 = (u) => u <= -24 ? 0 : u >= 24 ? u : (u + 24) * (u + 24) / 96;
      const src96 = (e98 === 0 || e98 === 3)
        ? 20 + 1.625 * dd - .73 * _sm101(dd - 80) + .567 * _sm101(dd - 175)
        : 20 + 1.229 * dd - .691 * _sm101(dd - 118) + .621 * _sm101(dd - 248);
      const _apron100 = (e98 === 0 || e98 === 3) ? dd < 95 : dd < 132;
      // dot101 warp DON DIEU dao ham 0.15..0.85 (<=1.5): dot100 dao ham
      // -5.7..7.6 gap texture + nhay ~120px tai bien apron (warp tat cung).
      // Offset tang mem 0->70 qua apron roi phang, lien tuc moi d.
      const tt100 = t + 60 * Math.sin(t * .0021) + 70 * sstep(-10, 140, dd) + .15 * dd;
      const c100 = sample(2300 + mod850(tt100 - 2300), src96);
      if (!_apron100) return c100;
      const gr100 = .94 + .12 * Math.abs(Math.sin(t * 12.9898 + d * 78.233) * 43758.5453 % 1); // dot101 grain +-6% (cu +-12% hat to thanh vet)
      return [c100[0] * gr100, c100[1] * gr100, c100[2] * gr100]; };
    const walkAt = (t, d, e97 = 1) => { // d -520..-25: bo ke / co ven / duong da, pha mem 24px o khop
      if (e97 === 0 || e97 === 3) { // dot97 apron trong canh sau: go da hep tram sat chan, khong bang be tong sang keo vet + vet nuoc nhu v1 (nguon path cu toi d190=nuoc)
        const wob97 = 14 * Math.sin(t * .008) + 9 * Math.sin(t * .021 + 2);
        const stone97 = () => { const sd98 = 45 + (d + 50) * .9, tt98 = t + 28 * Math.sin(d * .014) + d * .5; // dot101 warp don dieu dao ham .11..89 (cu 90sin(.02d) dao ham -1.25..2.35 gap vet) // dot98 nguon 2D guong+warp theo t/d, het kep hang d45 keo vet 49px (CV3/CV5)
          const c = sample(2300 + mod850(tt98 - 2300), sd98 < 45 ? 90 - sd98 : sd98);
          const gr98 = .9 + .2 * Math.abs(Math.sin(t * 12.9898 + d * 78.233) * 43758.5453 % 1); return [c[0] * .36 * gr98 + 44, c[1] * .36 * gr98 + 42, c[2] * .35 * gr98 + 34]; }; // dot98 grain pha vet keo + tram
        const grass97 = () => sample(1000 + mod850(t + d * .55 - 1000), -260 + (d + 85) * .8);
        if (d < -70 + wob97) return grass97();
        if (d < -35 + wob97) { const k = (d + 70 - wob97) / 35, a = grass97(), b = stone97();
          return [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * k); }
        return stone97(); }
      const bank = () => sample(2300 + mod850(t - 2300), -d - 190);
      // dot119 co clone walk olive R~G sang hon co goc G>R (mean clone
      // 87/86/48 vs co goc 64/79/37) thanh cung oval sang song song tuong
      // 216/220, tintoff lo nhat vi tint chi che tong. Khop tong ve co goc
      // (he so tu prototype vai2), abl=walkold giu tong cu de falsify.
      const grass = () => { const c119 = sample(1000 + mod850(t - 1000), d);
        return this._abl119walk ? c119 : [c119[0] * .82, c119[1] * .96, c119[2] * .9]; };
      // dot101 BO clamp walkAt: dot97 d>-25 lay 1 hang nguon d=45 keo vet
      // 49px duoi chan tuong canh truoc. Nay d-25..24 lay nguon 2D that
      // 45->95 + warp t don dieu theo d (dao ham .09..81).
      const path = () => sample(2300 + mod850(t + 20 * Math.sin(d * .018) + d * .45 - 2300),
        d <= -25 ? 45 + (-25 - d) / 107 * 145 : 45 + (d + 25) / 49 * 50);
      const wob81 = 20 * Math.sin(t * .008) + 13 * Math.sin(t * .021 + 2); // dot81 mep walk gon song, het canh thang manh da bot10-12
      if (d < -462 + wob81) return bank();
      if (d < -426 + wob81) { const k = (d + 462 - wob81) / 36, a = bank(), b = grass();
        return [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * k); }
      if (d < -150 + wob81) return grass();
      if (d < -114 + wob81) { const k = (d + 150 - wob81) / 36, a = grass(), b = path();
        return [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * k); }
      return path(); };
    const RANGES = [ // [loai, canh, t0, t1, featherDau, featherCuoi, dichD]
      // dot57: test live56 hao chi co canh truoc, canh sau DB/TB co sat chan tuong
      // vi kit d35-330 nam sau sprite tuong (cao ~450) nen nuoc bi che het. Canh sau
      // keo kit tron canh (tru khe cong Bac t3007/Tay t2675) va dich ra ngoai +190
      // (nuoc d360-430, lo khoi mat tuong); canh truoc keo vuot dinh +-900 chong len
      // canh sau o 4 goc, feather goc = 0 het khe hinh nem/stub co.
      ["kit", 0, -900, 2787, 0, 80, 0, 240], ["kit", 0, 3050, 6284, 80, 0, 0, 240], // dot87 keo hao sat vai cong Bac, het ngat hao bot42 (dot81 feather khe cong ngan)
      ["kit", 1, -900, 1050, 0, 0, 0], ["kit", 1, 1050, 6120, 0, 140, 0], // dot81 keo chong kit cong Dong, feather 300->140 het chu nhat ma bot18/wedge bot19 // dot67 butt t1050 het chong alpha doi hao DN // dot60 lap hao canh Dong Nam t1000-5450 (bot11-18 co sat chan tuong, live59 duong trong thanh ket thuc truoc tuong Dong bot13/14 khong hao/vom), feather cuoi vao kit cong Dong t5350+
      ["kit", 1, 7480, 8787, 140, 0, 0], // dot58 kit cong Dong phu hao t5350-8090, strip bat dau 8000 feather 300 het chong slab
      ["kit", 2, -900, 1500, 0, 60, 0], ["kit", 2, 2880, 6266, 60, 0, 0], // dot81 keo vao vai cau cong Nam, het vet co bot24/25/44
      ["kit", 3, -900, 2620, 0, 80, 0, 240], ["kit", 3, 2895, 8853, 80, 0, 0, 240], // dot87 keo hao sat vai cong Tay bot45
      ["kit", 1, 6020, 7580, 60, 60, 0, 170], ["kit", 2, 1400, 2920, 60, 60, 0, 170], ["kit", 0, 2487, 3527, 60, 60, 0, 240], ["kit", 3, 2155, 3195, 60, 60, 0, 240], // dot87 apron qua khe cong Bac/Tay nhu Dong/Nam dot81, het nem co/ngat bo hao cong
      ["walk", 1, 60, 7820, 140, 140, 0], ["walk", 2, 60, 5300, 140, 140, 0], // dot81 walk feather ngan + keo sat goc
      ["walk", 0, -900, 2787, 0, 80, 0, 0, -120], ["walk", 0, 3050, 6284, 80, 0, 0, 0, -120], // dot97 apron da/co ven trong canh sau DB, tach khe cong Bac t2787-3050 nhu kit, hep d-340..24 het co ap chan tuong
      ["walk", 3, -900, 2620, 0, 80, 0, 0, -120], ["walk", 3, 2895, 8853, 80, 0, 0, 0, -120]]; // dot97 apron trong canh sau TB, tach khe cong Tay t2620-2895 nhu kit
    const segDist58 = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1];
      const u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(px - a[0] - dx * u, py - a[1] - dy * u); };
    const build = () => {
      const out = [];
      for (const [kind, e, t0, t1, f0, f1, dShift = 0, dMax81 = 0, d0Walk97 = -520] of RANGES) {
        // dot58: dich dShift cua canh sau TAPER ve 0 gan dinh/cong (dot57 dich cung
        // +190 toi tan goc -> band hao canh sau lech 190 so canh truoc, goc Dong/Tay
        // nem co + slab, goc Bac 2 dai keo vuot dinh chong thanh X). Canvas phu
        // d35..330+dShift, band alpha + mau art truot theo shift(t).
        const eu = edgeUV(e), L = eu.L;
        const anch81 = []; if (t0 < 0) anch81.push(0); if (t1 > L) anch81.push(L); // dot81 taper chi o dinh goc, khong o khe cong (taper khe cong keo bang nuoc sat tuong = hao that bot07)
        const shiftAt = (t) => !dShift ? 0 : !anch81.length ? dShift
          : dShift * (.5 + .5 * sstep(150, 950, Math.min(...anch81.map((a) => Math.abs(t - a))))); // san 95 o dinh
        const d0 = kind === "kit" ? 0 : d0Walk97, d1 = // dot81 kit sat chan tuong moi canh: d35 cu de khe co nem giua tuong va apron bot22/24/25/44
           dMax81 || (kind === "kit" ? 330 + dShift : 24); // dot97 walk d1 -25->+24 luon duoi sprite tuong, khop khe truc giua walk va kit
        const W = t1 - t0, H = d1 - d0, cv = document.createElement("canvas");
        const ST = kind === "kit" || e === 0 || e === 3 ? 2 : 4; // dot97 walk canh sau ST2 het keo vet doc nhu v1 // dot56 dung strip buoc 2/4px keo mem khi ve: dai dai hon dot55 ma khong dung khung
        const W2 = Math.ceil(W / ST), H2 = Math.ceil(H / ST);
        cv.width = W2; cv.height = H2;
        const g = cv.getContext("2d"), img = g.createImageData(W2, H2), px = img.data;
        const prevA = V[(e + 3) % 4], nextB = V[(e + 2) % 4]; // 2 canh ke cho clip goc
        const pv81 = edgeUV((e + 3) % 4), nv81 = edgeUV((e + 1) % 4); // dot81 phap tuyen canh ke cho clip phan giac
        for (let j = 0; j < H2; j++) { const d = d0 + j * ST, jj = j * ST;
          for (let i = 0; i < W2; i++) { const t = t0 + i * ST, ii = i * ST, sh = shiftAt(t);
            const _wob104 = 16 * Math.sin(t * .011 + e * 1.7) + 9 * Math.sin(t * .027 + e); const aD = kind === "kit" ? sstep(0, 25, jj - sh + _wob104 * .4) * (1 - sstep(dMax81 ? dMax81 - 60 - sh : 298, dMax81 ? dMax81 - sh : 330, jj - sh + _wob104)) // dot104 mep apron uon noise theo t, het duong d=hang so thang dai quanh tuong/hao // dot81 mep ngoai hep hon, het apron fade ma
              : sstep(0, (e === 0 || e === 3) ? 90 : (this._abl119walk ? 85 : 150), jj + 30 * Math.sin(t * .009 + e) + 20 * Math.sin(t * .0037)); // dot119 feather mep trong walk 85->150 het cung oval cung; abl=walkold giu 85
            const aT = (f0 ? sstep(0, f0, ii) : 1) * (f1 ? 1 - sstep(W - f1, W, ii) : 1);
            // dot58 clip Voronoi goc: diem gan canh ke hon canh nay thi cat (feather
            // 90) -> 2 dai gap nhau dung duong phan giac, het X/cut/chong slab o 4 goc
            const wx = eu.a[0] + eu.ux * t + eu.nx * d, wy = eu.a[1] + eu.uy * t + eu.ny * d;
            // dot81 clip mat phang phan giac qua dinh: clip cu so khoang cach doan
            // (ca 2 phia deu = khoang cach toi dinh o phan keo dai) cho alpha .5
            // doc 2 canh keo dai qua goc = hao X bot01/41 + vet mo ma bot10.
            const clip81 = (vx, vy, anx, any, dirx, diry) => {
              let bx = eu.nx + anx, by = eu.ny + any; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl;
              const sgn = (bx * diry - by * dirx) >= 0 ? 1 : -1;
              return sstep(-18, 18, sgn * (bx * (wy - vy) - by * (wx - vx))); };
            const clip = clip81(V[e][0], V[e][1], pv81.nx, pv81.ny, eu.ux, eu.uy)
              * clip81(V[(e + 1) % 4][0], V[(e + 1) % 4][1], nv81.nx, nv81.ny, -eu.ux, -eu.uy);
            let c = kind === "kit" ? kitAt(t, d - sh, e) : walkAt(t, d, e); const o = (j * W2 + i) * 4; // dot100 bo kep phan xa d<58 (nen texture thanh dai streak song song, CV1) - nguon 2D warp o kitAt + bong tiep xuc duoi
            if (kind === "kit" && d - sh < 58) { const _cs100 = .78 + .22 * sstep(0, 58, d - sh); c = [c[0] * _cs100, c[1] * _cs100, c[2] * _cs100]; } // dot102 mem bien contact 58 sstep thay tuyen tinh gay do doc (band song song, CV5 P1)
            let aMul61 = 1;
            if (kind === "kit") { // dot67 tram apron/bo ke MOI canh (dot61 chi canh1: apron sang rong con o DB/TN/TB bot1/22/31/43), giu nuoc hao; dot61 apron da Dong Nam sang rong: tram apron trong + bo ngoai ve da reu, mo dan bo ngoai cho co lo, giu nguyen nuoc hao d165-235
              const dE61 = d - sh;
              if (dE61 < 142) { const k61 = (.08 * (1 - sstep(73, 118, dE61)) + .04) * (1 - sstep(118, 142, dE61)); // dot102 tram tan mem qua moc 118 thay cat cung (band bo hao, CV5 P1) // dot97 moc tram khop remap nuoc 118/248 (cu 165/235 tram chong nuoc) // dot83 tram reu toi da .12 (dot82 .30 con dai den live82), gan mau da goc nhu dot80 // dot82 apron sang rong: tram nhe giua dot80 (.10) va dot67 gay dai den (.42) // dot80 live79 dai den cheo sau tuong bot04/08/09/13: tram dot67 .74+reu .42 bien apron da sang goc (~140) thanh dai den; giu gan mau goc, chi nhuom reu nhe
                c = [c[0] * .96 * (1 - k61) + 92 * k61, c[1] * .965 * (1 - k61) + 100 * k61, c[2] * .955 * (1 - k61) + 62 * k61]; }
              else if (dE61 > 224) { const k61 = sstep(224, 330, dE61); // dot102 nhuom bo ngoai bat dau mem tu 224 thay moc cung 248 // dot97 moc bo ngoai khop remap 248
                c = [c[0] * (.98 - .03 * k61) * (1 - .18 * k61) + 90 * .18 * k61, // dot83 bo ngoai nhuom reu .18 + alpha san .78 (dot82 .30/.66 = dai toi bo hao) // dot81 bo ngoai nhuom reu manh + alpha san .66 (cu .38 = dai da mo ma tren co bot19/22)
                     c[1] * (.985 - .025 * k61) * (1 - .18 * k61) + 98 * .18 * k61,
                     c[2] * (.975 - .03 * k61) * (1 - .18 * k61) + 60 * .18 * k61];
                aMul61 = 1 - .22 * k61; } }
            if (kind === "walk" && d > -40) { const k97 = .72 + .28 * Math.max(0, -d) / 40; // dot97 bong tiep xuc chan tuong trong d-40..0 (0,72 sat chan -> 1,0), het cam giac tuong troi tren co
              c = [c[0] * k97, c[1] * k97, c[2] * k97]; }
            px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = Math.round(255 * aD * aT * clip * aMul61); } }
        g.putImageData(img, 0, 0);
        out.push({ cv, e, t0, d0, ...edgeUV(e), W, H }); }
      // dot59 (live58 goc bot22/30 hao chua vong ro): 2 dai kit gap nhau o phan
      // giac sau sprite thap goc Nam/Tay nen nuoc bi che dung diem noi, chi thay
      // 2 dau kenh 2 ben thap. Them patch vong hao NGOAI chan thap clone cung kit
      // goc (apron trong - nuoc giua - bo ngoai theo khoang cach co dau toi cung),
      // noi tam kenh 2 canh ke qua phia truoc goc; vat thap ve sau van che phan
      // trung sprite, phan vong ngoai chan thap hien lien mach.
      const arc59 = (pts) => {
        const pad = 170, x0 = Math.floor(Math.min(...pts.map((p) => p[0])) - pad);
        const y0 = Math.floor(Math.min(...pts.map((p) => p[1])) - pad);
        const W = Math.ceil(Math.max(...pts.map((p) => p[0])) + pad - x0);
        const H = Math.ceil(Math.max(...pts.map((p) => p[1])) + pad - y0);
        const ST = 2, W2 = Math.ceil(W / ST), H2 = Math.ceil(H / ST);
        const cv = document.createElement("canvas"); cv.width = W2; cv.height = H2;
        const g = cv.getContext("2d"), img = g.createImageData(W2, H2), px = img.data;
        for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) {
          const wx = x0 + i * ST, wy = y0 + j * ST;
          let best = 1e18, sign = 1;
          for (let k = 0; k < pts.length - 1; k++) {
            const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
            const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
            const u = Math.max(0, Math.min(1, ((wx - ax) * dx + (wy - ay) * dy) / L2));
            const qx = ax + dx * u, qy = ay + dy * u, dd = Math.hypot(wx - qx, wy - qy);
            if (dd < best) { best = dd; sign = (dx * (wy - qy) - dy * (wx - qx)) >= 0 ? 1 : -1; } }
          if (best > 118) continue; // dot98 vong hao goc hep, het mang nuoc sau lan can bot30 // dot89 vong hao hep hon, het vet keo chan thap bot10 live88 // dot87 vong hao rong/mem hon, het nem co + keo texture goc bot22/10
          const endD = Math.min(Math.hypot(wx - pts[0][0], wy - pts[0][1]),
            Math.hypot(wx - pts[pts.length - 1][0], wy - pts[pts.length - 1][1]));
          const alpha = sstep(118, 72, best) * (.82 + .18 * sstep(0, 760, endD)); // dot87 san alpha dau vong .82, het vet mo/nem co dau vong bot22
          const dKit = Math.max(60, Math.min(205, 132 + sign * best * .62)); // dot98 dKit trong ngan sach che // dot89 kep dai kit vong goc, het keo texture
          const c = kitAt(wx * .89 + wy * .45, dKit, 3), o = (j * W2 + i) * 4; // dot87 pha kit doc truc canh, het keo texture cheo vong goc
          px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2];
          px[o + 3] = Math.round(255 * alpha); }
        g.putImageData(img, 0, 0);
        out.push({ cv, e: 0, t0: 0, d0: 0, a: [x0, y0], ux: 1, uy: 0, nx: 0, ny: 1, W, H }); };
      arc59([[14087, 11924], [13980, 12080], [14060, 12220], [14252, 12320], [14460, 12220], [14680, 12090], [15417, 11923]]); // dot87 vong Nam mem nhieu diem, het V nem co bot22
      // dot98 bo arc goc Tay: vong hao cong them mang nuoc sau lan can bot30, strip thang da du
      arc59([[20780, 8380], [21180, 8580], [21460, 8780], [21180, 8980], [20780, 9180]]); // dot88 dau hao cut bot10: 2 dau cung cu (20350,8250)/(20350,9320) nam sau ve phia trong thanh, lo dau kenh cut truoc thap Dong; rut dau cung ve sau than thap, dai kit doc tuong xu ly kenh 2 canh, arc chi noi vong ngoai goc
      this._strip55 = out; };
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const im = new Image();
      im.onload = () => { try { const c = document.createElement("canvas");
          c.width = 768; c.height = 768; const g = c.getContext("2d");
          g.drawImage(im, 0, 0); tiles.set(tx + "_" + ty, g.getImageData(0, 0, 768, 768).data);
        } catch {} if (--left === 0) build(); };
      im.onerror = () => { if (--left === 0) build(); };
      im.src = `assets/web/map/full/37/${tx}_${ty}.jpg`; }
    return null;
  }
  _drawStrip55(ctx, cam, vw, vh) {
    const strips = this._strip55Build();
    if (!strips) return;
    for (const s of strips) {
      const pts = [[s.t0, s.d0], [s.t0 + s.W, s.d0], [s.t0, s.d0 + s.H], [s.t0 + s.W, s.d0 + s.H]]
        .map(([t, d]) => [s.a[0] + s.ux * t + s.nx * d, s.a[1] + s.uy * t + s.ny * d]);
      if (Math.max(...pts.map((p) => p[0])) < cam.x || Math.min(...pts.map((p) => p[0])) > cam.x + vw ||
          Math.max(...pts.map((p) => p[1])) < cam.y || Math.min(...pts.map((p) => p[1])) > cam.y + vh) continue;
      // dot83 chi ve sub-rect strip giao viewport (t/d cua 4 goc khung): strip dai
      // 6-8k px truoc day raster ca dai moi khung (FPS live82 14-20 spike 3)
      let tMin = 1e18, tMax = -1e18, dMin = 1e18, dMax = -1e18;
      for (const [px, py] of [[cam.x, cam.y], [cam.x + vw, cam.y], [cam.x, cam.y + vh], [cam.x + vw, cam.y + vh]]) {
        const rx = px - s.a[0], ry = py - s.a[1], tt = rx * s.ux + ry * s.uy, dd = rx * s.nx + ry * s.ny;
        tMin = Math.min(tMin, tt); tMax = Math.max(tMax, tt); dMin = Math.min(dMin, dd); dMax = Math.max(dMax, dd); }
      tMin = Math.max(s.t0, tMin - 2); tMax = Math.min(s.t0 + s.W, tMax + 2);
      dMin = Math.max(s.d0, dMin - 2); dMax = Math.min(s.d0 + s.H, dMax + 2);
      if (tMax <= tMin || dMax <= dMin) continue;
      ctx.save();
      ctx.transform(s.ux, s.uy, s.nx, s.ny, s.a[0], s.a[1]);
      ctx.drawImage(s.cv, (tMin - s.t0) * s.cv.width / s.W, (dMin - s.d0) * s.cv.height / s.H,
        (tMax - tMin) * s.cv.width / s.W, (dMax - dMin) * s.cv.height / s.H,
        tMin, dMin, tMax - tMin, dMax - dMin);
      ctx.restore(); }
  }
  // dot55-B kit ngoai cong Dong (chi art tile GOC, ve o lop dat duoi vat/than):
  // cong Dong goc cua do dong, ngoai cong chi co co - khong duong/cau/hao nhu cong Nam.
  // Clone kit cong Nam (mat da chan tuong + hao nuoc + bo da + cau go, deu la tile nen)
  // lat ngang: hao NW-SE -> NE-SW song song canh Dong Nam, cau SW -> SE dung phoi canh
  // huong cong Dong. Duong da ngoai cau clone doan thang duong cong Tay (cung truc SE
  // doc +0,5) dich toi dau cau. Cua do o/490 la object ve sau lop dat: giu nguyen,
  // khong mo cua. Patch dung 1 lan tu tile 37, mask dai hao + hanh lang duong, feather
  // 2 dau dai/ cuoi duong vao co; chua tai xong tile thi khong ve (khong chan khung).
  _congDongKit55(cam, vw, vh) {
    const DX = 13900, DY = 10850, W = 3400, H = 2050; // rect dich quanh cong Dong 15300,11772 (dot58 rong hon cho duong dai)
    if (cam.x > DX + W || cam.y > DY + H || cam.x + vw < DX || cam.y + vh < DY) return null;
    if (this._kit55) return this._kit55;
    if (this._kit55Loading) return null;
    this._kit55Loading = true;
    const tiles = [];
    const need = (x0, y0, x1, y1) => { for (let ty = Math.floor(y0 / 768); ty <= Math.floor(y1 / 768); ty++)
      for (let tx = Math.floor(x0 / 768); tx <= Math.floor(x1 / 768); tx++) tiles.push([tx, ty]); };
    need(11228, 10632, 13828, 12132); // kit cong Nam quanh 12528,11382
    need(11600, 8600, 13100, 9550); // doan thang duong cong Tay
    const imgs = new Map(); let left = tiles.length;
    const build = (final59) => { try {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const g = cv.getContext("2d");
      const drawTiles = (gg, ox, oy, flipCx, rg) => { // ve tile goc trong rect nguon rg, ox/oy = dich -> canvas
        for (const [tx, ty] of tiles) { const im = imgs.get(tx + "_" + ty);
          if (!im || !im.naturalWidth) continue;
          if (tx * 768 + 768 <= rg[0] || tx * 768 >= rg[2] || ty * 768 + 768 <= rg[1] || ty * 768 >= rg[3]) continue;
          if (flipCx == null) gg.drawImage(im, tx * 768 + ox, ty * 768 + oy);
          else { gg.save(); gg.translate(flipCx, 0); gg.scale(-1, 1);
            gg.drawImage(im, tx * 768 + ox, ty * 768 + oy); gg.restore(); } } };
      // 1) hao/cau: kit Nam lat ngang quanh truc x=15300 (cong Dong), dich dy +390
      { const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
        const mg = mc.getContext("2d");
        // lat quanh tam cong: x' = 15300 - (x - 12528) = 27828 - x, y' = y + 364 (apron sat chan tuong)
        drawTiles(mg, -DX, 364 - DY, 2 * (13914 - DX), [11228, 10632, 13828, 12132]);
        mg.globalCompositeOperation = "destination-in";
        const ax55 = (x) => [x - DX, 11772 - .50918 * (x - 15300) - DY];
        const p1 = ax55(14280), p2 = ax55(16720), nx = .454 * 335, ny = .891 * 335; // dot56 hao cong Dong dai hon, het dau cut mo
        const grad = mg.createLinearGradient(14450 - DX, 0, 16350 - DX, 0); // dot81 thu dau dai kit: duoi feather xa con bong nha nguon = chu nhat ma tren apron bot18, strip DN duoi da lap
        grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(.2, "rgba(0,0,0,1)");
        grad.addColorStop(.8, "rgba(0,0,0,1)"); grad.addColorStop(1, "rgba(0,0,0,0)");
        mg.fillStyle = grad; mg.beginPath();
        mg.moveTo(p1[0], p1[1]); mg.lineTo(p2[0], p2[1]);
        mg.lineTo(p2[0] + nx, p2[1] + ny); mg.lineTo(p1[0] + nx, p1[1] + ny);
        mg.closePath(); mg.fill();
        g.drawImage(mc, 0, 0); }
      // 2) duong da VE SAU hao (dot57: ve truoc bi mask hao de mat doan noi dau cau, live56 duong lech/dut trong co): nguon Tay dich (+3270,+3057) tam duong thang truc cau, mask bat dau dung dau cau ngoai 15500,11915
      // dot58 (live57 ngoai cong Dong khong thay cau/duong thang): mask bat dau NGAY
      // tren mat cau 15420,11875 (het khe co giua cau va duong), rong 216, keo dai
      // thang truc doc +0,5 toi 16860,12595 bang 2 luot art lap doc truc (+920,+460)
      // feather cuoi duong vao co; mep mask mem bang luot stroke rong alpha thap duoi.
      // dot64 (Huy: lay code cau huong kia co san, bo cau thu tuc phang nau/
      // duong xam dot59/60): hanh lang cau cong Dong ve lai bang chinh tile
      // cau go cong Nam (bot44: van cu reu, mo da, hao sat tuong, apron da
      // reu) lat ngang dung phoi canh cong Dong, full opacity, mask dung
      // hanh lang truc cau keo qua 2 dau mo da. Khong nen nau, khong lan/tru
      // bi them, khong khe van thu tuc - art goc tu mang van/mep/mo.
      { const bx0 = 15262, by0 = 11750, bx1 = 15668, by1 = 12008;
        const bc = document.createElement("canvas"); bc.width = W; bc.height = H;
        const bg = bc.getContext("2d");
        drawTiles(bg, -DX, 364 - DY, 2 * (13914 - DX), [11228, 10632, 13828, 12132]);
        const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
        const mg = mc.getContext("2d"); mg.lineCap = "butt";
        mg.strokeStyle = "rgba(0,0,0,.45)"; mg.lineWidth = 196; // mep mem 2 ben hanh lang
        mg.beginPath(); mg.moveTo(bx0 - DX, by0 - DY); mg.lineTo(bx1 - DX, by1 - DY); mg.stroke();
        mg.strokeStyle = "#fff"; mg.lineWidth = 172;
        mg.beginPath(); mg.moveTo(bx0 - DX, by0 - DY); mg.lineTo(bx1 - DX, by1 - DY); mg.stroke();
        bg.globalCompositeOperation = "destination-in"; bg.drawImage(mc, 0, 0);
        g.drawImage(bc, 0, 0); }
      { const road58 = (ox, oy, x0, y0, x1, y1, fade) => {
          const rc = document.createElement("canvas"); rc.width = W; rc.height = H;
          const rg = rc.getContext("2d"); drawTiles(rg, ox - DX, oy - DY, null, [11600, 8600, 13100, 9550]);
          const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
          const mg = mc.getContext("2d");
          const grad = mg.createLinearGradient(x0 - DX, y0 - DY, x1 - DX, y1 - DY);
          grad.addColorStop(0, "rgba(0,0,0,1)"); grad.addColorStop(1 - fade, "rgba(0,0,0,1)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          mg.strokeStyle = grad; mg.lineCap = "round";
          mg.lineWidth = 176; mg.globalAlpha = .4; // dot89 vai duong hep hon, het tam giac co/bong cau bot43 live88 // dot81 vai duong rong hon, het vet co vai cau bot43 // dot65 mep mem vua mat da goc (~122px vuong goc), mask 252/216 cu keo co nguon vao thanh dai co/dat tach dau cau
          mg.beginPath(); mg.moveTo(x0 - DX, y0 - DY); mg.lineTo(x1 - DX, y1 - DY); mg.stroke();
          mg.lineWidth = 152; mg.globalAlpha = 1; // dot89
          mg.beginPath(); mg.moveTo(x0 - DX, y0 - DY); mg.lineTo(x1 - DX, y1 - DY); mg.stroke();
          rg.globalCompositeOperation = "destination-in"; rg.drawImage(mc, 0, 0);
          g.drawImage(rc, 0, 0); };
        // dot65 ve SAU hanh lang cau, bat dau ngay dau van cau 15570,11950: truoc day hanh lang cau (tile apron/co quanh van) ve sau de mat doan duong noi, con khe co. (live64 duong da cach apron dai co/dat, chua noi dau cau): do
        // tam art duong Tay tu tile nguon (sx12200 dai da y8743-8879 tam 8811)
        // lech truc mask -101px -> oy +101 ca 2 luot, tam da trung truc cau;
        // mask thu 216->150 vua mat da, het co nguon lot trong mask.
        road58(3270, 3094, 15570, 11950, 16460, 12395, .04);
        road58(4190, 3554, 16340, 12335, 16860, 12595, .55);
        // dot66 tam giac co vai duong dau cau Dong: mat duong hep hon apron/mo
        // cau nen 2 vai con tam giac co. Vai da thu hep dan bang chinh art
        // duong Tay (cung offset luot 1), rong 250 tai dau cau -> 150 sau 340px
        // doc truc, feather mep; khong ve tay, khong doi he mau.
        { const sc = document.createElement("canvas"); sc.width = W; sc.height = H;
          const sg66 = sc.getContext("2d"); drawTiles(sg66, 3270 - DX, 3094 - DY, null, [11600, 8600, 13100, 9550]);
          const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
          const mg = mc.getContext("2d");
          const ux = .894, uy = .447, nx = -.447, ny = .894;
          const P = (t, h) => [15570 + ux * t + nx * h - DX, 11950 + uy * t + ny * h - DY];
          const poly = (h0, h1) => { mg.beginPath();
            const a = P(-90, h0), b = P(470, h1), c = P(470, -h1), d = P(-90, -h0); // dot85 vai da keo nguoc qua dau cau lap nem toi bo hao bot43 // dot81 vai da keo dai/rong lap tam giac co bot43
            mg.moveTo(a[0], a[1]); mg.lineTo(b[0], b[1]); mg.lineTo(c[0], c[1]); mg.lineTo(d[0], d[1]);
            mg.closePath(); mg.fill(); };
          mg.fillStyle = "rgba(0,0,0,.4)"; poly(164, 96); // dot89 vai da hep, het nem toi hai vai cau // dot85 vai rong hon
          mg.fillStyle = "#fff"; poly(152, 88); // dot89
          sg66.globalCompositeOperation = "destination-in"; sg66.drawImage(mc, 0, 0);
          g.drawImage(sc, 0, 0); } }
      // dot64 dong bo apron cong Dong voi strip Dong Nam dot61 (tram reu):
      // pixel da be sang trong kit (apron/bo ke) tram ~0,82 + pha reu, van
      // cau toi + nuoc hao + duong da xam khong doi he mau.
      try { const img64 = g.getImageData(0, 0, W, H), d64 = img64.data;
        for (let k = 0; k < d64.length; k += 4) { const r = d64[k], gg = d64[k + 1], b = d64[k + 2];
          if (d64[k + 3] > 8 && r > 148 && gg > 132 && b > 100 && r - b > 24) {
            d64[k] = r * .92; d64[k + 1] = gg * .94; d64[k + 2] = b * .90; } } // dot83 kit cong Dong tram nhe (cu .80/.84/.78 = dai den chan cong live82 bot43)
        g.putImageData(img64, 0, 0); } catch (e64) {}
      this._kit55 = { cv, x: DX, y: DY };
    } catch (e) { console.warn("kit55", e); this._kit55 = null; }
      if (final59) this._kit55Loading = false; };
    // dot59: 1 tile treo tai tren live thi kit cau/hao cong Dong khong bao gio
    // dung (hao strip van hien chay qua truc cong). Dung tam sau 3,5s bang tile
    // da co, tile ve du thi dung lai ban day du.
    setTimeout(() => build(false), 3500);
    for (const [tx, ty] of tiles) { const im = new Image();
      im.onload = im.onerror = () => { if (--left <= 0) build(true); };
      im.src = `assets/web/map/full/37/${tx}_${ty}.jpg`; imgs.set(tx + "_" + ty, im); }
    return null;
  }
  // dot66 tam giac co vai duong cong Tay: vai da thu hep dan sat mep duong
  // goc phia thanh (bot45), art dich tu chinh doan duong Tay ke ben (dich
  // nguoc phap tuyen 70px cho mat da lap vai), feather mep ngoai.
  // dot84 cau cong Nam thang truc: cau goc lech truc vom cong ~88px doc tuong
  // (tam cau 12363,11515 so vom 12528,11382) -> bot44 tren apron, diem vao mat
  // tuong live83. Ve lai hanh lang cau bang chinh tile cau Nam dich (+79,+39)
  // doc tuong, mask truc 12645,11425 -> 12239,11683 qua tam vom; bot44 tam cau
  // 12442,11554, diem vao dau cau ngoai 12239,11683.
  _cauNam84(cam, vw, vh) {
    const DX = 11800, DY = 11000, W = 1400, H = 1000;
    if (cam.x > DX + W || cam.y > DY + H || cam.x + vw < DX || cam.y + vh < DY) return null;
    if (this._cauNam84Cv) return this._cauNam84Cv;
    if (this._cauNam84Loading) return null;
    this._cauNam84Loading = true;
    const tiles = [];
    for (let ty = 14; ty <= 15; ty++) for (let tx = 15; tx <= 17; tx++) tiles.push([tx, ty]);
    const imgs = new Map(); let left = tiles.length;
    const build = () => { try {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const g = cv.getContext("2d");
      // dot104 bo fill phang cau Nam (mang chu nhat khi tile cham)
      for (const [tx, ty] of tiles) { const im = imgs.get(tx + "_" + ty);
        if (im && im.naturalWidth) g.drawImage(im, tx * 768 - DX + 79, ty * 768 - DY + 39); }
      const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
      const mg = mc.getContext("2d"); mg.lineCap = "round"; // dot85 dau mask tron, het goc butt lo nem toi
      mg.strokeStyle = "rgba(0,0,0,.4)"; mg.lineWidth = 160; // dot89 mask cau Nam hep, het bong tam giac sau cau bot44
      mg.beginPath(); mg.moveTo(12645 - DX, 11425 - DY); mg.lineTo(12239 - DX, 11683 - DY); mg.stroke();
      mg.strokeStyle = "#fff"; mg.lineWidth = 140; // dot89 // dot85 mask vua mat cau, khong keo bong/mo da toi vao hanh lang
      mg.beginPath(); mg.moveTo(12645 - DX, 11425 - DY); mg.lineTo(12239 - DX, 11683 - DY); mg.stroke();
      g.globalCompositeOperation = "destination-in"; g.drawImage(mc, 0, 0);
      this._cauNam84Cv = { cv, x: DX, y: DY };
    } catch (e) { this._cauNam84Cv = null; } this._cauNam84Loading = false; };
    setTimeout(() => { if (!this._cauNam84Cv) build(); }, 3500);
    for (const [tx, ty] of tiles) { const im = new Image();
      im.onload = im.onerror = () => { if (--left <= 0) build(); };
      im.src = `assets/web/map/full/37/${tx}_${ty}.jpg`; imgs.set(tx + "_" + ty, im); }
    return null;
  }

  // dot102 (Huy duyet clone tron bo kit cong nhu cong Dong cho Bac/Tay, ban co
  // van 6/6 TONG-HOP-DOT102): kit Bac/Tay tu 1 hanh lang cau (dot100/101, duong
  // noi lay art tile cau Nam keo dai = vet dat nau mep thang s560-900, hao chi lo
  // 2 vai) thanh TRON BO 5 lop nhu _congDongKit55: dai hao/bo/apron doc tuong
  // t+-1250 sau 335 feather 2 dau (khop strip canh sau dich -55 phap tuyen, tam
  // nuoc lech strip ~55px CV2) + lap hong/hanh lang cau giu nguyen dot101 (truc
  // art slope .635, dau butt, lop hong dich nguon +300) + duong da clone doan
  // duong cong Tay (nguon rieng nhu Dong, khong phai art quanh cau Nam) bien
  // hinh theo truc cong 2 luot toi s1480 + vai da taper + tram tong da sang.
  // Canh sau thap che tam cau co huu (Bac thoat silhouette s~579, Tay s~418 CV2):
  // kit lop dat doc duoc hao 2 vai + duong da + mep cau, khong lo mat cau nhu
  // Dong/Nam. Ve lop dat sau strip truoc vat, cache tung cong, ban tam 3.5s.
  _kitCong102(cam, vw, vh) {
    const GATES102 = [
      { id: "bac", ax: 19175, ay: 7598, ux: .845, uy: -.535, sx: -1, sy: -1,
        wx: .886, wy: .463, nx: .463, ny: -.886, rsx: 1, rsy: -1 },
      { id: "tay", ax: 11829, ay: 8640, ux: -.845, uy: -.535, sx: 1, sy: -1,
        wx: .886, wy: -.463, nx: -.463, ny: -.886, rsx: -1, rsy: -1 },
    ];
    const out102 = [];
    for (const G of GATES102) {
      const DX = Math.round(G.ax - 1550), DY = Math.round(G.ay - 1400), W = 3100, H = 2300;
      if (cam.x > DX + W || cam.y > DY + H || cam.x + vw < DX || cam.y + vh < DY) continue;
      const key = "_kit102_" + G.id;
      if (this[key]) { out102.push(this[key]); if (!this[key + "Loading"]) continue; }
      if (this[key + "Loading"]) continue;
      this[key + "Loading"] = true;
      const tileSet = new Set();
      const need102 = (x0, y0, x1, y1) => { for (let ty = Math.floor(y0 / 768); ty <= Math.floor(y1 / 768); ty++)
        for (let tx = Math.floor(x0 / 768); tx <= Math.floor(x1 / 768); tx++) tileSet.add(tx + "_" + ty); };
      need102(11228, 10632, 13828, 12132); // kit cong Nam: dai hao + cau
      need102(11600, 8600, 13100, 9550); // doan thang duong da cong Tay
      const tiles = [...tileSet].map((k) => k.split("_").map(Number));
      const imgs = new Map(); let left = tiles.length, done102 = false, loi103 = 0;
      const build = (final102) => { try {
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        const g = cv.getContext("2d");
        const P102 = (ss, hh = 0) => [G.ax + G.ux * ss - G.uy * hh - DX, G.ay + G.uy * ss + G.ux * hh - DY];
        // Ve tile nguon trong rect rg bien hinh (fx,fy) quanh diem nguon (cxS,cyS)
        // neo vao diem dich (cxD,cyD) tren canvas.
        const drawSrc102 = (gg, rg, fx, fy, cxS, cyS, cxD, cyD) => {
          gg.save(); gg.translate(cxD, cyD); gg.scale(fx, fy); gg.translate(-cxS, -cyS);
          for (const [tx, ty] of tiles) { const im = imgs.get(tx + "_" + ty);
            if (!im || !im.naturalWidth) continue;
            if (tx * 768 + 768 <= rg[0] || tx * 768 >= rg[2] || ty * 768 + 768 <= rg[1] || ty * 768 >= rg[3]) continue;
            gg.drawImage(im, tx * 768, ty * 768); }
          gg.restore(); };
        // 1) Dai hao/bo/apron doc tuong nhu lop 1 kit Dong, feather 2 dau dai.
        { const bc = document.createElement("canvas"); bc.width = W; bc.height = H;
          const bg = bc.getContext("2d");
          // dot104 bo fill phang duoi mask dai hao (lo mang olive chu nhat khi art nguon khong phu mask, live103)
          const [ccx, ccy] = P102(230);
          drawSrc102(bg, [11228, 10632, 13828, 12132], G.sx, G.sy, 12442, 11554, ccx, ccy);
          const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
          const mg = mc.getContext("2d");
          const Q102 = (t, d) => [G.ax + G.wx * t + G.nx * d - DX, G.ay + G.wy * t + G.ny * d - DY];
          const grad = mg.createLinearGradient(...Q102(-1250, 0), ...Q102(1250, 0));
          grad.addColorStop(0, "rgba(0,0,0,0)"); grad.addColorStop(.16, "rgba(0,0,0,1)");
          grad.addColorStop(.84, "rgba(0,0,0,1)"); grad.addColorStop(1, "rgba(0,0,0,0)");
          mg.fillStyle = grad; mg.beginPath();
          const q1 = Q102(-1250, -55), q2 = Q102(1250, -55), q3 = Q102(1250, 280), q4 = Q102(-1250, 280);
          mg.moveTo(...q1); mg.lineTo(...q2); mg.lineTo(...q3); mg.lineTo(...q4); mg.closePath(); mg.fill();
          // dot104 feather mep d (gradient vuong goc dai): mask cu chi feather doc t, mep d=-55/280 cat cung = vet thang 2500px quanh cong
          mg.globalCompositeOperation = "destination-in";
          const gradD104 = mg.createLinearGradient(...Q102(0, -55), ...Q102(0, 280));
          gradD104.addColorStop(0, "rgba(0,0,0,0)"); gradD104.addColorStop(.18, "rgba(0,0,0,1)");
          gradD104.addColorStop(.82, "rgba(0,0,0,1)"); gradD104.addColorStop(1, "rgba(0,0,0,0)");
          mg.fillStyle = gradD104; mg.fillRect(0, 0, W, H);
          bg.globalCompositeOperation = "destination-in"; bg.drawImage(mc, 0, 0);
          g.drawImage(bc, 0, 0); }
        // 2) Lap hong + hanh lang cau giu nguyen dot101 (butt, dich nguon +300).
        const layer102 = (shiftS, s0, s1, cap102) => {
          const lc = document.createElement("canvas"); lc.width = W; lc.height = H;
          const lg = lc.getContext("2d");
          // dot105 bo fill phang duoi mask (mang nau tren co), nhu dai hao dot104
          const [cxD, cyD] = P102(230 + shiftS);
          drawSrc102(lg, [11228, 10632, 13828, 12132], G.sx, G.sy, 12442, 11554, cxD, cyD);
          const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
          const mg = mc.getContext("2d"); mg.lineCap = cap102;
          const [x0, y0] = P102(s0), [x1, y1] = P102(s1);
          mg.strokeStyle = "rgba(0,0,0,.45)"; mg.lineWidth = 196;
          mg.beginPath(); mg.moveTo(x0, y0); mg.lineTo(x1, y1); mg.stroke();
          mg.strokeStyle = "#fff"; mg.lineWidth = 172;
          mg.beginPath(); mg.moveTo(x0, y0); mg.lineTo(x1, y1); mg.stroke();
          lg.globalCompositeOperation = "destination-in"; lg.drawImage(mc, 0, 0);
          return lc; };
        g.drawImage(layer102(300, -260, 80, "round"), 0, 0);
        g.drawImage(layer102(0, 40, 560, "butt"), 0, 0);
        // 3) Duong da ngoai cau: art duong cong Tay bien hinh theo truc cong
        // (Bac lat doc slope +.5 -> -.5 gan truc -.635; Tay xoay 180 slope +.5
        // gan truc +.633), 2 luot lap doc truc, feather cuoi duong vao co.
        const road102 = (sC, s0, s1, fade) => {
          const rc = document.createElement("canvas"); rc.width = W; rc.height = H;
          const rg = rc.getContext("2d");
          // dot105 bo fill phang duoi mask duong (mang nau), pixel den nguon da recolor buoc 5
          const [cxD, cyD] = P102(sC);
          drawSrc102(rg, [11600, 8600, 13100, 9550], G.rsx, G.rsy, 12468, 8945, cxD, cyD);
          const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
          const mg = mc.getContext("2d");
          const [x0, y0] = P102(s0), [x1, y1] = P102(s1);
          const grad = mg.createLinearGradient(x0, y0, x1, y1);
          grad.addColorStop(0, "rgba(0,0,0,1)"); grad.addColorStop(1 - fade, "rgba(0,0,0,1)");
          grad.addColorStop(1, "rgba(0,0,0,0)");
          mg.strokeStyle = grad; mg.lineCap = "round";
          mg.lineWidth = 176; mg.globalAlpha = .4;
          mg.beginPath(); mg.moveTo(x0, y0); mg.lineTo(x1, y1); mg.stroke();
          mg.lineWidth = 152; mg.globalAlpha = 1;
          mg.beginPath(); mg.moveTo(x0, y0); mg.lineTo(x1, y1); mg.stroke();
          rg.globalCompositeOperation = "destination-in"; rg.drawImage(mc, 0, 0);
          g.drawImage(rc, 0, 0); };
        road102(565, 470, 1150, .04); // dot102 neo nguon giua doan da that (x12373-12991 nhu kit Dong), luot 2 dung lai cung doan dich truc
        road102(1265, 1050, 1480, .55);
        // 4) Vai da thu hep dau cau nhu kit Dong (250 -> 150 sau 440px doc truc).
        { const sc = document.createElement("canvas"); sc.width = W; sc.height = H;
          const sg = sc.getContext("2d");
          // dot105 bo fill phang vai da duoi mask (mang nau)
          const [cxD, cyD] = P102(565);
          drawSrc102(sg, [11600, 8600, 13100, 9550], G.rsx, G.rsy, 12468, 8945, cxD, cyD);
          const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
          const mg = mc.getContext("2d");
          const poly = (h0, h1) => { mg.beginPath();
            const a = P102(380, h0), b = P102(820, h1), c = P102(820, -h1), d = P102(380, -h0);
            mg.moveTo(...a); mg.lineTo(...b); mg.lineTo(...c); mg.lineTo(...d); mg.closePath(); mg.fill(); };
          mg.fillStyle = "rgba(0,0,0,.4)"; poly(164, 96);
          mg.fillStyle = "#fff"; poly(152, 88);
          sg.globalCompositeOperation = "destination-in"; sg.drawImage(mc, 0, 0);
          g.drawImage(sc, 0, 0); }
        // 5) Tram tong da sang dong bo strip nhu kit Dong dot83.
        try { const img102 = g.getImageData(0, 0, W, H), d102 = img102.data;
          for (let k = 0; k < d102.length; k += 4) { const r = d102[k], gg = d102[k + 1], b = d102[k + 2];
            if (d102[k + 3] > 8 && r < 14 && gg < 14 && b < 14) { // dot102 pixel void den nguon trong dai hao/duong -> tong da, het mang den lot trong thanh Tay
              d102[k] = 84; d102[k + 1] = 90; d102[k + 2] = 64; } // tong co, hoa nen trong thanh
            else if (d102[k + 3] > 8 && r > 148 && gg > 132 && b > 100 && r - b > 24) {
              d102[k] = r * .92; d102[k + 1] = gg * .94; d102[k + 2] = b * .90; } }
          g.putImageData(img102, 0, 0); } catch (e102) {}
        this[key] = { cv, x: DX, y: DY };
      } catch (e) { if (final102) this[key] = null; }
        if (final102) { done102 = true; this[key + "Loading"] = false; } };
      // dot103 KHONG ban tam fill phang: live102 tile cham >3,5s -> dai hao olive
      // rgb(88,94,68)/duong da phang phu man, tile treo thi vinh vien. Chi build
      // khi du tile that; tile loi/treo 12s retry 1 lan, van loi thi bo kit
      // (strip/underlay phu apron) thay olive vinh vien. Cache tile dung chung
      // 2 cong (cung bo tile nguon, dot102 tai trung 42 luot).
      this._tile37_103 = this._tile37_103 || new Map();
      const tai103 = (tx, ty, lan) => { const k = tx + "_" + ty;
        let im = this._tile37_103.get(k);
        if (im && im.complete && im.naturalWidth) { imgs.set(k, im);
          if (--left <= 0) { if (loi103) { this[key] = null; this[key + "Loading"] = false; } else build(true); } return; }
        if (!im || lan) { im = new Image(); this._tile37_103.set(k, im); }
        imgs.set(k, im); let xong = false;
        const het = (ok) => { if (xong) return; xong = true;
          if (!ok && !lan) { tai103(tx, ty, 1); return; }
          if (!ok) loi103++;
          if (--left <= 0) { if (loi103) { this[key] = null; this[key + "Loading"] = false; } else build(true); } };
        im.addEventListener("load", () => het(!!im.naturalWidth), { once: true });
        im.addEventListener("error", () => het(false), { once: true });
        setTimeout(() => het(!!(im.complete && im.naturalWidth)), 12000);
        if (lan || !im.src) im.src = `assets/web/map/full/37/${tx}_${ty}.jpg` + (lan ? "?thu103=1" : ""); };
      for (const [tx, ty] of tiles) tai103(tx, ty, 0);
    }
    return out102;
  }
  _congTayVai66(cam, vw, vh) {
    const DX = 11400, DY = 8200, W = 1400, H = 1000;
    if (cam.x > DX + W || cam.y > DY + H || cam.x + vw < DX || cam.y + vh < DY) return null;
    if (this._vai66) return this._vai66;
    if (this._vai66Loading) return null;
    this._vai66Loading = true;
    const tiles = [];
    for (let ty = 10; ty <= 12; ty++) for (let tx = 14; tx <= 17; tx++) tiles.push([tx, ty]);
    const imgs = new Map(); let left = tiles.length;
    const build = () => { try {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const g = cv.getContext("2d");
      for (const [tx, ty] of tiles) { const im = imgs.get(tx + "_" + ty);
        if (im && im.naturalWidth) g.drawImage(im, tx * 768 - DX + 31, ty * 768 - DY - 63); }
      const mc = document.createElement("canvas"); mc.width = W; mc.height = H;
      const mg = mc.getContext("2d");
      const ux = .894, uy = .447, nx = .447, ny = -.894; // truc duong doc +0,5, phap tuyen ve phia thanh (Dong Bac)
      const P = (t, h) => [11720 + ux * t + nx * h - DX, 8560 + uy * t + ny * h - DY];
      const poly = (hFar, hNear) => { mg.beginPath();
        const a = P(0, hFar), b = P(760, hFar * .55), c = P(760, hNear), d = P(0, hNear);
        mg.moveTo(a[0], a[1]); mg.lineTo(b[0], b[1]); mg.lineTo(c[0], c[1]); mg.lineTo(d[0], d[1]);
        mg.closePath(); mg.fill(); };
      mg.fillStyle = "rgba(0,0,0,.4)"; poly(132, 30);
      mg.fillStyle = "#fff"; poly(118, 42);
      g.globalCompositeOperation = "destination-in"; g.drawImage(mc, 0, 0);
      this._vai66 = { cv, x: DX, y: DY };
    } catch (e) { this._vai66 = null; } this._vai66Loading = false; };
    setTimeout(() => { if (!this._vai66) build(); }, 3500);
    for (const [tx, ty] of tiles) { const im = new Image();
      im.onload = im.onerror = () => { if (--left <= 0) build(); };
      im.src = `assets/web/map/full/37/${tx}_${ty}.jpg`; imgs.set(tx + "_" + ty, im); }
    return null;
  }
  // dot78 underlay grain theo chunk (768x384 native): nen tong co goc + tile co clone
  // guong parity dung nhu lop co chunk nuong + grain52 cung offset the gioi, roi cat alpha
  // theo mask warp _voidUnder (16x8 cell/chunk keo mem, lien qua bien chunk). Cache LRU 24.
  _tintGrad79(g, w, h, x0, y0, sw116 = CHUNK_W, sh116 = CHUNK_H) {
    // dot118 tint luoi endpoint-aligned buoc ~96 world: gradient 2x2 cu kep phang
    // ngoai 1/4-3/4 span + crop apron lam tint nhay bac dung bien ngang chunk
    // (pha 0,929 tren / 0,071 duoi) va plateau slab tong. Luoi moi: diem mau tai
    // bien chung dung chung 2 phia, tam texel trung diem mau (ve lech nua texel).
    if (!this._origFill) return;
    if (!this._abl110) { this._abl110 = {}; try { for (const v of new URLSearchParams(location.search).getAll("abl")) for (let k of v.split(/[,+;|\s]+/)) { k = k.trim().toLowerCase().replace(/-/g, ""); if (k) this._abl110[k] = 1; } } catch {} }
    if (this._abl110.tintoff) return;
    const _old118 = !!this._abl110.tintold;
    const nx118 = _old118 ? 2 : Math.max(2, Math.round(sw116 / 96) + 1);
    const ny118 = _old118 ? 2 : Math.max(2, Math.round(sh116 / 96) + 1);
    const tc = document.createElement("canvas"); tc.width = nx118; tc.height = ny118;
    const tg = tc.getContext("2d"), ti = tg.createImageData(nx118, ny118);
    for (let j118 = 0; j118 < ny118; j118++) for (let i118 = 0; i118 < nx118; i118++) {
      const fc = this._fillAt(x0 + sw116 * i118 / (nx118 - 1), y0 + sh116 * j118 / (ny118 - 1)) || [88, 87, 50];
      const o118 = (j118 * nx118 + i118) * 4;
      ti.data[o118] = fc[0]; ti.data[o118 + 1] = fc[1]; ti.data[o118 + 2] = fc[2]; ti.data[o118 + 3] = 255;
    }
    tg.putImageData(ti, 0, 0);
    g.save(); g.globalCompositeOperation = "source-atop"; g.globalAlpha = .14;
    g.imageSmoothingEnabled = true;
    if (_old118) g.drawImage(tc, 0, 0, w, h);
    else g.drawImage(tc, -w / (2 * (nx118 - 1)), -h / (2 * (ny118 - 1)), w * nx118 / (nx118 - 1), h * ny118 / (ny118 - 1));
    g.restore();
  }
  _underChunk78(cx, cy) {
    this._underCache78 = this._underCache78 || new Map();
    const key = cx + ":" + cy;
    let cv = this._underCache78.get(key);
    if (cv !== undefined) { this._underCache78.delete(key); this._underCache78.set(key, cv); return cv; }
    // chunk khong void (art dac) thi khong bake: mau voidAt35 luoi 9x5 trong chunk
    let _vmax78 = 0;
    for (let _gy = -1; _gy <= 5; _gy++) for (let _gx = -1; _gx <= 9; _gx++) // dot118 gate mau vong ke: 2 o chung bien khong lech quyet dinh bake/null
      _vmax78 = Math.max(_vmax78, voidAt35(cx * CHUNK_W + _gx * 96, cy * CHUNK_H + _gy * 96), sampleCov79(this._cov79, cx * CHUNK_W + _gx * 96, cy * CHUNK_H + _gy * 96)); // dot79 gate underlay gom coverage dilate, khong dung bien chunk bot27/28
    if (_vmax78 < .008) { while (this._underCache78.size >= 48) this._underCache78.delete(this._underCache78.keys().next().value);
      this._underCache78.set(key, null); return null; } // dot92 null cung phai evict, cache khong tran; dot84 gate .03->.008
    // dot93 ngan sach bake underlay toi da 1/khung (2/khung dot92 van spike FPS
    // tuong 7-19 live92). Het ngan sach tra false, khac null=khong void: drawGround
    // ve fallback _voidUnder lap mang den trong luc cho bake, khong cache false.
    if ((this._underNew92 || 0) >= 1) return false;
    this._underNew92 = (this._underNew92 || 0) + 1;
    cv = document.createElement("canvas"); cv.width = CHUNK_W / 2; cv.height = CHUNK_H / 2; // dot92 underlay texel2 nhu chunk nuong: bake/ve re 4x, chi lo qua feather
    const g = cv.getContext("2d");
    g.fillStyle = "rgb(88,87,50)"; g.fillRect(0, 0, CHUNK_W / 2, CHUNK_H / 2); // dot91 khop nen chunk nuong (88,87,50): dot90 ha tong lam chunk chua nuong lech bac dung bien chunk live90
    const _mx78 = (cx & 1) ? -1 : 1, _my78 = (cy & 1) ? -1 : 1;
    g.save(); g.globalAlpha = .9; // dot91 khop clone chunk nuong .9 (dot90 .84 = seam chunk nuong/chua nuong live90, ve trung da bo o dot90) // dot78 clone alpha .9 nhu chunk, grain52 ha .3 (sau78e clone .62+grain .3 = void min phang bot09/31)
    g.translate(_mx78 < 0 ? CHUNK_W / 2 : 0, _my78 < 0 ? CHUNK_H / 2 : 0); g.scale(_mx78, _my78);
    g.drawImage(this._grassTile76, 0, 0, 768, 384, 0, 0, CHUNK_W / 2, CHUNK_H / 2); g.restore();
    applyGrain52(g, CHUNK_W / 2, CHUNK_H / 2, cx * CHUNK_W / 2, cy * CHUNK_H / 2, .30); // dot93 underlay nua phan giai grain .55 keo 2x thanh co vuong live92; clone da co grain that
    this._tintGrad79(g, CHUNK_W / 2, CHUNK_H / 2, cx * CHUNK_W, cy * CHUNK_H); // dot79 underlay nhuom gradient nhu chunk
    const _sw78 = Math.min(16, 584 - cx * 16), _sh78 = Math.min(8, 408 - cy * 8);
    // dot118 apron 1 cell mask underlay: cat dung sub-rect chunk kep alpha mep o,
    // alpha nhay toan hieu 2 cell 48px tai bien ngang y=384k lo bg nau. Mo rong
    // nguon 1 cell moi phia (kep bien anh) + dich dich tuong ung: noi suy lien
    // qua bien nhu drawGround fallback ve mask toan cuc.
    const _ux118 = Math.max(0, cx * 16 - 1), _uy118 = Math.max(0, cy * 8 - 1);
    const _uw118 = Math.min(this._voidUnder.width, cx * 16 + _sw78 + 1) - _ux118;
    const _uh118 = Math.min(this._voidUnder.height, cy * 8 + _sh78 + 1) - _uy118;
    g.globalCompositeOperation = "destination-in"; g.imageSmoothingEnabled = true;
    g.drawImage(this._voidUnder, _ux118, _uy118, _uw118, _uh118, (_ux118 - cx * 16) * 24, (_uy118 - cy * 8) * 24, _uw118 * 24, _uh118 * 24);
    // dot92 GOC TREO TAB live91: dot91 viet while(...) roi comment nuot mat lenh
    // delete, than vong lap thanh set(key,cv) o dong sau -> size dung 49, lap vo han.
    while (this._underCache78.size >= 48) this._underCache78.delete(this._underCache78.keys().next().value);
    this._underCache78.set(key, cv); return cv;
  }
  drawGround(ctx, cam, vw, vh, bgSkipped115) {
    cam = { x: Math.round(cam.x), y: Math.round(cam.y) }; // dot107 snap camera nguyen: chunk/underlay/strip cung bien nguyen, het seam doc nhay khi di qua bien chunk 216/202
    const cx0 = Math.floor(cam.x / CHUNK_W), cx1 = Math.floor((cam.x + vw) / CHUNK_W);
    const cy0 = Math.floor(cam.y / CHUNK_H), cy1 = Math.floor((cam.y + vh) / CHUNK_H);
    this._frameNo = (this._frameNo || 0) + 1;
    if (!this._abl110) { this._abl110 = {}; try { for (const v of new URLSearchParams(location.search).getAll("abl")) for (let k of v.split(/[,+;|\s]+/)) { k = k.trim().toLowerCase().replace(/-/g, ""); if (k) this._abl110[k] = 1; } } catch {} } // dot117 AB robust: getAll + ,+;|space + hoa/thuong + bg-merge, het sai cu phap im lang
    const _AN110 = { ...((this.world && this.world.anVe) || {}), ...this._abl110 };
    const _scale117 = Math.abs((ctx.getTransform && ctx.getTransform().a) || 1);
    const _frac117 = Math.abs(_scale117 - Math.round(_scale117)) > .001 && !_AN110.nearest;
    this._scale117 = _scale117; this._frac117 = _frac117;
    if (!this._p107 || this._frameNo % 60 === 0) { if (this._p107 && this._p107.frames >= 30) { this._p107pub = this._p107; this._p110pub = { bg: this.world ? this.world._p109bg || 0 : 0, obj: this.world ? this.world._p109obj || 0 : 0, label: this.world ? this.world._p109label || 0 : 0, body: this.world ? this.world._p110body || 0 : 0 }; } this._p107 = { frames: 0, stripMs: 0, kitMs: 0, decorMs: 0, decorN: 0, chunkMs: 0, bakeMs: 0, bakeN: 0, underMs: 0, compHit: 0, compMiss: 0, compEmpty: 0, compBakeN: 0, mHit: 0, mMiss: 0, mBakeN: 0, bSkip: 0 }; } this._p107.frames++; if (this._p107.frames===1 && this.world) { this.world._p109bg=0; this.world._p109obj=0; this.world._p109label=0; this.world._p110body=0; } // dot109 reset counter world theo cua so; dot108 snapshot cua so tron cho HUD (doc cua so do 1-8 khung = counter0 live107) + bake ms/khung
    { const _now35 = performance.now(); this._dt35 = this._lastDraw35 ? _now35 - this._lastDraw35 : 16; this._lastDraw35 = _now35; this._dtSm89 = this._dtSm89 ? this._dtSm89 * .92 + Math.min(this._dt35, 80) * .08 : this._dt35; } // dot35 dt that; dot89 dt muot cho decor: dt tuc thoi nhay qua nguong shed cay xa pop-in live88
    // dot28: reset ngan sach bake DAU khung. Truoc day chi reset khi cache-miss trong groundChunk:
    // dung yen sau khi texture tai xong, _bakeCountFrame/_bakeMsFrame cu khoa vinh vien duong
    // rebake chunk stale + prefetch -> seam/tint co dinh tung chunk live.
    this._bakeFrame = this._frameNo; this._bakeMsFrame = 0; this._bakeCountFrame = 0;
    this._reserve53 = false; // dot94 quet stale khong spread ca cache thanh mang moi 8 khung
    // dot105 het trung pha reserve/bake/stale (CV5): cu reserve moi khung %8
    // dung khung bake duoc phep khi dt>34, stale chi chay %30, warm chi dt<28
    // -> chunk nhin thay miss bi chan oan, co the khong bao gio bake o FPS cong.
    // Nay chi reserve khung viec duoc bao ve THAT chay: stale %30, warm %12+dt<28.
    if ((this._frameNo % 30 === 0) || (this._frameNo % 12 === 0 && (this._dtSm89 || 16) < 28 && this._warmQueue52 && this._warmQueue52.length)) {
      if (this._frameNo % 12 === 0 && (this._dtSm89 || 16) < 28 && this._warmQueue52 && this._warmQueue52.length) this._reserve53 = true;
      else for (const c of this.groundCache.values()) if (c && !c.cityEmpty &&
        (((c._texWant || 0) & (this._texLoadedMask || 0)) !== (c._texMask || 0) || (c._lod100 && (this._dtSm89 || 16) < 28) ||
         ((this._origVer || 0) > 0 && (c._origVer || 0) < this._origVer))) { this._reserve53 = true; break; } }
    // dot25: nuong chunk giua man truoc (noi nhan vat dung), placeholder van noise theo
    // mau/phu bai thay mang phang xam hinh chu nhat chunk khi chua nuong kip.
    const chunkList = [];
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++)
      chunkList.push([Math.hypot((cx + .5) * CHUNK_W - (cam.x + vw / 2), ((cy + .5) * CHUNK_H - (cam.y + vh / 2)) * 2), cx, cy]);
    chunkList.sort((a, b) => a[0] - b[0]);
    this._phNewFrame = 0; this._underNew92 = 0; // dot27 ngan sach placeholder; dot92 ngan sach underlay
    if (!this._warm84Done) { this._warm84Done = true; this._warmQueue52 = this._warmQueue52 || []; // dot84 nuong truoc chunk quanh thanh luc ranh, toi bot khong spike bake lanh
      const _WL84 = [[0.52321,-2434.3],[-0.50918,19535.7],[0.50124,5134.9],[-0.52022,14793.1]];
      const _wq100 = [];
      for (let _cy84 = 15; _cy84 <= 32; _cy84++) for (let _cx84 = 12; _cx84 <= 28; _cx84++) {
        const _mx84 = (_cx84 + .5) * CHUNK_W, _my84 = (_cy84 + .5) * CHUNK_H;
        const _wd100 = Math.min(..._WL84.map(([m,b]) => Math.abs(_my84 - m * _mx84 - b) / Math.hypot(m, 1)));
        if (_wd100 < 900) _wq100.push([_wd100, _cx84, _cy84]); }
      // dot100 warm 165 chunk vs tran cache native 36 = tu thrash evict/rebake
      // (CV3 FPS-1): chi warm 48 chunk sat tuong nhat, khop tran cache.
      _wq100.sort((a, b) => a[0] - b[0]);
      for (const [, _cx84, _cy84] of _wq100.slice(0, 24)) this._warmQueue52.push([_cx84, _cy84]); }
    // dot52 underlay inpaint ve 1 lan toan viewport (khoi phuc dot50): moi chunk baked/
    // placeholder/cityEmpty cung 1 lop duoi, feather khong composite tren tile den o phia
    // baked va inpaint o phia placeholder (dot51 cat underlay theo chunk = vet chu nhat).

    // dot114 o nen gop under+chunk+comp 768x384: san ve 44-50 live113 la chong
    // 3 lop alpha toan man; hit het thi 1 blit/o, miss 1 o thi duong cu toan khung
    // (nhu comp113, het ve chong alpha), sig identity chunk/under/comp, abl=merged tat.
    // dot115 merged co bg o day chi khi world da bo drawBg (bgSkipped115);
    // abl=bgmerge/merged/... world ve bg cu + merged tat nhu dot114 de AB.
    const _mergedOn114 = !!bgSkipped115 && !_AN110.merged && !_AN110.under && !_AN110.chunk && !_AN110.strip && !_AN110.kit && !_AN110.comp && this._voidUnder && this._grassTile76;
    this._mergedCache114 = this._mergedCache114 || new Map();
    this._mergedQueue114 = this._mergedQueue114 || [];
    const _sigMerged114 = (cx, cy, kits, bbs) => {
      if (cx < 0 || cy < 0 || cx > 36 || cy > 50) return null;
      const chunk = this.groundCache.get(cx + ":" + cy);
      if (!chunk) return null;
      // dot116 cham LRU o dang nhin: merged all-hit khong goi groundChunk nen
      // chunk visible bi warm/prefetch day ra, o goc miss ve duong cu khac loc
      // voi o hit ke = seam goc tren trai 216/202. Cham sig 0 chi phi khung.
      this.groundCache.delete(cx + ":" + cy); this.groundCache.set(cx + ":" + cy, chunk);
      // dot115 bg la nua tile goc (tx=cx, ty=cy>>1); tile chua tai xong thi sig
      // null de o miss ve bg duong cu, khong nuong thieu bg vinh vien.
      const bg115 = this.world && this.world.map ? this.world.map.bgTile115(cx, cy >> 1) : "X";
      if (!bg115) return null;
      let under = null;
      if (!(!chunk.cityEmpty && (chunk._amin90 ?? 0) >= 250)) {
        if (!this._underCache78 || !this._underCache78.has(cx + ":" + cy)) return null;
        under = this._underCache78.get(cx + ":" + cy);
        this._underCache78.delete(cx + ":" + cy); this._underCache78.set(cx + ":" + cy, under); // dot116 cham LRU under visible
      }
      let comp = null;
      const _s113m = this._sigO113 ? this._sigO113(cx, cy, kits, bbs) : null;
      if (!_s113m) return null;
      if (_s113m.lienQuan) {
        const hit = this._tileCache112 && this._tileCache112.get(cx + ":" + cy);
        if (!hit || hit.sig.length !== _s113m.sig.length || !hit.sig.every((v, i) => v === _s113m.sig[i])) return null;
        comp = hit.empty ? "E" : hit;
        this._tileCache112.delete(cx + ":" + cy); this._tileCache112.set(cx + ":" + cy, hit); // dot116 cham LRU comp visible
      }
      return [bg115, chunk, under, comp];
    };
    this._sigMerged114 = _sigMerged114;
    let _mHit114 = false;
    const _mCells114 = [], _mMissCells114 = [];
    if (_mergedOn114 && this._sigO113) {
      const _kitsM114 = [this._congDongKit55(cam, vw, vh), this._congTayVai66(cam, vw, vh), this._cauNam84(cam, vw, vh), ...this._kitCong102(cam, vw, vh)];
      const _bbsM114 = this._stripBb113();
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const sig = _sigMerged114(cx, cy, _kitsM114, _bbsM114);
        const ent = sig && this._mergedCache114.get(cx + ":" + cy);
        if (!ent || ent.sig.length !== sig.length || !ent.sig.every((v, i) => v === sig[i])) _mMissCells114.push([cx, cy]);
        else _mCells114.push([cx, cy, ent]);
      }
      // dot114 hit tung o: o miss ve duong cu cat clip dung o do, het cho ca khung
      // (o mep chunk/comp chua nuong khoa merged vinh vien, probe114 mHit0)
      _mHit114 = _mMissCells114.length === 0 && _mCells114.length > 0;
      // dot115 bg chi ve dung o miss (o hit da co bg trong merged), preload vong
      // ke tile bg nhu drawBg cu de di chuyen khong pop-in tile chua nap.
      if (this.world && this.world.map) {
        for (let ty = Math.floor(cy0 / 2) - 1; ty <= Math.floor(cy1 / 2) + 1; ty++)
          for (let tx = cx0 - 1; tx <= cx1 + 1; tx++) this.world.map.bgTile115(tx, ty);
        for (const [cx, cy] of _mMissCells114)
          this.world.map.drawBgRect115(ctx, cx * CHUNK_W, cy * CHUNK_H, CHUNK_W, CHUNK_H);
      }
      this._p107.bSkip += _mCells114.length;
      if (_mCells114.length) {
        const _sm114 = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = _frac117; // dot117 scale le bilinear o merged duc, scale nguyen nearest nhu116
        for (const [cx, cy, ent] of _mCells114) {
          const _sx = Math.max(0, cam.x - cx * CHUNK_W), _sy = Math.max(0, cam.y - cy * CHUNK_H);
          const _sw = Math.min(CHUNK_W - _sx, cam.x + vw - cx * CHUNK_W - _sx);
          const _sh = Math.min(CHUNK_H - _sy, cam.y + vh - cy * CHUNK_H - _sy);
          const _ap120 = _AN110.edgeoff ? 0 : 2; // dot120 gutter extrude quanh o merged: blit bilinear scale le khong tron alpha ngoai bitmap = dip cot bien
          if (_sw > 0 && _sh > 0) ctx.drawImage(ent.cv, _sx, _sy, _sw + _ap120 * 2, _sh + _ap120 * 2, cx * CHUNK_W + _sx - _ap120, cy * CHUNK_H + _sy - _ap120, _sw + _ap120 * 2, _sh + _ap120 * 2);
          this._mergedCache114.delete(cx + ":" + cy); this._mergedCache114.set(cx + ":" + cy, ent);
        }
        ctx.imageSmoothingEnabled = _sm114;
      }
      this._p107.mHit += _mCells114.length;
      this._p107.mMiss += _mMissCells114.length;
      if (_mCells114.length && _mMissCells114.length) {
        ctx.save(); ctx.beginPath();
        for (const [cx, cy] of _mMissCells114) ctx.rect(cx * CHUNK_W, cy * CHUNK_H, CHUNK_W, CHUNK_H);
        ctx.clip();
        this._mClip114 = true;
      } else this._mClip114 = false;
    }
    // dot115 khung dau _sigO113 chua co hoac merged khong bat du world da bo bg:
    // ve bg ca khung nhin dung rect the gioi, khong de nen den.
    if (bgSkipped115 && (!_mergedOn114 || !this._sigO113) && this.world && this.world.map)
      this.world.map.drawBgRect115(ctx, cam.x, cam.y, vw, vh);
    const _tUnder109 = performance.now(); if (!_mHit114 && !_AN110.under && this._voidUnder && this._grassTile76) { // dot78 underlay GRAIN THAT: clone tile co goc
      // dung mapping/mirror/alpha .9 tren nen (88,87,50) nhu lop co chunk, cache theo chunk,
      // alpha theo mask warp _voidUnder -> dai feather chunk trong suot van thay grain art,
      // bo duoc san alpha void35 ma khong lo mang phang olive. Chua co tile thi fallback phang duoi.
      for (const [, _ucx78, _ucy78] of chunkList) {
        if (_ucx78 < 0 || _ucy78 < 0 || _ucx78 > 36 || _ucy78 > 50) continue;
        const _cached90 = this.groundCache.get(_ucx78 + ":" + _ucy78);
        if (_cached90 && !_cached90.cityEmpty && (_cached90._amin90 ?? 0) >= 250) continue; // dot90 chunk dac che kin underlay: bo ve thua (FPS + sang chong lop)
        const _ucv78 = this._underChunk78(_ucx78, _ucy78);
        if (_ucv78 !== null) { const _sx90 = Math.max(0, cam.x - _ucx78 * CHUNK_W), _sy90 = Math.max(0, cam.y - _ucy78 * CHUNK_H);
          const _sw90 = Math.min(CHUNK_W - _sx90, cam.x + vw - _ucx78 * CHUNK_W - _sx90);
          const _sh90 = Math.min(CHUNK_H - _sy90, cam.y + vh - _ucy78 * CHUNK_H - _sy90);
          if (_sw90 > 0 && _sh90 > 0) {
            if (_ucv78) ctx.drawImage(_ucv78, _sx90 / 2, _sy90 / 2, _sw90 / 2, _sh90 / 2, _ucx78 * CHUNK_W + _sx90, _ucy78 * CHUNK_H + _sy90, _sw90, _sh90);
            else ctx.drawImage(this._voidUnder, (_ucx78 * CHUNK_W + _sx90) / 48, (_ucy78 * CHUNK_H + _sy90) / 48, _sw90 / 48, _sh90 / 48,
              _ucx78 * CHUNK_W + _sx90, _ucy78 * CHUNK_H + _sy90, _sw90, _sh90); // dot93 het ngan sach bake: fallback re lap tile den chu nhat/tam giac, chi chunk co void (false), khong phu chunk dac (null)
          } } } // dot90 chi ve giao viewport; dot92 underlay nua phan giai
    } else if (!_mHit114 && !_AN110.under && this._voidUnder) { const _ux0 = Math.max(0, cam.x), _uy0 = Math.max(0, cam.y);
      const _ux1 = Math.min(28032, cam.x + vw), _uy1 = Math.min(19584, cam.y + vh);
      if (_ux1 > _ux0 && _uy1 > _uy0) ctx.drawImage(this._voidUnder, _ux0 / 48, _uy0 / 48, (_ux1 - _ux0) / 48, (_uy1 - _uy0) / 48, _ux0, _uy0, _ux1 - _ux0, _uy1 - _uy0); }
    this._p107.underMs += performance.now() - _tUnder109; const _tChunk107 = performance.now(); let _visMiss91 = 0; const _sm31 = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; // dot109 counter underlay // dot32 placeholder 96x48 keo mem, chunk that van sac nho grain
    for (const [, cx, cy] of (_AN110.chunk || _mHit114) ? [] : chunkList) {
      const cv = this.groundChunk(cx, cy); if (!cv) _visMiss91++;
      if (cv && cv.cityEmpty) continue; // dot27 tile goc trong thanh hien nguyen
      if (cv) { const _sx105 = Math.max(0, cam.x - cx * CHUNK_W), _sy105 = Math.max(0, cam.y - cy * CHUNK_H);
        const _sw105 = Math.min(CHUNK_W - _sx105, cam.x + vw - cx * CHUNK_W - _sx105), _sh105 = Math.min(CHUNK_H - _sy105, cam.y + vh - cy * CHUNK_H - _sy105);
        if (_sw105 > 0 && _sh105 > 0) { ctx.imageSmoothingEnabled = cv.width !== CHUNK_W || _frac117; ctx.drawImage(cv, // dot110 chunk native 768 ve 1:1 tat smoothing: blend mep source voi trong suot ngoai chunk = seam doc 216/202
 _sx105 * cv.width / CHUNK_W, _sy105 * cv.height / CHUNK_H, Math.min(CHUNK_W-_sx105,_sw105) * cv.width / CHUNK_W, Math.min(CHUNK_H-_sy105,_sh105) * cv.height / CHUNK_H, cx * CHUNK_W + _sx105, cy * CHUNK_H + _sy105, _sw105, _sh105); ctx.imageSmoothingEnabled = true; } } // dot109 bo chong mep +1px smoothing (vet sang bien chunk seam216), cam snap nguyen // dot105 cat chunk giao viewport nhu underlay/kit, het blend phan ngoai khung
      else {
        const mx = (cx + .5) * CHUNK_W, my = (cy + .5) * CHUNK_H, hi = this.habitat(mx, my);
        const mau = hi >= 0 ? this.habRgb[hi].mau : rgbC(frontierAt(mx, my).mau);
        const phu = hi >= 0 ? this.habRgb[hi].phu : mau;
        const _vf49 = (voidAt35(mx, my) + voidAt35(mx - 256, my - 128) + voidAt35(mx + 256, my - 128) + voidAt35(mx - 256, my + 128) + voidAt35(mx + 256, my + 128)) / 5; // dot49 ti le void chunk, khong theo tam (bot15 tam void=.50 ra cat grass xanh)
        // dot90 placeholder trong rect goc chong underlay clone = dai sang
        // chu nhat mep chunk tren co/nuoc/chan tuong live89 (bot31/03); underlay
        // grain + tile goc da phu, placeholder chi con ngoai rect goc (habitat).
        const _inOrig90 = cx * CHUNK_W >= -CHUNK_W && cy * CHUNK_H >= -CHUNK_H &&
          cx * CHUNK_W < 28032 + CHUNK_W && cy * CHUNK_H < 19584 + CHUNK_H;
        // dot92 placeholder trong rect goc chong underlay clone (da khop tong dot91)
        // = mang chu nhat cong nam/bot31 + bake 384x192/khung live91. Trong rect goc
        // underlay khop tong + tile goc phu; placeholder chi ngoai rect (habitat).
        const ph = _inOrig90 ? null : this._placeholderChunk(mau, phu, cx * CHUNK_W, cy * CHUNK_H, _vf49 > .35 ? "grass" : hi >= 0 ? TEX_CAT(this.hab.meta[hi].hoaVan) : TEX_CAT(frontierAt(mx, my).hoaVan));
        if (ph) ctx.drawImage(ph, cx * CHUNK_W, cy * CHUNK_H, CHUNK_W, CHUNK_H);
        // dot90 bo ve underlay LAN 2 o day (da ve o vong dau): chong clone alpha
        // .84 hai lop = chunk sang hon han chunk ke dung bien chu nhat live89.
        // dot28: het ngan sach placeholder thi de tile/mini goc hien, TUYET DOI khong fillRect duc (mang xam chu nhat live)
      } }
    ctx.imageSmoothingEnabled = _sm31; this._p107.chunkMs += performance.now() - _tChunk107;
    // dot113 composite strip+kit theo o: sua crop kit nuong o sai cong thuc dot112
    // (kit mat sau khi o nuong xong = seam216/220), fallback miss ve duong cu 1 lan,
    // o rong khong ve, hit crop alpha-bbox giao viewport + tat smoothing, sig theo o.
    const _veCat83 = (k) => { if (!k) return;
      const sx = Math.max(0, cam.x - k.x), sy = Math.max(0, cam.y - k.y);
      const sw = Math.min(k.cv.width - sx, cam.x + vw - k.x - sx), sh = Math.min(k.cv.height - sy, cam.y + vh - k.y - sy);
      if (sw > 0 && sh > 0) ctx.drawImage(k.cv, sx, sy, sw, sh, k.x + sx, k.y + sy, sw, sh); };
    const _kitList112 = () => [this._congDongKit55(cam, vw, vh), this._congTayVai66(cam, vw, vh), this._cauNam84(cam, vw, vh), ...this._kitCong102(cam, vw, vh)];
    const _giao113 = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
    const _stripBb113 = () => { const strips = this._strip55Build(); if (!strips) return [];
      return strips.map((st) => { if (!st._bb113) { const pts = [[st.t0, st.d0], [st.t0 + st.W, st.d0], [st.t0, st.d0 + st.H], [st.t0 + st.W, st.d0 + st.H]]
        .map(([t, d]) => [st.a[0] + st.ux * t + st.nx * d, st.a[1] + st.uy * t + st.ny * d]);
        st._bb113 = [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])),
          Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))]; } return st._bb113; }); };
    const _sigO113 = (cx, cy, kits, bbs) => { const x = cx * CHUNK_W, y = cy * CHUNK_H;
      const coStrip = bbs.some((b) => _giao113(x, y, CHUNK_W, CHUNK_H, b[0], b[1], b[2] - b[0], b[3] - b[1]));
      const sig = [coStrip ? 1 : 0, ...kits.map((k) => k && _giao113(x, y, CHUNK_W, CHUNK_H, k.x, k.y, k.cv.width, k.cv.height) ? k.cv : null)];
      return { sig, lienQuan: coStrip || sig.slice(1).some(Boolean) }; };
    this._sigO113 = _sigO113; this._stripBb113 = _stripBb113; this._giao113 = _giao113;
    if (_mHit114) { /* dot114 merged hit: bo under/chunk/comp */ }
    else if (_AN110.strip || _AN110.kit || _AN110.comp) {
      const _t105 = performance.now();
      if (!_AN110.strip) this._drawStrip55(ctx, cam, vw, vh);
      this._p107.stripMs += performance.now() - _t105;
      const _t107 = performance.now();
      if (!_AN110.kit) for (const _k112 of _kitList112()) _veCat83(_k112);
      this._p107.kitMs += performance.now() - _t107;
    } else {
      const _t112 = performance.now();
      const _kits112 = _kitList112();
      const _bbs113 = _stripBb113();
      this._tileCache112 = this._tileCache112 || new Map();
      this._tileQueue112 = this._tileQueue112 || [];
      const _hits113 = [], _miss113 = [];
      for (let _cy112 = cy0; _cy112 <= cy1; _cy112++) for (let _cx112 = cx0; _cx112 <= cx1; _cx112++) {
        const _s113 = _sigO113(_cx112, _cy112, _kits112, _bbs113);
        if (!_s113.lienQuan) { this._p107.compEmpty++; continue; }
        const _key112 = _cx112 + ":" + _cy112;
        const _hit112 = this._tileCache112.get(_key112);
        if (_hit112 && _hit112.sig.length === _s113.sig.length && _hit112.sig.every((v, i) => v === _s113.sig[i])) {
          this._tileCache112.delete(_key112);
          this._tileCache112.set(_key112, _hit112);
          if (_hit112.empty) this._p107.compEmpty++; else { _hits113.push([_cx112, _cy112, _hit112]); this._p107.compHit++; }
        } else { _miss113.push([_cx112, _cy112]); this._p107.compMiss++; }
      }
      if (_miss113.length) {
        this._drawStrip55(ctx, cam, vw, vh);
        for (const _k112 of _kits112) _veCat83(_k112);
        _miss113.sort((a, b) => Math.hypot((a[0] + .5) * CHUNK_W - cam.x - vw / 2, ((a[1] + .5) * CHUNK_H - cam.y - vh / 2) * 2)
          - Math.hypot((b[0] + .5) * CHUNK_W - cam.x - vw / 2, ((b[1] + .5) * CHUNK_H - cam.y - vh / 2) * 2));
        for (const q of _miss113) if (!this._tileQueue112.some((z) => z[0] === q[0] && z[1] === q[1])) this._tileQueue112.push(q);
      } else {
        const _sm113 = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = _frac117; // dot117 comp hit cung pha loc voi merged khi scale le
        for (const [_cx112, _cy112, _hit112] of _hits113) {
          const _bx = _cx112 * CHUNK_W + _hit112.bx, _by = _cy112 * CHUNK_H + _hit112.by;
          const _sx = Math.max(0, cam.x - _bx), _sy = Math.max(0, cam.y - _by);
          const _sw = Math.min(_hit112.bw - _sx, cam.x + vw - _bx - _sx);
          const _sh = Math.min(_hit112.bh - _sy, cam.y + vh - _by - _sy);
          if (_sw > 0 && _sh > 0) ctx.drawImage(_hit112.cv, _hit112.bx + _sx, _hit112.by + _sy, _sw, _sh, _bx + _sx, _by + _sy, _sw, _sh);
        }
        ctx.imageSmoothingEnabled = _sm113;
      }
      this._compQueue113 = this._tileQueue112.length;
      this._p107.stripMs += performance.now() - _t112;
    }
    // dot64: bo _congDong60 thu tuc - cau/duong cong Dong la art goc trong kit55 (cau Nam lat ngang + duong Tay)
    if (this._mClip114) { ctx.restore(); this._mClip114 = false; }
    // dot27 prefetch/rebake toi da 1 chunk/khung va chi khi ngan sach bake con du:
    // dot26 quet ca vong 5x5 + rebake stale moi lan texture load -> bao bake, FPS tut,
    // chunk nhin thay chua kip nuong phai dung placeholder (mang xam).
    // dot41 stale chunk NHIN THAY phai rebake ke ca khung cham (1/15 khung): cong dt<20 dot40
    // khoa vinh vien khi FPS 14-27 (dt 37-71) -> chunk nuong truoc khi mini/texture tai khong
    // bao gio cap nhat, vet chu nhat dung yen live40. Prefetch ngoai khung van chi khi dt<20.
    if (!_AN110.bake && ((this._bakeCountFrame || 0) < 1 || (this._bakeMsFrame || 0) + (this._bakeAvgMs || 999) <= 10)) { // dot110 abl=bake dong bang stale/warm/prefetch; dot72 stale trong ngan sach ms that (dot71 moi khung + stale vinh vien = bao bake)
      let _pf28 = 0;
      const stale28 = (cx, cy) => { const k2 = cx + ':' + cy, old2 = this.groundCache.get(k2);
        if (!old2 || old2.cityEmpty) return false;
        // dot100 siet stale khi dt cao: dt>34 chi rebake stale 1/15 khung, LOD
        // chi nang native khi dt<28 - stale/prefetch khong tranh khung voi bake
        // nhin thay (spike FPS tuong/cau live99).
        if ((this._dtSm89 || this._dt35 || 16) > 34 && this._frameNo % 30 !== 0) return false; // dot109 stale LOD quanh thanh 1/30 khung dt cao, ngan sach bake giu; dot108 cat rebake LOD dt cao: bake lai van nua phan giai (_S50=1) nen vong vo han bake306-316 live107, ve trang thai106
        const _texStale29 = (((old2._texWant || 0) & (this._texLoadedMask || 0)) !== (old2._texMask || 0))
          || (old2._lod100 && ((this._dtSm89 || this._dt35 || 16) < 28 || (cx*CHUNK_W>9000 && cx*CHUNK_W<21000 && cy*CHUNK_H>5000 && cy*CHUNK_H<15000))) // dot106 het vong rebake LOD vo han live105; // dot105 LOD len native 1 chunk/30 khung ke ca dt cao, het seam tron do net dong cung o FPS cong // dot40 so voi lop MUON ve
        const _origStale29 = (this._origVer || 0) > 0 && (old2._origVer || 0) < this._origVer &&
          cx * CHUNK_W < (this.nav.orig?.w || 28032) + 2400 && (cx + 1) * CHUNK_W > -2400 &&
          cy * CHUNK_H < (this.nav.orig?.h || 19584) + 1200 && (cy + 1) * CHUNK_H > -1200;
        if (!_texStale29 && !_origStale29) return false;
        this.groundCache.delete(k2); this._allowBake53 = 1; this._forceFull112 = 1;
        let _ok53 = null;
        try { _ok53 = this.groundChunk(cx, cy); } finally { this._allowBake53 = 0; this._forceFull112 = 0; }
        if (!_ok53) { this.groundCache.set(k2, old2); return false; }
        return true; };
      for (const [, cx, cy] of chunkList) { if (_pf28) break; if (stale28(cx, cy)) _pf28 = 1; } // dot29 gan tam truoc
      // dot89 prefetch khung cham 1/4 khi chua bake (dt<20 cu khong bao gio prefetch o FPS tuong 20-23)
      for (let cy = cy0 - 1; cy <= cy1 + 1 && !_pf28 && !_visMiss91 && ((this._dtSm89 || this._dt35 || 16) < 20 || ((this._dtSm89 || this._dt35 || 16) < 34 && this._frameNo % 4 === 0 && !(this._bakeCountFrame >= 1))); cy++) for (let cx = cx0 - 1; cx <= cx1 + 1 && !_pf28; cx++) { // dot94 prefetch theo dt muot <34 (dt tuc thoi <50 dot89 van prefetch o FPS thanh 6-22 live93)
        if (cx >= cx0 && cx <= cx1 && cy >= cy0 && cy <= cy1) continue;
        const k2 = cx + ':' + cy;
        if (!this.groundCache.get(k2) && this.groundChunk(cx, cy)) _pf28 = 1;
        else if (stale28(cx, cy)) _pf28 = 1; }
      if (!_pf28 && !_visMiss91 && this._frameNo % 12 === 0 && (this._dtSm89 || this._dt35 || 16) < 28 && this._warmQueue52) while (this._warmQueue52.length) { // dot93 warm chi khi khung that nhanh (dt<28, 1/12): warm o FPS20-30 gay spike dinh ky doc tuong live92 // dot91 warm/prefetch khong cuop ngan sach chunk nhin thay
        const [_wcx, _wcy] = this._warmQueue52.shift();
        if (!this.groundCache.get(_wcx + ":" + _wcy)) { this._allowBake53 = 1; this.groundChunk(_wcx, _wcy); this._allowBake53 = 0; break; } }
    }
    // dot113 nuong toi da 2 o composite/khung, ngan sach rieng khong nhin chunk bake;
    // abl=bake chan ca nuong o. Crop kit dung cong thuc giao o (dot112 thieu _sx).
    if (this._tileQueue112 && this._tileQueue112.length && !_AN110.bake && !_AN110.comp && !_AN110.strip && !_AN110.kit) {
      let _nuong113 = 0;
      while (this._tileQueue112.length && _nuong113 < 2) {
        const [_tcx112, _tcy112] = this._tileQueue112.shift();
        const _camT112 = { x: _tcx112 * CHUNK_W, y: _tcy112 * CHUNK_H };
        const _kitsB112 = [this._congDongKit55(_camT112, CHUNK_W, CHUNK_H), this._congTayVai66(_camT112, CHUNK_W, CHUNK_H), this._cauNam84(_camT112, CHUNK_W, CHUNK_H), ...this._kitCong102(_camT112, CHUNK_W, CHUNK_H)];
        const _sB113 = this._sigO113(_tcx112, _tcy112, _kitsB112, this._stripBb113());
        if (!_sB113.lienQuan) continue;
        const _cv112 = document.createElement("canvas");
        _cv112.width = CHUNK_W;
        _cv112.height = CHUNK_H;
        const _g112 = _cv112.getContext("2d");
        _g112.imageSmoothingEnabled = false; // dot120 kit crop 1:1, smoothing muon alpha ngoai crop = dip cot bien o
        _g112.translate(-_camT112.x, -_camT112.y);
        this._drawStrip55(_g112, _camT112, CHUNK_W, CHUNK_H);
        for (const _k112 of _kitsB112) {
          if (!_k112) continue;
          const _sx112 = Math.max(0, _camT112.x - _k112.x);
          const _sy112 = Math.max(0, _camT112.y - _k112.y);
          const _sw112 = Math.min(_k112.cv.width - _sx112, _camT112.x + CHUNK_W - _k112.x - _sx112);
          const _sh112 = Math.min(_k112.cv.height - _sy112, _camT112.y + CHUNK_H - _k112.y - _sy112);
          if (_sw112 > 0 && _sh112 > 0) _g112.drawImage(_k112.cv, _sx112, _sy112, _sw112, _sh112, _k112.x + _sx112, _k112.y + _sy112, _sw112, _sh112);
        }
        let _bx113 = CHUNK_W, _by113 = CHUNK_H, _bx2 = -1, _by2 = -1;
        try { const _d113 = _g112.getImageData(0, 0, CHUNK_W, CHUNK_H).data;
          for (let _y = 0; _y < CHUNK_H; _y += 2) for (let _x = 0; _x < CHUNK_W; _x += 2)
            if (_d113[(_y * CHUNK_W + _x) * 4 + 3] > 4) { if (_x < _bx113) _bx113 = _x; if (_x > _bx2) _bx2 = _x; if (_y < _by113) _by113 = _y; if (_y > _by2) _by2 = _y; }
        } catch { _bx113 = 0; _by113 = 0; _bx2 = CHUNK_W - 1; _by2 = CHUNK_H - 1; }
        this._tileCache112 = this._tileCache112 || new Map();
        while (this._tileCache112.size >= 48) this._tileCache112.delete(this._tileCache112.keys().next().value);
        if (_bx2 < 0) this._tileCache112.set(_tcx112 + ":" + _tcy112, { empty: true, sig: _sB113.sig });
        else { _bx113 = Math.max(0, _bx113 - 16); _by113 = Math.max(0, _by113 - 16);
          _bx2 = Math.min(CHUNK_W - 1, _bx2 + 16); _by2 = Math.min(CHUNK_H - 1, _by2 + 16); // dot116 pad16: bong alpha<=4 khong bi cat bac hit/miss, chi bake
          this._tileCache112.set(_tcx112 + ":" + _tcy112, { cv: _cv112, sig: _sB113.sig, bx: _bx113, by: _by113, bw: _bx2 - _bx113 + 1, bh: _by2 - _by113 + 1 }); }
        _nuong113++; this._p107.compBakeN++;
      }
      this._compQueue113 = this._tileQueue112.length;
    }

    // dot114 xep hang + nuong o gop toi da 2/khung sau comp bake; sig kiem lai
    // luc nuong, chunk/comp rebake doi identity thi bo, khung sau xep lai.
    if (_mergedOn114 && !_mHit114 && this._sigO113) {
      const _kitsQ114 = [this._congDongKit55(cam, vw, vh), this._congTayVai66(cam, vw, vh), this._cauNam84(cam, vw, vh), ...this._kitCong102(cam, vw, vh)];
      const _bbsQ114 = this._stripBb113();
      // dot114 chi xep nuong khi sig on dinh 2 khung lien: chunk stale rebake
      // doi identity lien tuc thi nuong gop la churn spike, duong cu van dung.
      this._mSigSeen114 = this._mSigSeen114 || new Map();
      if (this._mSigSeen114.size > 128) this._mSigSeen114.clear();
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const sig = _sigMerged114(cx, cy, _kitsQ114, _bbsQ114);
        if (!sig) continue;
        const ent = this._mergedCache114.get(cx + ":" + cy);
        if (ent && ent.sig.every((v, i) => v === sig[i])) continue;
        const seen = this._mSigSeen114.get(cx + ":" + cy);
        this._mSigSeen114.set(cx + ":" + cy, sig);
        if (!seen || !seen.every((v, i) => v === sig[i])) continue;
        if (!this._mergedQueue114.some((z) => z[0] === cx && z[1] === cy)) this._mergedQueue114.push([cx, cy, sig, this._frameNo]); // dot116 tuoi hang: o goc miss lau nhat duoc nuong truoc
      }
      this._mergedQueue114.sort((a, b) => ((a[3] || 0) - (b[3] || 0)) || (Math.hypot((a[0] + .5) * CHUNK_W - cam.x - vw / 2, ((a[1] + .5) * CHUNK_H - cam.y - vh / 2) * 2)
        - Math.hypot((b[0] + .5) * CHUNK_W - cam.x - vw / 2, ((b[1] + .5) * CHUNK_H - cam.y - vh / 2) * 2))); // dot116 cu truoc gan sau: het o goc cho cuoi hang vinh vien
      if (this._mergedQueue114.length > 64) this._mergedQueue114.length = 64;
      let _nuong114 = 0;
      while (this._mergedQueue114.length && _nuong114 < ((this._dtSm89 || 16) < 20 ? 2 : 1) && !_AN110.bake) { // dot116 khung nhanh (live115 dt~10-14) nuong 2 o, khung cham giu 1: miss goc het nhanh, all-hit 0 doi
        const [_mcx, _mcy, _msig] = this._mergedQueue114.shift();
        const _sigNow = _sigMerged114(_mcx, _mcy, _kitsQ114, _bbsQ114);
        if (!_sigNow || !_sigNow.every((v, i) => v === _msig[i])) continue;
        const _apB120 = _AN110.edgeoff ? 0 : 2; // dot120 canvas merged +gutter2 extrude mep (abl=edgeoff giu119, reload cung)
        const _cv114 = document.createElement("canvas");
        _cv114.width = CHUNK_W + _apB120 * 2; _cv114.height = CHUNK_H + _apB120 * 2;
        const _g114 = _cv114.getContext("2d");
        _g114.translate(_apB120, _apB120);
        const [_bg115, _chunk114, _under114, _comp114] = _msig;
        // dot115 day o: fill olive (mep/ngoai rect) roi nua tile bg crop 1:1,
        // thu tu bg -> under -> chunk -> comp giong duong cu tung lop.
        _g114.fillStyle = "#5c6e4a";
        _g114.fillRect(0, 0, CHUNK_W, CHUNK_H);
        if (_bg115 && _bg115 !== "X") {
          _g114.imageSmoothingEnabled = false;
          const _bw115 = Math.min(CHUNK_W, _bg115.naturalWidth);
          const _bh115 = Math.min(CHUNK_H, _bg115.naturalHeight - (_mcy & 1) * CHUNK_H);
          if (_bw115 > 0 && _bh115 > 0)
            _g114.drawImage(_bg115, 0, (_mcy & 1) * CHUNK_H, _bw115, _bh115, 0, 0, _bw115, _bh115);
        }
        if (_under114) { _g114.imageSmoothingEnabled = true; _g114.drawImage(_under114, 0, 0, CHUNK_W, CHUNK_H);
          _g114.imageSmoothingEnabled = false; // dot120 extrude mep underlay upscale 384->768 het alpha-dip cot/hang bien o
          _g114.drawImage(_under114, 0, 0, 1, CHUNK_H / 2, 0, 0, 2, CHUNK_H);
          _g114.drawImage(_under114, CHUNK_W / 2 - 1, 0, 1, CHUNK_H / 2, CHUNK_W - 2, 0, 2, CHUNK_H);
          _g114.drawImage(_under114, 0, 0, CHUNK_W / 2, 1, 0, 0, CHUNK_W, 2);
          _g114.drawImage(_under114, 0, CHUNK_H / 2 - 1, CHUNK_W / 2, 1, 0, CHUNK_H - 2, CHUNK_W, 2); }
        if (_chunk114 && !_chunk114.cityEmpty) { _g114.imageSmoothingEnabled = _chunk114.width !== CHUNK_W; _g114.drawImage(_chunk114, 0, 0, CHUNK_W, CHUNK_H); }
        if (_comp114 && _comp114 !== "E") { _g114.imageSmoothingEnabled = false;
          _g114.drawImage(_comp114.cv, _comp114.bx, _comp114.by, _comp114.bw, _comp114.bh, _comp114.bx, _comp114.by, _comp114.bw, _comp114.bh); }
        if (_apB120) { _g114.imageSmoothingEnabled = false; // dot120 keo mep noi dung ra gutter2
          _g114.drawImage(_cv114, _apB120, _apB120, 1, CHUNK_H, -_apB120, 0, _apB120, CHUNK_H);
          _g114.drawImage(_cv114, _apB120 + CHUNK_W - 1, _apB120, 1, CHUNK_H, CHUNK_W, 0, _apB120, CHUNK_H);
          _g114.drawImage(_cv114, 0, _apB120, CHUNK_W + _apB120 * 2, 1, -_apB120, -_apB120, CHUNK_W + _apB120 * 2, _apB120);
          _g114.drawImage(_cv114, 0, _apB120 + CHUNK_H - 1, CHUNK_W + _apB120 * 2, 1, -_apB120, CHUNK_H, CHUNK_W + _apB120 * 2, _apB120); }
        // dot115 LRU dong theo viewport: 24 o co the nho hon man lon gay miss luan phien.
        const _cap115 = Math.min(40, Math.max(24, (cx1 - cx0 + 1) * (cy1 - cy0 + 1) + 8));
        while (this._mergedCache114.size >= _cap115) this._mergedCache114.delete(this._mergedCache114.keys().next().value);
        this._mergedCache114.set(_mcx + ":" + _mcy, { cv: _cv114, sig: _msig });
        _nuong114++; this._p107.mBakeN++;
      }
    }
    this._mergedQueueN114 = this._mergedQueue114 ? this._mergedQueue114.length : 0;
    // vật cảnh trong khung hình (spatial hash), cache theo ô camera 256: đứng yên/di chuyển
    // trong cùng ô không quét + sort lại mỗi khung (FPS); bóng ellipse chân: ngồi trên đất
    const visKey = Math.floor(cam.x / 256) + ":" + Math.floor(cam.y / 256) + ":" + vw + "x" + vh +
      ":" + this.decor.length;
    let vis = this._visDecor && this._visDecorKey === visKey ? this._visDecor : null;
    if (!vis) {
      const seen = new Set(); vis = [];
      for (let gy = Math.floor((cam.y - 300) / 256); gy <= Math.floor((cam.y + vh + 300) / 256); gy++)
        for (let gx = Math.floor((cam.x - 300) / 256); gx <= Math.floor((cam.x + vw + 300) / 256); gx++)
          for (const d of this.decorHash.get(gx + "_" + gy) || []) {
            if (seen.has(d) || d.x < cam.x - 300 || d.x > cam.x + vw + 300 || d.y < cam.y - 300 || d.y > cam.y + vh + 300) continue;
            seen.add(d); vis.push(d);
          }
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        if (this.inFinite((cx + .5) * CHUNK_W, (cy + .5) * CHUNK_H)) continue; // vật cảnh vô tận chỉ ngoài biên đất vật lý
        for (const d of this.frontierDecorFor(cx, cy)) vis.push(d);
      }
      vis.sort((a, b) => a.y - b.y);
      this._visDecor = vis; this._visDecorKey = visKey;
    }
    const lodMin = vis.length > 260 ? 92 : vis.length > 170 ? 62 : vis.length > 110 ? 40 : 0; // dot33 LOD som hon khi dong cay/quai (FPS 24-28 live)
    let _voidKeep50 = this._voidKeep51Key === visKey ? this._voidKeep51 : null; // dot51 cache quota theo visKey, het filter/bucket/sort moi khung
    if (this._voidKeep51Key !== visKey) { const _cand50 = vis.filter((d) => d.habitat === -1 && d.im.complete && d.im.naturalWidth &&
        d.x + d.w * d.scale / 2 >= cam.x && d.x - d.w * d.scale / 2 <= cam.x + vw && d.y >= cam.y && d.y - d.h * d.scale <= cam.y + vh);
      if (_cand50.length > 64) { const _buckets50 = new Map();
        for (const d of _cand50) { const _bk = Math.floor((d.x - cam.x) / 400) + ":" + Math.floor((d.y - cam.y) / 250);
          if (!_buckets50.has(_bk)) _buckets50.set(_bk, []); _buckets50.get(_bk).push(d); }
        const _cx50 = cam.x + vw / 2, _cy50 = cam.y + vh / 2;
        for (const _arr of _buckets50.values()) _arr.sort((a, b) =>
          Math.hypot(a.x - _cx50, (a.y - _cy50) * 2) - Math.hypot(b.x - _cx50, (b.y - _cy50) * 2));
        _voidKeep50 = new Set(); let _round50 = 0;
        while (_voidKeep50.size < 64) { let _added50 = false;
          for (const _arr of _buckets50.values()) if (_arr[_round50]) { _voidKeep50.add(_arr[_round50]); _added50 = true;
            if (_voidKeep50.size >= 64) break; }
          if (!_added50) break; _round50++; } } this._voidKeep51 = _voidKeep50; this._voidKeep51Key = visKey; }
    let _decorArea31 = 0, _voidDecor49 = 0; // dot41 ngan sach decor thich ung dt
    const _decorBudget31 = vw * vh * ((this._dtSm89 || 16) > 50 ? .035 : (this._dtSm89 || 16) > 34 ? .06 : .22); // dot107 ha overdraw decor khung cham (ve46-55 live106, bake/strip/kit khong phai nut) // dot89 ngan sach decor theo dt muot + san cao hon, het cay xa mat/hien theo spike
    const _tDecor107 = performance.now(); for (const d of _AN110.decor ? [] : vis) { const _isVoid49 = d.habitat === -1; // dot49 decor void pha mat phang: mien ngan sach dien tich + LOD, tran so luong 56
      if (!_isVoid49 && d.w * d.scale < lodMin) continue;
      if (!d.im.complete || !d.im.naturalWidth) continue;
      const dw = d.w * d.scale, dh = d.h * d.scale;
      if (d.x + dw / 2 < cam.x || d.x - dw / 2 > cam.x + vw || d.y < cam.y || d.y - dh > cam.y + vh) continue;
      if (_isVoid49) { if (_voidKeep50 ? !_voidKeep50.has(d) : ++_voidDecor49 > 64) continue;
        const _cap52 = (this._dtSm89 || 16) > 50 ? 20 : (this._dtSm89 || 16) > 34 ? 28 : 64; // dot107 tran decor void khung cham // dot89 cap decor void dt muot, san 32 // dot52 decor void chiu ngan sach khi khung cham (mien LOD/dien tich nen khung cang cham cang khong shed duoc)
        if (_cap52 < 64 && (((d.x * 73856093) ^ (d.y * 19349663)) >>> 0) % 64 >= _cap52) continue; }
      else { _decorArea31 += dw * dh; if (_decorArea31 > _decorBudget31) continue; }
      if (d.island) { const sp = this._islandSprite(d); // dot25: dao cache sprite, khong ve ~1400 lineTo moi khung
        if (sp) ctx.drawImage(sp.cv, d.x - sp.hw, d.y - sp.hh, sp.hw * 2, sp.hh * 2); }
      // dot112 bo ellipse cay decor (sprite da co bong nuong, ellipse tat o FPS cong roi pop khi FPS nhich)
      if (!d.tree && vis.length <= 80 && (this._dtSm89 || 16) <= 40) { // dot42 bong ellipse; dot89 dt muot het bong nhap nhay
        ctx.fillStyle = d.tree ? "rgba(14,22,14,.07)" : "rgba(14,22,14,.05)"; // dot28 bong rat nhe, het oval xam decor
        ctx.beginPath(); ctx.ellipse(d.x + dw * .12, d.y - 2, Math.max(11, dw * (d.tree ? .30 : .22)), Math.max(4, dw * .07), 0, 0, Math.PI * 2); ctx.fill(); }
      // dot89 bong cay quad chu nhat live88: decor ve anh tho, matte alpha thap
      // hinh chu nhat duoi tan cay khong qua clean nhu object. Khu matte 1 lan/anh
      // (cache tren im): alpha<46 cat, alpha<205 keo cong, pixel sang ban trong
      // suot tram thanh bong mem; than cay alpha cao nguyen.
      if (!d.im._clean114 && !d.im._clean114Fail && ((this._dtSm89 || 16) <= 34 || this._clean108Frame !== this._frameNo)) { this._clean108Frame = this._frameNo; try { // dot108 khu matte toi da 1 anh/khung ke ca khung cham (dot107 hoan han o FPS cong = matte vinh vien)
        const _cv89 = document.createElement("canvas"); _cv89.width = d.im.naturalWidth; _cv89.height = d.im.naturalHeight;
        const _g89 = _cv89.getContext("2d"); _g89.drawImage(d.im, 0, 0);
        const _im89 = _g89.getImageData(0, 0, _cv89.width, _cv89.height), _d89 = _im89.data;
        let _bbx0 = _cv89.width, _bby0 = _cv89.height, _bbx1 = -1, _bby1 = -1;
        for (let k = 0; k < _d89.length; k += 4) { const a = _d89[k + 3];
          // dot114 alpha lien tuc dong bo map clean114, het vach 205/sat seam bong
          if (a < 46) _d89[k + 3] = 0;
          else { const _mx114 = Math.max(_d89[k], _d89[k + 1], _d89[k + 2]), _mn114 = Math.min(_d89[k], _d89[k + 1], _d89[k + 2]);
            const lum = (_d89[k] + _d89[k + 1] + _d89[k + 2]) / 3, _sat114 = _mx114 ? (_mx114 - _mn114) / _mx114 : 0;
            const _ss114 = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
            let _m114 = 1 - .68 * _ss114((lum - 90) / 80);
            _m114 *= 1 - .4 * (1 - _ss114((_sat114 - .15) / .2)) * (1 - _ss114((lum - 90) / 60));
            const _a114 = Math.min(255, (a - 46) * 1.18) * _m114;
            const _s114 = _ss114((a - 180) / 75);
            _d89[k + 3] = Math.round(_a114 * (1 - _s114) + a * _s114); }
          if (_d89[k + 3] > 4) { const _px114 = (k >> 2) % _cv89.width, _py114 = (k >> 2) / _cv89.width | 0;
            if (_px114 < _bbx0) _bbx0 = _px114; if (_px114 > _bbx1) _bbx1 = _px114;
            if (_py114 < _bby0) _bby0 = _py114; if (_py114 > _bby1) _bby1 = _py114; } }
        _g89.putImageData(_im89, 0, 0); d.im._clean114 = _cv89;
        d.im._bb114 = _bbx1 >= 0 ? [_bbx0, _bby0, _bbx1 - _bbx0 + 1, _bby1 - _bby0 + 1] : null;
      } catch { d.im._clean114Fail = true; } }
      // dot114 cat alpha-bbox decor sach
      if (d.im._clean114 && d.im._bb114) { const _b114 = d.im._bb114, _kx114 = dw / d.im.naturalWidth, _ky114 = dh / d.im.naturalHeight;
        ctx.drawImage(d.im._clean114, _b114[0], _b114[1], _b114[2], _b114[3], d.x - dw / 2 + _b114[0] * _kx114, d.y - dh + _b114[1] * _ky114, _b114[2] * _kx114, _b114[3] * _ky114); }
      else ctx.drawImage(d.im._clean114 || d.im, d.x - dw / 2, d.y - dh, dw, dh);
      this._p107.decorN++;
    } this._p107.decorMs += performance.now() - _tDecor107;
    // POI gần khung hình: cache 300 ms / khi người chơi dời > 512, không quét hash mỗi khung
    const p = this.world.player;
    let pois = this._poisCache;
    if (!pois || this.t - (this._poisCacheT || -9) > .3 ||
        Math.hypot(p.x - this._poisCacheX, (p.y - this._poisCacheY) * 2) > 512) {
      pois = this.inFinite(p.x, p.y) ? this.poiNear(p.x, p.y, 5600)
        : (() => { const out = [], cx = Math.floor(p.x / FRONTIER.w), cy = Math.floor(p.y / FRONTIER.h);
            for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) out.push(frontierChunk(cx + dx, cy + dy).poi);
            return out; })();
      this._poisCache = pois; this._poisCacheT = this.t; this._poisCacheX = p.x; this._poisCacheY = p.y;
    }
    for (const q of pois) {
      if (q.x > cam.x - 320 && q.x < cam.x + vw + 320 && q.y > cam.y - 320 && q.y < cam.y + vh + 320) this.drawPoi(ctx, q, cam, vw, vh);
    }
    // Gợi POI chưa khám phá: CHẤM SÁNG NHỎ ở mép khung hình đúng hướng POI (bỏ nón/huy hiệu cố định góc)
    let lure = null, ld = Infinity;
    for (const q of pois) {
      if (q.type === "secret" || q.type === "chest" || this.discovered.has(this.poiId(q))) continue;
      const d = Math.hypot(q.x - p.x, (q.y - p.y) * 2);
      if (d > 1100 && d < 5200 && d < ld) { ld = d; lure = q; }
    }
    if (lure && (lure.x < cam.x + 40 || lure.x > cam.x + vw - 40 || lure.y < cam.y + 40 || lure.y > cam.y + vh - 40)) {
      const ccx = cam.x + vw / 2, ccy = cam.y + vh / 2;
      const vx = lure.x - ccx, vy = (lure.y - ccy) * 2; // hướng iso
      const tx = vx ? (vw / 2 - 30) / Math.abs(vx) : Infinity;
      const ty = vy ? (vh - 60) / Math.abs(vy) : Infinity; // vy đã nhân 2 nên nửa cao khung = vh-60
      const tt = Math.min(tx, ty);
      const ex = ccx + vx * tt, ey = ccy + (vy / 2) * tt;
      const pulse = .55 + Math.sin(this.t * 2.6) * .25;
      ctx.save();
      ctx.globalAlpha = pulse * .45; ctx.fillStyle = "#ffe9a8";
      ctx.beginPath(); ctx.arc(ex, ey, 11, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = Math.min(1, pulse + .3);
      ctx.beginPath(); ctx.arc(ex, ey, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // dot61 lo vom goc Bac: mat trai thap Bac (kit clone goc Nam) co lo vom den
  // sau quay ra mat di canh Tay-Bac, doc thanh lo thung. Bit bang da xay lui
  // (gach ngang + mach doc lech, bong trong, khung + be da) ve sau vat the
  // trong drawFog, dung toa do thap Bac core _thap55[0]=(-251,+92).
  _vomBac61(ctx, cam, vw, vh) {
    const V = this.nav.wall && this.nav.wall.vertices; if (!V) return;
    // dot61: keo thap len het khac lam lo vom mat trong thap Dong (truoc bi loi
    // di tren tuong che), Tay cung lo san: bit ca 3 thap clone cung 1 kieu da lui.
    for (const [vi61, dx61, dy61, cxo61, boto61] of [[0, -191, 159, 109, -186], [1, -414, 32, 93, -218], [3, -64, 12, 105, -191]]) { // dot100 plug neo dung _thap99 core (cu lech dy -36 ca 3 goc, CV3), boto tru 36 giu day plug nguyen cho
    const ax = V[vi61][0] + dx61, ay = V[vi61][1] + dy61;
    const cx = ax + cxo61, top = ay - 292, bot = ay + boto61 + 72, hw = 50; // dot93 keo plug xuong lap tam giac den duoi be bot10, rong hon che mep vom
    if (cx + hw < cam.x || cx - hw > cam.x + vw || bot < cam.y || top > cam.y + vh) continue;
    ctx.save();
    const path61 = () => { ctx.beginPath();
      ctx.moveTo(cx - hw, bot); ctx.lineTo(cx - hw, top + 52);
      ctx.quadraticCurveTo(cx - hw, top + 8, cx, top);
      ctx.quadraticCurveTo(cx + hw, top + 8, cx + hw, top + 52);
      ctx.lineTo(cx + hw, bot); ctx.closePath(); };
    path61(); ctx.fillStyle = "rgb(86,77,62)"; ctx.fill(); // dot88 nen bit vom sang hon, het khung rong toi bot01/10/22
    ctx.clip();
    // dot64 dong bo: bit vom bang texture mat tuong sprite GOC o/485 (cung
    // stack thap _thap55) thay gach thu tuc phang lech he; chua tai xong
    // sprite thi nen toi lui, khung sau tu co texture.
    { const mp64 = this.world && this.world.map;
      const I64 = mp64 && mp64.oImgs && mp64.oImgs.find((I) => I.src.endsWith("/485.png"));
      if (I64) { if (!I64.im) { I64.im = new Image(); I64.im.src = I64.src; }
        if (I64.im.complete && I64.im.naturalWidth) {
          // dot65 (live64 vom chi tren co texture, duoi mang toi phang): crop
          // cu 18,168 chua lo vom den + trong suot cheo duoi (alpha 49,7%).
          // Crop mat tuong phai o/485 118,24,88x142 dac 100% gach, keo tron
          // chieu cao vom; phu toi .30 cho cung tong mat trai thap.
          ctx.drawImage(I64.clean || I64.im, 118, 24, 88, 142, cx - hw, top, hw * 2, bot - top);
          ctx.fillStyle = "rgba(22,18,13,.04)"; ctx.fillRect(cx - hw, top, hw * 2, bot - top); } } } // dot88 phu toi .15 lam plug vom doc thanh lo rong
    const sh61 = ctx.createLinearGradient(cx - hw, 0, cx + hw, 0); // bong lom trong vom
    sh61.addColorStop(0, "rgba(18,14,10,.16)"); sh61.addColorStop(.35, "rgba(18,14,10,.03)");
    sh61.addColorStop(1, "rgba(18,14,10,.18)"); // dot88 giam bong lom, giu sau vua du khong den
    ctx.fillStyle = sh61; ctx.fillRect(cx - hw, top, hw * 2, bot - top);
    ctx.restore();
    ctx.save(); path61();
    ctx.strokeStyle = "rgba(84,74,58,.35)"; ctx.lineWidth = 2; ctx.stroke(); // dot93 bo vien/be noi: plug doc thanh cua lo lung live92, chi giu mep mo hoa mat thap
    ctx.restore(); }
  }
  // sương chân trời: mép khung hình mờ dần, càng ra vành xa/vô tận càng dày
  drawFog(ctx, cam, vw, vh) {
    this._vomBac61(ctx, cam, vw, vh); // dot61 bit lo vom goc Bac sau vat the, truoc suong/nhan
    const p = this.world.player, r = this.ring(p.x, p.y);
    if (r === 0) return;
    const frontier = !this.inFinite(p.x, p.y);
    if (!frontier && r <= 4) return; // dot28 vung 1-4 khong suong: dai suong ngang + tint phu cay/nhan vat (live 165/141, 216/141)
    const strength = frontier || r === TOTAL_RINGS ? .32 : r >= 8 ? .20 : .10;
    const cx = cam.x + vw / 2, cy = cam.y + vh / 2, rad = Math.max(vw, vh) * .72;
    const _fk35 = Math.round(cx / 256) + ":" + Math.round(cy / 256) + ":" + vw + "x" + vh + ":" + strength;
    let g = this._fogGrad35 && this._fogGradKey35 === _fk35 ? this._fogGrad35 : null; // dot35 cache gradient suong
    if (!g) { g = ctx.createRadialGradient(cx, cy, rad * .42, cx, cy, rad);
      g.addColorStop(0, "rgba(214,228,224,0)");
      g.addColorStop(.72, `rgba(214,228,224,${strength * .45})`);
      g.addColorStop(1, `rgba(206,222,220,${strength})`);
      this._fogGrad35 = g; this._fogGradKey35 = _fk35; }
    ctx.fillStyle = g; ctx.fillRect(cam.x, cam.y, vw, vh);
    // dải sương trôi ngang chân trời phía bắc
    ctx.save();
    for (let i = 0; i < (frontier || r >= 8 ? 3 : 0); i++) { // dot28 dai suong chi vung xa/vo tan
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
