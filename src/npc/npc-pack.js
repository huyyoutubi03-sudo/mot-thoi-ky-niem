// Đọc kho hình NPC / quái từ client (assets/npc/) và vẽ lên canvas. Định dạng kho: assets/npc/README.md
//
//   const npc = await NpcPack.load("assets/npc/");
//   await npc.ensure("ani001", "fightStand");
//   npc.draw(ctx, "ani001", { act: "fightStand", dir: 3, t: 0.4, x: 300, y: 260, scale: 1 });
//
// File .spr được giải ngay trong trình duyệt (src/jx/spr.js — cùng thuật toán với tools/lib/jxspr.js, đã kiểm từng khung:
// tools/verify/npc-fidelity.html), các khung xếp vào 1 tấm (canvas) để vẽ nhanh.
// Động tác thiếu -> "fightStand". hurt / die / attack1 / attack2 / magic / jump chạy 1 lượt rồi dừng ở khung cuối.
// Nhịp mỗi khung = max(nhịp trong kho, 1000/18 ms) — xem TICK_MS.
// Hướng 0..7 theo quy ước chung (src/dir.js). Khung của hướng h = khung h × (số khung / số hướng) + k (chia lấy nguyên, như engine).

import { decodeSpr, buildAtlas, anhLoc, TICK_MS } from "../jx/spr.js";
import { layTep, banThuMuc } from "../tai-tep.js"; // tải có hạn "khựng 15 giây thì bỏ" (anh 28/10 — thanh tải kẹt)
export { TICK_MS };

const RETRY_MS = 2000;
// Nhịp tối thiểu = 1 vòng lặp của engine Võ Lâm (TICK_MS = 1000/18). 1.418 động tác ghi nhịp 1–3 (không thể là mili giây):
// engine tiến tối đa 1 khung mỗi vòng lặp nên nhịp nhỏ hơn 1 vòng = 1 khung mỗi vòng. (Suy luận.)

// Phuong an R2 (sua lai, vong 2) — Than phan doan uon NHE bang code.
//
// Vai thiet ke giao san pham, KHONG sua file game. File nay gom:
//  (1) hang RL_UON2 + ham song (dxDai/dyDai/doanRong), ham moc
//      miengNgoc(t) + luaNeo(t, khungLua, scale) — neo lua theo mieng
//      DANG UON tai moi thoi diem, khong co dinh;
//  (2) drawCoiled — ghep vao NpcPack, CHI dung API cong khai
//      (act/frameAt/row + tamHinh moi, xem khoi TAMHINH duoi) — KHONG
//      cham this._sheets / this._sheet; neu tamHinh chua co thi roi ve
//      ve thuong (khong uon), khong vo;
//  (3) veThanLongPhanDoan2 — thay veThanLong, giu lich lua + lat mem,
//      luon khung 0 (ke ca luc phun lua), rong KHONG doi vi tri.
// Art goc: SPR A2 da duyet, md5 3ae0109fb9cbb6345189fe32a9ec9431,
// KHONG doi art goc.
//
// NGUYEN TAC (Huy 13:50 04/12/2026): uon NHE (giua than <= 2 px),
// cham (chu ky 5,28 s, an theo nhip tho), dau gan nhu dung yen,
// duoi tre pha, chan dung yen, lua ra DUNG TU MIENG o moi khung hinh
// cua luot phun, chi phun o dinh tho ra (dau hoi ngang truoc).
// Hang so SONG PHAI GIONG HET trong mo-phong-phan-doan-2.py — doi mot
// ben thi doi ca hai ben.

// ---- TAMHINH: phuong thuc cong khai can THEM vao class NpcPack ----
// (src/npc/npc-pack.js, dat canh draw(). Chi code TRONG class moi duoc
// cham _sheets/_sheet — drawCoiled o ngoai khong bao gio cham toi.)
//   tamHinh(type, act) {
//     const A = this.act(type, act);
//     if (!A) return null;
//     const S = this._sheets.get(A.file);
//     if (!S) { this._sheet(A.file); return null; }
//     return { canvas: S.canvas, rects: S.rects, file: S.file };
//   }
// Neu vai code KHONG them tamHinh: drawCoiled tu roi ve draw() thuong
// (rong dung yen, khong uon) — vai kiem chung PHAI assert
// typeof npc.tamHinh === 'function' truoc khi ket luan co uon hay khong.
// retain() khi doi bai an toan: tamHinh kich tai lai nhu draw() goc.

const RL_UON2 = {
  T: 5.28, // chu ky song = chu ky tho (giay) — 24 khung x 220 ms cua R1
  K_PHA: 1.6, // tre pha dau -> duoi (rad tren toan chieu cao khung)
  TRE_DUOI: 0.45, // tre pha them cho duoi (y 150 -> 185)
  PHA_THO: 0.7, // pha dieu bien tho: env cuc dai luc tho ra (t ~ 1,91 s)
  PHA_DAU: 1.35, // pha dau doc lap (tre sau than ~1 rad, ngang truoc khi phun)
  H_KHUNG: 206,
  DAI: [0, 26, 52, 78, 104, 130, 156, 182, 206], // 8 dai ngang nhu PA2 cu
  // Bien do theo y (px, tai tam dai) — cung duong cong R1 nhung CAP 2,0 px
  // cho moi dai ke ca duoi (R1 cho duoi 3,0 px; R2 giu <= 2,0 px het).
  AMP_DIEM: [[0, 0.60], [50, 0.60], [70, 0.95], [100, 1.70], [120, 2.00],
             [140, 2.00], [160, 2.00], [170, 2.00], [185, 2.00], [193, 0], [206, 0]],
  AMP_CAP: 2.0,
  DAU_DX: 0.35, // dau nghieng doc lap (px, trong so giam dan dai 0 -> 2)
  DAU_DY: 0.60, // dau gat doc lap (px, am = ngua len)
  DY_SONG: 0.8, // bien do dich doc cua song (px, ti le theo y)
  BONG_NEN: true,
  BONG_ALPHA: 0.16, // + 0,05 theo nhip tho (xem bongAlpha)
  BONG_RX: 62,
};

// Lua ve bang code — SAO CHEP gia tri hien tai trong src/game/world.js
// (RL_LUA_SPR / RL_LUA_KHUNG / RL_LUA_TO; MS = RL_THANLONG.LUA_MS 0,13 —
// KHONG tu dat RL_LUA.MS: su co ghep cu chet vong ve vi anh xa sai ten
// nay, xem BANG-SO-KIEM-CHUNG §3). X/Y co dinh cu BI BO: neo lua tinh
// theo mieng(t) bang luaNeo() duoi day.
const RL_LUA2 = {
  SPR: '150-thiennhan-ma-am-cot-lua',
  KHUNG: [1, 2, 3, 4, 3, 2],
  TO: 0.33,
  LEN: 0.78, // 6 pha x 0,13 s
  MS: 0.13, // = RL_THANLONG.LUA_MS trong world.js; doi o world.js thi doi day
  // Dinh cot lua do tu SPR lua that (khung lua 1..4): dinh y=162/94/41/41,
  // day y=224, neo (80,230), s = 0,75 * 0,33 = 0,2475 (scale than = 1).
  DINH: { 1: 162, 2: 94, 3: 41, 4: 41 },
  DAY: 224,
  S: 0.2475,
};

// Moc goc trong toa do khung (do bang mat + luoi toa do tren khung 0 A2,
// khong dung cua so mau cu — cua so cu bat nham bom do, cho mieng y=48):
const MIENG0 = [100, 66];   // khe mieng giua dau
const NGOC0 = [99.5, 154.5]; // tam hinh hoc vien ngoc
const NEO_X = 101; // x cua chan trong khung = anchor 120 - ox 19

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function ampTai(yTam) {
  const P = RL_UON2.AMP_DIEM;
  if (yTam <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) {
    if (yTam <= P[i][0]) {
      const [x0, y0] = P[i - 1], [x1, y1] = P[i];
      return y0 + ((y1 - y0) * (yTam - x0)) / (x1 - x0);
    }
  }
  return P[P.length - 1][1];
}

function envTho(t) {
  return 0.72 + 0.28 * Math.sin((2 * Math.PI * t) / RL_UON2.T - RL_UON2.PHA_THO);
}
function breath(t) {
  return 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / RL_UON2.T - RL_UON2.PHA_THO);
}
function bongAlpha(t) {
  return RL_UON2.BONG_ALPHA + 0.05 * breath(t);
}
function bongRx(t) {
  return RL_UON2.BONG_RX * (1 + 0.04 * Math.sin((2 * Math.PI * t) / RL_UON2.T - RL_UON2.PHA_THO));
}

// He so giu ngoc tai tam dai: vien ngoc chi nhan ~55% bien do (giu dang tron)
function giuNgoc(yTam) {
  const r = Math.abs(yTam - NGOC0[1]) / 28;
  return 0.55 + 0.45 * smoothstep(1.0, 1.45, r);
}
// Trong so dau doc lap theo dai (dai 0: 1, dai 1: 0,7, dai 2: 0,4, con lai: 0)
function trongSoDau(iDai) {
  return [1, 0.7, 0.4, 0, 0, 0, 0, 0][iDai] || 0;
}
function daiIndex(yTam) {
  for (let i = 0; i + 1 < RL_UON2.DAI.length; i++) {
    if (yTam < RL_UON2.DAI[i + 1]) return i;
  }
  return RL_UON2.DAI.length - 2;
}

function dxDai(yTam, t) {
  const h = RL_UON2.H_KHUNG;
  const tre = RL_UON2.TRE_DUOI * smoothstep(150, 185, yTam);
  const pha = (2 * Math.PI * t) / RL_UON2.T - (RL_UON2.K_PHA * yTam) / h - tre;
  let a = Math.min(RL_UON2.AMP_CAP, ampTai(yTam)) * envTho(t);
  if (yTam > 182) a *= (206 - yTam) / 24; // dai chan: neo sat chan
  let dx = a * Math.sin(pha) * giuNgoc(yTam);
  dx += RL_UON2.DAU_DX * Math.sin((2 * Math.PI * t) / RL_UON2.T - RL_UON2.PHA_DAU) * trongSoDau(daiIndex(yTam));
  if (yTam >= 193) dx = 0;
  return dx;
}

function dyDai(yTam, t) {
  const h = RL_UON2.H_KHUNG;
  const tre = RL_UON2.TRE_DUOI * smoothstep(150, 185, yTam);
  const pha = (2 * Math.PI * t) / RL_UON2.T - (RL_UON2.K_PHA * yTam) / h - tre;
  let dy = RL_UON2.DY_SONG * (yTam / h) * envTho(t) * Math.sin(pha - 0.9);
  dy += (yTam - 206) * 0.004 * Math.sin((2 * Math.PI * t) / RL_UON2.T - RL_UON2.PHA_THO);
  dy -= RL_UON2.DAU_DY * Math.sin((2 * Math.PI * t) / RL_UON2.T - RL_UON2.PHA_DAU) * trongSoDau(daiIndex(yTam));
  dy *= 1 - smoothstep(182, 206, yTam); // chan dung yen
  if (yTam >= 193) dy = 0;
  return dy;
}

// Bang dich cua tat ca dai tai thoi diem t.
function doanRong(t) {
  const out = [];
  for (let i = 0; i + 1 < RL_UON2.DAI.length; i++) {
    const y0 = RL_UON2.DAI[i], y1 = RL_UON2.DAI[i + 1], yTam = (y0 + y1) / 2;
    out.push({ y0, y1, yTam, dx: dxDai(yTam, t), dy: dyDai(yTam, t) });
  }
  return out;
}

// Vi tri mieng/ngoc DANG UON tai thoi diem t (toa do khung).
// Mieng nam trong dai 2 (y 52-78, tam 65): lay dx/dy cua CHINH dai do
// (khong phai dx tam dai 1 nhu code cu — loi cu lay dxDai(39) cho mieng
// o y=66). Dai dich cung khoi nen moi diem trong dai dich bang nhau;
// offset mieng trong dai khong lam doi dx/dy, chi xac dinh dai nao.
// Ngoc: tam ngoc o dai 5 (tam 143); phan duoi vien ngoc sang dai 6 lech
// them <= 0,3 px (xe o bang-doan, cot 'ngoc_xe').
function miengNgoc(t) {
  const mieng = [MIENG0[0] + dxDai(65, t), MIENG0[1] + dyDai(65, t)];
  const ngoc = [NGOC0[0] + dxDai(143, t), NGOC0[1] + dyDai(143, t)];
  const xe = Math.abs(dxDai(143, t) - dxDai(169, t));
  return { mieng, ngoc, xeNgoc: xe };
}

// Diem dat cot lua (offset tu chan, chua lat/xoay) de DINH cot cua khung
// lua cho truoc dung vao mieng(t). Moi pha lua co dinh khac nhau nen
// neo phai tinh theo pha — neo co dinh theo 1 pha se lech o cac pha con
// lai (dinh khung 1 thap hon dinh khung 3 toi 30 px chua thu nho).
// Tra ve { dx, dy } cong vao (x, y) chan trong cung bien doi ctx nhu than.
// Goc mieng->ngoc (do, de xoay tuy chon): |goc| <= ~1,5 do — cot dung
// qua mieng cach tam ngoc <= 1,5 px, khong can xoay (xem GHI-CHU §3).
function luaNeo(t, khungLua, scaleThan) {
  const { mieng, ngoc } = miengNgoc(t);
  const dinh = RL_LUA2.DINH[khungLua] ?? RL_LUA2.DINH[3];
  const top = (dinh - 230) * RL_LUA2.S * scaleThan; // am
  const goc = Math.atan2(ngoc[0] - mieng[0], ngoc[1] - mieng[1]) * 180 / Math.PI;
  return {
    dx: mieng[0] - NEO_X,
    dy: (mieng[1] - 206) * scaleThan - top,
    gocDo: goc,
    mieng,
    ngoc,
  };
}

export class NpcPack {
  static async load(base) {
    base = base.endsWith("/") ? base : base + "/";
    // Khóa npc.json (Giai đoạn 1, mục 1; phương án 2, Huy duyệt 04/12/2026): ?v= theo phiên bản thư mục
    // khi có bảng + no-cache — URL có "?" vốn bỏ qua service worker, khỏi kẹt bản cũ như vụ rồng v4.
    // no-cache: file không đổi thì máy chủ trả 304 qua If-Modified-Since (~0 byte), khỏi tốn 261 KB/lượt
    // như chế độ cũ; file đổi thì ?v= đổi theo nên vẫn lấy mới. Không có bảng thì vẫn no-cache, chỉ mất ?v=.
    const v = await banThuMuc(base).catch(() => null);
    const r = await fetch(base + "npc.json" + (v ? "?v=" + encodeURIComponent(v) : ""), { cache: "no-cache" });
    if (!r.ok) throw new Error(`Không đọc được ${base}npc.json (${r.status})`);
    const meta = await r.json();
    if (meta.format !== "vl-npc-pack") throw new Error("npc.json không đúng định dạng vl-npc-pack");
    return new NpcPack(base, meta);
  }

  constructor(base, meta) {
    this.base = base;
    this.meta = meta;
    this._lc = new Map(Object.keys(meta.types).map((k) => [k.toLowerCase(), k]));
    this._sheets = new Map(); // khóa file -> { canvas, rects, file }
    this._load = new Map();   // khóa file -> { p, failed }
    this._typeCache = new Map(); // CHAN1-A5(b): chuoi loai hinh -> doi tuong type (meta tinh)
  }

  // Giải SPR (giữ tên cũ cho tools/verify/npc-fidelity.html)
  static decodeSpr(ab) { return decodeSpr(ab); }

  // ---------- tra cứu ----------
  key(type) { return this._lc.get(String(type).toLowerCase()) || null; }
  type(type) { const k = String(type); let v = this._typeCache.get(k); if (v === undefined) { const kk = this.key(type); v = kk ? this.meta.types[kk] : null; this._typeCache.set(k, v); } return v; }
  // Động tác thật sẽ vẽ (thiếu -> fightStand); null nếu loại hình không có file nào
  act(type, act) {
    const T = this.type(type);
    if (!T) return null;
    if (T.acts[act]) return { name: act, ...T.acts[act] };
    const fb = this.meta.fallback;
    return T.acts[fb] ? { name: fb, ...T.acts[fb] } : null;
  }
  file(fk) { return this.meta.files[fk] || null; }
  // Nhịp hiệu lực (ms) của 1 động tác = max(nhịp ghi trong kho, 1 vòng lặp engine)
  ms(type, act) { const A = this.act(type, act); return A ? Math.max(A.ms, TICK_MS) : 0; }
  frameCount(type, act) { const A = this.act(type, act); return A ? this.file(A.file).per : 0; }
  duration(type, act) { const A = this.act(type, act); return A ? (this.file(A.file).per * this.ms(type, act)) / 1000 : 0; }
  frameAt(type, act, t) {
    const A = this.act(type, act);
    if (!A) return 0;
    const n = this.file(A.file).per, j = Math.floor((t * 1000) / this.ms(type, act));
    return this.meta.once.includes(A.name) ? Math.min(j, n - 1) : ((j % n) + n) % n;
  }
  // Hàng (hướng trong file) cho hướng 0..7
  row(F, dir) {
    dir = ((dir | 0) % 8 + 8) % 8;
    return F.dirs >= 8 ? dir * (F.dirs / 8) : Math.floor((dir * F.dirs) / 8);
  }

  // ---------- tải ----------
  _sheet(fk) {
    const c = this._load.get(fk);
    if (c && (!c.failed || performance.now() - c.failed < RETRY_MS)) return c.p;
    const e = { p: null, failed: 0 };
    e.p = layTep(this.base + fk)
      .then((ab) => { const s = this._build(fk, decodeSpr(ab)); this._sheets.set(fk, s); return s; })
      .catch(() => { e.failed = performance.now(); return null; });
    this._load.set(fk, e);
    return e.p;
  }
  _build(fk, spr) { return { ...buildAtlas(spr), file: this.file(fk) }; }
  // tải mọi tấm hình của các loại types; mỗi tấm báo onFile(promise, số byte) — màn chờ đổi bản đồ đếm tiến độ (src/game/loading.js)
  ensureAll(types, onFile) {
    const seen = new Set(), out = [];
    for (const t of types) { const T = this.type(t); if (T) for (const A of Object.values(T.acts)) if (A && !seen.has(A.file)) { seen.add(A.file); const p = this._sheet(A.file); out.push(p); if (onFile) onFile(p, (this.file(A.file) || {}).bytes || 50000); } }
    return Promise.all(out);
  }
  async ensure(type, act) {
    const T = this.type(type);
    if (!T) return false;
    const list = act ? [this.act(type, act)] : Object.values(T.acts);
    const r = await Promise.all(list.filter(Boolean).map((A) => this._sheet(A.file)));
    return r.every(Boolean);
  }

  // Chỉ giữ tấm hình (và tấm bóng) của các loại trong types — gọi khi đổi bãi để bộ nhớ chỉ tính quái của bãi đang đứng
  retain(types) {
    const keep = new Set();
    for (const t of types) { const T = this.type(t); if (T) for (const A of Object.values(T.acts)) keep.add(A.file); }
    for (const k of [...this._sheets.keys()]) if (!keep.has(k)) this._sheets.delete(k);
    for (const k of [...this._load.keys()]) if (!keep.has(k)) this._load.delete(k);
    this._typeCache.clear(); // CHAN1-A5(b): meta thay doi theo vung thi tra cuu lai
  }

  // ---------- vẽ ----------
  // opt: { act, dir, t (giây) | frame, x, y (điểm chân), scale, alpha }. Trả về { act, frame, n, top } hoặc null nếu chưa tải.
  draw(ctx, type, opt) {
    const A = this.act(type, opt.act);
    if (!A) return null;
    const S = this._sheets.get(A.file);
    if (!S) { this._sheet(A.file); return null; }
    const F = S.file, n = F.per;
    const k = opt.frame != null ? Math.min(n - 1, Math.max(0, opt.frame | 0)) : this.frameAt(type, opt.act, opt.t || 0);
    const idx = this.row(F, opt.dir || 0) * n + k;
    const r = S.rects[idx];
    if (!r) return null;
    const sc = opt.scale || 1;
    const dx = Math.round(opt.x + (r.ox - F.anchor[0]) * sc), dy = Math.round(opt.y + (r.oy - F.anchor[1]) * sc);
    const pa = ctx.globalAlpha, ps = ctx.imageSmoothingEnabled;
    ctx.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
    ctx.imageSmoothingEnabled = sc !== 1;
    if (r.w && r.h) ctx.drawImage(opt.loc ? anhLoc(S, opt.loc) : S.canvas, r.x, r.y, r.w, r.h, dx, dy, r.w * sc, r.h * sc); // opt.loc: tô màu choáng / chậm / độc (giữ sẵn)
    ctx.globalAlpha = pa;
    ctx.imageSmoothingEnabled = ps;
    return { act: A.name, frame: k, n, top: opt.y + (F.bbox[1] - F.anchor[1]) * sc };
  }

  // R2-vong2: phương thức công khai tamHinh (mã trong rong-phan-doan-2.js) — chỗ duy nhất chạm _sheets.
  tamHinh(type, act) {
    const A = this.act(type, act);
    if (!A) return null;
    const S = this._sheets.get(A.file);
    if (!S) { this._sheet(A.file); return null; }
    return { canvas: S.canvas, rects: S.rects, file: S.file };
  }

  drawCoiled(ctx, type, opt) {
    const A = this.act(type, opt.act);
    if (!A) return null;
    if (typeof this.tamHinh !== 'function') {
      return this.draw(ctx, type, opt); // chua co tamHinh: ve thuong, khong uon
    }
    const S = this.tamHinh(type, opt.act);
    if (!S) return null; // dang tai tam hinh
    const F = S.file, n = F.per;
    const k = opt.frame != null
      ? Math.min(n - 1, Math.max(0, opt.frame | 0))
      : this.frameAt(type, opt.act, opt.t || 0);
    const r = S.rects[this.row(F, opt.dir || 0) * n + k];
    if (!r) return null;
    const sc = opt.scale || 1;
    const dx0 = Math.round(opt.x + (r.ox - F.anchor[0]) * sc);
    const dy0 = Math.round(opt.y + (r.oy - F.anchor[1]) * sc);
    const pa = ctx.globalAlpha, ps = ctx.imageSmoothingEnabled;
    ctx.globalAlpha = opt.alpha == null ? 1 : opt.alpha;
    ctx.imageSmoothingEnabled = sc !== 1;
    const dai = doanRong(opt.t || 0);
    for (const d of dai) {
      const hDai = d.y1 - d.y0;
      if (r.w && hDai) {
        ctx.drawImage(S.canvas,
          r.x, r.y + d.y0, r.w, hDai,
          dx0 + d.dx * sc, dy0 + (d.y0 + d.dy) * sc, r.w * sc, hDai * sc);
      }
    }
    ctx.globalAlpha = pa;
    ctx.imageSmoothingEnabled = ps;
    return { act: A.name, frame: k, n, top: opt.y + (F.bbox[1] - F.anchor[1]) * sc };
  }

  // Bóng đổ tự vẽ cho quái mà hình client không vẽ sẵn bóng — cùng kiểu bóng vẽ sẵn của client (đo trên Kim Tơ Hầu ani056):
  // hình bóng của chính khung đang vẽ, tô xám đều (35,35,35) độ đậm 144/255, ngả về sau bên phải (sáng từ trên trái): điểm cao h
  // trên chân -> lệch phải SHADOW.kx·h, lên SHADOW.ky·h. Vẽ TRƯỚC thân quái. opt giống draw().
  drawShadow(ctx, type, opt) {
    const A = this.act(type, opt.act);
    if (!A) return;
    const S = this._sheets.get(A.file);
    if (!S) return;
    const F = S.file, n = F.per;
    const k = opt.frame != null ? Math.min(n - 1, Math.max(0, opt.frame | 0)) : this.frameAt(type, opt.act, opt.t || 0);
    const r = S.rects[this.row(F, opt.dir || 0) * n + k];
    if (!r || !r.w || !r.h) return;
    if (!S.shadow) { // tấm bóng: cùng tấm hình, tô xám giữ alpha (làm 1 lần mỗi tấm)
      const W = S.canvas.width, H = S.canvas.height;
      const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H });
      const g = c.getContext("2d");
      g.drawImage(S.canvas, 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = SHADOW.color; g.fillRect(0, 0, W, H);
      S.shadow = c;
    }
    const sc = opt.scale || 1;
    ctx.save();
    ctx.globalAlpha = SHADOW.alpha * (opt.alpha == null ? 1 : opt.alpha);
    // gốc = điểm chân; x' = x - kx·y, y' = ky·y (y âm = phía trên chân)
    ctx.setTransform(...matMul(ctx.getTransform(), [1, 0, -SHADOW.kx, SHADOW.ky, Math.round(opt.x), Math.round(opt.y)]));
    ctx.drawImage(S.shadow, r.x, r.y, r.w, r.h, (r.ox - F.anchor[0]) * sc, (r.oy - F.anchor[1]) * sc, r.w * sc, r.h * sc);
    ctx.restore();
  }
}

// Bóng vẽ sẵn của client (Kim Tơ Hầu): màu (35,35,35), alpha 144; đỉnh thân cao ~39 px -> bóng lệch phải ~17 px, lên ~12 px
export const SHADOW = { color: "rgb(35,35,35)", alpha: 144 / 255, kx: 0.6, ky: 0.38 };
// nhân ma trận DOMMatrix hiện tại với [a b c d e f]
function matMul(m, [a, b, c, d, e, f]) {
  return [m.a * a + m.c * b, m.b * a + m.d * b, m.a * c + m.c * d, m.b * c + m.d * d, m.a * e + m.c * f + m.e, m.b * e + m.d * f + m.f];
}
