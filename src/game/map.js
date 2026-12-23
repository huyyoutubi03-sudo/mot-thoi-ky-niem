// Bản đồ trong game: ảnh nền + lưới vật cản của kho bản đồ web (assets/web/map, ×0.75 — xem assets/web/README.md).
//
//   const map = await GameMap.load(MAPS, "140");   // MAPS = assets/web/map/map.json, "140" = khóa ảnh bản đồ
//   map.drawBg(ctx, cam, vw, vh)                      // vẽ nền khung nhìn
// Bản đồ dựng nguyên từ client (assets/web/map/full — tools/build-client-map.mjs, vd Ba Lăng huyện "c53") không có 1 ảnh mà là ô
// ảnh 768×768 (m.tiles): chỉ tải ô quanh khung nhìn (+ 1 vòng ô kề để đi tới không thấy đen), chỉ giữ vừa đủ số ô đó trong bộ nhớ.
// Lớp che (m.objects): nhà / cây / tường / đồ vật là hình riêng — map.objectsIn(cam, vw, vh) trả các vật trong khung nhìn đã xếp theo
// chân vật, map.behind(e, o) = nhân vật / quái e đứng sau vật o (bị che), map.drawObj(ctx, o); world.js vẽ xen với thân người, quái.
//   map.walkable(x, y); map.path(ax, ay, bx, by); map.randomSpot(rand, avoid)
//   map.an(x, y) — ô thuộc khu an toàn (trong thôn / thành: phi chiến đấu như client — jmo.an, cong-cu/dung-khu-an-toan.mjs); map.cong = cổng
//
// Tọa độ = px của ảnh bản đồ web. Góc nhìn nghiêng của Võ Lâm: 1 px màn hình theo trục y = 2 đơn vị "logic" — mọi khoảng
// cách / tốc độ trong game tính theo logic (ldist) như engine client, nên đi dọc chậm hơn đi ngang trên màn hình.
//
// Vùng đi được: giống game idle cũ (js/mapobs.js) — ô trống nối 8 hướng, đi chéo chỉ khi 2 ô kề cạnh cũng trống; chỉ dùng vùng
// liên thông LỚN NHẤT (các vùng lẻ là chỗ kẹt / ngoài thành).

export const ldist = (ax, ay, bx, by) => Math.hypot(bx - ax, (by - ay) * 2);
const OB = 768;       // ô chia vật của lớp che (px)
// tìm đường: giữ mảng nháp giữa các lần chỉ khi lưới ≤ chừng này ô (map.path). Chiến trường Tống Kim 377 (anh 06/11 — 880 × 1504 = 1,32 triệu ô, 40–80 bot
// + ~70 quân tìm đường): giữ (~16 MB) — bản trước 1,2 triệu thì mỗi lần tìm cấp mới 3 mảng cỡ cả lưới, dọn rác liên tục; Biện Kinh (1,9 triệu ô) vẫn không giữ
const A_GIU = 1400000;
// tải có hạn (anh 28/10 "thanh loading kiểm tra kĩ, tránh lỗi dẫn đến không đồng bộ game"): bản đầu mạng / đường hầm khựng 1 yêu cầu là màn chờ
// đổi bản đồ treo mãi. KHUNG_MS: quá chừng đó không nhận thêm byte nào thì bỏ (rồi thử lại — thuLai); O_MS: chờ 1 ô ảnh / hình vật (warm) tối đa
// chừng đó rồi vào luôn — ô chưa có thì vẽ tới tải tiếp
const KHUNG_MS = 20000, O_MS = 15000;
// fetch có hạn "không nhận byte nào": trả { r, keo } — keo() gọi lại mỗi khi nhận thêm byte để gia hạn, xong thì keo(true)
function layCoHan(url, cache) {
  const ctl = new AbortController(); let t = 0;
  const keo = (xong) => { clearTimeout(t); if (!xong) t = setTimeout(() => ctl.abort(), KHUNG_MS); };
  keo();
  return fetch(url, { signal: ctl.signal, ...(cache ? { cache } : {}) }).then((r) => ({ r, keo }), (e) => { keo(true); throw e; });
}
// anh 09/11 (người chơi mới báo "Không tải được ảnh bản đồ 140.jpg", kẹt ở màn đen): bản trước chỉ thử lại 1 lần sau 1 giây. Nay thử tới THU_LAI lần, cách 1, 2, 3, 4 giây — qua được
// mạng chớp hoặc máy chủ khởi động lại; lỗi kiểu khựng đã tốn KHUNG_MS mỗi lần nên quá THU_MS thì thôi, màn chờ không kéo dài. f(lần thử: 0, 1, …)
const THU_LAI = 5, THU_MS = 30000;
const thuLai = async (f) => {
  const t0 = performance.now();
  for (let i = 0; ; i++) {
    try { return await f(i); }
    catch (e) { if (i + 1 >= THU_LAI || performance.now() - t0 > THU_MS) throw e; await new Promise((r) => setTimeout(r, (i + 1) * 1000)); }
  }
};

export class GameMap {
  // onp(daTai, tong): tiến độ tải ảnh bản đồ theo byte (thanh tải màn chờ — src/game/loading.js)
  static async load(meta, key, base = "assets/web/map/", onp = null) {
    const m = meta.maps[key];
    if (!m) throw new Error(`Không có bản đồ ${key}`);
    if (m.tiles) {
      const map = new GameMap(key, m, m.jmo ? meta.jmo[m.jmo] : null, null, meta, base);
      if (m.objects) {
        const j = await thuLai(async () => { const { r, keo } = await layCoHan(base + m.objects); try { if (!r.ok) throw new Error("Không tải được lớp vật " + m.objects); return await r.json(); } finally { keo(true); } });
        map.setObjects(j, base + m.tiles.dir);
      }
      if (onp) onp(1); // ô ảnh: tải theo khung nhìn (warm)
      return map;
    }
    const img = new Image(), url = base + "z/" + m.img;
    // tải bằng fetch để đếm byte (máy chủ gửi Content-Length); trình duyệt không đọc được dòng byte thì gán thẳng như cũ. Cả tải lẫn đọc ảnh đều được thử lại; từ lần 2 đi thẳng máy chủ
    // (service worker không đụng file có "?", no-store bỏ qua đệm trình duyệt) và xóa bản đã cất — bản lưu trong máy hỏng thì lần sau không vấp lại. Thông báo ghi mã HTTP / "không đọc được" để biết lỗi ở đâu
    await thuLai(async (lan) => {
      if (lan === 1 && self.caches) caches.open("vl-tn-1").then((c) => c.delete(new URL(url, location.href).pathname)).catch(() => {}); // KHO của src/sw.js
      const u = lan ? `${url}?l=${Date.now()}` : url;
      const blob = onp ? await layCoHan(u, lan ? "no-store" : "").then(async ({ r, keo }) => {
        try {
          if (!r.ok) throw new Error(`Không tải được ảnh bản đồ ${m.img} (mã ${r.status})`);
          const tot = +r.headers.get("content-length") || 0;
          if (!r.body || !tot) return await r.blob();
          const rd = r.body.getReader(), parts = []; let got = 0;
          for (;;) { const { done, value } = await rd.read(); if (done) break; keo(); parts.push(value); got += value.length; onp(got, tot); }
          return new Blob(parts, { type: r.headers.get("content-type") || "image/jpeg" });
        } finally { keo(true); }
      }) : null;
      const src = blob ? URL.createObjectURL(blob) : u;
      try {
        await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error(`Không đọc được ảnh bản đồ ${m.img}`)); img.src = src; });
        // giải mã trước để khung đầu không giật; decode() có lúc không bao giờ trả về (gặp khi nạp trang) -> chờ tối đa 2 giây
        await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 2000))]);
      } finally { if (blob) URL.revokeObjectURL(src); } // ảnh đã nạp xong, giữ trong thẻ img
    });
    return new GameMap(key, m, m.jmo ? meta.jmo[m.jmo] : null, img, meta);
  }

  // bản đồ ô ảnh: tải sẵn các ô + hình vật trong khung nhìn (cam, vw × vh) — màn chờ đợi xong mới mở, vào là thấy nền ngay, không đen.
  // Trả [promise, …] (lỗi tải cũng coi là xong)
  warm(cam, vw, vh) {
    if (!this.tiles) return [];
    const T = this.tiles, S = T.size, out = [];
    const wait = (im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.addEventListener("load", r, { once: true }); im.addEventListener("error", r, { once: true }); setTimeout(r, O_MS); }));
    for (let ty = Math.floor(cam.y / S); ty <= Math.floor((cam.y + vh) / S); ty++) for (let tx = Math.floor(cam.x / S); tx <= Math.floor((cam.x + vw) / S); tx++) {
      if (tx < 0 || ty < 0 || tx >= T.nx || ty >= T.ny) continue;
      const k = tx + "_" + ty; let im = T.cache.get(k);
      if (!im) { im = new Image(); im.src = T.base + T.dir + k + ".jpg"; T.cache.set(k, im); }
      out.push(wait(im));
    }
    for (const o of this.objectsIn(cam, vw, vh)) { const I = this.oImgs[o.i]; if (!I.im) { I.im = new Image(); I.im.src = I.src; } out.push(wait(I.im)); }
    // dot103 preload DU kit thap/lau/cong + module tuong (dot100 thieu 92-94,110,111,114-117,174,175,212,217,218 -> live102 cong Bac/Tay thieu manh/pop-in): vao goc/cong lan dau lau/vom
    // khong vang vai khung vi tai luoi (drawObj bo qua anh chua complete, CV1).
    if (this.bk8Wall && this.oImgs) for (const I of this.oImgs) {
      if (!/\/(77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|108|109|110|111|112|113|114|115|116|117|118|119|120|121|122|138|170|171|172|173|174|175|211|212|213|214|215|216|217|218|219|220|222|224|473|476|481|482|483|484|485|486|487|488|489|490|491|492|493)\.png$/.test(I.src)) continue;
      if (!I.im) { I.im = new Image(); I.im.src = I.src; } out.push(wait(I.im)); }
    return out;
  }

  constructor(key, m, j, img, meta, base = "assets/web/map/") {
    this.key = key;
    this.info = m;
    this.img = img;
    this.tiles = m.tiles ? { ...m.tiles, base, cache: new Map() } : null;
    this.w = m.w;
    this.h = m.h;
    this.ox = 0; this.oy = 0; this.freeCam = false; // Biện Kinh mở rộng: gốc tọa độ âm + camera tự do ra vùng vô tận
    this.frontierWalk = null; this.frontierPath = null; this.bk8Safe = null;
    if (!j) { // không có vật cản: đi tự do trong khung ảnh (chừa mép)
      this.grid = null;
      return;
    }
    this.gw = j.gw; this.gh = j.gh; this.cw = j.cw; this.ch = j.ch;
    // khu an toàn của thôn / thành (anh 02/11 — trap đổi trạng thái chiến đấu ở cổng của client): bit ô cùng lưới vật cản; cổng { ten, trong, ngoai }
    this.anBits = j.an ? Uint8Array.from(atob(j.an), (c) => c.charCodeAt(0)) : null;
    this.cong = j.cong || [];
    // ô vật cản nhảy qua được (khinh công — client Obstacle_Jump / JumpFly, cong-cu/dung-khinh-cong.mjs): chỉ bản đồ dựng nguyên từ client có
    this.nhayBits = j.nhay ? Uint8Array.from(atob(j.nhay), (c) => c.charCodeAt(0)) : null;
    const b = Uint8Array.from(atob(j.obs), (c) => c.charCodeAt(0));
    const n = j.gw * j.gh, free = new Uint8Array(n);
    for (let i = 0; i < n; i++) free[i] = (b[i >> 3] >> (i & 7)) & 1 ? 0 : 1;
    // thành phần liên thông (8 hướng, chéo khi 2 ô kề cạnh trống)
    const comp = new Int32Array(n).fill(-1), sizes = [];
    const q = new Int32Array(n);
    for (let s = 0; s < n; s++) {
      if (!free[s] || comp[s] >= 0) continue;
      const c = sizes.length; let head = 0, tail = 0; q[tail++] = s; comp[s] = c;
      while (head < tail) {
        const i = q[head++];
        for (const k of this._nb(i, free)) if (comp[k] < 0) { comp[k] = c; q[tail++] = k; }
      }
      sizes.push(tail);
    }
    // giữ vùng lớn nhất; bản đồ cần nhiều vùng tách rời (Phong Lăng Độ 2 bờ sông; thuyền: điểm sinh Thủy tặc nằm ở vùng nhỏ hơn — anh 27/10)
    // khai m.giu = [[x, y]…] (cong-cu/dung-phong-lang-do.mjs): giữ mọi vùng chứa các điểm đó (điểm trên ô chặn: ô trống gần nhất trong 12 ô)
    let giu = new Set([sizes.indexOf(Math.max(...sizes))]);
    if (m.giu && m.giu.length) {
      const k = new Set();
      for (const [x, y] of m.giu) {
        const cx = Math.floor(x / this.cw), cy = Math.floor(y / this.ch); let c = -1, bd = Infinity;
        for (let dy = -24; dy <= 24; dy++) for (let dx = -12; dx <= 12; dx++) {
          const X = cx + dx, Y = cy + dy, d = Math.hypot(dx * this.cw, dy * this.ch * 2);
          if (X >= 0 && Y >= 0 && X < j.gw && Y < j.gh && free[Y * j.gw + X] && d < bd) { bd = d; c = comp[Y * j.gw + X]; }
        }
        if (c >= 0) k.add(c);
      }
      if (k.size) giu = k;
    }
    this.grid = new Uint8Array(n);
    for (let i = 0; i < n; i++) this.grid[i] = free[i] && giu.has(comp[i]) ? 1 : 0;
    this.comp = comp;
    this.cells = [];
    for (let i = 0; i < n; i++) if (this.grid[i]) this.cells.push(i);
  }

  // Áp lưới Biện Kinh mở rộng (thành nguyên tọa độ, đất mới bao quanh + vùng vô tận ngoài biên).
  // Ảnh nền/vật lớp che gốc giữ nguyên; chỉ lưới đi được/khu an toàn/camera đổi theo nav mở rộng.
  applyBk8(nav, frontierWalk, frontierPath) {
    this.origGw = this.gw; this.origGh = this.gh; this.origW = this.w; this.origH = this.h;
    this.origCells = this.cells;
    this.gw = nav.gw; this.gh = nav.gh; this.cw = nav.cw; this.ch = nav.ch;
    this.ox = nav.ox || 0; this.oy = nav.oy || 0; this.w = nav.w; this.h = nav.h;
    this.grid = nav.walk; this.comp = nav.comp; this.bk8Safe = nav.safe; this.bk8City = nav.city || null; this.bk8CityDist = nav.cityDist || null; this.bk8Manors = nav.manors || null; this.bk8FillObjs = nav.fillObjs || null; this.bk8Cong = nav.orig?.cong || null; this.bk8Wall = nav.wall || null; // dot33 tuong bao khep kin, cong goc nguyen
    this.frontierWalk = frontierWalk || null; this.frontierPath = frontierPath || null;
    this.freeCam = true; this._aStar = null; this._fillBad81 = null; this._objCacheRect = null; this._objCache = null;
    return this;
  }

  // ô kề đi được của ô i (8 hướng; chéo khi 2 ô kề cạnh cũng đi được)
  _nb(i, g = this.grid) {
    const W = this.gw, H = this.gh, x = i % W, y = (i / W) | 0, out = [];
    const ok = (X, Y) => X >= 0 && Y >= 0 && X < W && Y < H && g[Y * W + X];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (!ok(X, Y)) continue;
      if (dx && dy && !(ok(x + dx, y) && ok(x, y + dy))) continue;
      out.push(Y * W + X);
    }
    return out;
  }

  // lớp che: J = objects.json { imgs: [[file, w, h]], objs: [[ảnh, x, y, ax, ay(, bx, by)]] }; chia ô OB px theo góc trên-trái
  setObjects(J, dir) {
    this.oImgs = J.imgs.map(([file, w, h]) => ({ src: dir + file, w, h, im: null }));
    this.objs = J.objs.map(([i, x, y, ax, ay, bx, by], idx) => { // dot23: giu thu tu lop goc khi trung khoa chan
      const line = bx != null;
      return { i, x, y, w: J.imgs[i][1], h: J.imgs[i][2], ax, ay, bx, by, line, idx, key: line ? (ay + by) / 2 : ay };
    });
    this.oCell = {};
    for (const o of this.objs) { const k = Math.floor(o.x / OB) + "_" + Math.floor(o.y / OB); (this.oCell[k] = this.oCell[k] || []).push(o); }
  }
  // vật chạm khung nhìn, xếp theo chân vật (vật lớn nhất ~ 530 px < OB: tìm thêm 1 ô về trái / lên trên)
  objectsIn(cam, vw, vh) {
    if (!this.objs) return [];
    // dot25: cache theo rect mo rong 256px quanh khung: cam di trong rect thi dung lai
    // danh sach da sort (vat ngoai khung ve thua toi da 256px, canvas tu cat), het sort
    // lai moi 128px khi khung dong trong thanh.
    const _cr = this._objCacheRect;
    if (_cr && cam.x >= _cr.x && cam.y >= _cr.y && cam.x + vw <= _cr.x + _cr.w && cam.y + vh <= _cr.y + _cr.h)
      return this._objCache;
    const M = 384, vx = cam.x - M, vy = cam.y - M, vw2 = vw + M * 2, vh2 = vh + M * 2; // dot30 margin nho: bot ve vat ngoai khung (FPS thanh)
    const out = [], x0 = Math.floor(vx / OB) - 1, y0 = Math.floor(vy / OB) - 1, x1 = Math.floor((vx + vw2) / OB), y1 = Math.floor((vy + vh2) / OB);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let o of this.oCell[cx + "_" + cy] || [])
      if (o.x < vx + vw2 && o.x + o.w > vx && o.y < vy + vh2 && o.y + o.h > vy) {
        if (this.bk8Safe) { const i = this.cellOf(o.ax, o.ay); // ngoài thành: bỏ vật gốc, dùng vật cảnh vùng
          // dot15: giu MOI vat goc cham khung thanh kin (nha/tuong/cong neo tren o chan, khong phai safe)
          const CD = this.bk8CityDist;
          let keep = i >= 0 && this.bk8Safe[i];
          if (!keep && CD) { const gx = Math.floor((o.ax - this.ox) / this.cw) - CD.gx0;
            const gy = Math.floor((o.ay - this.oy) / this.ch) - CD.gy0;
            keep = gx >= 0 && gy >= 0 && gx < CD.W && gy < CD.H && CD.d[gy * CD.W + gx] <= 700; }
          if (!keep) outer: for (let dy = -4; dy <= 4; dy++) for (let dx = -2; dx <= 2; dx++) {
            const j = this.cellOf(o.ax + dx * 24, o.ay + dy * 12); if (j >= 0 && this.bk8Safe[j]) { keep = true; break outer; } }
          if (!keep && this.bk8Cong) { // dot28: cay/bo/da doc duong ngoai cong la art goc, khong loai theo bbox safe
            const pts28 = [[o.ax, o.ay]]; if (o.bx != null) pts28.push([o.bx, o.by], [(o.ax + o.bx) / 2, (o.ay + o.by) / 2]);
            outer28: for (const [px28, py28] of pts28) for (const c28 of this.bk8Cong) {
              if (!c28.trong || !c28.ngoai) continue;
              const dx0 = c28.ngoai[0] - c28.trong[0], dy0 = (c28.ngoai[1] - c28.trong[1]) * 2, L0 = Math.hypot(dx0, dy0) || 1;
              const ux = dx0 / L0, uy = dy0 / L0;
              const ax28 = c28.trong[0] - ux * 160, ay28 = (c28.trong[1] - uy * 80) * 2;
              const bx28 = c28.ngoai[0] + ux * 1900, by28 = (c28.ngoai[1] + uy * 950) * 2;
              const dx28 = bx28 - ax28, dy28 = by28 - ay28, L2 = dx28 * dx28 + dy28 * dy28 || 1;
              const t28 = Math.max(0, Math.min(1, ((px28 - ax28) * dx28 + (py28 * 2 - ay28) * dy28) / L2));
              if (Math.hypot(px28 - (ax28 + dx28 * t28), py28 * 2 - (ay28 + dy28 * t28)) <= 560) { keep = true; break outer28; } } }
          // dot30 khop ve/chan: vat lon nguon chanO trong khung thanh luon ve (44 vat bi an ma van chan o 221/222)
          const _big30 = o.line ? (o.w >= 100 && o.h >= 130) : (o.w >= 80 || o.h >= 80);
          const _C30 = this.bk8City;
          if (_big30 && _C30 && o.ax >= _C30.x0 && o.ax <= _C30.x1 && o.ay >= _C30.y0 && o.ay <= _C30.y1) keep = true;
          // dot30 vat nho xa safe chi giu sat hanh lang cong <=190 (cum co/rao 220/203 gateDist415-558 phu duong)
          if (keep && !_big30 && CD) { const gx30 = Math.floor((o.ax - this.ox) / this.cw) - CD.gx0;
            const gy30 = Math.floor((o.ay - this.oy) / this.ch) - CD.gy0;
            const cd30 = (gx30 >= 0 && gy30 >= 0 && gx30 < CD.W && gy30 < CD.H) ? CD.d[gy30 * CD.W + gx30] : 9999;
            if (cd30 > 700) { let gd30 = 1e9;
              for (const c30 of this.bk8Cong || []) { if (!c30.trong || !c30.ngoai) continue;
                const dx0 = c30.ngoai[0] - c30.trong[0], dy0 = (c30.ngoai[1] - c30.trong[1]) * 2, L0 = Math.hypot(dx0, dy0) || 1;
                const ux = dx0 / L0, uy = dy0 / L0, ax30 = c30.trong[0] - ux * 160, ay30 = (c30.trong[1] - uy * 80) * 2;
                const bx30 = c30.ngoai[0] + ux * 1900, by30 = (c30.ngoai[1] + uy * 950) * 2;
                const dx30 = bx30 - ax30, dy30 = by30 - ay30, L2 = dx30 * dx30 + dy30 * dy30 || 1;
                const t30 = Math.max(0, Math.min(1, ((o.ax - ax30) * dx30 + (o.ay * 2 - ay30) * dy30) / L2));
                gd30 = Math.min(gd30, Math.hypot(o.ax - (ax30 + dx30 * t30), o.ay * 2 - (ay30 + dy30 * t30))); }
              if (gd30 > 190) continue; } }
          // dot30 phan loai duong theo mau do that [112,100,55] + lay mau footprint, gom vat line nho
          if (keep && this.bk8OrigAt && o.ax >= 0 && o.ay >= 0 && o.ax < 28032 && o.ay < 19584) {
            let _road30 = false;
            for (const [fx30, fy30] of [[o.ax, o.ay], [o.x + o.w / 2, o.y + o.h - 4], [o.ax - o.w / 4, o.ay], [o.ax + o.w / 4, o.ay],
              [o.x + o.w * .2, o.y + o.h * .85], [o.x + o.w * .8, o.y + o.h * .85], [o.x + o.w * .35, o.y + o.h * .65], [o.x + o.w * .65, o.y + o.h * .65]]) { // dot31 mau footprint rong
              if (fx30 < 0 || fy30 < 0 || fx30 >= 28032 || fy30 >= 19584) continue;
              const _oc30 = this.bk8OrigAt(fx30, fy30);
              if (_oc30 && _oc30[0] > 72 && _oc30[0] - _oc30[1] > 4 && _oc30[1] - _oc30[2] > 20) { _road30 = true; break; } }
            if (_road30 && !o.line) continue; } // dot31 vat diem tren duong loai ke ca big
          if (!keep) continue; }
        // dot39: an manh tuong goc lech truc tuong bao 70..1100px (tuong doi SE, stub lo lung
        // ngoai cong Dong, lop trong NW lech 150px) - chi module tuong, khong dung cong/hao/cau
        // tren truc (d<=70 giu nguyen) va khong dung vat khac.
        if ((([473,476,485,486].includes(o.i) && o.ax > 15800 && o.ax < 16400) || ([79,84].includes(o.i) && o.ax > 16250 && o.ax < 16450))) continue; // dot50 an thap le giua canh Dong-Nam + module B lech (tuong doi/hao cut audit44 A2), tuong A goc tren truc con nguyen
        if (this.bk8Wall && this.bk8Wall.lines &&
            [77,78,79,80,81,82,84,85,86,87,88,89,118,119,120,121,122,170,174,473,476,485,486].includes(o.i)) {
          let dMin = 1e9;
          for (const [m39, b39] of this.bk8Wall.lines) {
            const d39 = Math.abs(o.ay - (m39 * o.ax + b39)) / Math.hypot(m39, 1);
            if (d39 < dMin) dMin = d39;
          }
          if (dMin < 1100) continue; // dot99 dung lai toan chu vi: an het module/thap goc tren chu vi, segment clone phu toan canh + thap 4 goc thay the; kit cong (id khac) giu nguyen
        }
        // dot54 don mieng cong dich danh (ra cong/goc: cay/nha che vòm Bac/Tay, bui tren
        // mat thanh Nam) theo (i,ax,ay), khong nang nguong chung, giu bo cuc goc con lai
        if ((o.i === 13 && Math.abs(o.ax - 19065) < 40 && Math.abs(o.ay - 7920) < 40) ||
            (o.i === 13 && Math.abs(o.ax - 12044) < 40 && Math.abs(o.ay - 9051) < 40) ||
            (o.i === 10 && Math.abs(o.ax - 13031) < 40 && Math.abs(o.ay - 11483) < 40)) continue;
        // dot55-B don kit ngoai cong Dong: cay/buoi/go goc nam trong mat da/hao/duong
        // clone (khung bot43/48: cay moc giua hao, go trong nuoc) - dich danh (i,ax,ay),
        // khong dung tuong/cong/cua do/bang hieu/da chan cong.
        if ([[7,16076,11552],[75,15849,11600],[17,16353,11457],[18,16273,11472],[19,16258,11502],
             [63,16213,11458],[20,16348,11475],[21,16331,11482],[22,16272,11494],[23,16262,11529],
             [24,16277,11503],[24,16278,11462],[0,15010,11998],[2,15718,11874],[1,15513,11765],
             [74,15716,11638],[76,15993,11711],[2,14919,12110],[4,15166,12122],[27,15367,12034],
             [29,15371,11984],[21,15376,12038],[66,15396,12098],[37,15430,12076],[67,15397,12052],
             [27,15354,12088],[19,15424,12046],[53,15407,12044],[33,15348,12080],[33,15410,12066],
             [23,15209,11835],[24,15194,11853],[36,15164,11855],[19,15213,11859],[39,15218,11865],[24,15152,11870]] // dot67 cum co/hoa do goc trong trai chan cau cong Dong (test live66 bot43)
            .some(([i55, ax55, ay55]) => o.i === i55 && Math.abs(o.ax - ax55) < 40 && Math.abs(o.ay - ay55) < 40)) continue;
        // dot102 don hanh lang duong da ngoai cong Bac/Tay (kit tron bo nhu Dong):
        // cay/buoi/da goc nam giua mat duong clone s480-1480 |h|<135 (anh ngoai101
        // s700: da/xe giua vet dat) - dich danh (i,ax,ay) tu objects.json, khong
        // dung tuong/cong/cua/bang hieu, khong nang nguong chung.
        if ([[50,20357,6780],[18,19889,7297],[45,19832,7277],[65,20026,7163],[64,20000,7032],
             [63,20162,7120],[33,20289,6990],[27,20447,6946],[27,20342,7012],[28,20378,6961],
             [20,20445,6938],[35,20306,6982],[24,20346,6991],[22,20389,6962],[21,20422,6966],
             [33,19833,7322],[23,19804,7341],
             [0,11020,7977],[0,10874,7887],[13,10896,7964],[0,10954,8002],[4,10804,8009],
             [17,10888,7983],[18,10808,7998],[19,10792,8028],[17,10820,7940],[18,10739,7956],
             [19,10725,7985],[20,10882,8001],[21,10865,8008],[22,10807,8020],[23,10796,8054],
             [24,10811,8029],[24,10812,7988],[20,10815,7958],[21,10798,7966],[22,10739,7978],
             [23,10729,8012],[24,10744,7987],[24,10744,7946]]
            .some(([i102, ax102, ay102]) => o.i === i102 && Math.abs(o.ax - ax102) < 40 && Math.abs(o.ay - ay102) < 40)) continue;
        // dot54 don hanh lang tuong bao (khung that 45 bot): cay moc tren/sat mat tuong
        // (bot7,33-38 than bot khuất trong tan cay, cay de len mat thanh) va tuong trong
        // do o/391/392/417/439/440 chay song song cach tuong bao ~150-250px thanh tuong
        // doi (bot13-15,36). An theo khoang cach iso toi da giac tuong, tru hanh lang cong
        // (cay/nha quanh cong goc giu nguyen), khong dung nha/tuong/cong/hao/cau goc.
        if (this.bk8Wall && this.bk8Wall.vertices &&
            ([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,49,63,64,65,75,83,95,134,145,164,168,176,177,188,189].includes(o.i) || [391,392,417,439,440].includes(o.i))) { // dot85 them i49 tan cay bot13; dot81 them cay lon 3/5/12 thieu trong danh sach cu (i5 bot37 lot luoi)
          const V54 = this.bk8Wall.vertices; let d54 = 1e9;
          for (let a = 0, b = V54.length - 1; a < V54.length; b = a++) {
            const [xa, ya] = V54[a], [xb, yb] = V54[b];
            const vx = xb - xa, vy = (yb - ya) * 2, L2 = vx * vx + vy * vy || 1;
            const t = Math.max(0, Math.min(1, ((o.ax - xa) * vx + (o.ay - ya) * 2 * vy) / L2));
            d54 = Math.min(d54, Math.hypot(o.ax - (xa + vx * t), (o.ay - (ya + (yb - ya) * t)) * 2)); }
          const _do54 = [391,392,417,439,440].includes(o.i);
          let _cong54 = false;
          for (const c54 of this.bk8Cong || []) { const q54 = c54.trong || c54.ngoai; if (!q54) continue;
            if (Math.hypot(o.ax - q54[0], (o.ay - q54[1]) * 2) < 420) { _cong54 = true; break; } }
          // dot109 loc theo TAN: mep bbox sprite cach tuong (iso) - neo qua nguong ma tan van de mat tuong = la noi live108
          let _dTan109 = 1e9; for (const [_px109,_py109] of [[o.x,o.y+o.h],[o.x+o.w,o.y+o.h],[o.x+o.w/2,o.y+o.h*.55],[o.x,o.y+o.h*.55],[o.x+o.w,o.y+o.h*.55]]) {
            for (let a=0,b=V54.length-1;a<V54.length;b=a++) { const [xa,ya]=V54[a],[xb,yb]=V54[b]; const vx=xb-xa,vy=(yb-ya)*2,L2=vx*vx+vy*vy||1;
              const t=Math.max(0,Math.min(1,((_px109-xa)*vx+(_py109-ya)*2*vy)/L2)); _dTan109=Math.min(_dTan109,Math.hypot(_px109-(xa+vx*t),(_py109-(ya+(yb-ya)*t))*2)); } }
          if (!_do54 && o.w>=200 && d54<680 && _dTan109<120) continue; // dot109 cay lon tan giao dai tuong an bat ke mien cong/id
          // dot67 cay/bui trong hao/apron NGOAI tuong (bot31/36-40): bo ngoai hao
          // cach da giac ~500-650 iso nen nguong 460 khong toi; trong tuong giu 170
          // (khong xoa cay san trong), tuong do 460, tru hanh lang cong.
          let _trong67 = false;
          for (let a = 0, b = V54.length - 1; a < V54.length; b = a++) {
            const [xa, ya] = V54[a], [xb, yb] = V54[b];
            if ((ya > o.ay) !== (yb > o.ay) && o.ax < (xb - xa) * (o.ay - ya) / (yb - ya) + xa) _trong67 = !_trong67; }
          // dot81 cay LON (w>=200, tan rong ~250) trong thanh sat tuong 170..340: tan de
          // len mat tuong/than bi tuong nuot thanh cay moc xuyen tuong (bot12 i13 d223/244/325,
          // bot37 i5 d212 + i7 d313) - nang nguong trong thanh rieng cay lon len 340, bui nho
          // giu 170 (cay d357+ bot36/37 than trong co, tan chi cham chan tuong, giu nguyen).
          // Cay 3/5/12 chi loc phia TRONG: ngoai tuong chung dung bo hao tu nhien
          // (i3/i5 ngoai d434..664), khong ap nguong ngoai 700 cua dot67 cho chung.
          if (!_cong54 && d54 < (_do54 ? 460 : _trong67 ? (o.w >= 200 ? 430 : 170) : [3,5,12,8,9,11,14,15,16,65,75,83,134,145,164,168,176,177,188,189].includes(o.i) ? 0 : 700)) continue;
        }
        if ((o.i === 83 && Math.abs(o.ax - 15842) < 40 && Math.abs(o.ay - 11182) < 40) || (o.i === 145 && Math.abs(o.ax - 15658) < 40 && Math.abs(o.ay - 11264) < 40)) continue; // dot108 la lo mat tuong SE bot19: i83/i145 trong thanh d402/419 tan chong mat tuong than bi che
        // dot22: an rao/vat nho chan loi vao trang vien (khong dung tuong/cong goc)
        if (this.bk8Manors && o.w < 220) {
          let chan = false;
          for (const m of this.bk8Manors) {
            const ax = m.yard[0], ay = m.yard[1] * 2, bx = m.street[0], by = m.street[1] * 2;
            const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
            const tt = Math.max(0, Math.min(1, ((o.ax - ax) * dx + (o.ay * 2 - ay) * dy) / L2));
            if (Math.hypot(o.ax - (ax + dx * tt), o.ay * 2 - (ay + dy * tt)) < 78) { chan = true; break; } }
          if (chan) continue;
        }
        // dot85 can thap/lau-vom: kit thap Nam goc mui truoc lech dinh V2 (+38,+33),
        // lau cong Dong (i138/222/224) lech truc vom/cau ve Tay Bac ~130px. Dich vat
        // dich danh ve truc, khong doi art/bo cuc con lai.
        if ([473,476,485,486].includes(o.i) && o.ax > 14000 && o.ax < 14350 && o.ay > 12150 && o.ay < 12400)
          o = { ...o, x: o.x - 38, y: o.y + 3, ax: o.ax - 38, ay: o.ay + 3, bx: o.bx - 38, by: o.by + 3, key: o.key + 3 }; // dot86 ha thap Nam 36 ngang loi tuong bot22
        if ([138,222,224].includes(o.i) && o.ax > 15050 && o.ax < 15500 && o.ay > 11350 && o.ay < 11600)
          o = { ...o, x: o.x + 254, y: o.y + 127, ax: o.ax + 254, ay: o.ay + 127, bx: o.bx == null ? null : o.bx + 254, by: o.by == null ? null : o.by + 127, key: o.key + 127 }; // dot87 lau cong Dong dich them (+72,+36) doc truc vom/cau, live86 con lech Tay Bac bot43
        // dot101 BO dich mot phan kit cong Bac dot87 (-230,-115 chi 4/13 manh
        // 91/108/109/112): xe kit thanh seam doc + void chan vom bot42 (CV1/CV2
        // do mep phai o/112 khop seam). Kit Bac nguyen trang nhu cong Nam.
        // dot85 depth bot13: bo tan cay i49 o tren; cat mai nha gay vet cat ngang (sentinel85) nen khong cat.
        // dot100 kit cong goc (vom/lau/cua/bang) ve SAU tuong clone vai cong
        // (key+600 trong 800px tam cong): tuong clone idx2e9 tung de vai vom.
        // dot101 du id kit Bac 90-94/108-117 + Tay 171-175/211-220 (thieu
        // 91,92,112,114-117/213-216,219,220 bi tuong clone chen xe lop); id
        // moi CHI tai cong Bac/Tay (cung sprite o cong Nam +600 oan che diem
        // vao bot24 audit101), id cu giu moi cong, ban kinh 500 nhu dot100.
        if (([90,93,94,108,109,110,111,113,211,212,218,481,483,484,487,488,489,490,491,492,493].includes(o.i) &&
            [[19175,7598],[15289,11751],[12515,11408],[11829,8640]].some(([gx,gy]) => Math.hypot(o.ax-gx,(o.ay-gy)*2) < 500)) ||
            ([91,92,112,114,115,116,117,171,172,173,174,175,213,214,215,216,217,219,220].includes(o.i) &&
            [[19175,7598],[11829,8640]].some(([gx,gy]) => Math.hypot(o.ax-gx,(o.ay-gy)*2) < 500)))
          o = { ...o, key: o.key + 600 };
        out.push(o); }
    if (this.bk8Wall && this.oImgs) { // dot39 lap ho bang chuoi module goc A/B/C, D/E (stack sprite + dy nhu vi tri goc)
      const idx = (f) => this.oImgs.findIndex((I) => I.src.endsWith("/" + f));
      const idxCache = {};
      for (const sg of this.bk8Wall.segments) { if (sg.gap || sg.old || !sg.stack) continue;
        const top = sg.ay + Math.min(...sg.stack.map(([, dy]) => dy));
        // dot54: bot cu max(ay,by)+8 nho hon day sprite that (D ay+43, C ay+121) ->
        // segment bi cat/pop-in khi mep tren khung nam trong khoang do (audit44 A9).
        const bot = sg.ay + Math.max(...sg.stack.map(([f, dy]) => { const i = idxCache[f] ?? (idxCache[f] = idx(f));
          return dy + (i >= 0 ? this.oImgs[i].h : 0); })) + 8;
        if (sg.ax > vx + vw2 || sg.bx < vx || top > vy + vh2 || bot < vy) continue;
        sg.stack.forEach(([f, dy, dx50, sy68, sx68, flip100], si40) => { // dot68 sy68: thu ti le doc sprite mat sau D2; dot100 flip100 guong lau
          const i = idxCache[f] ?? (idxCache[f] = idx(f)); if (i < 0) return;
          out.push({ i, x: sg.ax + (dx50 || 0), y: sg.ay + dy, w: this.oImgs[i].w * (sx68 || 1), h: this.oImgs[i].h * (sy68 || 1),
            ax: sg.ax, ay: sg.ay, bx: sg.bx, by: sg.by, line: true, wall69: sg.dir, wallMod70: sg.mod, clip99: sg.clip99 || null, flip100: !!flip100, lau100: !!sg.lau100, tower100: !!sg.tower50, idx: 2e9 + si40, key: (sg.ay + sg.by) / 2 + (sg.lau100 ? 5000 : sg.tower50 ? 4000 : 0) - (sg.aux || sg.mod === "D2" ? 200 : 0) }); // dot100 lau segment rieng key cao nhat // dot99 hang sau aux/D2 ve truoc mat truoc nhu thu tu goc
        });
      }
    }
    if (this.bk8FillObjs && this.oImgs) { // dot22 nha/cay goc lap dat trong
      // dot81 nha fill an CA CUM, khong an tung manh: cum bot23 (13650,11150) 4/6 manh
      // neo tren duong bi dot32 an, con i449+i166 dung tro thanh 2 lat nha cat doc.
      // Gom manh house theo neo gan nhau (<700 iso = cung 1 cum dat, cac cum cach nhau
      // >3000), 1 manh neo tren duong thi an ca cum; 2 cum con lai (11600,9120 +
      // 17550,10020) ca 6 manh deu khong tren duong nen giu nguyen. Cay fill (house
      // false) van loc tung cay nhu cu. Chi tinh khi bk8OrigAt da co (mini tai xong,
      // game xoa _objCache luc do) roi cache, khong tinh som roi giu ket qua thieu.
      if (this.bk8OrigAt && !this._fillBad81) {
        const _bad81 = new Set(), _houses81 = this.bk8FillObjs.filter((m) => m.house), _seen81 = new Set();
        for (const m of _houses81) {
          if (_seen81.has(m)) continue;
          const _cum81 = [m]; _seen81.add(m);
          for (let a = 0; a < _cum81.length; a++) for (const n of _houses81)
            if (!_seen81.has(n) && Math.hypot(n.ax - _cum81[a].ax, (n.ay - _cum81[a].ay) * 2) < 700) { _seen81.add(n); _cum81.push(n); }
          if (_cum81.some((n) => { if (!(n.ax >= 0 && n.ay >= 0 && n.ax < 28032 && n.ay < 19584)) return false;
              const c = this.bk8OrigAt(n.ax, n.ay);
              return c && c[0] > 72 && c[0] - c[1] > 4 && c[1] - c[2] > 20; }))
            for (const n of _cum81) _bad81.add(n);
        }
        this._fillBad81 = _bad81;
      }
      for (const m of this.bk8FillObjs) {
        if (this._fillBad81 && this._fillBad81.has(m)) continue; // dot81 cum nha fill tren duong: an tron cum
        if (m.x > vx + vw2 || m.x + 340 < vx || m.y > vy + vh2 || m.y + 340 < vy) continue;
        if (this.bk8OrigAt && m.ax >= 0 && m.ay >= 0 && m.ax < 28032 && m.ay < 19584) { const _oc32 = this.bk8OrigAt(m.ax, m.ay);
          if (_oc32 && _oc32[0] > 72 && _oc32[0] - _oc32[1] > 4 && _oc32[1] - _oc32[2] > 20) continue; } // dot32 fillObjs cung ne duong
        if (!m.house && this.bk8Wall && this.bk8Wall.vertices) { let _d109=1e9; const _V109=this.bk8Wall.vertices;
          for (let a=0,b=_V109.length-1;a<_V109.length;b=a++) { const [xa,ya]=_V109[a],[xb,yb]=_V109[b]; const vx=xb-xa,vy=(yb-ya)*2,L2=vx*vx+vy*vy||1;
            const t=Math.max(0,Math.min(1,((m.ax-xa)*vx+(m.ay-ya)*2*vy)/L2)); _d109=Math.min(_d109,Math.hypot(m.ax-(xa+vx*t),(m.ay-(ya+(yb-ya)*t))*2)); }
          if (_d109<430) continue; } // dot109 cay fill cung luat tuong nhu cay goc (bypass live108)
        out.push({ i: m.i, x: m.x, y: m.y, w: this.oImgs[m.i].w, h: this.oImgs[m.i].h,
          ax: m.ax, ay: m.ay, bx: m.bx, by: m.by, line: m.bx != null, idx: 1e9, key: m.bx != null ? (m.ay + m.by) / 2 : m.ay }); }
    }
    // dot90 cay/sap de tuong live89: segment tuong key=(ay+by)/2, vat gan
    // mot dau segment co chan sau duong tuong tai x cua vat nhung key lon hon
    // key giua segment -> ve sau tuong. So key vat voi duong chan segment tai
    // dung x chan vat (nhu behind()), khong so diem giua.
    const _lineY90 = (o, x) => { const dx = o.bx - o.ax, t = dx ? Math.max(0, Math.min(1, (x - o.ax) / dx)) : .5;
      return o.ay + (o.by - o.ay) * t; };
    out.sort((a, b) => { let ka = a.key, kb = b.key;
      // dot100 thap/lau key +4000/+5000 khong bi _lineY90 xoa khi so vat diem
      // (vat tien canh tung de lau 3 goc live99); tuong thuong giu dot90.
      if (a.line && !b.line && !a.tower100 && !a.lau100) ka = _lineY90(a, b.ax);
      else if (b.line && !a.line && !b.tower100 && !b.lau100) kb = _lineY90(b, a.ax);
      return ka - kb || a.idx - b.idx; }); // dot23 trung khoa dung thu tu goc
    this._objCacheRect = { x: vx, y: vy, w: vw2, h: vh2 }; this._objCache = out; return out;
  }
  // e (người / quái, chân tại e.x, e.y) đứng sau vật o -> vẽ e trước, vật che lên. Vật điểm: so với điểm chân; vật đoạn thẳng (tường,
  // hàng rào, đá): so với điểm trên đoạn chân ở cùng x (ngoài 2 đầu đoạn thì lấy đầu gần nhất) — như cách xếp của client
  behind(e, o) {
    if (!o.line) return e.y < o.ay;
    const dx = o.bx - o.ax, t = dx ? Math.max(0, Math.min(1, (e.x - o.ax) / dx)) : 0.5;
    return e.y < o.ay + (o.by - o.ay) * t;
  }
  drawObj(ctx, o) {
    const I = this.oImgs[o.i];
    if (!I.im) { I.im = new Image(); I.im.src = I.src; }
    if (!(I.im.complete && I.im.naturalWidth)) return;
    // dot6 thành: sprite gốc có matte alpha thấp hình chữ nhật dưới cây/tượng (ảnh Huy gửi).
    // Khử matte 1 lần/vật khi bk8: cắt alpha <34, kéo cong alpha còn lại, làm trầm pixel sáng
    // bán trong suốt thành bóng mềm — hết ô alpha chữ nhật, giữ thân vật nguyên.
    // dot119 clean114 chi sprite tuong/cong/lift: kich hoat toan bo o dot118
    // doi moi object tu Image tho sang canvas getImageData (CPU-backed) +
    // matte cat bong oval lo co sang, FPS Bac 104->53-69 live118.
    // abl=cleanall ve hanh vi 118, abl=cleanoff tat clean ke ca tuong.
    if (!this._abl119) { this._abl119 = {}; try { for (const v of new URLSearchParams(location.search).getAll("abl")) for (let k of v.split(/[,+;|\s]+/)) { k = k.trim().toLowerCase().replace(/-/g, ""); if (k) this._abl119[k] = 1; } } catch {} }
    const _clean119 = this.bk8Safe && !this._abl119.cleanoff &&
      (this._abl119.cleanall || [77,78,79,80,81,82,84,85,86,87,88,89,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,138,170,171,172,173,174,213,214,215,216,219,220,473,476,481,482,483,484,485,486,487,488,489,490,491,492,493].includes(o.i));
    if (_clean119 && !I.clean114 && !I.clean114Fail) {
      try {
        const cv = document.createElement("canvas"); cv.width = I.im.naturalWidth; cv.height = I.im.naturalHeight;
        const g = cv.getContext("2d"); g.drawImage(I.im, 0, 0);
        const img = g.getImageData(0, 0, cv.width, cv.height), d = img.data;
        // dot105 co lift tinh 1 lan/sprite, het tao+quet mang includes moi pixel
        const _lift105 = [77,84,85,86,120,121,170,174].includes(o.i) ? [1.28,12]
          : [78,79,80,81,82,87,88,89,118,119,122,108,109,110,113,213,473,476].includes(o.i) ? [1.18,8]
          : o.i === 486 ? [1.30,10]
          : [111,112,115,116,117,138,171,172,173,214,215,216,219,220,482,483,488,489,493].includes(o.i) ? [1.22,8] : null;
        const _liftDen105 = [86,88,485].includes(o.i);
        const _tuongDen93 = [77,78,79,80,81,82,84,85,86,87,88,89,108,109,110,111,112,113,118,119,120,121,122,170,171,172,173,174,213,214,215,216,219,220,473,476,481,482,483,484,485,486,487,488,489,490,491,492,493].includes(o.i); // dot93 sprite tuong/thap/cong co hoc vom den
        let _bbx0 = cv.width, _bby0 = cv.height, _bbx1 = -1, _bby1 = -1;
        for (let k = 0; k < d.length; k += 4) {
          const a = d[k + 3];
          // dot88 mang chu nhat toi canh thang bot04/08/10/42: gamma dot87 keo
          // pixel sum<210 ve mau dich (118,106,82) nen tuong phan, mat bong
          // o/87+89+486 (94-97% opaque, lum 40-47) thanh quad nau xam phang.
          // Nang sang NHAN TINH giu van gach/bong: mat bong *1.30+10 (lum ve
          // ~63-71 ngang mat sang o/86+88+485 lum 68-71); mat sang chi nang
          // pixel rat toi sum<150 (long vom) *1.25+8; mat bong cong
          // Bac/Tay/Dong/Nam (lum 38-57, vom den bot22/cong) *1.22+8.
          // dot101 dong bo tong trong cung mat tuong (CV5: lift khac he so theo
          // sprite tao bac tong tai bien module, feather khong chua): mat truoc
          // 77,84,85,86,120,121,170,174 chung 1.28+12; mat sau/lan can
          // 78,79,80,81,82,87,88,89,118,119,122 chung 1.18+8.
          if (a > 240 && _lift105) {
            d[k] = Math.min(255, d[k] * _lift105[0] + _lift105[1]); d[k + 1] = Math.min(255, d[k + 1] * _lift105[0] + _lift105[1]); d[k + 2] = Math.min(255, d[k + 2] * _lift105[0] + _lift105[1]); }
          else if (a > 240 && _liftDen105 && d[k] + d[k + 1] + d[k + 2] < 150) {
            d[k] = Math.min(255, d[k] * 1.25 + 8); d[k + 1] = Math.min(255, d[k + 1] * 1.25 + 8); d[k + 2] = Math.min(255, d[k + 2] * 1.25 + 8); }
          // dot93 pixel gan den dac cua tuong (hoc vom/tam giac den bot03/10 live92):
          // keo ve tong da toi co grain tat dinh, giu bien thien goc, het den tuyet
          // doi phang ma khong thanh va sang. Chi sprite tuong, khong dung mai/nha/cay.
          if (_tuongDen93 && a > 240) { const _sum93 = d[k] + d[k + 1] + d[k + 2];
            if (_sum93 < 140) { const _f93 = _sum93 < 90 ? .60 : .60 * (140 - _sum93) / 50;
              const _gr93 = (((k * 2654435761) >>> 24) / 255 - .5) * 14;
              d[k] = d[k] * (1 - _f93) + (66 + _gr93) * _f93;
              d[k + 1] = d[k + 1] * (1 - _f93) + (58 + _gr93) * _f93;
              d[k + 2] = d[k + 2] * (1 - _f93) + (46 + _gr93) * _f93; } }
          // dot114 alpha lien tuc: dot113 vach a209->128 a210->210 + vach sat.25
          // thanh contour sac seam bong216/220; nay he so matte truot ve 1 khi a->255.
          if (a < 34) d[k + 3] = 0;
          else {
            const _mx114 = Math.max(d[k], d[k + 1], d[k + 2]), _mn114 = Math.min(d[k], d[k + 1], d[k + 2]);
            const lum = (d[k] + d[k + 1] + d[k + 2]) / 3, _sat114 = _mx114 ? (_mx114 - _mn114) / _mx114 : 0;
            const _ss114 = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
            let _m114 = 1 - .68 * _ss114((lum - 90) / 80);
            _m114 *= 1 - .4 * (1 - _ss114((_sat114 - .15) / .2)) * (1 - _ss114((lum - 90) / 60));
            const _a114 = Math.min(255, (a - 34) * 1.22) * _m114;
            const _s114 = _ss114((a - 180) / 75);
            d[k + 3] = Math.round(_a114 * (1 - _s114) + a * _s114);
          }
          if (d[k + 3] > 4) { const _px114 = (k >> 2) % cv.width, _py114 = (k >> 2) / cv.width | 0;
            if (_px114 < _bbx0) _bbx0 = _px114; if (_px114 > _bbx1) _bbx1 = _px114;
            if (_py114 < _bby0) _bby0 = _py114; if (_py114 > _bby1) _bby1 = _py114; }
        }
        g.putImageData(img, 0, 0); I.clean114 = cv;
        I._bb114 = _bbx1 >= 0 ? [_bbx0, _bby0, _bbx1 - _bbx0 + 1, _bby1 - _bby0 + 1] : null;
      } catch { I.clean114Fail = true; }
    }
    // dot100 khoi phuc feather mep dan dot98 (dot99 bo feather -> seam doc noi
    // module quay lai, CV1/CV2): dir+1 mep trai o/77,84,86; dir-1 mep phai
    // o/170,174,121,118,119,122; san alpha .8 mat truoc/.6 hang sau, cache 1
    // ban/anh. Khong khoi phuc clip/tone dot97/98 (offset da ve goc dot99).
    // dot101 feather TOAN stack (dot100 chi mat truoc 77,84,86, hang sau/aux
    // 78-82,85,87-89 seam nguyen): dir+1 mep trai moi sprite A/B/C+B2/C2,
    // dir-1 mep phai moi sprite D2/D/E; rong 64 mat truoc/40 hang sau, san
    // alpha .55/.45 (dot100 40/16 san .8/.6 chi pha 20%).
    const _f100 = o.wall69 === 1 && [77, 78, 79, 80, 81, 82, 84, 85, 86, 87, 88, 89].includes(o.i) ? "L"
      : o.wall69 === -1 && [170, 174, 121, 118, 119, 122].includes(o.i) ? "R" : null;
    if (_f100 && this.bk8Safe && !I["feather114" + _f100] && !I.feather100Fail) {
      try {
        const srcF = I.clean114 || I.im, cvF = document.createElement("canvas");
        cvF.width = srcF.width || I.im.naturalWidth; cvF.height = srcF.height || I.im.naturalHeight;
        const gF = cvF.getContext("2d"); gF.drawImage(srcF, 0, 0);
        const imgF = gF.getImageData(0, 0, cvF.width, cvF.height), dF = imgF.data;
        const _sau101 = [78, 79, 80, 81, 82, 88, 89, 118, 119, 122].includes(o.i);
        const F100 = _f100 === "R" ? (_sau101 ? 64 : 96) : (_sau101 ? 40 : 64); // dot102 dir-1 feather rong hon, san cao hon: san .55 cot mo lo nen sau thanh seam doc moi
        const san100 = _f100 === "R" ? (_sau101 ? .6 : .7) : (_sau101 ? .45 : .55);
        for (let y = 0; y < cvF.height; y++) for (let x = 0; x < cvF.width; x++) {
          // dot102 feather HAI mep dir-1 (seam slab Tay bot45 x849 nam trong long
          // module D sau mep feather E, chu ky chong sprite ~195px CV5 S1: feather
          // mot mep phai dot101 khong cham bien chong nay, gradient con 20,7).
          const tF = (_f100 === "L" ? x : Math.min(x, cvF.width - 1 - x)) / F100;
          if (tF >= 1) continue;
          const oF = (y * cvF.width + x) * 4;
          dF[oF + 3] = Math.round(dF[oF + 3] * (san100 + (1 - san100) * tF * tF * (3 - 2 * tF)));
        }
        gF.putImageData(imgF, 0, 0); I["feather114" + _f100] = cvF;
      } catch { I.feather100Fail = true; }
    }
    const _src100 = (_f100 && I["feather114" + _f100]) || (_clean119 ? I.clean114 : null) || I.im;
    // dot99: cat sprite tai khe cong (clip99) de vom cong mo, tuong lien toi vai cong.
    if (o.clip99 && o.x < o.clip99[1] && o.x + o.w > o.clip99[0]) {
      const src99 = _src100, sw99 = src99.width || I.im.naturalWidth, sh99 = src99.height || I.im.naturalHeight;
      const kx99 = sw99 / o.w;
      const parts99 = [[o.x, Math.min(o.x + o.w, o.clip99[0])], [Math.max(o.x, o.clip99[1]), o.x + o.w]];
      for (const [px0, px1] of parts99) {
        if (px1 - px0 < 1) continue;
        ctx.drawImage(src99, (px0 - o.x) * kx99, 0, (px1 - px0) * kx99, sh99, px0, o.y, px1 - px0, o.h);
      }
      // dot104 feather vai cong: ve lai dai 48px trong khe alpha giam dan thay
      // cat cung cot dung (tuong cut thang hang live103), vom van mo o tam khe
      // dot105 feather vai cong gradient MIN cache theo sprite+offset (2 draw
      // thay 12 dai alpha bac 8px dot104 = seam x849 + ton ve moi khung)
      I._clip105 = I._clip105 || new Map();
      const _feather105 = (x0, dir105) => {
        const w105 = Math.min(48, dir105 > 0 ? o.x + o.w - x0 : x0 - o.x);
        if (w105 < 1) return;
        const key105 = dir105 + ":" + Math.round((x0 - o.x) / 8) + ":" + Math.round(w105);
        let cv105 = I._clip105.get(key105);
        if (!cv105) { cv105 = document.createElement("canvas"); cv105.width = Math.ceil(w105); cv105.height = sh99;
          const g105 = cv105.getContext("2d");
          const sx105 = dir105 > 0 ? x0 : x0 - w105;
          g105.drawImage(src99, (sx105 - o.x) * kx99, 0, w105 * kx99, sh99, 0, 0, w105, sh99);
          g105.globalCompositeOperation = "destination-in";
          const gr105 = g105.createLinearGradient(dir105 > 0 ? 0 : w105, 0, dir105 > 0 ? w105 : 0, 0);
          gr105.addColorStop(0, "rgba(0,0,0,.96)"); gr105.addColorStop(1, "rgba(0,0,0,0)");
          g105.fillStyle = gr105; g105.fillRect(0, 0, w105, sh99);
          if (I._clip105.size > 64) I._clip105.clear();
          I._clip105.set(key105, cv105); }
        ctx.drawImage(cv105, dir105 > 0 ? x0 : x0 - w105, o.y, w105, o.h); };
      _feather105(o.clip99[0], 1); _feather105(o.clip99[1], -1);
      return;
    }
    if (o.flip100) { // dot100 guong ngang lau goc Dong/Tay quanh truc sprite, giu alpha/art goc
      ctx.save(); ctx.translate(2 * o.x + o.w, 0); ctx.scale(-1, 1);
      ctx.drawImage(_src100, o.x, o.y, o.w, o.h); ctx.restore(); return; }
    // dot114 cat alpha-bbox sprite sach: het blend vung trong suot quanh cay/vat
    const _bb114 = _src100 === I.clean114 ? I._bb114 : null;
    const _ve114 = () => { if (_bb114) { const _kx114 = o.w / I.im.naturalWidth, _ky114 = o.h / I.im.naturalHeight;
        ctx.drawImage(_src100, _bb114[0], _bb114[1], _bb114[2], _bb114[3], o.x + _bb114[0] * _kx114, o.y + _bb114[1] * _ky114, _bb114[2] * _kx114, _bb114[3] * _ky114); }
      else ctx.drawImage(_src100, o.x, o.y, o.w, o.h); };
    if (this._fade110 && this._fade110.has(o)) { ctx.save(); ctx.globalAlpha = .78; _ve114(); ctx.restore(); return; }
    _ve114();
  }

  // nền trong khung nhìn (cam = góc trên-trái, vw × vh px bản đồ)
  drawBg(ctx, cam, vw, vh) {
    if (!this.tiles) {
      const sx = Math.max(0, cam.x), sy = Math.max(0, cam.y), sw = Math.min(vw, this.w - sx), sh = Math.min(vh, this.h - sy);
      if (sw > 0 && sh > 0) ctx.drawImage(this.img, sx, sy, sw, sh, sx - cam.x, sy - cam.y, sw, sh);
      return;
    }
    const T = this.tiles, S = T.size, C = T.cache;
    const _tx0a = Math.floor(cam.x / S), _ty0a = Math.floor(cam.y / S), _tx1a = Math.floor((cam.x + vw) / S), _ty1a = Math.floor((cam.y + vh) / S);
    let _duTile110 = _tx0a >= 0 && _ty0a >= 0 && _tx1a < T.nx && _ty1a < T.ny;
    if (_duTile110) for (let ty = _ty0a; ty <= _ty1a && _duTile110; ty++) for (let tx = _tx0a; tx <= _tx1a; tx++) { const im = C.get(tx + "_" + ty); if (!im || !im.complete || !im.naturalWidth) { _duTile110 = false; break; } }
    if (!_duTile110) { ctx.fillStyle = "#5c6e4a"; ctx.fillRect(0, 0, vw, vh); } // dot110 tile du kin khung thi bo fill toan khung trung lap (overdraw); fallback khi o thieu/loi
    // dot31 bo mini underlay + lighten toan khung: lighten max() xoa van toi + dut mau duong +
    // blend full-screen tut FPS; tile den void duoc chunk procedural dac phu sau (drawGround).
    const tx0 = Math.floor(cam.x / S), ty0 = Math.floor(cam.y / S), tx1 = Math.floor((cam.x + vw) / S), ty1 = Math.floor((cam.y + vh) / S);
    const get = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= T.nx || ty >= T.ny) return null;
      const k = tx + "_" + ty; let im = C.get(k);
      if (im) C.delete(k); else { im = new Image(); im.src = T.base + T.dir + k + ".jpg"; } // ô chưa có file (ngoài bản đồ): lỗi tải -> bỏ qua
      C.set(k, im); // dùng gần đây nhất đứng cuối
      return im;
    };
    for (let ty = ty0 - 1; ty <= ty1 + 1; ty++) for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
      const im = get(tx, ty);
      if (im && tx >= tx0 && tx <= tx1 && ty >= ty0 && ty <= ty1 && im.complete && im.naturalWidth) {
        // dot114 crop tile giao viewport, het submit phan ngoai khung
        const _sx114 = Math.max(0, Math.round(cam.x) - tx * S), _sy114 = Math.max(0, Math.round(cam.y) - ty * S);
        const _sw114 = Math.min(S - _sx114, Math.round(cam.x) + vw - tx * S - _sx114);
        const _sh114 = Math.min(S - _sy114, Math.round(cam.y) + vh - ty * S - _sy114);
        if (_sw114 > 0 && _sh114 > 0) ctx.drawImage(im, _sx114, _sy114, _sw114, _sh114, tx * S + _sx114 - Math.round(cam.x), ty * S + _sy114 - Math.round(cam.y), _sw114, _sh114); }
    }
    // giữ vừa đủ ô quanh khung nhìn (+ vòng kề + 4 ô dư) — bộ nhớ theo cỡ màn hình (1024×768: ~20 ô × 2,25 MB đã giải)
    const keep = (tx1 - tx0 + 3) * (ty1 - ty0 + 3) + 4;
    while (C.size > keep) C.delete(C.keys().next().value);
  }

  // dot115 tile bg goc cho o merged: dung chung cache/LRU voi drawBg, cham/tao tile
  // nhu get() cu de preload khong chet khi o hit bo drawBg. Tra Image khi da tai
  // xong, "X" ngoai rect goc (bake fill), null khi dang tai/loi (o merged miss).
  bgTile115(tx, ty) {
    if (!this.tiles) return "X";
    const T = this.tiles, C = T.cache;
    if (tx < 0 || ty < 0 || tx >= T.nx || ty >= T.ny) return "X";
    const k = tx + "_" + ty;
    let im = C.get(k);
    if (im) C.delete(k);
    else { im = new Image(); im.src = T.base + T.dir + k + ".jpg"; }
    C.set(k, im);
    while (C.size > 48) C.delete(C.keys().next().value);
    return im.complete && im.naturalWidth ? im : null;
  }

  // dot115 ve bg goc dung rect the gioi (o merged miss): fill olive day rect roi
  // tile crop 1:1 de len, giong thu tu drawBg cu (fill chi lo o tile thieu/mep).
  drawBgRect115(ctx, x, y, w, h) {
    ctx.fillStyle = "#5c6e4a";
    ctx.fillRect(x, y, w, h);
    if (!this.tiles) return;
    const S = this.tiles.size;
    const tx0 = Math.floor(x / S), ty0 = Math.floor(y / S);
    const tx1 = Math.floor((x + w - 1) / S), ty1 = Math.floor((y + h - 1) / S);
    const sm115 = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const im = this.bgTile115(tx, ty);
      if (!im || im === "X") continue;
      const sx = Math.max(0, x - tx * S), sy = Math.max(0, y - ty * S);
      const sw = Math.min(S - sx, x + w - tx * S - sx, im.naturalWidth - sx);
      const sh = Math.min(S - sy, y + h - ty * S - sy, im.naturalHeight - sy);
      if (sw > 0 && sh > 0) ctx.drawImage(im, sx, sy, sw, sh, tx * S + sx, ty * S + sy, sw, sh);
    }
    ctx.imageSmoothingEnabled = sm115;
  }

  cellOf(x, y) {
    const cx = Math.floor((x - this.ox) / this.cw), cy = Math.floor((y - this.oy) / this.ch);
    return cx < 0 || cy < 0 || cx >= this.gw || cy >= this.gh ? -1 : cy * this.gw + cx;
  }
  // (x, y) trong khu an toàn của thôn / thành; bản đồ không khai khu an toàn: false (cả bản đồ đánh được như cũ)
  an(x, y) { const i = this.cellOf(x, y); if (i < 0) return false;
    if (this.bk8Safe) { if (this.bk8Safe[i] === 1) return true;
      const V = this.bk8Wall && this.bk8Wall.vertices; // dot36 trong da giac tuong bao = an toan (luoi safe chi 28% bbox, di xuyen nha spam vao/roi)
      if (V && V.length >= 3) { let inside = false;
        for (let a = 0, b = V.length - 1; a < V.length; b = a++) {
          const [xa, ya] = V[a], [xb, yb] = V[b];
          if ((ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa) inside = !inside; }
        if (inside) return true; }
      return false; }
    return !!this.anBits && ((this.anBits[i >> 3] >> (i & 7)) & 1) === 1; }
  // số vùng đi được của điểm (x, y) — 2 điểm khác số = không đi bộ tới nhau được (vd 2 bờ Phong Lăng Độ); -1 nếu ô chặn / ngoài bản đồ
  vung(x, y) { return this.walkable(x, y) ? 0 : -1; } // dot33 khong vat can: moi diem cung mot vung
  center(i) { return [this.ox + ((i % this.gw) + 0.5) * this.cw, this.oy + (((i / this.gw) | 0) + 0.5) * this.ch]; }

  walkable(x, y) { // dot33 Huy: tat ca map khong vat can (chi giu hinh), di xuyen tuong/nha/nuoc
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    if (this.freeCam) return true; // Bien Kinh mo rong/vung vo tan
    return x >= 0 && y >= 0 && x <= this.w && y <= this.h;
  }

  // khinh công bay qua được điểm (x, y): ô đi được hoặc vật cản loại nhảy (engine KNpc::NewJump chỉ dừng ở vật cản thường / bay)
  nhayQua(x, y) { return this.walkable(x, y); // dot33 khong vat can
    if (!this.grid) return this.walkable(x, y);
    if (this.walkable(x, y)) return true;
    if (!this.nhayBits) return false;
    // ô nhảy của map gốc: chỉ trong biên gốc (lưới mở rộng đã đổi gốc tọa độ)
    const gw0 = this.origGw || this.gw, gh0 = this.origGh || this.gh;
    const cx = Math.floor(x / this.cw), cy = Math.floor(y / this.ch);
    if (cx < 0 || cy < 0 || cx >= gw0 || cy >= gh0) return false;
    const i = cy * gw0 + cx;
    return ((this.nhayBits[i >> 3] >> (i & 7)) & 1) === 1;
  }

  // Đường thẳng a -> b có đi được không: duyệt ĐÚNG mọi ô đoạn thẳng đi qua (Amanatides–Woo); đi chéo qua đúng góc ô thì 2 ô kề
  // cũng phải đi được (cùng luật với tìm đường). Trước đây chỉ lấy mẫu từng nửa ô nên có đoạn cắt qua góc vật cản -> nhân vật
  // chạy tới góc thì bị chặn, bỏ đường, tìm lại đúng đường cũ -> đứng khựng (tools/verify/stuck-check.js bắt được ở 12 / 20 bãi).
  clear(ax, ay, bx, by) { return this.walkable(ax, ay) && this.walkable(bx, by); // dot33 khong vat can
    if (!this.grid) return this.walkable(ax, ay) && this.walkable(bx, by);
    if (this.frontierWalk && (this.cellOf(ax, ay) < 0 || this.cellOf(bx, by) < 0)) {
      const d = ldist(ax, ay, bx, by), steps = Math.max(1, Math.ceil(d / 12));
      for (let s = 0; s <= steps; s++) { const t = s / steps;
        if (!this.walkable(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; }
      return true;
    }
    const W = this.gw, H = this.gh, g = this.grid, cw = this.cw, ch = this.ch;
    const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && g[y * W + x] === 1;
    let x = Math.floor((ax - this.ox) / cw), y = Math.floor((ay - this.oy) / ch);
    const x1 = Math.floor((bx - this.ox) / cw), y1 = Math.floor((by - this.oy) / ch), dx = bx - ax, dy = by - ay, sx = Math.sign(dx), sy = Math.sign(dy);
    if (!ok(x, y) || !ok(x1, y1)) return false;
    const tdx = dx ? Math.abs(cw / dx) : Infinity, tdy = dy ? Math.abs(ch / dy) : Infinity;
    let tx = dx ? (sx > 0 ? this.ox + (x + 1) * cw - ax : ax - (this.ox + x * cw)) / Math.abs(dx) : Infinity;
    let ty = dy ? (sy > 0 ? this.oy + (y + 1) * ch - ay : ay - (this.oy + y * ch)) / Math.abs(dy) : Infinity;
    for (let guard = W + H + 4; (x !== x1 || y !== y1) && guard > 0; guard--) {
      if (Math.abs(tx - ty) < 1e-9) { // qua đúng góc ô
        if (!ok(x + sx, y) || !ok(x, y + sy)) return false;
        x += sx; y += sy; tx += tdx; ty += tdy;
      } else if (tx < ty) { x += sx; tx += tdx; } else { y += sy; ty += tdy; }
      if (!ok(x, y)) return false;
    }
    return true;
  }

  // Ô đi được gần (x, y) nhất (tìm loang tối đa r ô)
  nearestCell(x, y, r = 12) {
    let i = this.cellOf(x, y);
    if (i >= 0 && this.grid[i]) return i;
    const cx = Math.floor((x - this.ox) / this.cw), cy = Math.floor((y - this.oy) / this.ch);
    let best = -1, bd = Infinity;
    for (let dy = -r * 2; dy <= r * 2; dy++) for (let dx = -r; dx <= r; dx++) {
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= this.gw || Y >= this.gh || !this.grid[Y * this.gw + X]) continue;
      const d = Math.hypot(dx * this.cw, dy * this.ch * 2);
      if (d < bd) { bd = d; best = Y * this.gw + X; }
    }
    return best;
  }

  // A* trên lưới (chi phí theo logic: ô vuông cw × 2ch), rồi rút gọn điểm bằng clear(). Trả về [[x,y], …] (không gồm điểm đầu)
  // hoặc null nếu không tới được. maxNodes giới hạn công sức cho quái. nang > 1: A* nặng heuristic (đường có thể dài hơn chút, mở ít nút hơn nhiều — bấm NPC
  // ở xa: World.clickNpc tìm lại khi lần thường hết ngân sách)
  path(ax, ay, bx, by, maxNodes = 20000, nang = 1) {
    return [[bx, by]]; // dot33 khong vat can: di thang moi map
    if (!this.grid) return [[bx, by]];
    if (this.frontierPath && (this.cellOf(ax, ay) < 0 || this.cellOf(bx, by) < 0))
      return this.frontierPath(ax, ay, bx, by);
    if (this.clear(ax, ay, bx, by)) return [[bx, by]];
    const s = this.nearestCell(ax, ay), t = this.nearestCell(bx, by);
    if (s < 0 || t < 0) return null;
    // khác vùng liền (đảo, hậu doanh Tống Kim chỉ nối bằng bẫy dịch chuyển…): không bao giờ tới được — trả null ngay, khỏi tìm hết ngân sách (dựng lưới giữ nguyên cả
    // vùng liền: comp đúng với _nb trên lưới). Soát 13/11: Trợ Thủ "Theo sau" người đang ở hậu doanh -> walkTo tìm lại 150000 nút mỗi bước
    if (this.comp && this.comp[s] !== this.comp[t]) return null;
    const W = this.gw, n = W * this.gh, CW = this.cw, CH = this.ch * 2;
    // mảng nháp dùng lại giữa các lần tìm (Tống Kim bãi thử anh 05/11: 40–80 bot tìm đường — bản trước mỗi lần cấp mới 3 mảng cỡ cả lưới, bản đồ
    // Ba Lăng ~3 MB / lần, Biện Kinh ~17 MB / lần -> dọn rác liên tục, giật). Ô chỉ có giá trị khi dấu = lượt hiện tại (gen): không phải xóa cả lưới
    const S = (n <= A_GIU || this.bk8Safe) ? (this._aStar && this._aStar.n === n ? this._aStar : (this._aStar = { n, g: new Float32Array(n), from: new Int32Array(n), dau: new Uint32Array(n), gen: 0 }))
      : { n, g: new Float32Array(n), from: new Int32Array(n), dau: new Uint32Array(n), gen: 0 };
    if (++S.gen >= 0x7ffffff0) { S.dau.fill(0); S.gen = 1; }
    const gen = S.gen * 2, g = S.g, from = S.from, dau = S.dau; // dau[i] = gen: đã thấy (g / from đúng), gen + 1: đã đóng
    const gOf = (i) => ((dau[i] | 1) === (gen | 1) ? g[i] : Infinity);
    const tx = t % W, ty = (t / W) | 0;
    const hh = (i) => Math.hypot(((i % W) - tx) * CW, (((i / W) | 0) - ty) * CH);
    const heap = new Heap();
    dau[s] = gen; g[s] = 0; from[s] = -1; heap.push(s, nang * hh(s));
    let seen = 0;
    while (heap.size) {
      const i = heap.pop();
      if (i === t) break;
      if (dau[i] === gen + 1) continue;
      dau[i] = gen + 1;
      if (++seen > maxNodes) return null;
      const x = i % W, y = (i / W) | 0, gi = g[i];
      for (const k of this._nb(i)) {
        const c = gi + Math.hypot(((k % W) - x) * CW, (((k / W) | 0) - y) * CH);
        if (c < gOf(k)) { if (dau[k] !== gen + 1) dau[k] = gen; g[k] = c; from[k] = i; heap.push(k, c + nang * hh(k)); } // nút đã đóng giữ dấu đóng (như bản cũ: closed riêng)
      }
    }
    const thay = (i) => (dau[i] | 1) === (gen | 1);
    if (s !== t && (!thay(t) || from[t] < 0)) return null;
    const cells = [];
    for (let i = t; i !== s && i >= 0; i = thay(i) ? from[i] : -1) cells.push(i);
    cells.reverse();
    const pts = cells.map((i) => this.center(i));
    if (pts.length) pts[pts.length - 1] = this.walkable(bx, by) ? [bx, by] : pts[pts.length - 1];
    // dot28: diem dau bi chan / snap sang o khac phia tuong thi nut dau tien phai la tam o bat dau
    // (rut gon cu phat nut khong di thang duoc -> nhan vat ket im o goc dong nam thanh)
    if (!this.walkable(ax, ay) || (pts.length && !this.clear(ax, ay, pts[0][0], pts[0][1]))) pts.unshift(this.center(s));
    // rút gọn: từ điểm hiện tại nhảy tới điểm xa nhất còn đi thẳng được
    const out = [];
    let cx = ax, cy = ay, k = 0;
    while (k < pts.length) {
      let lo = k, hi = Math.min(pts.length - 1, k + 500);
      while (lo < hi) { const mid = (lo + hi + 1) >> 1;
        if (this.clear(cx, cy, pts[mid][0], pts[mid][1])) lo = mid; else hi = mid - 1; }
      let j = lo;
      while (j > k && !this.clear(cx, cy, pts[j][0], pts[j][1])) j--;
      out.push(pts[j]); [cx, cy] = pts[j]; k = j + 1;
    }
    return out;
  }

  // Điểm đi được ngẫu nhiên; avoid(x, y) trả true thì bỏ (vd quá gần người chơi / quái khác)
  randomSpot(rand, avoid, tries = 200) {
    for (let k = 0; k < tries; k++) {
      let x, y;
      if (this.origCells) { const i = this.origCells[Math.floor(rand() * this.origCells.length)];
        x = ((i % this.origGw) + .5) * this.cw; y = (((i / this.origGw) | 0) + .5) * this.ch; }
      else if (this.grid) { [x, y] = this.center(this.cells[Math.floor(rand() * this.cells.length)]); }
      else { x = 150 + rand() * (this.w - 300); y = 150 + rand() * (this.h - 300); }
      if (!avoid || !avoid(x, y)) return [x, y];
    }
    return null;
  }
}

// Hàng đợi ưu tiên nhỏ nhất (đống nhị phân) cho A*
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, pri) {
    const K = this.k, V = this.v; let i = K.length; K.push(key); V.push(pri);
    while (i > 0) { const p = (i - 1) >> 1; if (V[p] <= V[i]) break; [K[p], K[i]] = [K[i], K[p]]; [V[p], V[i]] = [V[i], V[p]]; i = p; }
  }
  pop() {
    const K = this.k, V = this.v, top = K[0], lk = K.pop(), lv = V.pop();
    if (K.length) {
      K[0] = lk; V[0] = lv; let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1; let m = i;
        if (l < K.length && V[l] < V[m]) m = l;
        if (r < K.length && V[r] < V[m]) m = r;
        if (m === i) break;
        [K[m], K[i]] = [K[i], K[m]]; [V[m], V[i]] = [V[i], V[m]]; i = m;
      }
    }
    return top;
  }
}
