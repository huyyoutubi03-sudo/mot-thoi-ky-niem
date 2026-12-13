// ve-gl.js — bản thử WebGL chống lag (staging 13/12/2026, cờ ?ve=gl, mặc định tắt).
// Shim giả lập ctx Canvas2D cho đường vẽ cảnh: gom quad theo lô tối đa 8 texture,
// GIỮ NGUYÊN thứ tự painter (vật che người, tên trên hết), không sắp xếp lại.
// Không sửa lối chơi/hình gốc; không có WebGL hoặc mất ngữ cảnh -> trả null để main.js lui Canvas2D.
const MAX_TEX = 8, MAX_QUAD = 4096, TEX_TRAN = 512; // trần texture LRU
const VS = `attribute vec2 p; attribute vec2 uv; attribute vec4 mau; attribute float tex;
varying vec2 vUv; varying vec4 vMau; varying float vTex;
uniform vec2 uRes;
void main(){ vUv=uv; vMau=mau; vTex=tex;
  gl_Position=vec4(p.x/uRes.x*2.0-1.0, 1.0-p.y/uRes.y*2.0, 0.0, 1.0); }`;
const FS = `precision mediump float;
varying vec2 vUv; varying vec4 vMau; varying float vTex;
uniform sampler2D uTex[${MAX_TEX}];
vec4 lay(float i, vec2 uv){
  if(i<0.5) return texture2D(uTex[0],uv);
  if(i<1.5) return texture2D(uTex[1],uv);
  if(i<2.5) return texture2D(uTex[2],uv);
  if(i<3.5) return texture2D(uTex[3],uv);
  if(i<4.5) return texture2D(uTex[4],uv);
  if(i<5.5) return texture2D(uTex[5],uv);
  if(i<6.5) return texture2D(uTex[6],uv);
  return texture2D(uTex[7],uv);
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
  const gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true })
    || cv.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
  if (!gl) { cv.remove(); return null; }

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
  const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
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

  const stats = { quad: 0, flush: 0, drawCall: 0, upload: 0, texDung: 0, khung: 0 };
  const texCache = new Map(); // nguồn -> {tex,w,h,ban} LRU theo thứ tự chèn
  const banCho = new Set(); // canvas động đã đổi (bảng chữ) — nạp lại 1 lần trước lượt flush dùng nó, không nạp mỗi nhãn
  let mat = false, blendDat = null, attribDat = false;
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); mat = true; cv.style.display = "none"; });
  cv.addEventListener("webglcontextrestored", () => { mat = false; texCache.clear(); banCho.clear(); blendDat = null; attribDat = false; cv.style.display = "block"; });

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
    if (xong) stats.upload++;
    nguon.__glBan = false; nguon.__glVung = null;
  }
  function textureCua(nguon, min) {
    let t = texCache.get(nguon);
    const w = nguon.naturalWidth || nguon.width || 0, h = nguon.naturalHeight || nguon.height || 0;
    if (!w || !h) return null;
    if (t && (t.w !== w || t.h !== h)) { gl.deleteTexture(t.tex); texCache.delete(nguon); banCho.delete(nguon); t = null; }
    if (!t) {
      if (texCache.size >= TEX_TRAN) {
        const k = texCache.keys().next().value;
        gl.deleteTexture(texCache.get(k).tex); texCache.delete(k); banCho.delete(k);
      }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, nguon); }
      catch { gl.deleteTexture(tex); return null; }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      t = { tex, w, h, ban: true }; texCache.set(nguon, t); stats.upload++;
      nguon.__glBan = false; nguon.__glVung = null; banCho.delete(nguon);
    } else {
      // LRU thật: nguồn đang dùng (nhất là bảng chữ) không bị đẩy ra bởi sprite ngựa/hiệu ứng mới.
      texCache.delete(nguon); texCache.set(nguon, t);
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

  // trạng thái ctx giả lập
  const S0 = () => ({ m: { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, alpha: 1, blend: "source-over", smooth: true, fill: "#000", stroke: "#000", lineWidth: 1, font: "10px sans-serif", textAlign: "start", textBaseline: "alphabetic", lineJoin: "miter" });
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
      gl.bindTexture(gl.TEXTURE_2D, loTex[i]);
      gl.uniform1i(uTexLoc[i], i);
    }
    gl.uniform2f(loc.res, cv.width, cv.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, vN), gl.DYNAMIC_DRAW);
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
    vN = 0; loTex = []; loSlot.clear(); loBlend = null;
  }
  function quad(texObj, goc, uv, mau) {
    // goc: 4 điểm [x,y] theo thứ tự TL,TR,BR,BL (đã biến đổi); uv tương ứng
    if (mat) return;
    const blend = S.blend === "lighter" ? "lighter" : "source-over";
    if (loBlend && loBlend !== blend) flush();
    loBlend = blend;
    let ti = loSlot.get(texObj);
    if (ti === undefined) {
      if (loTex.length >= MAX_TEX || vN >= MAX_QUAD * 54) { flush(); loBlend = blend; }
      ti = loTex.length; loTex.push(texObj); loSlot.set(texObj, ti);
    }
    const a = S.alpha, m = [mau[0] * a, mau[1] * a, mau[2] * a, mau[3] * a];
    for (const i of [0, 1, 2, 0, 2, 3]) { verts[vN++] = goc[i][0]; verts[vN++] = goc[i][1]; verts[vN++] = uv[i][0]; verts[vN++] = uv[i][1]; verts[vN++] = m[0]; verts[vN++] = m[1]; verts[vN++] = m[2]; verts[vN++] = m[3]; verts[vN++] = ti; }
    stats.quad++;
    if (vN >= MAX_QUAD * 54) flush();
  }
  const quadChuNhat = (texObj, x, y, w, h, u0, v0, u1, v1, mau) =>
    quad(texObj, [nhan(S.m, x, y), nhan(S.m, x + w, y), nhan(S.m, x + w, y + h), nhan(S.m, x, y + h)],
      [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], mau);

  const ctx = {
    canvas: cv, __gl: true, stats,
    get globalAlpha() { return S.alpha; }, set globalAlpha(v) { S.alpha = Math.max(0, Math.min(1, +v || 0)); },
    get globalCompositeOperation() { return S.blend; }, set globalCompositeOperation(v) { S.blend = v; },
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
    drawImage(nguon, ...a) {
      if (!nguon || mat) return;
      const iw = nguon.naturalWidth || nguon.width || 0, ih = nguon.naturalHeight || nguon.height || 0;
      if (!iw || !ih) return;
      let sx = 0, sy = 0, sw = iw, sh = ih, dx, dy, dw, dh;
      if (a.length === 2) { [dx, dy] = a; dw = iw; dh = ih; }
      else if (a.length === 4) { [dx, dy, dw, dh] = a; }
      else if (a.length === 8) { [sx, sy, sw, sh, dx, dy, dw, dh] = a; }
      else return;
      if (!(dw && dh && sw && sh)) return;
      const t = textureCua(nguon, S.smooth);
      if (!t) return;
      quadChuNhat(t.tex, dx, dy, dw, dh, sx / iw, sy / ih, (sx + sw) / iw, (sy + sh) / ih, [1, 1, 1, 1]);
    },
    fillRect(x, y, w, h) { quadChuNhat(trang, x, y, w, h, 0, 0, 1, 1, mauParse(S.fill)); },
    clearRect(x, y, w, h) { const a0 = S.alpha; S.alpha = 1; quadChuNhat(trang, x, y, w, h, 0, 0, 1, 1, [0.043, 0.051, 0.055, 1]); S.alpha = a0; },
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
          quad(trang, [d[0], d[i], d[i + 1], d[i + 1]], [[0, 0], [0, 0], [0, 0], [0, 0]], mau);
        }
      }
    },
    stroke() {
      const mau = mauParse(S.stroke), w = Math.max(1, S.lineWidth * Math.abs(S.m.a || 1)) / 2;
      for (const d of duong) for (let i = 0; i + 1 < d.length; i++) {
        const [x0, y0] = d[i], [x1, y1] = d[i + 1];
        const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * w, ny = dx / L * w;
        const S0m = S.m; S.m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
        quad(trang, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], [[0, 0], [0, 0], [0, 0], [0, 0]], mau);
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
    xoa() { gl.clearColor(0.043, 0.051, 0.055, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
  };
  return ctx;
}
export const _kiem = { mauParse, nhan, hop, MAX_TEX, TEX_TRAN };
