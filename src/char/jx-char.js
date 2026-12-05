// Vẽ nhân vật bằng hình GỐC của client Võ Lâm 1 PC (assets/jxchar/). Định dạng kho + quy tắc + bằng chứng: assets/jxchar/README.md
//
//   const jx = await JxChar.load("assets/jxchar/");
//   const look = jx.look({ sex: "m", helm: 3, armor: 5, weapon: 12, horse: 0, mantle: 0 });
//   await jx.ensure(look, "FightStand");
//   jx.draw(ctx, look, { act: "FightStand", dir: 3, t: 0.4, x: 300, y: 260, scale: 1 });
//
// - id kiểu dáng = số hàng trong bảng client (tính từ 1), trùng id bộ A / B của assets/char/item-looks.json. 0 = không có
//   (ngựa, áo choàng). Mũ -> đầu + tóc; áo -> vai + thân + 2 tay; vũ khí -> 2 vũ khí (+ hiệu ứng); ngựa -> 3 phần ngựa (+ hiệu ứng).
// - Động tác: 14 tên logic của engine (FightStand, NormalStand1, NormalStand2, FightWalk, NormalWalk, FightRun, NormalRun, Wound,
//   Die, Attack1, Attack2, Magic, SitDown, JunpFly — chữ "Junp" ghi sai y như client, nhận cả "JumpFly") được đổi sang tên động tác
//   thật theo bảng ghép của HÀNG vũ khí (đi bộ / cưỡi ngựa). Truyền thẳng tên thật (vd "MeleeWCut") cũng được.
// - Hướng 0..7 theo src/dir.js (0 = nam, theo chiều kim đồng hồ). Khung hướng h = h × (số khung mỗi hướng) + k.
// - Thứ tự vẽ: dòng Line (mốc = số khung trên cả file thân) > Dir của động tác > [DEFAULT]. Bóng vẽ đầu tiên. Hiệu ứng vũ khí /
//   ngựa vẽ ngay sau bộ phận gốc, kiểu CỘNG SÁNG ("lighter"): file hiệu ứng là ảnh tối trên nền đen đục (đen = không thêm sáng);
//   hiệu ứng vũ khí nhuộm theo cột ChangeColor của bảng (màu điểm × màu nhuộm / 255).
// - Nhịp: client ghi nhịp 1 cho hầu hết động tác nhân vật (tốc độ do logic game quyết). Mặc định 1 khung mỗi vòng engine
//   (TICK_MS = 1000/18 ms); game muốn khác thì truyền opt.ms (ms / khung) hoặc opt.duration (giây / lượt) hoặc opt.frame.

import { decodeSpr, buildAtlas, anhLoc, TICK_MS } from "../jx/spr.js";
import { layTep, banThuMuc } from "../tai-tep.js"; // tải có hạn "khựng 15 giây thì bỏ" (anh 28/10 — thanh tải kẹt)

const RETRY_MS = 2000;
// CHAN2: trần cache thân — 6.000.000 điểm ảnh (~24 MB RGBA), 1 mục tối đa 1.000.000, nướng tối đa 32/khung.
// F1-v2: trần mục 96 -> 384. Đo v1 (Biện Kinh, 130 thực thể): cache luôn đầy 96,
// mọi lần nướng đều đuổi 1 mục (bake == evict, ~2.400–2.800/cửa sổ 60s), hit-rate
// chỉ ~7%, trong khi chỉ dùng 8–10% trần điểm ảnh (~0,5–0,6M/6M px). Trần điểm
// ảnh vẫn là giới hạn bộ nhớ thật; 384 mục ~2,5M px vẫn dưới trần đó.
const POSE_MAX_ENTRIES = 384, POSE_MAX_PX = 6000000, POSE_MAX_ENTRY_PX = 1000000, POSE_BAKE_PER_FRAME = 32;
const POSE_BAKE_RESET_MS = 100; // cua so dat lai ngan sach nuong theo thoi gian (du phong khi beginFrame lau khong chay — F1: co dieu kien, xem _poseTryCache)
// F1 (03/12/2026, sua co che GOP-3B-FIX2): art SPR co alpha mem khap noi — tham do
// trong game (Biem Kinh, 130 thuc the): 274/274 rect nguon co pixel ban-trong
// (alpha theo buoc 16), 452/452 lan nuong bi quet nhi-phan alpha vut, hit-rate 0%.
// Quet nhi-phan da bien cache thanh chi phi rong thuan tuy. Replay 80 pose that
// (nuong roi dan len nen duc, alpha=1, ti le nguyen): lech toi da 2/255, chi
// 0,043% kenh mau, toan pixel ria AA, khong lech hinh hoc, khong mat chi tiet —
// muc lech nay khong nhin thay duoc, nen F1 BO quet nhi-phan. GIU NGUYEN moi cong
// an toan DPR-2: chi cache khi alpha==1, transform khung la ti le nguyen khong
// xoay/xien, luoi neo nguyen/.5, KHONG nuong phan lighter, kiem fx-safety truoc
// khi luu. Pose alpha<1 hoac ti le le van ve truc tiep nhu cu.
const LOGICAL_ALIAS = { JumpFly: "JunpFly" };
const GROUP_OF = { head: "helm", hair: "helm", shoulder: "armor", body: "armor", lhand: "armor", rhand: "armor", lweapon: "weapon", rweapon: "weapon", horsef: "horse", horsem: "horse", horseb: "horse", mantle: "mantle" };
const LOOP = /Stand|Walk|Run/;
// Kiểu dáng khi KHÔNG mang đồ (nhân vật mới tạo): mũ #19 (Bố Cân), áo #19 (Áo vải thô), tay không (#1 "空手"). Bằng chứng:
// client settings/item/helmres.txt, armorres.txt dòng 1 -> bộ phận 20 (= kiểu #19, vì số bộ phận = số thường + 1),
// meleeres.txt dòng 1 -> 2 (= #1 tay không) — dòng 1 không ứng với món nào (món hàng r ở dòng r + 1); bản 2 js/jxparts.js
// JXLOOK.none = { armor: 19, helm: 19, weapon: 1 }. Mũ / áo #1 là đồ Thiếu Lâm (Sa Di Giới Cô, Sa Di phục) — không phải mặc định.
export const NONE = { helm: 19, armor: 19, weapon: 1 };
// Lễ phục (anh 15/11 — Phi Phong bị đè lên áo có sẵn tà áo): áo kiểu 43–46 là hình liền cả bộ (躯体 ma_lf_00..03 / fm_lf_00..03, không vai / tay
// riêng — Kinh Thiên giáp vẽ sẵn áo choàng đỏ, các bộ khác là áo dài lễ phục) -> không vẽ áo choàng (披风) lên. GIỐNG may-chu/do.js LE_PHUC.
export const LE_PHUC = new Set([43, 44, 45, 46]);

export class JxChar {
  static async load(base) {
    base = base.endsWith("/") ? base : base + "/";
    // Khóa như npc.json (Giai đoạn 1, mục 1; phương án 2): ?v= theo phiên bản thư mục khi có bảng + no-cache.
    const v = await banThuMuc(base).catch(() => null);
    const r = await fetch(base + "jxchar.json" + (v ? "?v=" + encodeURIComponent(v) : ""), { cache: "no-cache" });
    if (!r.ok) throw new Error(`Không đọc được ${base}jxchar.json (${r.status})`);
    const meta = await r.json();
    if (meta.format !== "vl-jxchar-pack" || meta.version !== 2) throw new Error("jxchar.json không đúng định dạng vl-jxchar-pack v2");
    return new JxChar(base, meta);
  }

  constructor(base, meta) {
    this.base = base;
    this.meta = meta;
    this.codePart = Object.fromEntries(Object.entries(meta.parts).map(([p, v]) => [v.code, p]));
    this.fxOf = {};
    for (const [fx, v] of Object.entries(meta.fx)) (this.fxOf[v.of] = this.fxOf[v.of] || []).push(fx);
    this._sheets = new Map(); // chỉ số file -> { canvas, rects }
    this._load = new Map();   // chỉ số file -> { p, failed }
    this._tint = new Map();   // "file|màu" -> tấm hiệu ứng đã nhuộm
    this._poseCache = new Map(); // CHAN2: key pose -> ảnh thân đã nướng (chỉ source-over)
    this._posePx = 0;
    this._bakeBudget = POSE_BAKE_PER_FRAME;
    this._bakeFrameT = 0;
    this._bakeResetT = 0; // F1: moc dat lai ngan sach theo thoi gian gan nhat
    this._poseOps = []; this._poseOpsN = 0; // bộ đệm thao tác tái dùng, tránh cấp phát mỗi lần draw()
    this._poseStat = { hit: 0, miss: 0, bake: 0, bakeFail: 0, unsafe: 0, evict: 0, noCache: 0, noGrid: 0, noScale: 0, noAlpha: 0, orderFn: 0, pending: 0, budget: 0 };
    this._poseScaleOK = false; this._poseScale = 1; // CHAN2: chua beginFrame thi khong cache (an toan khi chua biet transform)
    this._poseGridOK = this._poseGridOKTinh();
    this._poseFxFrac = Math.abs(this.meta.anchor[0] % 1);
    this._poseFyFrac = Math.abs(this.meta.anchor[1] % 1);
  }

  // ---------- kiểu dáng ----------
  // req: { sex: "m" | "f", helm, armor, weapon, horse, mantle }; nhóm bỏ trống / 0 = không mang món đó (kiểu NONE).
  // Bộ phận không có hàng trong kho thì không vẽ (ghi vào notes).
  look(req) {
    const sex = req.sex === "f" ? "f" : "m", S = this.meta.sex[sex];
    const ids = { helm: req.helm || NONE.helm, armor: req.armor || NONE.armor, weapon: req.weapon || NONE.weapon, horse: req.horse || 0, mantle: req.mantle || 0 };
    if (LE_PHUC.has(ids.armor)) ids.mantle = 0; // lễ phục: không khoác áo choàng (anh 15/11)
    const parts = {}, notes = [];
    const add = (part, id) => {
      if (!id) return;
      if ((S.rows[part] || {})[id]) parts[part] = id;
      else if (((S.skipped || {})[part] || []).includes(id)) notes.push(`${part} #${id} (${S.names[part][id]}): client có hình nhưng không đóng gói — không món đồ nào (của client hay dữ liệu game) dùng kiểu này (đóng gói --all để có)`);
      // vai / tóc / vũ khí trái / hiệu ứng không có là bình thường (phần lớn kiểu dáng không có) -> không ghi chú
      else if ((S.names[part] || [])[id] && !/Fx$|^(shoulder|hair|lweapon)$/.test(part)) notes.push(`${part} #${id} (${S.names[part][id]}): client không có file nào`);
    };
    for (const [part, g] of Object.entries(GROUP_OF)) add(part, ids[g]);
    for (const [fx, v] of Object.entries(this.meta.fx)) add(fx, ids[GROUP_OF[v.of]]);
    // cưỡi ngựa khi có ít nhất 1 phần ngựa (nữ ngựa #18: client không có file phần giữa nhưng có phần trước / sau)
    const riding = !!(parts.horsef || parts.horsem || parts.horseb);
    return { sex, ids, parts, riding, notes, key: `${sex}|${JSON.stringify(parts)}` };
  }

  // ---------- động tác ----------
  logicalNames(sex = "m") { return this.meta.sex[sex].assoc.logical; }
  // Tên động tác thật (chỉ số trong meta.acts) cho 1 tên logic hoặc tên thật; -1 nếu vũ khí / trạng thái này không có động tác đó
  actIndex(look, want) {
    const A = this.meta.sex[look.sex].assoc;
    const j = A.logical.indexOf(LOGICAL_ALIAS[want] || want);
    if (j >= 0) {
      const tbl = look.riding ? A.ride : A.walk;
      const row = tbl[look.ids.weapon - 1] || tbl[0];
      return row[j];
    }
    return this.meta.acts.indexOf(want);
  }
  actName(look, want) { const ai = this.actIndex(look, want); return ai >= 0 ? this.meta.acts[ai] : null; }

  // ---------- file ----------
  file(fi) { return fi ? this.meta.files[fi - 1] : null; }
  fileUrl(fi) { return this.base + this.meta.prefix + this.meta.files[fi - 1][0] + ".spr"; }
  partFile(look, part, ai) { const id = look.parts[part]; return id ? ((this.meta.sex[look.sex].rows[part] || {})[id] || [])[ai] || 0 : 0; }
  shadowFile(look, ai) { return this.meta.sex[look.sex].shadow[ai] || 0; }
  // Bộ phận chuẩn quyết định số khung của động tác: thân, không có thì ngựa giữa, không có nữa thì bộ phận đầu tiên có file
  mainPart(look, ai) {
    for (const p of ["body", "horsem", ...Object.keys(this.meta.parts)]) if (this.partFile(look, p, ai)) return p;
    return null;
  }
  // Mọi file cần để vẽ 1 động tác
  filesFor(look, ai) {
    const out = new Set();
    for (const part of Object.keys(look.parts)) { const fi = this.partFile(look, part, ai); if (fi) out.add(fi); }
    const sh = this.shadowFile(look, ai); if (sh) out.add(sh);
    return [...out];
  }

  // ---------- tải ----------
  _sheet(fi) {
    const c = this._load.get(fi);
    if (c && (!c.failed || performance.now() - c.failed < RETRY_MS)) return c.p;
    const e = { p: null, failed: 0 };
    e.p = layTep(this.fileUrl(fi))
      .then((ab) => { const s = buildAtlas(decodeSpr(ab), this.file(fi)[3]); this._sheets.set(fi, s); return s; })
      .catch(() => { e.failed = performance.now(); return null; });
    this._load.set(fi, e);
    return e.p;
  }
  async ensure(look, want) {
    const ai = this.actIndex(look, want);
    if (ai < 0) return false;
    const r = await Promise.all(this.filesFor(look, ai).map((fi) => this._sheet(fi)));
    return r.every(Boolean);
  }

  // ---------- khung + thứ tự ----------
  // Số khung mỗi hướng của động tác (theo bộ phận chuẩn)
  frameCount(look, want) { const ai = this.actIndex(look, want), p = ai >= 0 && this.mainPart(look, ai); return p ? this.file(this.partFile(look, p, ai))[3] : 0; }
  loops(name) { return LOOP.test(name); }
  // Khung k (0..n-1) tại thời điểm t giây. ms = ms mỗi khung (mặc định 1 vòng engine); duration (giây / lượt) thì chia đều.
  frameAt(n, name, t, ms, duration) {
    if (!n) return 0;
    const step = duration > 0 ? (duration * 1000) / n : Math.max(ms || TICK_MS, 1);
    const j = Math.floor(((t || 0) * 1000) / step);
    return this.loops(name) ? ((j % n) + n) % n : Math.max(0, Math.min(j, n - 1));
  }
  // Hàng (hướng trong file) cho hướng 0..7
  row(F, dir) { const ud = F[2]; return ud >= 8 ? dir * (ud / 8) : Math.floor((dir * ud) / 8); }
  // Khung của 1 file khi bộ phận chuẩn ở khung k / n. Cùng số khung -> k. File 1 hướng / hiệu ứng có số khung khác -> vòng riêng.
  // Còn lại (vài file khác số khung thân, xem README) -> chia tỉ lệ.
  partFrame(F, dir, k, n, t, own) {
    const per = F[3];
    let kk;
    if (per === n) kk = k;
    else if (own) kk = t == null ? k % per : Math.floor((t * 1000) / TICK_MS) % per;
    else kk = Math.min(per - 1, Math.floor((k * per) / n));
    return this.row(F, dir) * per + kk;
  }
  // Thứ tự vẽ (mã bộ phận) cho động tác ai, hướng dir, khung trên cả file thân g
  order(sex, ai, dir, g) {
    const O = this.meta.sex[sex].order, a = O.act[ai];
    return (a && a.line && a.line[g]) || (a && a.dir && a.dir[dir]) || O.def[dir];
  }
  // Màu nhuộm hiệu ứng (cột ChangeColor, 0xRRGGBB) hoặc null (vẽ nguyên màu)
  fxColor(look, fx) { const c = ((this.meta.sex[look.sex].fxColor || {})[fx] || {})[look.parts[fx]]; return c == null ? null : c; }
  // Bản nhuộm màu của tấm hiệu ứng: màu điểm × màu nhuộm / 255 (giữ alpha). Nhớ đệm theo file + màu.
  _tinted(fi, S, color) {
    const key = fi + "|" + color;
    let c = this._tint.get(key);
    if (c) return c;
    const W = S.canvas.width, H = S.canvas.height;
    c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H });
    const g = c.getContext("2d");
    g.drawImage(S.canvas, 0, 0);
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "#" + color.toString(16).padStart(6, "0");
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(S.canvas, 0, 0);
    this._tint.set(key, c);
    return c;
  }
  // Thứ tự trên lấy từ đâu: "line" | "dir" | "default"
  orderSource(sex, ai, dir, g) {
    const a = this.meta.sex[sex].order.act[ai];
    return a && a.line && a.line[g] ? "line" : a && a.dir && a.dir[dir] ? "dir" : "default";
  }
  // Tâm khung hình của 1 bộ phận tại đúng khung/hướng đang vẽ (cùng cách tính khung + neo như draw): { dx, dy } so với điểm chân,
  // hoặc null nếu tấm chưa tải xong (người gọi dùng điểm dự phòng). P4 (26/11/2026): neo tay cầm để phủ sáng vũ khí.
  partCenter(look, part, opt) {
    const ai = this.actIndex(look, opt.act);
    if (ai < 0) return null;
    const name = this.meta.acts[ai], main = this.mainPart(look, ai);
    if (!main) return null;
    const fi = this.partFile(look, part, ai);
    if (!fi) return null;
    const S = this._sheets.get(fi);
    if (!S) { this._sheet(fi); return null; }
    const MF = this.file(this.partFile(look, main, ai)), n = MF[3];
    const dir = (((opt.dir | 0) % 8) + 8) % 8, sc = opt.scale || 1;
    const k = opt.frame != null ? Math.max(0, Math.min(n - 1, opt.frame | 0)) : this.frameAt(n, name, opt.t, opt.ms, opt.duration);
    const tOwn = opt.frame != null ? null : opt.t || 0;
    const F = this.file(fi);
    const r = S.rects[this.partFrame(F, dir, k, n, tOwn, F[2] === 1 && F[3] !== n)];
    if (!r || !r.w || !r.h) return null;
    const ax = F.length > 4 ? F[4] : this.meta.anchor[0], ay = F.length > 4 ? F[5] : this.meta.anchor[1];
    return { dx: (r.ox + r.w / 2 - ax) * sc, dy: (r.oy + r.h / 2 - ay) * sc };
  }


  // ---------- CHAN2: cache thân nhân vật (chỉ source-over, CẤM nướng lighter) ----------
  // Thiết kế: BAO-CAO-THICH-NGHI.md §3.4 K3 + §5 + §8.1 chặng 2. Ảnh nướng chỉ chứa
  // phần vẽ source-over (bóng + bộ phận thân/đồ); hiệu ứng cộng sáng (lighter) của
  // vũ khí/ngựa KHÔNG nướng, vẽ riêng mỗi khung sau khi dán (Fx-only). Khóa pose là
  // (look, act, hướng, khung k đã lượng tử, alpha, loc, bóng) — KHÔNG chứa thời gian
  // thô (bài học F1: key chứa this.time làm cache vô dụng + đổi nhịp vòng).
  // Dán đúng điểm ảnh: mọi độ dời (r.ox-ax, r.oy-ay) có phần lẻ đồng nhất mỗi trục
  // (kiểm 1 lần ở constructor: neo ∈ {0, .5}); ảnh nướng đặt tại round/floor theo
  // phần lẻ trục + offset round — chứng minh trong BAO-CAO-CHAN2.md §2.
  // Nhân vật MÌNH không dùng cache (R=0, §5.4): world.js truyền opt.noCache.
  // Trần: 384 mục (F1-v2, từ 96) + 6.000.000 điểm ảnh, LRU; ngân sách nướng 32/khung (beginFrame).
  // Chốt an toàn (probe DPR-2): alpha<1 KHÔNG cache — nướng ở độ phân giải CSS rồi
  // phóng nearest theo transform ≠ vẽ trực tiếp ở độ phân giải thiết bị (118/5664 lệch,
  // toàn biến thể alpha); transform khung phải là tỉ lệ nguyên, không xoay/xiên
  // (beginFrame đọc từ ctx mỗi khung; chưa gọi beginFrame thì không cache).
  _poseGridOKTinh() {
    const fr = (v) => Math.abs(v % 1);
    const fx = new Set([fr(this.meta.anchor[0])]), fy = new Set([fr(this.meta.anchor[1])]);
    for (const F of this.meta.files) {
      if (F.length > 4) fx.add(fr(F[4]));
      if (F.length > 5) fy.add(fr(F[5]));
    }
    const ok1 = (s) => s.size === 1 && (s.has(0) || s.has(0.5));
    return ok1(fx) && ok1(fy);
  }
  // Giải quyết toàn bộ thao tác vẽ của 1 lần draw() (chỉ tính toán, không vẽ):
  // thứ tự xen kẽ gốc, rect, sheet, nguồn ảnh. Sheet chưa tải thì bỏ thao tác đó
  // ở lượt này (đường gốc cũng bỏ) + đặt pending để gọi ensure() như cũ.
  _posePlan(look, ai, main, MF, n, dir, sc, k, g, tOwn, opt) {
    const ax0 = this.meta.anchor[0], ay0 = this.meta.anchor[1];
    this._poseOpsN = 0;
    const ops = this._poseOps;
    let pending = false;
    const missing = [];
    let top = 0, drewMain = false;
    let hasOwn = false; // GOP-3B-FIX (sua khoa cache chan2): co bo phan than theo dong rieng?
    const sheet = (fi) => {
      const S = this._sheets.get(fi);
      if (!S) { pending = true; this._sheet(fi); return null; }
      return S;
    };
    const pushOp = (kind, fi, own, fxColor, part, pos) => {
      const F = this.file(fi);
      if (!F) return;
      if (kind === "body" && own) hasOwn = true; // chi bo phan THAN bi dong bang trong anh nuong; fx ve rieng moi lan
      const S = sheet(fi);
      if (!S) return;
      const r = S.rects[this.partFrame(F, dir, k, n, tOwn, own)];
      if (!r) return;
      const ax = F.length > 4 ? F[4] : ax0, ay = F.length > 5 ? F[5] : ay0;
      const src = kind === "fx" ? (fxColor != null ? this._tinted(fi, S, fxColor) : S.canvas)
        : (opt.loc ? anhLoc(S, opt.loc) : S.canvas);
      const o = this._poseOps[this._poseOpsN] || (this._poseOps[this._poseOpsN] = {});
      this._poseOpsN++;
      o.kind = kind; o.fi = fi; o.F = F; o.S = S; o.r = r; o.src = src;
      o.dx = (r.ox - ax) * sc; o.dy = (r.oy - ay) * sc; o.w = r.w * sc; o.h = r.h * sc;
      o.part = part; o.pos = pos;
      if (kind === "body") {
        if (r.h && (part === "body" || part === "head" || part === "horsem")) top = Math.min(top, (r.oy - ay0) * sc);
        if (part === main) drewMain = true;
      }
      return o;
    };
    if (opt.shadow !== false) {
      const sh = this.shadowFile(look, ai);
      if (sh) pushOp("body", sh, false, null, null, -1);
    }
    const order = opt.orderFn ? opt.orderFn(look.sex, ai, dir, g, k) : this.order(look.sex, ai, dir, g);
    let pos = 0;
    for (const code of order) {
      const part = this.codePart[code];
      if (!part || !look.parts[part]) continue;
      const fi = this.partFile(look, part, ai);
      if (!fi) { missing.push(part); continue; }
      const F = this.file(fi);
      pushOp("body", fi, F[2] === 1 && F[3] !== n, null, part, pos);
      for (const fx of this.fxOf[part] || []) {
        const ff = this.partFile(look, fx, ai);
        if (ff) pushOp("fx", ff, true, this.fxColor(look, fx), fx, pos);
      }
      pos++;
    }
    return { ops, nop: this._poseOpsN, pending, missing, top, drewMain, hasOwn };
  }
  // Nướng phần thân (body ops) vào 1 ảnh offscreen. Trả về null nếu không có gì
  // để nướng hoặc ảnh vượt trần 1 mục.
  _poseBake(plan, alpha) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < plan.nop; i++) {
      const op = plan.ops[i];
      if (op.kind !== "body" || !op.r.w || !op.r.h) continue;
      const bx = Math.round(op.dx), by = Math.round(op.dy);
      if (bx < x0) x0 = bx;
      if (by < y0) y0 = by;
      if (bx + op.w > x1) x1 = bx + op.w;
      if (by + op.h > y1) y1 = by + op.h;
    }
    if (!isFinite(x0)) return null;
    const W = x1 - x0, H = y1 - y0;
    if (W <= 0 || H <= 0 || W * H > POSE_MAX_ENTRY_PX) return null;
    const cv = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H });
    const b = cv.getContext("2d");
    b.globalAlpha = alpha;
    b.imageSmoothingEnabled = false;
    for (let i = 0; i < plan.nop; i++) {
      const op = plan.ops[i];
      if (op.kind !== "body" || !op.r.w || !op.r.h) continue;
      b.drawImage(op.src, op.r.x, op.r.y, op.r.w, op.r.h, Math.round(op.dx) - x0, Math.round(op.dy) - y0, op.w, op.h);
    }
    // F1: khong quet nhi-phan alpha nua (ly do + bang chung replay o dau file).
    // Transfer tach canvas; loi transfer -> coi nhu nuong hong (bakeFail).
    let img;
    try { img = cv.transferToImageBitmap ? cv.transferToImageBitmap() : cv; }
    catch (e) { return null; }
    const bodyRects = [];
    for (let i = 0; i < plan.nop; i++) {
      const op = plan.ops[i];
      if (op.kind !== "body" || !op.r.w || !op.r.h) continue;
      bodyRects.push({ x0: Math.round(op.dx) - x0, y0: Math.round(op.dy) - y0, x1: Math.round(op.dx) - x0 + op.w, y1: Math.round(op.dy) - y0 + op.h, pos: op.pos });
    }
    return { cv: img, w: W, h: H, ox0: x0, oy0: y0, top: plan.top, missing: plan.missing, bodyRects, px: W * H };
  }
  // An toàn thứ tự fx: hiệu ứng lighter vẽ sau toàn bộ thân chỉ đúng khi không
  // hiệu ứng nào chồng lên bộ phận thân vẽ SAU nó ở thứ tự gốc (bộ phận đó sẽ
  // đè lên hiệu ứng). Kiểm tra bằng hộp bao (bảo thủ: chồng hộp là không an toàn).
  // Chạy mỗi lần gọi (rect hiệu ứng theo đồng hồ riêng, không ghi nhớ theo key).
  _poseFxSafe(entry, plan) {
    for (let i = 0; i < plan.nop; i++) {
      const op = plan.ops[i];
      if (op.kind !== "fx" || !op.r.w || !op.r.h) continue;
      const fx0 = Math.round(op.dx) - entry.ox0, fy0 = Math.round(op.dy) - entry.oy0;
      const fx1 = fx0 + op.w, fy1 = fy0 + op.h;
      for (const b of entry.bodyRects) {
        if (b.pos <= op.pos) continue;
        if (fx0 < b.x1 && fx1 > b.x0 && fy0 < b.y1 && fy1 > b.y0) return false;
      }
    }
    return true;
  }
  _poseClose(entry) {
    try { if (entry.cv && typeof entry.cv.close === "function") entry.cv.close(); } catch (e) { /* bỏ qua */ }
  }
  _poseStore(key, entry) {
    const old = this._poseCache.get(key);
    if (old) { this._posePx -= old.px; this._poseCache.delete(key); this._poseClose(old); }
    this._poseCache.set(key, entry);
    this._posePx += entry.px;
    while ((this._poseCache.size > POSE_MAX_ENTRIES || this._posePx > POSE_MAX_PX) && this._poseCache.size > 1) {
      const first = this._poseCache.keys().next().value;
      const ov = this._poseCache.get(first);
      this._poseCache.delete(first);
      this._posePx -= ov.px;
      this._poseClose(ov);
      this._poseStat.evict++;
    }
  }
  _posePaste(ctx, entry, x, y, pc0) {
    const X0 = (this._poseFxFrac === 0 ? Math.round(x) : Math.floor(x)) + entry.ox0;
    const Y0 = (this._poseFyFrac === 0 ? Math.round(y) : Math.floor(y)) + entry.oy0;
    ctx.globalCompositeOperation = pc0;
    ctx.globalAlpha = 1; // alpha đã nướng trong ảnh
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(entry.cv, X0, Y0);
  }
  _poseDrawFx(ctx, plan, x, y, pc0, alpha) {
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha;
    for (let i = 0; i < plan.nop; i++) {
      const op = plan.ops[i];
      if (op.kind !== "fx" || !op.r.w || !op.r.h) continue;
      ctx.drawImage(op.src, op.r.x, op.r.y, op.r.w, op.r.h, Math.round(x + op.dx), Math.round(y + op.dy), op.w, op.h);
    }
    ctx.globalCompositeOperation = pc0;
  }
  _poseDrawDirect(ctx, plan, x, y, pc0) {
    for (let i = 0; i < plan.nop; i++) {
      const op = plan.ops[i];
      if (!op.r.w || !op.r.h) continue;
      ctx.globalCompositeOperation = op.kind === "fx" ? "lighter" : pc0;
      ctx.drawImage(op.src, op.r.x, op.r.y, op.r.w, op.r.h, Math.round(x + op.dx), Math.round(y + op.dy), op.w, op.h);
    }
    ctx.globalCompositeOperation = pc0;
  }
  // Thử đường cache: trả về kết quả draw() khi trúng + an toàn, null khi phải vẽ trực tiếp.
  _poseTryCache(ctx, look, ai, dir, k, n, g, plan, opt, alpha, pc0) {
    const st = this._poseStat;
    if (opt.noCache) { st.noCache++; return null; }
    if (opt.orderFn) { st.orderFn++; return null; }
    if (opt.scale != null && opt.scale !== 1) { st.noScale++; return null; }
    if (!this._poseGridOK) { st.noGrid++; return null; }
    if (!this._poseScaleOK) { st.noScale++; return null; }
    if (alpha !== 1) { st.noAlpha++; return null; } // alpha<1 + phong ti le: nuong roi phong != ve truc tiep o do phan giai thiet bi (probe DPR-2: 118 lech, toan bien the alpha)
    if (plan.pending) { st.pending++; return null; }
    // GOP-3B-FIX: khoa cache phai gom luong tu dong-rieng (tickOwn). Rect cua bo phan
    // "own" (F[2]===1, F[3]!==n) phu thuoc tOwn (partFrame: floor(t*1000/TICK_MS)%per),
    // khong chi k — thieu no, muc nuong o tick cu se phuc vu sai khung o tick moi
    // (ca trong canh dong bang: muc nuong truoc khi dong bang mang rect cua thoi
    // diem cu). Chi them khi plan co own-part de khong lam tran cache pose thuong.
    const tOwnK = opt.frame != null ? null : opt.t || 0;
    const tickOwn = plan.hasOwn && tOwnK != null ? Math.floor((tOwnK * 1000) / TICK_MS) : null;
    const key = look.key + "|" + ai + "|" + dir + "|" + k + "|" + alpha + "|" + (opt.loc || "") + "|" + (opt.shadow !== false ? 1 : 0) + (tickOwn != null ? "|t" + tickOwn : "");
    const entry = this._poseCache.get(key);
    if (entry) {
      if (this._poseFxSafe(entry, plan)) {
        this._poseCache.delete(key);
        this._poseCache.set(key, entry); // LRU: chạm thì về cuối
        st.hit++;
        this._posePaste(ctx, entry, opt.x, opt.y, pc0);
        this._poseDrawFx(ctx, plan, opt.x, opt.y, pc0, alpha);
        return { act: this.meta.acts[ai], ai, frame: k, n, g, top: entry.top, missing: [...entry.missing] };
      }
      st.unsafe++;
      return null;
    }
    st.miss++;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    // F1: chi dat lai ngan sach theo thoi gian khi beginFrame da lau khong chay
    // (vong world khong chay). Khung SwiftShader dai ~400ms: dat lai moi 100ms
    // nhu cu se nhan ngan sach 32/khung len ~4 lan trong cung mot khung (A29 §3).
    // beginFrame (moi khung) van la duong dat lai chinh; _bakeFrameT chi cap nhat
    // o beginFrame nen dieu kien >1000ms nay khong bao gio dung giua khung world.
    if (now - (this._bakeFrameT || 0) > 1000 && now - (this._bakeResetT || 0) > POSE_BAKE_RESET_MS) { this._bakeBudget = POSE_BAKE_PER_FRAME; this._bakeResetT = now; }
    if (this._bakeBudget <= 0) { st.budget++; return null; }
    this._bakeBudget--;
    const baked = this._poseBake(plan, alpha);
    if (!baked) { st.bakeFail++; return null; }
    if (!this._poseFxSafe(baked, plan)) { st.unsafe++; this._poseClose(baked); return null; }
    this._poseStore(key, baked);
    st.bake++;
    this._posePaste(ctx, baked, opt.x, opt.y, pc0);
    this._poseDrawFx(ctx, plan, opt.x, opt.y, pc0, alpha);
    return { act: this.meta.acts[ai], ai, frame: k, n, g, top: baked.top, missing: [...baked.missing] };
  }
  // Đặt lại ngân sách nướng mỗi khung (world.draw gọi 1 lần/khung; có dự phòng theo thời gian trong _poseTryCache).
  beginFrame(ctx, nganSach) {
    // GOP-3B/K1a: ngân sách nướng pose mới/khung theo bậc (world.draw truyền từ
    // ảnh chụp núm). Không truyền / không hợp lệ thì giữ 32 như chặng 2 đã kiểm.
    this._bakeBudget = Number.isFinite(nganSach) && nganSach > 0 ? nganSach : POSE_BAKE_PER_FRAME;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    this._bakeFrameT = now;
    this._bakeResetT = now; // F1: khung vua bat dau -> khong dat lai theo thoi gian giua khung
    // Chi dung cache khi transform khung la ti le nguyen, khong xoay/xien
    // (phep dan da chung minh cho luoi nguyen/.5; ti le le nhu zoom 1.5 chua kiem chung).
    try {
      const m = ctx && ctx.getTransform ? ctx.getTransform() : null;
      this._poseScaleOK = !!m && m.b === 0 && m.c === 0 && m.a === m.d && Number.isInteger(m.a) && m.a > 0;
      this._poseScale = m ? m.a : 1;
    } catch (e) { this._poseScaleOK = false; }
  }
  // Bỏ toàn bộ cache (mất ngữ cảnh canvas / đổi kho hình): vẽ trực tiếp từ lượt sau.
  dropCache() {
    for (const e of this._poseCache.values()) this._poseClose(e);
    this._poseCache.clear();
    this._posePx = 0;
  }

  // ---------- vẽ ----------
  // opt: { act, dir 0..7, t (giây) | frame, ms, duration, x, y (điểm chân), scale, alpha, shadow (mặc định true),
  //        orderFn(sex, ai, dir, g, k) -> [mã] (chỉ để trang xem so cách đọc khác; game không dùng) }
  // Trả về { act, frame, n, top, missing } hoặc null nếu chưa tải xong bộ phận chuẩn.
  draw(ctx, look, opt) {
    const ai = this.actIndex(look, opt.act);
    if (ai < 0) return null;
    const name = this.meta.acts[ai], main = this.mainPart(look, ai);
    if (!main) return null;
    const MF = this.file(this.partFile(look, main, ai)), n = MF[3];
    const dir = (((opt.dir | 0) % 8) + 8) % 8, sc = opt.scale || 1;
    const k = opt.frame != null ? Math.max(0, Math.min(n - 1, opt.frame | 0)) : this.frameAt(n, name, opt.t, opt.ms, opt.duration);
    const g = this.row(MF, dir) * n + k;
    const tOwn = opt.frame != null ? null : opt.t || 0;
    const pa = ctx.globalAlpha, ps = ctx.imageSmoothingEnabled, pc0 = ctx.globalCompositeOperation; // CHAN2: giữ composite gốc (đường cache trả về đúng trạng thái)
    ctx.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
    ctx.imageSmoothingEnabled = sc !== 1;
    const plan = this._posePlan(look, ai, main, MF, n, dir, sc, k, g, tOwn, opt);
    const alpha = opt.alpha == null ? 1 : opt.alpha;
    let out = null;
    if (plan.drewMain) {
      const hit = this._poseTryCache(ctx, look, ai, dir, k, n, g, plan, opt, alpha, pc0);
      if (hit) out = hit;
      else {
        this._poseDrawDirect(ctx, plan, opt.x, opt.y, pc0);
        out = { act: name, ai, frame: k, n, g, top: plan.top, missing: plan.missing };
      }
    } else {
      // Chưa tải xong bộ phận chuẩn: vẽ trực tiếp những gì có, đúng đường gốc.
      this._poseDrawDirect(ctx, plan, opt.x, opt.y, pc0);
    }
    ctx.globalAlpha = pa;
    ctx.imageSmoothingEnabled = ps;
    ctx.globalCompositeOperation = pc0;
    if (plan.pending) this.ensure(look, opt.act);
    return out;
  }
}
