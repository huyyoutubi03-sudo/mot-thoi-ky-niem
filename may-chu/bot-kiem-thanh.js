"use strict";
/* Bot kiểm thành (Huy 16/12/2026): 45 bot ĐỨNG YÊN NGOÀI tường/hào Biện Kinh (đợt 45: Huy 18:45 16/12/2026 ảnh 224/197 đứng trên mặt tường, hào cả trong lẫn ngoài — "dời nó ra ngoài chứ"; dời thêm 200px vuông góc ra ngoài, dot50 doi gan tuong hon theo Huy 01:29 (con ~300px tu truc tuong, van ngoai hao, khong tren tuong), ngoai bo hao ngoai, không đứng trên mặt tường/trong thành. Hào phía TRONG thành là lỗi đã ghi nhận, chưa sửa trong đợt dời bot này), mỗi con bao một
   đoạn: 41 bot vòng tường cách nhau 767-849 (logic) bao kín 4 cạnh/4 góc + 4 bot cổng gốc, để vào màn hình từng bot chụp/kiểm nhanh.
   Lớp riêng, mặc định TẮT: chỉ bật khi VL_BOT_KIEM_THANH=1. Không liên quan dàn bot thường:
   bot-tu-duy vẫn ẩn tạm (VL_HIEN_BOT + VL_BOT_TU_DUY), bot kiểm thành không đi/chat/đánh,
   không tự sinh quái, không ghi nhớ. Tài khoản nội bộ botkt001..045 (npc=1, mật khẩu ngẫu
   nhiên không ai biết, admin=false kể cả khi là tài khoản đầu tiên của máy staging).
   "Vào màn hình bot" = client dịch chuyển nhân vật test tới điểm vào NGOÀI hào cạnh bot (lệch dọc tường 160px khỏi thân bot, cung khoang ngoai ~300px, đáp đúng điểm không snap/landingPoint kéo lên mặt tường; Sứ giả 11 vòng
   -> Kiểm thành 45 bot, src/game/main.js DIEM_KIEM_THANH: tọa độ bot khớp dưới đây + điểm vào): camera, bake
   chunk, nhãn, quái quanh đó đúng như màn hình bot thấy. Không đăng nhập 45 tài khoản bot. */
const crypto = require("crypto");
const D = require("./du-lieu"), TG = require("./the-gioi");

const BAT = () => process.env.VL_BOT_KIEM_THANH === "1";
// x,y = chỗ bot đứng NGOÀI hào/bờ ngoài (dot50 ~300px vuong goc tu truc tuong tx,ty; hao ngoai ket thuc ~+125px nen bot ngoai bo ~175px, thay het doan thanh trong khung);
// tx,ty = điểm tường/cổng bot bao; dir = hướng mặt quay vào tường (huongDi bot-tu-duy).
const DIEM = [
  { ten: "KiemThanh01", doan: "Cạnh Đông Bắc 1/9 · Góc Bắc", nhom: "Cạnh Đông Bắc", x: 16780, y: 6002, tx: 16510, ty: 6204, dir: 1 },
  { ten: "KiemThanh02", doan: "Cạnh Đông Bắc 2/9", nhom: "Cạnh Đông Bắc", x: 17310, y: 6279, tx: 17040, ty: 6481, dir: 1 },
  { ten: "KiemThanh03", doan: "Cạnh Đông Bắc 3/9", nhom: "Cạnh Đông Bắc", x: 17840, y: 6557, tx: 17570, ty: 6759, dir: 1 },
  { ten: "KiemThanh04", doan: "Cạnh Đông Bắc 4/9", nhom: "Cạnh Đông Bắc", x: 18370, y: 6834, tx: 18100, ty: 7036, dir: 1 },
  { ten: "KiemThanh05", doan: "Cạnh Đông Bắc 5/9", nhom: "Cạnh Đông Bắc", x: 18900, y: 7111, tx: 18630, ty: 7313, dir: 1 },
  { ten: "KiemThanh06", doan: "Cạnh Đông Bắc 6/9", nhom: "Cạnh Đông Bắc", x: 19430, y: 7389, tx: 19161, ty: 7591, dir: 1 },
  { ten: "KiemThanh07", doan: "Cạnh Đông Bắc 7/9", nhom: "Cạnh Đông Bắc", x: 19960, y: 7666, tx: 19691, ty: 7868, dir: 1 },
  { ten: "KiemThanh08", doan: "Cạnh Đông Bắc 8/9", nhom: "Cạnh Đông Bắc", x: 20490, y: 7943, tx: 20221, ty: 8145, dir: 1 },
  { ten: "KiemThanh09", doan: "Cạnh Đông Bắc 9/9", nhom: "Cạnh Đông Bắc", x: 21020, y: 8221, tx: 20751, ty: 8423, dir: 1 },
  { ten: "KiemThanh10", doan: "Cạnh Đông Nam 1/12 · Góc Đông", nhom: "Cạnh Đông Nam", x: 21547, y: 8904, tx: 21281, ty: 8700, dir: 3 },
  { ten: "KiemThanh11", doan: "Cạnh Đông Nam 2/12", nhom: "Cạnh Đông Nam", x: 20961, y: 9202, tx: 20695, ty: 8998, dir: 3 },
  { ten: "KiemThanh12", doan: "Cạnh Đông Nam 3/12", nhom: "Cạnh Đông Nam", x: 20376, y: 9500, tx: 20110, ty: 9296, dir: 3 },
  { ten: "KiemThanh13", doan: "Cạnh Đông Nam 4/12", nhom: "Cạnh Đông Nam", x: 19790, y: 9798, tx: 19524, ty: 9595, dir: 3 },
  { ten: "KiemThanh14", doan: "Cạnh Đông Nam 5/12", nhom: "Cạnh Đông Nam", x: 19204, y: 10097, tx: 18938, ty: 9893, dir: 3 },
  { ten: "KiemThanh15", doan: "Cạnh Đông Nam 6/12", nhom: "Cạnh Đông Nam", x: 18618, y: 10395, tx: 18352, ty: 10191, dir: 3 },
  { ten: "KiemThanh16", doan: "Cạnh Đông Nam 7/12", nhom: "Cạnh Đông Nam", x: 18032, y: 10694, tx: 17766, ty: 10490, dir: 3 },
  { ten: "KiemThanh17", doan: "Cạnh Đông Nam 8/12", nhom: "Cạnh Đông Nam", x: 17447, y: 10992, tx: 17181, ty: 10788, dir: 3 },
  { ten: "KiemThanh18", doan: "Cạnh Đông Nam 9/12", nhom: "Cạnh Đông Nam", x: 16861, y: 11290, tx: 16595, ty: 11086, dir: 3 },
  { ten: "KiemThanh19", doan: "Cạnh Đông Nam 10/12", nhom: "Cạnh Đông Nam", x: 16275, y: 11588, tx: 16009, ty: 11384, dir: 3 },
  { ten: "KiemThanh20", doan: "Cạnh Đông Nam 11/12", nhom: "Cạnh Đông Nam", x: 15690, y: 11886, tx: 15424, ty: 11682, dir: 3 },
  { ten: "KiemThanh21", doan: "Cạnh Đông Nam 12/12", nhom: "Cạnh Đông Nam", x: 15104, y: 12184, tx: 14838, ty: 11981, dir: 3 },
  { ten: "KiemThanh22", doan: "Cạnh Tây Nam 1/8 · Góc Nam", nhom: "Cạnh Tây Nam", x: 13989, y: 12484, tx: 14252, ty: 12279, dir: 5 },
  { ten: "KiemThanh23", doan: "Cạnh Tây Nam 2/8", nhom: "Cạnh Tây Nam", x: 13389, y: 12184, tx: 13652, ty: 11978, dir: 5 },
  { ten: "KiemThanh24", doan: "Cạnh Tây Nam 3/8", nhom: "Cạnh Tây Nam", x: 12789, y: 11883, tx: 13053, ty: 11678, dir: 5 },
  { ten: "KiemThanh25", doan: "Cạnh Tây Nam 4/8", nhom: "Cạnh Tây Nam", x: 12190, y: 11582, tx: 12453, ty: 11377, dir: 5 },
  { ten: "KiemThanh26", doan: "Cạnh Tây Nam 5/8", nhom: "Cạnh Tây Nam", x: 11590, y: 11282, tx: 11854, ty: 11076, dir: 5 },
  { ten: "KiemThanh27", doan: "Cạnh Tây Nam 6/8", nhom: "Cạnh Tây Nam", x: 10990, y: 10981, tx: 11254, ty: 10776, dir: 5 },
  { ten: "KiemThanh28", doan: "Cạnh Tây Nam 7/8", nhom: "Cạnh Tây Nam", x: 10391, y: 10680, tx: 10654, ty: 10475, dir: 5 },
  { ten: "KiemThanh29", doan: "Cạnh Tây Nam 8/8", nhom: "Cạnh Tây Nam", x: 9791, y: 10380, tx: 10055, ty: 10175, dir: 5 },
  { ten: "KiemThanh30", doan: "Cạnh Tây Bắc 1/12 · Góc Tây", nhom: "Cạnh Tây Bắc", x: 9186, y: 9672, tx: 9455, ty: 9874, dir: 7 },
  { ten: "KiemThanh31", doan: "Cạnh Tây Bắc 2/12", nhom: "Cạnh Tây Bắc", x: 9774, y: 9366, tx: 10043, ty: 9568, dir: 7 },
  { ten: "KiemThanh32", doan: "Cạnh Tây Bắc 3/12", nhom: "Cạnh Tây Bắc", x: 10362, y: 9060, tx: 10631, ty: 9262, dir: 7 },
  { ten: "KiemThanh33", doan: "Cạnh Tây Bắc 4/12", nhom: "Cạnh Tây Bắc", x: 10950, y: 8754, tx: 11219, ty: 8956, dir: 7 },
  { ten: "KiemThanh34", doan: "Cạnh Tây Bắc 5/12", nhom: "Cạnh Tây Bắc", x: 11538, y: 8449, tx: 11807, ty: 8651, dir: 7 },
  { ten: "KiemThanh35", doan: "Cạnh Tây Bắc 6/12", nhom: "Cạnh Tây Bắc", x: 12126, y: 8143, tx: 12395, ty: 8345, dir: 7 },
  { ten: "KiemThanh36", doan: "Cạnh Tây Bắc 7/12", nhom: "Cạnh Tây Bắc", x: 12714, y: 7837, tx: 12982, ty: 8039, dir: 7 },
  { ten: "KiemThanh37", doan: "Cạnh Tây Bắc 8/12", nhom: "Cạnh Tây Bắc", x: 13302, y: 7531, tx: 13570, ty: 7733, dir: 7 },
  { ten: "KiemThanh38", doan: "Cạnh Tây Bắc 9/12", nhom: "Cạnh Tây Bắc", x: 13890, y: 7225, tx: 14158, ty: 7427, dir: 7 },
  { ten: "KiemThanh39", doan: "Cạnh Tây Bắc 10/12", nhom: "Cạnh Tây Bắc", x: 14478, y: 6920, tx: 14746, ty: 7122, dir: 7 },
  { ten: "KiemThanh40", doan: "Cạnh Tây Bắc 11/12", nhom: "Cạnh Tây Bắc", x: 15066, y: 6614, tx: 15334, ty: 6816, dir: 7 },
  { ten: "KiemThanh41", doan: "Cạnh Tây Bắc 12/12", nhom: "Cạnh Tây Bắc", x: 15654, y: 6308, tx: 15922, ty: 6510, dir: 7 },
  { ten: "KiemThanh42", doan: "Cổng Bắc", nhom: "4 cổng gốc", x: 19336, y: 7326, tx: 19175, ty: 7598, dir: 0 }, // dot47: doi +59/-48 (doc tuong + ra ngoai) khoi mai lau cong o/94+o/93 che than live46, khoang cach truc tuong 504->574, ngoai hao, cong trong khung
  { ten: "KiemThanh43", doan: "Cổng Đông", nhom: "4 cổng gốc", x: 15413, y: 11995, tx: 15289, ty: 11751, dir: 4 },
  { ten: "KiemThanh44", doan: "Cổng Nam", nhom: "4 cổng gốc", x: 12271, y: 11686, tx: 12515, ty: 11408, dir: 4 }, // dot47: doi -183/-14 (doc tuong + ra ngoai) khoi tan cay o/4+o/7 che than live46, khoang cach truc tuong 581->650, ngoai hao, cong/cau trong khung
  { ten: "KiemThanh45", doan: "Cổng Tây", nhom: "4 cổng gốc", x: 11702, y: 8396, tx: 11829, ty: 8640, dir: 0 },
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
  if (!BAT()) { console.log("[bot-kiem-thanh] TẮT (VL_BOT_KIEM_THANH=1 để bật 45 bot đứng ngoài hào thành)"); return null; }
  bots = dungDan();
  phat();
  hen = setInterval(() => phat(), 1000); // hiện diện hết hạn sau 6s (the-gioi BEN_MS): nhịp 1s là đủ, đứng yên không cần mốc dày
  if (hen.unref) hen.unref();
  console.log(`[bot-kiem-thanh] BẬT ${bots.length} bot đứng ngoài hào thành: ` + DIEM.map((d) => `${d.ten} ${d.doan} ${d.x},${d.y}`).join(" · "));
  return bots;
}
function dung() { if (hen) clearInterval(hen); hen = null; bots = []; }
module.exports = { batDau, dung, BAT, DIEM, _test: { dungDan, phat, get bots() { return bots; } } };
