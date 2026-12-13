// Thế giới trong 1 bãi train: người chơi, quái, tự đánh, AI quái, chữ sát thương. Vẽ bằng bộ vẽ đã kiểm (src/char/jx-char.js,
// src/npc/npc-pack.js) trên kho web ×0.75 — mọi tọa độ là px bản đồ web, khoảng cách / tốc độ theo logic (ldist, xem map.js).
//
// Nhịp động tác người chơi theo client settings/npc/player/basevalue.ini (đơn vị = vòng engine, 18 vòng/giây):
//   chạy 1 lượt 14 vòng, đứng 25 (nam) / 45 (nữ), đánh 18, bị đánh 12; tốc độ chạy 10 đơn vị logic / vòng.
// Chỉ số + chiến đấu theo client (M2, src/game/rules.js: nguồn từng phần) + chỉ số từ đồ đang mặc (itemdb.js equipStats). Giết quái:
// onKill(quái) -> main.js báo máy chủ; kinh nghiệm / lên cấp / ngân lượng / rơi đồ / phạt khi chết do máy chủ tính (may-chu/do.js, 25/10).
// Báo ra ngoài: onKill(quái), onLevel(cấp, số cấp vừa lên), onDeath(), onPick(vật trên đất vừa nhặt).
// Thuốc (25/10): drink(thuốc) — hồi đều mỗi nửa giây (lifepotion_v / manapotion_v của client, assets/data/thuoc.json hp / mp = [số hồi,
// số lần]); uống bình mới cùng loại (sinh lực / nội lực) thì thay tác dụng đang có, không cộng dồn. Trọng thương thì mất tác dụng.
// Đồ + tiền rơi trên đất (25/10, như client — src/game/roi.js): drop(x, y, { g, item | gold }) khi máy chủ báo con quái đó rơi gì (g =
// mã vật máy chủ giữ — may-chu/do.js). Anh chốt: phải đi tới chỗ rơi mới nhặt được — bấm vào vật (con trỏ nhặt đồ của client) thì đi tới
// nhặt; đang tự đánh thì xong con đang đánh là tự đi nhặt vật gần (≤ LOOT_R) trước khi tìm con mới (sau này có cài đặt tự động rõ hơn).
// Tới nơi (≤ PICK) -> onPick(vật) -> main.js báo máy chủ kèm nhịp; máy chủ báo túi đầy thì vật nằm lại (tự đánh bỏ qua vật đó). Vật nằm
// LifeTime của client (2400 vòng ≈ 133 giây) rồi mất; tối đa DROP_MAX vật. Tên vật: món — trắng / xanh lam (đồ xanh), tiền — "5049 lượng".
// Trợ Thủ (hero.auto — src/game/auto.js): tự đánh quanh chỗ bật (neo, danh.kc) hoặc lần lượt các tọa độ (danh.td — fromClient đổi tọa
// độ bản đồ nhỏ ra px, main.js đặt), đánh danh.doi giây mà không ra đòn được thì đổi con; tự nhặt theo bộ lọc nhat; tên vật trên đất theo
// hien.tenVat.
// Anh chốt 23/10: chết thì về thành dưỡng sức (onRevive — main.js đưa về thành; trong thành tự ngồi tới khi đầy sinh lực + nội lực rồi
// onRested), không tự hồi sinh lực / nội lực khi đứng (client không có số hồi gốc — chỉ thuốc, đồ, võ công), tỉ lệ trúng tối thiểu 5 %
// như engine, trùm thế giới ra như trùm thường. Hệ quái theo settings\maplist.ini của bản đồ.
// Đòn thường theo vũ khí (clientweaponskill.txt -> võ công -> đạn, src/game/fx.js basic): tầm = AttackRadius (tay không / kiếm / đao 75,
// thương / côn 100, ám khí 320). Ám khí: đứng xa phóng đạn 65 bay theo mục tiêu (Speed 16 / vòng, sống 20 vòng), tới nơi mới tính
// sát thương + tia trúng + tiếng; chỉ phóng khi đường thẳng tới quái không vướng vật cản.
// Võ công (25/10 — src/game/vocong.js cài thêm hàm vào World): đánh con đang nhắm bằng chiêu ô tay trái / chiêu đánh chính của Trợ Thủ
// (chuột phải: chiêu ô tay phải 1 lần), không dùng được (thiếu nội lực, chưa hồi chiêu, sai vũ khí) thì đòn thường. Bị động / bùa /
// vòng sáng (ô tay phải) cộng vào chỉ số (refreshStats); quái mang choáng / chậm / độc / bùa hại (mobTick, mobSpeedK, mobAtkK).

import { ldist } from "./map.js";
import { dirOf } from "../dir.js";
import * as R from "./rules.js";
import { ItemDB, looksOf, equipStats, isPotion, weaponKind, laBuffTk, laHoan, KICH, SINH } from "./itemdb.js";
import { MyPham, looksMoi, looksKhach } from "./mypham.js"; // mỹ phẩm P4: chỉ ngoại hình, 0 chỉ số
import { installVoCong, skillB, mergeB, skillSupport, kindOf, auraGhep, addAttrs, vongGiu, KC_ID, KC_PHI, BUA_VUNG_AI } from "./vocong.js";
import { mocNhanTrung, hoiCoc, HOI_COC } from "./mocnhan.js";
import { nhatMon, BOSS_TAM, laBoss } from "./auto.js";
import { installNhanVatMay } from "./nhanvatmay.js";
import { installTkBot, CHUC_TK } from "./tkbot.js";
import { KNOB } from "./thich-nghi.js"; // FIXES (muc 1+9): anh chup mac dinh B0 suy tu KNOB — mot nguon su that duy nhat, khong chep tay

const TICK = 1 / 18;
const SCALE = 0.75;                   // kho web ×0.75 so với client
// chiêu 120 tác dụng vùng Trợ Thủ dùng khi có địch trong chừng này quanh mình (autoBuff): 715 Thiên Nhẫn Ma Âm Phệ Phách (vùng hoảng loạn ~±170), 716 Võ Đang Xuất Ứ Bất Nhiễm
const CHIEU_VUNG_120 = { 715: 220, 716: 400 };
const khoaVong = (L) => L.map((v) => v[0] + ":" + v[1]).sort().join(); // danh sách vòng sáng đồng đội -> khóa so sánh (World.vongDoi)
// Hệ cần của từng ô đồ theo BẢNG NGŨ HÀNH (GIỐNG trothu.js heCacO — bảng kích
// dòng ẩn: ô liên kết của ô X phải là hệ sinh ra hệ của X; lan từ ô vũ khí ra
// đủ 10 ô). w = hệ gốc. Sửa thì sửa cả trothu.js heCacO + may-chu/do.js heCacO.
function heCacO(w) {
  const me = (s) => SINH.indexOf(s), he = { Weapon: w }, hang = ["Weapon"];
  while (hang.length) { const o = hang.shift(); for (const l of KICH[o] || []) if (he[l] == null) { he[l] = me(he[o]); hang.push(l); } }
  return he;
}
// Điều kiện phát sáng (Huy lệnh 23:26 01/12/2026): đồ đang mặc KÍCH HẾT HỆ
// THEO BẢNG NGŨ HÀNH — đủ 10 ô, mỗi ô đúng hệ bảng yêu cầu (mọi ô liên kết
// đều sinh ra hệ của ô → mỗi món được kích ≥ 2 dòng ẩn qua 2 ô liên kết,
// đúng định nghĩa của bảng trothu.js _nguHanh). KHÔNG dùng logic bộ đồ cũ
// đã bỏ. Hệ gốc w: he đã chọn trên bảng (auto.nh.he >= 0) -> hệ vũ khí đang
// cầm -> Kim (0), giống _nguHanh. GIỐNG may-chu/do.js kichHetNguHanh.
function kichHetNguHanh(h) {
  if (!h) return false;
  const eq = h.equip || {};
  const vk = eq.Weapon && eq.Weapon.s != null ? eq.Weapon.s : null;
  const chon = h.auto && h.auto.nh ? h.auto.nh.he : null;
  const w = Number.isInteger(chon) && chon >= 0 ? chon : (vk ?? 0);
  const he = heCacO(w);
  for (const o of Object.keys(KICH)) { const it = eq[o]; if (!it || it.s == null || it.s !== he[o]) return false; }
  return true;
}
const RUN = 10 * 18 * SCALE;          // px logic / giây (RunSpeed 10)
const DUR = { run: 14 * TICK, stand: { m: 25 * TICK, f: 45 * TICK }, attack: 18 * TICK, hurt: 12 * TICK };
// 2 bot Tống Kim cùng phe giãn tối thiểu (separate — anh 06/11 "đứng chụm vào hết"; tkbot.js GIAN cho chỗ đứng đánh). Anh 06/11 lần 2 "hay đẩy nhau":
// chỉ nắn con đang chạy (đẩy nhẹ), con đứng / đang đánh không bao giờ bị đẩy trượt — giãn nhờ chỗ đứng (tkbot.js tkChoDanh, vòng quanh con đầu nhóm)
const BOT_GIAN = 44;
const RL_THANLONG = { R: 0, TOC: 16, GAN: 170, LUA_LEN: 0.78, LUA_MS: 0.13, BUOC: 26 }; // Thần Long: bán kính đi lại, tốc độ px/s, khoảng dừng khi có người gần, độ dài + nhịp 1 lượt phun lửa, độ dài 1 bước chân (nhịp bước gắn theo quãng đường như nhân vật người)
// Lửa phun bằng code (Huy lệnh 19:41 29/11/2026 — khung SPR chỉ giữ thân sạch A/B, không vẽ lửa chết):
// cột lửa Thiên Nhẫn sẵn có (6 khung, khung 5 rỗng, khung 0 chỉ có đĩa đất nên không dùng), vẽ trực tiếp
// bằng VoCongPack.draw trong veThanLong để tia kế thừa thở/lắc/lật và bị vật che như thân. Neo đo từ
// khung-A 202×206 (neo [120,206], ox=19): miệng (mép dưới) offset +1/−134, đỉnh ngọc +1/−84 so với chân.
const RL_LUA_SPR = "150-thiennhan-ma-am-cot-lua"; // assets/web/vocong/spr/150-thiennhan-ma-am-cot-lua.spr, cx 80/cy 230, blend alpha
const RL_LUA_KHUNG = [1, 2, 3, 4, 3, 2]; // 6 pha × 0,13 s = 0,78 s: to dần rồi nhỏ lại như nhịp khung lửa cũ 18–23
const RL_LUA_TO = 0.33; // tỉ lệ thu nhỏ (VC.draw nhân thêm scale kho 0,75): tia rộng ~28 px, vừa khe miệng–ngọc 50 px
const RL_LUA_X = 1, RL_LUA_Y = -87;
// --- R2-vong2: sóng phân đoạn (rong-phan-doan-2.js, bỏ export) ---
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
} // neo (cx,cy) của cột lửa đặt vào điểm này so với chân vẽ (x,y)
// Tống Kim (anh 06/11 "20 bot giật tưng bừng, 3–9 fps"): nhuộm màu choáng / chậm / độc bằng ctx.filter rất nặng (mỗi lần vẽ 1 lớp riêng, card đồ họa
// gánh) — bot / quân chỉ nhuộm con mình đang nhắm + tối đa TK_NHUOM con gần mình (≤ 260) mỗi khung (tkNhuom)
const TK_NHUOM = 4;
const PK_HAI = 2, PK_HAI_MAU = 0.35; // thẻ PK "Tự dùng bùa hại": tối đa 2 bùa / mục tiêu, mục tiêu dưới 35 % máu thì đánh luôn (pkHai)
// thẻ PK về doanh: 10 giây sinh lực không lên / cả lần chờ quá 90 giây (chỉ hồi nhỏ giọt) thì thôi chờ, ra trận lại (pkLuiTick)
const PK_LUI_CHO = 10, PK_LUI_TOI = 90;
// LOD theo khoảng cách (tối ưu giao diện 30/11/2026 — Huy duyệt hướng A 15:03): tầng GAN ≤ 420
// (= TK_BUA_XA), GIỮA ≤ 650 (= TK_FX_XA), XA > 650. Về gần đổi tầng ngay; ra xa chỉ đổi sau
// LOD_GIU_MS (chống nhấp nháy ở ranh giới). Chỉ quyết định MỨC VẼ, không đụng mô phỏng/nội suy.
// Hằng dùng chung cho P1 (LOD) + P2 (bảng tên): patch P1 yêu cầu patch này áp trước.
const LOD_GAN = 420, LOD_XA = 650, LOD_GIU_MS = 0.5;
// FIXES (muc 9): anh chup num mac dinh khi World chay ma chua co bo dieu khien
// (B0 — khong luoc gi). Suy truc tiep tu KNOB bac 0 trong thich-nghi.js — cung
// truong nhu ThichNghi.anhChup() — khong chep tay gia tri, doi KNOB la doi theo.
const TN_SNAP_B0 = Object.freeze({ bac: 0, phienBan: 1, K1a: KNOB.K1a[0], K1b: KNOB.K1b[0], K2: KNOB.K2[0], K3: KNOB.K3[0], K4: KNOB.K4[0], K5: KNOB.K5[0], K6: KNOB.K6[0], K7: KNOB.K7[0], K8: KNOB.K8[0], K9: KNOB.K9[0], K10: KNOB.K10[0], K11: KNOB.K11[0], H8: KNOB.H8[0] });
// Vòng chạy = DUR.run (14 vòng engine, engine KNpc::DoRun) — 1 vòng = RUN × DUR.run ≈ 105 px ở tốc chuẩn.
// Bước chân mọi nhân vật (lướt Tống Kim 30/11; ngựa lướt 30/11): pha chạy gắn theo QUÃNG ĐƯỜNG ĐÃ VẼ (ldist), không theo giờ thật —
// như Thần Long (RL_THANLONG.BUOC); nhân vật mình tích p.tChay ở cuối updateHero, người khác/bot tích ở updateOther.
// (Trước bản sửa ngựa lướt 30/11, nhân vật mình dùng runDur() theo tốc độ danh nghĩa — pha theo giờ thật nên lệch
// quãng đường thật khi trượt tường; runDur() đã gỡ vì không còn chỗ dùng.) 1 vòng chạy ở tốc chuẩn RUN đi đúng RUN × DUR.run ≈ 105 px;
// chạy nhanh hơn (ngựa / Phi Tốc hoàn) thì chân nhanh theo, chạy chậm / bị kẹp VE_CAP thì chân chậm theo, đứng yên thì chân đứng yên.
// lên / xuống ngựa cách nhau ít nhất NGUA_CHO giây (anh 28/10 — client MSG_CANT_SWITCH_HORSE "Bạn quá mệt rồi không thể tiếp tục lên hoặc xuống
// ngựa."): lần đổi gần nhất (performance.now — đổi bản đồ không đếm lại)
const NGUA_CHO = 3;
let nguaLuc = -1e9;
// bóng mờ khi ra chiêu (anh 28/10 "chiêu Thiên Vương thêm hiệu ứng bóng mờ như client"): engine KNpcRes 残影 — đang bật thì cứ BLUR_GAP (3 vòng)
// chụp lại hình đang vẽ ở chỗ đang đứng, giữ BLUR_MAX bản (MAX_BLUR_FRAME 7); bản mới đậm 128/255 (START_BLUR_ALPHA), mỗi BLUR_GAP nhạt 16/255
// (BLUR_ALPHA_CHANGE). Bật khi vung chiêu đánh nhiều đòn (KNpc::DoManyAttack — Thiên Vương …) hoặc chiêu có NeedShadow (vocong.js p.blur)
const BLUR_GAP = 3 * TICK, BLUR_MAX = 7, BLUR_A0 = 128, BLUR_DA = 16;
const HIT_AT = 0.55;                  // đòn trúng ở 55% động tác đánh
const HD_R = 550, HD_SAT = 250; // hoạt động (Phong Hỏa / boss thế giới): phạm vi tự đánh quanh nhân vật mặc định (Trợ Thủ danh.hd) / đứng sát vẫn đánh con đang bỏ qua (logic — nearestMob)
const BTG_TRONG = { x: 0, y: 0, hp: 0 }; // boss thế giới chưa có mục tiêu chung (updateMob: không thấy ai -> về chỗ)
// né Boss Sát thủ (Trợ Thủ danh.neSat — anh 03/11): hết quái mà boss đứng trong tầm boss thấy + NE_THEM -> sang chỗ cách boss tầm thấy + NE_XA
const NE_THEM = 300, NE_XA = 900;
const NHIM_GAN = 700;                 // nhím Săn Nhím Béo Phì (sannhim.js) cách mình ≤ chừng này: Trợ Thủ tạm dừng ở thôn / thành vẫn tự đánh nó (nhimGan)
const BTG_GAN = 900;                  // boss thế giới cách mình ≤ chừng này = đang đánh boss (Trợ Thủ: nhắm trước, không tự về thành — bossGan)
const CLICK_FX = 0.45;                // vòng sóng chỗ bấm đất sống 0,45 giây (World.draw)
const HIDE_ALPHA = 0.4;               // ẩn thân: nhân vật mình vẽ mờ 40 %
// Hiệu ứng cảnh "đẹp như bản gốc" — thử map 53 Ba Lăng trước (chủ server duyệt 22/11/2026: xem bằng mắt rồi mới quyết làm hết).
// Công tắc: settings.mapDep === false thì tắt hết (mặc định bật; không cần sửa main.js). Chỉ áp cho map có tên trong bảng;
// sương = độ đậm lớp 1 (lớp 2 mờ hơn, trôi ngược chiều), bong = bóng mềm dưới chân, bui = bụi dưới chân lúc chạy.
const MAP_DEP = { c53: { bong: true, bui: true } }; // chủ server 23/11: bỏ màng sương (suong) — chỉ giữ bóng + bụi; khóa = map.key (zone.map), Ba Lăng huyện zone 53 dùng bản đồ c53
const depCua = (w) => (w.P.settings.mapDep !== false ? MAP_DEP[String(w.map.key)] || null : null);
// 3 tấm vẽ sẵn 1 lần, dùng lại mọi khung (không tạo object mới mỗi khung): sương 512×256, bóng 64×32, bụi 32×32
let SUONG_C = null, BONG_C = null, BUI_C = null;
function suongVe() {
  if (SUONG_C) return SUONG_C;
  const c = document.createElement("canvas"); c.width = 512; c.height = 256;
  const g = c.getContext("2d");
  // màn sương nền đều (xám xanh lạnh — nền Ba Lăng sáng nên sương trắng tinh không đọc được, kiểm 00:57 23/11/2026) + đốm đậm trôi tạo vệt
  g.fillStyle = "rgba(224,231,240,0.38)"; g.fillRect(0, 0, 512, 256);
  for (const [x, y, r] of [[80, 140, 150], [240, 80, 170], [400, 160, 150], [160, 220, 130], [340, 60, 120], [480, 220, 130], [40, 60, 100], [300, 200, 140]]) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(232,238,246,0.62)"); gr.addColorStop(1, "rgba(232,238,246,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  SUONG_C = c; return c;
}
function bongVe() {
  if (BONG_C) return BONG_C;
  const c = document.createElement("canvas"); c.width = 64; c.height = 32;
  const g = c.getContext("2d");
  g.translate(32, 16); g.scale(1, 0.5);
  const gr = g.createRadialGradient(0, 0, 2, 0, 0, 30);
  gr.addColorStop(0, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
  BONG_C = c; return c;
}
function buiVe() {
  if (BUI_C) return BUI_C;
  const c = document.createElement("canvas"); c.width = 32; c.height = 32;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  gr.addColorStop(0, "rgba(216,196,168,0.85)"); gr.addColorStop(1, "rgba(216,196,168,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(16, 16, 15, 0, Math.PI * 2); g.fill();
  BUI_C = c; return c;
}
// ẩn thân báo cho người khác (anh 12/11 "tàng hình ng khác vẫn thấy, vào tống kim k có tác dụng"): mã giả trong danh sách bùa lợi gửi kèm nhịp (buaPhat — máy chủ
// lọc bl 1…99999, không cần sửa máy chủ); máy người khác thấy mã này thì không vẽ / không chọn được người đó (đồng đội thấy mờ), Tống Kim: bản chọn mục tiêu
// coi như vắng (tongkim.js dongBo)
export const AN_BL = 99990;
const TEXT_ROWS = 3, TEXT_MAX = 6;     // số sát thương bay trên 1 con: tối đa 3 hàng, 6 số cùng lúc (world.text)
const MOB_CAP = 16;                   // số quái cùng lúc trong bãi khi máy chủ không gửi canBang.soQuai (cau-hinh.json)
// quái đặc biệt (anh 27/10): tinh anh (tên xanh) sau mỗi tinhAnhMoi con, thủ lĩnh (trùm bãi, tên cam) sau mỗi thuLinhMoi con — đếm từ lúc hạ
// con trước (máy chủ gửi trong luat.canBang; GIỐNG may-chu/do.js gietQuai)
const TINH_ANH_MOI = 50, THU_LINH_MOI = 250;
// bản đồ dựng nguyên: quái sinh ở điểm đặt quái trong bán kính này quanh người chơi (khoảng cách ldist) — vùng ~ bằng ảnh cắt 7 × 7 vùng cũ
// (2688 × 2688 px, 65 con) để nhịp cày như bãi cũ
const DIEM_R = 2100;
const TA_MAU = "#6e96ff";            // tên tinh anh: xanh dương như quái hoàng kim của client
// màu tên người chơi theo phe đang theo (engine KNpc::PaintInfo, m_CurrentCamp — anh 31/10 "tên nhân vật hiển thị đúng màu chính tà trung lập theo
// client"): 0 chưa vào phái trắng, 1 chính phái cam 255,168,94, 2 tà phái hồng tím 255,146,255, 3 trung lập xanh lá 85,255,145
const PHE_MAU = ["#ffffff", "#ffa85e", "#ff92ff", "#55ff91"];
PHE_MAU[10] = "#ffa85e"; PHE_MAU[11] = "#ff92ff"; // Tống Kim (anh 05/11): phe Tống cam, phe Kim tím hồng như màu tên engine (máy chủ báo cp 10 / 11 — may-chu/the-gioi.js)
PHE_MAU[12] = "#ff92ff"; PHE_MAU[13] = "#55ff91"; // lôi đài (anh 15/11 — loidai.js): bên Giáp tím hồng, bên Ất xanh lục như client (máy chủ báo cp 12 / 13 cho tuyển thủ còn sống)
// tài khoản quản trị (anh 31/10 khuya "giữ nhân vật admin, thay đổi màu tên admin đặc trưng và vòng sáng admin" — chọn mẫu A): tên vàng kim + vòng
// sáng danh hiệu Võ lâm liên đấu Quán quân của client (vocong.js QT_VONG). Mình: World.laQt (main.js theo Net.me.admin); người khác: cờ qt máy chủ
// gửi (may-chu/the-gioi.js)
const QT_MAU = "#ffd700";
// tên phái NGẮN cho nhãn trên đầu (Huy 12:22 ngày 28/11/2026: chỉ tên phái trần, bỏ hậu tố phái/môn/Bang/Giáo — "Nga My", "Thúy Yên"; Vô Môn Phái giữ nguyên). Tra theo khóa phái vì hậu tố không tách bằng regex được ("Cái Bang", "Đường Môn" giữ nguyên cả chữ Bang/Môn). Chỉ dùng ở tenPhai (nhãn đầu); dữ liệu f.n và các khung khác không đổi.
const TEN_PHAI_NGAN = { shaolin: "Thiếu Lâm", tianwang: "Thiên Vương", tangmen: "Đường Môn", wudu: "Ngũ Độc", emei: "Nga My", cuiyan: "Thúy Yên", gaibang: "Cái Bang", tianren: "Thiên Nhẫn", wudang: "Võ Đang", kunlun: "Côn Lôn" };
// Tọa Vọng Vô Ngã / nội lực hộ thân % (anh 14/11 chốt): hiệu lực tối đa 99 % dù tổng kỹ năng + trang bị cao hơn — mỗi đòn luôn trừ ít nhất 1 % (làm tròn lên) vào sinh lực (guard)
const HO_THAN_MAX = 99;
// dòng bang mẫu 4 (anh 14/11): màu chức vụ theo bậc — bang chủ đỏ cam, trưởng lão vàng, đội trưởng xanh trời, đệ tử / ẩn sỹ / khác trắng (tránh trùng màu tên 3 phe);
// BH_CV_CHU: chữ chức mặc định -> mã (khi máy chủ không gửi mã); BH_RONG: bề ngang chữ đã đo (phông 13 đã nạp)
const BH_CV_MAU = { chu: "#ff7a5c", lao: "#ffd84e", doi: "#6fd3ff" };
const BH_CV_CHU = { "Bang chủ": "chu", "Trưởng Lão": "lao", "Đội trưởng": "doi" };
const BH_RONG = new Map();
const BH_RONG_TRAN = 3000; // tran muc cache be ngang chu — day thi xoa het, do lai (hanh vi san co)
const LOP_SANG_POOL_TRAN = 64; // tran muc pool silhouette chia se (A3) — duoi FIFO muc cu nhat
// FIXES (muc 1): may trang thai bac 0DELTA-4 (tnBacKe) DA GO HOAN TOAN.
// Chi ThichNghi (thich-nghi.js) quyet bac; World chi doc anh chup num tu
// main.js gan moi khung (this._tnSnap) hoac TN_SNAP_B0 khi chua co. Khong con
// bo dieu khien thu hai, khong con log "[TN]" thu hai, khong con fallback bac.
// tầm vòng sáng hỗ trợ của người khác = tầm chiêu của client × VONG_TAM (anh 31/10 "tăng hiệu quả vòng sáng nga mi, thiếu lâm, hiện tại phạm vi
// hơi nhỏ" — 180 -> 360 đơn vị client)
const VONG_TAM = 2;
// Trợ Thủ xoay vòng sáng Nga My (anh 03/11 — World.xoayVong): ô tay phải đổi vòng mỗi XOAY_GIAY giây; vòng vừa đổi còn tác dụng thêm thời gian
// trạng thái của client (vocong.js vongGiu) + VONG_DU (vòng sắp hết đúng lúc tới lượt thì khỏi chập chờn)
const XOAY_GIAY = 0.5, VONG_DU = 0.2;
const VONG_NM = 1.3; // vòng sáng Nga My: tầm × 1,3 nữa (anh 03/11 — World.tamVong)
// tên boss thế giới (drawMobLabel): tiền tố "Boss Hoàng Kim -" vàng 234,189,11 + tên đỏ 255,62,62 — 2 màu tên quái của engine KNpc::PaintInfo (quái
// hoàng kim / có vòng sáng; loại vàng 12–16 mạnh nhất); không trùng màu tên người chơi theo phe (cam / hồng tím / xanh lá)
const BTG_TIEN = "#eabd0b", BTG_MAU = "#ff3e3e", NHIM_MAU = "#ffd54a";
const RESPAWN = [4, 8];               // giây
const PLAYER_REVIVE = 3;
const DIE_TIME = 1.2;                 // hết động tác ngã (drawHero: Die 1,2 s) thì báo onRevive -> bảng "Bạn đã bị trọng thương!"
const HIT_FX = 63;                    // đạn của võ công đánh thường 53 (missles.txt "Công kích vật lý"): hình trúng đòn 刀剑爆炸.spr
const NAME_UP = 11;                   // chân chữ tên cao hơn đỉnh hình 11 điểm: dưới tên còn thanh máu (chân chữ + 5, cao 4) + 2
// WaitTime của skills.txt (đòn thường mã 53: 5) KHÔNG phải thời gian đứng chờ giữa 2 đòn: bảng mốc tốc độ của client (anh gửi 26/10) chỉ
// tính khung động tác (101 % = 8 khung = 2,25 đòn / giây). Bản đầu đứng thêm 5 vòng sau mỗi đòn / chiêu -> khựng, chậm hơn bảng (chỉ
// Tiểu Lý Phi Đao WaitTime 0 là đúng nhịp — anh báo 26/10)
const ATK_WAIT = 0;
const PICK = 30, DROP_MAX = 60;       // nhặt vật rơi khi tới cách ≤ 30 (px bản đồ web); số vật nằm trên đất tối đa
const LOOT_R = 360;                   // tự đánh: tự đi nhặt vật trong chừng này
// Trợ Thủ nhặt đồ (anh 27/10 "thấy bỏ đồ quá trời"; anh 28/10 "đánh 1 con quái xong lại khựng 1 lát"): hạ quái xong đánh con kế NGAY — bản
// 27/10 đứng chờ kết quả máy chủ (kèm nhịp sau, qua mạng chậm hơn) + 1,2 giây cho đồ rơi hẳn nên khựng sau mỗi con. Nay đồ rơi xuống đất
// xong thì bỏ dở con đang đánh (lúc giữa 2 đòn), đi nhặt hết trong phạm vi rồi mới đánh tiếp. Sinh lực dưới NHAT_MAU thì đánh tiếp, nhặt sau
const NHAT_MAU = 0.35;
// Trợ Thủ theo sau (tổ đội — anh 28/10 lần 4): cách người đang theo quá THEO_XA thì bỏ quái / đồ, chạy lại tới cách THEO_GAN; đứng gần thì đánh
// quái trong THEO_TIM quanh người đó. Đánh cùng mục tiêu với đội trưởng: bãi quái riêng -> con gần chỗ đội trưởng đang đánh nhất, trong
// THEO_MUC quanh chỗ đó; quái chung / Vượt Ải -> đúng con đội trưởng đang đánh (mã chung — World.mucDoi), đánh con đó thì chỉ bỏ khi cách người
// đang theo quá THEO_CUNG. Anh 02/11 ("theo sau cho đứng gần đội trưởng 1 chút, khoảng cách theo sau sát để đánh cùng 1 mục tiêu" — bản trước
// 260 / 110 / 420): không đánh, không nhặt mà cách quá THEO_SAT thì chạy lại sát người đó (cách THEO_GAN). Anh 03/11 ("nhặt đồ bị ảnh hưởng
// bởi theo sau … cho nó cơ chế nhặt xong rồi theo sau tiếp" — trước đi nhặt quá THEO_XA là bỏ chạy về, tới nơi lại đi nhặt mãi không tới): chỉ
// nhặt vật trong THEO_NHAT − 60 quanh người đang theo, đang đi nhặt thì chỉ bỏ khi cách người đó quá THEO_NHAT
const THEO_XA = 240, THEO_GAN = 45, THEO_SAT = 90, THEO_TIM = 160, THEO_CUNG = 360, THEO_MUC = 320, THEO_NHAT = 480;
// cờ đội trưởng (anh 28/10 lần 6): đội còn nhận người -> hình "đội ngũ mở" của client (\spr\npcres\style\menustate01.spr — cong-cu/dung-co-doi.js,
// dải khung + { w, h, cx, cy, n, ms }) trên đầu đội trưởng, như engine KNpcRes::DrawMenuState: tâm hình cao hơn khối tên / thanh máu 40 điểm
// client, chạy vòng các khung. Tải 1 lần lúc cần. Giao dịch (anh 30/10 — may-chu/giao-dich.js): đang mở giao dịch = menustate02, đang giao dịch =
// menustate03 (nguyên bảo) — engine chỉ có 1 trạng thái menu nên 1 cờ: đang giao dịch > mở giao dịch > đội mở
const CO = {};
function coAnh(ten) {
  if (!CO[ten]) {
    const C = (CO[ten] = { ok: false, img: new Image(), m: null });
    fetch(`assets/web/npc/${ten}.json`).then((r) => r.json()).then((m) => { C.m = m; C.img.onload = () => (C.ok = true); C.img.src = `assets/web/npc/${ten}.png`; }).catch(() => {});
  }
  return CO[ten].ok ? CO[ten] : null;
}
// nhẫn / dây chuyền / ngọc bội (mã loại món của client 3 / 4 / 9 — SLOT_OF): Trợ Thủ "chỉ nhặt trang sức"
const laTrangSuc = (k) => [3, 4, 9].includes((ItemDB.item(k) || {}).t);
// người chơi khác: vẽ trễ (giây) = độ chậm lớn nhất gần đây của tin tới (so với lần tới nhanh nhất) + khoảng cách 2 mốc + OTHER_DU — đủ để
// lúc nào cũng có 2 mốc mà nội suy; tối đa 3 giây. Độ chậm nhớ lâu rồi quên dần (× OTHER_LAG_KEEP mỗi lần nhận). Anh 02/11 ("giữa 2 acc vẫn
// còn khoảng lag và delay"): mốc 10 lần / giây (main.js SAMPLE_MS — bản trước 4), dư 0,05 (bản trước 0,1), nhớ × 0,98 (mốc dày hơn) -> vẽ trễ
// khoảng 0,25 giây thay vì 0,48
// OTHER_LAG_GIAM (độ mượt bước 1, 13/11 tối): độ chậm quên dần theo thời gian — × 0,76 mỗi giây (nửa đời ~2,5 giây), không theo số tin nhận (mốc 4–20 lần / giây)
const OTHER_DELAY_MAX = 3, OTHER_LAG_KEEP = 0.98, OTHER_DU = 0.05, OTHER_LAG_GIAM = 0.76;
// đồng hồ vẽ êm (anh 05/11 "nâng mượt thêm 1 xíu, sắp mở pk" — đo mạng lúc nhanh lúc chậm: 10 lần đứng hình / 19 giây, chạy bù 121–228 điểm/giây):
// thời điểm vẽ không nhảy theo độ chậm nữa mà bám dần — nhanh tối đa VE_NHANH, chậm tối đa VE_CHAM (theo lệch × VE_BAM mỗi giây); còn dưới VE_SAP_HET
// giây mốc phía trước thì chậm lại; hết mốc thì dừng ở mốc cuối (tin tới thì đi tiếp — không nhảy); lệch quá VE_DAT giây (mới thấy, tải lại trang,
// mất tin lâu) thì đặt thẳng. Dùng chung cho quái chung theo chủ bãi (quaichung.js). GIU_CHAY: dừng ngắn hơn chừng này vẫn giữ động tác chạy
export const VE_NHANH = 1.08, VE_CHAM = 0.85, VE_BAM = 2, VE_SAP_HET = 0.06, VE_DAT = 1;
// anh 06/11 ("quái đánh … không có tính đều đặn"): lệch dưới VE_LUOI giây thì đồng hồ vẽ chạy đúng nhịp (× 1) — không nhanh / chậm theo từng chút đổi
// của độ chậm mạng (nhịp vung đòn, bước chạy đều hơn); lệch hơn thì bám như cũ phần vượt
const VE_LUOI = 0.03;
// Nhảy xa = dịch chuyển tức thời (chết về thành, đổi map, Thần Hành Phù — máy chủ
// gửi nội suy 1 giây cho cả đoạn nhảy): đặt thẳng, không nội suy + không kẹp VE_CAP
// (trước đây xác chết "lướt" về thành nhiều giây). Ngưỡng = ngưỡng "dịch tức thời"
// của máy chủ (snapshot dai > 600); di chuyển thật giữa 2 mốc không bao giờ tới
// 600 (bot ≤ ~200/nhịp hiện diện, người chạy + ngựa < ~150/mốc).
const NHAY_XA = 600;
// Kẹp tốc độ vẽ người khác (độ mượt bước 2, 29/11): vị trí vẽ không nhảy quá VE_CAP px trong 1 bước logic (1/30 giây) — đứng yên rồi vọt / mốc thưa tới muộn thì đuổi êm thay vì nhảy 1 bước; tele / đổi map / tải lại trang (mốc mới sau reset) không kẹp.
const VE_CAP = 20;
// DI-EM 05/12/2026 (staging, học Yulgang viết lại — mỗi cách 1 cờ, BẬT MẶC ĐỊNH từ 06/12/2026 theo lệnh "giải quyết đi"):
// cờ đọc từ query (?diDung=0 / ?diQuay=0 để TẮT từng cách — đường lui so sánh/lui nhanh)
// hoặc ghi đè lúc chạy qua VL.diEm (drill bật/tắt giữa chừng trong cùng 1 trang).
const DI_EM_QS = (() => { try { const q = new URLSearchParams(location.search); return { dung: q.get("diDung") !== "0", quay: q.get("diQuay") !== "0" }; } catch { return { dung: true, quay: true }; } })();
const diEm = (k) => { try { const v = globalThis.VL && globalThis.VL.diEm; if (v && typeof v[k] === "boolean") return v[k]; } catch {} return !!DI_EM_QS[k]; };
// Dừng êm (ý SpeedSlowByDistance): trần bước đuổi theo co dần theo quãng còn lại dd —
// còn xa thì đủ VE_CAP, gần mốc thì bước nhỏ dần, tới mốc dừng êm thay vì bước đều rồi
// đứng khựng (bậc thang S1). Chỉ qua nhánh kẹp (dd > VE_CAP); bước thường không đổi.
const DI_EM_DUNG_QUANG = 60, DI_EM_DUNG_SAN = 0.25;
function capEm(dd) { return VE_CAP * Math.max(DI_EM_DUNG_SAN, Math.min(1, dd / DI_EM_DUNG_QUANG)); }
// Quay êm (ý StartRotateLerpSpeed): hướng VL1 là 8 hàng sprite rời rạc nên không nội suy
// góc vẽ được — làm mượt véc-tơ hướng (trung bình hàm mũ) rồi mới lượng tử 8 hướng:
// đi thẳng y hệt cũ; rẽ thì đi qua hướng trung gian trong 2–4 bước thay vì nhảy 2–3 hướng
// một lúc; rung quanh ranh giới hướng bị trung bình triệt tiêu. Véc-tơ chạy trong không gian
// (dx, 2*dy) như dirOf vẫn nhận. Trạng thái theo thực thể, gieo từ hướng hiện tại, xóa khi
// dịch chuyển / hướng lấy từ mốc (đánh / đứng) để lần chạy sau gieo lại từ hướng mốc.
const DI_EM_QUAY_ALPHA = 0.45;
function huongEm(e, dx, dy2) {
  const L = Math.hypot(dx, dy2);
  if (L < 0.001) return e.dir;
  const tx = dx / L, ty = dy2 / L;
  let sx = e._hx, sy = e._hy;
  if (sx == null || sy == null || !Number.isFinite(sx) || !Number.isFinite(sy)) { const g = (e.dir | 0) * Math.PI / 4; sx = -Math.sin(g); sy = Math.cos(g); }
  sx += (tx - sx) * DI_EM_QUAY_ALPHA; sy += (ty - sy) * DI_EM_QUAY_ALPHA;
  const m = Math.hypot(sx, sy);
  if (m < 0.2) { sx = tx; sy = ty; } else { sx /= m; sy /= m; }
  e._hx = sx; e._hy = sy;
  return dirOf(sx, sy);
}
function xoaHuongEm(e) { e._hx = null; e._hy = null; }
// bot Tống Kim (World._mocBot — 1 đồng hồ cả trận): độ chậm quên chậm hơn (× BOT_NHO mỗi 0,1 giây), dư BOT_DU — máy chủ trận chạy não 20 bot hay hụt
// khung (tin cách 120–220 ms), đo thử: hết mốc 1,2 % -> 0,3 % khung, trễ thêm ~40 ms. Soát lần 2 06/11: trước đó quên theo từng dòng bot (nhanh hơn
// nhiều); sửa quên theo thời gian, đo lại (kt-tkm, 10 bot / phe, trễ giả): hết mốc 1,6 % -> 0 %, trễ vẽ trung vị ~280 -> ~370 ms
const BOT_NHO = 0.99, BOT_DU = 0.08;
const GIU_CHAY = 0.2;
// bước đồng hồ vẽ êm: vt = thời điểm đang vẽ, dich = thời điểm nên vẽ, cuoi = mốc mới nhất đã có, dt = thời gian trôi -> vt mới
export function buocVe(vt, dich, cuoi, dt) {
  if (vt == null || !Number.isFinite(vt) || Math.abs(dich - vt) > VE_DAT) return Math.min(dich, cuoi);
  const l = dich - vt, du = Math.sign(l) * Math.max(0, Math.abs(l) - VE_LUOI);
  let k = Math.max(VE_CHAM, Math.min(VE_NHANH, 1 + du * VE_BAM));
  if (cuoi - vt < VE_SAP_HET) k = Math.min(k, VE_CHAM);
  return Math.max(vt, Math.min(vt + dt * k, cuoi));
}
// thời gian 1 đòn thường: "Tốc độ đánh +%" của đồ rút ngắn (vd +25 % -> 18 / 1,25 vòng)
const atkDurOf = (st) => R.atkFrames(18, st.atkSpeed) * TICK; // mốc tốc độ đánh như client (rules.atkFrames)
// dòng của bùa hại người phe kia cộng vào chỉ số của mình (bonus — Tống Kim / lôi đài)
const BUA_CHI_SO = /^(fastwalkrun_p|attackspeed_v|attackspeed_yan_v|castspeed_v|castspeed_yan_v|lifereplenish_v|manareplenish_v|rangedamagereturn_p|meleedamagereturn_p)$/;

let seed = (Date.now() % 2147483647) || 1;
export const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
const rnd = (a, b) => a + rand() * (b - a);
const pick = (a) => a[Math.floor(rand() * a.length)];

// Chữ kiểu client: font VK Sans Serif của client (Vn.fon, assets/ui/hud/font), viền đen 1 điểm quanh nét như
// KCanvas::DrawFontWithBorder. Tọa độ làm tròn để nét bitmap không nhòe.
// Anh 06/11 Tống Kim ("giật 3–9 fps", máy Intel UHD 770): mỗi chữ vẽ 9 lần (8 viền + 1) — trận ~100 bot / quân có tên + máu + chức là 900–1.800 lần
// vẽ chữ mỗi khung, card đồ họa gánh không nổi. Nay chữ (nội dung + màu + cỡ + căn lề) vẽ 1 lần rồi giữ lại, mỗi khung chỉ dán. Font client chưa nạp
// xong (document.fonts) thì vẽ thẳng như cũ, không giữ chữ font thay thế
// Anh đo lần 4 (06/11 — Công cụ thử "Đo giật"): ẩn tên / máu FPS 34 -> 58 dù đã giữ ảnh từng chữ — mỗi chữ 1 canvas riêng = 1 "texture" riêng, card đổi
// nguồn ~100 lần mỗi khung. Nay MỌI chữ vẽ chung vào 1 canvas lớn (BANG — xếp theo hàng; card dán từ cùng 1 nguồn, gộp 1 lượt); đầy thì xóa làm lại
// Anh 06/11 lần 5 ("tên của 1 số NPC và bot lỗi hay sao ấy" — ảnh: "Phó tướng" mất chữ "ướ" thành khối đen, tên bot có ô đen ở góc): soát trên chính máy anh
// (Edge, Intel UHD 770 — canvas vẽ bằng card đồ họa) đọc lại bảng chữ giữa trận bắt được ô hỏng ngay lúc vẽ: "_VoDanh_" thành "_Vo▮ê▮h_", "Kim binh (Chậm)"
// mất "ậ" — card thỉnh thoảng tô sai / sót nét ở lần tô màu (lần viền đen vẫn đủ). Vẽ thẳng mỗi khung thì khung sau vẽ lại nên không ai thấy; giữ trong bảng
// thì sai mãi. Nay chữ mới vẽ 9 lần trên canvas nháp vẽ bằng CPU (NHAP — willReadFrequently: không qua card đồ họa) rồi dán 1 lần vào ô đã xóa sạch của bảng;
// ô theo khung font (fontBoundingBox* của font + đường chân chữ đang dùng) × bề ngang chữ (measureText().width theo căn lề), cộng phần nét lấn ra ngoài
// (dấu chồng cao, ký hiệu font khác: †, ™, ๖ۣۜ …), chừa DEM điểm mỗi bên + bề dày viền; bảng đầy thì lấy canvas mới (không xóa canvas đang được dán dở trong
// khung); card mất ngữ cảnh thì bỏ bảng làm lại; chữ có ký tự thuộc phần font chưa nạp xong (IBM Plex Mono tách theo bảng mã) thì vẽ thẳng tới lúc nạp xong.
// Canvas vẽ phóng (điện thoại dpr 2, màn 125 %, phóng cảnh): ô chữ vẽ đúng tỉ lệ đó rồi dán khớp từng điểm ảnh màn (trước dán ảnh chữ 1× phóng lên -> mờ)
const BANG_W = 2048, BANG_H = 1024, VIEN = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]], DEM = 4;
let BANG = null, NHAP = null; // BANG: { c, g, x, y, h (cao hàng đang xếp), m: Map(khóa -> { c, sx, sy, w, h, ox, oy, tw }) }; NHAP: { c, g } canvas nháp CPU
const NAP = new Set(); // chữ đã nhờ document.fonts.load (phần font chưa nạp) — nhờ 1 lần
const chuFont = (px) => `${px}px "VK Sans Serif ${px}", "IBM Plex Mono", monospace`;
// CHAN1-A5(f): be ngang chu (px, chuoi) giu san trong BH_RONG; chi cache khi phong da nap.
// ctx.font duoc dat thanh chuFont(px) khi phai do (chi tren duong miss) — noi goi khong can dat truoc.
function rongChu(ctx, s, px) {
  const khoa = px + "|" + s;
  let v = BH_RONG.get(khoa);
  if (v == null) {
    const f = chuFont(px); ctx.font = f; v = ctx.measureText(s).width;
    if (typeof document === "undefined" || !document.fonts || document.fonts.check(f, s)) { if (BH_RONG.size > BH_RONG_TRAN) BH_RONG.clear(); BH_RONG.set(khoa, v); }
  }
  return v;
}
function veChu(g, s, x, y, color) { g.fillStyle = "#000"; for (const [dx, dy] of VIEN) g.fillText(s, x + dx, y + dy); g.fillStyle = color; g.fillText(s, x, y); }
function bangChu() {
  if (BANG && BANG.g.isContextLost && BANG.g.isContextLost()) BANG = null;
  if (!BANG) {
    const c = document.createElement("canvas"); c.width = BANG_W; c.height = BANG_H;
    const B = { c, g: c.getContext("2d"), x: 0, y: 0, h: 0, m: new Map() };
    c.addEventListener("contextlost", () => { if (BANG === B) BANG = null; });
    BANG = B;
  }
  if (!NHAP) { const c = document.createElement("canvas"); NHAP = { c, g: c.getContext("2d", { willReadFrequently: true }) }; }
  return BANG;
}
// chữ mới -> ô trong bảng { c, sx, sy, w, h, ox, oy (điểm neo trong ô, điểm ảnh màn), tw (bề ngang chữ) } | null (vẽ thẳng); k = tỉ lệ canvas đích
function oChu(B, khoa, s, font, color, px, al, bl, k) {
  let coFont = false; try { coFont = document.fonts.check(font, s); } catch { coFont = false; } // chuỗi phông hỏng không được ném (từng giết vòng vẽ)
  if (!coFont) { if (!NAP.has(font + s)) { if (NAP.size > 500) NAP.clear(); NAP.add(font + s); try { document.fonts.load(font, s).catch(() => {}); } catch {} } return null; }
  const N = NHAP, g = N.g;
  g.setTransform(1, 0, 0, 1, 0, 0); g.font = font; g.textAlign = al; g.textBaseline = bl;
  const m = g.measureText(s), tw = m.width;
  const fa = Number.isFinite(m.fontBoundingBoxAscent) ? m.fontBoundingBoxAscent : px, fd = Number.isFinite(m.fontBoundingBoxDescent) ? m.fontBoundingBoxDescent : px * 0.3;
  const x0 = al === "center" ? -tw / 2 : al === "right" || al === "end" ? -tw : 0; // mép trái chữ so với điểm neo (start / end: chữ trái -> phải)
  const L = Math.max(-x0, m.actualBoundingBoxLeft || 0), R = Math.max(x0 + tw, m.actualBoundingBoxRight || 0);
  const A = Math.max(fa, m.actualBoundingBoxAscent || 0), D = Math.max(fd, m.actualBoundingBoxDescent || 0);
  const p = DEM + Math.ceil(k), ox = p + Math.ceil(L * k), oy = p + Math.ceil(A * k), w = ox + Math.ceil(R * k) + p, h = oy + Math.ceil(D * k) + p;
  if (!(w > 0 && h > 0) || w > BANG_W || h > 256) return null;
  N.c.width = w; N.c.height = h; // đặt cỡ = xóa trắng nháp (trạng thái vẽ đặt lại dưới)
  g.font = font; g.textAlign = al; g.textBaseline = bl;
  g.setTransform(k, 0, 0, k, ox, oy); veChu(g, s, 0, 0, color); g.setTransform(1, 0, 0, 1, 0, 0);
  if (B.x + w > BANG_W) { B.x = 0; B.y += B.h + 1; B.h = 0; } // hàng mới
  if (B.y + h > BANG_H) { BANG = null; B = bangChu(); } // đầy: bảng mới
  B.g.clearRect(B.x, B.y, w, h);
  B.g.drawImage(N.c, 0, 0, w, h, B.x, B.y, w, h);
  const n = { c: B.c, sx: B.x, sy: B.y, w, h, ox, oy, tw }; B.m.set(khoa, n);
  B.x += w + 1; B.h = Math.max(B.h, h);
  return n;
}
function jxText(ctx, s, x, y, color, px = 13) {
  s = String(s);
  const font = chuFont(px), al = ctx.textAlign, bl = ctx.textBaseline;
  x = Math.round(x); y = Math.round(y);
  const T = typeof document !== "undefined" && document.fonts && ctx.getTransform ? ctx.getTransform() : null, k = T ? T.a : 0;
  if (k > 0 && T.d === k && !T.b && !T.c) { // canvas chỉ dời + phóng đều (cảnh game)
    const B = bangChu(), khoa = `${px}|${color}|${al}|${bl}|${k}|${s}`, n = B.m.get(khoa) || oChu(B, khoa, s, font, color, px, al, bl, k);
    if (n) { // dán ô: điểm neo rơi đúng điểm ảnh màn, 1 điểm ảnh ô = 1 điểm ảnh màn
      const dx = Math.round(k * x + T.e) - n.ox, dy = Math.round(k * y + T.f) - n.oy;
      ctx.drawImage(n.c, n.sx, n.sy, n.w, n.h, (dx - T.e) / k, (dy - T.f) / k, n.w / k, n.h / k);
      return n.tw; // -> bề ngang chữ (label)
    }
  }
  ctx.font = font;
  veChu(ctx, s, x, y, color);
  return ctx.measureText(s).width;
}
// bảng hiệu bày bán của client (摆摊广告条.ini — win.json bienhieu: mảnh trái 18 + giữa kéo dài + phải 18, cao 20, chữ vàng TextColor) — nạp 1 lần
let BH = null;
function bhAnh(P) {
  if (BH) return BH.ok ? BH : null;
  const M = P.win && P.win.M && P.win.M.bienhieu && P.win.M.bienhieu.sec.Main;
  if (!M) { BH = { ok: false }; return null; }
  BH = { ok: false, mau: `rgb(${(M.textColor || [255, 217, 78]).join(",")})` };
  let con = 3;
  for (const [k, f] of [["L", "headImageLeft"], ["M", "headImageMid"], ["R", "headImageRight"]]) { const im = new Image(); im.onload = () => { if (!--con) BH.ok = true; }; im.src = P.win.base + M[f].file; BH[k] = im; }
  return null;
}

// Bẫy bản nhái (anh 11/11: "thêm vào các câu troll, mỉa mai để khi họ copy về thì nó chạy trên web của họ" -> "Làm luôn" — README lượt 73): chạy ở
// tên miền KHÁC tên miền bản gốc / máy thử / mạng LAN (tự kiểm riêng bằng mã băm djb2 — không dùng chung main.js mienDung / net.js mienMay mà bản
// nhái đã gỡ) thì sau 15–25 phút chơi (bản nhái thử vài phút không thấy), cứ 6–10 phút 1 câu ở khung chat hệ thống (câu 1 + 5 thêm ở ô chữ đỏ dưới
// khung chat). Chỉ hiện chữ — không chặn, không phá máy / dữ liệu người chơi bên đó, không tự chuyển trang. Ở tên miền của anh: kiểm 1 lần rồi thôi.
// Câu viết dạng mã số (_mc, mỗi câu 1 khóa) — tìm chữ không ra. ĐỔI TÊN MIỀN BẢN GỐC thì thêm mã băm djb2 mới vào NHA_GIO (cùng lúc với
// main.js mienDung + net.js mienMay), không thì người chơi của anh cũng thấy câu.
const _d2 = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) + s.charCodeAt(i)) >>> 0; return h; };
const NHA_GIO = [1080360492, 3152482207, 906931598, 244220258, 193442122]; // Mot Thoi Ky Niem (S2), Mot Thoi Ky Niem (S1 — anh 12/11), localhost (cả *.localhost), [::1], ::1
const _mc = (a, k) => String.fromCharCode(...a.map((c, i) => c ^ ((k + i * 13) & 0xff)));
const CAU_GIO = [
  [0x2d, [126,95,53,34,4,28,91,230,117,219,143,223,161,7799,154,208,159,7849,121,4,82,86,162,40,69,17,7832,237,185,240,70,224,129,56,138,212,72,106,119,77,21,245,111,15,91,86,403,7747,189,242,214,170,185,254,143,151,37,90,122,67,25,4,169,25,77,22,103,249,143,142,249,7787,187,194,136,7725,106,44,3,67,14,126,100,7,29,25,255,182,193,199,220,167,189,136,128,46,98,104,64]], // Server này chạy bản chép của Mot Thoi Ky Niem do chủ server làm. Bản gốc: Mot Thoi Ky Niem
  [0x71, [50,22,98,232,133,213,222,161,188,198,135,104,225,58,73,92,32,32,51,68,85,225,231,117,217,150,466,352,7742,137,215,103,240,119,11,76,167,63,127,1,7842,239,179,203,197,73,233]], // Chép game thì nhanh, chép được cái tâm mới khó.
  [0x13, [81,7811,67,26,32,7813,2,78,13,7779,244,130,204,7697,185,246,141,152,7760,126,55,72,209,30,7828,120,372,144,6,172,250,85,147,174,170,187,158,212,8213,46,122,76,88,43,33,124,10,30,384,253,189,233,195,182,189,245,168,212,37,81,107,94,85,109,5,64,1,7893,234,186]], // Bản gốc vừa cập nhật là ở đây có ngay — admin chăm Ctrl+C, Ctrl+V lắm.
  [0x5b, [22,7871,28,162,227,7739,199,150,139,181,178,202,181,254,104,62,89,89,101,48,7932,2,89,235,7752,201,129,154,180,177,147,152,158,122,53,76,207,69,105,58,7874,25,93,173,228,69,223,217,235,172,7748,157,216,44,109,78,86,47,109,46,21,27,239,233,187,222,71,172,168,252,216,214,119,121,7842,68,80,106]], // Mỗi lần chủ server ra bản mới, server này lại 'sáng tạo' theo trong vòng 1 tiếng.
  [0x66, [43,6,7761,227,186,196,220,352,167,251,138,7766,108,47,123,7928,85,111,112,54,2,7864,237,177,253,195,7781,229,188,184,348,7716,111,51,84,76,26,36,60,136,30,65,168,230,145,155,143,170,186,132,132,211,110,98,71,90,90,37,43,75,29,13,235]], // Muốn chơi bản gốc, khỏi chờ người ta chép: Mot Thoi Ky Niem
  [0x39, [116,7935,60,90,77,29,230,249,196,142,7780,232,452,0,150,220,101,99,215,94,29,41,63,7881,28,94,227,313,203,146,221,7791,183,198,148,7889,110,58,76,92,46,7917,53,15,85,179,175,232,192,7689,173,183,243]], // Mẹo: game ở đây luôn chậm hơn bản gốc khoảng 1 tiếng.
];
let _gio = null; // null: chưa kiểm · false: tên miền nhà — thôi · { t, i }: lúc câu kế, câu kế
function _nhipGio(P, t) {
  return; // chủ server: go bay ban nhai (cau troll khi chay tren ten mien khac)
  if (!_gio) {
    const h = String(location.hostname || "").toLowerCase(), p = h.split(".");
    const lan = p.length === 4 && p.every((x) => /^\d{1,3}$/.test(x)) && (p[0] === "127" || p[0] === "10" || (p[0] === "192" && p[1] === "168") || (p[0] === "172" && +p[1] >= 16 && +p[1] <= 31));
    if (lan || NHA_GIO.includes(_d2(h)) || NHA_GIO.includes(_d2(p[p.length - 1]))) { _gio = false; return; }
    _gio = { t: t + (900 + Math.random() * 600) * 1000, i: 0 };
  }
  if (t < _gio.t || !P || !P.hud) return;
  const i = _gio.i++ % CAU_GIO.length, c = _mc(CAU_GIO[i][1], CAU_GIO[i][0]);
  try { P.hud.chat("CH_SYSTEM", "", c); if (i === 0 || i === 4) P.hud.canh(c); } catch {}
  _gio.t = t + (360 + Math.random() * 240) * 1000;
}

// Bảng màu 10 kiểu vòng chuyển sinh (Huy chốt 15:58 ngày 27/11/2026: 4 kiểu Tứ Linh; lệnh 29/11/2026: thêm 6 màu khác rõ 4 màu cũ,
// nhìn phân biệt được dưới chân. Chọn lúc chuyển sinh 16:16 — may-chu/chuyen-sinh.js KIEU_VONG, lưu h.vongKieu, người khác xem qua p.vongKieu — snapshot the-gioi.js gửi vongKieu, KHÔNG dùng p.vk vì vk là id sáng vũ khí P4). Kiểu không hợp lệ -> Long lam.
const VONG_KIEU = {
  long: { dang: "vay", // Long — lam
    canh: ["rgba(96, 214, 248, 0.95)", "rgba(32, 132, 206, 0.92)", "rgba(10, 46, 112, 0.94)"],
    vien: "rgba(216, 233, 255, 0.95)", gan: "rgba(230, 244, 255, 0.55)",
    khac: "rgba(228, 240, 255, 0.85)", khacDiem: "rgba(238, 246, 255, 0.95)",
    nu: ["rgba(70, 220, 212, 0.95)", "rgba(16, 120, 158, 0.95)"], nuBen: "rgba(38, 170, 190, 0.92)",
    quau: "rgba(90, 200, 255, 0.10)", vong: "rgba(205, 228, 255, 0.75)", vongMo: "rgba(140, 190, 240, 0.35)",
    ngoc: "rgba(120, 220, 255, 0.9)", nen: "rgba(120, 210, 255, 0.55)", nenMo: "rgba(120, 210, 255, 0.30)",
  },
  lan: { dang: "sen", // Lân — vàng
    canh: ["rgba(255, 233, 168, 0.95)", "rgba(245, 184, 29, 0.92)", "rgba(138, 90, 0, 0.94)"],
    vien: "rgba(255, 243, 208, 0.95)", gan: "rgba(255, 244, 214, 0.55)",
    khac: "rgba(255, 240, 200, 0.85)", khacDiem: "rgba(255, 250, 225, 0.95)",
    nu: ["rgba(255, 220, 120, 0.95)", "rgba(180, 120, 20, 0.95)"], nuBen: "rgba(220, 170, 60, 0.92)",
    quau: "rgba(255, 210, 110, 0.10)", vong: "rgba(255, 238, 200, 0.75)", vongMo: "rgba(240, 200, 120, 0.35)",
    ngoc: "rgba(255, 217, 77, 0.9)", nen: "rgba(255, 210, 110, 0.55)", nenMo: "rgba(255, 210, 110, 0.30)",
  },
  quy: { dang: "la", // Quy — xanh lục
    canh: ["rgba(125, 232, 176, 0.95)", "rgba(47, 168, 102, 0.92)", "rgba(11, 77, 51, 0.94)"],
    vien: "rgba(226, 255, 233, 0.95)", gan: "rgba(230, 255, 238, 0.55)",
    khac: "rgba(230, 255, 238, 0.85)", khacDiem: "rgba(240, 255, 244, 0.95)",
    nu: ["rgba(90, 220, 160, 0.95)", "rgba(20, 130, 100, 0.95)"], nuBen: "rgba(50, 180, 130, 0.92)",
    quau: "rgba(110, 230, 170, 0.10)", vong: "rgba(215, 250, 228, 0.75)", vongMo: "rgba(150, 210, 170, 0.35)",
    ngoc: "rgba(92, 232, 154, 0.9)", nen: "rgba(110, 230, 170, 0.55)", nenMo: "rgba(110, 230, 170, 0.30)",
  },
  phung: { dang: "longvu", // Phụng — đỏ tím
    canh: ["rgba(255, 179, 200, 0.95)", "rgba(226, 58, 110, 0.92)", "rgba(90, 14, 60, 0.94)"],
    vien: "rgba(255, 224, 234, 0.95)", gan: "rgba(255, 232, 240, 0.55)",
    khac: "rgba(255, 228, 236, 0.85)", khacDiem: "rgba(255, 240, 246, 0.95)",
    nu: ["rgba(230, 130, 200, 0.95)", "rgba(140, 40, 140, 0.95)"], nuBen: "rgba(190, 90, 170, 0.92)",
    quau: "rgba(255, 140, 190, 0.10)", vong: "rgba(255, 220, 232, 0.75)", vongMo: "rgba(230, 150, 190, 0.35)",
    ngoc: "rgba(255, 126, 176, 0.9)", nen: "rgba(255, 140, 190, 0.55)", nenMo: "rgba(255, 140, 190, 0.30)",
  },
  do: { dang: "lua", // Hỏa — đỏ tươi (khác Phụng đỏ tím: đỏ thuần, không hồng)
    canh: ["rgba(255, 120, 130, 0.95)", "rgba(230, 40, 50, 0.92)", "rgba(120, 10, 25, 0.94)"],
    vien: "rgba(255, 220, 225, 0.95)", gan: "rgba(255, 230, 232, 0.55)",
    khac: "rgba(255, 225, 228, 0.85)", khacDiem: "rgba(255, 240, 242, 0.95)",
    nu: ["rgba(255, 90, 90, 0.95)", "rgba(170, 20, 35, 0.95)"], nuBen: "rgba(210, 60, 65, 0.92)",
    quau: "rgba(255, 90, 90, 0.10)", vong: "rgba(255, 205, 210, 0.75)", vongMo: "rgba(240, 140, 145, 0.35)",
    ngoc: "rgba(255, 80, 80, 0.9)", nen: "rgba(255, 100, 100, 0.55)", nenMo: "rgba(255, 100, 100, 0.30)",
  },
  cam: { dang: "kiem", // Dương — cam (khác Lân vàng: cam đậm, không vàng)
    canh: ["rgba(255, 205, 140, 0.95)", "rgba(245, 140, 30, 0.92)", "rgba(140, 70, 0, 0.94)"],
    vien: "rgba(255, 238, 210, 0.95)", gan: "rgba(255, 240, 215, 0.55)",
    khac: "rgba(255, 236, 205, 0.85)", khacDiem: "rgba(255, 248, 228, 0.95)",
    nu: ["rgba(255, 175, 90, 0.95)", "rgba(185, 95, 15, 0.95)"], nuBen: "rgba(225, 140, 55, 0.92)",
    quau: "rgba(255, 170, 90, 0.10)", vong: "rgba(255, 230, 195, 0.75)", vongMo: "rgba(240, 180, 110, 0.35)",
    ngoc: "rgba(255, 160, 60, 0.9)", nen: "rgba(255, 165, 80, 0.55)", nenMo: "rgba(255, 165, 80, 0.30)",
  },
  chanh: { dang: "sao", // Chanh — vàng chanh (khác Lân vàng ấm: vàng pha lục, chanh)
    canh: ["rgba(235, 255, 150, 0.95)", "rgba(190, 220, 40, 0.92)", "rgba(90, 110, 5, 0.94)"],
    vien: "rgba(245, 255, 210, 0.95)", gan: "rgba(246, 255, 215, 0.55)",
    khac: "rgba(242, 255, 205, 0.85)", khacDiem: "rgba(250, 255, 230, 0.95)",
    nu: ["rgba(220, 240, 110, 0.95)", "rgba(140, 170, 25, 0.95)"], nuBen: "rgba(185, 205, 65, 0.92)",
    quau: "rgba(220, 240, 110, 0.10)", vong: "rgba(240, 250, 200, 0.75)", vongMo: "rgba(205, 225, 120, 0.35)",
    ngoc: "rgba(210, 235, 70, 0.9)", nen: "rgba(215, 235, 90, 0.55)", nenMo: "rgba(215, 235, 90, 0.30)",
  },
  ngoc: { dang: "song", // Ngọc — lục lam (khác Long lam: pha lục rõ; khác Quy lục: pha lam)
    canh: ["rgba(130, 245, 225, 0.95)", "rgba(35, 195, 175, 0.92)", "rgba(5, 95, 95, 0.94)"],
    vien: "rgba(215, 255, 250, 0.95)", gan: "rgba(218, 255, 250, 0.55)",
    khac: "rgba(210, 252, 245, 0.85)", khacDiem: "rgba(232, 255, 252, 0.95)",
    nu: ["rgba(110, 230, 205, 0.95)", "rgba(25, 150, 140, 0.95)"], nuBen: "rgba(65, 195, 175, 0.92)",
    quau: "rgba(110, 230, 205, 0.10)", vong: "rgba(200, 250, 242, 0.75)", vongMo: "rgba(130, 215, 200, 0.35)",
    ngoc: "rgba(90, 225, 200, 0.9)", nen: "rgba(100, 225, 200, 0.55)", nenMo: "rgba(100, 225, 200, 0.30)",
  },
  tim: { dang: "tinh", // Tím (khác Phụng đỏ tím: tím thuần, không hồng)
    canh: ["rgba(225, 170, 255, 0.95)", "rgba(165, 80, 235, 0.92)", "rgba(70, 15, 120, 0.94)"],
    vien: "rgba(240, 225, 255, 0.95)", gan: "rgba(242, 230, 255, 0.55)",
    khac: "rgba(238, 228, 255, 0.85)", khacDiem: "rgba(246, 240, 255, 0.95)",
    nu: ["rgba(205, 140, 250, 0.95)", "rgba(125, 50, 190, 0.95)"], nuBen: "rgba(170, 95, 220, 0.92)",
    quau: "rgba(205, 140, 250, 0.10)", vong: "rgba(232, 215, 255, 0.75)", vongMo: "rgba(195, 150, 235, 0.35)",
    ngoc: "rgba(190, 120, 245, 0.9)", nen: "rgba(195, 140, 245, 0.55)", nenMo: "rgba(195, 140, 245, 0.30)",
  },
  bac: { dang: "tuyet", // Ngân — bạc (vô sắc: trắng bạc, khác mọi màu còn lại)
    canh: ["rgba(245, 248, 252, 0.95)", "rgba(185, 200, 215, 0.92)", "rgba(95, 110, 130, 0.94)"],
    vien: "rgba(252, 253, 255, 0.95)", gan: "rgba(250, 251, 255, 0.55)",
    khac: "rgba(246, 248, 252, 0.85)", khacDiem: "rgba(255, 255, 255, 0.95)",
    nu: ["rgba(225, 232, 240, 0.95)", "rgba(140, 155, 175, 0.95)"], nuBen: "rgba(185, 198, 212, 0.92)",
    quau: "rgba(225, 232, 240, 0.10)", vong: "rgba(238, 242, 248, 0.75)", vongMo: "rgba(190, 200, 212, 0.35)",
    ngoc: "rgba(220, 228, 238, 0.9)", nen: "rgba(215, 224, 235, 0.55)", nenMo: "rgba(215, 224, 235, 0.30)",
  },
};

// Màu lớp sáng theo HỆ PHÁI (0 Kim, 1 Mộc, 2 Thủy, 3 Hỏa, 4 Thổ — cùng thứ tự SERIES;
// mỗi hệ 1 màu, phái hệ nào mặc định màu đó — Huy lệnh 23:06 01/12/2026).
// Lớp sáng bao quanh thân người (Huy lệnh 22:50 01/12/2026 — THAY quầng tròn phẳng):
// canvas nháp silhouette 240×300, chân neo (120, 260), tâm phóng viền (120, 170).
const VK_HE_MAU = ["#f3d35b", "#6fd46a", "#5fb8ff", "#ff6a3a", "#c8965a"];
const LS_W = 240, LS_H = 300, LS_AX = 120, LS_AY = 260, LS_CY = 170;

// Chồng nhãn có nằm trong khung nhìn không (độ mượt đợt 2 — H2): nhãn vẽ sau hết, chồng nhãn ở TRÊN chân thực thể; thực thể ở dải
// trên mép khung nhìn mà toàn bộ chồng nhãn đã ra ngoài khung thì khỏi gọi hàm vẽ nhãn (atlas blit + thanh máu), thân vẫn vẽ như cũ.
// Dải tính từ vị trí chân hiện tại (không dùng e.top của khung trước — dịch chuyển tức thời vẫn đúng): người — đỉnh hình ≤ chân − 150
// (drawHeroBody kẹp r.top) + nhảy cao ≤ ~120 (kcZ) + chồng nhãn trên đỉnh hình ≤ ~102 (cờ đội trên tên) = chân − 372, lấy 430 cho dư;
// quái / NPC — đỉnh hình ≤ chân − 220 (drawNpcBody / drawMobBody kẹp) + chồng nhãn ≤ ~52 = chân − 272, lấy 280. Đáy chồng nhãn:
// thanh máu dưới tên, ≤ chân + 9 (người: +30 cho dư). Chỉ chặn theo y; theo x giữ nguyên biên lọc của draw() (±200).
function nhanThay(e, cam, vw, vh) {
  const hero = e.kind === "hero" || e.kind === "other" || (e.tkb && !e.tkq);
  const tren = hero ? 430 : 280, duoi = hero ? 30 : 10;
  return e.y + duoi >= cam.y && e.y - tren <= cam.y + vh;
}

export class World {
  // P = { jx, npc, audio, mons (assets/data/monsters.json .mons) }, hero = nhân vật đã tạo,
  // opt = { at: [x, y] chỗ đứng, hp / mp: phần sinh lực / nội lực lúc vào (đổi bản đồ giữ nguyên; hồi sinh ở thành), rest: dưỡng sức
  // (tự ngồi tới khi đầy rồi onRested), canBang: cau-hinh.json canBang (máy chủ gửi trong luat) }
  constructor(P, map, zone, hero, opt = {}) {
    this.P = P; this.map = map; this.zone = zone; this.hero = hero;
    this.mobs = []; this.texts = []; this.fxs = []; this.time = 0; this.kills = 0; this.demTA = 0; this.demBoss = 0; this.nextId = 1;
    this.dongMinh = []; // Phong Hỏa Liên Thành: vệ binh / tướng quân phe mình (src/game/phonghoa.js — không làm mục tiêu, chiêu không trúng)
    this.luyenDem = new Map(); // mã chiêu luyện -> số lần trúng quái chưa gửi (vocong.js misHit, main.js takePending)
    this.npcHitQ = []; // đòn của mình trúng NPC nhân vật mẫu chưa gửi (vocong.js hit — chỉ sự kiện, KHÔNG số sát thương; main.js takePending gửi kèm nhịp, máy chủ tự tính)
    // tự đánh tắt khi tạo (anh 29/10 "nhân vật lúc mới vào game tự động di chuyển ra ngoài Ba Lăng"): bản trước bật sẵn — vào game, main.js
    // gán world rồi còn chờ tải hình nhân vật / ô bản đồ (qua mạng vài giây tới 20 giây), đồng hồ dự phòng chạy World trong lúc đó nên nhân vật
    // tự nhắm mộc nhân / chạy tới tọa độ Trợ Thủ, tắt tự đánh xong vẫn đi tiếp đường cũ. Đổi bãi: main.js loadZone giữ trạng thái của bãi trước
    this.auto = false;
    // cờ của công cụ thử (src/game/devtool.js): bất tử, 1 đòn chết, dừng sinh quái, bấm đất = dịch chuyển, vẽ lưới vật cản + đường đi
    this.dev = { god: false, oneHit: false, noSpawn: false, tp: false, grid: false };
    const look = P.jx.look({ sex: hero.sex, ...looksMoi(P.jx, hero.sex, hero) });
    R.fixPoints(hero);
    this.wk = weaponKind(hero);
    this.vcOpen = opt.vcOpen !== false; // phái đã mở võ công (cau-hinh.json voCong.moPhai — main.js vcOpen)
    const st = R.heroStats(hero, P.chr, this.bonus(opt.buffs || new Map()));
    const [x, y] = opt.at || map.randomSpot(rand) || [map.w / 2, map.h / 2], k = opt.hp ?? 1;
    this.shots = [];
    this.drops = [];
    this._bui = []; this._buiD = 0; this._buiX = 0; this._buiY = 0; // bụi dưới chân (MAP_DEP): hạt đang bay + quãng đường đã chạy
    this.player = { kind: "hero", x, y, dir: 0, act: "stand", t: 0, look, ...st, ...this.weaponAtk(), atkDur: atkDurOf(st), hp: Math.max(1, Math.round(st.hpMax * k)), mp: Math.round(st.mpMax * (opt.mp ?? k)), st: st.stMax, target: null, path: null, goal: null, atkT: 0, hitDone: false, deadT: 0,
      cd: {}, buffs: opt.buffs || new Map(), once: null };
    // còn sống như quái (m.alive): đạn bám mục tiêu của quái có võ công nhắm người chơi (vocong.js misStep)
    Object.defineProperty(this.player, "alive", { get() { return this.hp > 0; } });
    this.vcSupport = skillSupport(hero, P.skillDb || {});
    this.onLevel = null; this.onDeath = null; this.onRevive = null; this.onRested = null; this.onTalk = null;
    // NPC thôn / thành (main.js đặt theo dữ liệu máy chủ): { key (khóa phái | null), name, type (hình kho NPC), role (talk | dummy), x, y, dir };
    // bấm -> đi tới gần -> onTalk(npc); cọc gỗ / bao cát (dummy) không bấm được. Vật bản đồ (rương chứa đồ — 26/10): { obj (DataID — hình kho
    // vật assets/web/roi), viec, name, x, y } cũng nằm trong danh sách này, bấm như NPC
    this.npcs = (opt.npcs || []).map((n) => ({ t: rand() * 2, dir: 0, ...n, kind: "npc" }));
    // độ bền đồ (anh 26/10 "sửa đồ"): số lần [ra đòn, bị đánh trúng mất máu, sang vùng bản đồ client khác] — main.js gửi kèm nhịp, máy chủ
    // trừ độ bền theo tỉ lệ client (may-chu/do.js hao)
    this.hao = [0, 0, 0]; this._atkN = 0; this._vung = null;
    this.others = new Map(); // người chơi khác cùng bản đồ (setOthers) — tên -> { kind: "other", … }
    this.phanThan = []; // phân thân đang theo mình ở bãi train (Phân Thân — anh 05/11, nhanvatmay.js datPhanThan; kind "other" + pt)
    this.tk = null; // Tống Kim: trạng thái trận khi mình ở trong trận (src/game/tongkim.js — bot, người phe kia, phe mình, máy chủ trận) | null
    this.tv = null; // Tỷ võ trong thành (mobi-3011 mảnh 7): { doiThu, hs, danhNguoi } | null — main.js đặt/xóa theo trạng thái máy chủ
    this.onTvChet = null; // mình chết trong tỷ võ -> main.js báo tvChet (không phạt chết — main.js onDeath loại trừ)
    this.bhMinh = null; // dòng bang trên đầu mình { nhan: "Tên bang(Chức)" } | null (anh 14/11 — main.js bhMinhApply)
    this.ptKhac = new Map(); // phân thân của người khác cùng bãi (setOthers mục pt — may-chu/the-gioi.js): chỉ vẽ, không vào others (mời đội, giao dịch, vòng sáng…)
    this.vongHan = new Map(); // vòng sáng hỗ trợ của mình còn tác dụng: mã -> { lv, het } (vongCapNhat)
    this.resting = !!opt.rest;
    // thiết lập bản đồ của client (assets/data/maplist.json): hệ quái tự động + tỉ lệ 5 hệ
    const mm = P.maps.maps[zone.map], cid = mm && mm.client ? mm.client.id : zone.jmo;
    this.mapInfo = (P.maplist && P.maplist.maps[cid]) || null;
    this.canBang = opt.canBang || null; // hệ số cân bằng theo bãi + luật trùm (spawnMob)
    this.tanThu = opt.tanThu || null; // vòng sáng tân thủ (cau-hinh.json tanThu — tanThuCong, vocong.js vcStateList)
    this.tanThuCong(this.player);
    this.kyNang = opt.kyNang || null; // % sát thương võ công theo phái / chiêu (cau-hinh.json kyNangPhai — F10 → Cấu hình, anh 11/11; vocong.js kyK)
    this.noiCong = +opt.noiCong || 0; // luật riêng S1 (anh 29/10): % sát thương chiêu nội công mỗi điểm Nội công (cau-hinh.json noiCong — vocong.js noiK)
    // quái có võ công (anh 29/10 lần 4 — bản mẫu, cau-hinh.json quaiVoCong; null = tắt): quái ra chiêu 1x / 6x của phái cùng hệ, giật / làm chậm /
    // choáng / độc lên người chơi, Băng sát lên quái như engine — vocong.js ganVoCong, quaiRaChieu, misHitHero
    this.quaiVC = opt.quaiVC && opt.quaiVC.bat && P.vc ? opt.quaiVC : null;
    // số quái cùng lúc (anh 27/10 "map hơi ít quái"): canBang.bai[mã].soQuai > canBang.soQuai > MOB_CAP
    const cb = this.canBang, sq = (cb && cb.bai && cb.bai[zone.id] && cb.bai[zone.id].soQuai) ?? (cb && cb.soQuai);
    this.cap = sq > 0 ? Math.round(sq) : MOB_CAP;
    // bản đồ dựng nguyên rất rộng (Phong Lăng Độ 14592 × 10752 — anh 27/10): quái sinh ở ĐIỂM ĐẶT QUÁI của máy chủ client (opt.diem — file vùng
    // mục 2, đúng bờ của bãi), chọn điểm quanh người chơi (DIEM_R), quái ở quá xa thì bỏ để sinh lại gần. suKien (thuyền Phong Lăng Độ): không
    // tự sinh / sinh lại, không thủ lĩnh / tinh anh — main.js sinh theo giờ của thuyền
    this.diem = opt.diem && opt.diem.length ? opt.diem : null;
    this.suKien = !!opt.suKien;
    if (zone.m && zone.m.length && !this.suKien) for (let i = 0; i < this.cap; i++) this.spawnMob(false, 200);
    // mỹ phẩm P4: dữ liệu tải lười — xong thì vẽ lại theo ngoại trang/vũ khí sáng đang chọn (halo đọc đệm mỗi khung nên tự hiện)
    MyPham.load().then(() => { if (this.hero && (this.hero.ngoaiTrang || this.hero.vkSang)) this.applyLooks(); }).catch(() => {});
  }

  // ---------- quái ----------
  // opt (công cụ thử): id quái, lvl cấp, series hệ, near [x, y] = sinh quanh điểm đó (120–260 logic), aggro = lao vào đánh ngay.
  // Boss Sát thủ (main.js datBossSat): at [x, y] = đứng đúng chỗ đó, sat = số hiệu boss (báo giết loại 3), ten = tên hiện trên đầu.
  // quanh [x, y]: bản đồ dựng nguyên — chọn điểm đặt quái quanh chỗ đó thay vì quanh mình (quái chung: quanh 1 người trong bãi — quaichung.js thu).
  // Hệ mỗi con ngẫu nhiên, chia đều 5 hệ ở mọi bãi (anh 01/11 — mapSeries).
  spawnMob(boss, minDist = 320, opt = {}) {
    const Z = this.zone, id = opt.id ?? (boss ? Z.boss : Z.m && Z.m.length ? pick(Z.m) : null), def = this.P.mons[id];
    if (!def) return null;
    const p = this.player, c = opt.quanh || (p ? [p.x, p.y] : null);
    const tranh = (x, y) => (c && ldist(x, y, c[0], c[1]) < minDist) || this.mobs.some((m) => m.alive && ldist(x, y, m.x, m.y) < 90);
    const spot = opt.at ? [opt.at[0], opt.at[1]] : opt.near ? this.spotNear(opt.near[0], opt.near[1], 120, 260) : this.diem ? this.diemGan(tranh, c) : this.map.randomSpot(rand, tranh);
    if (!spot) return null;
    // cân bằng theo bãi (cau-hinh.json canBang — máy chủ gửi trong luat; anh 26/10 "cân bằng theo tốc độ giết thật"): máu / sát thương quái
    // × hệ số của bãi. Trùm bãi: chỉ số của quái thường đầu tiên của bãi cùng cấp × hệ số trùm, giữ hình / tên / tầm đánh của trùm (client
    // có trùm 300 nghìn – 12 triệu máu kèm 800.000 kinh nghiệm, có trùm y hệt quái thường)
    // chiSo = mã quái lấy chỉ số thay cho quái của bãi (bãi phụ có quái client lỗi số: Vi sơn đảo kinh nghiệm 1 / con)
    const cb = this.canBang, B = (cb && cb.bai && cb.bai[Z.id]) || {}, T = boss && cb && cb.trum && Z.m && Z.m.length ? cb.trum : null;
    // cấp ngẫu nhiên trong bãi; capQuai (máy chủ tính — cau-hinh.json doKho): bỏ cấp bảng client nhảy xuống (Sa Mạc 2: cấp 100 còn theo công
    // thức bãi 90–100, máu gấp 3)
    const lvl = opt.lvl ?? Math.round(rnd(...(B.capQuai || [Z.lo, Z.hi])));
    const series = opt.series ?? this.mapSeries();
    // tinh anh (opt.ta): quái thường của bãi × hệ số kiểu quái hoàng kim của bản đồ (client npcgoldtemplate.txt — vd "Thông dụng (thấp)": máu
    // × 20, sát thương × 2, chính xác × 1,5, phòng thủ × 2; kinh nghiệm × 10 máy chủ tính)
    const TA = opt.ta && !boss && cb && cb.ta ? cb.ta[Z.id] : null;
    // Boss Sát thủ (opt.sat) dùng chỉ số của chính nó — không lấy chiSo của bãi (anh 28/10: 8 boss ở Vi sơn đảo / Mạc Bắc yếu như quái thường)
    // boss thế giới (opt.btg — bosstg.js) cũng vậy: chỉ số mẫu Boss Hoàng Kim cấp 95
    const sid = !opt.sat && !opt.btg && B.chiSo && this.P.mobstats.mobs[B.chiSo] ? B.chiSo : T ? Z.m[0] : id;
    const st = R.mobStats(def, sid, lvl, boss, this.P.reach[id], this.P.mobstats, series);
    const km = (B.mau ?? 1) * (T ? T.mau ?? 1 : 1) * (TA ? TA.mau : 1), kd = (B.satThuong ?? 1) * (T ? T.satThuong ?? 1 : 1) * (TA ? TA.st : 1);
    st.hpMax = Math.max(1, Math.round(st.hpMax * km)); st.dmg = st.dmg.map((v) => Math.round(v * kd));
    // độ khó tăng dần theo bãi (anh 28/10 "map sau quái mạnh và nhiều máu hơn map trước" — máy chủ tính, cau-hinh.json doKho): chính xác / né
    // tránh × hệ số của bãi; từ cấp doKho.tuCap thủ lĩnh / tinh anh máu đặt sẵn theo bãi (1,5 triệu / 800 nghìn ở bãi đầu, bãi sau nhiều hơn)
    st.ar = Math.max(1, Math.round(st.ar * (B.chinhXac ?? 1))); st.def = Math.round(st.def * (B.neTranh ?? 1));
    if (T && B.mauThuLinh) st.hpMax = B.mauThuLinh;
    if (TA && B.mauTinhAnh) st.hpMax = B.mauTinhAnh;
    if (T) st.exp = Math.floor(st.exp * (T.kinhNghiem ?? 1));
    if (TA) { st.ar = Math.round(st.ar * (TA.ar || 1)); st.def = Math.round(st.def * (TA.def || 1)); }
    const m = {
      kind: "mob", uid: this.nextId++, id, def, type: def.anim, name: def.n, lvl, boss, alive: true,
      x: spot[0], y: spot[1], home: spot, dir: Math.floor(rand() * 8), act: "stand", t: rand() * 2,
      ...st, hp: st.hpMax, aggro: false, atkT: 0, hitDone: false, path: null, repath: 0, wander: rnd(1, 4), deadT: 0,
      atkDur: 1, hurtDur: this.P.npc.duration(def.anim, "hurt") || 0.5,
    };
    if (opt.aggro) m.aggro = true;
    if (TA) { m.ta = true; m.dacBiet = true; } // Trợ Thủ ưu tiên "Tinh anh / Thủ lĩnh / Boss"
    if (opt.sat) { m.sat = opt.sat; m.name = opt.ten || m.name; m.dacBiet = true; } // Boss Sát thủ: tên cam như trùm
    if (this.quaiVC) this.ganVoCong(m); // quái có võ công (bản mẫu — vocong.js)
    this.mobs.push(m);
    this.P.npc.ensure(m.type);
    return m;
  }

  // điểm đặt quái quanh người chơi / quanh c [x, y] (trong DIEM_R, nới dần nếu hết chỗ), tránh sát người / sát quái khác
  diemGan(tranh, c) {
    const D = this.diem;
    for (const r of [DIEM_R, DIEM_R * 1.6, Infinity]) {
      const ds = D.filter(([x, y]) => (!c || ldist(x, y, c[0], c[1]) <= r) && !tranh(x, y));
      if (ds.length) { const [x, y] = ds[Math.floor(rand() * ds.length)]; return [x, y]; }
    }
    return null;
  }
  // quái thường ở quá xa (người chơi đã đi chỗ khác trên bản đồ rộng) và chưa đánh nhau: bỏ để sinh lại quanh người chơi
  boQuaiXa() {
    const p = this.player, xa = DIEM_R + 600;
    this.mobs = this.mobs.filter((m) => !m.alive || m.boss || m.ta || m.sat || m.va || m.nhim || m.mcv || m.aggro || m === p.target || ldist(m.x, m.y, p.x, p.y) <= xa);
  }

  // hệ quái: chia đều 5 hệ ở mọi bãi (anh 01/11 "ngũ hành quái random đồng đều trên toàn bộ map, tránh map ra đa số toàn quái khắc hệ" —
  // Thục Cương sơn Mộc 80 %: Côn Lôn cấp 30 lên bị bu chết). Bản trước: bản đồ bật NpcSeriesAuto (settingsmaplist.ini) thì theo tỉ lệ 5 hệ của
  // client, không bật thì chia đều (anh chốt 23/10)
  mapSeries() { return Math.floor(rand() * 5); }

  // điểm đi được quanh (x, y), cách r0–r1 logic, đi thẳng tới được từ (x, y); không có thì ô đi được gần nhất
  spotNear(x, y, r0, r1) {
    for (let k = 0; k < 80; k++) {
      const a = rand() * Math.PI * 2, r = rnd(r0, r1), nx = x + Math.cos(a) * r, ny = y + (Math.sin(a) * r) / 2;
      if (this.map.walkable(nx, ny) && this.map.clear(x, y, nx, ny)) return [nx, ny];
    }
    if (!this.map.grid) return [x, y];
    const c = this.map.nearestCell(x, y, 30);
    return c >= 0 ? this.map.center(c) : null;
  }

  // ---------- công cụ thử ----------
  teleport(x, y) {
    const p = this.player;
    if (!this.map.walkable(x, y)) { if (!this.map.grid) return false; const c = this.map.nearestCell(x, y, 40); if (c < 0) return false; [x, y] = this.map.center(c); }
    p.x = x; p.y = y; p.path = null; p.goal = null; p.target = null; p.manual = false; p.stuckT = 0; this._linkDich = false; // dịch chuyển thì thôi đi theo link tọa độ
    // dịch chuyển (hồi sinh hậu doanh Tống Kim, bẫy cổng, Xa phu cùng bản đồ…) chấm dứt khinh công / lướt đang dở — trước đó nhịp sau jumpTick đặt lại
    // chỗ theo đường nhảy cũ (anh 16/11: "bị giết xong có báo về… mà nhân vật vẫn hồi sinh tại chỗ" — chết giữa lúc nhảy khinh công)
    if (p.jump) { p.jump = null; if (p.act === "jump") this.setAct(p, "stand"); }
    p.dash = null;
    return true;
  }
  // vẽ lại theo đồ đang mặc (hero.looks) + ngoại trang đang chọn (P4 — thiếu id thì giữ đồ mặc) + lên / xuống ngựa (hero.rideOff)
  applyLooks() { this.refreshStats(false); this.player.look = this.P.jx.look({ sex: this.hero.sex, ...looksMoi(this.P.jx, this.hero.sex, this.hero) }); return this.player.look; }
  // đòn thường theo vũ khí đang cầm: tầm (logic), đạn, có bay không (ám khí); P4: vũ khí sáng đổi đạn trúng đòn, giữ nguyên tầm/cách bay
  weaponAtk() {
    const F = this.P.fx, b = F ? F.basic((this.hero.looks || {}).weapon || 1, !!this.hero.ranged) : { fx: HIT_FX, range: 75, fly: false };
    const vk = MyPham.defVk(this.hero && this.hero.vkSang);
    const fx = vk && vk.fx && F && F.has(vk.fx) ? vk.fx : b.fx;
    return { reach: b.range * SCALE, atkFx: fx, ranged: b.fly };
  }

  // ---------- điều khiển ----------
  // nút Ngồi của thanh dưới; trả về false nếu không ngồi được (đang chết)
  sit(on) {
    const p = this.player, h = this.hero;
    if (on && p.hp <= 0) return false;
    // như client: đang cưỡi ngựa không ngồi được ("Lúc cỡi ngựa không thể thiền tọa!" — stringtable_core G_CORESHELL_1; bảng ghép
    // cưỡi ngựa cũng không có động tác ngồi: SitDown = −1) -> main.js báo; phải xuống ngựa trước
    if (on && this.riding()) return false;
    p.sit = !!on;
    if (on) { p.target = null; p.path = null; p.goal = null; p.manual = false; this.setAct(p, "sit"); } else if (p.act === "sit") this.setAct(p, "stand");
    return true;
  }
  riding() { const h = this.hero; return !!(h.looks && h.looks.horse) && !h.rideOff; }
  // lên (on) / xuống ngựa — mọi đường đổi (nút, phím, Trợ Thủ tự xuống dưỡng sức / ra chiêu cấm ngựa, tự lên ngựa trong thành): đổi được (hoặc đã
  // đúng trạng thái) thì true; chưa đủ NGUA_CHO giây từ lần đổi trước thì false — người gọi báo câu client / chờ
  doiNgua(on) {
    const h = this.hero; if (!(h.looks && h.looks.horse)) return false;
    if (!!on === this.riding()) return true;
    const t = performance.now(); if (t - nguaLuc < NGUA_CHO * 1000) return false;
    nguaLuc = t; h.rideOff = !on; this.applyLooks();
    return true;
  }
  // Bấm đất (chuột trái / chạm): đi tới (x, y). Trả true nếu đặt được đường, false nếu không tới được
  // (khác vùng liền, đích trong vật cản không có ô gần, hết ngân sách tìm đường) — khi đó xóa sạch đích cũ,
  // không để nhân vật đứng im lặng như trước (bấm mãi không đi mà không báo gì). heavy: bấm rời thì tìm lại
  // A* nặng như walkTo/clickNpc; giữ chuột (holdTick) chỉ tìm thường để khỏi giật.
  clickGround(x, y, heavy = false) {
    const p = this.player;
    this._linkDich = false; // lệnh đi theo link tọa độ cũ bị lệnh bấm đất mới thay (link chat 28/11/2026 — diToaDoMo đặt lại sau khi gọi)
    p.talkTo = null;
    p.sit = false;
    if (this.dev.tp) { this.teleport(x, y); return true; }
    if (p.hp <= 0) return false;
    p.target = null; p.loot = null;
    // đứng lọt ô chặn (lạc vào vật cản): kéo về ô đi được gần nhất như unstick/teleport rồi mới tìm đường,
    // không thì mọi đường từ đây đều trả null và nhân vật dính cứng tại chỗ
    if (this.map.grid && !this.map.walkable(p.x, p.y)) {
      const c = this.map.nearestCell(p.x, p.y, 20);
      if (c >= 0) [p.x, p.y] = this.map.center(c);
    }
    // đích trong vật cản: đi tới ô đi được gần đích nhất như walkTo (trước: đường null -> đích vẫn đặt -> tick
    // xóa ngay, bấm không đi mà không báo)
    const M = this.map, k = (M.grid && !M.walkable(x, y)) ? M.nearestCell(x, y, 40) : -1;
    let [gx, gy] = k >= 0 ? M.center(k) : [x, y];
    let path = M.path(p.x, p.y, gx, gy);
    if (!path && heavy) path = M.path(p.x, p.y, gx, gy, 150000, 2);
    // Tống Kim trận thật: hậu doanh là vùng liền riêng, chỉ ra vào bằng bẫy ra.bay
    // (tongkim.js bay — bẫy vô hình ở chân cổng rào, không có dấu hiệu nào cho
    // người chơi; bao hình vùng liền hậu doanh trùng khít hình hau.vung). Bấm đất
    // ngoài hình hậu doanh thì không có đích đi bộ nào tới được: đường null (khác
    // vùng liền) hoặc dừng ở mép rào, người chơi lần theo rào mãi không ra được
    // (phiên thử 30/11: kẹt 6 phút ở client 152/223 rồi 155/222; bot đã có BFS
    // dẫn tới bẫy ở máy chủ từ 28/11, người chơi thì chưa có gì dẫn). Đang đứng
    // trong hậu doanh phe mình mà điểm bấm ngoài hậu doanh thì đi thẳng tới điểm
    // bẫy ra gần nhất — giẫm bẫy là ra đại doanh (bay tự dịch chuyển, có khóa hồi
    // sinh riêng). Bẫy không tới được thì giữ nguyên đường cũ.
    if (this.tk && this.tk.D && typeof this.tk.hau === "function") {
      const T = this.tk, P = T.D.phe && T.D.phe[T.phe ? 1 : 0], bay = P && P.ra && P.ra.bay;
      if (bay && bay.length && T.hau(T.phe, p.x, p.y) && !T.hau(T.phe, x, y)) {
        let gan = null, bd = Infinity;
        for (const b of bay) { const d = ldist(p.x, p.y, b[0], b[1]); if (d < bd) { bd = d; gan = b; } }
        if (gan) { const q = M.path(p.x, p.y, gan[0], gan[1]); if (q && q.length) { path = q; gx = gan[0]; gy = gan[1]; } }
      }
    }
    if (!path || !path.length) { p.goal = null; p.path = null; p.manual = false; return !!path; }
    p.goal = [gx, gy]; p.path = path; p.manual = true;
    return true;
  }
  clickMob(m) {
    const p = this.player; if (p.hp <= 0 || !m.alive) return;
    p.talkTo = null;
    p.sit = false;
    p.target = m; p.loot = null; p.goal = null; p.path = null; p.manual = true;
  }
  // NPC dưới chuột (khung chọn như quái thường). coSap = false: bỏ qua NPC trông sạp chợ trời (anh 11/11 — máy tính bấm thường vào sạp = bấm đất,
  // Ctrl + chuột trái mới xem sạp: main.js mouseAct / sapDuoi); coSap = "chi": chỉ NPC trông sạp (soát 11/11: sạp đứng sát NPC thật — khung bấm chồng
  // nhau thì NPC thật thắng, Ctrl + chuột trái không mở được sạp)
  npcAt(x, y, coSap = true) {
    let best = null, bd = Infinity;
    for (const n of this.npcs) {
      if (n.role === "dummy" || (!coSap && n.sap) || (coSap === "chi" && !n.sap) || (n.sap && this.P.settings.anSap)) continue; // anSap: sạp đang ẩn (Trợ Thủ → Khác)
      // vật bản đồ: khung theo hình đã vẽ (đống rương rộng ~80 điểm)
      const hit = n.obj ? Math.abs(x - n.x) < 40 && y < n.y + 14 && y > (n.top ?? n.y - 70) : Math.abs(x - n.x) < 28 && y < n.y + 12 && y > (n.top ?? n.y - 95); // khung bắt theo hình đã vẽ (drawNpcBody đặt n.top) như quái ở dưới — hình cao (rồng, xe ngựa) bấm phần trên vẫn trúng
      // sạp trông hộ đứng sát NPC (anh 10/11 — "sạp hàng nằm cùng Dã Tẩu, bấm toàn bị nhầm"): xét cả chiều ngang, sạp kém NPC thật 1 khoảng (bản cũ chỉ so chiều dọc)
      if (hit) { const d = Math.abs(x - n.x) + Math.abs(y - (n.y - 45)) * 0.35 + (n.sap ? 14 : 0); if (d < bd) { bd = d; best = n; } }
    }
    return best;
  }
  clickNpc(n) {
    const p = this.player; if (p.hp <= 0) return;
    this._linkDich = false; // bấm NPC thì thôi đi theo link tọa độ (link chat 28/11/2026)
    if (p.sit) this.sit(false);
    // NPC đứng trên ô vật cản (sau quầy, sát tường…) -> đi tới ô đi được gần nhất
    const k = this.map.walkable(n.x, n.y) ? -1 : this.map.nearestCell(n.x, n.y, 6), [gx, gy] = k >= 0 ? this.map.center(k) : [n.x, n.y];
    // đường thường hết 20000 nút (thành lớn: bấm NPC từ xa ≥ 2500 ở Biện Kinh / Ba Lăng hay hỏng -> đứng im 1,2 giây rồi mở thoại từ xa — nay máy chủ chặn việc
    // của NPC khi đứng xa, soát 13/11): tìm lại A* nặng heuristic ×2, ngân sách 150000 nút (đo 13/11: mọi điểm hỏng đều ra đường, TB 4–11 ms, lâu nhất ~30 ms)
    p.target = null; p.loot = null; p.talkTo = n; p.goal = [gx, gy]; p.path = this.map.path(p.x, p.y, gx, gy) || this.map.path(p.x, p.y, gx, gy, 150000, 2) || []; p.manual = true;
  }
  // CHẶNG A (H1/H3 — trần vẽ trận đông): MỘT bộ chọn duy nhất cho tầng vẽ.
  // Trần chỉ map 380 (đang trong trận, zone.id === 380): N khởi điểm 40; ngoài 380 giữ hành vi cũ
  // (chưa đặt / < 0 = hiện hết; n = N gần nhất; 0 = chỉ còn tập luôn-hiện).
  // Trong 380: chọn -1 ("Hiện tất cả") vẫn giữ trần 40; chọn 30/20/10/5/0 thì lấy mức chặt hơn.
  // Tập luôn-hiện (H1): mình (vẽ riêng), mục tiêu, đồng đội, kẻ đang đánh mình, Nguyên soái + quân bậc 5.
  // Chỉ ẩn MẮT NHÌN: logic, sát thương, chấm bản đồ nhỏ không đổi. Tính lại mỗi 0,5 giây + hysteresis 0,85.
  // NPC chức năng luôn vẽ (ít, cần bấm). Ẩn thân (e.an) không bao giờ được chọn lại (trừ đồng đội — cửa thayAn ở draw()).
  chonHien() {
    const p = this.player; if (!p) return null;
    const n0 = this.P.settings.nguoiHien;
    const trong380 = !!(this.tk && this.zone && this.zone.id === 380);
    const N = trong380 ? (n0 >= 0 ? Math.min(n0, 40) : 40) : (n0 >= 0 ? n0 : -1);
    if (N < 0) { this._chon = null; return null; }
    if (this._chon && this._chonN === N && this._chonTK === !!this.tk && this.time - this._chonT < 0.5 && this.time >= this._chonT) return this._chon;
    const doi = this.doiTen, tg = p.target, cu = (this._chon && this._chon.objs) || new Set();
    const dm = this._danhMinh;
    if (dm) for (const [k, t] of dm) if (this.time - t > 3) dm.delete(k); // kẻ đánh mình: nhớ 3 giây
    const luon = new Set(), pool = [];
    const xet = (e, ten) => {
      if (!e || e === p) return;
      if (e.an && !(doi && ten && doi.has(ten))) return; // tàng hình: không chọn lại (D4)
      if ((doi && ten && doi.has(ten)) || (tg && (e === tg || (ten && tg.name === ten))) || this._danhGan(e, p, ten, dm) || (e.tkq && (e.binh === 5 || e.bac === 5))) { luon.add(e); return; }
      pool.push([ldist(e.x, e.y, p.x, p.y) * (cu.has(e) ? 0.85 : 1), e]);
    };
    for (const e of this.mobs) xet(e, e.name);
    for (const e of this.dongMinh) xet(e, e.name);
    for (const e of this.others.values()) xet(e, e.name);
    for (const e of this.ptKhac.values()) xet(e, e.chu);
    pool.sort((a, b) => a[0] - b[0]);
    const objs = new Set(luon);
    for (const [, e] of pool.slice(0, N)) objs.add(e);
    const ten = new Set();
    for (const e of objs) { const k = e.name || e.chu; if (k) ten.add(k); }
    if (doi) for (const t of doi) ten.add(t);
    if (tg && tg.name) ten.add(tg.name);
    const chon = { objs, ten, tong: luon.size + pool.length, hien: objs.size, an: pool.length - Math.min(N, pool.length), cap: trong380, N };
    this._chon = chon; this._chonN = N; this._chonTK = !!this.tk; this._chonT = this.time;
    return chon;
  }
  // kẻ đang đánh mình: não lính nhắm mình (chỉ máy chủ trận — B.muc), đang vung đòn sát mình (mọi máy — fight),
  // hoặc vừa ra chiêu đánh/nguyền (ghiDanhMinh ở cửa chiêu — mọi máy).
  _danhGan(e, p, ten, dm) {
    if (e.B && e.B.muc === p) return true;
    if (e.fight && ldist(e.x, e.y, p.x, p.y) <= 260) return true;
    if (ten && dm && dm.has(ten) && this.time - dm.get(ten) <= 3) return true;
    return false;
  }
  // ghi lại kẻ vừa ra chiêu đánh/nguyền (main.js cửa "chieu"/"chieuBot", tongkim.js chieu): tên -> giờ
  ghiDanhMinh(ten) {
    if (!ten) return;
    if (!this._danhMinh) this._danhMinh = new Map();
    this._danhMinh.set(ten, this.time);
  }
  // H2: ẩn hiệu ứng chiêu người khác. hieuUngTK: 2 = tự động theo bậc thích ứng (mặc định: ẩn khi _tnBac >= 2),
  // 1 = luôn ẩn, 0 = luôn hiện. TN vẫn ở chế độ bóng — chỉ đọc bậc nó đo được, không áp núm nào của nó.
  anHieuUngNguoi() {
    const c = this.P.settings.hieuUngTK;
    const cheDo = (c === 0 || c === 1 || c === 2) ? c : 2;
    if (cheDo === 1) return true;
    if (cheDo === 0) return false;
    return (this._tnBac || 0) >= 2;
  }
  // counter chặng A (đọc qua VL.world.demTran() trong drill): số vẽ, số ẩn, đạn/hiệu ứng sống, thời gian bước
  demTran() {
    const c = this._chon;
    return { ve: this._veN || 0, tong: c ? c.tong : null, hien: c ? c.hien : null, an: c ? c.an : 0,
      cap: !!(c && c.cap), N: c ? c.N : null, dan: (this.mis || []).length, hieuUng: (this.vfx || []).length,
      msMob: this._msMob || 0, msVc: this._msVc || 0, msMis: this._msMis || 0, tnBac: this._tnBac || 0 };
  }
  // vỏ bọc giữ chữ ký cũ cho otherAt + main.js: Set tên đang hiện, null = hiện hết.
  // H1: BỎ miễn trừ "TK hiện hết" — trong 380 cũng áp trần (qua chonHien).
  nguoiHien() {
    const c = this.chonHien();
    return c ? c.ten : null;
  }
  // người chơi khác dưới chuột / ngón tay (menu người chơi — giao dịch, mời vào nhóm: main.js menuNguoi). rong (chạm giữ trên điện thoại — anh 12/11
  // "iOS đè vô người chơi xem thông tin không được"): vùng rộng hơn, lên tới cả tên trên đầu (người cưỡi ngựa cao hơn)
  // người khác đang ẩn thân (e.an — AN_BL): chỉ đồng đội còn thấy (mờ như chính họ thấy)
  thayAn(e) { const d = this.doiTen; return !!(d && e && d.has(e.name)); }
  otherAt(x, y, rong) {
    let best = null, bd = Infinity;
    const hien = this.nguoiHien(); // người đang ẩn (nguoiHien): không bấm trúng người mình không thấy
    for (const e of this.others.values()) {
      if (hien && !hien.has(e.name)) continue;
      if (e.an && !this.thayAn(e)) continue; // đang ẩn thân: không bấm trúng
      const tren = rong ? Math.max((e.top ?? e.y - 95) - 30, e.y - 175) : Math.max(e.top ?? e.y - 95, e.y - 110);
      if (Math.abs(x - e.x) < (rong ? 34 : 28) && y < e.y + (rong ? 18 : 12) && y > tren) { const d = Math.abs(x - e.x) + Math.abs(y - (e.y - 45)); if (d < bd) { bd = d; best = e; } }
    }
    return best;
  }
  // Tỷ võ (mảnh 7): entity đối thủ đang tỷ võ — chỉ đúng người này mới đánh được trong vùng an toàn, chỉ đúng người này đạn mới trúng.
  laTv(e) { return !!(this.tv && e && e.name === this.tv.doiThu); }
  tvDoiThu() { const e = this.tv && this.others.get(this.tv.doiThu); return e || null; }
  // Tỷ võ (40-tyvo-cham-do): đối thủ còn sống trong trận — Tự đánh nhắm như quái. world.tv đã xóa ngay khi hết trận (tvApDungWorld) nên hết trận là hết làm mục tiêu, không cần dọn thêm.
  tvDoiThuSong() { const e = this.tvDoiThu(); return e && e.alive !== false ? e : null; }
  tvDoiThuTai(x, y) { const e = this.tvDoiThu(); if (!e) return null; return this.otherAt(x, y) === e || this.npcChoiAt(x, y) === e ? e : null; }
  // bot Tống Kim dưới chuột / ngón tay (anh 06/11 "cho xem thông tin của bot như xem người chơi khác" — main.js menuNguoi): cả 2 phe, còn sống, vùng
  // bấm như người (cưỡi ngựa cao hơn)
  npcChoiAt(x, y) { // NPC nhân vật mẫu dưới chuột / ngón tay (may-chu/npc-choi.js): vùng bấm như otherAt, chỉ khi còn sống
    const e = this._npcChoi;
    if (!e || !e.alive || e.an) return null;
    if (Math.abs(x - e.x) < 28 && y < e.y + 12 && y > Math.max(e.top ?? e.y - 95, e.y - 110)) return e;
    return null;
  }
  botAt(x, y, rong) { // rong: chạm giữ trên điện thoại — vùng rộng tới tên (như otherAt)
    const T = this.tk; if (!T || !T.bots) return null;
    let best = null, bd = Infinity;
    for (const e of T.bots.values()) {
      if (!e.alive || Math.abs(x - e.x) >= (rong ? 34 : 28) || y >= e.y + (rong ? 18 : 12) || y <= e.y - (e.ngua ? 130 : 110) - (rong ? 30 : 0)) continue;
      const d = Math.abs(x - e.x) + Math.abs(y - (e.y - 45)); if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  mobAt(x, y) {
    let best = null, bd = Infinity;
    for (const m of this.mobs) {
      if (!m.alive || m.an) continue; // m.an: người phe kia đang ẩn thân (Tống Kim) — không bấm chọn được
      const h = m.boss ? 130 : 90, w = m.boss ? 40 : 28;
      if (Math.abs(x - m.x) < w && y < m.y + 12 && y > m.y - h) { const d = Math.abs(y - (m.y - h / 2)); if (d < bd) { bd = d; best = m; } }
    }
    return best;
  }

  // ---------- người chơi khác (máy chủ chung, anh muốn 25/10: thấy nhau trên bản đồ) ----------
  // list = [{ name, sex, lvl, look, tr: [[ts, x, y, hướng, động tác, atkN, đòn 1|2|3 (3 = thi pháp), thế đánh 0|1], …] }] cùng bản đồ — main.js nhận 2 lần
  // mỗi giây, mỗi người kèm các mốc gần nhất (4 mốc / giây, ts = đồng hồ máy người đó, ms). updateOther vẽ người đó ở thời điểm (bây giờ
  // − trễ) theo đồng hồ của họ, nội suy giữa 2 mốc -> đi đều, dừng đúng lúc họ dừng (bản 25/10 sáng đổi động tác ngay khi nhận mà vị trí
  // còn đuổi theo -> đứng yên mà vẫn trượt). Quái vẫn của riêng từng máy; Ctrl + chuột phải / chạm giữ vào người khác: menu người chơi (otherAt).
  setOthers(list) {
    const seen = new Set();
    for (const s of list) {
      const tr = s.tr || [], f = tr[tr.length - 1];
      if (!f) continue;
      seen.add(s.name);
      const M = s.pt ? this.ptKhac : this.others; // phân thân của người khác (pt — anh 05/11): danh sách riêng
      let e = M.get(s.name);
      if (!e) { e = { kind: "other", name: s.name, x: f[1], y: f[2], dir: f[3], t: 0, act: "stand", buf: [], gap: 0.1, lag: 0.2, off: 0, ...(s.pt ? { pt: 1 } : {}) }; M.set(s.name, e); }
      if (s.pt) { e.chu = s.chu; e.so = s.so | 0; } // người thuê + thứ tự phân thân (chiêu của phân thân — main.js "chieu")
      const nt = s.nt | 0, key = s.sex + JSON.stringify(s.look) + "|" + nt; // P4: đổi ngoại trang thì vẽ lại (khóa gồm nt)
      if (e.lookKey !== key) { e.lookKey = key; e.sex = s.sex; e.look = this.P.jx.look({ sex: s.sex, ...looksKhach(this.P.jx, s.sex, s.look || {}, nt) }); }
      e.nt = nt; e.vg = s.vg | 0; e.vk = s.vk | 0; // mỹ phẩm P4 (vg KHÁC vs — vs là vòng sáng võ công ở dòng dưới)
      e.sg = s.sg ? 1 : 0; e.sgHe = Number.isInteger(s.sgHe) && s.sgHe >= 0 && s.sgHe <= 4 ? s.sgHe : null; // lớp sáng màu hệ phái: cờ + HỆ PHÁI máy chủ gửi (the-gioi.js nhip — hePhai)
      e.lvl = s.lvl; e.fac = s.fac ?? null; e.co = !!s.co; e.gd = s.gd | 0; e.cp = s.cp ?? this.campPhai(s.fac); // cp: phe đang theo (máy chủ — màu tên, vòng sáng) // co: đội trưởng của đội đang mở, gd: 1 mở giao dịch / 2 đang giao dịch -> cờ trên đầu
      e.cc = s.cc | 0; // vầng trăng Nhất Kỷ / Càn khôn đang có (anh 16/11 — bit 1 Hồng Nguyệt, 2 Lam Nguyệt: vocong.js TRANG_CC; máy chủ the-gioi.js ccDau)
      e.rb = s.rb | 0; // chuyển sinh: số lần (kẹp 0–10 — máy chủ the-gioi.js) — nhãn trên đầu hiện "×N", vòng sen dưới chân
      e.vongKieu = VONG_KIEU[s.vongKieu] ? s.vongKieu : "long"; // kiểu vòng chuyển sinh của người khác (máy chủ gửi vongKieu; KHÔNG dùng p.vk — vk là id sáng vũ khí P4, _veVkSang)
      e.hp = s.hp ?? 100; e.mp = s.mp ?? 100; e.vs = s.vs || null; e.qt = !!s.qt; // % sinh lực / nội lực (bảng đội ngũ), vòng sáng hỗ trợ đang bật (vongDoi)
      // NPC nhân vật mẫu (may-chu/npc-choi.js, cờ npc trong snapshot): đánh được như 1 người chơi — các trường
      // dưới đây để công thức sát thương (skDamage / heroDamage qua mobRes / serK) không vỡ khi đọc e.res / e.def
      // / e.series; máu thật ở máy chủ, hp% ở đây chỉ để hiện / xét sống-chết. _npcChoi trỏ tới entity bot để
      // vcDich dùng (vocong.js); rời khỏi tầm nhìn thì xóa trỏ.
      if (s.npc === 1) { e.npc = 1; e.alive = (s.hp ?? 100) > 0; e.radius = 14; e.def = 0; e.series = 0; e.res = { phys: 0, cold: 0, fire: 0, light: 0, poison: 0 }; this._npcChoi = e; }
      else if (e.npc) { e.npc = 0; if (this._npcChoi === e) this._npcChoi = null; }
      // Tỷ võ (mảnh 7): đối thủ là người chơi thật — bổ sung trường công thức sát thương
      // (như NPC nhân vật mẫu ở trên) để heroDamage/skDamage không đọc undefined; máu %
      // lấy từ snapshot như cũ, alive theo hp%.
      if (this.tv && s.name === this.tv.doiThu && !e.npc) { e.tvDoi = 1; e.alive = (s.hp ?? 100) > 0; e.radius = 14; if (e.def == null) e.def = 0; if (e.series == null) e.series = 0; if (!e.res) e.res = { phys: 0, cold: 0, fire: 0, light: 0, poison: 0 }; }
      else if (e.tvDoi && !(this.tv && s.name === this.tv.doiThu)) delete e.tvDoi;
      e.bh = typeof s.bh === "string" && s.bh ? s.bh : null; // dòng bang trên đầu "Tên bang(Chức)" (anh 14/11 — máy chủ dựng 1 lần ở nhịp người đó; Tống Kim / phân thân không có)
      e.bhc = e.bh && typeof s.bhc === "string" ? s.bhc : null; // mã chức (chu / lao / doi / de / an) — màu chức vụ (veDongBang)
      e.an = !!(s.bl && s.bl.includes(AN_BL)); // đang ẩn thân (AN_BL)
      e.kd = s.kd || null; // kháng / né thật họ đang có (Tống Kim — tkbot.js tkKhangPhat, lượt 86)
      e.bc = s.bc || null; // bùa hại họ đang dính (Tống Kim — tkbot.js buaHaiPhat; tongkim.js dongBo gắn lên bản chọn mục tiêu)
      e.bl = s.bl ? s.bl.filter((id) => id !== AN_BL) : null; if (e.bl && !e.bl.length) e.bl = null; // bùa lợi đang có (buaPhat — vẽ hình trạng thái)
      if (e.an && !this.thayAn(e) && this.player && this.player.target === e) this.player.target = null;
      this._moc(e, tr);
    }
    for (const k of [...this.others.keys()]) if (!seen.has(k)) { const e = this.others.get(k); if (this._npcChoi === e) this._npcChoi = null; this.others.delete(k); }
    for (const k of [...this.ptKhac.keys()]) if (!seen.has(k)) this.ptKhac.delete(k);
  }
  // nối các mốc mới của người khác vào hàng chờ vẽ — từ nhịp (setOthers) hoặc kênh tức thời (themMoc, mốc tới ngay khi họ ghi — anh 01/11 khuya
  // "mọi người thao tác bị khựng"); mốc đã có (nhịp gửi lại mốc kênh tức thời đã mang tới) thì bỏ, không tính vào độ trễ
  // nhanh: mốc qua kênh tức thời (themMoc); không: mốc nhịp bù (setOthers — tới chậm hơn, nhịp 0,45 giây). Độ mượt bước 1 (13/11 tối): trang mới không gửi mốc lúc
  // đứng yên -> đứng một lúc rồi chạy tiếp thì thêm mốc "còn ở chỗ cũ" ngay trước mốc mới (không trượt chậm suốt quãng nghỉ, khoảng cách mốc không phình -> vẽ trễ
  // không tăng đúng lúc bắt đầu chạy); độ chậm tin tới chỉ đo theo kênh tức thời khi kênh còn sống (mốc nhịp bù tới muộn làm vẽ trễ phình)
  _moc(e, tr, don, nhanh) {
    if (e.tkb) return this._mocBot(e, tr, don);
    const now = this.time;
    let got = false;
    // Dịch chuyển tức thời (chết về thành, đổi map, phù): cả chùm mốc mới nhảy xa
    // khỏi chỗ cũ trong ≤ ~1 giây (đúng dạng 3 mốc/1 giây của máy chủ) thì đặt thẳng
    // tới mốc cuối, bỏ nội suy — kể cả đoạn nhảy 600–1800 mà từng cặp mốc kề nhau
    // chưa tới ngưỡng. Chùm thường (đi bộ/chạy) không bao giờ nhảy > 600 trong 1 giây.
    const last0 = e.buf[e.buf.length - 1];
    if (last0) {
      const tuoi = tr.filter((m) => m[0] / 1000 > last0.ts);
      if (tuoi.length) {
        const dau = tuoi[0], cuoi = tuoi[tuoi.length - 1];
        if (Math.hypot(cuoi[1] - last0.x, (cuoi[2] - last0.y) * 2) > NHAY_XA && cuoi[0] - dau[0] <= 1050) {
          const [ms, x, y, dir, act, atkN, atk, fight, tx, ty, uid] = cuoi;
          const ts = ms / 1000;
          e.buf = [{ ts, x, y, dir, act, atkN, atk: atk === 2 ? "Attack2" : atk === 3 ? "Magic" : "Attack1", fight: !!fight, ...(tx != null ? { tx, ty } : {}), ...(uid > 0 ? { uid } : {}) }];
          e.off = now - ts; e.vuaDat = 1;
          return;
        }
      }
    }
    for (const [ms, x, y, dir, act, atkN, atk, fight, tx, ty, uid] of tr) {
      const ts = ms / 1000, last = e.buf[e.buf.length - 1];
      if (last && ts <= last.ts && ts > last.ts - 10) continue; // mốc đã có
      // nhảy cóc (anh 14/11): người đó đang chạy mà mốc cùng chỗ = máy họ chưa tính bước mới (tab ẩn: game tính 4 lần / giây, trang cũ lấy mốc 20 lần / giây)
      // -> bỏ mốc đó (giữ lại nếu cùng chỗ quá 0,6 giây — kẹt chân thật)
      const dangDi = !!last && (last.act === "run" || last.act === "jump");
      if (dangDi && (act === "run" || act === "jump") && x === last.x && y === last.y && ts - last.ts < 0.6) continue;
      // mới thấy / người đó tải lại trang (đồng hồ chạy lại từ 0) / mất tin lâu / nhảy xa (dịch chuyển tức thời): bắt đầu lại
      const nhayXa = !!last && ts > last.ts && Math.hypot(x - last.x, (y - last.y) * 2) > NHAY_XA;
      if (!last || ts <= last.ts - 10 || ts - last.ts > 10 || nhayXa) { e.buf = []; e.off = now - ts; e.vuaDat = 1; }
      // nghỉ rồi chạy tiếp: chèn mốc "còn ở chỗ cũ" ngay trước mốc mới — chỉ khi mốc trước là lúc đứng (đứng / đánh / ngồi…); mốc trước đang chạy mà mốc thưa
      // (tab ẩn 4 mốc / giây, máy yếu) thì nội suy liền — trước chèn cả lúc này: đứng 0,2 giây rồi vọt 0,05 giây (nhảy cóc, anh 14/11)
      else if (ts - last.ts > (dangDi ? Math.max(0.6, e.gap * 3) : Math.max(0.15, e.gap * 2))) { if (last.x !== x || last.y !== y) e.buf.push({ ...last, ts: ts - Math.min(0.1, Math.max(0.03, e.gap)) }); }
      // khoảng cách mốc: chỉ học lúc người đó đang di chuyển — mốc "vẫn ở đây" lúc đứng yên (cách 250 ms) mà học vào thì gap phình, vẽ trễ phình (soát t56 14/11);
      // mốc thưa đi (tab ẩn) thì học nhanh (2–3 mốc — vẽ trễ đủ để luôn có 2 mốc mà nội suy), dày lại thì bớt dần
      else if (dangDi || last.x !== x || last.y !== y) { const g = Math.min(1, ts - last.ts); e.gap = g > e.gap ? e.gap * 0.5 + g * 0.5 : e.gap * 0.8 + g * 0.2; }
      e.buf.push({ ts, x, y, dir, act, atkN, atk: atk === 2 ? "Attack2" : atk === 3 ? "Magic" : "Attack1", fight: !!fight, ...(tx != null ? { tx, ty } : {}), ...(uid > 0 ? { uid } : {}) });
      got = true;
    }
    if (e.buf.length > 60) e.buf.splice(0, e.buf.length - 60);
    if (got) {
      const age = now - e.buf[e.buf.length - 1].ts;
      e.off = Math.min(e.off, age);                           // lệch đồng hồ 2 máy: lấy lần tin tới nhanh nhất
      if (nhanh || !this.kenhSong) { const dl = Math.min(10, Math.max(0, now - (e.lagLuc ?? now))); e.lagLuc = now; e.lag = Math.max(e.lag * OTHER_LAG_GIAM ** dl, age - e.off); } // tin tới chậm hơn lần nhanh nhất bao lâu (kênh tức thời; kênh đứt: cả nhịp)
    }
  }
  // bot Tống Kim ở máy không chạy não (anh 06/11 "bot di chuyển vẫn chán … đánh vẫn lag và giật nhảy"): chủ trận chỉ báo con đổi (tongkim.js guiViTri)
  // nên mốc từng con thưa — trước đo trễ / khoảng cách mốc riêng từng con: con vừa đứng yên thì khoảng cách mốc phình (trễ 0,38–0,6 giây, khác
  // nhau từng con), đồng hồ vẽ con đó dừng ở mốc cuối rồi tụt lại sau, đi lại thì trượt chậm suốt quãng nghỉ. Nay như quái chung (quaichung.js
  // viTri / dongHoVe): 1 đồng hồ cho cả trận (_dhBot — đo trễ theo mọi tin chủ trận, mốc mới nhất = tin gần nhất: con không có trong tin là không
  // đổi), con đứng yên một lúc mà nay báo chỗ khác thì thêm mốc "còn ở chỗ cũ" ngay trước — không trượt chậm suốt quãng nghỉ
  // don: tin báo đòn (tongkim.js guiViTri — chỉ con vừa vung): không lấy làm mốc nhịp
  _mocBot(e, tr, don) {
    const now = performance.now() / 1000; // đồng hồ thật lúc tin tới (this.time chỉ nhích theo bước logic — lệch tới 1 khung)
    for (const [ms, x, y, dir, act, atkN, atk, fight, ngua] of tr) {
      const ts = ms / 1000;
      // nho = 1: các dòng cùng 1 tin (cùng ts) không quên thêm — chỉ tin mới hơn mới quên theo thời gian (soát lần 2 06/11: trước mỗi dòng × BOT_NHO, 20
      // bot / tin là quên ~0,82 mỗi tin chứ không phải 0,99 mỗi 0,1 giây)
      let D = this._dhBot, nho = 1;
      if (!D || ts <= D.last - 10 || ts - D.last > 10) { // đổi chủ trận / mất tin lâu: đồng hồ mới (mã tăng mãi — tongkim.js có thể xóa _dhBot); bỏ mốc cũ của mọi bot
        D = this._dhBot = { id: (this._dhBotN = (this._dhBotN || 0) + 1), off: now - ts, lag: 0.15, gap: 0.1, last: ts, lastReg: ts, vt: null, luc: null };
        if (this.tk && this.tk.bots) for (const b of this.tk.bots.values()) if (b.dhBot !== D.id) { b.buf = []; b.dhBot = D.id; b.vuaDat = 1; } // soát 06/11: con không có trong tin này giữ mốc đồng hồ cũ -> vẽ sai; vuaDat: mốc mới sau reset thì updateOther không kẹp (như người)
        if (this.tk && this.tk.binh) for (const b of this.tk.binh.values()) if (b.dhBot !== D.id) { b.buf = []; b.dhBot = D.id; b.vuaDat = 1; } // + quân NPC trận thật (cùng đồng hồ)
      }
      else if (ts > D.last) {
        // tin theo nhịp 100 ms (không có dấu tin báo đòn d, cách tin theo nhịp trước ≥ 80 ms — chủ trận bản cũ không đánh dấu): đo khoảng cách mốc +
        // lastReg = mốc cuối đồng hồ vẽ được bám tới (soát lần 2 06/11: tin báo đòn đẩy D.last lên trước mốc của con đang chạy)
        const kc = ts - D.last, kr = ts - (D.lastReg ?? D.last);
        if (!don && kr >= 0.08) { D.gap = D.gap * 0.8 + Math.min(1, kr) * 0.2; D.lastReg = ts; }
        nho = BOT_NHO ** Math.min(10, kc / 0.1); D.last = ts;
      }
      const age = now - ts; D.off = Math.min(D.off, age); D.lag = Math.max(D.lag * nho, age - D.off);
      if (e.dhBot !== D.id) { e.dhBot = D.id; e.buf = []; e.vuaDat = 1; } // xóa buf (đổi đồng hồ): mốc mới sau reset thì updateOther không kẹp, như người
      const z = e.buf[e.buf.length - 1];
      if (z && ts <= z.ts) continue; // mốc đã có / tin cũ
      // Snap dịch chuyển (mở rộng lưới snap của _moc sang bot TK, 01/12): mốc mới nhảy xa > NHAY_XA khỏi mốc trước trong ≤ 1,05 giây
      // (đúng nhịp tin) thì đặt thẳng tới mốc mới, bỏ nội suy — chết về doanh / dịch chuyển không lướt. Ngựa nhanh nhất 310 px/s: nhảy
      // > 600 đòi hỏi dt > 1,94 giây, vượt cửa 1,05 giây nên đợt tin thưa không bao giờ snap nhầm; ngưỡng 600 đã kiểm lại bằng tốc tối đa ×
      // nhịp tin dài nhất (đo _dhBot lượt sosanh: lag max 1,31 giây, gap tb 0,28 — không có nhịp 2 giây; xem thêm BAO-CAO.md).
      let snapMoi = false;
      if (z && ts > z.ts && Math.hypot(x - z.x, (y - z.y) * 2) > NHAY_XA && ts - z.ts <= 1.05) { e.buf = []; e.vuaDat = 1; snapMoi = true; }
      if (!snapMoi && z && ts - z.ts > D.gap * 1.5 + 0.05 && (z.x !== x || z.y !== y)) e.buf.push({ ...z, ts: ts - D.gap });
      e.buf.push({ ts, x, y, dir, act, atkN, atk: atk === 2 ? "Attack2" : atk === 3 ? "Magic" : "Attack1", fight: !!fight, ngua: !!ngua });
    }
    if (e.buf.length > 60) e.buf.splice(0, e.buf.length - 60);
  }
  // đồng hồ vẽ chung của bot Tống Kim: bước 1 lần mỗi World.update (buocVe — mốc mới nhất = tin chủ trận gần nhất)
  _veBot() {
    const D = this._dhBot, now = performance.now() / 1000;
    if (D.luc !== this.time) { D.vt = buocVe(D.vt, now - D.off - Math.min(OTHER_DELAY_MAX, D.lag + D.gap + BOT_DU), D.lastReg ?? D.last, D.wl == null ? 0 : Math.min(0.25, now - D.wl)); D.wl = now; D.luc = this.time; } // mốc cuối = tin theo nhịp gần nhất (_mocBot)
    return D.vt;
  }
  // mốc qua kênh tức thời (main.js Net.wsNghe("vt") — may-chu/the-gioi.js): người chưa thấy qua nhịp thì bỏ (nhịp tạo người, đồ mặc…)
  themMoc(name, tr) { const e = this.others.get(name); if (e && Array.isArray(tr)) this._moc(e, tr, false, true); }
  // Đang dịch chuyển giữa 2 mốc thì chạy, hướng theo đường đi; đứng giữa 2 mốc thì theo động tác người đó báo (đứng / ngồi / chết / bị
  // đánh). Đòn mới (atkN đổi) đánh lại từ khung đầu, đánh hết đòn mới đổi động tác khác.
  updateOther(e, dt) {
    e.t += dt;
    const diDung = diEm("dung"), diQuay = diEm("quay"); // DI-EM: cờ từng cách, đọc 1 lần / bước
    const xCu = e.x, yCu = e.y, vtCu = e.vt, datMoi = !!e.vuaDat; // kẹp tốc độ vẽ (độ mượt bước 2): vị trí + đồng hồ trước bước này
    if (datMoi && diQuay) xoaHuongEm(e); // DI-EM: dịch chuyển thì gieo lại hướng từ mốc mới
    if (datMoi && diDung) e._duoiEm = 0; // DI-EM: dịch chuyển thì hết đuổi theo
    const B = e.buf; if (!B.length) return;
    // thời điểm vẽ (đồng hồ người đó): bám êm thời điểm nên vẽ (buocVe — không nhảy lùi khi tin tới muộn, không nhảy tới khi tin tới lại)
    // người đó đang đứng yên (2 mốc cuối trùng chỗ — độ mượt bước 1, 13/11 tối): đồng hồ vẽ chạy theo thời gian thật, không dừng ở mốc cuối (lúc đứng yên mốc chỉ tới
    // mỗi 250 ms — trước đồng hồ tụt ~0,2 giây rồi bắt đầu chạy mới đuổi theo); đang chạy thì như cũ (không vẽ quá mốc mới nhất)
    const Bc = B[B.length - 1], Bt = B[B.length - 2], tinh = !Bt || (Math.abs(Bc.x - Bt.x) < 0.5 && Math.abs(Bc.y - Bt.y) < 0.5), dichVe = this.time - e.off - Math.min(OTHER_DELAY_MAX, e.lag + e.gap + OTHER_DU);
    const rt = e.tkb && this._dhBot && e.dhBot === this._dhBot.id ? this._veBot() : (e.vt = buocVe(e.vt, dichVe, tinh && !e.tkb ? Math.max(Bc.ts, dichVe + VE_SAP_HET) : Bc.ts, dt));
    while (B.length > 1 && B[1].ts <= rt) B.shift();
    const a = B[0], b = B[1];
    // bot Tống Kim lên / xuống ngựa đúng lúc vẽ tới mốc đó (soát lần 2 06/11: trước đổi ngay lúc tin tới — ngựa mất trước khi bot vẽ tới chỗ đứng đánh 0,2–0,4 giây)
    if (e.tkb && e.coNgua && a.ngua != null && a.ngua !== !!e.ngua) { e.ngua = a.ngua; e.look = e.ngua ? e.lookNgua : e.lookBo; }
    let moving = false;
    if (b && rt > a.ts) {
      const k = (rt - a.ts) / (b.ts - a.ts);
      e.x = a.x + (b.x - a.x) * k; e.y = a.y + (b.y - a.y) * k;
      moving = Math.hypot(b.x - a.x, b.y - a.y) > 2;
      if (moving) e.chayLuc = this.time;
      if (moving) e.dir = diQuay ? huongEm(e, b.x - a.x, (b.y - a.y) * 2) : dirOf(b.x - a.x, (b.y - a.y) * 2);
    } else { e.x = a.x; e.y = a.y; if (diDung) e._duoiEm = 0; }
    // Kẹp tốc độ vẽ (độ mượt bước 2, 29/11): vị trí vẽ nhảy quá VE_CAP trong 1 bước thì giữ lại ở VE_CAP và lùi đồng hồ vẽ theo tỉ lệ để đuổi êm ở bước sau; mốc mới sau reset thì không kẹp. Bot Tống Kim cũng bị kẹp như người (gộp luật vẽ 01/12): bot không có e.vt riêng — đồng hồ vẽ là _dhBot chung (_veBot), e.vt không tồn tại (tkTaoBot không đặt) nên điều kiện vtCu != null cũ làm kẹp không bao giờ chạy cho bot; kẹp bot chỉ theo vị trí vẽ, không lùi đồng hồ chung (lùi chung sẽ làm chậm cả trận). Mốc mới sau reset (vuaDat do _mocBot đặt khi xóa buf) thì không kẹp, như người.
    // DI-EM dừng êm: đuổi theo thì trần co dần (capEm); đuôi đuổi theo (còn < VE_CAP sau khi
    // đã kẹp) vẫn co tiếp — sàn capEm 5 px nên dưới 5 px thì đặt nốt luôn, không rề rà.
    // Hết đuổi (đứng ở mốc / dịch chuyển) thì cờ tắt, bước thường sau đó không bị co.
    if (!e.vuaDat && (vtCu != null || e.tkb)) { const dd = Math.hypot(e.x - xCu, e.y - yCu); let cap = VE_CAP; if (diDung) { if (dd > VE_CAP) { cap = capEm(dd); e._duoiEm = 1; } else if (e._duoiEm) cap = capEm(dd); } if (dd > cap) { const kk = cap / dd; e.x = xCu + (e.x - xCu) * kk; e.y = yCu + (e.y - yCu) * kk; if (vtCu != null) e.vt = vtCu + (e.vt - vtCu) * kk; } } else e.vuaDat = 0;
    // Pha chạy theo quãng đường THẬT SỰ ĐÃ VẼ trong bước này (sau kẹp VE_CAP): e.t vẫn chạy theo giờ thật cho đòn / nhảy / đứng,
    // còn e.tChay chỉ nhích theo ldist đã vẽ — chân không chạy tại chỗ lúc bị kẹp / chờ mốc, không reset về khung 0 mỗi lần
    // chạy -> đứng -> chạy (setAct vẫn reset e.t như cũ). Mốc mới sau reset thì pha về 0, khỏi nhảy khung.
    if (datMoi) e.tChay = 0; else e.tChay = (((e.tChay || 0) + ldist(xCu, yCu, e.x, e.y) / RUN) % DUR.run + DUR.run) % DUR.run;
    e.fight = a.fight;
    if (a.act === "attack" && a.atkN !== e.atkN) { e.atkN = a.atkN; e.attack = a.atk; e.dir = a.dir; if (diQuay) xoaHuongEm(e); e.act = "attack"; e.t = 0; return; }
    if (e.act === "attack" && e.t < (e.tkb && e.atkDur ? e.atkDur : DUR.attack)) return; // bot Tống Kim: độ dài đòn theo tốc đánh của bot (tkbot.js tkTaoBot)
    if (a.act === "jump") { e.jumpN = a.atkN | 0; this.setAct(e, "jump"); return; } // khinh công của người khác: số vòng nhảy đi kèm mốc (main.js)
    // dừng ngắn (< GIU_CHAY — giữa 2 mốc gần trùng, tin tới chậm) mà người đó không báo ngồi / chết / bị đánh: giữ động tác chạy, không chớp chạy -> đứng -> chạy
    const giuChay = !moving && !["sit", "die", "hurt"].includes(a.act) && a.act !== "attack" && this.time - (e.chayLuc ?? -9) < GIU_CHAY;
    if (!moving && !giuChay) { e.dir = a.dir; if (diQuay) xoaHuongEm(e); }
    this.setAct(e, moving || giuChay ? "run" : ["sit", "die", "hurt"].includes(a.act) ? a.act : "stand");
  }

  // ---------- cập nhật ----------
  update(dt) {
    _nhipGio(this.P, performance.now()); // bẫy bản nhái (đầu file): tên miền nhà -> thôi ngay
    this.time += dt;
    this.updateHero(dt);
    // bụi dưới chân (MAP_DEP): chạy được 50 px logic thì bốc 1 cụm, tối đa 30 cụm cùng lúc
    const dep = depCua(this);
    if (dep && dep.bui) {
      const p = this.player;
      if (p.act === "run" && p.hp > 0) {
        const dx = p.x - this._buiX, dy = (p.y - this._buiY) * 2;
        this._buiD += Math.hypot(dx, dy); this._buiX = p.x; this._buiY = p.y;
        if (this._buiD > 50) { this._buiD = 0; if (this._bui.length < 30) this._bui.push({ x: p.x + rnd(-8, 8), y: p.y + rnd(-2, 3), t: 0, r: rnd(8, 12) }); }
      } else { this._buiX = p.x; this._buiY = p.y; this._buiD = 0; }
    }
    { const giu = []; for (const b of this._bui) { b.t += dt; if (b.t < 0.8) giu.push(b); } this._bui = giu; }
    this.demHao();
    const _tMob = performance.now();
    for (const m of this.mobs) this.updateMob(m, dt);
    for (const m of this.dongMinh) this.updateMob(m, dt);
    this._msMob = performance.now() - _tMob; // counter chặng A
    this.separate();
    // quái chết: mờ dần rồi bỏ; giữ đủ số quái
    { const giu = []; for (const m of this.mobs) if (m.alive || m.coc || m.tkb || m.tkn || m.deadT < 2.5) giu.push(m); this.mobs = giu; } // cọc đảo Tẩy Tủy giữ lại để mọc lại; bot / người phe kia Tống Kim: tongkim.js giữ danh sách
    if (this.dongMinh.length) { const giu = []; for (const m of this.dongMinh) if (m.alive || m.tkb || m.deadT < 2.5) giu.push(m); this.dongMinh = giu; }
    if (this.diem && !this.suKien && (this._xaT = (this._xaT || 0) + dt) > 2) { this._xaT = 0; this.boQuaiXa(); }
    if (this.respawnT == null) this.respawnT = 0;
    let alive = 0; for (const m of this.mobs) if (m.alive && !m.boss) alive++; // sau boQuaiXa (no co the bo quai) — dem bang vong lap, khong loc mang
    if (alive < this.cap && !this.dev.noSpawn && !this.suKien && this.zone.m && this.zone.m.length) { this.respawnT -= dt; if (this.respawnT <= 0) { this.spawnMob(false); this.respawnT = rnd(...RESPAWN) / Math.max(1, this.cap - alive); } }
    for (const n of this.npcs) { n.t += dt; if (n.type === "thanlong") this.tickThanLong(n, dt); }
    for (const e of this.others.values()) this.updateOther(e, dt);
    for (const e of this.ptKhac.values()) this.updateOther(e, dt);
    if (this.phanThan.length) this.capNhatPhanThan(dt);
    for (const t of this.texts) { t.t += dt; t.y -= 38 * dt; }
    if (this.drops.length) this.updateDrops(dt);
    if (this.shots.length) this.updateShots(dt);
    const _tVc = performance.now();
    if (this.P.vc) this.vcUpdate(dt);
    this._msVc = performance.now() - _tVc; // counter chặng A
    { const giu = []; for (const f of this.fxs) { f.t += dt; if (f.t < f.dur) giu.push(f); } this.fxs = giu; }
    { let w = 0; const T = this.texts; for (let i = 0; i < T.length; i++) if (T[i].t < 1.1) T[w++] = T[i]; T.length = w; } // F3: loc texts tai dung vi tri goc (SAU updateDrops/Shots/vcUpdate) — nen chat trong, khong cap phat mang moi
  }

  // đếm hao mòn: ra đòn = atkN tăng (đòn thường + chiêu); vùng bản đồ client 512 × 1024 logic = 512 × scale điểm bản đồ web mỗi chiều
  // (bản đồ web bắt đầu đúng mép vùng — main.js zoneNpcs)
  demHao() {
    const p = this.player, n = p.atkN || 0, V = 512 * this.P.maps.scale, vk = Math.floor(p.x / V) * 65536 + Math.floor(p.y / V);
    if (n > this._atkN) this.hao[0] += n - this._atkN;
    this._atkN = n;
    if (this._vung != null && vk !== this._vung) this.hao[2]++;
    this._vung = vk;
  }

  // uống thuốc x (ItemDB.item của thuốc): lần hồi đầu ngay khi uống. Trả false nếu đang trọng thương.
  // hệ số hồi sinh lực: bùa hại của siêu boss (anh 18/11 "giảm hồi máu" — bosstg.js buaSk p.skBua.giamHoi %) — thuốc, tự hồi, ngồi, hút máu, hồi ngay
  hoiK() { const b = this.player && this.player.skBua; return b && b.until > this.time ? Math.max(0, 1 - (b.giamHoi || 0) / 100) : 1; }
  drink(x) {
    const p = this.player; if (p.hp <= 0) return false;
    if (x.hp) p.potHp = { v: x.hp[0], n: x.hp[1], t: 0.5 };
    if (x.mp) p.potMp = { v: x.mp[0], n: x.mp[1], t: 0.5 };
    return true;
  }

  updateHero(dt) {
    const p = this.player, h = this.hero, K = this.quaiVC ? this.heroK() : 1; // K: đang bị làm chậm (quái có võ công) thì động tác + chạy 50 %
    p.t += dt * K;
    if (p.hp <= 0) {
      p.potHp = p.potMp = null; this.pkLuiDang = this.pkLuiBo = false; this.pkVe = null; // thẻ PK: trọng thương thì thôi về doanh / ra lại (hồi sinh ở doanh)
      // chết giữa lúc khinh công / lướt / chiêu đang chờ: bỏ hết (anh 16/11 — Tống Kim hồi sinh tại chỗ: nhánh này return trước jumpTick nên cú nhảy dở còn
      // nguyên, hồi sinh xong nhịp đầu kéo nhân vật từ hậu doanh về đường nhảy cũ; chiêu chờ thì bắn ngay sau khi đứng dậy)
      p.jump = null; p.dash = null; p.queueAt = p.queueSelf = null;
      p.act = "die"; p.deadT += dt;
      if (this.onRevive && p.deadT > DIE_TIME && !p.reviving) { p.reviving = true; this.onRevive(); }
      if (p.deadT > PLAYER_REVIVE) {
        if (this.onRevive) return; // main.js: bảng trọng thương -> về thành dưỡng sức
        const s = this.map.randomSpot(rand, (x, y) => this.mobs.some((m) => m.alive && ldist(x, y, m.x, m.y) < 260));
        if (s) [p.x, p.y] = s;
        p.hp = p.hpMax; p.mp = p.mpMax; p.deadT = 0; this.setAct(p, "stand"); p.target = null; p.path = null;
      }
      return;
    }
    // khu an toàn của thôn / thành (anh 02/11 "phân định rõ khu vực đánh quái được / không được — trong client có"): trong khu (map.an — trong
    // các cổng có trap đổi trạng thái chiến đấu) là phi chiến đấu như client: không ra đòn / chiêu tấn công (dưới: mục tiêu, castAt, useLeft);
    // qua cổng thì báo (onAnToan — lần đầu vào bản đồ không báo)
    const an = this.map.an(p.x, p.y) || (!!this.tk && (this.tk.xem || this.tkAnToan(p, this.tk.phe))); // Tống Kim: doanh phe mình cũng là khu an toàn (không đánh ra — soát 05/11); lôi đài: người xem / đã bị hạ (loidai.js st.xem) không đánh được
    if (an !== p.an) { const dau = p.an === undefined; p.an = an; if (!dau && this.onAnToan) this.onAnToan(an); }
    // dưỡng sức ở thành sau khi trọng thương: đang tự đánh và không đi đâu thì tự ngồi; đầy sinh lực + nội lực thì đứng dậy, báo onRested
    // "Phục hồi sinh lực mỗi nửa giây" của đồ: hồi cả khi đứng / đánh (đứng không tự hồi chỉ là khi không có đồ — anh chốt 23/10)
    if (p.lifeRegen > 0 && p.hp < p.hpMax) p.hp = Math.min(p.hpMax, p.hp + ((p.lifeRegen * 2 * dt * (100 + (p.lifeRegenPct || 0))) / 100) * this.hoiK());
    // bùa giảm hồi sinh lực quá mức hồi (Bắc Minh Đáo Hải, Túy Tiên Tá Cốt — anh 17/11): sinh lực tụt dần như bùa hút máu trên quái, không làm chết (giữ ≥ 1)
    else if (p.lifeRegen < 0 && p.buaK && p.hp > 1) p.hp = Math.max(1, p.hp + p.lifeRegen * 2 * dt);
    // "Phục hồi thể lực mỗi nửa giây" của đồ: hồi lúc không chạy (engine KNpc: m_CurrentStamina += m_CurrentStaminaGain khi m_Doing != do_run)
    if (p.stRegen > 0 && p.act !== "run" && p.st < p.stMax) p.st = Math.min(p.stMax, p.st + p.stRegen * 2 * dt);
    for (const [k, v, max] of [["potHp", "hp", "hpMax"], ["potMp", "mp", "mpMax"]]) {
      const e = p[k]; if (!e) continue;
      for (e.t += dt; e.t >= 0.5 && e.n > 0; e.t -= 0.5, e.n--) p[v] = Math.min(p[max], p[v] + (v === "hp" ? e.v * this.hoiK() : e.v));
      if (e.n <= 0) p[k] = null;
    }
    if (this.quaiVC && this.heroTick(dt)) return; // quái có võ công: trúng độc mất máu; choáng thì đứng yên, bỏ chiêu đang ra (vocong.js)
    if (this.resting) {
      if (p.hp >= p.hpMax && p.mp >= p.mpMax) { this.resting = false; if (p.sit) this.sit(false); if (this.onRested) this.onRested(); }
      // tự dưỡng sức (phần tự đánh): đang cưỡi thì xuống ngựa trước như người chơi phải làm, rồi ngồi thiền
      else if (!p.sit && this.auto && !p.goal && !(p.path && p.path.length) && (!this.riding() || this.doiNgua(false))) this.sit(true); // chưa đủ 3 giây từ lần lên ngựa: chờ
    }
    // ngồi: hồi sinh lực 6 % / nội lực 9 % mỗi giây (TẠM — client chỉ ghi thể lực khi ngồi: stamina.ini SitAdd 10 ‰; số hồi sinh lực /
    // nội lực khi ngồi nằm trong engine), tự đánh tạm dừng; đi / đánh / bị đánh thì đứng dậy. Đứng thì không tự hồi (như client).
    if (p.jump) { this.jumpTick(p, dt); return; }
    // đường đua (anh 16/11 — duangua.js): chờ xuất phát / đang bị choáng thì đứng yên — bỏ mọi đường đi (bấm đất, giữ chuột, cần điều khiển, đi tới NPC), nhắc 1 câu
    if (this.giuYen) {
      if ((p.path && p.path.length) || p.goal || p.talkTo) { if (this.onGiu) this.onGiu(); }
      p.path = null; p.goal = null; p.talkTo = null; p.loot = null; p.target = null;
      if (p.act !== "stand" && p.act !== "sit") this.setAct(p, "stand");
      return;
    }
    if (p.sit) {
      p.hp = Math.min(p.hpMax, p.hp + p.hpMax * 0.06 * dt * this.hoiK()); p.mp = Math.min(p.mpMax, p.mp + p.mpMax * 0.09 * dt);
      if (p.act !== "sit") this.setAct(p, "sit");
      return;
    }
    // xong động tác trong vòng này thì đi tiếp luôn (ra đòn / chiêu kế ngay, không lóe 1 khung đứng giữa 2 chiêu)
    if (p.act === "attack" && !this.heroAttacking(p, dt)) return;
    if (p.dash) return; // đang lướt tới mục tiêu (võ công MisslesForm 11 — vocong.js vcUpdate di chuyển)
    if (p.act === "hurt" && p.t < (p.hurtDur ?? DUR.hurt)) return; // giật: dài theo Thời gian phục hồi (vocong.js giatHero)
    if (p.queueSelf) { const id = p.queueSelf; p.queueSelf = null; if (this.castSelf(id)) return; } // bùa bấm lúc đang vung đòn
    if (p.queueAt) { const q = p.queueAt; p.queueAt = null; if (this.castAt(q.id, null, q.pt[0], q.pt[1])) return; } // chiêu vào khoảng không bấm lúc đang vung
    // đang giữ chuột chạy theo con trỏ (main.js holdTick — anh 26/10): tự đánh tạm chỉ chạy — không dùng bùa, nhặt đồ, nhắm quái.
    // tamDung (main.js loadZone — anh 31/10 khuya "về thành nó chạy thẳng ra mộc nhân Ba Lăng"): vào thành lúc tự đánh đang bật thì tạm
    // dừng như thế tới khi bấm bật lại (đánh mộc nhân) hoặc ra bãi. Boss thế giới ở thôn / thành (anh 02/11 — ngoài cổng Ba Lăng / Biện Kinh):
    // đang tạm dừng mà boss còn sống đứng gần (bossGan) thì vẫn tự đánh, chỉ nhắm boss (nearestMob)
    const tu = this.auto && !this.holdMove && (!this.tamDung || !!this.bossGan(false) || !!this.nhimGan(false) || !!this.tvDoiThuSong()); // tỷ võ (40-tyvo-cham-do): đang đấu thì tự đánh vẫn chạy trong thành — chỉ nhắm đối thủ (nearestMob), không đánh mộc nhân
    if (this.P.vc && tu && p.atkT <= 0 && this.autoBuff()) return; // Trợ Thủ: tự dùng bùa / bật vòng sáng / bùa hại trước
    // đang đi tới NPC: đủ gần (70 logic) hoặc đã tới ô đi được gần NPC nhất thì đứng lại, quay mặt, mở hội thoại
    if (p.talkTo) {
      const n = p.talkTo;
      if (ldist(p.x, p.y, n.x, n.y) <= 70 || !p.goal) { p.path = null; p.goal = null; p.manual = false; p.talkTo = null; p.dir = dirOf(n.x - p.x, (n.y - p.y) * 2); this.setAct(p, "stand"); if (this.onTalk) this.onTalk(n); return; }
    }
    // nhặt đồ: tới nơi thì nhặt; đi hết đường mà chưa tới (vật sát vật cản) thì thôi. Con đang đánh vừa chết -> nhặt trước rồi mới tìm con mới
    if (p.target && (!p.target.alive || p.target.an || (this.tk && (p.target.tkb || p.target.tkn) && this.tkAnToan(p.target, p.target.tkPhe)))) p.target = null; // Tống Kim: địch vào doanh của họ thì thôi
    // Trợ Thủ thẻ PK (anh 06/11 — chỉ trong trận Tống Kim, pk()): sinh lực thấp thì về doanh (lui), không nhặt đồ; ưu tiên "kẻ đang đánh mình" / "người
    // chơi trước" thì đổi sang con đó giữa 2 đòn (pkDoi)
    // trận thật Tống Kim (anh 06/11 — đặc tả đợt 2): Trợ Thủ đứng ở hậu doanh lúc đang đánh -> tự ra cổng hậu doanh (bẫy), ra rồi về chỗ vừa ngã (tkbot.js tkTuRa)
    const PK = tu ? this.pk() : null, lui = this.pkLuiTick(p, PK, dt) || (tu && !!this.tk && this.tk.tran && this.tkTuRa(p, dt));
    if (PK && !lui) this.pkDoi(p, PK);
    if (p.loot) {
      const d = p.loot, k = ldist(p.x, p.y, d.x, d.y);
      if (d.picked || !this.drops.includes(d)) p.loot = null;
      else if (k <= PICK || (!(p.path && p.path.length) && k <= PICK * 3)) { d.picked = true; p.loot = null; p.goal = null; p.path = null; p.manual = false; if (this.onPick) this.onPick(d); }
      else if (!p.goal) { d.skip = true; p.loot = null; }
    }
    const theoDi = tu && !p.manual && this.theoSau(p); // theo sau: đang chạy lại gần người đang theo thì chưa tìm đồ / quái
    // đánh cùng mục tiêu ở bãi quái chung / Vượt Ải (anh 02/11): đội trưởng đổi con thì đổi theo ngay (giữa 2 đòn, không đang nhặt đồ)
    if (!theoDi && tu && !p.manual && !p.loot && p.target && p.act !== "attack" && !p.cast) { const muc = this.mucDoi(); if (muc && muc !== p.target && !this.laTv(p.target)) { p.target = muc; p.tgtT = 0; p.tgtD = null; p.path = null; } } // tỷ võ (40): đang nhắm đối thủ thì không đổi sang mục tiêu đội — giữ đối thủ tới hết trận
    if (!theoDi && !PK && !p.loot && !p.goal && tu && !p.manual && this.drops.length && (!p.target || p.hp > p.hpMax * NHAT_MAU)) {
      const th = this.theo ? this.theo() : null, d = this.nearestLoot(th && th.theo ? [th.x, th.y, THEO_NHAT - 60] : null); // theo sau: vật gần người đang theo
      if (d) this.goLoot(d, false);
    }
    // mục tiêu
    if (!theoDi && !lui && !p.target && !p.goal && tu && (!p.manual || !p.path)) { p.manual = false; p.target = this.nearestMob(); p.tgtT = 0; p.tgtD = null; if (!p.target && !p.loot) this.autoIdle(p); }
    if (PK && p.target && !p.manual && this.P.vc && p.atkT <= 0 && this.pkHai(PK, p.target)) return; // PK: mục tiêu vừa nhắm / vừa đổi (pkDoi) — bùa hại trước đòn đầu
    // Trợ Thủ "Đổi mục tiêu": danh.doi giây không lại gần được (kẹt, bị chắn, quái đứng chỗ không tới được) mà cũng chưa ra đòn được vào con
    // đang nhắm -> bỏ con đó 5 giây, chọn con khác. Đang chạy tới (khoảng cách còn giảm) thì không tính — bản đầu tính cả lúc chạy tới con
    // xa nên ở bãi rộng nhân vật chạy qua chạy về giữa 2 con (anh báo 25/10).
    if (p.target && this.auto && !p.manual) {
      const A = this.hero.auto && this.hero.auto.danh, d = ldist(p.x, p.y, p.target.x, p.target.y);
      if (p.tgtD == null || d < p.tgtD - 8) { p.tgtD = d; p.tgtT = 0; } else p.tgtT = (p.tgtT || 0) + dt;
      if (A && p.tgtT > A.doi) { this.boMuc(p.target); p.target = null; p.path = null; }
    }
    if (p.target) {
      const m = p.target, d = ldist(p.x, p.y, m.x, m.y);
      // võ công: chiêu dùng được thì đánh theo tầm chiêu. Tính cả lúc đang chờ giữa
      // 2 chiêu — bản đầu lúc chờ lấy tầm đòn thường nên mỗi lần chờ lại chạy sát vào quái, chiêu tầm xa thành đánh áp sát (anh báo 25/10).
      // Trợ Thủ "Tiếp cận" (thẻ Đánh quái, anh 27/10 — người chơi tự điền, mặc định 75): khi tự đánh chạy tới cách quái chừng đó (đơn vị
      // client) rồi mới ra chiêu / đánh, cả chiêu tầm xa; tầm chiêu / đòn thường ngắn hơn thì theo tầm đó; 0 = đứng ở tầm chiêu. Thẻ PK (anh 06/11 "auto PK
      // thêm 1 ô tiếp cận để ng chơi chọn, thêm nút tích đồng bộ với phạm vi kĩ năng"): tích Theo phạm vi kỹ năng (PK.tiepTam) = tới tầm chiêu mà đánh; bỏ
      // tích = Tiếp cận của thẻ PK (PK.tiep, cùng đơn vị) — không theo ô Tiếp cận của thẻ Đánh quái
      const plan = this.P.vc ? this.atkPlan() : null, AD = this.hero.auto && this.hero.auto.danh;
      // chiêu không hợp vũ khí đang cầm / cấm cưỡi ngựa: đứng yên (đã báo), như client — không chạy vào đánh tay không
      if (plan && plan.block) { p.path = null; p.dir = dirOf(m.x - p.x, (m.y - p.y) * 2); this.setAct(p, "stand"); return; }
      // anh 16/11: Tiếp cận tối đa = tầm chiêu xa nhất của phái (vocong.js tamPhai — số cũ lưu lớn hơn thì kẹp); đánh boss (auto.js laBoss): tự đánh hay đánh
      // tay, phái tầm xa phải vào trong BOSS_TAM rồi mới đánh (phái áp sát tầm ≤ 75 không đổi) — đòn từ xa hơn cũng không tính (hit / misHit: gầnBoss)
      const tc0 = PK ? (PK.tiepTam ? 0 : PK.tiep) : AD && AD.tiep, tc = tc0 > 0 ? Math.min(tc0, this.tamPhai()) : 0, tiep = this.auto && !p.manual && tc > 0 ? tc * SCALE : Infinity;
      const reach = Math.min(plan ? plan.range : p.reach, tiep, PK && this.pkTam && !p.manual ? this.pkTam : Infinity, laBoss(m) ? BOSS_TAM * SCALE : Infinity); // PK: còn bùa hại chưa ra thì tới tầm bùa trước (pkHai)
      // trong tầm là đánh — đạn (võ công, ám khí) bay qua vật cản nên không cần đường thẳng trống (bản trước phải chạy vòng tìm góc trống).
      // Đứng trong khu an toàn: chưa đánh — con ở ngoài thì đi ra khỏi cổng rồi mới đánh (như client: qua trap cổng mới sang trạng thái chiến
      // đấu); con cũng ở trong khu an toàn thì bỏ, báo
      if (p.an && this.map.an(m.x, m.y) && !this.laTv(m)) { p.target = null; p.path = null; this.setAct(p, "stand"); this.skMsg("Khu vực an toàn — cấm đánh nhau. Muốn đánh thì ra ngoài."); return; }
      const inRange = d <= reach + m.radius && (!p.an || this.laTv(m));
      if (inRange && (p.atkT > 0 || (plan && plan.wait))) { p.path = null; p.dir = dirOf(m.x - p.x, (m.y - p.y) * 2); this.setAct(p, "stand"); if (p.atkT > 0) p.atkT -= dt * K; return; }
      if (inRange && plan) { p.path = null; this.castStart(plan.id, plan.lv, m, null); return; }
      if (inRange) { if (!p.voHinh) p.hideUntil = 0; p.path = null; p.blur = false; p.dir = dirOf(m.x - p.x, (m.y - p.y) * 2); this.setAct(p, "attack"); p.attack = p.attack === "Attack1" ? "Attack2" : "Attack1"; p.atkN = (p.atkN || 0) + 1; p.hitDone = false; this.P.audio.missile(1, 0, 0.5); return; }
      // tìm lại đường theo nhịp 0,4 s (quái di chuyển) hoặc ngay khi đã đi hết đường mà chưa tới tầm đánh
      p.repath = (p.repath || 0) - dt;
      if (p.repath <= 0 || !p.path || !p.path.length) {
        p.repath = 0.4;
        const path = this.map.path(p.x, p.y, m.x, m.y, 6000);
        if (path) p.path = path; else { p.path = []; if (!p.manual) { this.boMuc(m); p.target = null; } }
      }
    } else if (p.goal && !p.path) { p.goal = null; p.manual = false; this._linkDich = false; } // đích không còn đường: bỏ luôn cờ tay để khỏi kẹt trạng thái
    const x0 = p.x, y0 = p.y;
    if (p.path && p.path.length) {
      if (this.follow(p, p.path, this.tocEp != null ? this.tocEp : RUN * (1 + (p.moveSpeed || 0) / 100) * K, dt)) { p.path = null; if (p.goal) { p.goal = null; p.manual = false; } this._linkDich = false; } // tới đích: lệnh đi theo link tọa độ coi như xong
      this.setAct(p, "run");
    } else this.setAct(p, "stand");
    // Pha chạy của nhân vật mình theo quãng đường THẬT follow() vừa đi được trong bước này
    // (cùng công thức updateOther, modulo DUR.run để khớp duration DUR.run ở drawHeroBody):
    // trượt dọc tường thì chỉ tính phần đã trượt được; đứng yên thì không nhích. x0/y0 chụp trước
    // follow() nên dịch chuyển / khinh công / lướt ở nhánh khác và cú kéo của unstick() (chạy sau)
    // đều không lọt vào đây.
    p.tChay = (((p.tChay || 0) + ldist(x0, y0, p.x, p.y) / RUN) % DUR.run + DUR.run) % DUR.run;
    this.unstick(p, x0, y0, dt);
  }

  // Chống kẹt người chơi: đang có mục tiêu / điểm đến mà 1,2 giây không nhích được (và không đang đánh) -> tự đánh thì bỏ mục tiêu
  // đó 5 giây (chọn con khác), đi tay thì bỏ điểm đến; đứng lọt ô chặn (bị đẩy) thì kéo về ô đi được gần nhất.
  unstick(p, x0, y0, dt) {
    const busy = (p.target && p.target.alive) || p.goal;
    if (!busy || Math.abs(p.x - x0) + Math.abs(p.y - y0) > 0.3) { p.stuckT = 0; return; }
    if ((p.stuckT = (p.stuckT || 0) + dt) < 1.2) return;
    p.stuckT = 0;
    if (!this.map.walkable(p.x, p.y) && this.map.grid) { const c = this.map.nearestCell(p.x, p.y, 20); if (c >= 0) [p.x, p.y] = this.map.center(c); }
    if (p.target && !p.manual) { this.boMuc(p.target); p.target = null; }
    else { p.goal = null; p.target = null; p.manual = false; }
    p.path = null; p.repath = 0;
  }

  // trả true khi động tác vừa xong ở vòng này (updateHero làm tiếp ngay)
  heroAttacking(p, dt) {
    const m = p.target;
    if (p.cast) { // võ công: ra chiêu ở nhịp trúng của động tác
      if (!p.hitDone && p.t >= (p.castHit ?? p.castDur * HIT_AT)) { p.hitDone = true; p.tgtT = 0; this.castFire(); }
      if (p.t >= p.castDur) { this.setAct(p, "stand"); p.atkT = 0; p.cast = null; return true; }
      return false;
    }
    if (!p.hitDone && p.t >= p.atkDur * HIT_AT) {
      p.hitDone = true; p.tgtT = 0;
      const d = m && m.alive ? ldist(p.x, p.y, m.x, m.y) : Infinity;
      if (d !== Infinity && d <= p.reach + m.radius + 20) {
        if (p.ranged) this.shoot(p, m, p.atkFx);
        else this.land(p, m, p.atkFx);
      }
    }
    if (p.t >= p.atkDur) { this.setAct(p, "stand"); p.atkT = ATK_WAIT; return true; }
    return false;
  }

  // đòn thường trúng: sát thương + hiệu ứng trúng của đạn (63 tay không / kiếm / đao…, 64 thương / côn, 65 ám khí) + tiếng nếu client có
  land(p, m, id) {
    const d = R.heroDamage(p, m);
    this.hit(p, m, d);
    if (!d.miss && d.cold > 0) this.slowMob(m, this.quaiVC ? this.khungCham(null) : null); // băng sát của đòn thường (đồ, Như Lai Thiên Diệp…) cũng làm chậm
    if (!d.miss && m.vaDoi && this.onVaTT) this.onVaTT(m); // Vượt Ải tổ đội: chậm vừa gây chuyển cho máy khác cùng ải (vadoi.js)
    // đòn thường là ngoại công: "Hút sinh lực / Hút nội lực %" của đồ (engine chỉ tính ở đòn ngoại công) + hút của võ công bị động
    const hs = (p.lifeSteal || 0) + (p.hutSinh || 0), hn = p.hutNoi || 0;
    const dv = this.tk && ((m.tkb && !m.tkq) || m.tkn) ? Math.max(1, Math.round(d.v * (this.tk.hs > 0 ? this.tk.hs : 1))) : d.v; // Tống Kim: hút theo sát thương đã nhân hệ số PK (soát 05/11); quân NPC (tkq) không nhân
    if (!d.miss && hs > 0 && p.hp > 0) p.hp = Math.min(p.hpMax, p.hp + ((dv * hs) / 100) * this.hoiK());
    if (!d.miss && hn > 0 && p.hp > 0) p.mp = Math.min(p.mpMax, p.mp + (dv * hn) / 100);
    if (!d.miss && d.doc > 0 && m.alive && !m.tkn && !this.laTv(m)) this.docDon(m, d.doc); // người phe kia: không gắn độc lên bản chọn mục tiêu (không ai trừ — dồn mãi); đối thủ tỷ võ cũng vậy (đợt 1: chỉ sát thương trực tiếp qua rơ-le)
    if (!d.miss && this.P.fx) { this.spawnFx(id, m); const snd = this.P.fx.sound(id); if (snd) this.P.audio.play(snd, 0.6); }
  }
  // độc của đòn thường ("Độc sát - ngoại công: +N điểm/lần" của đồ — anh 30/10 "các dòng của đồ xanh phải có tác dụng như client"): engine
  // KNpcAttribModify gắn độc của đồ N điểm mỗi 10 vòng trong 60 vòng (defPOISON_DAMAGE_INTERVAL / TIME) — bản trước trừ ngay 1 lần N (chỉ 1/6).
  // Mỗi đòn trúng 1 lớp độc như chiêu (vocong.js mobTick); chưa có võ công (P.vc) thì trừ ngay
  docDon(m, v, pt) { // pt: chỉ số phân thân ra đòn (nhanvatmay.js — lớp độc ghi nguồn, vocong.js mobTick)
    if (m.npc) return; // NPC nhân vật mẫu: độc không mô hình phía máy chủ — không gắn lớp độc (máy chủ không trừ)
    if (!this.P.vc) return this.hit(pt || this.player, m, { v, poison: true });
    const ev = 10 * TICK, layer = { v, until: this.time + 60 * TICK + ev / 2, ...(pt ? { pt } : {}) }, P0 = m.poison && m.poison.until > this.time ? m.poison : null; // dư nửa nhịp: đủ 6 lần (vocong.js)
    m.poison = P0 ? { ...P0, list: [...P0.list, layer], every: Math.min(P0.every, ev), until: Math.max(P0.until, layer.until) } : { list: [layer], every: ev, next: this.time + ev, until: layer.until };
  }
  // phóng đạn bay (ám khí) từ chỗ người chơi tới quái m
  shoot(p, m, id) {
    const fl = this.P.fx && this.P.fx.flight(id);
    if (!fl) return this.land(p, m, id);
    this.shots.push({ id, from: p, m, x: p.x, y: p.y, dx: m.x - p.x, dy: (m.y - p.y) * 2, t: 0, speed: fl.speed * 18 * SCALE, life: fl.life * TICK });
  }
  // đạn bay bám theo mục tiêu (ColFollowTarget = 1); chạm thân quái (bán kính m.radius) thì trúng — đứng ở mép tầm (tầm 240 + bán kính)
  // đạn bay vừa đủ 240 = 20 vòng × 16; hết thời gian sống chưa chạm (quái chạy xa) hoặc mục tiêu chết thì mất
  updateShots(dt) {
    this.shots = this.shots.filter((s) => {
      s.t += dt;
      if (!s.m.alive) return false;
      const lx = s.m.x - s.x, ly = (s.m.y - s.y) * 2, d = Math.hypot(lx, ly), step = s.speed * dt;
      if (d <= step + s.m.radius) { this.land(s.from, s.m, s.id); return false; }
      if (s.t > s.life) return false;
      s.x += (lx / d) * step; s.y += (ly / d) * step / 2; s.dx = lx; s.dy = ly;
      return true;
    });
  }

  // quái gần nhất (đang đánh mình ưu tiên); Trợ Thủ: chỉ quái trong vùng — quanh tọa độ đang tới (danh.tim) / quanh chỗ bật (danh.kc);
  // ưu tiên "dacbiet": có tinh anh / thủ lĩnh / Boss Hoàng Kim trong vùng thì nhắm con gần nhất trong số đó trước (game hiện chỉ có trùm
  // bãi — m.boss; loại quái đặc biệt về sau gắn m.dacBiet), không có mới tới quái thường
  nearestMob() {
    const p = this.player, A = this.hero.auto && this.hero.auto.danh, pt = this.diemTd(), th = this.auto && this.theo ? this.theo() : null;
    // Tỷ võ (40-tyvo-cham-do): đang đấu thì Tự đánh chỉ nhắm đối thủ — như quái, kể cả trong thành đang tamDung. Bỏ qua theo đúng cơ chế boQua của quái (không tới được thì thôi 1 lúc). Hết trận: tvDoiThuSong() null nên không còn là mục tiêu.
    const tv = this.tvDoiThuSong();
    if (tv && !this.boQua(tv)) return tv;
    // Hoạt động (anh 04/11 lượt 25 — "vào phong hoả hay các hoạt động như boss, khi nào mình bật auto chuyên biệt cho hoạt động lên, thì nó chỉ tự đánh
    // trong phạm vi 500-600 thôi, như v ng chơi kéo đi đâu cũng k bị khựng, khi nào quái tới phạm vi mới đánh"; "auto trong phong hoả rất lạ, nó cứ chạy
    // đi đâu ấy"): Phong Hỏa có bật Trợ Thủ "ở lại trận" / đứng gần boss thế giới (hoatDong) -> chỉ con trong hdR() quanh chỗ nhân vật đang đứng — không
    // neo, không giữ cổng (bản lượt 19c: quân trong 800 quanh cổng thành / 650 quanh chỗ kéo tới), hết quái thì đứng chờ (autoIdle). Thứ tự: boss thế giới
    // (Trợ Thủ ưu tiên boss) > chiến xa / con đang đánh mình (gần × 0,5 / × 0,6) > gần nhất
    const hd = this.hoatDong();
    if (hd) {
      const R = this.hdR(), uuBoss = !!(A && A.boss);
      if (hd === "tk" && this.pk()) return this.pkChon(this.pk()); // thẻ PK: chọn theo ưu tiên của thẻ (anh 06/11)
      let b = null, bd = Infinity;
      for (const m of this.mobs) {
        if (!m.alive || m.an || m.dummy || m.nhim || (hd === "ph" && !m.ph) || (hd === "tk" && (!(m.tkb || m.tkn) || this.tkAnToan(m, m.tkPhe))) || this.neBoss(m)) continue;
        const d = ldist(p.x, p.y, m.x, m.y); if (d > R) continue;
        if (this.boQua(m) && d > HD_SAT) continue; // con vừa đuổi không tới bị bỏ qua (boMuc) — đứng sát bên thì vẫn đánh (anh 04/11 "quái đây mà auto k đánh")
        const k = m.btg && uuBoss ? -1 : d * (m.vai === "xe" ? 0.5 : m.muc === p ? 0.6 : 1);
        if (k < bd) { bd = k; b = m; }
      }
      return b;
    }
    if (this.tamDung) return this.bossGan() || this.nhimGan(); // tự đánh tạm dừng ở thôn / thành: chỉ boss thế giới / nhím đứng gần (không mộc nhân)
    // tổ đội: đánh cùng mục tiêu -> quái chung / Vượt Ải: đúng con đội trưởng đang đánh; bãi quái riêng: quanh chỗ đội trưởng đang đánh, gần chỗ
    // đó nhất trước; theo sau -> quanh người đang theo
    const dung = this.mucDoi(); if (dung) return dung;
    // theo sau + đánh cùng mục tiêu mà đội trưởng chưa đánh con nào (đang đi): không tự tìm con khác, theo sát — chỉ đánh trả con đang đuổi mình
    // (anh 02/11)
    if (th && th.theo && th.cung && th.tx == null) return this.mobs.find((m) => m.alive && !this.boQua(m) && !this.neBoss(m) && (m.vaDoi || m.btg ? m.muc === p : m.aggro) && ldist(p.x, p.y, m.x, m.y) <= THEO_TIM) || null;
    const goc = th && th.tx != null ? [th.tx, th.ty] : null;
    const [cx, cy, R] = goc ? [goc[0], goc[1], THEO_MUC] : th && th.theo ? [th.x, th.y, THEO_TIM] : pt ? [pt[0], pt[1], A.tim] : A && A.kc > 0 && this.neo ? [this.neo[0], this.neo[1], A.kc] : [0, 0, Infinity];
    // boss thế giới đứng gần (bossGan) trong vùng đánh: nhắm nó trước mọi con khác (Trợ Thủ danh.boss — anh 31/10 "đánh boss không ổn")
    if (A && A.boss) { const b = this.bossGan(); if (b && !(R < Infinity && ldist(cx, cy, b.x, b.y) > R)) return b; }
    // Trợ Thủ tự săn Boss Sát thủ (anh 03/11 — main.js đặt satUu khi src/game/tulam.js đang đưa đi hạ boss): boss nhiệm vụ của mình đứng gần thì nhắm
    // nó trước, cả ngoài vùng đánh
    if (this.satUu) { const nv = (this.hero.satThu || {}).nv | 0, b = nv && this.mobs.find((m) => m.alive && m.sat === nv && !this.boQua(m) && ldist(p.x, p.y, m.x, m.y) <= BTG_GAN); if (b) return b; }
    const dacBiet = A && A.uuTien === "dacbiet" && this.mobs.some((m) => m.alive && (m.boss || m.dacBiet) && !this.boQua(m) && !this.neBoss(m) && !(R < Infinity && ldist(cx, cy, m.x, m.y) > R));
    let best = null, bd = Infinity;
    for (const m of this.mobs) {
      // nhím (sannhim.js): chỉ con mình đã tới gần (Trợ Thủ không dò nhím khắp thành), chưa bắt đủ số con trong ngày (nhimDu)
      if (!m.alive || this.boQua(m) || this.neBoss(m) || (m.nhim && (this.nhimDu || ldist(p.x, p.y, m.x, m.y) > NHIM_GAN))) continue; // neBoss: Boss Sát thủ phải né
      if (R < Infinity && ldist(cx, cy, m.x, m.y) > R) continue;
      if (dacBiet && !(m.boss || m.dacBiet)) continue;
      const d = goc ? ldist(goc[0], goc[1], m.x, m.y) : ldist(p.x, p.y, m.x, m.y) * (m.aggro ? 0.6 : 1); // quái đang đánh mình ưu tiên trước
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  // con không tới được (đổi mục tiêu / kẹt / không có đường): bỏ qua 5 giây, lần sau với chính con đó gấp đôi tới 2 phút (anh 01/11 "map Kiếm
  // Các chạy qua chạy lại góc này liên tục, kẹt con quái góc này" — trước luôn 5 giây: hết 5 giây con đó lại gần nhất, chạy tới rồi kẹt tiếp).
  // Đánh trúng được thì xóa (World.hit)
  boMuc(m) { m.unreach = this.time; m.boQuaT = Math.min(120, 5 * 2 ** (m.unreachN | 0)); m.unreachN = (m.unreachN | 0) + 1; }
  // con đội trưởng đang đánh ở bãi quái chung / Vượt Ải (mã chung cả bãi — theoCua uid; anh 02/11) còn sống, chưa bỏ qua | null
  mucDoi() { const th = this.auto && this.theo ? this.theo() : null; return (th && th.uid && this.mobs.find((m) => m.alive && m.vaDoi === th.uid && !this.boQua(m))) || null; }
  boQua(m) { return !!m.unreach && this.time - m.unreach < (m.boQuaT || 5); }

  // boss thế giới còn sống cách mình ≤ BTG_GAN; boQua: bỏ con vừa không tới được (unreach 5 giây — nhắm mục tiêu), không bỏ khi xét "đang đánh boss"
  bossGan(boQua = true, r = BTG_GAN) {
    const p = this.player;
    for (const m of this.mobs) if (m.btg && m.alive && !(boQua && this.boQua(m)) && ldist(p.x, p.y, m.x, m.y) <= r) return m;
    return null;
  }
  // đang ở hoạt động (anh 04/11 lượt 25 — tự đánh chỉ quanh nhân vật, nearestMob / autoIdle): "ph" Phong Hỏa có bật Trợ Thủ "ở lại trận" (main.js
  // phTuDanh) | "boss" boss thế giới còn sống đứng gần (BTG_GAN) | null
  hoatDong() { return this.tk ? "tk" : this.phTuDanh ? "ph" : this.bossGan(false) ? "boss" : null; } // tk: trong trận Tống Kim (Trợ Thủ tự đánh phe kia gần nhất — anh 05/11)
  // phạm vi tự đánh ở hoạt động: Trợ Thủ danh.hd (cùng đơn vị "Quanh chỗ bật, phạm vi"), mặc định HD_R
  hdR() { const K = this.pk(); if (K) return K.hd; const A = this.hero.auto && this.hero.auto.danh; return A && A.hd > 0 ? A.hd : HD_R; }
  // ---------- Trợ Thủ thẻ PK (anh 06/11 — auto.js pk; "bấm vào PK thì sẽ mặc định ở PK thôi, không lẫn lộn các hoạt động khác") ----------
  // cài đặt PK khi đang trong trận Tống Kim và bật | null (ngoài trận thẻ PK không có tác dụng)
  pk() { const K = this.tk && this.hero.auto && this.hero.auto.pk; return K && K.on ? K : null; }
  // mục tiêu phe kia trong K.hd quanh nhân vật (bỏ con đứng trong doanh của họ, con vừa đuổi không tới — trừ khi đứng sát): "gan" gần nhất | "mau" sinh
  // lực % thấp nhất (người phe kia: hp đã là %) | "tra" kẻ đang đánh mình (World.tkDon) còn trong phạm vi, không thì gần nhất | "nguoi" người chơi trước bot
  // K.boBinh (anh 13/11 lượt 86 "auto pk, thêm cái bỏ qua quái nhỏ (kim binh tống binh npc)"): bỏ qua quân NPC của trận (tkq — Tống binh / Kim binh … Đại tướng), Nguyên
  // soái (binh 5) vẫn đánh
  pkChon(K) {
    const p = this.player, L = [];
    for (const m of this.mobs) {
      if (!m.alive || m.an || !(m.tkb || m.tkn) || this.tkAnToan(m, m.tkPhe) || (K.boBinh && m.tkq && m.binh !== 5)) continue;
      const d = ldist(p.x, p.y, m.x, m.y); if (d > K.hd || (this.boQua(m) && d > HD_SAT)) continue;
      L.push([m, d]);
    }
    if (!L.length) return null;
    const gan = (ds) => ds.reduce((a, b) => (b[1] < a[1] ? b : a))[0], pct = (m) => m.hp / Math.max(1, m.hpMax);
    if (K.uu === "tra") { const e = this.pkKeDanh(); if (e && L.some(([m]) => m === e)) return e; }
    if (K.uu === "mau") return L.reduce((a, b) => (pct(b[0]) < pct(a[0]) - 1e-4 || (Math.abs(pct(b[0]) - pct(a[0])) <= 1e-4 && b[1] < a[1]) ? b : a))[0];
    if (K.uu === "nguoi") { const n = L.filter(([m]) => m.tkn); if (n.length) return gan(n); }
    return gan(L);
  }
  // người / bot phe kia vừa đánh mình (≤ 6 giây — World.tkDon) còn sống | null
  pkKeDanh() { const D = this.tkDon; if (!D || this.time - D.t > 6) return null; const e = this.tkThucThe(D.ref); return e && e.alive ? e : null; }
  // đang đánh con khác mà kẻ đánh mình ("tra") / người chơi phe kia ("nguoi" — đang đánh bot) vào phạm vi: đổi sang (giữa 2 đòn, mỗi 0,5 giây xét 1 lần)
  pkDoi(p, K) {
    if (p.manual || !p.target || p.act === "attack" || p.cast || (K.uu !== "tra" && K.uu !== "nguoi") || this.time - (this.pkDoiT || 0) < 0.5) return;
    this.pkDoiT = this.time;
    const m = this.pkChon(K);
    if (m && m !== p.target && (K.uu === "tra" ? m === this.pkKeDanh() : m.tkn && !p.target.tkn)) { p.target = m; p.tgtT = 0; p.tgtD = null; p.path = null; }
  }
  // bùa hại đã học (dùng được ở bản này), tính lại mỗi giây
  pkBuaHai() {
    if (this._pkHai && this.time - this._pkHaiT < 1) return this._pkHai;
    const db = this.P.skillDb || {}; this._pkHaiT = this.time;
    return (this._pkHai = Object.keys(this.hero.skills || {}).map(Number).filter((id) => this.skLv(id) > 0 && db[id] && this.P.vc && this.P.vc.sk(id) && kindOf(db[id], db) === "curse"));
  }
  // bùa hại lên mục tiêu trước khi đánh: K.hai "tu" mọi bùa hại đã học | mã 1 bùa | 0 không. Bùa nào mục tiêu chưa mang (hoặc sắp hết) thì ra; mỗi bùa
  // thử lại trên cùng con sau ≥ 3 giây (trượt / bị kháng). Còn bùa chưa ra mà đứng ngoài tầm bùa: pkTam = tầm bùa (updateHero tới gần đủ tầm rồi mới
  // đánh). Trả true khi vừa ra bùa
  // "Tự dùng": tối đa PK_HAI bùa cấp cao nhất mỗi mục tiêu; mục tiêu còn dưới PK_HAI_MAU máu thì đánh luôn (soát 06/11: 4 bùa hại x ~1 giây thi pháp — đồng
  // đội hạ mục tiêu trước, 14 giây ra 11 bùa mới được 1 đòn)
  pkHai(K, m) {
    const p = this.player; if (!m || !m.alive || p.an) return false;
    const mau = m.tkn ? (m.hp ?? 100) / 100 : m.hp / Math.max(1, m.hpMax); if (mau < PK_HAI_MAU) return false;
    // K.hai "tu": tự chọn | ô 1–3 (anh 12/11 thêm 2 ô: K.hai2, K.hai3) — bùa cụ thể, bỏ trùng, ra lần lượt theo thứ tự ô
    for (const id of K.hai === "tu" ? [...this.pkBuaHai()].sort((a, b) => this.skLv(b) - this.skLv(a)).slice(0, PK_HAI) : K.hai ? [...new Set([K.hai, K.hai2, K.hai3].filter(Boolean).map(Number))] : []) {
      const lv = this.skLv(id); if (lv < 1) continue;
      if ((m.curse || []).some((c) => c.id === id && c.until > this.time + 1)) continue;
      const thu = (m.buaThu = m.buaThu || {}); if (thu[id] && this.time - thu[id] < 3) continue;
      if (!this.skCan(id).ok) continue;
      const tam = Math.min(this.skRange(id, lv), laBoss(m) ? BOSS_TAM * SCALE : Infinity); // boss (Nguyên soái…): bùa hại cũng trong BOSS_TAM (anh 16/11)
      if (ldist(p.x, p.y, m.x, m.y) > tam + m.radius) { this.pkTam = Math.min(this.pkTam || Infinity, tam); continue; }
      thu[id] = this.time; this.castStart(id, lv, m, null); return true;
    }
    return false;
  }
  // về doanh (K.ve): sinh lực dưới K.vePct % -> thôi đánh, chạy về giữa doanh phe mình (khu an toàn), đứng đó (thuốc — main.js autoDrink, hồi sinh lực
  // của đồ) tới khi đủ K.ra % mới ra lại — 2 mức cách nhau nên không chạy ra chạy vào. Ra lại: chạy về chỗ đang đánh lúc lui (pkVe — doanh thường xa
  // chỗ đánh, đứng ở doanh thì không thấy ai trong phạm vi), gặp địch trong phạm vi trên đường thì đánh luôn. Người chơi tự bấm đi / đánh thì để họ;
  // trọng thương thì thôi (updateHero). -> đang lui
  // Trận thật Tống Kim (đặc tả đợt 2): khu an toàn là hậu doanh — lui = chạy tới bẫy đại doanh -> hậu doanh gần nhất (tkbot.js tkDiemAn; tongkim.js dịch
  // chuyển khi giẫm lên), tới hậu doanh là đứng chờ; ra lại: tkTuRa đưa ra cổng hậu doanh trước, rồi mới về chỗ cũ (đường xa theo lưới điểm — tkDuongDai)
  pkLuiTick(p, K, dt) {
    const T = this.tk, tran = !!(T && T.tran), c = T && this.tkDiemAn(p);
    if (!K || !K.ve || !c) { this.pkLuiDang = this.pkLuiBo = false; this.pkVe = null; return false; }
    const pct = (p.hp * 100) / Math.max(1, p.hpMax), R = T.R || 220, an = tran ? this.tkTrongAn(p) : ldist(p.x, p.y, c[0], c[1]) <= R;
    const duong = (x, y) => (tran ? this.tkDuongDai(x, y) : this.map.path(p.x, p.y, x, y)) || [[x, y]];
    // đã thôi chờ (pkLuiBo): không lui lại tới khi sinh lực lên lại ≥ K.vePct (hồi nhỏ giọt) hoặc trọng thương (updateHero) — soát lần 2 06/11: thôi chờ
    // mà máu vẫn dưới K.vePct thì khung sau lại lui, 10 giây lại ra 1 khung -> vẫn đứng doanh cả trận
    if (this.pkLuiBo && pct >= K.vePct) this.pkLuiBo = false;
    if (!this.pkLuiDang && !this.pkLuiBo && pct < K.vePct) {
      this.pkLuiDang = true; this.pkVe = !an ? [p.x, p.y, this.time] : null;
      p.target = null; p.path = null; p.goal = null; this.pkLuiRe = 0; this.pkLuiMax = pct; this.pkLuiT = this.pkLuiT0 = this.time; this.skMsg("Sinh lực thấp rồi — về doanh ngay, đừng cố.");
    } else if (this.pkLuiDang && pct >= Math.max(K.ra, K.vePct + 1)) { this.pkLuiDang = false; p.path = null; if (this.pkVe) this.pkVe[2] = this.time; }
    // đang lui: main.js autoDrink uống tới mức ra lại; máu không lên PK_LUI_CHO giây (hết thuốc…) hoặc cả lần quá PK_LUI_TOI giây (chỉ hồi nhỏ giọt) thì
    // thôi chờ, ra trận lại (soát 06/11: chờ đủ K.ra mà không gì hồi tới đó -> treo máy đứng ở doanh cả trận). Bị đánh tụt máu trên đường về thì mốc so
    // hạ theo (hồi lại sau đó vẫn tính là máu lên)
    else if (this.pkLuiDang) {
      if (pct < (this.pkLuiMax ?? pct)) this.pkLuiMax = pct;
      if (pct > this.pkLuiMax + 0.5) { this.pkLuiMax = pct; this.pkLuiT = this.time; }
      else if (this.time - (this.pkLuiT ?? this.time) > PK_LUI_CHO || this.time - (this.pkLuiT0 ?? this.time) > PK_LUI_TOI) {
        this.pkLuiDang = false; this.pkLuiBo = pct < K.vePct; p.path = null; if (this.pkVe) this.pkVe[2] = this.time; this.skMsg("Sinh lực không lên — ra trận lại đi, đứng đây làm gì.");
      }
    }
    if (!this.pkLuiDang) {
      // ra lại: tới chỗ cũ (≤ 60) / có mục tiêu / người chơi tự đi / quá 20 giây thì thôi
      const v = this.pkVe;
      if (v && (p.target || p.manual || ldist(p.x, p.y, v[0], v[1]) <= 60 || this.time - v[2] > (tran ? 40 : 20))) this.pkVe = null;
      else if (v && tran && an) { /* còn trong hậu doanh: tkTuRa đưa ra cổng hậu doanh trước */ }
      else if (v && ((this.pkLuiRe = (this.pkLuiRe || 0) - dt) <= 0 || !p.path || !p.path.length)) { this.pkLuiRe = 1; p.path = duong(v[0], v[1]); }
      return false;
    }
    if (p.manual) return false;
    p.target = null; p.loot = null;
    if (tran ? an : ldist(p.x, p.y, c[0], c[1]) <= (T.R || 220) * 0.5) { if (p.path && p.path.length && !p.goal) p.path = null; return true; }
    if ((this.pkLuiRe = (this.pkLuiRe || 0) - dt) <= 0 || !p.path || !p.path.length) { this.pkLuiRe = 1; p.path = duong(c[0], c[1]); }
    return true;
  }

  // Boss Sát thủ Trợ Thủ phải né (danh.neSat — anh 03/11 "không đánh boss"): mọi Boss Sát thủ trừ boss nhiệm vụ của mình (hero.satThu.nv)
  neBoss(m) { const A = this.auto && this.hero.auto && this.hero.auto.danh; return !!m.sat && !!A && A.neSat !== 0 && m.sat !== ((this.hero.satThu || {}).nv | 0); }
  // hết quái để đánh mà Boss Sát thủ phải né đứng gần (anh 03/11 "đánh xong quái quanh boss thì đi góc khác"): theo tọa độ -> sang tọa độ kế; quanh
  // chỗ bật -> dời chỗ bật ra xa boss (hướng từ boss ra mình, vướng thì lệch dần); không giới hạn -> chạy ra xa. Trả true khi đã cho đi
  neDi(p, pt) {
    const b = this.mobs.find((m) => m.alive && this.neBoss(m) && ldist(p.x, p.y, m.x, m.y) <= (m.vision || 400) + NE_THEM);
    if (!b) return false;
    const bao = () => { if (this._neBao !== b) { this._neBao = b; this.P.hud.msg(`Trợ Thủ: né ${b.name} — sang chỗ khác mà đánh, đừng đâm đầu vào.`); } };
    if (pt) { this.tdI++; const q = this.diemTd(); if (q && this.walkTo(q[0], q[1])) { bao(); return true; } return false; }
    const A = this.hero.auto.danh, R = (b.vision || 400) + NE_XA, a0 = Math.atan2((p.y - b.y) * 2, p.x - b.x);
    for (const da of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, Math.PI]) {
      const x = b.x + Math.cos(a0 + da) * R, y = b.y + (Math.sin(a0 + da) * R) / 2;
      if (!this.map.walkable(x, y) || !this.walkTo(x, y)) continue;
      if (A.kc > 0 && this.neo) this.neo = [x, y];
      bao(); return true;
    }
    return false;
  }
  // nhím Săn Nhím Béo Phì còn sống cách mình ≤ NHIM_GAN (chưa bắt đủ số con trong ngày — nhimDu); đứng trong khu an toàn thì không (treo máy
  // trong thành không tự bắt nhím ra gần cổng — phải tự đi ra); boQua như bossGan
  nhimGan(boQua = true) {
    const p = this.player; if (this.nhimDu || this.map.an(p.x, p.y)) return null;
    for (const m of this.mobs) if (m.nhim && m.alive && !(boQua && this.boQua(m)) && ldist(p.x, p.y, m.x, m.y) <= NHIM_GAN) return m;
    return null;
  }

  updateMob(m, dt) {
    if (m.tkb) return this.tkCapNhatBot(m, dt); // bot Tống Kim (tkbot.js): máy chủ trận chạy não, máy khác vẽ theo vị trí báo
    if (m.tkn) return; // người phe kia (Tống Kim): chỗ đứng theo người chơi khác (tongkim.js dongBo)
    m.t += dt;
    if (!m.alive) { m.deadT += dt; if (m.coc && m.deadT >= HOI_COC) hoiCoc(this, m); return; } // cọc đảo Tẩy Tủy mọc lại
    // mộc nhân luyện công (mocnhan.js): đứng yên, không đánh trả — chỉ chạy độc / bùa / choáng, bị đánh xong về đứng
    // nhím Săn Nhím Béo Phì (m.nhim — sannhim.js, anh 03/11) cũng vậy: đứng yên, không đánh trả
    if (m.dummy || m.nhim) { if (this.P.vc) this.mobTick(m, dt); if (m.act === "hurt" && m.t >= m.hurtDur) this.setAct(m, "stand"); return; }
    // quái chung ở máy không làm chủ bãi (anh 02/11 — src/game/quaichung.js ngoai): con không đuổi mình thì chỗ đứng / động tác vẽ theo chủ bãi
    // báo (nội suy như người chơi khác), không tự chạy; độc / bùa mình gây vẫn tính ở đây (mobTick)
    if (m.ngoai && this.onNgoai) { if (this.P.vc) this.mobTick(m, dt); this.onNgoai(m, dt); return; }
    if (this.P.vc && this.mobTick(m, dt)) return; // độc, bùa hút máu, choáng
    // hoảng loạn (dòng randmove — Thiên Nhẫn Ma Âm Phệ Phách: "không thể tấn công và di chuyển" 4 giây)
    if (this.P.vc && this.mobMod(m, "randmove") > 0) { m.path = null; if (m.act !== "hurt") this.setAct(m, "stand"); return; }
    // boss thế giới (m.btg — bosstg.js, anh 31/10 "boss đánh không cùng 1 mục tiêu"): đuổi mục tiêu chung máy chủ chọn (m.muc = mình / người khác
    // cùng bãi — others, hp là % sinh lực; chưa có thì về chỗ); chỉ máy của người bị đánh trừ máu, máy khác chỉ thấy boss ra đòn. Quái Vượt Ải tổ
    // đội (m.vaDoi — vadoi.js, anh 31/10) cũng vậy: máy chủ bãi chọn mục tiêu từng con, chưa có mục tiêu thì đứng (máy chủ bãi báo vị trí)
    const p = m.btg || m.vaDoi ? m.muc || BTG_TRONG : this.player, minh = p === this.player;
    // ẩn thân / đứng trong khu an toàn của thôn / thành (anh 02/11 — trạng thái phi chiến đấu): quái không thấy, bỏ đuổi về chỗ
    const alive = p.hp > 0, spk = this.P.vc ? this.mobSpeedK(m) : 1, seen = alive && !p.voHinh && !(p.hideUntil > this.time) && !this.map.an(p.x, p.y);
    // quân Phong Hỏa có chiêu (vocong.js ganChieuDs — anh 04/11 lượt 25): chiêu vào người chơi ở tầm chiêu (m.reach), đánh NPC phe kia đòn thường ở tầm cũ
    const tam = p.kind === "mob" && m.reachNpc ? m.reachNpc : m.reach;
    if (m.vaDoi) { m.aggro = !!m.muc && seen; m.leash = false; }
    // quái KHÔNG tự hồi máu (anh chốt 23/10: "đánh được bao nhiêu thì bấy nhiêu") — bỏ cả LifeReplenish của npcs.txt (m.lifeRep, chưa rõ
    // client tính theo giây hay theo nhịp) lẫn hồi máu lúc bỏ đuổi về chỗ cũ
    if (m.act === "attack") {
      if (!m.hitDone && m.t >= m.atkDur * HIT_AT) {
        m.hitDone = true;
        // quái có võ công (bản mẫu): ra chiêu — sát thương / trạng thái khi đạn trúng người chơi (vocong.js misHitHero)
        if (seen && minh && m.vc && ldist(m.x, m.y, p.x, p.y) <= m.reach + 30 && this.quaiChieuLuotNay(m)) this.quaiRaChieu(m, p);
        // Phong Hỏa Liên Thành: đòn trúng NPC phe kia (lính <-> vệ binh / tướng quân) — máy chủ bãi tính sát thương (phonghoa.js danhNpc)
        else if (seen && !minh && p.kind === "mob" && this.onDanhNpc && ldist(m.x, m.y, p.x, p.y) <= tam + 30) this.onDanhNpc(m, p);
        else if (seen && minh && ldist(m.x, m.y, p.x, p.y) <= m.reach + 30) {
          // boss thế giới chủ độc (m.heSt "poison" — bosstg.js, lượt 86): đòn thường trừ kháng độc thay kháng vật lý
          const mm = this.P.vc ? { ...m, ar: m.ar * (1 + this.mobMod(m, "attackratingenhance_p") / 100) } : m, d = m.heSt ? R.mobDamageHe(mm, p, m.heSt) : R.mobDamage(mm, p);
          if (!d.miss) this.guard(m, p, d); // võ công: giảm theo hệ, triệt tiêu, nội lực hộ thân, bùa giảm sát thương trên quái
          this.hit(m, p, d);
          if (!d.miss) this.spawnFx(HIT_FX, p);
          this.phanDon(m, d); // "Phản đòn cận chiến / tầm xa" của đồ và võ công (Dịch Cân Kinh, La Hán Trận…) — số cam
        }
      }
      if (m.t >= m.atkDur) { this.setAct(m, "stand"); m.atkT = m.atkGap / ((this.P.vc ? this.mobAtkK(m) : 1) * (m.tocDanh || 1)); } // tocDanh: quái bản chung (quaichung.js)
      return;
    }
    if (m.act === "hurt" && m.t < m.hurtDur) return;
    m.atkT -= dt;
    const dp = ldist(m.x, m.y, p.x, p.y), dh = ldist(m.x, m.y, m.home[0], m.home[1]);
    // boss thế giới: máy chủ đã chọn mục tiêu (theo sát thương / đứng gần) -> đuổi luôn, trừ khi người đó ở ngoài tầm đuổi quanh chỗ boss
    if (!m.vaDoi && seen && !m.leash && !m.aggro && (m.btg ? ldist(p.x, p.y, m.home[0], m.home[1]) <= m.active + m.reach : dp < m.vision)) { m.aggro = true; this.keoNhom(m); }
    // quái Vượt Ải (m.va): đã lao vào thì không bỏ đuổi về chỗ cũ (anh 28/10 "bu vào xong 1 lúc lại tự quay về chỗ cũ, trông chán")
    // quân Phong Hỏa (m.ph): không tự về chỗ — bỏ đuổi thì đi tiếp đường / về chỗ đứng do phonghoa.js đặt
    if (!seen || (dh > m.active && !m.va && !m.ph)) { m.aggro = false; m.leash = !m.va && !m.ph && dh > 30; }
    if (m.leash) { // về chỗ cũ (không hồi máu)
      if ((m.repath -= dt) <= 0) { m.path = this.map.path(m.x, m.y, m.home[0], m.home[1], 3000) || []; m.repath = 1; }
      const x0 = m.x, y0 = m.y;
      if (!m.path || !m.path.length || this.follow(m, m.path, m.run * spk, dt)) { m.leash = false; m.path = null; m.repath = 0; this.setAct(m, "stand"); }
      else this.setAct(m, "run");
      // về chỗ cũ mà 3 giây không nhích được -> đặt thẳng về chỗ sinh (như quái client "về vị trí")
      if (m.leash && Math.abs(m.x - x0) + Math.abs(m.y - y0) <= 0.3 && (m.stuckT = (m.stuckT || 0) + dt) > 3) { m.stuckT = 0; [m.x, m.y] = m.home; m.leash = false; m.path = null; }
      return;
    }
    if (m.aggro) {
      if (dp <= tam + 14) {
        m.path = null; m.dir = dirOf(p.x - m.x, (p.y - m.y) * 2);
        if (m.atkT <= 0) {
          m.atkAct = rand() < 0.7 ? "attack1" : "attack2";
          m.atkDur = (this.P.npc.duration(m.type, m.atkAct) || 1) / (m.tocDanh || 1); // quái bản chung đánh nhanh hơn (quaichung.js tocDanh)
          m.atkN = (m.atkN | 0) + 1; // quái chung: chủ bãi báo số đòn -> máy khác vung theo (quaichung.js)
          this.setAct(m, "attack"); m.hitDone = false; this.P.audio.npc(m.type, m.atkAct, 0.45);
        }
        else this.setAct(m, "stand");
        return;
      }
      if ((m.repath -= dt) <= 0) { m.path = this.map.path(m.x, m.y, p.x, p.y, 2500) || []; m.repath = 0.5 + rand() * 0.3; }
      const x0 = m.x, y0 = m.y;
      if (m.path && m.path.length) { this.follow(m, m.path, m.run * spk, dt); this.setAct(m, "run"); } else this.setAct(m, "stand");
      // đuổi mà 2 giây không nhích được (bị chặn, không có đường) -> thôi đuổi, về chỗ cũ
      if (Math.abs(m.x - x0) + Math.abs(m.y - y0) > 0.3) m.stuckT = 0;
      else if ((m.stuckT = (m.stuckT || 0) + dt) > 2) { m.stuckT = 0; if (m.ph) m.mucTen = null; else if (!m.va) { m.aggro = false; m.leash = true; } m.path = null; m.repath = 0; } // Vượt Ải: tìm đường lại, không về; Phong Hỏa: bỏ mục tiêu đó
      return;
    }
    // Vượt Ải tổ đội: không mục tiêu thì đi bộ theo đường vadoi.js đặt (chủ bãi: đi loanh quanh chỗ đứng; máy khác: tới chỗ chủ bãi báo), không có
    // đường thì đứng
    if (m.vaDoi) {
      if (m.path && m.path.length) { if (this.follow(m, m.path, m.walk * spk, dt)) m.path = null; this.setAct(m, "walk"); }
      else this.setAct(m, "stand");
      return;
    }
    // đi lang thang quanh chỗ sinh
    m.wander -= dt;
    if (m.wander <= 0 && !(m.path && m.path.length)) {
      m.wander = rnd(3, 8);
      const a = rand() * Math.PI * 2, r = rnd(30, 110), tx = m.home[0] + Math.cos(a) * r, ty = m.home[1] + Math.sin(a) * r * 0.5;
      if (this.map.walkable(tx, ty) && this.map.clear(m.x, m.y, tx, ty)) m.path = [[tx, ty]];
    }
    if (m.path && m.path.length) { if (this.follow(m, m.path, m.walk * spk, dt)) m.path = null; this.setAct(m, "walk"); }
    else this.setAct(m, "stand");
  }

  // Vượt Ải (anh 28/10 "chỉ nên bu vào theo bộ phận hoặc khoảng cách người chơi tiếp cận"): quái ải vừa lao vào (người chơi tới gần / bị
  // đánh) kéo theo các con cùng ải đứng trong m.keo quanh nó — chỉ 1 lớp (con bị kéo không kéo tiếp), không kéo cả đội hình
  keoNhom(m) {
    if (!m.va || !m.keo) return;
    for (const o of this.mobs) if (o !== m && o.va && o.alive && !o.aggro && ldist(o.x, o.y, m.x, m.y) <= m.keo) { o.aggro = true; o.leash = false; }
  }

  // Đi theo đường; trả true khi tới nơi
  follow(e, path, speed, dt) {
    let step = speed * dt;
    while (step > 0 && path.length) {
      const [tx, ty] = path[0], d = ldist(e.x, e.y, tx, ty);
      if (d > 0.01) e.dir = dirOf(tx - e.x, (ty - e.y) * 2);
      if (d <= step) { e.x = tx; e.y = ty; path.shift(); step -= d; continue; }
      const k = step / d, nx = e.x + (tx - e.x) * k, ny = e.y + (ty - e.y) * k;
      if (this.map.walkable(nx, ny)) { e.x = nx; e.y = ny; }
      else if (this.map.walkable(nx, e.y)) e.x = nx;      // trượt dọc tường
      else if (this.map.walkable(e.x, ny)) e.y = ny;
      else { path.length = 0; return true; }
      step = 0;
    }
    return !path.length;
  }

  // Tách quái chồng lên nhau (đẩy nhẹ theo logic). Mộc nhân / cọc thử không bị đẩy nên bỏ khỏi phép so từng cặp (đảo Tẩy Tủy có 486 cọc).
  // Anh 01/11 ("quái kẹt nhau" — từng cặp sói đứng trùng khít): 2 con đuổi cùng 1 đường dừng đúng 1 điểm nút (follow đặt thẳng vào điểm) ->
  // cách nhau 0, bản trước bỏ qua cặp đó (không có hướng đẩy) nên trùng mãi. Nay trùng khít thì đẩy theo hướng lấy từ mã 2 con; đang đánh mà
  // chồng quá nửa thân cũng đẩy (trước con đang đánh không bị đẩy)
  separate() {
    const L = [...this.mobs, ...this.dongMinh].filter((m) => m.alive && !m.dummy && !m.ngoai && !m.tkn); // quái chung vẽ theo chủ bãi (m.ngoai): chủ bãi đã đẩy; người phe kia Tống Kim: chỗ của họ
    // Bot nhẹ 13/12/2026 (spatial hash kiểu Unity Capacity1000): trước so mọi cặp O(N²) mỗi khung
    // (128 bot ≈ 8.128 cặp/khung). Nay băm vào ô lưới cạnh = need lớn nhất, chỉ so cặp trong 9 ô kề;
    // tọa độ ô dùng (x, 2y) đúng metric ldist nên cặp nào d < need đều nằm trong 9 ô kề — không sót cặp.
    let cell = BOT_GIAN;
    for (const m of L) { const r = (m.radius || 0) * 1.6; if (r > cell) cell = r; }
    const grid = new Map();
    for (let i = 0; i < L.length; i++) {
      const k = (Math.floor(L[i].x / cell) + 512) * 8192 + Math.floor((L[i].y * 2) / cell) + 512; // khóa số, tránh chuỗi (đo nhanh hơn)
      const arr = grid.get(k); if (arr) arr.push(i); else grid.set(k, [i]);
    }
    for (let i = 0; i < L.length; i++) {
      const gx = Math.floor(L[i].x / cell), gy = Math.floor((L[i].y * 2) / cell);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const arr = grid.get((gx + ox + 512) * 8192 + gy + oy + 512); if (!arr) continue;
        for (const j of arr) { if (j <= i) continue;
      // 2 bot Tống Kim (anh 06/11 "đứng chụm vào hết, vèo cái chết sạch"): giãn tới BOT_GIAN, đẩy nhẹ cả lúc đang đánh (bản trước 22 điểm như quái)
      const a = L[i], b = L[j], bb = !!(a.tkb && b.tkb && a.tkPhe === b.tkPhe), need = bb ? BOT_GIAN : (a.radius + b.radius) * 0.8; // cùng phe (2 phe khác nhau vẫn áp sát đánh nhau được)
      // Bỏ cặp xa ngay bằng khoảng cách bình phương (d² = dx² + (2*dy)², đúng định nghĩa ldist): tránh hypot + góc đẩy + walkable cho cặp không bao giờ chạm nhau.
      // Ngưỡng là đúng need của cặp nên cặp gần đi đúng đường cũ; radius lạ/NaN thì so sánh bình phương sai (NaN) -> rơi xuống đường cũ như trước.
      const ddx = b.x - a.x, ddy2 = (b.y - a.y) * 2;
      if (ddx * ddx + ddy2 * ddy2 >= need * need) continue;
      const d = ldist(a.x, a.y, b.x, b.y);
      if (d >= need) continue;
      const g = ((a.uid * 7 + b.uid * 13) % 16) * (Math.PI / 8), [ux, uy] = d < 0.001 ? [Math.cos(g), Math.sin(g) / 2] : [(b.x - a.x) / d, (b.y - a.y) / d];
      const push = bb ? (need - d) * 0.06 : (need - d) / 2, dx = ux * push, dy = uy * push, sat = !bb && d < need / 2;
      const day = (m) => (bb ? m.act === "run" : m.act !== "attack" || sat); // 2 bot cùng phe: chỉ con đang chạy
      if (day(a) && this.map.walkable(a.x - dx, a.y - dy)) { a.x -= dx; a.y -= dy; }
      if (day(b) && this.map.walkable(b.x + dx, b.y + dy)) { b.x += dx; b.y += dy; }
        }
      }
    }
  }

  setAct(e, act) { if (e.act !== act) { e.act = act; e.t = 0; } }

  // anh 16/11 — đánh boss phải đứng gần: người ra đòn là mình / phân thân thì phải cách boss ≤ BOSS_TAM (đơn vị client) + thân + 40 dư (đạn bay, boss chạy);
  // nguồn khác (quái, không rõ) không xét
  ganBoss(src, m) { const a = src && (src === this.player || src.pt) ? src : null; return !a || !Number.isFinite(a.x) || ldist(a.x, a.y, m.x, m.y) <= BOSS_TAM * SCALE + (m.radius || 0) + 40; }
  hit(src, dst, dmg, sk) { // sk: mã chiêu của đòn (npcHit) — đòn thường: 0 / không có
    // tàng hình test1/test2 (tang-hinh.js): đang ẩn thì không nhận bất kỳ sát thương nào, không chết được — kể cả đòn đang bay, độc,
    // Tống Kim (tkTrungThang cũng qua đây). Mọi sát thương vào mình đều qua hit() nên chặn ở đây là chặn hết.
    if (dst === this.player && dst.voHinh) return;
    // tàng hình — chiều đi (Huy chốt 29/11/2026): đang ẩn thì không gây sát thương cho bất cứ ai (người, bot, quái, boss) — kể cả
    // đòn thường, chiêu, độc, phản đòn; phân thân của mình cũng vậy. Tắt tàng hình thì đánh lại bình thường ngay.
    if (dst !== this.player && this.player.voHinh && (src === this.player || (this.phanThan && this.phanThan.includes(src)))) return;
    // link chat (28/11/2026 — Q6): đang đi theo link tọa độ mà trúng đòn thật (mất máu, không phải độc / phản đòn / né / hụt) thì dừng, không đi tiếp
    if (dst === this.player && this._linkDich && dmg && dmg.v > 0 && !dmg.poison && !dmg.reflect && !dmg.miss && !dmg.none) {
      const p = this.player; this._linkDich = false; p.goal = null; p.path = null; p.manual = false;
      if (this.P && this.P.hud) this.P.hud.msg("Bị đánh trúng — dừng đi theo link tọa độ.");
    }
    if (dst.coc && !dst.alive) return; // cọc đảo Tẩy Tủy đã vỡ, chờ mọc lại
    // boss (auto.js laBoss): đòn từ xa hơn BOSS_TAM không tính — bắn chiêu vào đất từ xa, vòng sáng hại… (anh 16/11); độc / phản đòn đã dính từ trước vẫn tính
    // quản trị bật "Một đòn chết" (công cụ thử): đánh từ xa cũng tính (anh 18/11 — siêu boss không chết 1 đòn trên máy thật)
    if (laBoss(dst) && !dmg.poison && !dmg.reflect && !(this.dev.oneHit && src === this.player) && !this.ganBoss(src, dst)) return;
    // công cụ thử "Một đòn chết" (anh 18/11 "tất cả quái boss admin đều có thể 1 đòn chết"): bot / quân Tống Kim (máu chung máy chủ — người chơi phe kia không tính)
    if (this.dev.oneHit && dst.tkb && src === this.player) dmg = { v: Math.max(1, Math.ceil(Math.max(dst.hp || 0, dst.hpMax || 0) * 2)), crit: true };
    if (dst.tkb || dst.tkn) return this.tkHit(src, dst, dmg); // Tống Kim: bot (máu chung ở máy chủ) / người phe kia (đòn thường gửi thẳng) — tkbot.js
    if (dst.tvDoi && !dst.npc) return this.tvHit(src, dst, dmg); // Tỷ võ (mảnh 7): đối thủ người thật — gửi thẳng qua rơ-le tvn/tvt, máy mình không trừ máu họ
    if (dst.npc) return this.npcHit(src, dst, dmg, sk); // NPC nhân vật mẫu (may-chu/npc-choi.js): máu thật ở máy chủ — chỉ báo sự kiện, không trừ máu ở máy mình
    // đòn của phân thân (src.pt — nhanvatmay.js, anh 05/11): không đánh mộc nhân / cọc, boss thế giới, nhím, quái canh cây nhiệm vụ, quân Phong Hỏa
    const pt = !!(src && src.pt);
    if (pt && dst.kind === "mob" && (dst.dummy || dst.btg || dst.nhim || dst.mcv || dst.ph)) return;
    if (this.dev.god && dst.kind === "hero") dmg = { v: 0 };
    // quái máu chung ở máy chủ (boss thế giới / siêu boss, nhím, quái chung, Vượt Ải / Viêm Đế, quái canh, Phong Hỏa): gửi gấp đôi máu tối đa — máy chủ (quản trị đã mở khóa an toàn)
    // bỏ hạn mức sát thương / giây, cắt theo máu còn (anh 18/11). Trước: chỉ trừ máu ở máy mình, máy chủ cắt theo giây nên boss máu chung không chết 1 đòn
    else if (this.dev.oneHit && dst.kind === "mob") { const chung = !!(dst.btg || dst.nhim || dst.vaDoi || dst.mcv); dmg = { v: Math.max(1, Math.ceil(chung ? Math.max(dst.hp || 0, dst.hpMax || 0) * 2 : dst.hp)), crit: true }; }
    if (dmg.miss) { this.text(dst, "Né", "#cfd8dc"); return; }
    if (dmg.none) return;
    if (dst.unreachN && src === this.player) dst.unreachN = 0; // đánh trúng được: thôi tính bỏ qua dài (boMuc)
    if (dst.kind === "hero" && this.P.vc && dmg.v > 0) dmg = { ...dmg, v: this.shieldTake(dmg.v) }; // Lưỡng Nghi Chân Khí: nội lực đỡ đòn
    // "Nội lực hộ thân +N điểm" (dòng dynamicmagicshield_v — Côn Lôn Huyền Thiên Vô Cực; anh 09/11 "côn lôn còn 1 chiêu này nữa, em xem có bỏ sót hay k"): engine KNpc — mỗi đòn
    // bớt N / 5 điểm, tối đa 40 % đòn; đòn PK nhân hệ số sát thương PK của trận. Độc không tính
    if (dst.kind === "hero" && dst.noiHoThan > 0 && dmg.v > 0 && !dmg.poison) dmg = { ...dmg, v: Math.max(0, Math.ceil(dmg.v - Math.min((dst.noiHoThan / 5) * ((this.tk && this.tk.hs) || 1), dmg.v * 0.4))) };
    if (dst.kind === "hero" && dmg.v > 0 && !dmg.poison) this.hao[1]++; // bị đánh trúng mất máu: mũ / áo / đai / bao tay hao (engine Abrade Defend); độc thì không
    // "Chuyển hóa sát thương thành nội lực %" của đồ (anh 30/10): mất bao nhiêu sinh lực thì hồi chừng ấy % nội lực, không quá nội lực tối đa — engine
    // KNpc::ReceiveDamage: m_CurrentMana += m_CurrentDamage2Mana * nDamage / 100 (nDamage ≤ sinh lực còn)
    if (dst.kind === "hero" && dst.dmg2mana > 0 && dmg.v > 0 && dst.hp > 0) dst.mp = Math.min(dst.mpMax, dst.mp + Math.floor((Math.min(dmg.v, dst.hp) * dst.dmg2mana) / 100));
    dst.hp -= dmg.v;
    this.text(dst, String(dmg.v), dst.kind === "hero" ? "#df6b58" : dmg.reflect ? "#d99a5e" : dmg.poison ? "#84d389" : dmg.crit ? "#ffd54a" : "#ffffff", dmg.crit); // v3: số dame trầm hơn, hợp tông mực + vàng
    if (dst.kind === "mob") {
      // Vượt Ải tổ đội: máy chủ bãi quyết con nào đuổi ai (vadoi.js chonMuc) — đánh trúng không tự lao vào / kéo nhóm ở máy mình
      if (!dst.vaDoi) { const moi = !dst.aggro; dst.aggro = true; dst.leash = false; if (moi) this.keoNhom(dst); }
      this.P.audio.missile(1, 1, pt ? 0.3 : 0.55);
      if (dst.dummy) { mocNhanTrung(this, dst, dmg.v); if (dst.alive && dst.act !== "hurt" && !dmg.poison && rand() * 100 < (dmg.hurt || dst.hitRecover)) this.setAct(dst, "hurt"); return; } // bất tử (cọc đảo: có máu), đếm DPS
      // boss thế giới (bosstg.js — máu chung ở máy chủ, anh 31/10): ghi sát thương gửi lên; máy mình không tự hạ boss — máy chủ báo chết
      if (dst.btg) { if (this.onBtg && dmg.v > 0) this.onBtg(dst, dmg.v); if (dst.hp < 1) dst.hp = 1; }
      // nhím Săn Nhím Béo Phì (sannhim.js — máu chung ở máy chủ, anh 03/11): như boss thế giới — máy chủ báo ai bắt được
      if (dst.nhim) { if (this.onNhim && dmg.v > 0) this.onNhim(dst, dmg.v); if (dst.hp < 1) dst.hp = 1; }
      // Vượt Ải tổ đội (vadoi.js — máu chung ở máy chủ, anh 31/10): như boss thế giới — gửi sát thương, máy chủ báo chết
      if (dst.vaDoi) { if (this.onVaDoi && dmg.v > 0) this.onVaDoi(dst, dmg.v, pt); if (dst.hp < 1) dst.hp = 1; } // pt: sát thương phân thân (quái chung gửi riêng — quaichung.js)
      // quái canh cây nhiệm vụ Võ Lâm Minh Chủ (quaicanh.js — máu chung ở máy chủ, anh 03/11): như boss thế giới — máy chủ báo chết
      if (dst.mcv) { if (this.onMcv && dmg.v > 0) this.onMcv(dst, dmg.v); if (dst.hp < 1) dst.hp = 1; }
      if ((dst.sat || dst.vaBoss || dst.bossCuoi) && src && src.kind === "hero" && dmg.v > 0) dst.cuaMinh = (dst.cuaMinh || 0) + dmg.v; // Boss Sát thủ / boss ải Vượt Ải, Viêm Đế: sát thương của mình (bảng boss phụ — bosstg.js veSat, anh 18/11)
      if (dst.hp <= 0) { dst.ptGiet = pt; return this.kill(dst); } // ptGiet: phân thân ra đòn kết liễu -> main.js onKill r[7] (người thuê đủ kinh nghiệm, không tiền / đồ)
      if (dst.act !== "attack" && !dst.jump && !dmg.poison && rand() * 100 < (dmg.hurt || dst.hitRecover)) this.setAct(dst, "hurt"); // DoHurt của chiêu
    } else {
      dst.sit = false;
      if (this.tk && src && src.tkRef != null) this.tkDon = { ref: src.tkRef, t: this.time }; // Tống Kim: người / bot vừa đánh mình (máy chủ cộng điểm người kết liễu)
      if (dst.hp <= 0) { dst.hp = 0; if (this.P.vc) this.trigAuto("autodeathskill", null); this.setAct(dst, "die"); dst.deadT = 0; dst.target = null; this.deathPenalty(); if (this.tk && this.onTkChet) this.onTkChet(); if (this.tv && this.onTvChet) this.onTvChet(); return; }
      // chiêu 120 tự phát khi bị đánh (Thiếu Lâm Đại Thừa Như Lai Chú -> Sư Tử Hống) / khi sinh lực < 25 % (Côn Lôn Lưỡng Nghi Chân Khí)
      const keDanh = src && src.kind === "mob" ? src : this.tk && src && src.tkRef != null ? this.tkThucThe(src.tkRef) : null; // Tống Kim: người / bot vừa đánh (soát 05/11)
      if (this.P.vc && keDanh && !dmg.poison) { this.trigAuto("autoreplyskill", keDanh); if (dst.hp < dst.hpMax * 0.25) this.trigAuto("autorescueskill", keDanh); }
      // giật: quái có võ công (bản mẫu) -> mọi đòn trúng có thể ngắt động tác, dài theo Thời gian phục hồi (vocong.js giatHero); không thì chỉ
      // động tác bị đánh lúc đứng yên như trước
      if (this.quaiVC) { if (src && src.kind === "mob" && !dmg.poison && dmg.v > 0) this.giatHero(src, dmg); }
      else if (dst.act === "stand" && rand() < 0.25) this.setAct(dst, "hurt");
    }
  }

  // đòn của mình trúng NPC nhân vật mẫu (may-chu/npc-choi.js — Huy duyệt móc báo đòn 25/11/2026): máu thật của
  // bot ở máy chủ, máy mình KHÔNG trừ (hp% lấy từ snapshot ở nhịp sau). Chỉ hiện số xem trước + xếp 1 báo sự
  // kiện [seq, mã chiêu, x, y, thời điểm] vào npcHitQ để gửi kèm nhịp — KHÔNG gửi số sát thương, máy chủ tự
  // tính sau khi kiểm tra chống giả. Đòn của phân thân / quái / người khác không báo (máy chủ không kiểm
  // chứng được); đòn độc / phản đòn không báo (không mô hình phía máy chủ); đòn trượt chỉ hiện "Né".
  npcHit(src, dst, dmg, sk) {
    if (src !== this.player) return; // chỉ đòn của chính mình mới báo lên máy chủ
    if (dmg.none || dmg.poison || dmg.reflect || !(dmg.v > 0) && !dmg.miss) return;
    // Đòn trượt cũng báo (máy chủ tính là đòn hợp lệ, tốn hồi chiêu) — chỉ khác số hiện trên đầu bot.
    if (this.npcHitQ.length < 40) this.npcHitQ.push([(this._npcHitSeq = (this._npcHitSeq || 0) + 1), sk | 0, Math.round(this.player.x), Math.round(this.player.y), Date.now()]);
    if (dmg.miss) { this.text(dst, "Né", "#cfd8dc"); return; }
    this.text(dst, String(dmg.v), dmg.crit ? "#ffd54a" : "#ffffff", dmg.crit);
    this.P.audio.missile(1, 1, 0.55);
  }

  // Tỷ võ trong thành (mảnh 7, đợt 1): đòn của mình trúng đối thủ người thật — như
  // tkHit nhưng không có phe/trận: nhân hệ số PvP của tỷ võ, gửi thẳng qua rơ-le
  // "tvn" (máy chủ kiểm cặp đấu + hạn mức rồi chuyển "tvt"), máy mình KHÔNG trừ
  // máu họ (máy họ trừ qua tvTrungThang). Chỉ sát thương trực tiếp; bùa hại /
  // choáng / chậm / độc của chiêu không relay ở đợt 1 (misHit đã chặn ở vocong.js).
  tvHit(src, dst, dmg) {
    const minh = src === this.player;
    if (!this.tv) return;
    if (dmg.miss) { if (minh) this.text(dst, "Né", "#cfd8dc"); return; }
    if (dmg.none || !(dmg.v > 0)) return;
    const ref = src && src.tvRef != null ? src.tvRef : minh ? "" : null;
    if (ref == null) return; // không rõ ai đánh (phân thân/quái): bỏ
    const v = Math.max(1, Math.round(dmg.v * (this.tv.hs > 0 ? this.tv.hs : 1)));
    if (this.tv.danhNguoi) this.tv.danhNguoi(dst.name, { v, crit: !!dmg.crit }, ref, dmg.reflect ? { ph: 1 } : undefined);
    if (minh) this.text(dst, String(v), dmg.reflect ? "#ffa94d" : dmg.crit ? "#ffd54a" : "#ffffff", dmg.crit);
  }
  // Đòn của đối thủ tỷ võ trúng mình (tin "tvt" — máy chủ đã kiểm): trừ máu qua
  // hit() như mọi sát thương vào mình (tàng hình/bất tử chặn ở hit). Bùa hại
  // (st.bua) không áp ở đợt 1 — tkBuaMinh đòi this.tk; choáng/chậm/độc áp như TK.
  tvTrungThang(t) {
    const p = this.player; if (p.voHinh) return;
    if (!this.tv || p.hp <= 0) return;
    const d = { v: Math.max(0, t.v | 0), crit: !!t.crit };
    const st = t.st || {};
    if (d.v > 0) { this.guard({ series: -1, curse: [] }, p, d); this.hit({ tvRef: t.ref || t.tu || "" }, p, d); }
    if (d.v > 0 && !st.ph && p.hp > 0) this.phanDon(this.tvDoiThu(), d); // phản đòn lên đối thủ (qua tvHit, cờ ph — không phản tiếp)
    if (p.hp <= 0) return;
    if (st.cg > 0) this.heroChoang(Math.min(st.cg, 27));
    if (st.cm > 0) this.heroCham(Math.min(st.cm, 27));
    if (Array.isArray(st.doc) && st.doc[0] > 0) this.heroDoc({ tvRef: t.ref || "" }, st.doc[0], { f: Math.min(st.doc[1] || 27, 54), e: Math.max(1, st.doc[2] || 9) });
  }

  // quái chết: kinh nghiệm / ngân lượng / rơi đồ do máy chủ tính (25/10) — onKill(m) để main.js báo lên máy chủ
  kill(m) {
    if (m.tkb || m.tkn) return; // Tống Kim: máy chủ báo bot chết (tongkim.js), người phe kia tự báo
    // boss thế giới: máy chủ báo chết (bosstg.js) — không báo giết như quái thường, không đếm thủ lĩnh / tinh anh
    if (m.btg) { m.alive = false; m.hp = 0; this.setAct(m, "die"); m.deadT = 0; this.P.audio.npc(m.type, "die", 0.6); if (this.player.target === m) this.player.target = null; this.text(m, "Boss thế giới ngã rồi!", "#ffd54a", true); return; }
    // nhím Săn Nhím Béo Phì: máy chủ báo bị bắt (sannhim.js — m.ai = người bắt); thưởng máy chủ phát cho người ra đòn kết liễu
    if (m.nhim) { m.alive = false; m.hp = 0; this.setAct(m, "die"); m.deadT = 0; this.P.audio.npc(m.type, "die", 0.6); if (this.player.target === m) this.player.target = null; if (m.ai && m.ai === this.hero.name) this.text(m, "Bắt được nhím rồi!", NHIM_MAU, true); return; }
    // quái Vượt Ải tổ đội: máy chủ báo chết (vadoi.js) — thưởng đám / đồ rơi máy chủ phát cho từng người, không báo giết loại 4
    if (m.vaDoi) { m.alive = false; m.hp = 0; this.setAct(m, "die"); m.deadT = 0; this.P.audio.npc(m.type, "die", 0.6); if (this.player.target === m) this.player.target = null; return; }
    // quái canh cây (quaicanh.js): máy chủ báo chết — không kinh nghiệm, không rơi đồ, không báo giết
    if (m.mcv) { m.alive = false; m.hp = 0; this.setAct(m, "die"); m.deadT = 0; this.P.audio.npc(m.type, "die", 0.6); if (this.player.target === m) this.player.target = null; return; }
    m.alive = false; m.hp = 0; this.setAct(m, "die"); m.deadT = 0;
    this.kills++;
    this.demBoss = m.boss ? 0 : this.demBoss + 1; this.demTA = m.ta ? 0 : this.demTA + 1;
    this.P.audio.npc(m.type, "die", 0.6);
    if (this.onKill) this.onKill(m);
    if (this.player.target === m) this.player.target = null;
    if (m.boss) this.text(m, "Thủ lĩnh ngã rồi!", "#ffd54a", true);
    else if (m.ta) this.text(m, "Tinh anh ngã rồi!", TA_MAU, true);
    const cb = this.canBang || {}, Z = this.zone;
    if (this.suKien) return; // thuyền Phong Lăng Độ: đầu lĩnh ra theo giờ (main.js), không thủ lĩnh / tinh anh
    if (!m.boss && this.demBoss >= (cb.thuLinhMoi || THU_LINH_MOI) && Z.boss != null && !this.mobs.some((x) => x.boss && x.alive)) {
      const b = this.spawnMob(true, 400);
      if (b) this.text(this.player, `Thủ lĩnh ${b.name} ra rồi — tới mà đánh!`, "#ffb74d", true);
    }
    if (!m.ta && this.demTA >= (cb.tinhAnhMoi || TINH_ANH_MOI) && cb.ta && cb.ta[Z.id] && Z.m && Z.m.length && !this.mobs.some((x) => x.ta && x.alive)) {
      const t = this.spawnMob(false, 400, { ta: true });
      if (t) this.text(this.player, `Tinh anh ${t.name} ra rồi — tới mà đánh!`, TA_MAU, true);
    }
  }

  // ---------- kinh nghiệm / cấp ----------
  // Kinh nghiệm giết quái máy chủ tính (may-chu/do.js: bảng client × hệ số, luật chênh cấp ±10 của anh chốt 23/10). gainExp / setLevel
  // còn cho công cụ thử (main.js gửi kết quả lên máy chủ — tài khoản quản trị).
  need(lvl = this.hero.lvl) { return this.P.chr.exp[lvl - 1] || Infinity; }
  // cộng kinh nghiệm; đủ mốc bảng client (level_exp.txt) thì lên cấp: +5 tiềm năng, +1 kỹ năng, đầy sinh lực / nội lực
  gainExp(n) {
    const h = this.hero; if (!n) return;
    h.exp = (h.exp || 0) + n;
    let up = 0;
    while (h.lvl < R.MAX_LEVEL && h.exp >= this.need()) { h.exp -= this.need(); h.lvl++; up++; }
    if (h.lvl >= R.MAX_LEVEL) h.exp = Math.min(h.exp, this.need() - 1);
    if (up) this.levelUp(up);
  }
  // vừa lên up cấp (máy chủ báo, hoặc công cụ thử): điểm tiềm năng / kỹ năng tính lại theo cấp, đầy sinh lực / nội lực, chữ "Lên cấp"
  levelUp(up) {
    R.fixPoints(this.hero); this.refreshStats(true);
    this.text(this.player, "Lên cấp " + this.hero.lvl + "!", "#ffd54a", true);
    if (this.onLevel) this.onLevel(this.hero.lvl, up);
  }
  // đặt cấp (công cụ thử): điểm tiềm năng / kỹ năng tính lại theo cấp mới
  setLevel(n) {
    const h = this.hero;
    h.lvl = Math.max(1, Math.min(R.MAX_LEVEL, n | 0)); h.exp = 0; h.pts = null; h.skPts = null;
    const used = Object.values(h.attr || {}).reduce((a, b) => a + b, 0);
    if (used > R.PTS_PER_LEVEL * (h.lvl - 1)) h.attr = { str: 0, dex: 0, vit: 0, eng: 0 }; // hạ cấp dưới số điểm đã cộng: trả lại hết
    R.fixPoints(h); this.refreshStats(true);
  }
  // cộng 1 điểm tiềm năng vào str | dex | vit | eng
  addPoint(k, n = 1) {
    const h = this.hero; n = Math.min(n, h.pts || 0); if (n <= 0) return 0;
    h.attr[k] = (h.attr[k] || 0) + n; h.pts -= n; this.refreshStats(false); return n;
  }
  // tính lại chỉ số từ nhân vật (giữ tỉ lệ máu hiện tại, full = hồi đầy)
  // vòng sáng tân thủ (anh 02/11): dưới capDuoi cấp hồi sinh lực / nội lực mỗi giây (lifeRegen / manaRegen cộng mỗi nửa giây -> / 2) + tốc độ chạy %.
  // Gọi sau mỗi lần đặt chỉ số (dựng World — this.player lấy thẳng heroStats, refreshStats)
  tanThuCong(p) {
    const TT = this.tanThu;
    if (TT && (this.hero.lvl || 1) < (TT.capDuoi | 0)) { p.lifeRegen = (p.lifeRegen || 0) + (TT.hoiSinhLuc || 0) / 2; p.manaRegen = (p.manaRegen || 0) + (TT.hoiNoiLuc || 0) / 2; p.moveSpeed = (p.moveSpeed || 0) + (TT.tocChay || 0); }
  }
  refreshStats(full) {
    this.wk = weaponKind(this.hero);
    this.vcSupport = skillSupport(this.hero, this.P.skillDb || {});
    const p = this.player, st = R.heroStats(this.hero, this.P.chr, this.bonus(p.buffs)), kh = p.hp / p.hpMax, km = p.mp / p.mpMax;
    Object.assign(p, st, this.weaponAtk(), { atkDur: atkDurOf(st) });
    this.tanThuCong(p);
    // full (lên cấp): đầy sinh lực chỉ khi đang sống (soát 16/11 — lên cấp lúc đang nằm chết thì đứng dậy tại chỗ, bảng trọng thương bấm không còn tác dụng)
    if (full && p.hp > 0) { p.hp = p.hpMax; p.mp = p.mpMax; p.st = p.stMax; }
    else if (full) { p.st = p.stMax; }
    else if (p.hp > 0) { p.hp = Math.max(1, Math.round(p.hpMax * kh)); p.mp = Math.round(p.mpMax * km); p.st = Math.min(p.st, p.stMax); }
  }
  // chết (PK 0): mất 10 ‰ kinh nghiệm cần để lên cấp (tối đa 500.000, được âm như client), 50 ‰ ngân lượng mang theo — máy chủ trừ
  // (may-chu/do.js chet), main.js báo lên qua onDeath
  deathPenalty() { if (this.onDeath) this.onDeath(); }
  // hồi ngay sinh lực / nội lực (bùa Phong Hỏa Hành quân đơn / Tiểu hoàn đơn / Ngũ Hoa Lộ — may-chu/do.js nhatBua: { hp?, mp? })
  hoiNgay(o) {
    const p = this.player; if (!p || p.hp <= 0 || !o) return;
    if (o.hp > 0) { const v = Math.round(o.hp * this.hoiK()); p.hp = Math.min(p.hpMax, p.hp + v); this.text(p, `+${v}`, "#8fd694"); }
    if (o.mp > 0) p.mp = Math.min(p.mpMax, p.mp + o.mp);
  }

  // hiệu ứng trúng đòn bám theo người bị đánh (đạn client ColFollowTarget = 1)
  spawnFx(id, e) { const F = this.P.fx; if (F && F.has(id)) this.fxs.push({ id, e, t: 0, dur: F.duration(id) }); }

  // vật rơi ở (x, y): o = { g (mã vật của máy chủ), item: { k, n, d } | gold: số lượng, tuoi: giây đã nằm (vào lại bãi — nằm sẵn, không
  // chạy hình rơi) }
  drop(x, y, o) {
    const R = this.P.roi; if (!R || this.drops.some((d) => d.g === o.g)) return;
    const id = o.item ? R.ofItem(o.item.k) : R.ofMoney(o.gold); if (id == null) return;
    // nhiều vật cùng 1 con: xòe ra quanh chỗ quái chết như client
    const n = o.tuoi ? 0 : this.drops.filter((d) => d.x0 === x && d.y0 === y).length, a = n * 2.4, r = n ? 14 + 4 * n : 0;
    this.drops.push({ g: o.g, id, x0: x, y0: y, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.5, t: o.tuoi ? R.fallTime(id) + o.tuoi : 0,
      // sl: số bình của món thuốc rơi thành chồng -> "<số> <tên>"
      life: R.fallTime(id) + (R.M.vat[id].life || 2400) * TICK, name: o.item ? (o.item.sl > 1 ? o.item.sl + " " : "") + o.item.n : `${o.gold} lượng`, color: R.color(o.item && o.item.db ? 2 : o.item && o.item.d ? 3 : 0),
      loai: o.gold ? "tien" : isPotion(o.item) ? "thuoc" : o.item && o.item.db ? "db" : "do", dong: (o.item && o.item.d) | 0, k: o.item && o.item.k, dl: o.item && o.item.dl,
      chung: !!o.chung }); // chung: món người chơi vứt ra — cả bãi thấy (datChung)
    if (this.drops.length > DROP_MAX) this.drops.shift();
    const snd = !o.tuoi && R.sound(id); if (snd) this.P.audio.play(snd, 0.5);
  }
  // món người chơi vứt ra của cả bãi (máy chủ gửi khi danh sách đổi — anh 30/10 "người khác cùng máy chủ không thấy"): thêm món mới, bỏ món chung
  // không còn (người khác nhặt rồi / hết hạn) — trừ món mình đang chờ máy chủ trả lời nhặt
  datChung(ds) {
    const con = new Set(ds.map((v) => v.g));
    this.drops = this.drops.filter((d) => !d.chung || con.has(d.g) || d.picked);
    for (const v of ds) this.drop(v.x, v.y, { g: v.g, tuoi: v.tuoi || 0.01, chung: 1, item: v });
  }
  // vật đã nhặt xong (máy chủ nhận) / đã mất: bỏ; túi đầy: nằm lại, tự đánh không đi nhặt vật đó nữa
  dropGone(g) { this.drops = this.drops.filter((d) => d.g !== g); }
  dropBack(g) { const d = this.drops.find((x) => x.g === g); if (d) { d.picked = false; d.skip = true; } }
  updateDrops(dt) { this.drops = this.drops.filter((d) => (d.t += dt) < d.life + (d.picked ? 30 : 0)); }
  // vật dưới chuột (hình + tên)
  dropAt(x, y) {
    let best = null, bd = Infinity;
    for (const d of this.drops) if (!d.picked && Math.abs(x - d.x) < 26 && y > (d.top ?? d.y - 30) - 16 && y < d.y + 10) { const k = Math.abs(x - d.x) + Math.abs(y - d.y); if (k < bd) { bd = k; best = d; } }
    return best;
  }
  clickDrop(d) { const p = this.player; if (p.hp <= 0) return; if (p.sit) this.sit(false); this.goLoot(d, true); }
  goLoot(d, manual) {
    const p = this.player, M = this.map;
    // vật nằm trên ô vật cản (xòe ra sát tường…) -> đi tới ô đi được gần nhất
    const k = M.walkable(d.x, d.y) ? -1 : M.nearestCell(d.x, d.y, 6), [gx, gy] = k >= 0 ? M.center(k) : [d.x, d.y];
    const path = M.path(p.x, p.y, gx, gy);
    if (!path) { d.skip = true; return false; }
    p.target = null; p.talkTo = null; p.loot = d; p.goal = [gx, gy]; p.path = path; p.manual = manual;
    return true;
  }
  // vật gần nhất đáng nhặt theo thẻ Nhặt đồ của Trợ Thủ (nhat: bật tắt, phạm vi, tiền / thuốc / đồ trắng, đồ xanh từ dong dòng, chỉ trang sức, lọc
  // dòng, danh sách không nhặt — auto.js nhatMon). gan = [x, y, R]: chỉ vật trong R quanh (x, y) (theo sau — quanh người đang theo)
  nearestLoot(gan) {
    const p = this.player, R = this.P.roi, N = this.hero.auto && this.hero.auto.nhat;
    if (N && !N.on) return null;
    let best = null, bd = N ? N.r : LOOT_R;
    const muon = (d) => nhatMon(N, { loai: d.loai, ten: d.name, k: d.k, dong: d.dong, dl: d.dl }, laTrangSuc);
    for (const d of this.drops) { if (d.picked || d.skip || d.t < R.fallTime(d.id) || !muon(d) || (d.loai === "thuoc" && this.potFull && this.potFull(d.k)) || (gan && ldist(gan[0], gan[1], d.x, d.y) > gan[2])) continue; const k = ldist(p.x, p.y, d.x, d.y); if (k < bd) { bd = k; best = d; } }
    return best;
  }
  // tự đánh theo tọa độ: tọa độ đang tới (px bản đồ) — chỉ khi danh.td ghi cho bãi này. Tọa độ không còn ở chỗ đi được của bản đồ thì bỏ qua (anh 11/11:
  // bãi đổi bản đồ — Thục Cương sơn 92 dời khung, tọa độ lưu trước ra ngoài bản đồ -> trước đứng yên mãi, bị đánh không đánh trả); không còn tọa độ nào
  // dùng được -> null (đánh như "cả bãi") + báo 1 lần đặt lại lúc Trợ Thủ đang bật (dùng chiêu tay cũng hỏi quái gần nhất — không báo). Điểm tới = tâm ô tọa
  // độ, tâm rơi vào vật cản thì ô đi được gần nhất (≤ 8 ô, như walkTo) — trước trả tâm ô: ô đi được gần nhất xa > 40 thì autoIdle đi tới đó rồi vẫn thấy
  // "chưa tới" (so với tâm), đứng mãi không sang tọa độ kế (soát 11/11: 15–26% ô tọa độ ở bãi 92 / 42 / 2 / 21). Xét lại khi danh sách / bản đồ đổi
  diemTd() {
    const A = this.hero.auto && this.hero.auto.danh, L = A && A.cach === "td" && A.td.bai === this.zone.id ? A.td.ds : null, M = this.map;
    if (!L || !L.length || !this.fromClient || !M) return null;
    const k = L.join(";");
    if (this._tdK !== k || this._tdM !== M) {
      this._tdK = k; this._tdM = M; this._tdBao = false;
      this._tdPt = L.map(([X, Y]) => {
        const [x, y] = this.fromClient(X, Y); if (M.walkable(x, y)) return [x, y];
        const c = M.grid ? M.nearestCell(x, y, 8) : -1; return c >= 0 ? M.center(c) : null;
      });
    }
    for (let n = 0; n < L.length; n++) {
      this.tdI = (this.tdI || 0) % L.length;
      if (this._tdPt[this.tdI]) return this._tdPt[this.tdI];
      this.tdI++;
    }
    if (!this._tdBao && this.auto && this.P && this.P.hud) { this._tdBao = true; this.P.hud.msg("Trợ Thủ: tọa độ đã lưu không đi được nữa (bãi đã đổi) — đang đánh cả bãi, đặt lại tọa độ trong Trợ Thủ đi."); }
    return null;
  }
  // tự đánh mà không có con nào trong vùng: theo tọa độ -> tới tọa độ, tới rồi vẫn trống thì sang tọa độ kế; quanh chỗ bật -> về chỗ bật
  // Trợ Thủ theo sau: xa người đang theo quá THEO_XA -> bỏ quái / đồ, chạy lại (đường đi tính lại khi người đó đi xa chỗ đang tới); tới cách
  // THEO_GAN thì thôi chạy. Trả true khi đang chạy theo (updateHero khỏi tìm quái / đồ, vẫn đi theo đường ở cuối vòng)
  theoSau(p) {
    const th = this.theo ? this.theo() : null;
    if (!th || !th.theo) { p.theoDi = false; return false; }
    const k = ldist(p.x, p.y, th.x, th.y);
    if (p.theoDi && k <= THEO_GAN) { p.theoDi = false; p.path = null; p.goal = null; this.setAct(p, "stand"); return false; }
    // đang đánh con đội trưởng đánh (quái chung: đúng mã; quái riêng: gần chỗ đội trưởng nhắm): bỏ khi quá THEO_CUNG; đánh / nhặt con khác: quá
    // THEO_XA; rảnh: quá THEO_SAT là chạy lại sát
    const cung = !!p.target && th.tx != null && (th.uid ? p.target.vaDoi === th.uid : ldist(p.target.x, p.target.y, th.tx, th.ty) <= THEO_MUC);
    const xa = cung ? THEO_CUNG : p.loot ? THEO_NHAT : p.target ? THEO_XA : THEO_SAT;
    if (!p.theoDi && k <= xa) return false;
    if (!p.theoDi || !p.goal || ldist(p.goal[0], p.goal[1], th.x, th.y) > THEO_GAN) { p.target = null; p.loot = null; p.talkTo = null; this.walkTo(th.x, th.y); }
    p.theoDi = true;
    return true;
  }
  autoIdle(p) {
    if (this.hoatDong()) return; // hoạt động (Phong Hỏa / boss — anh 04/11 lượt 25): đứng chờ quái tới phạm vi, không về chỗ bật / tọa độ
    const A = this.hero.auto && this.hero.auto.danh, pt = this.diemTd(), th = this.theo ? this.theo() : null;
    if (th && th.theo) return; // theo sau: đứng gần người đang theo chờ quái (theoSau lo chạy lại khi người đó đi xa)
    if (this.neDi(p, pt)) return; // Boss Sát thủ phải né đứng gần (danh.neSat)
    if (pt) {
      if (ldist(p.x, p.y, pt[0], pt[1]) > 40) { if (!this.walkTo(pt[0], pt[1])) this.tdI++; return; } // không có đường tới (khác vùng): sang tọa độ kế
      this.tdI++;
      return;
    }
    if (A && A.kc > 0 && this.neo && ldist(p.x, p.y, this.neo[0], this.neo[1]) > 60) this.walkTo(this.neo[0], this.neo[1]);
  }
  // đi tới (x, y) (ô vật cản -> ô đi được gần nhất), không phải bấm tay
  walkTo(x, y) {
    const p = this.player, M = this.map, k = M.walkable(x, y) ? -1 : M.nearestCell(x, y, 8), [gx, gy] = k >= 0 ? M.center(k) : [x, y];
    // hết ngân sách thường: tìm lại nặng heuristic như clickNpc (soát 13/11); hỏng thì 2 giây sau mới thử lại cách nặng với cùng điểm đến (Trợ Thủ gọi mỗi khung)
    let path = M.path(p.x, p.y, gx, gy);
    const H = this._dxHong;
    if (!path && !(H && H.x === gx && H.y === gy && this.time - H.t < 2 && this.time >= H.t)) { path = M.path(p.x, p.y, gx, gy, 150000, 2); this._dxHong = path ? null : { x: gx, y: gy, t: this.time }; }
    if (path) { p.goal = [gx, gy]; p.path = path; }
    return !!path;
  }

  // chữ bay trên đầu; nhiều số cùng lúc trên 1 con (chiêu vùng, nhiều đạn — anh báo 25/10 số chèn lên nhau) thì xếp chồng lên trên
  text(e, s, color, big) {
    // bắt đầu ngay trên tên + thanh máu (đỉnh hình đã vẽ — quái cao như Kim Điêu không đè lên tên)
    // nhiều số cùng lúc: tối đa TEXT_ROWS hàng cách 15 điểm (hàng thấp nhất còn trống — số gần nhất ở hàng đó đã cũ hơn 0,2 s; hết hàng
    // trống thì hàng có số cũ nhất), mỗi con giữ tối đa TEXT_MAX số đang bay. Bản trước số mới luôn đặt trên số mới nhất -> quái bị trúng
    // dồn dập (đạn xuyên, độc, phản đòn…) thì cột số dài tới mép trên màn hình (anh báo 26/10)
    const y0 = e.top != null ? e.top - NAME_UP - 16 : e.y - (e.kind === "hero" ? 95 : e.boss ? 130 : 80);
    const mine = this.texts.filter((t) => t.e === e), last = Array(TEXT_ROWS).fill(Infinity);
    for (const t of mine) last[t.row] = Math.min(last[t.row], t.t);
    let row = last.findIndex((a) => a > 0.2);
    if (row < 0) row = last.indexOf(Math.max(...last));
    if (mine.length >= TEXT_MAX) this.texts.splice(this.texts.indexOf(mine.reduce((a, b) => (a.t > b.t ? a : b))), 1);
    this.texts.push({ e, x: e.x + rnd(-10, 10), y: y0 - row * 16, row, s, color, big, t: 0 }); // DEMO-HUD v2: hàng số cách 16
  }

  // ngắm chiêu trên điện thoại (dienthoai.js _ngam — this.ngam = { R tầm chiêu, x, y chỗ ngắm, huy }). Anh 31/10 lần 3: bản trước (vòng nét đứt +
  // mũi tên đặc vàng) "thật sự rất khó chấp nhận" — chọn kiểu 1 "Liên Quân" trong ảnh so: vẽ trên mặt đất (trục dọc ÷ 2) vòng tầm chiêu sáng mờ dần
  // ra mép + viền mảnh, dải trắng trong mờ đậm dần về phía chỗ ngắm + đầu mũi tên; kéo vào ô Hủy: đỏ
  veNgam(ctx) {
    const ng = this.ngam, p = this.player, c = ng.huy ? "255,110,90" : "236,246,255";
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, 0.5);
    const g = ctx.createRadialGradient(0, 0, ng.R * 0.15, 0, 0, ng.R);
    g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.8, `rgba(${c},.06)`); g.addColorStop(1, `rgba(${c},.17)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, ng.R, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = `rgba(${c},.5)`; ctx.stroke();
    // dải rộng DAI từ gần chân nhân vật tới đầu mũi tên (dài DAU, rộng gấp đôi dải)
    const dx = ng.x - p.x, dy = (ng.y - p.y) * 2, L = Math.hypot(dx, dy), DAI = 26, DAU = 40;
    if (L > 30) {
      ctx.rotate(Math.atan2(dy, dx));
      const gb = ctx.createLinearGradient(0, 0, L, 0); gb.addColorStop(0, `rgba(${c},.04)`); gb.addColorStop(1, `rgba(${c},.32)`);
      if (L > DAU + 18) { ctx.fillStyle = gb; ctx.fillRect(18, -DAI / 2, L - DAU - 18, DAI); }
      ctx.beginPath(); ctx.moveTo(L - DAU, -DAI); ctx.lineTo(L, 0); ctx.lineTo(L - DAU, DAI); ctx.lineTo(L - DAU + 12, 0); ctx.closePath();
      ctx.fillStyle = `rgba(${c},.55)`; ctx.fill();
    }
    ctx.restore();
  }
  // ---------- vẽ ----------
  draw(ctx, cam, vw, vh) {
    this._soKhung = (this._soKhung || 0) + 1; // CHAN1: so khung ve — dau cho cache theo khung (A1/A2/A5)
    const P = this.P, map = this.map;
    // GOP-3B: ảnh chụp núm đọc 1 lần đầu khung (main.js đã gán world._tnSnap từ
    // TN.anhChup() sau simulate, trước draw — §5.2: bậc đổi giữa chừng chỉ có hiệu
    // lực từ khung sau). Không có snapshot thì dùng B0 (không lược).
    const _snap = this._tnSnap || TN_SNAP_B0;
    // FIXES/K1b (muc 3, lam that): ngan sach ve lai silhouette/khung theo bac +
    // dem luot bi doi sang khung sau (cho hangDoiRong o main.js doc).
    this._tnK1bCon = (typeof _snap.K1b === "number" ? _snap.K1b : 8);
    this._tnK1bDoiSo = 0;
    if (P.jx && P.jx.beginFrame) P.jx.beginFrame(ctx, _snap.K1a); // CHAN2 + K1a: ngân sách nướng pose/khung theo bậc
    if (P.vc && P.vc.datNganSach) P.vc.datNganSach(_snap.K4); // GOP-3B/K4: ngân sách giải mã khung SPR mới/khung vẽ
    // nền: chỉ phần ảnh trong khung nhìn (1 ảnh, hoặc ô ảnh của bản đồ dựng nguyên từ client)
    // đo giật (anh 06/11 Tống Kim — Công cụ thử → Tống Kim "Đo giật", chỉ máy mình): ẩn tạm từng loại hình để biết loại nào làm card đồ họa nặng
    const AN = this.anVe || {};
    // Độ mượt đợt 2 (H1): nền đã phủ kín khung nhìn (map.bgKin) thì lớp nền tối tô trước đó bị đè kín hoàn toàn — khỏi tô toàn màn hình
    // mỗi khung; nền chưa phủ kín / đang ẩn nền (AN.nen) thì vẫn tô như cũ để không lộ khung hình trước.
    if (AN.nen || typeof map.bgKin !== "function" || !map.bgKin(cam, vw, vh)) { ctx.fillStyle = "#0b0d0e"; ctx.fillRect(0, 0, vw, vh); }
    if (!AN.nen) map.drawBg(ctx, cam, vw, vh);
    ctx.save(); ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    if (this.dev.grid) this.drawGrid(ctx, cam, vw, vh);
    // vòng chọn mục tiêu
    const tg = this.player.target;
    if (tg && tg.alive) { ctx.strokeStyle = "rgba(255,90,70,.85)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(tg.x, tg.y, tg.radius + 8, (tg.radius + 8) / 2, 0, 0, Math.PI * 2); ctx.stroke(); }
    if (this.ngam) this.veNgam(ctx); // ngắm chiêu trên điện thoại
    // chỗ vừa bấm đất (main.js — anh 26/10: vòng xanh nằm mãi ở điểm đến "hơi xấu"): 1 vòng sóng vàng nhạt loang ra rồi tắt trong
    // CLICK_FX giây; giữ chuột chạy theo con trỏ thì chỉ hiện ở cái bấm đầu
    const cf = this.clickFx, ct = cf && (this.time - cf.at) / CLICK_FX;
    if (ct >= 0 && ct < 1) {
      const r = 5 + 11 * Math.sqrt(ct);
      ctx.strokeStyle = `rgba(255,232,160,${(0.85 * (1 - ct)).toFixed(3)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(cf.x, cf.y, r, r / 2, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // vật rơi nằm trên mặt đất: vẽ trước mọi thân (tên vẽ cùng tên người / quái)
    const inView = (e) => e.x > cam.x - 200 && e.x < cam.x + vw + 200 && e.y > cam.y - 60 && e.y < cam.y + vh + 250;
    const drops = this._bufDrops || (this._bufDrops = []); drops.length = 0;
    for (const d of this.drops) if (!d.picked && inView(d)) drops.push(d);
    for (const d of drops) d.top = this.P.roi.draw(ctx, d.id, d.t, d.x, d.y);
    // ẩn bớt người chơi khác + phân thân của họ (nguoiHien) / sạp hàng — NPC trông sạp (anSap) — Trợ Thủ → Khác → Hiển thị (anh 11/11 "về Tân Thủ
    // Thôn lag quá"): không vẽ thân, tên, vòng sáng của người đang ẩn
    const chon = this.chonHien(), anSap = !!this.P.settings.anSap;
    // CHAN1: bo dem tai su dung cho danh sach ve — khong cap phat mang moi moi khung; thu tu + dieu kien loc giu nguyen nhu cu.
    const list = this._bufList || (this._bufList = []); list.length = 0;
    const _nhanList = (e) => { if (!e.tkn && !(e.tkb && !e.alive && e.deadT > 2.5) && !(AN.bot && e.tkb && !e.tkq) && !(AN.quan && e.tkq) && e.x > cam.x - 200 && e.x < cam.x + vw + 200 && e.y > cam.y - 60 && e.y < cam.y + vh + 250) list.push(e); };
    for (const e of this.mobs) if (!chon || chon.objs.has(e)) _nhanList(e);
    for (const e of this.dongMinh) if (!chon || chon.objs.has(e)) _nhanList(e);
    for (const e of this.npcs) if (!anSap || !e.sap) _nhanList(e);
    for (const e of this.others.values()) if ((!chon || chon.objs.has(e)) && (!e.an || this.thayAn(e))) _nhanList(e);
    for (const e of this.ptKhac.values()) if (!chon || chon.objs.has(e)) _nhanList(e);
    for (const e of this.phanThan) _nhanList(e);
    _nhanList(this.player);
    list.sort((a, b) => a.y - b.y);
    // Giảm nhẹ vòng sáng khi đông người 30/11/2026 (H4b, Huy duyệt 08:38 "giảm nhẹ, không tắt hẳn"): hệ số mờ theo số thực thể trên màn hình — ≤ 40: đủ sáng (1,0); ≥ 120: còn 0,55 (vẫn thấy rõ). _veVongSen / _veLopSang nhân hệ số này vào alpha.
    const _md = list.length;
    this._veN = _md; // counter chặng A: số thực thể đưa vào vẽ (đọc qua demTran)
    // P4: sàn hệ số mờ theo mức chất lượng (0: 0,55; 1: 0,45; 2: 0,35). Ngưỡng mật độ 40/120 không đổi.
    this._matDoK = _md <= 40 ? 1 : _md >= 120 ? (this.mucChatLuong === 2 ? 0.35 : this.mucChatLuong === 1 ? 0.45 : 0.55) : 1 - ((_md - 40) / 80) * (1 - (this.mucChatLuong === 2 ? 0.35 : this.mucChatLuong === 1 ? 0.45 : 0.55));
    // FIXES (muc 1): khong con cam bien bac rieng o day — ThichNghi do o main.js.
    // Chi giu _fpsDo (do EMA khoang cach giua cac draw) vi drill doc no; no
    // khong quyet bac, khong doi _matDoK, khong doi hinh.
    const _nowMs = (typeof performance !== "undefined" ? performance.now() : 0);
    if (this._tnTruoc == null) { this._tnTruoc = 0; this._tnFpsDt = 0; }
    if (this._tnTruoc) { const _dt = _nowMs - this._tnTruoc; if (_dt > 0 && _dt < 250) this._tnFpsDt = this._tnFpsDt ? this._tnFpsDt * 0.9 + _dt * 0.1 : _dt; }
    this._tnTruoc = _nowMs;
    this._fpsDo = this._tnFpsDt ? 1000 / this._tnFpsDt : 60;
    // CHAN1-A1: tang tinh 1 lan cho moi thuc the trong khung nhin; cac diem goi trong duong ve doc lai qua _tangVeCua.
    for (const e of list) { e._tangVe = this._tangXa(e); e._tangKhung = this._soKhung; }
    // bóng tự vẽ cho quái mà hình client không vẽ sẵn bóng (npc.json types[k].shadow) — anh duyệt 23/10; tắt được trong Tùy chỉnh.
    // Vẽ trước mọi thân: bóng nằm trên mặt đất, không đè lên con khác.
    if (this.P.settings.mobShadow) for (const e of list) if (e.kind === "mob" && (!e.tkb || e.tkq) && !(this.P.npc.type(e.type) || {}).shadow) this.P.npc.drawShadow(ctx, e.type, this.mobDrawOpt(e)); // quân NPC Tống Kim (tkq): bóng như quái
    // NPC: bóng như quái (cùng cài đặt Bóng quái)
    if (this.P.settings.mobShadow) for (const e of list) if (e.kind === "npc" && !e.obj && !(this.P.npc.type(e.type) || {}).shadow) this.P.npc.drawShadow(ctx, e.type, { act: "stand1", dir: e.dir, t: e.t, x: e.x, y: e.y });
    // vùng Vô Hình Độc cố định của siêu boss (vocong.js vcVeVungDoc — anh 18/11): sát đất, trước mọi thân
    if (this.P.vc) for (const e of list) if (e.vongRai > 0) this.vcVeVungDoc(ctx, e);
    // thân người / quái xen với vật của lớp che (bản đồ dựng nguyên từ client): vật xếp theo chân vật; trước mỗi vật vẽ những ai đứng
    // sau nó (vật che lên họ), còn lại vẽ sau cùng. Tên + thanh máu vẽ sau hết để nhà / cây không che mất (như client).
    // hình trạng thái của võ công (bùa, vòng sáng, bùa hại): dưới chân + khung "sau lưng" của hình trên thân vẽ trước thân, còn lại sau thân
    const vc = !!this.P.vc, body = (e) => {
      // bóng mềm dưới chân (MAP_DEP): người chơi / người khác luôn vẽ (động tác đứng của sprite không có bóng sẵn);
      // quái / NPC chỉ vẽ khi cài đặt Bóng quái đang tắt và hình đó không có bóng sẵn — tránh chồng 2 bóng.
      const depB = depCua(this);
      if (depB && depB.bong && e.act !== "jump") {
        const coBongSan = (e.kind === "mob" || (e.kind === "npc" && !e.obj)) && ((this.P.npc.type(e.type) || {}).shadow || this.P.settings.mobShadow);
        if (!coBongSan) {
          const r = e.radius || 26, S = bongVe();
          ctx.globalAlpha = 0.55;
          ctx.drawImage(S, e.x - r, e.y - r * 0.45, r * 2, r * 0.9);
          ctx.globalAlpha = 1;
        }
      }
      const _xa2 = this._tangVeCua(e) >= 2; // 13/12/2026 đông bot: tầng xa bỏ vòng trạng thái/lớp sáng phụ, giữ thân + tên + máu (mục tiêu/đang đánh mình luôn tầng 0)
      if (vc && !_xa2 && (e.kind === "hero" || e.kind === "mob" || e.kind === "other")) this.vcDrawStates(ctx, e, true); // other: vòng sáng người khác đang bật (e.vs)
      if (e.kind === "hero" || e.kind === "other" || (e.tkb && !e.tkq)) this.drawHeroBody(ctx, e); else if (e.kind === "npc") this.drawNpcBody(ctx, e); else this.drawMobBody(ctx, e); // bot Tống Kim: vẽ như người; quân NPC (tkq): như quái
      if (vc && !_xa2 && (e.kind === "hero" || e.kind === "mob" || e.kind === "other")) this.vcDrawStates(ctx, e, false);
    };
    const objs = !AN.vat && map.objectsIn ? map.objectsIn(cam, vw, vh) : [];
    if (objs.length) {
      const left = this._bufLeft || (this._bufLeft = new Set()); left.clear(); for (const e of list) left.add(e);
      for (const o of objs) {
        for (const e of list) if (left.has(e) && map.behind(e, o)) { body(e); left.delete(e); }
        map.drawObj(ctx, o);
      }
      for (const e of list) if (left.has(e)) body(e);
    } else for (const e of list) body(e);
    if (vc && !AN.fx) this.vcDraw(ctx, cam, vw, vh); // 7-hieu-ung-chieu: dua khung nhin cho tkFxBo chi dem hinh trong man hinh
    if (!this.hero.auto || this.hero.auto.hien.tenVat) for (const d of drops) if (d.top != null) this.label(ctx, d.x, d.top - 4, d.name, d.color);
    if (!AN.ten) for (const e of list) if (nhanThay(e, cam, vw, vh)) e.kind === "hero" || e.kind === "other" || (e.tkb && !e.tkq) ? this.drawHeroLabel(ctx, e) : e.kind === "npc" ? this.drawNpcLabel(ctx, e) : this.drawMobLabel(ctx, e);
    if (this.chiDan) this.veChiDan(ctx, this.chiDan); // chỉ đường tân thủ (tanthu.js)
    if (this.veThem) this.veThem(ctx, jxText); // lớp vẽ thêm của hoạt động trên cảnh (đua ngựa — duangua.js veDem: đồng hồ đếm ngược trên 2 cổng Hậu doanh, anh 16/11)
    // Luật khung hình (Huy 20:01 30/11/2026): đạn bay / hiệu ứng trúng ngoài khung hình thì không vẽ (đạn vẫn bay, hiệu ứng vẫn chạy — chỉ bớt lệnh vẽ). Dùng chung biên inView của draw().
    for (const s of this.shots) if (inView(s)) this.P.fx.drawFly(ctx, s.id, s.dx, s.dy, s.t, s.x, s.y);
    for (const f of this.fxs) if (inView(f.e) && !(_md > 80 && f.e !== this.player && this._tangVeCua(f.e) >= 2)) this.P.fx.draw(ctx, f.id, f.t, f.e.x, f.e.y); // 13/12/2026 trần FX đông bot: bỏ hiệu ứng trúng của thực thể tầng xa, đạn bay giữ nguyên
    // bụi dưới chân (MAP_DEP): cụm nở to dần, bay lên nhẹ, mờ dần trong 0,8 giây
    if (this._bui.length && (this.mucChatLuong | 0) < 2) { // P4: mức 2 bỏ bụi dưới chân
      const S = buiVe();
      for (const b of this._bui) {
        const k = b.t / 0.8, r = b.r * (1 + k * 1.6);
        ctx.globalAlpha = 0.45 * (1 - k);
        ctx.drawImage(S, b.x - r, b.y - r * 0.6 - k * 12, r * 2, r * 1.2);
      }
      ctx.globalAlpha = 1;
    }
    // chữ
    ctx.textAlign = "center"; ctx.lineJoin = "round";
    for (const t of this.texts) {
      if (!inView(t)) continue; // luật khung hình: số dame ngoài khung hình thì không vẽ
      ctx.globalAlpha = Math.min(1, 1.6 - t.t * 1.4);
      jxText(ctx, t.s, t.x, t.y, t.color, t.big ? 18 : 13); // DEMO-HUD v2: số dame gần cỡ gốc (thường 13, bạo kích 18)
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // sương mỏng trôi phủ trên cảnh (MAP_DEP, tọa độ màn hình): 2 lớp ngược chiều, rất mờ, tấm vẽ sẵn lát kín khung nhìn
    const depS = depCua(this);
    if (depS && depS.suong) {
      const S = suongVe(), t = this.time, W = 1024, H = 512;
      for (const [sp, a, oy] of [[14, depS.suong, 0], [-8, depS.suong * 0.6, 256]]) {
        ctx.globalAlpha = a;
        const ox = -(((t * sp) % W + W) % W);
        for (let x = ox; x < vw; x += W) for (let y = oy - H; y < vh; y += H) ctx.drawImage(S, x, y, W, H);
      }
      ctx.globalAlpha = 1;
    }
  }

  // công cụ thử: ô bị chặn (đỏ) trong khung nhìn + đường đi của nhân vật (xanh lá) và quái đang đuổi / về chỗ (cam)
  drawGrid(ctx, cam, vw, vh) {
    const M = this.map;
    if (M.grid) {
      const x0 = Math.max(0, Math.floor(cam.x / M.cw)), y0 = Math.max(0, Math.floor(cam.y / M.ch));
      const x1 = Math.min(M.gw - 1, Math.floor((cam.x + vw) / M.cw)), y1 = Math.min(M.gh - 1, Math.floor((cam.y + vh) / M.ch));
      ctx.fillStyle = "rgba(255,40,40,.28)";
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!M.grid[y * M.gw + x]) ctx.fillRect(x * M.cw, y * M.ch, M.cw, M.ch);
    }
    const line = (e, path, color) => {
      if (!path || !path.length) return;
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(e.x, e.y);
      for (const [x, y] of path) ctx.lineTo(x, y);
      ctx.stroke();
    };
    for (const m of this.mobs) if (m.alive) line(m, m.path, "rgba(255,170,60,.8)");
    line(this.player, this.player.path, "rgba(120,255,120,.95)");
  }

  // Hiệu ứng chuyển sinh — VÒNG RỒNG LAM (Huy chốt mẫu 15:52 ngày 27/11/2026, lệnh 15:53 "10 kiểu 1→10 cánh",
  // "xoay tròn nhẹ nhàng"): vòng pháp trận dưới chân; số cánh = số lần chuyển sinh (1–10). Thuần mỹ phẩm, 0 chỉ số.
  // Vẽ bằng đường canvas (không thêm file art): cánh pointed gradient lam đậm, viền bạc, mỗi cánh 1 nét rồng nhỏ
  // khắc bạc đơn giản; vòng nụ sen nhỏ màu lam ngọc ở trong; viền tròn mảnh + chấm ngọc sáng ĐỨNG YÊN; giữa trống
  // (nhân vật đứng). Cánh + nụ xoay chậm đều 1 vòng/30 giây. Vẽ trước thân như vòng sáng mỹ phẩm.
  // Lớp cánh: mỗi kiểu 1 HÌNH CÁNH khác nhau (Huy đính chính 29/11/2026: khác hình dáng, không chỉ khác màu —
  // nhìn là phân biệt ngay cả khi cùng màu). dang = hình cánh; số cánh = số lần chuyển sinh n. Vẽ 1 cánh hướng -y (ra ngoài).
  // Giảm nhẹ lag 29/11/2026: cánh vẽ 1 lần vào sprite cache theo (mẫu, kiểu màu, cỡ);
  // mỗi khung chỉ còn 1 drawImage thay cho 1 gradient + nhiều đường bezier. Cánh "lua"
  // nhấp nháy theo thời gian nên vẫn vẽ trực tiếp như cũ. Hình/màu/cỡ cánh không đổi.
  _veCanhVong(ctx, dang, K, L, W, t, i) {
    if (dang === "lua") {
      // Độ mượt 30/11/2026 (P3): cánh lửa nhấp nháy theo sin(t*6 + i*1.7) — lượng tử hóa thành 8 pha, mỗi pha 1 sprite như các dạng cánh khác
      // (bước pha 0,13 giây, dài cánh lệch tối đa ~1,1 px so với vẽ liên tục — mắt thường không phân biệt). Hình/màu/cỡ không đổi.
      const PHA = 8, BUOC = (Math.PI * 2) / PHA, goc = ((t * 6 + i * 1.7) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), ph = Math.floor(goc / BUOC);
      const sp = this._canhVongSprite("lua|" + ph, K, L, W, (ph + 0.5) * BUOC / 6);
      if (sp) { ctx.drawImage(sp.cv, -sp.hw, -sp.hh); return; }
    } else {
      const sp = this._canhVongSprite(dang, K, L, W);
      if (sp) { ctx.drawImage(sp.cv, -sp.hw, -sp.hh); return; }
    }
    this._veCanhVongThan(ctx, dang, K, L, W, t, i);
  }
  _canhVongSprite(dang, K, L, W, tVe = 0) {
    if (typeof document === "undefined") return null;
    const cache = K._vongCanh || (K._vongCanh = new Map());
    const key = dang + "|" + L + "|" + W;
    let sp = cache.get(key);
    if (sp) return sp;
    const PAD = 4, cw = Math.ceil(W) + PAD * 2, ch = Math.ceil(L) + PAD * 2;
    const cv = document.createElement("canvas"); cv.width = cw; cv.height = ch;
    const c = cv.getContext("2d");
    c.translate(cw / 2, ch / 2);
    this._veCanhVongThan(c, dang.split("|")[0], K, L, W, tVe, 0);
    sp = { cv, hw: cw / 2, hh: ch / 2 };
    cache.set(key, sp);
    return sp;
  }
  _veCanhVongThan(ctx, dang, K, L, W, t, i) {
    const g = ctx.createLinearGradient(0, L / 2, 0, -L / 2);
    g.addColorStop(0, K.canh[0]); g.addColorStop(0.45, K.canh[1]); g.addColorStop(1, K.canh[2]);
    const fillStroke = () => { ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = K.vien; ctx.lineWidth = 1.2; ctx.stroke(); };
    const gan = () => { ctx.beginPath(); ctx.moveTo(0, L / 2 - 3); ctx.lineTo(0, -L / 2 + 4); ctx.strokeStyle = K.gan; ctx.lineWidth = 0.8; ctx.stroke(); };
    switch (dang) {
      case "sen": { // Lân: cánh sen — bầu vai tròn, chóp nhọn, gân giữa + 2 gân bên cong
        ctx.beginPath();
        ctx.moveTo(0, -L / 2);
        ctx.bezierCurveTo(W / 2, -L / 5, W / 2, L / 5, 0, L / 2);
        ctx.bezierCurveTo(-W / 2, L / 5, -W / 2, -L / 5, 0, -L / 2);
        fillStroke(); gan();
        ctx.strokeStyle = K.khac; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, L / 2 - 4); ctx.quadraticCurveTo(-W / 3, 0, -2, -L / 2 + 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, L / 2 - 4); ctx.quadraticCurveTo(W / 3, 0, 2, -L / 2 + 5); ctx.stroke();
        break;
      }
      case "la": { // Quy: lá — rộng, tròn, gân giữa + 3 cặp gân chéo
        ctx.beginPath();
        ctx.moveTo(0, -L / 2 + 1);
        ctx.bezierCurveTo(W * 0.62, -L / 6, W * 0.58, L / 4, 0, L / 2);
        ctx.bezierCurveTo(-W * 0.58, L / 4, -W * 0.62, -L / 6, 0, -L / 2 + 1);
        fillStroke();
        ctx.strokeStyle = K.gan; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(0, L / 2 - 2); ctx.lineTo(0, -L / 2 + 3); ctx.stroke();
        ctx.strokeStyle = K.khac; ctx.lineWidth = 0.8;
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
          const y = L / 2 - 6 - k * 6;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s * W * 0.42, y - 3.5); ctx.stroke();
        }
        break;
      }
      case "longvu": { // Phụng: lông vũ — hẹp, dài, trục cong, tia lông xòe 2 bên
        ctx.beginPath();
        ctx.moveTo(0, -L / 2);
        ctx.quadraticCurveTo(W * 0.32, -L / 6, W * 0.18, L / 5);
        ctx.quadraticCurveTo(W * 0.1, L / 2.4, 0, L / 2);
        ctx.quadraticCurveTo(-W * 0.28, L / 5, -W * 0.3, -L / 6);
        ctx.quadraticCurveTo(-W * 0.22, -L / 3, 0, -L / 2);
        fillStroke();
        ctx.strokeStyle = K.gan; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(0, L / 2 - 2); ctx.quadraticCurveTo(2, 0, 0, -L / 2 + 3); ctx.stroke();
        ctx.strokeStyle = K.khac; ctx.lineWidth = 0.8;
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
          const y = L / 2 - 5 - k * 5.5;
          ctx.beginPath(); ctx.moveTo(s * 0.5, y); ctx.lineTo(s * W * 0.5, y - 4); ctx.stroke();
        }
        break;
      }
      case "lua": { // Hỏa: ngọn lửa — giọt lửa nghiêng, chóp uốn sang một bên, lửa con bên trong, nhấp nháy theo thời gian
        const f = 0.92 + 0.1 * Math.sin(t * 6 + i * 1.7), L2 = L * f, xoff = 3;
        ctx.beginPath();
        ctx.moveTo(xoff, -L2 / 2);
        ctx.bezierCurveTo(W / 2 + 1, -L2 / 6, W / 2.4, L2 / 4, 0, L2 / 2);
        ctx.bezierCurveTo(-W / 2.4, L2 / 4, -W / 2 - 1, -L2 / 8, xoff, -L2 / 2);
        fillStroke();
        ctx.fillStyle = K.nu[0]; // lửa con
        ctx.beginPath();
        ctx.moveTo(xoff * 0.4, -L2 / 2 + 6);
        ctx.bezierCurveTo(W / 4, -L2 / 8, W / 5, L2 / 4, 0, L2 / 2 - 3);
        ctx.bezierCurveTo(-W / 5, L2 / 4, -W / 4, -L2 / 10, xoff * 0.4, -L2 / 2 + 6);
        ctx.fill();
        break;
      }
      case "kiem": { // Dương: lưỡi kiếm — thẳng, nhọn, sống kiếm giữa, chắn ngang ở gốc, chuôi tròn
        ctx.beginPath();
        ctx.moveTo(0, -L / 2);
        ctx.lineTo(W * 0.3, L / 2 - 5);
        ctx.lineTo(-W * 0.3, L / 2 - 5);
        ctx.closePath();
        fillStroke();
        ctx.strokeStyle = K.gan; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(0, -L / 2 + 3); ctx.lineTo(0, L / 2 - 6); ctx.stroke();
        ctx.strokeStyle = K.vien; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-W / 2, L / 2 - 5); ctx.lineTo(W / 2, L / 2 - 5); ctx.stroke();
        ctx.fillStyle = K.khacDiem;
        ctx.beginPath(); ctx.arc(0, L / 2 - 1.5, 1.4, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "sao": { // Chanh: sao 4 cánh — cánh lõm, nhọn 4 đầu, chấm sáng giữa
        const R1 = L / 2, R2 = W * 0.32;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2 - Math.PI / 2, ax = Math.cos(a), ay = Math.sin(a);
          const na = a + Math.PI / 2, nx = Math.cos(na), ny = Math.sin(na);
          if (!k) ctx.moveTo(ax * R1, ay * R1);
          ctx.quadraticCurveTo(ax * R2 * 1.6, ay * R2 * 1.6, nx * R2, ny * R2);
          ctx.quadraticCurveTo(nx * R2 * 1.6, ny * R2 * 1.6, nx * R1, ny * R1);
        }
        ctx.closePath();
        fillStroke();
        ctx.fillStyle = K.khacDiem;
        ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "song": { // Ngọc: sóng — lưỡi liềm cong, bọt sóng ở chóp
        ctx.beginPath();
        ctx.moveTo(2.5, -L / 2);
        ctx.bezierCurveTo(-W / 2 - 1, -L / 6, -W / 2, L / 4, 0, L / 2);
        ctx.bezierCurveTo(-W / 6, L / 5, -W / 6, -L / 5, 2.5, -L / 2);
        fillStroke();
        ctx.strokeStyle = K.gan; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(1, -L / 2 + 4); ctx.quadraticCurveTo(-W / 4, 0, -0.5, L / 2 - 4); ctx.stroke();
        ctx.fillStyle = K.khacDiem;
        ctx.beginPath(); ctx.arc(2.5, -L / 2 + 1.5, 1.1, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "tinh": { // Tím: mảnh tinh thể — lục giác hẹp, đường nứt tinh thể, điểm lấp lánh
        ctx.beginPath();
        ctx.moveTo(0, -L / 2);
        ctx.lineTo(W * 0.32, -L / 6);
        ctx.lineTo(W * 0.26, L / 2 - 2);
        ctx.lineTo(-W * 0.26, L / 2 - 2);
        ctx.lineTo(-W * 0.32, -L / 6);
        ctx.closePath();
        fillStroke();
        ctx.strokeStyle = K.khac; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(0, -L / 2 + 2); ctx.lineTo(W * 0.26, L / 2 - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -L / 2 + 2); ctx.lineTo(-W * 0.26, L / 2 - 2); ctx.stroke();
        ctx.fillStyle = K.khacDiem;
        ctx.beginPath(); ctx.arc(0, -L / 6, 1.2, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "tuyet": { // Ngân: cành tuyết — thân giữa + 3 cặp nhánh chéo + chấm kim cương ở chóp (vẽ nét, không tô)
        ctx.strokeStyle = K.canh[1]; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, L / 2); ctx.lineTo(0, -L / 2 + 2); ctx.stroke();
        ctx.lineWidth = 1.4;
        for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
          const y = L / 2 - 5 - k * 6.5;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s * W * 0.5, y - 5); ctx.stroke();
        }
        ctx.strokeStyle = K.vien; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(0, L / 2); ctx.lineTo(0, -L / 2 + 2); ctx.stroke();
        ctx.fillStyle = K.khacDiem;
        ctx.beginPath(); ctx.moveTo(0, -L / 2 - 1); ctx.lineTo(1.6, -L / 2 + 1.5); ctx.lineTo(0, -L / 2 + 4); ctx.lineTo(-1.6, -L / 2 + 1.5); ctx.closePath(); ctx.fill();
        break;
      }
      default: { // vay — Long: vảy rồng — cánh nhọn + 3 vảy xếp chồng + chấm đầu rồng
        ctx.beginPath();
        ctx.moveTo(0, -L / 2);
        ctx.bezierCurveTo(W / 2, -L / 5, W / 2, L / 5, 0, L / 2);
        ctx.bezierCurveTo(-W / 2, L / 5, -W / 2, -L / 5, 0, -L / 2);
        fillStroke(); gan();
        ctx.strokeStyle = K.khac; ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          const y = -6 + k * 6;
          ctx.beginPath(); ctx.arc(0, y, 4.6, 0.35, Math.PI - 0.35); ctx.stroke();
        }
        ctx.fillStyle = K.khacDiem;
        ctx.beginPath(); ctx.arc(0, -L / 2 + 4, 1.1, 0, Math.PI * 2); ctx.fill();
        break;
      }
    }
  }
  _veVongSen(ctx, p, other, kcZ) {
    const n = Math.max(0, Math.min(10, other ? (p.rb | 0) : (this.hero ? (this.hero.reborn | 0) : 0)));
    if (!n) return;
    const K = VONG_KIEU[other ? p.vongKieu : (this.hero && this.hero.vongKieu)] || VONG_KIEU.long;
    const x = p.x, y = p.y - kcZ;
    // Giảm nhẹ lag 29/11/2026 — người khác/bot: ghép sẵn cả vòng vào canvas riêng,
    // vẽ lại cách khung (luân phiên theo thực thể, P2: 1/3 khung), khung còn lại vẽ lại ảnh cũ tại vị trí mới:
    // vòng xoay chậm (1 vòng/30 giây) nên mắt thường không thấy khựng, không nhấp nháy, không mất vòng.
    if (other && typeof document !== "undefined") {
      let vc = p._vongCv;
      if (!vc || vc.K !== K || vc.n !== n) {
        const cv = document.createElement("canvas"); cv.width = 124; cv.height = 78;
        vc = p._vongCv = { cv, K, n, dem: (this._vongDem = (this._vongDem || 0) + 1) % 3 };
      }
      // Độ mượt 30/11/2026 (P2): vẽ lại 1/3 khung thay vì 1/2 — vòng xoay 1 vòng/30 giây nên bước xoay chỉ từ 0,8° lên 1,2° mỗi lần vẽ lại, mắt thường không phân biệt; luân phiên lệch nhau theo thực thể như cũ.
      // LOD Phần B1 + chất lượng P4: bước vẽ lại vòng = max(bước theo tầng xa, bước theo mức chất lượng).
      // Tầng: 0→3, 1→4, 2→6. Mức: 0→3, 1→5, 2→6. Bộ đếm %12 để mọi bước đều chia hết, giữ lệch pha theo thực thể.
      const _tangVong = this._tangXa(p);
      const _buocVong = Math.max(_tangVong === 2 ? 6 : _tangVong === 1 ? 4 : 3, this.mucChatLuong === 2 ? 6 : this.mucChatLuong === 1 ? 5 : 3);
      vc.dem = (vc.dem + 1) % 12;
      if (vc.dem % _buocVong === 0) {
        // Độ mượt đợt 2 (H3): lần vẽ lại vòng chỉ phụ thuộc (K, n, this.time) — mọi thực thể cùng kiểu vòng / số cánh vẽ lại trong
        // cùng khung đều ra đúng 1 ảnh; vẽ 1 lần vào ảnh chia sẻ rồi dán sang từng canvas vòng, thay vì vẽ lại ~40 thao tác đường / cánh
        // cho mỗi thực thể. Ảnh dán là bản sao điểm-ảnh của đúng lần vẽ trực tiếp (cùng hàm, cùng góc xoay, cùng alpha 0.92, dán 1:1
        // không phóng) nên hình trên màn hình không đổi; ảnh chia sẻ chỉ sống trong khung hiện tại (đổi khung là xóa).
        const c = vc.cv.getContext("2d");
        const sh = K._vongChia || (K._vongChia = { t: -1, m: new Map() });
        if (sh.t !== this.time) { sh.t = this.time; sh.m.clear(); }
        const khoaChia = n + "|" + (this.time * (Math.PI * 2 / 30));
        let anhChia = sh.m.get(khoaChia);
        if (!anhChia && sh.m.size < 8) {
          const cv2 = document.createElement("canvas"); cv2.width = 124; cv2.height = 78;
          const c2 = cv2.getContext("2d");
          c2.save(); c2.clearRect(0, 0, 124, 78); c2.translate(62, 39); c2.globalAlpha = 0.92;
          this._veVongSenThan(c2, 0, 0, other, K, n);
          c2.restore();
          anhChia = cv2; sh.m.set(khoaChia, cv2);
        }
        c.save(); c.clearRect(0, 0, 124, 78);
        if (anhChia) c.drawImage(anhChia, 0, 0);
        else { c.translate(62, 39); c.globalAlpha = 0.92; this._veVongSenThan(c, 0, 0, other, K, n); }
        c.restore();
      }
      ctx.save(); ctx.globalAlpha = this._matDoK ?? 1; ctx.drawImage(vc.cv, Math.round(x - 62), Math.round(y - 39)); ctx.restore(); // H4b: ảnh vòng trong cache giữ alpha 0,92 gốc — chỉ mờ lúc dán theo mật độ, không phá cache chia sẻ
      return;
    }
    ctx.save();
    ctx.globalAlpha = 0.92 * (this._matDoK ?? 1); // H4b: giảm nhẹ theo mật độ, không tắt hẳn
    this._veVongSenThan(ctx, x, y, other, K, n);
    ctx.restore();
  }
  // Thân vòng chuyển sinh: vẽ tại (x, y), alpha ngoài 0.92 do nơi gọi đặt sẵn.
  // Lớp tĩnh lấy từ sprite cache theo K; cung năng lượng + vạch phù văn + cánh vẫn vẽ
  // trực tiếp để giữ xoay đúng thời gian, mẫu/màu/số cánh/tốc độ xoay không đổi.
  _veVongSenThan(ctx, x, y, other, K, n) {
    const rx = 56, ry = 28; // ellipse mặt đất 2:1
    const rot = this.time * (Math.PI * 2 / 30); // 1 vòng/30 giây — cánh + nền VL2 cùng xoay
    // quầng sáng mờ ở tâm (giữa trống, chỉ sáng nhẹ quanh chân)
    const sp = this._vongSenTinhSprite(K);
    if (sp) {
      ctx.drawImage(sp.cv, x - sp.cx, y - sp.cy);
    } else {
      // Không có document (Node): vẽ trực tiếp như cũ.
    ctx.fillStyle = K.quau;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    // VIỀN NGOÀI ĐỨNG YÊN: vòng mảnh đôi + 10 chấm ngọc sáng cố định
    ctx.strokeStyle = K.vong; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = K.vongMo; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 1.07, ry * 1.07, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = (i + 0.5) * Math.PI * 2 / 10;
      const gx = x + Math.cos(a) * rx * 1.07, gy = y + Math.sin(a) * ry * 1.07;
      ctx.fillStyle = K.ngoc;
      ctx.beginPath(); ctx.arc(gx, gy, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath(); ctx.arc(gx - 0.5, gy - 0.5, 0.7, 0, Math.PI * 2); ctx.fill();
    }
    // vòng trong mảnh quanh vùng trống (đứng yên)
    ctx.strokeStyle = K.vong; ctx.globalAlpha = 0.55; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.92;
    }
    // LỚP DƯỚI — nền chuyển sinh VL2 (vòng tròn ma pháp phát sáng, xoay cùng cánh; chỉ vẽ ở vành 0,44–1,0 rx, giữa trống):
    // 2 vòng đồng tâm + 3 cung năng lượng xoáy + 12 vạch phù văn nhỏ
    ctx.strokeStyle = K.nenMo; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.98, ry * 0.98, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2); ctx.stroke();
    for (let s = 0; s < 3; s++) { // cung năng lượng: mỗi cung ~70°, lệch nhau 120°, xoay theo rot
      const a0 = rot * 1 + (s * Math.PI * 2) / 3;
      ctx.strokeStyle = K.nen; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(x, y, rx * 0.9, ry * 0.9, 0, a0, a0 + 1.22); ctx.stroke();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(x, y, rx * 0.9, ry * 0.9, 0, a0, a0 + 1.22); ctx.stroke();
    }
    ctx.strokeStyle = K.nenMo; ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) { // vạch phù văn quanh vành, xoay theo rot
      const a = rot + (i * Math.PI * 2) / 12;
      const x1 = x + Math.cos(a) * rx * 0.86, y1 = y + Math.sin(a) * ry * 0.86;
      const x2 = x + Math.cos(a) * rx * 0.94, y2 = y + Math.sin(a) * ry * 0.94;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    // LỚP TRÊN — cánh + nụ: sắp theo py tăng dần (xa trước, gần sau) để cái gần đè lên cái xa
    const doi = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i * Math.PI * 2) / n;
      doi.push({ loai: 0, i, a, px: x + Math.cos(a) * rx * 0.78, py: y + Math.sin(a) * ry * 0.78 });
      doi.push({ loai: 1, i, a, px: x + Math.cos(a) * rx * 0.56, py: y + Math.sin(a) * ry * 0.56 });
    }
    doi.sort((u, v) => u.py - v.py);
    const dang = K.dang || "vay";
    for (const d of doi) {
      const huong = Math.atan2(Math.sin(d.a) * ry, Math.cos(d.a) * rx); // hướng ra ngoài trên màn hình
      ctx.save();
      ctx.translate(d.px, d.py);
      ctx.rotate(huong + Math.PI / 2);
      if (d.loai === 0) this._veCanhVong(ctx, dang, K, 30, 13, this.time, d.i); // cánh lớn: hình theo kiểu
      else { ctx.scale(0.45, 0.45); this._veCanhVong(ctx, dang, K, 30, 13, this.time, d.i); } // cánh nhỏ: cùng hình, thu nhỏ
      ctx.restore();
    }
  }
  // Sprite lớp tĩnh của vòng chuyển sinh theo K (quầng tâm, viền, ngọc, vòng trong; 2 vòng
  // đồng tâm vẫn vẽ trực tiếp trong thân vòng). Vẽ ở alpha 1.0 để lớp ngoài 0.92 phủ đúng 1 lần lúc blit, như bản gốc.
  _vongSenTinhSprite(K) {
    if (typeof document === "undefined") return null;
    let sp = K._vongTinh;
    if (sp) return sp;
    const rx = 56, ry = 28, cx = 63, cy = 33;
    const cv = document.createElement("canvas"); cv.width = cx * 2; cv.height = cy * 2;
    const ctx = cv.getContext("2d");
    ctx.translate(cx, cy);
    const x = 0, y = 0;
    ctx.fillStyle = K.quau;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2); ctx.fill();
    // VIỀN NGOÀI ĐỨNG YÊN: vòng mảnh đôi + 10 chấm ngọc sáng cố định
    ctx.strokeStyle = K.vong; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = K.vongMo; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 1.07, ry * 1.07, 0, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 10; i++) {
      const a = (i + 0.5) * Math.PI * 2 / 10;
      const gx = x + Math.cos(a) * rx * 1.07, gy = y + Math.sin(a) * ry * 1.07;
      ctx.fillStyle = K.ngoc;
      ctx.beginPath(); ctx.arc(gx, gy, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.beginPath(); ctx.arc(gx - 0.5, gy - 0.5, 0.7, 0, Math.PI * 2); ctx.fill();
    }
    // vòng trong mảnh quanh vùng trống (đứng yên)
    ctx.strokeStyle = K.vong; ctx.globalAlpha = 0.55; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.44, ry * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    sp = K._vongTinh = { cv, cx, cy };
    return sp;
  }
  // Mỹ phẩm P4 — vòng sáng thường trực dưới chân (vẽ TRƯỚC thân: nhãn tên vẽ sau nên không bị đè).
  // t lặp theo tocDo của món; fx chưa tải xong / chưa có dữ liệu thì không vẽ gì.
  _veVongSang(ctx, p, other, kcZ) {
    const F = this.P.fx; if (!F) return;
    const def = MyPham.defVg(other ? (p.vg | 0) : (this.hero.vongSang | 0));
    if (!def || !def.fx || !F.has(def.fx)) return;
    const d = F.duration(def.fx);
    F.draw(ctx, def.fx, d > 0 ? (this.time * (def.tocDo || 1)) % d : 0, p.x, p.y - kcZ);
  }
  // Mỹ phẩm P4 — phủ sáng vũ khí TẠI NEO TAY CẦM (jx-char.js partCenter, đúng khung/hướng đang vẽ), vẽ SAU thân để thấy
  // được quanh vũ khí. Đợt 1 chỉ overlay — chưa làm vệt sáng khi chém. FxPack.draw lấy (x, y) là điểm trúng trên đất nên
  // cộng thêm độ nâng của sprite để tâm hiệu ứng trùng đúng tâm khung vũ khí.
  _veVkSang(ctx, p, other, jx, A, dir, t, duration, kcZ) {
    const F = this.P.fx; if (!F) return;
    const def = MyPham.defVk(other ? (p.vk | 0) : (this.hero.vkSang | 0));
    if (!def || !def.fx || !F.has(def.fx)) return;
    const c = jx.partCenter(p.look, "rweapon", { act: A, dir, t, duration }) || { dx: 0, dy: -55 };
    const f = F.M.fx[def.fx], adj = f ? (f.cy + 10) * (F.M.scale || 0.75) : 67;
    const d = F.duration(def.fx);
    F.draw(ctx, def.fx, d > 0 ? (this.time * (def.tocDo || 1)) % d : 0, p.x + c.dx, p.y - kcZ + c.dy + adj);
  }
  // Mình: màu hệ PHÁI (Huy lệnh 23:06 01/12/2026 — mỗi hệ 1 màu, phái hệ nào mặc
  // định màu đó; KHÔNG lấy màu từ bộ đồ). CHỈ SÁNG khi đồ đang mặc KÍCH HẾT HỆ
  // THEO BẢNG NGŨ HÀNH (Huy lệnh 23:26 01/12/2026 — kichHetNguHanh).
  // Cache theo dấu hiệu đồ + phái/hệ + hệ đã chọn trên bảng (đổi đồ thì vẽ lại
  // silhouette như cũ; đổi phái thì tính lại màu). Chữ ký vẫn gồm đồ để silhouette
  // vẽ lại khi ngoại hình đổi.
  _sangTatCa() {
    const h = this.hero; if (!h) return false;
    const eq = h.equip || {};
    const nhHe = h.auto && h.auto.nh ? h.auto.nh.he : null;
    let sig = "s" + (h.series ?? "?") + "/f" + (h.fac ?? "?") + "/nh" + (nhHe ?? "?");
    for (const k of Object.keys(eq).sort()) { const it = eq[k]; sig += "|" + k + ":" + (it ? (it.s ?? "?") + "/" + ((it.d || []).length) : "-"); }
    if (sig !== this._sangSig) { this._sangSig = sig; this._sangHe = this._hePhai(h); this._sangBat = this._sangHe != null && kichHetNguHanh(h); }
    return !!this._sangBat;
  }
  // Hệ của phái theo đúng dữ liệu factions (skills.json: 0,1 Kim; 2,3 Mộc; 4,5 Thủy;
  // 6,7 Hỏa; 8,9 Thổ). Chưa vào phái thì lấy series sẵn có của nhân vật (như facOf:
  // Vô Môn Phái giữ hệ đã chọn lúc tạo nhân vật). Trả về 0–4 hoặc null.
  _hePhai(h) {
    if (!h) return null;
    const f = h.fac == null ? null : (this.P.factions || []).find((x) => x.id === +h.fac);
    const s = f ? f.series : h.series;
    return Number.isInteger(s) && s >= 0 && s <= 4 ? s : null;
  }
  // Lớp sáng bao quanh thân người (Huy lệnh 22:50 01/12/2026 — THAY quầng tròn phẳng cũ): vẽ lại ĐÚNG khung sprite đang hiện lên canvas nháp, tô toàn bộ
  // silhouette bằng MÀU HỆ PHÁI (_hePhai: phái hệ nào mặc định màu đó), rồi dán SAU thân (trước jx.draw) bằng 'lighter', 3 lượt: hào quang rộng
  // (bản mờ phóng 1,4, alpha thấp) + lớp ôm sát dáng (bản mờ cỡ thật, nhịp sáng/tối)
  // + viền nét phóng 1,1 quanh tâm thân — ánh sáng bao quanh đúng dáng người/ngựa
  // theo mọi động tác, hướng, lúc nhảy, lúc cưỡi. Người khác: cờ sg + hệ phái (sgHe)
  // máy chủ gửi (the-gioi.js nhip — hePhai). Ẩn thân
  // thì không vẽ (không lộ vị trí). Silhouette chỉ vẽ lại khi khung đổi (đứng yên thì
  // dùng lại ảnh cũ); người khác vẽ lại tối đa 1/3 khung, lệch pha theo thực thể như
  // theo thực thể như vòng sen; thực thể tầng xa (2) cũng chỉ dùng lại ảnh cũ.
  // Cho phep nuong lai lop sang — nhip dem%3 nhu cu; chi o bac B3 thi bo qua
  // 1 luot dem (nuong lai 1/6 khung thay vi 1/3) de dan viec khi may rat yeu. Lan dau
  // (!st.sig) va muc cu bi duoi khoi pool (mucCuMat) luon nuong ngay, khong theo ngan sach.
  // Ngan sach K1b (FIXES muc 3) ap them trong _veLopSang, tren cua cho nay.
  _choVeLai(st) {
    if (st.dem !== 0) return false;
    // FIXES (muc 1): bac chi lay tu anh chup cua ThichNghi; khong snapshot
    // (World chay doc lap) thi bac 0 — khong con fallback may 0DELTA-4.
    if ((this._tnSnap ? this._tnSnap.bac : 0) < 3) return true;
    st._leTN = (st._leTN || 0) + 1;
    return st._leTN % 2 === 0;
  }
  _veLopSang(ctx, p, other, kcZ, hid, A, dir, tVe, dur) {
    if (hid || !p.look || typeof document === "undefined") return;
    let he = null;
    if (!other) { if (!this._sangTatCa()) return; he = this._sangHe; }
    else { if (!p.sg) return; he = p.sgHe; }
    if (!Number.isInteger(he) || he < 0 || he > 4) he = 0;
    // GOP-3B/H8 (Huy duyệt 18:35 02/12/2026): bậc 2–3 ẩn lớp sáng của thực thể xa
    // (B2: tầng >= 2; B3: tầng >= 1). Mình luôn tầng 0 nên không bao giờ bị ẩn.
    // Bỏ qua TRƯỚC khi đụng pool: thực thể xa không tốn cả lượt nướng lẫn 3 lượt
    // dán lighter. Không có snapshot thì không lược (B0/B1 giữ pixel tuyệt đối).
    const _h8 = this._tnSnap && this._tnSnap.H8;
    if (_h8 && _h8.glowTu != null && this._tangVeCua(p) >= _h8.glowTu) return;
    // CHAN1-A3: silhouette chia se theo khoa (sig + he + duration) — pool cap World, tran 64 muc, duoi FIFO.
    // Nhip ve lai giu nguyen luat cu (dau hieu doi + luot dem%3 + tang < 2, tru lan dau); thuc the chi giu dau hieu + lech pha.
    // Muc cu bi duoi khoi pool thi dan muc hien tai (tuoi hon <= 1 buoc luong tu 1/6 giay) — chi o lop sang mo.
    let st = p._lopSang;
    if (!st || st.cv) st = p._lopSang = { sig: "", dem: (this._lopSangDem = (this._lopSangDem || 0) + 1) % 3 };
    const dang = (p.look.riding ? "c" : "b") + "|" + (other ? (p.lookKey || "") : (this._sangSig || "") + "|" + (this.hero.nt | 0));
    const sig = A + "|" + dir + "|" + Math.floor(tVe * 6) + "|" + dang;
    const khoa = sig + "|" + he + "|" + String(dur);
    st.dem = (st.dem + 1) % 3;
    const pool = this._lopSangPool || (this._lopSangPool = new Map());
    const mucCuMat = !!st.sig && !(st.khoa && pool.get(st.khoa)); // muc cu bi duoi khoi pool: ve lai ngay de khong mat lop sang (chi khi pool chat)
    const _muonVeLai = mucCuMat || (sig !== st.sig && (!other || this._choVeLai(st) || !st.sig) && (this._tangVeCua(p) < 2 || !st.sig));
    // FIXES/K1b (muc 3, lam that): ngan sach ve lai/khung (KNOB.K1b, FIFO theo
    // thu tu y vi draw() duyet list da sap theo y). Het ngan sach thi DOI sang
    // khung sau, dan anh cu toi da 1 khung: thuc the bi doi o khung truoc
    // (st._tnK1bDoi === khung truoc) thi EP VE ngay khung nay bat ke ngan sach;
    // lan dau (!st.sig) va muc cu mat cung ep ve — khong bao gio de trong.
    const _epVe = mucCuMat || !st.sig || st._tnK1bDoi === (this._soKhung || 0) - 1;
    let _doiK1b = false;
    if (_muonVeLai && !_epVe) {
      if ((this._tnK1bCon || 0) > 0) { this._tnK1bCon--; }
      else { _doiK1b = true; st._tnK1bDoi = this._soKhung || 0; this._tnK1bDoiSo = (this._tnK1bDoiSo || 0) + 1; }
    }
    if (_muonVeLai && !_doiK1b) {
      let muc = pool.get(khoa);
      if (!muc) {
        const cv = document.createElement("canvas"); cv.width = LS_W; cv.height = LS_H;
        const nho = document.createElement("canvas"); nho.width = LS_W / 4; nho.height = LS_H / 4;
        muc = { cv, nho, sig: "" }; pool.set(khoa, muc);
        if (pool.size > LOP_SANG_POOL_TRAN) { const kCu = pool.keys().next().value; if (kCu !== khoa) pool.delete(kCu); }
      }
      const g = muc.cv.getContext("2d");
      g.save();
      g.clearRect(0, 0, LS_W, LS_H);
      const r = this.P.jx.draw(g, p.look, { act: A, dir, t: tVe, duration: dur, x: LS_AX, y: LS_AY, alpha: 1, shadow: false, noCache: !other });
      if (r) {
        g.globalCompositeOperation = "source-in";
        g.fillStyle = VK_HE_MAU[he];
        g.fillRect(0, 0, LS_W, LS_H);
        muc.sig = sig;
        const n = muc.nho.getContext("2d");
        n.save();
        n.clearRect(0, 0, muc.nho.width, muc.nho.height);
        n.imageSmoothingEnabled = true; n.imageSmoothingQuality = "high";
        n.drawImage(muc.cv, 0, 0, muc.nho.width, muc.nho.height);
        n.restore();
      }
      g.restore();
      if (muc.sig === sig) { st.sig = sig; st.khoa = khoa; }
    }
    const muc = st.khoa && pool.get(st.khoa); // CHAN1-F2: chi dan muc cua dau hieu cuoi cua chinh thuc the; muc cu bi duoi thi cho luot ve lai (khong dan muc khoa moi som)
    if (!muc || !muc.sig) return; // chua co silhouette nao (dang cho luot ve lai): khong ve gi
    const md = this._matDoK ?? 1, cx = p.x, cy = p.y - kcZ - (LS_AY - LS_CY);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    let s = 1.4; // luot 1 — hao quang rong theo dang (ban mo phong to, alpha thap)
    ctx.globalAlpha = 0.18 * md;
    ctx.drawImage(muc.nho, cx - LS_AX * s, cy - LS_CY * s, LS_W * s, LS_H * s);
    ctx.globalAlpha = (0.55 + 0.13 * Math.sin(this.time * 2.6)) * md; // luot 2 — lop sang om sat dang: nhip sang/toi + giam nhe theo mat do (H4b)
    ctx.drawImage(muc.nho, p.x - LS_AX, p.y - kcZ - LS_AY, LS_W, LS_H);
    s = 1.1; // luot 3 — vien net om sat dang (phong to 1,1 quanh tam than)
    ctx.globalAlpha = 0.45 * md;
    ctx.drawImage(muc.cv, cx - LS_AX * s, cy - LS_CY * s, LS_W * s, LS_H * s);
    ctx.restore();
  }

  // Tầng xa chung (P1/P2): 0 gần, 1 giữa, 2 xa — độ trễ THEO TỪNG THỰC THỂ khi ra xa  // (không làm toàn cục để cả đám không đổi tầng cùng lúc). Mình / mục tiêu đang chọn /
  // thực thể đang đánh mình luôn tầng 0. Trạng thái giữ trên thực thể (p._lod/_lodLuc).
  _tangXa(e) {
    const me = this.player;
    if (!me || e === me) return 0;
    if (me.target && e === me.target) return 0;
    if (e.target === me) return 0; // đang đánh mình: không lược
    const d = ldist(me.x, me.y, e.x, e.y);
    const muon = d <= LOD_GAN ? 0 : d <= LOD_XA ? 1 : 2;
    const cu = e._lod ?? 0;
    if (muon < cu || this.time - (e._lodLuc ?? -9) >= LOD_GIU_MS) { e._lod = muon; e._lodLuc = this.time; }
    return e._lod ?? 0;
  }
  // CHAN1-A1: doc tang da tinh 1 lan trong khung ve nay; ngoai khung ve (dau khac) thi tinh moi nhu cu.
  _tangVeCua(e) {
    if (this._soKhung != null && e._tangKhung === this._soKhung) return e._tangVe;
    const t = this._tangXa(e);
    if (this._soKhung != null) { e._tangVe = t; e._tangKhung = this._soKhung; }
    return t;
  }
  // p = nhân vật mình (kind "hero") hoặc người chơi khác (kind "other": giới / thế đánh do máy chủ báo)
  drawHeroBody(ctx, p) {
    const jx = this.P.jx, other = p.kind === "other" || !!p.tkb, sex = other ? p.sex : this.hero.sex; // bot Tống Kim (tkb): vẽ như người khác
    const fight = other ? p.fight : !!p.target;
    const A = { stand: fight ? "FightStand" : "NormalStand1", run: fight ? "FightRun" : "NormalRun", attack: p.attack || "Attack1", hurt: "Wound", die: "Die", sit: "SitDown", jump: "Jump" }[p.act];
    // khinh công: độ cao như engine KNpc::ServeJump (v0 = 10 × (số vòng − 1) / 2, cao = (v0 × f − 10 × f² / 2) / 8) × 0,75 của kho web; bóng đất: client không có hình bóng cho động tác nhảy
    const kcN = p.act === "jump" ? (other ? p.jumpN : p.jump ? p.jump.n : 0) || 0 : 0, kcF = p.t * 18, kcZ = kcN ? Math.max(0, (5 * (kcN - 1) * kcF - 5 * kcF * kcF) / 8) * SCALE : 0;
    // ngồi: 1 khung mỗi vòng engine như client, hết khung thì giữ khung cuối (động tác không lặp)
    const dur = { stand: DUR.stand[sex], run: DUR.run, attack: other ? p.atkDur || DUR.attack : p.cast ? p.castDur : p.atkDur, hurt: other ? DUR.hurt : p.hurtDur ?? DUR.hurt, die: 1.2, sit: undefined, jump: (kcN || 18) / 18 }[p.act];
    // võ công đánh nhiều đòn (Thiên Vương…): động tác đánh lặp lại mỗi đòn (p.swing giây)
    const sw = !other && p.act === "attack" && p.cast && p.swing;
    // lúc chạy thì khung chân lấy theo quãng đường thật đã vẽ (p.tChay: người khác/bot từ updateOther,
    // nhân vật mình từ cuối updateHero), không lấy p.t theo giờ thật — khỏi lướt khi trượt tường / bị chặn
    const tVe0 = sw ? p.t % p.swing : (p.act === "run" ? (p.tChay ?? p.t) : p.t);
    // SỬA LƯỚT 05/12/2026: bỏ lượng tử hóa THỜI GIAN VẼ của chân chạy theo tầng xa (gây trượt
    // 15–50 px/lần giữ khung, mắt thấy chỉ lướt); tVe giữ nguyên tVe0. _tangXa, nội suy vị trí,
    // snap, tChay, VE_CAP giữ nguyên.
    let tVe = tVe0;
    // bóng mờ khi vung chiêu (BLUR_* ở đầu tệp): chụp hình đang vẽ mỗi BLUR_GAP, vẽ các bản cũ mờ dần dưới thân
    if (!other) {
      const tt = sw ? p.t % p.swing : p.t, dd = sw ? p.swing : dur, B = p.blurs || (p.blurs = []);
      if (p.blur && p.act === "attack" && this.time - (p.blurAt ?? -9) >= BLUR_GAP) { p.blurAt = this.time; B.push({ x: p.x, y: p.y, dir: p.dir, act: A, t: tt, dur: dd, at: this.time }); if (B.length > BLUR_MAX) B.shift(); }
      for (let i = 0; i < B.length; ) { // cũ trước, mới sau
        const g = B[i], a = (BLUR_A0 - BLUR_DA * Math.floor((this.time - g.at) / BLUR_GAP)) / 255;
        if (a <= 0) { B.splice(i, 1); continue; }
        jx.draw(ctx, p.look, { act: g.act, dir: g.dir, t: g.t, duration: g.dur, x: g.x, y: g.y, alpha: a, shadow: false, noCache: true }); i++;
      }
    }
    // bóng mờ khi lướt (Đoạn Hồn Thích): bản sao nhạt dần ở các chỗ vừa đi qua
    if (!other && p.ghosts && p.ghosts.length) for (const g of p.ghosts) { const a = 0.4 * (1 - (this.time - g.at) / 0.3); if (a > 0) jx.draw(ctx, p.look, { act: A, dir: g.dir, t: g.t, duration: dur, x: g.x, y: g.y, alpha: a, shadow: false, noCache: true }); }
    // ẩn thân (Ngự Tuyết Ẩn): mình thấy mờ, quái không thấy — độ mờ truyền vào jx.draw (hàm này tự đặt globalAlpha, đặt ngoài bị đè:
    // anh 26/10 "ẩn thân nhưng hình không mờ")
    const hid = other ? p.kind === "other" && !!p.an : p.hideUntil > this.time || (p === this.player && !!(this.tk && this.tk.xem)); // người khác đang ẩn thân: chỉ đồng đội còn thấy (mờ); lôi đài: mình là người xem (loidai.js — anh 15/11) cũng vẽ mờ
    // bị quái có võ công làm chậm / choáng / trúng độc: nhuộm màu như quái (mobTint)
    // nhuộm bằng bản tô màu giữ sẵn (loc — spr.js anhLoc), không đặt ctx.filter mỗi khung (anh 06/11: "bị làm chậm mà chạy thì fps tụt không phanh")
    const nTT = other && !p.tkb ? this.nguoiTT(p) : null; // người khác vừa bị mình đánh trúng độc / chậm / choáng (anh 17/11 — nguoiTT)
    const tint = nTT ? nTT.tint : (!other || p.tkb) && this.quaiVC && this.tkNhuom(p) ? this.mobTint(p) : ""; // bot Tống Kim: nhuộm choáng / chậm / độc như quái (giới hạn — tkNhuom)
    const _xa2 = other && this._tangVeCua(p) >= 2; // 13/12/2026: bot/người tầng xa chỉ vẽ thân (cache pose 1 drawImage), bỏ vòng sen/lớp sáng/vũ khí sáng
    if (!_xa2) this._veVongSen(ctx, p, other, kcZ); // vòng rồng lam chuyển sinh: số cánh = số lần, xoay 1 vòng/30 giây (Huy chốt mẫu 15:52 ngày 27/11/2026)
    if (!_xa2) this._veVongSang(ctx, p, other, kcZ); // P4: vòng sáng dưới chân, trước thân
    if (!_xa2) this._veLopSang(ctx, p, other, kcZ, hid, A, p.dir, tVe, sw ? p.swing : dur); // lớp sáng bao quanh thân khi kích hết hệ theo bảng ngũ hành (trước thân — ôm silhouette)
    let r = jx.draw(ctx, p.look, { act: A, dir: p.dir, t: tVe, duration: sw ? p.swing : dur, x: p.x, y: p.y - kcZ, alpha: hid ? HIDE_ALPHA : 1, noCache: !other, ...(tint ? { loc: tint } : {}) });
    if (!r && kcN) r = jx.draw(ctx, p.look, { act: fight ? "FightRun" : "NormalRun", dir: p.dir, t: tVe, duration: DUR.run, x: p.x, y: p.y - kcZ, alpha: hid ? HIDE_ALPHA : 1, shadow: false, noCache: !other }); // hình nhảy đang tải: tạm hình chạy, không biến mất
    if (!_xa2) this._veVkSang(ctx, p, other, jx, A, p.dir, tVe, sw ? p.swing : dur, kcZ);
    p.top = p.y - kcZ + (r ? Math.max(-150, r.top) : -90);
  }
  drawHeroLabel(ctx, p) {
    // F7 (client showplayername): tên; F8 (showplayerlife): thanh máu dưới tên như client.
    // Người chơi khác: có thanh máu (máy chủ báo sinh lực % — setOthers e.hp; chưa có thì đầy).
    // Bot Tống Kim đã chết thì không thanh máu (như cũ).
    const _tangTen = this._tangVeCua(p); // P2: tầng tên — 2: bỏ chữ; 1: chỉ tên chính; 0: đủ
    const other = p.kind === "other" || !!p.tkb, life = this.P.settings.showLife && (p.tkb ? !!p.alive : true);
    const top = p.top ?? p.y - 90, S = this.P.settings, ny = top - (life ? NAME_UP : 8);
    // ẩn thân: tên ghi "(Ẩn thân)" như client (KNpc::PaintInfo nối "(隐)" sau tên)
    // màu tên theo phe đang theo (PHE_MAU — người khác: cp máy chủ gửi; mình: pheMinh)
    const mauTen = (other ? p.qt : this.laQt) ? QT_MAU : PHE_MAU[other ? p.cp | 0 : this.pheMinh()] || "#ffffff";
    // Huy 26/11 (chốt 20:09, thay kiểu A 1 dòng): nhãn 2 dòng — trên "Cấp X · Môn phái", dưới TÊN, cùng chuỗi tên nên F7 tắt thì tắt cả. Kiểu chữ: kiểu CŨ (Huy 20:37) — mọi dòng 13px như bản gốc 882a71a9 (label mặc định px=13). Hậu tố (Ẩn thân/Người xem/chức) theo dòng trên; thiếu cấp thì chỉ tên, không bịa cấp
    const lv = other ? p.lvl : this.hero.lvl, coCap = Number.isFinite(+lv) && +lv > 0;
    const hau = other ? ((this.nguoiTT(p) || {}).chu || "") : (this.tk && this.tk.xem ? " (Người xem)" : p.hideUntil > this.time ? " (Ẩn thân)" : "");
    const ten = other ? p.name : this.hero.name;
    const rb = other ? (p.rb | 0) : (this.hero.reborn | 0); // chuyển sinh: số lần — hiện "×N" sau tên phái, trước hậu tố (Ẩn thân)/(Người xem)
    const tren = coCap ? `Cấp ${+lv | 0} · ${this.tenPhai(other ? p.fac : this.hero.fac)}${rb ? " · ×" + rb : ""}${hau}` : null;
    const themDong = S.showName !== false && tren ? 13 : 0; // có dòng trên thì các dòng phía trên dời lên thêm 1 dòng
    if (S.showName !== false) { if (tren && _tangTen === 0) this.label(ctx, p.x, ny - 13, tren, mauTen); this.label(ctx, p.x, ny, ten + (tren && _tangTen === 0 ? "" : hau), mauTen); } // 13/12/2026 tầng xa vẫn hiện tên chính // lôi đài: "(Người xem)" (loidai.js st.xem) — P2: tầng 2 bỏ chữ, tầng 1 chỉ tên chính
    // dòng bang (anh 14/11 — Bang hội đợt 1; vị trí như engine KNpc::PaintInfo :8897): ngay trên tên một dòng, viền đen. Kiểu chữ: mẫu 4 anh chọn 14/11 "Chức · Tên bang"
    // (veDongBang). Người khác: chuỗi máy chủ dựng "Tên bang(Chức)" + mã chức (setOthers e.bh / e.bhc); mình: main.js bhVeLai (World.bhMinh { nhan, cv }). Trong Tống
    // Kim không vẽ (bot không có bang — không để lộ ai là bot). Có dòng bang thì danh hiệu Tống Kim / bảng hiệu sạp / cờ đội dời lên 1 dòng (dB)
    const bh = this.tk || S.showName === false ? null : other ? (p.kind === "other" ? p.bh : null) : this.bhMinh && this.bhMinh.nhan;
    if (bh && _tangTen === 0) this.veDongBang(ctx, p.x, ny - 14 - themDong, bh, mauTen, other ? p.bhc : this.bhMinh && this.bhMinh.cv); // dòng bang trên cùng, kiểu chữ cũ 13px như bản gốc (Huy 26/11 20:16 + 20:37)
    const dB = bh ? 14 : 0;
    if (this.tk && S.showName !== false && _tangTen === 0) { const dh = this.tkDanhHieu(p, other); if (dh) this.label(ctx, p.x, ny - 14 - dB - themDong, dh, "rgb(236,73,242)"); } // danh hiệu Tống Kim (màu client playertitle.txt — anh 09/11)
    // chợ trời: đang ngồi đúng chỗ sạp của mình -> bảng hiệu lời rao trên tên (main.js sapTick — World.bangHieu: tên -> lời rao)
    const qc = this.bangHieu && !(other && S.anSap) && this.bangHieu.get(other ? p.name : this.hero.name); // anSap: ẩn bảng hiệu người khác (Trợ Thủ → Khác — anh 11/11)
    if (qc && _tangTen < 2) this.veBangHieu(ctx, p.x, ny - 14 - dB - themDong, qc);
    if (life) this.lifeBar(ctx, p.x, ny, !other ? p.hp / p.hpMax : p.tkb ? p.hp / Math.max(1, p.hpMax) : (p.hp ?? 100) / 100, other && this.tkDichVe(p));
    // cờ đội trưởng: mình — main.js doiApply đặt coDoi; người khác — máy chủ gửi co (setOthers). Cờ giao dịch: mình — main.js gdApply đặt gdCo,
    // người khác — gd (1 mở giao dịch / 2 đang giao dịch). Đỉnh khối tên ≈ chân chữ − 12
    const gd = other ? p.gd : this.gdCo, C = gd === 2 ? coAnh("menustate03") : gd === 1 ? coAnh("menustate02") : (other ? p.co : this.coDoi) && coAnh("menustate01");
    if (C) {
      const M = C.m, k = SCALE, f = Math.floor((this.time * 1000) / M.ms) % M.n, ay = ny - 12 - dB - themDong - 40 * k;
      ctx.drawImage(C.img, f * M.w, 0, M.w, M.h, Math.round(p.x - M.cx * k), Math.round(ay - M.cy * k), M.w * k, M.h * k);
    }
  }

  mobDrawOpt(m) {
    if (this._soKhung != null && m._optKhung === this._soKhung && m._optVe) return m._optVe; // CHAN1-A5(a): 1 lan/quai/khung (bong + than)
    const act = { stand: m.aggro ? "fightStand" : "stand1", walk: "walk", run: "run", attack: m.atkAct || "attack1", hurt: "hurt", die: "die" }[m.act];
    // quái bản chung đánh nhanh hơn (m.tocDanh — quaichung.js): hình vung đòn chạy nhanh theo, vừa khít atkDur đã rút
    // quân Tống Kim lúc chạy thì khung chân theo quãng đường (m.tChay) như người khác — cả máy chủ trận (tkCapNhatBinh tích m.tChay) lẫn máy khác (updateOther); trước đây chỉ máy khác có tChay
    const tMob0 = m.act === "run" && m.tkb ? (m.tChay ?? m.t) : (m.act === "attack" && m.tocDanh ? m.t * m.tocDanh : m.t);
    // SỬA LƯỚT 05/12/2026: bỏ lượng tử hóa khung chạy của quân theo tầng xa như trên; tMob giữ nguyên tMob0.
    let tMob = tMob0;
    const opt = { act, dir: m.dir, t: tMob, x: m.x, y: m.y, alpha: m.alive ? 1 : Math.max(0, 1 - Math.max(0, m.deadT - 1.2) / 1.3) };
    if (this._soKhung != null) { m._optVe = opt; m._optKhung = this._soKhung; }
    return opt;
  }

  // NPC: động tác đứng của kho NPC, tên trên đầu (TẠM màu vàng nhạt — client chưa tìm được màu tên NPC hội thoại)
  drawNpcBody(ctx, n) {
    if (n.obj) { const top = this.P.roi ? this.P.roi.draw(ctx, n.obj, n.t, n.x, n.y) : null; n.top = top ?? n.y - 70; return; } // vật bản đồ: hình lặp của kho vật
    if (n.type === "thanlong") return this.veThanLong(ctx, n); // Thần Long: chuyển động như sinh vật thật (Huy lệnh 17:40 29/11/2026)
    const r = this.P.npc.draw(ctx, n.type, { act: "stand1", dir: n.dir, t: n.t, x: n.x, y: n.y });
    n.top = r ? Math.max(n.y - 220, r.top) : n.y - 90;
  }
  // Thần Long NHƯ 1 NPC NGƯỜI mà hình rồng (Huy lệnh 18:18 ngày 29/11/2026): hành vi theo pipeline nhân
  // vật người — dir 8 hướng, quay mặt theo hướng đi / về phía người tới nói chuyện, bước gắn theo quãng
  // đường, đứng chờ như NPC. SPR chỉ có 1 hướng nên hướng thể hiện bằng lật ngang mềm (qua 0 như quay
  // người). CHỈ phía hiển thị, không đụng máy chủ / hội thoại / đổi vòng; neo tương đối như trước.
  tickThanLong(n, dt) {
    const s = n._rl || (n._rl = { hx: n.x, hy: n.y, che: "nghi", nghiT: rnd(2, 5), tx: n.x, ty: n.y, diT: 0, luaDen: n.t + rnd(4, 8), luaT: -1, flip: 1, buoc: 0, quayT: rnd(6, 12) });
    const p = this.player, gan = !!(p && ldist(p.x, p.y, n.x, n.y) < RL_THANLONG.GAN);
    const dangNoi = !!(p && p.talkTo === n); // người chơi đang đi tới bấm rồng: quay mặt chờ sẵn
    if (s.luaT >= 0) { // đang phun lửa: chạy hết 6 khung rồi hẹn lượt sau
      s.luaT += dt;
      if (s.luaT >= RL_THANLONG.LUA_LEN) { s.luaT = -1; s.luaDen = n.t + rnd(9, 16); }
    } else if (!gan && !dangNoi && (n.t % 5.28) >= 1.76 && (n.t % 5.28) <= 2.20) s.luaT = 0; // R2-vong2: lửa chỉ ở đỉnh thở ra, pha [1,76; 2,20] s của chu kỳ 5,28 s (thiết kế §4)
    if (gan || dangNoi) { // có người tới gần / đang tới nói chuyện: đứng lại, quay mặt về phía người chơi (như nhân vật người đứng nói chuyện), dời lịch phun lửa
      if (p) n.dir = dirOf(p.x - n.x, (p.y - n.y) * 2);
      if (s.che === "di") s.che = "nghi";
      s.nghiT = Math.max(s.nghiT, 1.2);
      if (s.luaT < 0) s.luaDen = Math.max(s.luaDen, n.t + 3);
    } else if (s.che === "nghi") {
      s.nghiT -= dt;
      if (s.nghiT <= 0) {
        let dat = false;
        for (let k = 0; k < (RL_THANLONG.R > 0 ? 8 : 0); k++) { // đích mới trong vòng R quanh nhà (R2-vong2: R=0 -> không đi lại), ô đi được, đường tới không vướng
          const a = rand() * Math.PI * 2, r = 30 + rand() * (RL_THANLONG.R - 30);
          const tx = s.hx + Math.cos(a) * r, ty = s.hy + Math.sin(a) * r * 0.6;
          if (this.map.walkable(tx, ty) && this.map.clear(n.x, n.y, tx, ty)) { s.tx = tx; s.ty = ty; s.che = "di"; s.diT = 0; dat = true; break; }
        }
        s.nghiT = dat ? 0 : rnd(4, 8); // quanh nhà toàn ô chặn: nghỉ rồi thử lại
      }
      // đứng chờ: thỉnh thoảng đảo mắt nhìn quanh như NPC (đổi hướng đứng, lật mềm ở veThanLong)
      s.quayT -= dt;
      if (s.quayT <= 0) { n.dir = Math.floor(rand() * 8); s.quayT = rnd(8, 20); }
    } else { // đang đi: quay mặt theo hướng đi như nhân vật người
      const dx = s.tx - n.x, dy = s.ty - n.y, d = Math.hypot(dx, dy);
      if (d < 2) { n.x = s.tx; n.y = s.ty; s.che = "nghi"; s.nghiT = rnd(6, 14); }
      else {
        n.dir = dirOf(dx, dy * 2);
        s.diT += dt;
        const buoc = Math.min(d, RL_THANLONG.TOC * Math.min(1, s.diT / 0.8) * Math.min(1, d / 25) * dt);
        const nx = n.x + (dx / d) * buoc, ny = n.y + (dy / d) * buoc;
        // vật cản giữa đường / NPC khác chắn: không xuyên — dừng, chọn đích khác lượt sau
        const vuong = !this.map.walkable(nx, ny) || !this.map.clear(n.x, n.y, nx, ny)
          || this.npcs.some((m) => m !== n && !m.obj && ldist(nx, ny, m.x, m.y) < 36);
        if (vuong) { s.che = "nghi"; s.nghiT = rnd(2, 5); }
        else { n.x = nx; n.y = ny; s.buoc += buoc; }
      }
    }
    // lật ngang mềm về phía hướng đang nhìn: hướng 1–3 (nửa trái) lật, 5–7 (nửa phải) không lật,
    // hướng 0/4 (thẳng xuống/lên) giữ phía đang nhìn — nới dần qua 0 nên nhìn như quay người, không nhảy hình
    const muc = n.dir >= 1 && n.dir <= 3 ? -1 : n.dir >= 5 && n.dir <= 7 ? 1 : s.flip;
    s.flip += Math.max(-4 * dt, Math.min(4 * dt, muc - s.flip));
  }
  veThanLong(ctx, n) {
    const t = n.t, s = n._rl, dangLua = !!(s && s.luaT >= 0);
    const phaTho = Math.sin((t * Math.PI * 2) / RL_UON2.T - RL_UON2.PHA_THO);
    const scale = 1 + 0.012 * phaTho + (dangLua ? 0.02 : 0);
    const flip = s ? s.flip : 1;
    const x = n.x, y = n.y - 1.0 * phaTho; // nhun tho nhe, cung ap cho lua
    if (RL_UON2.BONG_NEN) {
      ctx.save();
      ctx.globalAlpha = bongAlpha(t);
      ctx.fillStyle = 'rgb(35,35,35)';
      ctx.beginPath();
      ctx.ellipse(x + 8 * scale, y + 1, bongRx(t) * scale, 8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip * scale, scale);
    ctx.translate(-x, -y);
    const draw = this.P.npc.drawCoiled
      ? (o) => this.P.npc.drawCoiled(ctx, n.type, o)
      : (o) => this.P.npc.draw(ctx, n.type, o);
    const r = draw({ act: 'stand1', dir: n.dir, frame: 0, t, x, y, scale: 1 });
    if (this.P.vc) {
      this.P.vc.spr(RL_LUA2.SPR);
      if (dangLua) {
        const phaLua = Math.min(5, Math.floor(s.luaT / RL_LUA2.MS));
        const neo = luaNeo(t, RL_LUA2.KHUNG[phaLua], scale);
        this.P.vc.draw(ctx, RL_LUA2.SPR, RL_LUA2.KHUNG[phaLua],
          x + neo.dx, y + neo.dy, 0, 1, RL_LUA2.TO * scale);
      }
    }
    ctx.restore();
    n.top = r ? Math.max(n.y - 220, r.top) : n.y - 90;
}
  // tên vật bản đồ: màu tên vật client (ObjNameColor 0 — trắng)
  // mũi tên vàng nhấp nhô trên tên NPC của bước tân thủ (mẫu anh chọn 10/11)
  veChiDan(ctx, n) {
    const x = n.x, y = (n.top ?? n.y - 90) - 26 - Math.abs(Math.sin(this.time * 3)) * 8;
    ctx.save(); ctx.beginPath(); ctx.moveTo(x - 13, y - 21); ctx.lineTo(x + 13, y - 21); ctx.lineTo(x, y); ctx.closePath();
    ctx.lineJoin = "round"; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(40,20,0,.9)"; ctx.stroke(); ctx.fillStyle = "#ffd84e"; ctx.fill(); ctx.restore();
  }
  drawNpcLabel(ctx, n) {
    this.label(ctx, n.x, (n.top ?? n.y - 90) - 6, n.name, n.obj ? "#ffffff" : "#ffe680");
    if (n.qc) this.veBangHieu(ctx, n.x, (n.top ?? n.y - 90) - 20, n.qc); // NPC trông sạp chợ trời (main.js sapTick): bảng hiệu lời rao của chủ sạp
  }
  // bảng hiệu bày bán (chân bảng ở yDay): 3 mảnh hình client, chữ giữa
  veBangHieu(ctx, x, yDay, s) {
    const B = bhAnh(this.P); if (!B) return;
    ctx.font = `13px "VK Sans Serif 13", "IBM Plex Mono", monospace`;
    const _wDo = rongChu(ctx, s, 13); // CHAN1-A5(f): be ngang chu bang hieu giu san (cung phong chuFont(13))
    const w = Math.max(40, Math.ceil(_wDo) + 10), x0 = Math.round(x - w / 2), y0 = Math.round(yDay - 20);
    ctx.drawImage(B.L, x0 - B.L.width, y0);
    ctx.drawImage(B.M, x0, y0, w, B.M.height);
    ctx.drawImage(B.R, x0 + w, y0);
    ctx.textAlign = "center";
    jxText(ctx, s, x, y0 + 15, B.mau, 13);
  }
  // quái đang trúng trạng thái của võ công: đóng băng / làm chậm xanh lam, trúng độc xanh lá, choáng sáng nhạt (client: hình "Special"
  // của bảng hình trạng thái — gói NPC không có -> nhuộm màu)
  // được nhuộm màu không (TK_NHUOM): ngoài Tống Kim / không phải bot, quân Tống Kim -> luôn được
  tkNhuom(e) {
    if (!this.tk || !e.tkb) return true;
    const p = this.player; if (e === p.target) return true;
    if (this._nhuomT !== this.time) { this._nhuomT = this.time; this._nhuomN = 0; }
    if (this._nhuomN >= TK_NHUOM || ldist(e.x, e.y, p.x, p.y) > 260) return false;
    this._nhuomN++; return true;
  }
  mobTint(m) { // cả nhân vật mình (quái có võ công — drawHeroBody)
    if (!m.alive || !this.P.vc) return "";
    if ((m.stunUntil || 0) > this.time) return "brightness(1.45) saturate(0.35)";
    if ((m.slowUntil || 0) > this.time) return "sepia(1) saturate(3.5) hue-rotate(165deg) brightness(1.05)";
    if (m.poison && m.poison.until > this.time) return "sepia(1) saturate(3) hue-rotate(55deg)";
    return "";
  }
  // người chơi khác trong Tống Kim / lôi đài (anh 17/11): trạng thái mình vừa đánh trúng họ (tkbot.js tkTrungNguoi — hienDoc / hienCham / hienChoang / hienMatNoi trên
  // bản chọn mục tiêu cùng tên) -> { tint, chu } | null
  nguoiTT(p) {
    if (p && this._soKhung != null && p._nTTKhung === this._soKhung) return p._nTTVe; // CHAN1-A5(d): 1 lan/nguoi/khung (than + nhan)
    let kq = null;
    const n = p && p.kind === "other" && this.tk && this.tk.nguoi && this.tk.nguoi.get(p.name);
    if (n) {
      const t = this.time, L = [];
      if ((n.hienChoang || 0) > t) L.push("Choáng");
      const buaCham = (n.curse || []).some((c) => c.until > t && c.attrs.fastwalkrun_p && c.attrs.fastwalkrun_p[0] < 0); // bùa giảm tốc chạy (Ki Bán phù…) đang gắn
      if ((n.hienCham || 0) > t || buaCham) L.push("Chậm");
      if ((n.hienDoc || 0) > t) L.push("Độc");
      if ((n.hienMatNoi || 0) > t) L.push("Mất nội lực");
      if (L.length) {
        const tint = (n.hienChoang || 0) > t ? "brightness(1.45) saturate(0.35)" : (n.hienCham || 0) > t || buaCham ? "sepia(1) saturate(3.5) hue-rotate(165deg) brightness(1.05)" : (n.hienDoc || 0) > t ? "sepia(1) saturate(3) hue-rotate(55deg)" : "";
        kq = { tint, chu: ` (${L.join(", ")})` };
      }
    }
    if (p && this._soKhung != null) { p._nTTVe = kq; p._nTTKhung = this._soKhung; }
    return kq;
  }
  // trạng thái võ công trong ngoặc sau tên quái như client (anh dặn 25/10): "Hắc Cẩu (Choáng, Chậm, Độc)"
  mobStatus(m) {
    if (!m.alive || !this.P.vc) return "";
    const L = [];
    if ((m.stunUntil || 0) > this.time) L.push("Choáng");
    if (this.mobMod(m, "randmove") > 0 || (m.hlUntil || 0) > this.time) L.push("Hoảng");
    if ((m.slowUntil || 0) > this.time || this.mobMod(m, "fastwalkrun_p") < 0) L.push("Chậm");
    if (m.poison && m.poison.until > this.time) L.push("Độc");
    return L.length ? ` (${L.join(", ")})` : "";
  }
  drawMobBody(ctx, m) {
    const tint = this.tkNhuom(m) ? this.mobTint(m) : ""; // bản tô màu giữ sẵn (loc), không ctx.filter mỗi khung
    const r = this.P.npc.draw(ctx, m.type, tint ? { ...this.mobDrawOpt(m), loc: tint } : this.mobDrawOpt(m));
    m.top = r ? Math.max(m.y - 220, r.top) : m.y - 80;
  }
  drawMobLabel(ctx, m) {
    if (!m.alive) return;
    const top = m.top ?? m.y - 80;
    const _tangTen = this._tangVeCua(m); // P2: tầng tên quái — 2 (+không aggro): bỏ chữ; 1: chỉ tên; 0: đủ
    const _anTen = false; // 13/12/2026 tầng xa vẫn hiện tên quái/quân (luật đủ thông tin trong khung hình), chỉ bỏ icon ngũ hành phụ
    // như client (ảnh anh gửi 23/10): tên trắng, không kèm cấp; ngũ hành sau tên; thanh máu xanh luôn hiện, dưới tên. Thủ lĩnh (trùm) tên
    // cam, tinh anh tên xanh dương (anh 27/10).
    // boss thế giới (Boss Hoàng Kim — bosstg.js; anh 31/10 "tên boss xấu quá … đổi màu chữ đẹp hơn để phân biệt với boss sát thủ, thêm tiền tố
    // Boss Hoàng Kim -"): tiền tố vàng + tên đỏ (boss Sát thủ / thủ lĩnh: cam)
    // Huy 26/11 (chốt 20:09, thay kiểu A 1 dòng): nhãn quái 2 dòng — trên "Cấp X", dưới TÊN; chân chữ tên + thanh máu giữ nguyên như cũ. Kiểu chữ: kiểu CŨ (Huy 20:37) — mọi dòng 13px như bản gốc 882a71a9. Quái không có lvl thì chỉ tên, không bịa cấp
    const ly = top - NAME_UP;
    const coCapQ = Number.isFinite(m.lvl);
    const ten = m.name + this.mobStatus(m);
    const mauQ = m.mauTen || (m.nhim ? NHIM_MAU : m.boss || m.sat || m.vaBoss || m.mcv ? "#ffb74d" : m.ta ? TA_MAU : "#ffffff");
    if (coCapQ && _tangTen === 0) this.label(ctx, m.x, ly - 13, `Cấp ${m.lvl | 0}`, mauQ);
    const w = _anTen ? 0 : m.btg || m.tenBtg ? this.label2(ctx, m.x, ly, 13, [m.sk ? "Siêu boss sự kiện - " : "Boss Hoàng Kim - ", BTG_TIEN], [ten, BTG_MAU])
      : this.label(ctx, m.x, ly, ten, mauQ); // nhím Săn Nhím: vàng; Phong Hỏa: m.mauTen (phonghoa.js)
    this.lifeBar(ctx, m.x, ly, m.hp / m.hpMax, !!m.tkq && this.tkDichVe(m)); // quân NPC Tống Kim phe kia: thanh đỏ
    // số máu "còn/tối đa" một dòng trên tên, màu thanh máu (anh 28/10: cọc đảo Tẩy Tủy "500000/500000" — mocnhan.js datCocDao soMau; rồi
    // "thêm vào cho tinh anh, thủ lĩnh, boss, tiểu boss, sát thủ, vv": trùm bãi / Thủy tặc đầu lĩnh m.boss, tinh anh / Boss Sát thủ / boss,
    // tiểu boss, sát thủ Vượt Ải m.dacBiet). Quái thường không có
    if ((m.soMau || m.boss || m.dacBiet) && _tangTen === 0) this.label(ctx, m.x, ly - 15 - (coCapQ ? 13 : 0), `${Math.ceil(m.hp)}/${m.hpMax}`, "#00ff00");
    // ngũ hành (ui\npcbobo.ini [Series]) ngay sau tên như client: cách chữ 2 điểm, hình 18×18 đặt từ đường chân chữ − 13 (đo trên
    // ảnh client anh gửi: giữa hình ngang giữa chữ hoa); không thu nhỏ — chữ tên cũng vẽ cỡ thật
    const im = this.P.hud && this.P.hud.seriesImg(m.series);
    if (im && _tangTen < 2) ctx.drawImage(im, Math.round(m.x + w / 2 + 2), Math.round(ly) - 13);
  }

  // thanh máu dưới tên như client: xanh lá thuần (ảnh client 0,252,0 = 255 ở màu 16 bit), 41 × 4 điểm giữa theo x, đỉnh = chân chữ + 5
  // (đo ảnh client anh gửi, thu ×0,8: rộng 33, cao ~3,2, cách chữ ~4). Ảnh chỉ có lúc đầy máu — mất máu thì thanh ngắn dần từ phải.
  lifeBar(ctx, x, ly, k, dich) {
    const X = Math.round(x) - 20, Y = Math.round(ly) + 5, W = Math.round(41 * Math.max(0, Math.min(1, k)));
    if (!dich) { ctx.fillStyle = "#00ff00"; ctx.fillRect(X, Y, W, 4); return; }
    // Tống Kim: thanh máu phe địch màu đỏ (anh 18/11 "cho dễ nhìn") — kiểu tkThanh: A đỏ thuần; B đỏ + nền tối thấy phần máu đã mất + viền đen; C như B, dày 5 + vệt sáng
    const kieu = this.tkThanh || "B";
    if (kieu === "A") { ctx.fillStyle = "#ff2020"; ctx.fillRect(X, Y, W, 4); return; }
    const h = kieu === "C" ? 5 : 4;
    ctx.fillStyle = "#000000"; ctx.fillRect(X - 1, Y - 1, 43, h + 2);
    ctx.fillStyle = "#4a0a0a"; ctx.fillRect(X, Y, 41, h);
    ctx.fillStyle = kieu === "C" ? "#ff3b30" : "#ff2020"; ctx.fillRect(X, Y, W, h);
    if (kieu === "C" && W > 0) { ctx.fillStyle = "#ffa0a0"; ctx.fillRect(X, Y, W, 1); }
  }
  // Tống Kim / lôi đài: p thuộc phe kia của mình (bot, quân NPC: tkPhe; người khác: bản chọn mục tiêu tongkim.js st.nguoi — tkPhe máy chủ chia)
  tkDichVe(p) {
    const T = this.tk; if (!T) return false;
    if (p.tkb) return p.tkPhe !== T.phe;
    const n = p.kind === "other" && T.nguoi ? T.nguoi.get(p.name) : null;
    return !!(n && n.tkPhe !== T.phe);
  }

  // chữ giữa tại (x, y = đường chân chữ); trả về bề ngang chữ
  label(ctx, x, y, s, color, px = 13) {
    ctx.textAlign = "center";
    return jxText(ctx, s, x, y, color, px); // bề ngang chữ (jxText giữ sẵn — không đo lại mỗi khung)
  }
  // dòng bang mẫu 4 (anh 14/11 chọn — "Chức · Tên bang"): chức vụ màu theo bậc (BH_CV_MAU theo mã chức máy chủ gửi — danh hiệu tự đặt / Hộ Bang vẫn đúng màu bậc;
  // thiếu mã thì đoán theo chữ mặc định), dấu · xám nhạt, tên bang màu tên nhân vật. Chuỗi máy chủ vẫn "Tên bang(Chức)" như engine (tên bang không có "(") — tách ở đây.
  // Ẩn sỹ (không chức): chỉ tên bang, chữ trắng (engine :8890). Bề ngang từng phần giữ sẵn (BH_RONG) khi phông đã nạp — không đo lại mỗi khung
  veDongBang(ctx, x, y, bh, mauTen, cv, px = 13) {
    const m = /^([^(]*)\((.+)\)$/.exec(bh);
    if (!m) return this.label(ctx, x, y, bh, "#ffffff", px);
    // có mã chức thì chỉ theo mã (đệ tử được đặt danh hiệu chung "Bang chủ" vẫn chữ trắng); chữ đoán chỉ khi thiếu mã
    const P = [[m[2], (cv ? BH_CV_MAU[cv] : BH_CV_MAU[BH_CV_CHU[m[2]]]) || "#ffffff"], [" · ", "#c8c8c8"], [m[1], mauTen]];
    let w = 0;
    const ws = P.map(([s]) => { const v = rongChu(ctx, s, px); w += v; return v; });
    ctx.textAlign = "left";
    let x0 = x - w / 2;
    P.forEach(([s, c], i) => { jxText(ctx, s, x0, y, c, px); x0 += ws[i]; });
    ctx.textAlign = "center";
    return w;
  }
  // tên 2 màu (boss thế giới: tiền tố + tên), giữa theo x — [[chữ, màu], …] -> tổng bề rộng
  label2(ctx, x, y, px = 13, ...phan) {
    ctx.font = `${px}px "VK Sans Serif ${px}", "IBM Plex Mono", monospace`;
    const ws = phan.map(([s]) => rongChu(ctx, s, px)), w = ws.reduce((a, b) => a + b, 0);
    ctx.textAlign = "left";
    let x0 = x - w / 2;
    phan.forEach(([s, c], i) => { jxText(ctx, s, x0, y, c, px); x0 += ws[i]; });
    ctx.textAlign = "center";
    return w;
  }

  // ---------- võ công: chỉ số / phòng thủ / Trợ Thủ / chuột phải ----------
  // chỉ số cộng = đồ đang mặc + chiêu bị động (đúng vũ khí) + bùa đang có + vòng sáng ở ô tay phải + trạng thái vật phẩm Kỳ Trân Các còn
  // hạn (máy chủ đếm — hero.buff; Bách Quả Lộ = trạng thái 442 của client: allres_p 15 -> kháng tất cả +15 %)
  bonus(buffs) {
    const eq = equipStats(this.hero, this.riding()), db = this.P.skillDb, au = this.hero.oChieu && this.hero.oChieu.phai;
    this.vongDoiDs = this.vongDoi(); const vm = this.vongMinh(), TD = this.tangIchDoi(); // vm: vòng của mình còn tác dụng (vừa đổi / xoay); TD: tăng ích tổ đội
    this._vdKey = khoaVong([...this.vongDoiDs, ...vm]) + "|" + TD.toc + "/" + TD.hoi;
    const B = !db || !this.P.vc || !this.vcOpen ? eq : mergeB(eq, skillB(this.hero, db, this.wk, buffs, au && db[au] && db[au].aura ? au : null, [...this.vongDoiDs, ...vm]));
    // Tống Kim (anh 06/11 — đặc tả đợt 2): trạng thái vật phẩm Tống Kim (khóa tk… — hoàn 3 phút) chỉ có tác dụng trong trận (this.tk), ngoài trận bỏ qua
    // Lôi Đài Công Bình Tử (anh 17/11 "các hiệu ứng có trước từ ngoài sẽ không có tác dụng, tự động mất hiệu lực — rời khỏi công bình tử sẽ tiếp tục có tác dụng"): trong sân
    // (World.tk của lôi đài — loidai.js, loai "ld") mọi trạng thái vật phẩm (hoàn, Bách Quả Lộ, bùa Phong Hỏa…) không cộng; máy chủ dừng giờ (may-chu/do.js buffDem)
    const tk = !!this.tk, ld = tk && this.tk.loai === "ld", coTac = (k) => !ld && (tk || !laBuffTk(k));
    for (const [k, s] of Object.entries(this.hero.buff || {})) { const T = ItemDB.buffDef(k); if (T && T.khang && s > 0 && coTac(k)) B.resAll = (B.resAll || 0) + T.khang; }
    // các loại hoàn của Kỳ Trân Các (anh 31/10 "chỉ số của dược cộng đúng như client"): dòng thuộc tính của chiêu trạng thái client (Trường Mệnh
    // lifemax_v 500, Phi Tốc attackspeed_v 50, 4 loại Phòng kháng 50 % …) — cộng như bùa của võ công (vocong.js addAttrs)
    for (const [k, s] of Object.entries(this.hero.buff || {})) { const T = ItemDB.buffDef(k); if (T && T.attrs && s > 0 && coTac(k)) { B.lifePct = B.lifePct || 0; addAttrs(B, T.attrs, laHoan(k)); } } // laHoan: sát thương hệ của hoàn chỉ cộng vào chiêu đúng hệ (anh 17/11) // + bùa Phong Hỏa (ItemDB.buffDef)
    if (tk) {
      B.lifePct = B.lifePct || 0; B.resAll = B.resAll || 0; // B = đồ đang mặc (chưa có võ công): thiếu trường % sinh lực
      // Chiến cổ / Lệnh Bài của mình / người cùng phe đứng gần (tongkim.js giữ — hết hạn thì tính lại chỉ số)
      const now = Date.now();
      if (this.tkBuffs && !ld) for (const [k, het] of this.tkBuffs) { const T = het > now ? ItemDB.buffDef(k) : null; if (T && T.attrs) addAttrs(B, T.attrs); }
      // chức trong trận (client trạng thái 661: lifemax_p + allres_p — tkbot.js CHUC_TK; máy chủ gửi chucHs [sinh lực %, kháng %] theo cau-hinh thì theo
      // đó); máy chủ báo chức đổi -> tongkim.js tính lại chỉ số
      const c = this.tk.chuc | 0, H = this.tk.chucHs, C = H && Array.isArray(H[0]) ? [+H[0][c] || 0, +(H[1] || [])[c] || 0] : CHUC_TK[c];
      if (C && (C[0] || C[1])) addAttrs(B, { lifemax_p: [C[0]], allres_p: [C[1]] });
      // bùa hại người / bot phe kia đang gắn lên mình (p.tkBua — tkbot.js tkBuaMinh; anh 17/11 "bùa hại của côn lôn k có tác dụng"): dòng tốc chạy / tốc đánh / hồi
      // sinh lực, nội lực / phản đòn tầm xa vào chỉ số như bùa (Ki Bán phù, Khi Hàn Ngạo Tuyết, Bắc Minh Đáo Hải, Thúc Phược Chú, Túy Tiên Tá Cốt…). Kháng / né /
      // thời gian choáng, chậm, độc của bùa đã tính ở tkThu / tkMod — không cộng ở đây kẻo trùng. vocong.js heroTick tính lại chỉ số khi bùa đổi
      const p0 = this.player, now2 = this.time;
      if (p0 && p0.tkBua) for (const c of p0.tkBua) if (c.until > now2) addAttrs(B, Object.fromEntries(Object.entries(c.attrs).filter(([k]) => BUA_CHI_SO.test(k))));
    }
    // bùa hại của siêu boss sự kiện (anh 18/11 — bosstg.js buaSk p.skBua): toàn kháng −, thời gian trúng độc +
    { const p1 = this.player; if (p1 && p1.skBua && p1.skBua.until > this.time) { B.lifePct = B.lifePct || 0; B.resAll = B.resAll || 0; addAttrs(B, p1.skBua.attrs); } }
    if (TD.toc) { B.moveSpeed = (B.moveSpeed || 0) + TD.toc; B.atkSpeed = (B.atkSpeed || 0) + TD.toc; B.castSpeed = (B.castSpeed || 0) + TD.toc; } // tăng ích tổ đội: tốc chạy + tốc đánh (ngoại / nội công)
    if (TD.hoi) { B.lifeRegen = (B.lifeRegen || 0) + TD.hoi / 2; B.manaRegen = (B.manaRegen || 0) + TD.hoi / 2; } // + hồi sinh lực / nội lực mỗi giây (lifeRegen tính mỗi nửa giây -> / 2)
    { const rb = Math.max(0, Math.min(10, this.hero.reborn | 0)); if (rb) { B.lifePct = (B.lifePct || 0) + rb * 5; B.manaPct = (B.manaPct || 0) + rb * 5; B.dmgPct = (B.dmgPct || 0) + rb * 5; } } // chuyển sinh: mỗi lần +5% sinh lực/nội lực/sát thương tối đa (cộng dồn, tối đa 10 lần = +50% — Huy quyết Q3 13:49 ngày 27/11/2026) — chỉ nhân phần gốc (heroStats), như mọi bonus %
    return B;
  }
  // vòng sáng hỗ trợ của đồng đội (anh 29/10 "nhân vật có chiêu vòng sáng có tác dụng cho đồng đội thì đồng đội cũng được hưởng nếu trong phạm
  // vi hiệu quả, như Nga My, Thiếu Lâm"): engine KNpc mỗi nhịp phát chiêu con của vòng sáng (cả các vòng ghép) tại chỗ người bật -> trạng
  // thái lên mọi người phe mình trong tầm của chiêu (skills: target ally, AttackRadius 180 — Bế Nguyệt Phất Trần 320). Người khác gửi vs = [[mã,
  // cấp chạy]] qua nhịp (main.js vongPhat -> may-chu/the-gioi.js); người cùng bãi, còn sống, đứng trong tầm của từng vòng -> [[mã, cấp, tên
  // người bật]]. skillB cộng như vòng của mình (cùng vòng thì lấy cấp cao nhất, không cộng dồn).
  // Anh 31/10: "vòng sáng chỉ tác dụng với cùng màu, vào pt thì đổi sang màu của chủ pt, nhân vật chữ trắng = chưa vô phái được hưởng vòng sáng
  // của các màu khác" (engine: chiêu con nhắm ally — cùng m_CurrentCamp) -> mọi người cùng bãi cùng phe đang theo (cp), không chỉ đồng đội; mình
  // chưa vào phái (phe 0): nhận của mọi phe. Tầm × VONG_TAM.
  vongDoi() {
    const p = this.player, db = this.P.skillDb, L = [], phe = this.pheMinh();
    if (!db || !this.others || p.hp <= 0) return L; // others chưa có: World đang dựng (bonus lần đầu)
    // phân thân đang theo (Phân Thân — anh 05/11 "màu tên đảm bảo cho người thuê được hưởng vòng sáng của phân thân"): phe = phe người thuê
    for (const a of this.phanThan || []) {
      const d = ldist(p.x, p.y, a.x, a.y);
      for (const [id, lv] of a.vs || []) { const s = db[id]; if (s && s.aura && !(s.target && s.target.enemy) && d <= this.tamVong(s)) L.push([id, lv, a.name]); }
    }
    if (!this.chiaBuff()) return L; // bãi train bản riêng: không nhận vòng sáng người khác (anh 06/11 — chiaBuff)
    for (const e of this.others.values()) {
      if (!e.vs || e.hp === 0 || (phe && (e.cp | 0) !== phe)) continue;
      const d = ldist(p.x, p.y, e.x, e.y);
      for (const [id, lv] of e.vs) { const s = db[id]; if (s && s.aura && !(s.target && s.target.enemy) && d <= this.tamVong(s)) L.push([id, lv, e.name]); }
    }
    return L;
  }
  // phe theo phái (factions[].camp: 1 chính, 2 tà, 3 trung lập; chưa vào phái 0)
  campPhai(fac) { return fac == null ? 0 : ((this.P.factions || []).find((f) => f.id === +fac) || {}).camp | 0; }
  // tên môn phái cho nhãn trên đầu (Huy 26/11: tên + cấp + môn phái; Huy 12:22 ngày 28/11/2026: chỉ tên phái ngắn) — chưa nhập môn: "Vô Môn Phái" như main.js facOf
  tenPhai(fac) { // CHAN1-A5(c): tra 1 lan cho moi facId; vo hieu khi mang factions doi identity, do dai HOAC noi dung (chu ky so id+key+n bat ca sua tai cho cung do dai)
    if (fac == null) return "Vô Môn Phái";
    const F = this.P.factions || [];
    let sig = F.length;
    for (const fr of F) { sig = (Math.imul(sig, 31) + (fr.id | 0)) | 0; const kk = fr.key || "", nm = fr.n || ""; for (let i = 0; i < kk.length; i++) sig = (Math.imul(sig, 31) + kk.charCodeAt(i)) | 0; for (let i = 0; i < nm.length; i++) sig = (Math.imul(sig, 31) + nm.charCodeAt(i)) | 0; }
    if (this._tenPhaiFac !== F || this._tenPhaiSig !== sig) { this._tenPhaiFac = F; this._tenPhaiSig = sig; this._tenPhaiMap = new Map(); }
    const k = +fac; let v = this._tenPhaiMap.get(k);
    if (v == null) { const f = F.find((x) => x.id === k); v = (f && TEN_PHAI_NGAN[f.key]) || (f && f.n) || "Vô Môn Phái"; this._tenPhaiMap.set(k, v); }
    return v;
  }
  // phe đang theo của mình: máy chủ báo qua nhịp (this.phe — trong đội: phe đội trưởng); chưa có thì theo phái mình
  pheMinh() { return this.phe ?? this.campPhai(this.hero.fac); }
  // vòng sáng hỗ trợ của mình còn tác dụng (đang bật ở ô tay phải + vòng ghép — auraGhep, + vòng vừa đổi chưa hết hạn — vongCapNhat) gửi qua
  // nhịp cho đồng đội: [[mã, cấp chạy]] | null (máy chủ giữ tối đa 6 — Nga My cả 6 vòng)
  vongPhat() {
    const L = this.vongMinh();
    return L.length ? L : null;
  }
  vongMinh() { return this.vongHan ? [...this.vongHan].map(([id, v]) => [id, v.lv]) : []; }
  // bùa lợi đang có mà có hình trạng thái (của mình + đồng đội dùng lên — Côn Lôn Thanh Phong phù…) gửi qua nhịp: người khác vẽ như vòng sáng
  // (anh 03/11 "buff côn lôn cho đồng đội chưa hiển thị đều như nga mi" — may-chu/the-gioi.js bl) -> [mã] | null
  buaPhat() {
    const p = this.player; if (p.hp <= 0) return null;
    const L = [...p.buffs.values()].filter((b) => b.st && b.until > this.time).map((b) => b.id);
    if (p.hideUntil > this.time) L.unshift(AN_BL); // ẩn thân: đứng đầu để không bị cắt (máy chủ giữ 8 mã)
    return L.length ? L.slice(0, 8) : null;
  }
  // tầm vòng sáng hỗ trợ của người bật (client × VONG_TAM; Nga My thêm × VONG_NM — anh 03/11 "tăng phạm vi hiệu quả của nga mi lên thêm 30%")
  tamVong(s) {
    if (!this._vongNM) this._vongNM = new Set(((this.P.factions || []).find((f) => f.key === "emei") || {}).skills || []);
    return (s.radius || 180) * SCALE * VONG_TAM * (this._vongNM.has(+s.id) ? VONG_NM : 1);
  }
  // tăng ích tổ đội (anh 03/11 "mỗi người chơi vào đội sẽ tăng thêm tốc độ di chuyển 5% và tốc đánh 5%, chỉ có tác dụng trên bãi train" — "max
  // 40% khi tổ đội max 8 người", "chỉ tính đứng cùng bãi, đang online"; luật cau-hinh.json tangIchDoi): ở bãi train (main.js baiTrain — chính /
  // phụ) trong đội mà có ≥ 2 người cùng bãi (mình + đồng đội đang thấy trên bản đồ — cùng bản) -> mỗi người toc % tốc độ di chuyển + tốc độ đánh;
  // kinh nghiệm: bản quái chung mỗi mốc moc +kn % (máy chủ cộng — may-chu/do.js tangIchKn; ở đây để hiện thanh trạng thái). Anh 03/11 lần 2 ("mỗi
  // giây hồi phục sinh lực nội lực 2 điểm 1 người, tối đa 8 người thì tăng 16 điểm"): hoi = n × T.hoi sinh lực + nội lực mỗi giây. -> { n, toc, kn, hoi }
  // Anh 06/11 ("buff chỉ có thể cộng ở bãi quái chung"): cả tốc độ / hồi phục cũng chỉ ở bản quái chung (chiaBuff) — bản riêng không còn tăng ích.
  tangIchDoi() {
    const T = this.tangIch;
    if (!T || !this.baiTrain || !this.chiaBuff() || !this.doiTen || !this.doiTen.size || this.player.hp <= 0) return { n: 0, toc: 0, kn: 0, hoi: 0 };
    let n = 1; for (const t of this.doiTen) if (this.others.has(t)) n++;
    if (n < 2) return { n, toc: 0, kn: 0, hoi: 0 };
    return { n, toc: n * (+T.toc || 0), kn: this.chung ? (T.moc || []).filter((m) => n >= m).length * (+T.kn || 0) : 0, hoi: n * (+T.hoi || 0) };
  }
  // vòng sáng hỗ trợ của mình còn tác dụng (anh 03/11 — xoay vòng Nga My): engine KNpc phát chiêu con của vòng đang bật (cả vòng ghép) mỗi 0,5
  // giây, trạng thái sống p2 khung (vocong.js vongGiu: Phật Tâm Từ Hữu 8 giây, vòng khác 1 giây) -> đổi vòng thì vòng trước còn tác dụng tới hết
  // hạn. Gọi mỗi bước (vocong.js vcUpdate); trọng thương / võ công chưa mở: mất hết
  vongCapNhat() {
    const H = this.vongHan, db = this.P.skillDb, t = this.time;
    if (!db || this.player.hp <= 0 || !this.P.vc || !this.vcOpen || this.camVc) { H.clear(); return; } // camVc: đường đua — vòng sáng không có tác dụng (client cấm)
    const au = this.hero.oChieu && this.hero.oChieu.phai, a = au && db[au], lv = a ? this.skLv(au) : 0;
    if (a && a.aura && !(a.target && a.target.enemy) && lv > 0) for (const [id, l] of [[+au, lv], ...auraGhep(a, lv, R.skCong(this.hero, db))]) H.set(+id, { lv: l, het: t + vongGiu(db[id], l) + VONG_DU }); // R.skCong: + cấp Báo Đáp Ân Sư (anh 16/11)
    for (const [id, v] of H) if (v.het <= t) H.delete(id);
  }
  // mỗi 0,5 giây (vocong.js vcUpdate): vòng đồng đội đổi (lại gần / ra xa / bật / tắt) hoặc vòng của mình hết hạn / thêm, số người tăng ích tổ
  // đội đổi -> tính lại chỉ số; vòng người khác đang được hưởng (vongNguoiKhac)
  vongKiem() {
    const TD = this.tangIchDoi();
    if (khoaVong([...this.vongDoi(), ...this.vongMinh()]) + "|" + TD.toc + "/" + TD.hoi !== (this._vdKey || "")) this.refreshStats(false);
    if (this.others && this.others.size) this.vongNguoiKhac();
  }
  // vòng sáng người khác đang được hưởng (anh 03/11 "chưa thấy vòng sáng hiển thị cho đồng đội"): engine phát trạng thái chiêu con lên mọi người
  // cùng phe trong tầm -> người đứng trong vòng của người khác (hoặc của mình) cũng mang hình trạng thái đó (vcStateList — e.vn = [mã vòng]).
  // Như vongDoi: người bật còn sống, cùng phe đang theo (cp; chưa vào phái nhận của mọi phe), trong tầm × VONG_TAM
  vongNguoiKhac() {
    const db = this.P.skillDb, p = this.player; if (!db) return;
    if (!this.chiaBuff()) { for (const e of this.others.values()) e.vn = null; return; } // bãi train bản riêng: không ai nhận vòng của người khác (chiaBuff)
    const phat = [...this.others.values()].filter((e) => e.vs && e.hp !== 0).map((e) => [e, e.cp | 0, e.vs]), minh = this.vongPhat();
    if (minh) phat.push([p, this.pheMinh(), minh]);
    for (const e of this.others.values()) {
      let L = null;
      if (e.hp !== 0) for (const [c, phe, vs] of phat) {
        if (c === e || ((e.cp | 0) && phe !== (e.cp | 0))) continue;
        const d = ldist(e.x, e.y, c.x, c.y);
        for (const [id] of vs) { const s = db[id]; if (s && s.aura && !(s.target && s.target.enemy) && d <= this.tamVong(s) && !(L && L.includes(+id))) (L = L || []).push(+id); }
      }
      e.vn = L;
    }
  }
  // buff giữa người chơi (anh 06/11 "fix lại buff chỉ có thể cộng ở bãi quái chung, tôi 1 acc ở riêng 1 acc ở chung mà vẫn dc buff"): ở bãi train
  // (chính / phụ) chỉ bản quái chung mới nhận vòng sáng, bùa lợi, hồi máu của người khác và tăng ích tổ đội; bản riêng (cả bãi chưa có bản chung)
  // thì không. Thành, Vượt Ải, Phong Hỏa, thuyền, Tống Kim… như cũ. Phân thân của mình không phải người khác — vẫn nhận (vongDoi)
  chiaBuff() { return !!this.tk || !this.baiTrain || !!this.chung; }
  laNgaMy() { return this.hero.fac != null && ((this.P.factions || []).find((f) => f.id === +this.hero.fac) || {}).key === "emei"; }
  // Trợ Thủ xoay vòng sáng (anh 03/11 "đặt nhiều vòng sáng cho nga mi, có thể đặt tối đa 3 vòng sáng cùng lúc … ô kĩ năng tay phải nó sẽ thay
  // đổi mỗi 1 giây hay 0.5 giây"): Nga My chọn ở thẻ Kỹ năng (auto.danh.vong + xoay) -> các vòng hỗ trợ đã học, không trùng; ≥ 2 vòng thì
  // đang tự đánh ô tay phải đổi vòng mỗi XOAY_GIAY (theo đồng hồ, không dồn trễ). Vòng vừa đổi còn tác dụng (vongCapNhat) -> 3 vòng cùng lúc
  vongXoay() {
    const A = this.hero.auto && this.hero.auto.danh, db = this.P.skillDb, L = [];
    if (!A || !db || !this.laNgaMy()) return L;
    for (const id of [A.vong, ...(A.xoay || [])]) { const s = id && db[id]; if (s && s.aura && !(s.target && s.target.enemy) && this.skLv(id) > 0 && !L.includes(+id)) L.push(+id); }
    return L;
  }
  xoayVong() {
    const L = this.auto && this.player.hp > 0 && this.P.vc && this.vcOpen ? this.vongXoay() : [];
    if (L.length < 2) return;
    const O = (this.hero.oChieu = this.hero.oChieu || {}), id = L[Math.floor(this.time / XOAY_GIAY) % L.length];
    if (O.phai !== id) { O.phai = id; if (this.onSkillHud) this.onSkillHud(); } // chỉ vẽ lại ô (không lưu mỗi 0,5 giây — Net.save chờ 1,5 giây mới gửi)
  }
  // quái đánh trúng mình: giảm theo "Giảm sát thương đến từ hệ X", bùa giảm sát thương trên quái, triệt tiêu điểm; nội lực hộ thân gánh
  // phần % (còn nội lực)
  guard(m, p, d) {
    let v = d.v * (1 - (p.fromSeries[m.series] || 0) / 100) * (1 + (this.P.vc ? this.mobMod(m, "addphysicsdamage_p") : 0) / 100) - (p.sorb || 0);
    v = Math.max(1, Math.floor(v));
    // Nội lực hộ thân % (Tọa Vọng Vô Ngã — anh 14/11 chốt công thức): tỷ lệ tổng = kỹ năng + bị động + trang bị (rules.js manaShield — giữ tổng, không chặn);
    // hiệu lực thực tế = MIN(HO_THAN_MAX 99 %, tổng) — không bao giờ miễn hết sát thương vào sinh lực. Sinh lực mất tối thiểu = CEIL(D × (100 − tỷ lệ) / 100)
    // (số nguyên — không lệch làm tròn); nội lực cần = D − phần đó; nội lực thực mất = MIN(nội lực đang có, nội lực cần); thiếu nội lực thì hết nội lực, phần
    // còn lại trừ vào sinh lực (không phạt thêm). Nội lực tốn khi thi triển chiêu tính riêng (castPay)
    if (p.manaShield > 0 && p.mp > 0) {
      const ty = Math.min(HO_THAN_MAX, p.manaShield), can = v - Math.ceil((v * (100 - ty)) / 100), a = Math.min(Math.floor(p.mp), Math.max(0, can));
      p.mp -= a; v -= a;
    }
    d.v = Math.max(0, v);
  }
  // Trợ Thủ (hero.auto.danh): vòng sáng chọn -> đặt ô tay phải; bùa chọn hết (còn < 3 giây) -> dùng lại (chiêu hồi máu ngắn — Từ Hàng
  // Phổ Độ: tác dụng ≤ 5 giây — chỉ dùng khi sinh lực < 60 %); bùa hại (tối đa 3 — anh 26/10 "bùa hại nếu có trên 2"): con đang nhắm chưa
  // mang bùa đó (hoặc bùa sắp hết) -> ra lần lượt trước khi đánh; mỗi bùa thử lại trên cùng con sau ≥ 3 giây (trượt / bị kháng thì không ra
  // mãi). Trả true khi vừa ra chiêu (bỏ lượt)
  autoBuff() {
    const A = this.hero.auto && this.hero.auto.danh, p = this.player, K = this.pk();
    this.pkTam = null;
    if (!A || p.hp <= 0 || this.resting || p.sit) return false;
    const O = (this.hero.oChieu = this.hero.oChieu || {}), H = A.hoi;
    // cờ "Chiêu hỗ trợ" của bảng Auto nhanh (danh.hoTro, mặc định bật): tắt thì không tự hồi máu / xoay vòng / bùa lợi / bùa đồng đội
    // khi train quái; đường PK (K.bua / pkHai) không bị chặn, bùa hại vẫn chạy như cũ
    // Nga My (anh 25/10): chiêu hồi máu khi sinh lực dưới x %
    if ((A.hoTro !== 0 || K) && H && H.on && H.id && !(this.P.skillDb[H.id] || {}).aura && this.skLv(H.id) > 0 && p.hp < (p.hpMax * H.pct) / 100 && this.skCan(H.id).ok) return this.castSelf(H.id); // cài cũ chọn nhầm vòng sáng (vocong.js isHeal): bỏ
    if (K && (this.pkLuiDang || (K.ve && !this.pkLuiBo && p.hp * 100 < p.hpMax * K.vePct))) return false; // PK đang / sắp về doanh (pkLuiTick ngay sau): chỉ hồi máu (dòng trên), không ra bùa mới; đã thôi chờ (pkLuiBo) thì dùng bùa lại
    if ((A.hoTro !== 0 || K) && A.vong && O.phai !== A.vong && this.skLv(A.vong) > 0 && this.vongXoay().length < 2) { O.phai = A.vong; this.refreshStats(false); if (this.onSkills) this.onSkills(); } // Nga My xoay ≥ 2 vòng: xoayVong lo
    const buaList = K && K.bua.some((x) => x) ? K.bua : A.hoTro !== 0 ? A.bua : [];
    for (const id of buaList || []) { // PK: bùa lợi của thẻ PK (chưa chọn bùa nào: của thẻ Kỹ năng)
      if (!id || this.skLv(id) < 1) continue;
      const b = p.buffs.get(id); if (b && b.until - this.time > 3) continue;
      // chiêu 120 tác dụng vùng (anh 13/11 lượt 88 "auto hỗ trợ dùng 120 thiên nhẫn, võ đang … xem có hoạt động đúng chưa"): Thiên Nhẫn Ma Âm Phệ Phách (hoảng loạn địch
      // quanh mình) / Võ Đang Xuất Ứ Bất Nhiễm (giải + miễn trạng thái xấu cho mình và đồng đội quanh mình) — dùng khi có địch quanh mình, hết hồi chiêu là dùng lại.
      // Trước: lọt vào luật "bùa ≤ 5 giây chỉ dùng khi sinh lực < 60 %" (của chiêu hồi máu ngắn) nên gần như không bao giờ tự dùng
      const vung = CHIEU_VUNG_120[id];
      if (vung) { if (!this.coDichGan(vung)) continue; }
      else if (this.buffDur(id) <= 5 && p.hp > p.hpMax * 0.6) continue;
      if (this.skCan(id).ok) return this.castSelf(id);
    }
    if ((A.hoTro !== 0 || K) && this.buaDoi(A, H)) return true;
    const m = p.target;
    if (K) return this.pkHai(K, m); // PK: bùa hại theo thẻ PK (người chơi phe kia cũng ra — không theo "dùng lên" của thẻ Kỹ năng)
    // mục tiêu của từng bùa hại (anh 03/11 — danh.haiMuc): "db" chỉ tinh anh / thủ lĩnh / Boss Sát thủ / Boss Hoàng Kim / boss khác; "nguoi" người chơi
    // (chưa có PK — không ra lên quái)
    const dacBiet = !!m && !!(m.boss || m.dacBiet || m.ta || m.sat || m.btg);
    if (m && m.alive) for (const [i, id] of (A.hai || []).entries()) {
      const muc = (A.haiMuc || [])[i] || "tat"; if (muc === "nguoi" || (muc === "db" && !dacBiet)) continue;
      const lv = id ? this.skLv(id) : 0; if (lv < 1) continue;
      if ((m.curse || []).some((c) => c.id === id && c.until > this.time + 1)) continue;
      const thu = (m.buaThu = m.buaThu || {}); if (thu[id] && this.time - thu[id] < 3) continue;
      if (ldist(p.x, p.y, m.x, m.y) > Math.min(this.skRange(id, lv), laBoss(m) ? BOSS_TAM * SCALE : Infinity) + m.radius || !this.skCan(id).ok) continue; // boss: bùa hại trong BOSS_TAM (anh 16/11)
      thu[id] = this.time; this.castStart(id, lv, m, null); return true;
    }
    return false;
  }
  // có địch (quái đánh được / người, bot, quân phe kia trong Tống Kim) còn sống trong R quanh mình (Trợ Thủ — chiêu 120 tác dụng vùng)
  coDichGan(R) {
    const p = this.player;
    if (this.tk) return this.tkDichCua(this.tk.phe).some((e) => e !== p && ldist(p.x, p.y, e.x, e.y) <= R);
    return this.mobs.some((m) => m.alive && !m.dummy && !m.an && ldist(p.x, p.y, m.x, m.y) <= R);
  }
  // Trợ Thủ "Bùa lợi cho đồng đội" (anh 02/11 "thêm tùy chọn buff bùa lợi cho đồng đội trong pt"): bùa lợi đã chọn mà client cho dùng lên người
  // khác (skills.json target.ally — Côn Lôn Thanh Phong phù / Thiên Thanh Địa Trọc / Nhất Khí Tam Thanh, Thiếu Lâm Bất Động Minh Vương) -> đồng
  // đội cùng bãi, còn sống, đứng trong tầm chiêu mà mình chưa dùng lên họ (hoặc còn ≤ 3 giây) thì quay về phía họ dùng; chiêu hồi máu của ô hồi
  // máu (Nga My Từ Hàng Phổ Độ) -> đồng đội sinh lực dưới % của ô đó (mỗi người cách ≥ 3 giây). Máy họ cộng bùa ở cấp của mình (castFire ->
  // main.js onBuaDoi -> may-chu/to-doi.js "buaDoi" -> buaTuDoi). Trả true khi vừa ra chiêu
  buaDoi(A, H) {
    // hồi máu đồng đội (anh 03/11 — danh.hoiDoi { on, pct }, chiêu của ô hồi máu): riêng 1 ô, không cần bật "Bùa lợi cho đồng đội"; làm trước bùa,
    // người sinh lực thấp nhất trước
    const D = this.hero.auto && this.hero.auto.doi, p = this.player, db = this.P.skillDb, HD = A.hoiDoi;
    const coBua = !!(D && D.bua), coHoi = !!(HD && HD.on && H && H.id && db && !(db[H.id] || {}).aura);
    if ((!coBua && !coHoi) || !this.doiTen || !this.doiTen.size || !db || !this.chiaBuff()) return false; // bãi train bản riêng: không bùa / hồi máu lên người khác
    const da = (this.daBuaDoi = this.daBuaDoi || new Map()); // tên đồng đội -> Map(mã bùa -> lúc dùng lại được)
    // Vượt Ải / Viêm Đế (anh 18/11 — "8 người thì tự buff 3 bùa cho mỗi nhân vật, buff liên tục, rất bất hợp lý"): bùa vùng (vocong.js BUA_VUNG_AI) mình tự dùng
    // đã lan cho cả đội quanh mình (buaVungDoi) -> không quay sang dùng riêng từng người; chỉ giữ bùa của mình (vòng bùa ở trên)
    const ds = [...(coHoi ? [[H.id, HD.pct || 50]] : []), ...(coBua ? (A.bua || []).filter((id) => id && !(this.buaVungAi && BUA_VUNG_AI.has(+id))).map((id) => [id, 0]) : [])];
    if (!ds.length) return false;
    const tv = [...this.doiTen].sort((a, b) => ((this.others.get(a) || {}).hp ?? 100) - ((this.others.get(b) || {}).hp ?? 100));
    for (const ten of tv) {
      const e = this.others.get(ten);
      if (!e || !(e.hp > 0) || e.act === "die") { da.delete(ten); continue; } // chết / không ở bãi: bùa đã mất, gặp lại thì dùng lại
      const M = da.get(ten) || da.set(ten, new Map()).get(ten), d = ldist(p.x, p.y, e.x, e.y);
      for (const [id, pct] of ds) {
        const s = db[id]; if (!s || !s.target || !s.target.ally || this.skLv(id) < 1 || d > (s.radius || 400) * SCALE) continue;
        if (pct ? e.hp >= pct || (M.get(id) || 0) > this.time : (M.get(id) || 0) - this.time > 3) continue;
        if (!this.skCan(id).ok) continue;
        this.castStart(id, this.skLv(id), null, [e.x, e.y]); if (p.cast) p.cast.ally = ten;
        M.set(id, this.time + (pct ? 3 : this.buffDur(id)));
        return true;
      }
    }
    return false;
  }
  // bùa lợi đồng đội vừa dùng lên mình (main.js "buaDoi" — máy chủ đã kiểm cùng đội, cùng bãi): như mình dùng bùa đó ở cấp của người dùng
  buaTuDoi(id, lv) {
    const s = this.P.skillDb && this.P.skillDb[id];
    if (!this.P.vc || !s || !s.target || !s.target.ally || !(lv > 0) || this.player.hp <= 0 || !this.chiaBuff()) return; // bản riêng của bãi train: không nhận (chiaBuff)
    this.buffOn(+id, Math.min(lv | 0, 40));
    const b = this.player.buffs.get(+id); if (b) b.tuDoi = 1; // bùa của đồng đội: sang bản riêng của bãi train thì bỏ (main.js loadZone — soát 06/11)
  }
  // chuột phải: chiêu ô tay phải — bùa lợi: dùng lên mình; tấn công / bùa hại: quái dưới chuột (1 lần), đất: tung NGAY vào chỗ trỏ như
  // Shift + chuột trái (castAt — anh 26/10; bản đầu đi bộ tới tầm rồi mới ra). Đoạn Hồn Thích: lướt ngay về hướng đó (tầm lướt 310 đơn vị)
  // Khinh công (anh 10/11 — engine KNpc::NewJump / ServeJump / OnJump): nhảy thẳng tới điểm, 12 đơn vị mỗi vòng, xa nhất tầm 400; vật cản thường dừng trước vật cản, vật cản loại nhảy
  // (map.nhayQua) bay qua được; chỉ đáp xuống ô đi được cùng vùng với chỗ nhảy (không sang bờ bên kia Phong Lăng Độ, không kẹt trong vách — engine không xét, S1 thêm để khỏi kẹt)
  khinhCong(x, y) {
    const p = this.player, M = this.map;
    if (p.hp <= 0 || p.jump || p.dash) return true;
    if (this.riding()) { this.skMsg("Đang cưỡi ngựa thì Khinh công không dùng được. Xuống ngựa đi!"); return true; }
    if (p.act === "attack" || (p.act === "hurt" && p.t < (p.hurtDur ?? DUR.hurt))) { p.queueAt = { id: KC_ID, pt: [x, y] }; return true; }
    if (p.st < KC_PHI) { this.skMsg("Thể lực không đủ. Nghỉ đi, đừng cố."); return true; }
    const V = 12 * SCALE, dx = x - p.x, dy = (y - p.y) * 2, L = Math.hypot(dx, dy); if (L < 1) return true;
    const ux = dx / L, uy = dy / L, n = Math.floor(Math.min(L, 400 * SCALE) / V), vung = M.vung(p.x, p.y);
    let ok = 0;
    for (let i = 1; i <= n; i++) {
      const tx = p.x + ux * V * i, ty = p.y + (uy * V * i) / 2;
      if (!M.nhayQua(tx, ty)) break;
      if (M.walkable(tx, ty) && (vung < 0 || M.vung(tx, ty) === vung)) ok = i;
    }
    if (ok < 1) { this.skMsg("Chỗ đó nhảy không tới. Chọn chỗ khác đi."); return true; }
    if (p.sit) this.sit(false);
    p.st = Math.max(0, p.st - KC_PHI);
    p.target = null; p.path = null; p.goal = null; p.talkTo = null; p.loot = null; p.once = null; p.manual = true;
    p.dir = dirOf(dx, dy);
    p.jump = { map: M, x0: p.x, y0: p.y, ux, uy: uy / 2, v: V * 18, n: ok, t: 0, dur: ok / 18 };
    this.setAct(p, "jump");
    return true;
  }
  // 1 nhịp khinh công (updateHero): bay đều tới chỗ đáp, không bị đánh gián đoạn giữa không trung (giữa đường có thể đang trên vách — ngắt là kẹt); chết thì thôi
  jumpTick(p, dt) {
    const J = p.jump;
    if (p.hp <= 0 || J.map !== this.map) { p.jump = null; return; }
    J.t += dt;
    const k = Math.min(J.t, J.dur);
    p.x = J.x0 + J.ux * J.v * k; p.y = J.y0 + J.uy * J.v * k;
    if (J.t >= J.dur) { p.jump = null; p.manual = false; if (p.act === "jump") this.setAct(p, "stand"); }
  }
  useRight(mob, x, y) {
    const p = this.player, id = this.hero.oChieu && this.hero.oChieu.phai, s = id && this.skDef(id);
    if (!s || p.hp <= 0 || !this.P.vc) return false;
    if (kindOf(s, this.P.skillDb) === "aura") { this.skMsg(`${s.n}: vòng sáng đang bật (ô tay phải) — đừng tắt bừa.`); return true; }
    return this.castAt(id, mob, x, y);
  }
  // Shift + chuột trái (client Mouse_Force0 — anh 26/10): chiêu ô tay trái vào quái dưới chuột hoặc vào khoảng không chỗ trỏ; ô trái trống
  // (đòn thường): có quái thì đánh, không thì vung tay về hướng đó
  useLeft(mob, x, y) {
    const p = this.player, id = this.hero.oChieu && this.hero.oChieu.trai, s = id && this.skDef(id);
    if (p.hp <= 0) return false;
    if (this.camVc) { this.skMsg(this.camVc); return true; } // đường đua (duangua.js): không đòn / chiêu
    if (s && this.P.vc) return this.castAt(id, mob, x, y);
    if (mob) { this.clickMob(mob); return true; }
    if (p.act === "attack" || p.dash) return true;
    if (p.an) { this.skMsg("Khu vực an toàn — cấm đánh nhau. Muốn đánh thì ra ngoài."); return true; } // trong thôn / thành (map.an): không vung đòn
    if (p.sit) this.sit(false);
    p.target = null; p.path = null; p.goal = null; p.manual = true;
    p.dir = dirOf(x - p.x, (y - p.y) * 2); this.setAct(p, "attack"); p.attack = p.attack === "Attack1" ? "Attack2" : "Attack1"; p.atkN = (p.atkN || 0) + 1; p.hitDone = false;
    return true;
  }
  // ra chiêu id không cần mục tiêu (Shift + chuột trái, phím ô dùng nhanh — anh 26/10): có quái dưới chuột thì đánh con đó (đi tới tầm như
  // bấm quái); không thì như engine KNpc::DoSkill với điểm đất — ra NGAY theo hướng con trỏ, không chạy tới tầm; điểm xa hơn tầm chiêu
  // thì lấy điểm ở mép tầm trên đường tới đó. Đang vung đòn / bị đánh: chờ xong (queueAt). Bùa lợi: lên mình; vòng sáng: bên gọi tự lo
  castAt(id, mob, x, y) {
    const p = this.player, s = this.skDef(id);
    if (!s || p.hp <= 0 || !this.P.vc) return false;
    if (this.camVc) { this.skMsg(this.camVc); return true; } // đường đua (duangua.js): cấm mọi võ công — cả Khinh công, di hình, bùa
    const kind = kindOf(s, this.P.skillDb);
    if (kind === "jump") return this.khinhCong(x, y);
    if (kind === "buff") { const ok = this.castSelf(id); if (ok) { p.target = null; p.path = null; p.goal = null; p.loot = null; p.talkTo = null; } return ok; } // bùa tay phải: ra bùa xong thì đứng yên — hủy lệnh đi/đánh cũ (chủ server 23/11/2026)
    const c = this.skCan(id); if (!c.ok) { this.skMsg(c.why); return true; }
    if (p.sit) this.sit(false);
    // di hình (Mê Ảnh Tung): tới ngay chỗ trỏ / con quái dưới chuột
    if (kind === "move") { if (p.act === "attack" || p.dash) return true; this.castStart(id, this.skLv(id), null, mob && mob.alive ? [mob.x, mob.y] : [x, y]); return true; }
    if (mob && mob.alive) { this.clickMob(mob); p.once = id; return true; }
    if (p.dash) return true;
    if (p.an) { this.skMsg("Khu vực an toàn — cấm đánh nhau. Muốn đánh thì ra ngoài."); return true; } // trong thôn / thành (map.an): không tung chiêu vào khoảng không
    if (p.act === "attack" || (p.act === "hurt" && p.t < (p.hurtDur ?? DUR.hurt))) { p.queueAt = { id, pt: [x, y] }; return true; }
    const lv = this.skLv(id), R = this.skRange(id, lv), d = ldist(p.x, p.y, x, y);
    if (d > R) { x = p.x + ((x - p.x) * R) / d; y = p.y + ((y - p.y) * R) / d; }
    // ra chiêu vào khoảng không: hủy lệnh đi/đánh/nhặt/nói chuyện cũ — khỏi tự chạy tiếp sau khi ra chiêu (chủ server 23/11/2026)
    p.target = null; p.path = null; p.goal = null; p.loot = null; p.talkTo = null;
    this.castStart(id, lv, null, [x, y]);
    return true;
  }
}

installVoCong(World);
installNhanVatMay(World);
installTkBot(World); // Tống Kim — bot + PK (anh 05/11 — src/game/tkbot.js)
