"use strict";
/* Bot kiểm thành (Huy 16/12/2026): 45 bot ĐỨNG YÊN TRÊN MẶT TƯỜNG/sát trong thành Biện Kinh (đợt 53: Huy 07:59 17/12/2026 "cho bot đứng vào cái thành luôn mới thấy được chứ. đứng vậy cũng có thấy hết đâu mà sửa" — thay lệnh ngoài hào đợt 45/50; bot trên mặt tường như Tets04 trong ảnh Huy: cạnh sau lùi trong 180px iso, cạnh trước đúng trục (đo marker thân bot26/cổng Nam/cổng Bắc/góc), vào màn hình bot là đoạn tường/tháp/cổng giữa khung), mỗi con bao một
   đoạn: 41 bot vòng tường cách nhau 767-849 (logic) bao kín 4 cạnh/4 góc + 4 bot cổng gốc, để vào màn hình từng bot chụp/kiểm nhanh.
   Lớp riêng, mặc định TẮT: chỉ bật khi VL_BOT_KIEM_THANH=1. Không liên quan dàn bot thường:
   bot-tu-duy vẫn ẩn tạm (VL_HIEN_BOT + VL_BOT_TU_DUY), bot kiểm thành không đi/chat/đánh,
   không tự sinh quái, không ghi nhớ. Tài khoản nội bộ botkt001..045 (npc=1, mật khẩu ngẫu
   nhiên không ai biết, admin=false kể cả khi là tài khoản đầu tiên của máy staging).
   "Vào màn hình bot" = client dịch chuyển nhân vật test tới điểm vào TRÊN TƯỜNG cạnh bot (lệch dọc tường 220px iso khỏi thân bot, cùng độ lùi của bot, đáp đúng điểm không snap/landingPoint; Sứ giả 11 vòng
   -> Kiểm thành 45 bot, src/game/main.js DIEM_KIEM_THANH: tọa độ bot khớp dưới đây + điểm vào): camera, bake
   chunk, nhãn, quái quanh đó đúng như màn hình bot thấy. Không đăng nhập 45 tài khoản bot. */
const crypto = require("crypto");
const D = require("./du-lieu"), TG = require("./the-gioi");

const BAT = () => process.env.VL_BOT_KIEM_THANH === "1";
// x,y = chỗ bot đứng TRÊN mặt tường (dot53: truc tuong tx,ty + lui trong theo canh (DB/TB 180, DN/TN 0, goc lech doc tuong 320/goc Nam lui 320), than+ten khong khuất; diem vao main.js lech doc tuong 220px iso cung do lui);
// tx,ty = điểm tường/cổng bot bao; dir = hướng mặt quay vào tường (huongDi bot-tu-duy).
// dot65: live64 bot31 than thap chong mat dung (chan sat mep trong mat tuong canh thap goc Tay) -> doi -70/-35 ve tam mat tuong nhu dot63, diem vao giu nguyen.
// dot63: test live62 bot01/10/13/30 than/chan chong mat thap/tuong duoi mep (chan sat mep ngoai mat tren, depth ve sau tuong), bot ke dung ro -> doi 4 bot ve tam mat tren (01 -58/-86, 10 +56/-110, 13 -32/-62 vao trong, 30 -150/-20), diem vao main.js giu nguyen; cong Dong/bot22 khong doi.
// dot83: live82 bot04 than tren mat thap/vom, 19 sat bac thap, 22 mep trong mat thap goc Nam, 31 sat lan ngoai, 35/41 cung offset nhung 35 sat bac module -> doi 04 xuong tam loi, 19 lui khoi bac, 22 vao tam mat thap, 31 ve d177 nhu diem vao, 35 lui doc tuong 200 khoi bac; 41 giu (live82 giua loi). Diem vao main.js: 04 tam loi, 19/22 tam loi/mat thap, 35 lui cung, 43 ra duong ngoai cau.
// dot57: bot thap nhip B/C/C2 (3,5,8,9,26-28) va goc Nam 22 dua chan ve tam mat thap (dot56 dy chung lam bot26/27/29 dinh mat dung, 22 dap co/cay); bot17/23 giu nguyen (17 D/E dat, 23 tuong A dat).
const DIEM = [
  { ten: "KiemThanh01", doan: "Cạnh Đông Bắc 1/9 · Góc Bắc", nhom: "Cạnh Đông Bắc", x: 16543, y: 5896, tx: 16510, ty: 6204, dir: 1 },
  { ten: "KiemThanh02", doan: "Cạnh Đông Bắc 2/9", nhom: "Cạnh Đông Bắc", x: 17212, y: 6060, tx: 17040, ty: 6481, dir: 1 },
  { ten: "KiemThanh03", doan: "Cạnh Đông Bắc 3/9", nhom: "Cạnh Đông Bắc", x: 17372, y: 6418, tx: 17570, ty: 6759, dir: 1 },
  { ten: "KiemThanh04", doan: "Cạnh Đông Bắc 4/9", nhom: "Cạnh Đông Bắc", x: 17970, y: 6823, tx: 18100, ty: 7036, dir: 1 },
  { ten: "KiemThanh05", doan: "Cạnh Đông Bắc 5/9", nhom: "Cạnh Đông Bắc", x: 18500, y: 6819, tx: 18630, ty: 7313, dir: 1 },
  { ten: "KiemThanh06", doan: "Cạnh Đông Bắc 6/9", nhom: "Cạnh Đông Bắc", x: 19031, y: 7303, tx: 19161, ty: 7591, dir: 1 },
  { ten: "KiemThanh07", doan: "Cạnh Đông Bắc 7/9", nhom: "Cạnh Đông Bắc", x: 19561, y: 7590, tx: 19691, ty: 7868, dir: 1 },
  { ten: "KiemThanh08", doan: "Cạnh Đông Bắc 8/9", nhom: "Cạnh Đông Bắc", x: 20090, y: 7631, tx: 20221, ty: 8145, dir: 1 },
  { ten: "KiemThanh09", doan: "Cạnh Đông Bắc 9/9", nhom: "Cạnh Đông Bắc", x: 20621, y: 7991, tx: 20751, ty: 8423, dir: 1 },
  { ten: "KiemThanh10", doan: "Cạnh Đông Nam 1/12 · Góc Đông", nhom: "Cạnh Đông Nam", x: 21113, y: 8304, tx: 21281, ty: 8700, dir: 3 },
  { ten: "KiemThanh11", doan: "Cạnh Đông Nam 2/12", nhom: "Cạnh Đông Nam", x: 20695, y: 8728, tx: 20695, ty: 8998, dir: 3 },
  { ten: "KiemThanh12", doan: "Cạnh Đông Nam 3/12", nhom: "Cạnh Đông Nam", x: 20110, y: 9026, tx: 20110, ty: 9296, dir: 3 },
  { ten: "KiemThanh13", doan: "Cạnh Đông Nam 4/12", nhom: "Cạnh Đông Nam", x: 19491, y: 9263, tx: 19524, ty: 9595, dir: 3 },
  { ten: "KiemThanh14", doan: "Cạnh Đông Nam 5/12", nhom: "Cạnh Đông Nam", x: 18938, y: 9623, tx: 18938, ty: 9893, dir: 3 },
  { ten: "KiemThanh15", doan: "Cạnh Đông Nam 6/12", nhom: "Cạnh Đông Nam", x: 18352, y: 9921, tx: 18352, ty: 10191, dir: 3 },
  { ten: "KiemThanh16", doan: "Cạnh Đông Nam 7/12", nhom: "Cạnh Đông Nam", x: 17766, y: 10220, tx: 17766, ty: 10490, dir: 3 },
  { ten: "KiemThanh17", doan: "Cạnh Đông Nam 8/12", nhom: "Cạnh Đông Nam", x: 17180, y: 10518, tx: 17181, ty: 10788, dir: 3 },
  { ten: "KiemThanh18", doan: "Cạnh Đông Nam 9/12", nhom: "Cạnh Đông Nam", x: 16595, y: 10816, tx: 16595, ty: 11086, dir: 3 },
  { ten: "KiemThanh19", doan: "Cạnh Đông Nam 10/12", nhom: "Cạnh Đông Nam", x: 15974, y: 11234, tx: 16009, ty: 11384, dir: 3 },
  { ten: "KiemThanh20", doan: "Cạnh Đông Nam 11/12", nhom: "Cạnh Đông Nam", x: 15424, y: 11412, tx: 15424, ty: 11682, dir: 3 },
  { ten: "KiemThanh21", doan: "Cạnh Đông Nam 12/12", nhom: "Cạnh Đông Nam", x: 14837, y: 11711, tx: 14838, ty: 11981, dir: 3 },
  { ten: "KiemThanh22", doan: "Cạnh Tây Nam 1/8 · Góc Nam", nhom: "Cạnh Tây Nam", x: 14293, y: 11879, tx: 14252, ty: 12279, dir: 5 },
  { ten: "KiemThanh23", doan: "Cạnh Tây Nam 2/8", nhom: "Cạnh Tây Nam", x: 13652, y: 11708, tx: 13652, ty: 11978, dir: 5 },
  { ten: "KiemThanh24", doan: "Cạnh Tây Nam 3/8", nhom: "Cạnh Tây Nam", x: 12883, y: 11321, tx: 13053, ty: 11678, dir: 5 },
  { ten: "KiemThanh25", doan: "Cạnh Tây Nam 4/8", nhom: "Cạnh Tây Nam", x: 12453, y: 11107, tx: 12453, ty: 11377, dir: 5 },
  { ten: "KiemThanh26", doan: "Cạnh Tây Nam 5/8", nhom: "Cạnh Tây Nam", x: 11853, y: 10626, tx: 11854, ty: 11076, dir: 5 },
  { ten: "KiemThanh27", doan: "Cạnh Tây Nam 6/8", nhom: "Cạnh Tây Nam", x: 11254, y: 10273, tx: 11254, ty: 10776, dir: 5 },
  { ten: "KiemThanh28", doan: "Cạnh Tây Nam 7/8", nhom: "Cạnh Tây Nam", x: 10580, y: 9933, tx: 10654, ty: 10475, dir: 5 },
  { ten: "KiemThanh29", doan: "Cạnh Tây Nam 8/8", nhom: "Cạnh Tây Nam", x: 10055, y: 9905, tx: 10055, ty: 10175, dir: 5 },
  { ten: "KiemThanh30", doan: "Cạnh Tây Bắc 1/12 · Góc Tây", nhom: "Cạnh Tây Bắc", x: 9657, y: 9401, tx: 9455, ty: 9874, dir: 7 },
  { ten: "KiemThanh31", doan: "Cạnh Tây Bắc 2/12", nhom: "Cạnh Tây Bắc", x: 10109, y: 9334, tx: 10043, ty: 9568, dir: 7 },
  { ten: "KiemThanh32", doan: "Cạnh Tây Bắc 3/12", nhom: "Cạnh Tây Bắc", x: 10762, y: 9054, tx: 10631, ty: 9262, dir: 7 },
  { ten: "KiemThanh33", doan: "Cạnh Tây Bắc 4/12", nhom: "Cạnh Tây Bắc", x: 11350, y: 8748, tx: 11219, ty: 8956, dir: 7 },
  { ten: "KiemThanh34", doan: "Cạnh Tây Bắc 5/12", nhom: "Cạnh Tây Bắc", x: 11937, y: 8443, tx: 11807, ty: 8651, dir: 7 },
  { ten: "KiemThanh35", doan: "Cạnh Tây Bắc 6/12", nhom: "Cạnh Tây Bắc", x: 12324, y: 8182, tx: 12395, ty: 8345, dir: 7 },
  { ten: "KiemThanh36", doan: "Cạnh Tây Bắc 7/12", nhom: "Cạnh Tây Bắc", x: 13113, y: 7831, tx: 12982, ty: 8039, dir: 7 },
  { ten: "KiemThanh37", doan: "Cạnh Tây Bắc 8/12", nhom: "Cạnh Tây Bắc", x: 13701, y: 7525, tx: 13570, ty: 7733, dir: 7 },
  { ten: "KiemThanh38", doan: "Cạnh Tây Bắc 9/12", nhom: "Cạnh Tây Bắc", x: 14289, y: 7219, tx: 14158, ty: 7427, dir: 7 },
  { ten: "KiemThanh39", doan: "Cạnh Tây Bắc 10/12", nhom: "Cạnh Tây Bắc", x: 14876, y: 6914, tx: 14746, ty: 7122, dir: 7 },
  { ten: "KiemThanh40", doan: "Cạnh Tây Bắc 11/12", nhom: "Cạnh Tây Bắc", x: 15464, y: 6608, tx: 15334, ty: 6816, dir: 7 },
  { ten: "KiemThanh41", doan: "Cạnh Tây Bắc 12/12", nhom: "Cạnh Tây Bắc", x: 16028, y: 6255, tx: 15922, ty: 6510, dir: 7 },
  { ten: "KiemThanh42", doan: "Cổng Bắc", nhom: "4 cổng gốc", x: 19045, y: 7660, tx: 19175, ty: 7598, dir: 0 }, // dot47: doi +59/-48 (doc tuong + ra ngoai) khoi mai lau cong o/94+o/93 che than live46, khoang cach truc tuong 504->574, ngoai hao, cong trong khung
  { ten: "KiemThanh43", doan: "Cổng Đông", nhom: "4 cổng gốc", x: 15410, y: 11839, tx: 15289, ty: 11751, dir: 4 }, // dot74 ra giua cau cong Dong (cu trong vom/ua cua do, live73 khong thay than+ten)
  { ten: "KiemThanh44", doan: "Cổng Nam", nhom: "4 cổng gốc", x: 12400, y: 11475, tx: 12515, ty: 11408, dir: 4 }, // dot74 ra giua cau cong Nam (cu trong vom, live73 than bi sap/cong che chi con ten)
  { ten: "KiemThanh45", doan: "Cổng Tây", nhom: "4 cổng gốc", x: 11958, y: 8702, tx: 11829, ty: 8640, dir: 0 },
];

let hen = null, bots = [];
function dungDan() {
  // đợt 46: bọc từng bot — đợt 44/45 taoTk botkt bị cổng chỉ-test chặn, lỗi bot đầu làm sập cả dàn (0 bot hiện thân/tên trên live)
  return DIEM.flatMap((d, i) => { try {
    const tenTk = "botkt" + String(i + 1).padStart(3, "0");
    let tk = D.docTk(tenTk);
    if (!tk) tk = D.taoTk(tenTk, crypto.randomBytes(12).toString("hex"), false);
    let doi = false;
    if (tk.admin) { tk.admin = false; doi = true; } // taoTk cho tài khoản đầu tiên làm admin: bot kiểm thành không bao giờ admin
    if (!tk.npc) { tk.npc = 1; doi = true; }
    if (!tk.nv[0]) {
      tk.nv[0] = { v: 1, slot: 0, name: d.ten, server: 1, lvl: 200, exp: 0, gold: 0, bag: [], equip: {}, looks: {},
        uN: 0, locDo: 0, sex: i % 2 ? "f" : "m", series: i % 5, fac: null, facKey: null,
        created: Date.now(), last: Date.now(), attr: {}, skills: {}, books: [] };
      doi = true;
    }
    if (doi) D.ghiTk(tk);
    return [{ tk, d }];
  } catch (e) { console.error(`[bot-kiem-thanh] ${d.ten} không dựng được:`, e.message); return []; } });
}
function phat(now = Date.now()) {
  for (const { tk, d } of bots) {
    try {
      TG.datBot(tk, { o: 0, tin: null, s: { zone: 37, lvl: 200, look: {}, hp: 100, mp: 100,
        tr: [[now, d.x, d.y, d.dir, "stand", 0, 1, 0]] } });
    } catch (e) { /* một bot lỗi không làm sập dàn kiểm thành */ }
  }
}
function batDau() {
  if (!BAT()) { console.log("[bot-kiem-thanh] TẮT (VL_BOT_KIEM_THANH=1 để bật 45 bot đứng trên mặt tường thành)"); return null; }
  bots = dungDan();
  phat();
  hen = setInterval(() => phat(), 1000); // hiện diện hết hạn sau 6s (the-gioi BEN_MS): nhịp 1s là đủ, đứng yên không cần mốc dày
  if (hen.unref) hen.unref();
  console.log(`[bot-kiem-thanh] BẬT ${bots.length} bot đứng trên mặt tường thành: ` + DIEM.map((d) => `${d.ten} ${d.doan} ${d.x},${d.y}`).join(" · "));
  return bots;
}
function dung() { if (hen) clearInterval(hen); hen = null; bots = []; }
module.exports = { batDau, dung, BAT, DIEM, _test: { dungDan, phat, get bots() { return bots; } } };
