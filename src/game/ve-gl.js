// ve-gl.js — bản thử WebGL chống lag (staging 13/12/2026, cờ ?ve=gl, mặc định tắt).
// Shim giả lập ctx Canvas2D cho đường vẽ cảnh: gom quad theo lô tối đa 8 texture,
// GIỮ NGUYÊN thứ tự painter (vật che người, tên trên hết), không sắp xếp lại.
// Không sửa lối chơi/hình gốc; không có WebGL hoặc mất ngữ cảnh -> trả null để main.js lui Canvas2D.
const MAX_QUAD = 4096, TEX_TRAN = 256; // trần texture nguyên tấm (atlas đã gánh khung nhỏ; 512 tấm là ngân sách byte không kiểm soát) // trần texture LRU; MAX_TEX động theo GPU (WebGL2 tới 16, WebGL1 8)
const ATLAS_CO = 2048, ATLAS_PAD = 2, ATLAS_TRANG_TRAN = 6, ATLAS_KHUNG_TRAN = 384; // atlas đóng gói khung sprite; 384 gồm vòng chân lớn 300–320px, tránh texture riêng cắt lô
const VS = `attribute vec2 p; attribute vec2 uv; attribute vec4 mau; attribute float tex;
varying vec2 vUv; varying vec4 vMau; varying float vTex;
uniform vec2 uRes;
void main(){ vUv=uv; vMau=mau; vTex=tex;
  gl_Position=vec4(p.x/uRes.x*2.0-1.0, 1.0-p.y/uRes.y*2.0, 0.0, 1.0); }`;
const taoFS = (maxTex) => `precision mediump float;
varying vec2 vUv; varying vec4 vMau; varying float vTex;
uniform sampler2D uTex[${maxTex}];
vec4 lay(float i, vec2 uv){
${Array.from({ length: maxTex }, (_, i) => i < maxTex - 1 ? `  if(i<${i}.5) return texture2D(uTex[${i}],uv);` : `  return texture2D(uTex[${i}],uv);`).join("\n")}
}
void main(){ gl_FragColor = lay(vTex, vUv) * vMau; }`;

function mauParse(s) {
  if (Array.isArray(s)) return s;
  if (s && s.stops && s.stops.length) return mauParse(s.stops[s.stops.length - 1][1]);
  if (typeof s !== "string") return [1, 1, 1, 1];
  s = s.trim();
  if (s[0] === "#") {
    const h = s.slice(1);
    if (h.length === 3) return [0, 1, 2].map((i) => parseInt(h[i] + h[i], 16) / 255).concat(1);
    if (h.length >= 6) return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255).concat(h.length >= 8 ? parseInt(h.substr(6, 2), 16) / 255 : 1);
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) { const p = m[1].split(",").map((v) => parseFloat(v)); return [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1]; }
  return [1, 1, 1, 1];
}
const nhan = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
const hop = (m, n) => ({ a: m.a * n.a + m.c * n.b, b: m.b * n.a + m.d * n.b, c: m.a * n.c + m.c * n.d, d: m.b * n.c + m.d * n.d, e: m.a * n.e + m.c * n.f + m.e, f: m.b * n.e + m.d * n.f + m.f });

export function taoVeGL(cv2d) {
  let cv;
  try {
    cv = document.createElement("canvas");
    cv.id = "cv-gl";
    cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;display:block;pointer-events:none;";
    cv2d.after(cv);
  } catch { return null; }
  let gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
  const laGL2 = !!gl;
  if (!gl) gl = cv.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
  if (!gl) { cv.remove(); return null; }
  const MAX_TEX = Math.max(4, Math.min(laGL2 ? 16 : 8, gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) || 8));

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, taoFS(MAX_TEX));
  if (!vs || !fs) { cv.remove(); return null; }
  const prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return null; }
  gl.useProgram(prog);
  const loc = { p: gl.getAttribLocation(prog, "p"), uv: gl.getAttribLocation(prog, "uv"), mau: gl.getAttribLocation(prog, "mau"), tex: gl.getAttribLocation(prog, "tex"), res: gl.getUniformLocation(prog, "uRes") };
  const buf = gl.createBuffer();
  const uTexLoc = Array.from({ length: MAX_TEX }, (_, i) => gl.getUniformLocation(prog, `uTex[${i}]`));
  // texture 1x1 trắng cho quad màu thuần (fillRect/path)
  const trang = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, trang);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const stats = { quad: 0, flush: 0, drawCall: 0, upload: 0, texDung: 0, khung: 0, atlasQuad: 0, trangAtlas: 0, atlasThuHoi: 0, loiGL: 0, tintQuad: 0, maxTex: MAX_TEX };
  const texCache = new Map(); // nguồn -> {tex,w,h,ban} LRU theo thứ tự chèn
  const banCho = new Set(); // canvas động đã đổi (bảng chữ) — nạp lại 1 lần trước lượt flush dùng nó, không nạp mỗi nhãn
  let mat = false, blendDat = null, attribDat = false, texCuoi = null, bufCap = false;
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); mat = true; cv.style.display = "none"; });
  cv.addEventListener("webglcontextrestored", () => { mat = false; texCache.clear(); banCho.clear(); blendDat = null; attribDat = false; texCuoi = null; bufCap = false; for (const ds of Object.values(atlasTrang)) for (const tr of ds) { tr.tex = null; tr.ban = [0, 0, ATLAS_CO, ATLAS_CO]; } cv.style.display = "block"; });

  const banCv = typeof document !== "undefined" ? document.createElement("canvas") : null;
  const banCtx = banCv ? banCv.getContext("2d") : null;
  // Nạp vùng canvas động vừa đổi vào texture đã có. Chỉ gọi ở flush: mọi quad nhãn đã xếp trong lô
  // sẽ lấy đúng ô chữ mới, và nhiều nhãn mới trong cùng lô chỉ tốn một lần nạp vùng bẩn.
  function napBan(nguon, t) {
    if (!nguon.__glBan) return;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const v = nguon.__glVung;
    let xong = false;
    if (v && banCv && banCtx) {
      const x = Math.max(0, Math.min(t.w, v[0] | 0)), y = Math.max(0, Math.min(t.h, v[1] | 0));
      const x2 = Math.max(x, Math.min(t.w, v[2] | 0)), y2 = Math.max(y, Math.min(t.h, v[3] | 0));
      if (x2 > x && y2 > y && (x2 - x < t.w || y2 - y < t.h)) {
        try {
          banCv.width = x2 - x; banCv.height = y2 - y;
          banCtx.clearRect(0, 0, banCv.width, banCv.height);
          banCtx.drawImage(nguon, x, y, banCv.width, banCv.height, 0, 0, banCv.width, banCv.height);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, banCv);
          xong = true;
        } catch { xong = false; }
      }
    }
    if (!xong) {
      try { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, nguon); xong = true; } catch { xong = false; }
    }
    if (xong) { stats.upload++; nguon.__glBan = false; nguon.__glVung = null; }
    // nạp lỗi: GIỮ cờ bẩn để lượt vẽ sau nạp lại — xóa cờ là nhãn/chữ stale vĩnh viễn
  }
  function textureCua(nguon, min) {
    if (nguon.complete === false) return null; // ảnh chưa nạp xong: chờ khung sau, không cache ô trong suốt
    let t = texCache.get(nguon);
    const w = nguon.naturalWidth || nguon.width || 0, h = nguon.naturalHeight || nguon.height || 0;
    if (!w || !h) return null;
    if (t && (t.w !== w || t.h !== h)) { gl.deleteTexture(t.tex); texCache.delete(nguon); banCho.delete(nguon); t = null; }
    if (!t) {
      if (texCache.size >= TEX_TRAN) {
        // ghim texture đang nằm trong lô chưa flush: xóa nhầm là quad trong lô vẽ đen
        for (const k of texCache.keys()) if (!loTex.includes(texCache.get(k).tex)) {
          gl.deleteTexture(texCache.get(k).tex); texCache.delete(k); banCho.delete(k); break;
        }
      }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nguon);
        if (gl.getError()) { stats.loiGL++; gl.deleteTexture(tex); return null; } } // nạp lỗi (OOM) không cache texture trong suốt
      catch { gl.deleteTexture(tex); return null; }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      t = { tex, w, h, ban: true }; texCache.set(nguon, t); stats.upload++;
      nguon.__glBan = false; nguon.__glVung = null; banCho.delete(nguon);
    } else {
      // LRU thật: nguồn đang dùng (nhất là bảng chữ) không bị đẩy ra bởi sprite ngựa/hiệu ứng mới.
      // Cùng nguồn vẽ liên tiếp thì khỏi chạm Map (đường nóng đông bot).
      if (texCuoi !== nguon) { texCache.delete(nguon); texCache.set(nguon, t); texCuoi = nguon; }
      if (nguon.__glBan) banCho.add(nguon);
      if (t.smooth === min) return t; // đường nhanh: 0 lệnh GL mỗi drawImage; vùng bẩn nạp ở flush
    }
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    const loc2 = min ? gl.LINEAR : gl.NEAREST;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, loc2);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, loc2);
    t.smooth = min;
    return t;
  }

  // Atlas đóng gói khung sprite nhỏ (video Tống Kim mượt nhờ hiệu ứng/thân lặp lại cùng nguồn):
  // khung <=256px từ sheet lớn được chép vào trang 2048 dùng chung -> cả đám bot chỉ còn vài texture.
  // Loại trừ canvas động (bảng chữ __glBan/__glVung) và chính trang atlas. Pad + kéo dài mép chống bleed màu.
  const atlasTrang = { smooth: [], nearest: [] };
  const atlasMap = new WeakMap(); // nguồn -> Map("sx,sy,sw,sh,smooth" -> ô)
  function trangMoi(smooth) {
    const c = document.createElement("canvas"); c.width = ATLAS_CO; c.height = ATLAS_CO; c.__glTrang = true;
    const tr = { __trang: true, c, g: c.getContext("2d"), tex: null, x: ATLAS_PAD, y: ATLAS_PAD, ke: 0, ban: null, smooth, dungLuc: -1, oList: [] };
    atlasTrang[smooth ? "smooth" : "nearest"].push(tr); stats.trangAtlas++;
    return tr;
  }
  // Atlas đầy (đông bot nhiều kiểu dáng/động tác): thu hồi trang ít dùng nhất không dùng trong
  // khung hiện tại và không nằm trong lô chưa flush — xóa ô, gỡ ánh xạ, dùng lại trang/texture.
  // Trước đây đầy là rơi xuống texture nguyên tấm: hàng trăm sheet nạp/xóa LRU liên tục, thân
  // nhân vật biến mất trong khi nhãn (1 texture bảng chữ đã nạp) vẫn hiện (Huy báo 00:04 14/12).
  function thuHoiTrang(smooth) {
    const ds = atlasTrang[smooth ? "smooth" : "nearest"];
    let tot = null;
    for (const tr of ds) {
      if (tr.dungLuc >= stats.khung || loTex.includes(tr)) continue;
      if (!tot || tr.dungLuc < tot.dungLuc) tot = tr;
    }
    if (!tot) return null;
    for (const o of tot.oList) if (o.map.get(o.khoa) === o) o.map.delete(o.khoa);
    tot.oList.length = 0;
    tot.g.clearRect(0, 0, ATLAS_CO, ATLAS_CO);
    tot.x = ATLAS_PAD; tot.y = ATLAS_PAD; tot.ke = 0;
    tot.ban = [0, 0, ATLAS_CO, ATLAS_CO];
    stats.atlasThuHoi++;
    return tot;
  }
  function dongGoi(nguon, sx, sy, sw, sh, smooth) {
    if (sw > ATLAS_KHUNG_TRAN || sh > ATLAS_KHUNG_TRAN || nguon.__glDong || nguon.__glBan || nguon.__glVung || nguon.__glTrang) return null;
    if (nguon.complete === false) return null; // sheet chưa nạp xong: không đóng ô trong suốt vào atlas vĩnh viễn
    const iw = nguon.naturalWidth || nguon.width || 0, ih = nguon.naturalHeight || nguon.height || 0;
    if (sx < 0 || sy < 0 || sx + sw > iw || sy + sh > ih) return null;
    let m = atlasMap.get(nguon);
    if (!m) { m = new Map(); atlasMap.set(nguon, m); }
    const khoa = sx + "," + sy + "," + sw + "," + sh + "," + (smooth ? 1 : 0);
    const co = m.get(khoa); if (co) { co.tr.dungLuc = stats.khung; return co; }
    const w = sw + ATLAS_PAD * 2, h = sh + ATLAS_PAD * 2;
    let tr = null, px = 0, py = 0;
    for (const t of atlasTrang[smooth ? "smooth" : "nearest"]) {
      let x = t.x, y = t.y, ke = t.ke;
      if (x + w > ATLAS_CO - ATLAS_PAD) { x = ATLAS_PAD; y += ke + ATLAS_PAD; ke = 0; }
      if (y + h <= ATLAS_CO - ATLAS_PAD) { tr = t; px = x; py = y; t.x = x + w + ATLAS_PAD; t.ke = Math.max(ke, h); t.y = y; break; }
    }
    if (!tr) {
      if (atlasTrang[smooth ? "smooth" : "nearest"].length < ATLAS_TRANG_TRAN) {
        tr = trangMoi(smooth); px = tr.x; py = tr.y; tr.x += w + ATLAS_PAD; tr.ke = h;
      } else {
        tr = thuHoiTrang(smooth);
        if (!tr) return null; // mọi trang đang dùng trong khung này: khung sau thu hồi được
        px = tr.x; py = tr.y; tr.x += w + ATLAS_PAD; tr.ke = h;
      }
    }
    const g = tr.g, dx = px + ATLAS_PAD, dy = py + ATLAS_PAD;
    try {
      g.drawImage(nguon, sx, sy, sw, sh, dx, dy, sw, sh);
      // kéo dài mép 1px quanh khung: lọc tuyến tính không hút màu khung kề
      g.drawImage(nguon, sx, sy, 1, sh, dx - 1, dy, 1, sh);
      g.drawImage(nguon, sx + sw - 1, sy, 1, sh, dx + sw, dy, 1, sh);
      g.drawImage(nguon, sx, sy, sw, 1, dx, dy - 1, sw, 1);
      g.drawImage(nguon, sx, sy + sh - 1, sw, 1, dx, dy + sh, sw, 1);
    } catch { return null; }
    const v = tr.ban;
    tr.ban = v ? [Math.min(v[0], px), Math.min(v[1], py), Math.max(v[2], px + w), Math.max(v[3], py + h)] : [px, py, px + w, py + h];
    const o = { tr, x: dx, y: dy, w: sw, h: sh, map: m, khoa };
    m.set(khoa, o);
    tr.oList.push(o);
    tr.dungLuc = stats.khung;
    return o;
  }
  function napTrang(tr) {
    if (!tr.tex) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tr.c);
        if (gl.getError()) { stats.loiGL++; gl.deleteTexture(tex); tr.ban = [0, 0, ATLAS_CO, ATLAS_CO]; return trang; } }
      catch { gl.deleteTexture(tex); tr.ban = [0, 0, ATLAS_CO, ATLAS_CO]; return trang; } // giữ bẩn, khung sau thử lại
      const loc2 = tr.smooth ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, loc2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, loc2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      tr.tex = tex;
      stats.upload++; tr.ban = null;
      return tr.tex;
    }
    if (tr.ban && banCv && banCtx) {
      const [x, y, x2, y2] = tr.ban;
      gl.bindTexture(gl.TEXTURE_2D, tr.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try {
        banCv.width = x2 - x; banCv.height = y2 - y;
        banCtx.clearRect(0, 0, banCv.width, banCv.height);
        banCtx.drawImage(tr.c, x, y, banCv.width, banCv.height, 0, 0, banCv.width, banCv.height);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, banCv);
        if (gl.getError()) { stats.loiGL++; tr.ban = [0, 0, ATLAS_CO, ATLAS_CO]; }
        else { stats.upload++; tr.ban = null; }
      } catch { tr.ban = [0, 0, ATLAS_CO, ATLAS_CO]; } // nạp vùng lỗi: nạp lại cả trang khung sau, không mất khung vĩnh viễn
    }
    return tr.tex;
  }

  // trạng thái ctx giả lập
  const MAU_TRANG = [1, 1, 1, 1], mauCache = new Map(); // cache tint theo mã màu: setter đường nóng không cấp phát mảng
  const S0 = () => ({ m: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, alpha: 1, blend: "source-over", smooth: true, fill: "#000", stroke: "#000", lineWidth: 1, font: "10px sans-serif", textAlign: "start", textBaseline: "alphabetic", lineJoin: "miter", mau: MAU_TRANG, mauKey: 0 });
  let S = S0(); const stack = [];
  let duong = []; // path: mảng điểm đã biến đổi
  // lô hiện tại
  const verts = new Float32Array(MAX_QUAD * 6 * 9); let vN = 0, loTex = [], loBlend = null; const loSlot = new Map();
  const nhap = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;

  function flush() {
    if (!vN) return;
    // Canvas động đổi sau khi quad đã xếp: nạp vùng bẩn ngay trước khi vẽ lô này.
    if (banCho.size) for (const nguon of [...banCho]) {
      const t = texCache.get(nguon);
      if (!t) { banCho.delete(nguon); continue; }
      if (loTex.includes(t.tex)) { napBan(nguon, t); banCho.delete(nguon); }
    }
    if (blendDat !== loBlend) {
      gl.enable(gl.BLEND);
      if (loBlend === "lighter") gl.blendFunc(gl.ONE, gl.ONE);
      else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); // premultiplied
      blendDat = loBlend;
    }
    for (let i = 0; i < loTex.length; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, loTex[i].__trang ? napTrang(loTex[i]) : loTex[i]);
      gl.uniform1i(uTexLoc[i], i);
    }
    gl.uniform2f(loc.res, cv.width, cv.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    if (!bufCap) { gl.bufferData(gl.ARRAY_BUFFER, verts.byteLength, gl.DYNAMIC_DRAW); bufCap = true; }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, verts.subarray(0, vN));
    if (!attribDat) {
      const stride = 9 * 4;
      gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 2, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(loc.uv); gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, stride, 8);
      gl.enableVertexAttribArray(loc.mau); gl.vertexAttribPointer(loc.mau, 4, gl.FLOAT, false, stride, 16);
      gl.enableVertexAttribArray(loc.tex); gl.vertexAttribPointer(loc.tex, 1, gl.FLOAT, false, stride, 32);
      attribDat = true;
    }
    gl.drawArrays(gl.TRIANGLES, 0, vN / 9);
    stats.flush++; stats.drawCall++; stats.texDung = Math.max(stats.texDung, loTex.length);
    vN = 0; loTex.length = 0; loSlot.clear(); loBlend = null; // pool lô: không cấp phát mảng texture mỗi flush
  }
  function quad(texObj, x0, y0, x1, y1, x2, y2, x3, y3, u0, v0, u1, v1, mau) {
    // 4 góc TL,TR,BR,BL (đã biến đổi); uv chữ nhật u0,v0 -> u1,v1. Viết thẳng đỉnh, không cấp phát mảng/quad.
    if (mat) return;
    const blend = S.blend === "lighter" ? "lighter" : "source-over";
    if (loBlend && loBlend !== blend) flush();
    loBlend = blend;
    let ti = loSlot.get(texObj);
    if (ti === undefined) {
      if (loTex.length >= MAX_TEX || vN >= MAX_QUAD * 54) { flush(); loBlend = blend; }
      ti = loTex.length; loTex.push(texObj); loSlot.set(texObj, ti);
    }
    const a = S.alpha * mau[3], r = mau[0] * a, g = mau[1] * a, b = mau[2] * a, al = a; // premultiply dung alpha mau (suong khong phu trang)
    verts[vN++] = x0; verts[vN++] = y0; verts[vN++] = u0; verts[vN++] = v0; verts[vN++] = r; verts[vN++] = g; verts[vN++] = b; verts[vN++] = al; verts[vN++] = ti;
    verts[vN++] = x1; verts[vN++] = y1; verts[vN++] = u1; verts[vN++] = v0; verts[vN++] = r; verts[vN++] = g; verts[vN++] = b; verts[vN++] = al; verts[vN++] = ti;
    verts[vN++] = x2; verts[vN++] = y2; verts[vN++] = u1; verts[vN++] = v1; verts[vN++] = r; verts[vN++] = g; verts[vN++] = b; verts[vN++] = al; verts[vN++] = ti;
    verts[vN++] = x0; verts[vN++] = y0; verts[vN++] = u0; verts[vN++] = v0; verts[vN++] = r; verts[vN++] = g; verts[vN++] = b; verts[vN++] = al; verts[vN++] = ti;
    verts[vN++] = x2; verts[vN++] = y2; verts[vN++] = u1; verts[vN++] = v1; verts[vN++] = r; verts[vN++] = g; verts[vN++] = b; verts[vN++] = al; verts[vN++] = ti;
    verts[vN++] = x3; verts[vN++] = y3; verts[vN++] = u0; verts[vN++] = v1; verts[vN++] = r; verts[vN++] = g; verts[vN++] = b; verts[vN++] = al; verts[vN++] = ti;
    stats.quad++;
    if (vN >= MAX_QUAD * 54) flush();
  }
  function quadChuNhat(texObj, x, y, w, h, u0, v0, u1, v1, mau) {
    const m = S.m;
    quad(texObj,
      m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f,
      m.a * (x + w) + m.c * y + m.e, m.b * (x + w) + m.d * y + m.f,
      m.a * (x + w) + m.c * (y + h) + m.e, m.b * (x + w) + m.d * (y + h) + m.f,
      m.a * x + m.c * (y + h) + m.e, m.b * x + m.d * (y + h) + m.f,
      u0, v0, u1, v1, mau);
  }

  const ctx = {
    canvas: cv, __gl: true, stats,
    get globalAlpha() { return S.alpha; }, set globalAlpha(v) { S.alpha = Math.max(0, Math.min(1, +v || 0)); },
    get globalCompositeOperation() { return S.blend; }, set globalCompositeOperation(v) { S.blend = v; },
    // tint shader kiểu Unity MaterialPropertyBlock: nhân màu ở fragment qua thuộc tính mau,
    // không chép/nhuộm cả tấm sprite thành texture riêng cho từng màu hiệu ứng.
    get __glMau() { return S.mau; },
    set __glMau(v) {
      if (!v) { S.mau = MAU_TRANG; S.mauKey = 0; return; }
      if (typeof v === "number") {
        if (S.mauKey === v) return;
        let m = mauCache.get(v);
        if (!m) {
          if (mauCache.size >= 64) mauCache.clear();
          m = [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, 1];
          mauCache.set(v, m);
        }
        S.mau = m; S.mauKey = v; return;
      }
      S.mauKey = -1;
      S.mau = [Math.max(0, Math.min(1, +v[0] || 0)), Math.max(0, Math.min(1, +v[1] || 0)), Math.max(0, Math.min(1, +v[2] || 0)), Math.max(0, Math.min(1, v[3] == null ? 1 : +v[3] || 0))];
    },
    get imageSmoothingEnabled() { return S.smooth; }, set imageSmoothingEnabled(v) { S.smooth = !!v; },
    get fillStyle() { return S.fill; }, set fillStyle(v) { S.fill = v; },
    get strokeStyle() { return S.stroke; }, set strokeStyle(v) { S.stroke = v; },
    get lineWidth() { return S.lineWidth; }, set lineWidth(v) { S.lineWidth = +v || 1; },
    get font() { return S.font; }, set font(v) { S.font = v; },
    get textAlign() { return S.textAlign; }, set textAlign(v) { S.textAlign = v; },
    get textBaseline() { return S.textBaseline; }, set textBaseline(v) { S.textBaseline = v; },
    get lineJoin() { return S.lineJoin; }, set lineJoin(v) { S.lineJoin = v; },
    filter: "none",
    save() { stack.push({ ...S, m: { ...S.m } }); },
    restore() { if (stack.length) S = stack.pop(); },
    setTransform(a, b, c, d, e, f) { S.m = { a, b, c, d, e, f }; },
    getTransform() { return { ...S.m }; },
    translate(x, y) { S.m = hop(S.m, { a: 1, b: 0, c: 0, d: 1, e: x, f: y }); },
    scale(x, y) { S.m = hop(S.m, { a: x, b: 0, c: 0, d: y, e: 0, f: 0 }); },
    rotate(r) { const c = Math.cos(r), s = Math.sin(r); S.m = hop(S.m, { a: c, b: s, c: -s, d: c, e: 0, f: 0 }); },
    drawImage(nguon, a, b, c, d, e, f, g, h) {
      if (!nguon || mat || nguon.complete === false) return;
      const iw = nguon.naturalWidth || nguon.width || 0, ih = nguon.naturalHeight || nguon.height || 0;
      if (!iw || !ih) return;
      let sx = 0, sy = 0, sw = iw, sh = ih, dx, dy, dw, dh;
      if (c === undefined) { dx = a; dy = b; dw = iw; dh = ih; }
      else if (e === undefined) { dx = a; dy = b; dw = c; dh = d; }
      else { sx = a; sy = b; sw = c; sh = d; dx = e; dy = f; dw = g; dh = h; }
      if (!(dw && dh && sw && sh)) return;
      // khung sprite nhỏ -> atlas trang dùng chung (đám đông chỉ còn vài texture, hết flush vì trần texture)
      const o = dongGoi(nguon, sx, sy, sw, sh, S.smooth);
      if (o) {
        stats.atlasQuad++;
        if (S.mau !== MAU_TRANG) stats.tintQuad++;
        quadChuNhat(o.tr, dx, dy, dw, dh, o.x / ATLAS_CO, o.y / ATLAS_CO, (o.x + o.w) / ATLAS_CO, (o.y + o.h) / ATLAS_CO, S.mau);
        return;
      }
      const t = textureCua(nguon, S.smooth);
      if (!t) return;
      if (S.mau !== MAU_TRANG) stats.tintQuad++;
      quadChuNhat(t.tex, dx, dy, dw, dh, sx / iw, sy / ih, (sx + sw) / iw, (sy + sh) / ih, S.mau);
    },
    fillRect(x, y, w, h) { quadChuNhat(trang, x, y, w, h, 0, 0, 1, 1, mauParse(S.fill)); },
    clearRect(x, y, w, h) { const a0 = S.alpha; S.alpha = 1; quadChuNhat(trang, x, y, w, h, 0, 0, 1, 1, [0.15, 0.21, 0.12, 1]); S.alpha = a0; },
    beginPath() { duong = []; },
    moveTo(x, y) { duong.push([nhan(S.m, x, y)]); },
    lineTo(x, y) { if (!duong.length) duong.push([]); duong[duong.length - 1].push(nhan(S.m, x, y)); },
    closePath() { const d = duong[duong.length - 1]; if (d && d.length) d.push(d[0]); },
    arc(x, y, r, a0, a1) { this.ellipse(x, y, r, r, 0, a0, a1); },
    ellipse(x, y, rx, ry, rot, a0, a1) {
      const diem = [], n = 40;
      for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; diem.push(nhan(S.m, x + Math.cos(t) * rx, y + Math.sin(t) * ry)); }
      duong.push(diem);
    },
    fill() {
      const mau = mauParse(S.fill);
      for (const d of duong) {
        if (d.length < 3) continue;
        for (let i = 1; i + 1 < d.length; i++) {
          // tam giác qua quad suy biến: dùng trực tiếp verts qua quad() với điểm lặp
          quad(trang, d[0][0], d[0][1], d[i][0], d[i][1], d[i + 1][0], d[i + 1][1], d[i + 1][0], d[i + 1][1], 0, 0, 0, 0, mau);
        }
      }
    },
    stroke() {
      const mau = mauParse(S.stroke), w = Math.max(1, S.lineWidth * Math.abs(S.m.a || 1)) / 2;
      for (const d of duong) for (let i = 0; i + 1 < d.length; i++) {
        const [x0, y0] = d[i], [x1, y1] = d[i + 1];
        const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w;
        const S0m = S.m; S.m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
        quad(trang, x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny, 0, 0, 0, 0, mau);
        S.m = S0m;
      }
    },
    createLinearGradient() { const g = { stops: [], addColorStop(o, c) { g.stops.push([o, c]); } }; return g; },
    createRadialGradient() { const g = { stops: [], addColorStop(o, c) { g.stops.push([o, c]); } }; return g; },
    measureText(s) { if (nhap) { nhap.font = S.font; return nhap.measureText(s); } return { width: String(s).length * 7 }; },
    fillText() {}, strokeText() {}, // chữ cảnh đi qua atlas chữ (drawImage); world.js ép xếp atlas cả khi font chưa nạp để nhãn không mất
    isContextLost() { return mat; },
    // gọi cuối khung từ main.js
    ketKhung() { flush(); stats.khung++; },
    datCo(w, h) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, cv.width, cv.height); },
    xoa() { gl.clearColor(0.15, 0.21, 0.12, 1); gl.clear(gl.COLOR_BUFFER_BIT); }, // nen co khi tai o anh
  };
  return ctx;
}
export const _kiem = { mauParse, nhan, hop, TEX_TRAN, ATLAS_CO, ATLAS_KHUNG_TRAN };
