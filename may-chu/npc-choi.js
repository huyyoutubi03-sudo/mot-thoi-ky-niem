// NPC chơi như người thật — 170 NHÂN VẬT (kế hoạch ke-hoach-npc-170-nhan-vat.md).
// Mỗi bot = 1 tài khoản thật + 1 nhân vật thật, đóng vai client phía máy chủ: gửi nhịp hiện diện qua
// the-gioi.js nhip, giết quái / nhặt đồ qua đúng luật do.js gietQuai/nhat, bày sạp qua đúng luật
// cho-troi.js lam. Không sửa ma-qua.js / do.js. Bảng chiêu suy lúc chạy bằng may-chu/npc-bang-chieu.js
// (dữ liệu thật skills.json + rules.js + luyen-ky-nang.json); cấu hình 170 bot ở npc-choi-config.json
// (tên, phái, nhánh, bãi train, chỗ sạp — sinh bởi kiem-170-2611/gen-config-170.mjs).
// Chỉ chạy khi VL_NPC_CHOI=1. Mặc định TẮT. VL_NPC_CHOI_SO: số bot tối đa (mặc định 170).
// VL_NPC_CHOI_HIEN: nhịp hiện diện của mỗi bot, ms (mặc định 1500 — chia lát 500ms).
// VL_NPC_CHOI_CHAT_CHUNG: tiết lưu trả lời/rao kênh chung cho cả bầy bot, ms (mặc định 30000 — lệnh Huy 12:39 26/11).
// RESET LV1 + HÃM TỐC (lệnh Huy 18:42–18:52 ngày 26/11/2026 — bot sống như người chơi thật):
// VL_NPC_CHOI_CAP1: tạo bot mới từ cấp 1 (mặc định BẬT; = "0" mới tạo kiểu MAXPING cũ — chỉ
//   dùng khi kiểm hồi quy / rollback, là đặc quyền còn lại, chờ Huy quyết xóa hẳn).
// VL_NPC_CHOI_EXP_NGAY: trần tổng exp 1 bot nhận trong 1 ngày VN (mặc định 1.000.000.000;
//   = "0" là không giới hạn — chỉ dùng để đo). Chạm trần thì bot về thành bày sạp/ngồi chơi,
//   không giết quái, không vào hoạt động, tới ngày mới mới train tiếp.
// VL_NPC_CHOI_DO=1: chế độ đo lường (chỉ máy thử): bỏ hoạt động + sạp, bãi/cấp lấy từ config đo,
//   ghi số liệu giết/chết/mua vào $VL_DU_LIEU/do-luong/*.jsonl. Mặc định TẮT.
// LUẬT AN TOÀN test1 (sửa 26/11/2026 — trước đây chặn chỉ vì FILE tài khoản test1 tồn tại, nên trên
// máy chủ live không bao giờ chạy được): chỉ từ chối KHỞI ĐỘNG khi test1 đang có PHIÊN ĐANG CHƠI
// (hiện diện còn mới trong the-gioi.js). File tồn tại + bật VL_NPC_CHOI=1 tường minh thì KHÔNG chặn.
// Đang bị chặn vì test1 chơi thì thử lại mỗi 60 giây cho tới khi test1 rời game.
// CHIẾN ĐẤU: bot có máu / nội lực THẬT tính bằng đúng luật chỉ số của game (rules.heroStats +
// itemdb.equipStats + vocong.skillB — cùng cách dựng Phân Thân ở nhanvatmay.js; ItemDB nạp từ đĩa
// vì máy chủ không có fetch trình duyệt). Khi bị đánh, bot đánh trả bằng chiêu đúng nhánh của mình,
// tôn trọng hồi chiêu, tốn nội lực, yêu cầu vũ khí và tầm đánh như người chơi; sát thương tính bằng
// đúng công thức client (vocong.js skDamage: vật lý + ngũ hành theo kháng, tương khắc, hỗ trợ,
// nội công, chí mạng). Quái đánh tới chết rồi train tiếp; người chơi thì bot chỉ tự vệ, không chủ
// động PK, không đuổi quá dây (leash) quanh chỗ bị đánh. Chết thì theo đúng luật chết của game
// (do.js chet) rồi hồi sinh ở thành và train tiếp.
// GIỚI HẠN KIẾN TRÚC: máu người chơi bị đánh do CHÍNH MÁY CỦA NGƯỜI ĐÓ tự trừ (the-gioi.js chỉ giữ
// hiện diện, không giữ máu); ngoài Tống Kim / Lôi Đài không có đường nào để trình duyệt báo sát thương
// lên người khác. Đòn của người chơi lên bot đi qua MÓC BÁO ĐÒN nhanBaoDon() (Huy duyệt 25/11/2026):
// trình duyệt gửi kèm nhịp { npcHit: [[seq, chiêu, x, y, t], ...] } (world.js npcHit — chỉ sự kiện,
// KHÔNG gửi số sát thương, KHÔNG gửi đích — client chỉ theo dõi được 1 thực thể _npcChoi), máy chủ
// PHÂN GIẢI ĐÍCH = bot gần vị trí người đánh nhất cùng bãi (trong các bot đang train), kiểm tra chống
// giả rồi TỰ TÍNH sát thương và gọi nhanDon(); đòn đánh trả gửi lại cho người bị đánh kèm nhịp sau
// (layDanhCho -> api.js ket.npcDanh -> main.js npcDanhNhan).
// Đòn của quái lên bot thì mô phỏng ngay trong nhịp này bằng đúng rules.mobDamage (quái của bãi train,
// hệ số bãi canBang như client spawnMob), vì quái của mỗi máy là riêng, máy chủ không giữ quái chung.
// TỌA ĐỘ TRAIN (sửa 26/11/2026): bản mẫu cũ đứng ở (15000, 9500) — NGOÀI khung 2688×2688 của bản đồ
// Dương Trung động nên người chơi thật không bao giờ nhìn thấy. Nay tâm train lấy từ các ô đi được thật
// của GameMap (cùng thuật toán vùng liên thông lớn nhất như client), rải đều khắp bãi.
//   batDau() / dung() / trangThai() / tuDong() (tự chạy khi có VL_NPC_CHOI=1 — chay-game.js gọi 1 dòng)
"use strict";
const CO = require("./co-tinh-nang"); // PA-5: 1 nguon co VL_*
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const D = require("./du-lieu");
const NAO = () => require("./nao-bot"); // Pha 1: não utility — nạp lười, tránh require vòng (nao-bot.js không require ngược file này)
const DO = require("./do");
const TG = require("./the-gioi");
const CHO = require("./cho-troi");
const NK = require("./nhat-ky");
const BC = require("./npc-bang-chieu");
const KT = require("./bot-kinh-te"); // vòng kinh tế bot (Huy chốt 00:36 27/11/2026): chấm điểm / giá theo chất / mua ở sạp
const GV = require("./gio-vn.js"); // giờ Việt Nam cho cửa sổ báo trước của tập trung hoạt động
const AIQL = require("./ai-quan-ly"); // AI quản lý trả lời khi được hỏi (Huy chốt 00:11 27/11/2026): chỉ chạy khi có khóa + VL_AI_QUAN_LY_BAT=1, không thì traLoi dùng câu mẫu như cũ
// Hoạt động (lệnh Huy 12:29 26/11): nạp lười như các module khác để khỏi vòng require
const BTG = () => require("./boss-tg");
const SN = () => require("./san-nhim");
const RTB = () => require("./ruong-tb");
const PQ = () => require("./phu-quy");
const BH = () => require("./bang-hoi"); // bang hội (Huy 16:08 28/11/2026): bot vào bang như người chơi thật
const PH = () => require("./phong-hoa");
const TK = () => require("./tong-kim");
const PLD = () => require("./phong-lang-do");
const CH = () => require("./chi-huy-tk"); // bảng chỉ huy tổ đội Tống Kim (Huy 22:09/22:21 27/11/2026) — gọi lười, tránh vòng require
const SAT = () => require("./sat-thu");
const DT = () => require("./da-tau");
const VAI = () => require("./vuot-ai");
const MC = () => require("./minh-chu");
const QCH = () => require("./quai-chung");
const ONL = () => require("./online");
const PD = () => require("./phuc-duyen");
const TLAM = () => require("./tu-lam");
const TD = () => require("./to-doi");
const TT = () => require("./ti-thi"); // tỷ võ trong thành (mobi-3011 mảnh 7): bot thăm dò lời mời như Vượt Ải thăm dò TD().cua()
const CS = () => require("./chuyen-sinh"); // chuyển sinh (Huy quyết Q6 13:49 ngày 27/11/2026): bot CÓ chuyển sinh — đi chuỗi nhiệm vụ như người chơi, trần ngày như nhau

const CFG_PATH = CO.doc("VL_NPC_CHOI_CONFIG") || path.join(__dirname, "npc-choi-config.json");
const CFG = JSON.parse(fs.readFileSync(CFG_PATH, "utf8"));
const Z_TOWN = 37; // Biện Kinh (thành, được bày sạp)
const Z_BL = 53; // Ba Lăng huyện (thôn, được bày sạp — 1 mớ bot bày ở đây cho vui, lệnh Huy 14:38 28/11/2026)
const TEN_THANH = { 37: "Biện Kinh", 53: "Ba Lăng" };
const O_THANH = (z) => z === Z_TOWN || z === Z_BL; // vùng an toàn thành/thôn: không bị đánh / không chọn làm mục tiêu
// ---------- TRẦN 10 CON / THÀNH + TRAIN TRẢI MAP (Huy lệnh 07:34 03/12/2026) ----------
// Trần thành là ĐẾM THEO NHỊP + CỔNG VÀO, không phải khóa cứng lúc dịch chuyển:
//  - cổng vào: nhánh "ve" / chuyển "nghi" kiểm tra demThanh() TRƯỚC khi dịch vào
//    thành; hết slot thì bot chết hồi sinh ngay tại bãi, bot về chuyến thì chờ ở
//    điểm train của nó (mode "veCho", tối đa 60 giây) rồi quay ra bãi; bot chạm
//    trần thì nghỉ chờ ngoài thành, không vào thành trong ngày.
//  - quét an toàn: vòng timer mỗi 4 nhịp (~6 giây) gọi tranQuetThanh() — bot nào
//    lọt vào thành bằng đường khác (hoạt động/_gn/dàn cảnh) mà vượt trần thì bị
//    điều ra ngoài.
//  - đếm CHỈ các mode ở thành làm việc/nghỉ (ve/ban/cho/nghi); bot đang hoạt động
//    (hd/tap/tỷ võ) được miễn — tập trung sự kiện theo luật tapVao thắng hết, sau
//    sự kiện ketThucHd đưa về bãi nên trần lại giữ được.
//  - thành/thôn được đếm: 2 thành về của bot (37/53) + mọi City/Capital/Country
//    trong maplist.json (bot có thể tới qua đường _gn/hoạt động thì vẫn đếm).
const TRANH_THANH_MAC = Math.max(1, +CO.doc("VL_NPC_CHOI_TRANH_THANH") || 10);
// ---------- KHO CÀI ĐẶT BOT TRAIN — CHỈNH TRÊN BẢNG ĐIỀU KHIỂN, KHÔNG SỬA CODE ----------
// Huy lệnh 09:26 + 09:28 ngày 03/12/2026: mọi thông số train/xoay tua/trần thành
// chỉnh được trên bảng F10 (tab Bot train) và qua API khóa bí mật, áp dụng ngay
// không cần khởi động lại, LƯU BỀN qua khởi động lại.
//  - Nguồn: mặc định = biến môi trường lúc khởi động (VL_NPC_CHOI_TRANH_THANH cho
//    trần thành; các thông số còn lại mặc định cứng dưới đây); tệp
//    du-lieu/bot-train.json (trên volume bền /app/du-lieu của Railway) GHI ĐÈ
//    mặc định khi có — tệp này KHÔNG nằm trong repo, gửi mã không ghi đè.
//  - Đọc: cache trong bộ nhớ, kiểm lại mtime tệp tối đa 1 lần/giây; bảng/API lưu
//    thì ghi tệp + cập nhật cache ngay (áp dụng trong nhịp sau, không cần restart).
//  - Khóa bí mật của API KHÔNG nằm ở đây (biến môi trường VL_BOT_DIEU_KHIEN_KEY,
//    xem may-chu/api.js) — tệp này chỉ có thông số vận hành, không có bí mật.
// Vòng tròn map mặc định: 20 bãi chính theo cấp tăng dần (20 dải của BANDS —
// bãi phụ chỉ làm tràn khi bãi chính đông, không nằm trong vòng tròn).
const MAP_XOAY_MAC = [140, 2, 3, 92, 21, 42, 56, 319, 320, 225, 226, 93, 75, 227, 321, 322, 336, 340, 201, 205];
const CD_TEP = path.join(D.ROOT, "bot-train.json");
const CD_MAC_DINH = () => ({
  xoayBat: true, // xoay tua map bật/tắt
  xoayPhut: 60, // chu kỳ xoay: phút/vòng (1..720)
  xoayLechMs: 0, // lệch pha mỗi party: ms (0 = cả dàn xoay cùng lúc; tối đa < chu kỳ)
  tranThanh: TRANH_THANH_MAC, // trần bot/thành (1..50)
  choNgoai: true, // chờ ngoài khi thành đầy (tắt = về kiểu cũ: vào thành bất kể trần)
  vongTron: MAP_XOAY_MAC.slice(), // vòng tròn map: id zone theo thứ tự cấp tăng dần
  chetGio: 3, // chết ≥ N lần/giờ ở cùng bãi thì hạ 1 bậc (1..20)
  boToiDa: 5, // bị chặn ≥ N con mà 0 con tính thì nhảy xuống sàn khả thi (1..200) — mặc định 5 vì bot bị quái đánh trước nên ít rơi vào nhánh giết trừu tượng, số lần chặn tích chậm (~1/30-45 giây); cổng chính vẫn là "đứng đủ 2 phút + 0 con tính"
  dichVong: 0, // lệnh "xoay ngay" dồn vào đây (vòng tay, giữ qua khởi động lại)
});
function tranThanh() { return Math.max(1, caiDat().tranThanh | 0); } // trần hiện hành (đọc động)
const THANH_DEM = new Set([37, 53, 1, 11, 20, 54, 78, 80, 99, 100, 101, 121, 153, 162, 174, 175, 176]);
const _MODE_O_THANH = new Set(["ve", "ban", "cho", "nghi"]);
function demThanh(zone) {
  let n = 0;
  for (const b of bots) if (b.zone === zone && _MODE_O_THANH.has(b.mode) && !b.nghiCho) n++;
  return n;
}
function demThanhTat() { const d = {}; for (const z of THANH_DEM) d[z] = demThanh(z); return d; }
function coSlotThanh(zone) { return demThanh(zone) < tranThanh(); }
// Điểm chờ ngoài thành: đúng điểm train riêng của bot (đã capNhatBai) — bot chờ ở
// bãi của nó, không đứng ở cổng thành, không giết quái khi chờ/nghỉ.
function diemChoNgoai(bot) {
  const T = baiTrain(bot);
  const kp = tkKep(T.zone, T.cx, T.cy);
  return [T.zone, kp[0], kp[1]];
}
function duaVeBai(bot) { capNhatBai(bot); veBaiTrain(bot); bot.act = "run"; }
function tranQuetThanh() {
  if (!caiDat().choNgoai) return; // chờ ngoài TẮT: không quét đuổi bot thừa khỏi thành
  try {
    for (const z of THANH_DEM) {
      const n = demThanh(z);
      if (n <= tranThanh()) continue;
      const ds = bots.filter((b) => b.zone === z && _MODE_O_THANH.has(b.mode) && !b.nghiCho);
      // Giữ lại: ve trước (đang làm việc thành), rồi ban, cho, nghi sau; cùng mode giữ idx nhỏ.
      const uu = { ve: 0, ban: 1, cho: 2, nghi: 3 };
      ds.sort((a, b) => (uu[a.mode] - uu[b.mode]) || (a.idx - b.idx));
      for (const b of ds.slice(tranThanh())) {
        const truoc = b.mode;
        if (truoc === "nghi") {
          b.nghiCho = true; b.nghiDich = null;
          const w = diemChoNgoai(b);
          b.zone = w[0]; b.x = w[1]; b.y = w[2]; b.act = "stand";
          try { DO.baiNay(b.key, b.zone); } catch {}
          hienDien(b);
        } else if (b._tuChet) {
          b._tuChet = false; b.mode = "luyen"; b._gnViec = null; duaVeBai(b);
        } else {
          b.mode = "veCho"; b.veChoDen = b.veChoDen || Date.now() + 60000; b._gnViec = null;
          const w = diemChoNgoai(b);
          b.zone = w[0]; b.x = w[1]; b.y = w[2]; b.act = "stand";
          try { DO.baiNay(b.key, b.zone); } catch {}
          hienDien(b);
        }
        log(`trần-thành: điều ${b.h.name} khỏi ${TEN_THANH[z] || ("thành " + z)} (mode ${truoc} -> ${b.mode}, đang ${n}/${tranThanh()})`);
      }
    }
  } catch (e) { log("trần-thành: quét lỗi:", e.message); }
}
// ---------- đọc / ghi / kiểm tra cài đặt (bảng F10 + API khóa) ----------
let _CD = null, _CD_MT = 0, _CD_KT = 0;
function caiDat() { // cài đặt hiện hành: cache + kiểm mtime tối đa 1 lần/giây
  const now = Date.now();
  if (_CD && now - _CD_KT < 1000) return _CD;
  _CD_KT = now;
  let mt = 0;
  try { mt = fs.statSync(CD_TEP).mtimeMs; } catch {}
  if (_CD && mt === _CD_MT) return _CD;
  const mac = CD_MAC_DINH();
  let doc = {};
  try { doc = JSON.parse(fs.readFileSync(CD_TEP, "utf8")) || {}; } catch {}
  const hop = kiemCaiDat({ ...mac, ...doc });
  _CD = hop.ok ? hop.cd : mac;
  _CD_MT = mt;
  return _CD;
}
function kiemCaiDat(v) { // kiểm tra + chuẩn hóa 1 bộ cài đặt; khóa lạ thì bỏ qua (tương thích sau này)
  const cd = CD_MAC_DINH();
  const soNg = (x, min, max, mac) => { const n = Math.floor(+x); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : mac; };
  // Số do người gửi: thiếu thì mặc định; có mặt nhưng không phải số / ngoài khoảng thì LỖI (400) — không kẹp lặng lẽ, kẻo Huy tưởng đã lưu 999 mà thực ra là 50.
  const soChat = (x, min, max, mac, ten) => {
    if (x === undefined || x === null || x === "") return mac;
    const n = Math.floor(+x);
    if (!Number.isFinite(n)) return { err: `${ten} phải là số.` };
    if (n < min || n > max) return { err: `${ten} phải từ ${min} tới ${max}.` };
    return n;
  };
  if (typeof v.xoayBat === "boolean") cd.xoayBat = v.xoayBat;
  else if (v.xoayBat === 0 || v.xoayBat === 1) cd.xoayBat = !!v.xoayBat;
  if (typeof v.choNgoai === "boolean") cd.choNgoai = v.choNgoai;
  else if (v.choNgoai === 0 || v.choNgoai === 1) cd.choNgoai = !!v.choNgoai;
  let r = soChat(v.xoayPhut, 1, 720, 60, "Chu kỳ xoay (phút)"); if (r && r.err) return { ok: false, loi: r.err }; cd.xoayPhut = r;
  r = soChat(v.tranThanh, 1, 50, TRANH_THANH_MAC, "Trần bot/thành"); if (r && r.err) return { ok: false, loi: r.err }; cd.tranThanh = r;
  r = soChat(v.chetGio, 1, 20, 3, "Chết tối đa trước khi hạ bãi"); if (r && r.err) return { ok: false, loi: r.err }; cd.chetGio = r;
  r = soChat(v.boToiDa, 1, 200, 5, "Quái bị chặn tối đa"); if (r && r.err) return { ok: false, loi: r.err }; cd.boToiDa = r;
  cd.dichVong = soNg(v.dichVong, -1000000, 1000000, 0);
  const ck = cd.xoayPhut * 60000;
  cd.xoayLechMs = Math.max(0, Math.min(ck - 1, Math.floor(+v.xoayLechMs) || 0));
  if (Array.isArray(v.vongTron) && v.vongTron.length) {
    const thay = [];
    for (const z of v.vongTron) {
      const zi = Math.floor(+z);
      if (!Number.isFinite(zi) || zi <= 0) return { ok: false, loi: `Map ${z} không phải id zone.` };
      if (!ZONE_TRAIN || !ZONE_TRAIN[zi]) return { ok: false, loi: `Map ${zi} không có bãi train.` };
      if (!thay.includes(zi)) thay.push(zi);
    }
    if (thay.length > 38) return { ok: false, loi: "Vòng tròn tối đa 38 map." };
    cd.vongTron = thay;
  }
  return { ok: true, cd };
}
function luuCaiDat(cd, nguon) { // ghi bền (tmp + rename như lich-hd) + cập nhật cache ngay
  try {
    fs.mkdirSync(D.ROOT, { recursive: true });
    const tmp = CD_TEP + "." + process.pid + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(cd));
    fs.renameSync(tmp, CD_TEP);
    try { _CD_MT = fs.statSync(CD_TEP).mtimeMs; } catch {}
  } catch (e) { log(`bot-train: ghi cài đặt lỗi (${nguon || "?"}):`, e.message); throw Object.assign(new Error("Ghi cài đặt lỗi, thử lại sau."), { code: 500 }); }
  _CD = cd; _CD_KT = Date.now();
  return cd;
}
// Nhật ký kiểm tra bền: mọi lệnh đổi cài đặt/điều khiển (cả bảng F10 lẫn API khóa)
// ghi 1 dòng JSON vào du-lieu/bot-dieu-khien.log — thời gian + lệnh + tham số,
// KHÔNG BAO GIỜ ghi khóa. Tệp chỉ để kiểm tra, xóa lúc nào cũng được.
const CD_LOG = path.join(D.ROOT, "bot-dieu-khien.log");
function nhatKyDK(o) {
  try {
    const dong = JSON.stringify({ t: Date.now(), ...(o || {}) }) + "\n";
    fs.mkdirSync(D.ROOT, { recursive: true });
    try {
      if (fs.statSync(CD_LOG).size > 2 * 1024 * 1024) {
        const l = fs.readFileSync(CD_LOG, "utf8").trim().split("\n").slice(-500);
        fs.writeFileSync(CD_LOG, l.join("\n") + "\n");
      }
    } catch {}
    fs.appendFileSync(CD_LOG, dong);
  } catch {}
}
function thanhCua(bot) { // thành/thôn bot về: có stalls53 trong config thì Ba Lăng, không thì Biện Kinh (mặc định cũ). stalls chỉ còn là hình học thành (tâm + vùng), KHÔNG còn là điểm sạp (bỏ bày bán 14:05 02/12/2026).
  if (bot.cfg && Array.isArray(bot.cfg.stalls53) && bot.cfg.stalls53.length) return { zone: Z_BL, stalls: bot.cfg.stalls53, ten: TEN_THANH[Z_BL] };
  return { zone: Z_TOWN, stalls: bot.cfg.stalls, ten: TEN_THANH[Z_TOWN] };
}
// Điểm vào thành TẢN RA (bỏ bày bán 14:05 02/12/2026): tâm hình học của thành (trung bình các điểm stalls cũ trong config) + lệch xác định theo acct — mỗi bot 1 điểm riêng, ổn định qua các chuyến, kẹp về ô đi được. Không dùng stalls[i] làm đích nữa. Cứng hóa 02/12: thử tối đa 8 lệch (muối theo lượt thử), lấy điểm đã kẹp đầu tiên cách MỌI điểm stalls cũ > 150 (kẻo kẹp lưới rơi trúng điểm sạp cũ như npc051, hoặc lệch rơi gần điểm như npc045); không điểm nào đạt thì lấy điểm xa nhất đã thử.
function diemVaoThanh(bot) {
  const th = thanhCua(bot), ds = th.stalls || [];
  if (!ds.length) return [bot.x, bot.y];
  let cx = 0, cy = 0; for (const q of ds) { cx += q[0]; cy += q[1]; }
  cx /= ds.length; cy /= ds.length;
  const h = tkHash(String((bot.cfg && bot.cfg.acct) || bot.idx || 0));
  const cach = (x, y) => { let m = Infinity; for (const q of ds) m = Math.min(m, Math.hypot(q[0] - x, (q[1] - y) * 2)); return m; };
  let tot = null, totCach = -1;
  for (let lan = 0; lan < 8; lan++) {
    const hh = tkHash(String(h) + "|" + lan);
    const kp = tkKep(th.zone, Math.round(cx + ((hh % 1400) - 700)), Math.round(cy + (((hh >> 8) % 1000) - 500)));
    const c = cach(kp[0], kp[1]);
    if (c > totCach) { tot = kp; totCach = c; }
    if (c > 150) return kp;
  }
  return tot;
}
// Điểm lang thang TẢN RA trong thành (bỏ bày bán): tâm thành + lệch ngẫu nhiên mỗi chặng, kẹp về ô đi được, cách chỗ đứng > 400.
function diemTanThanh(bot) {
  const th = thanhCua(bot), ds = th.stalls || [];
  if (!ds.length) return [bot.x, bot.y];
  let cx = 0, cy = 0; for (const q of ds) { cx += q[0]; cy += q[1]; }
  cx /= ds.length; cy /= ds.length;
  for (let i = 0; i < 6; i++) {
    const x = Math.round(cx + (Math.random() * 2 - 1) * 3200), y = Math.round(cy + (Math.random() * 2 - 1) * 1600);
    const kp = tkKep(th.zone, x, y);
    if (Math.hypot(kp[0] - bot.x, (kp[1] - bot.y) * 2) > 400) return kp;
  }
  return tkKep(th.zone, Math.round(cx), Math.round(cy));
}
const ZONES = CFG.zones || {};
const SO_TOI_DA = Math.max(1, Math.min(CFG.bots.length, +CO.doc("VL_NPC_CHOI_SO") || CFG.bots.length)); // mặc định theo đúng số trong config (170 -> 200 khi thêm bot; VL_NPC_CHOI_SO vẫn đè được)
const HIEN_MS = Math.max(500, +CO.doc("VL_NPC_CHOI_HIEN") || 1500);
const LAT = Math.max(1, Math.min(12, Math.round(HIEN_MS / 500))); // lát hiện diện: mỗi 500ms 1 lát
const EXP_MAXPING = 22566772100, TIEN_MAXPING = 50000000, XU_MAXPING = 100; // tổng exp 1→200 sau kẹp Q2 (bảng char.json kẹp 300M, Huy quyết 13:49 ngày 27/11/2026; gốc 97.566.772.100) — CHỈ dùng ở đường tạo cũ (CAP1=0) + công thức T(h), không cấp phát cho bot mới
// Tạo mới từ cấp 1 (mặc định BẬT — bot sống như người chơi thật, không đặc quyền).
const CAP1 = CO.doc("VL_NPC_CHOI_CAP1") !== "0";
// Trần exp/ngày: "0" = không giới hạn (chỉ để đo); số khác = trần; thiếu/sai thì 1.000.000.000.
const _EXP_ENV = +CO.doc("VL_NPC_CHOI_EXP_NGAY");
const EXP_NGAY = CO.doc("VL_NPC_CHOI_EXP_NGAY") === "0" ? Infinity : (Number.isFinite(_EXP_ENV) && _EXP_ENV > 0 ? _EXP_ENV : 1000000000);
const DO_MODE = CO.doc("VL_NPC_CHOI_DO") === "1"; // đo lường trên máy thử (không hoạt động, không sạp, ghi số liệu)

// ---------- phân cụm bot làm việc (Huy lệnh 16:41 29/11/2026) ----------
// 3 nhóm party (A 0–7, B 8–15, C 16–25) xoay 3 vai train/nhiemvu/sanboss
// theo ca; cụm chỉ đổi việc NỀN lúc rảnh — hoạt động theo giờ + tập trung
// tapVao thắng hết, không đụng. Cấu hình ở npc-choi-config.json khóa "cum".
const CUM_MAC = (CFG.cum && typeof CFG.cum === "object") ? CFG.cum : {};
const CUM = {
  ban: CO.doc("VL_NPC_CHOI_CUM") === "0" ? false : (CUM_MAC.bat !== false),
  caGio: Math.max(1, Math.min(12, +CUM_MAC.caGio || 8)),
  chatTam: CO.doc("VL_NPC_CHOI_CUM_CHAT") === "0" ? false : (CUM_MAC.chatTam !== false),
  chatTamGiay: Math.max(10, +CUM_MAC.chatTamGiay || 60), // cả dàn tối đa 1 tin / bấy nhiêu giây
  chatTamBotPhut: Math.max(1, +CUM_MAC.chatTamBotPhut || 30), // mỗi bot tối đa 1 tin / bấy nhiêu phút
};
const CUM_VAI = ["train", "nhiemvu", "sanboss"];
function cumNhom(bot) { const p = bot.party; if (p == null) return (bot.idx | 0) % 3; return p < 8 ? 0 : p < 16 ? 1 : 2; }
function cumCa(now) { // số ca đã trôi trong ngày VN (0, 1, 2, ...); env ép ca chỉ để drill
  const ep = +CO.doc("VL_NPC_CHOI_CUM_CA");
  if (Number.isInteger(ep) && ep >= 0 && ep <= 2) return ep;
  return Math.floor(GV.vn(now || Date.now()).phut / (CUM.caGio * 60));
}
function cumVai(bot, now) { // {nhom, ca, vai} — tính lại mỗi nhịp, không lưu trạng thái
  const nhom = cumNhom(bot), ca = cumCa(now);
  if (!CUM.ban) return { nhom, ca, vai: "tat" }; // tắt cụm: mọi bot vào mọi việc như cũ
  return { nhom, ca, vai: CUM_VAI[(nhom + ca) % 3] };
}
function cumBuoc3(bot) { const D = bot.h && bot.h.cs; return !!(D && typeof D === "object" && D.buoc === 3); } // đang cần dấu Boss: vào Boss ở mọi cụm
function cumHang(bot) { // thứ hạng theo idx trong cùng vai (0, 1, 2, ...) — để giới hạn số bot/cụm vào 1 hoạt động
  const vai = cumVai(bot).vai; let h = 0;
  for (const b of bots) if (b !== bot && b.idx < bot.idx && cumVai(b).vai === vai) h++;
  return h;
}
function cumVaoSan(bot, gioiHan) { // vào hoạt động săn boss (Nhím/Rương): cụm TẮT thì giữ giới hạn idx cũ; cụm BẬT thì hạng trong cụm
  if (!CUM.ban) return bot.idx < gioiHan;
  return cumVai(bot).vai === "sanboss" && cumHang(bot) < gioiHan;
}
// ---------- xoay tua lịch riêng từng acc (30/11/2026 — THIET-KE.md) ----------
// Nguyên tắc bậc cao nhất: server lúc nào cũng bận rộn — bot rảnh phải có việc
// lấp đầy nhìn thấy được (train/sạp/chat/tụ tập theo luật hiện có), kể cả đêm.
// Mỗi acc có lịch riêng 01:00–22:00 (giờ VN), bắt đầu lệch pha theo party/tiểu
// đội/vị trí, thứ tự việc dài xoay 6 hoán vị theo (idx + ngaySo) % 6, chu kỳ
// theo xong việc. Công tắc tổng VL_XOAY=0 (hoặc xoay.bat=false) thì mọi cổng
// mới đều tắt và code chạy đúng đường cụm cũ — không đổi hành vi cũ khi tắt.
const XOAY_MAC = (CFG.xoay && typeof CFG.xoay === "object") ? CFG.xoay : {};
const xoayPhutCua = (s, mac) => { const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(s || "")); return m ? (+m[1]) * 60 + (+m[2]) : mac; };
const XOAY = {
  bat: CO.doc("VL_XOAY") === "0" ? false : (XOAY_MAC.bat !== false),
  batDauPhut: xoayPhutCua(CO.doc("VL_XOAY_BAT_DAU") || XOAY_MAC.batDau, 60),
  ketThucPhut: xoayPhutCua(CO.doc("VL_XOAY_KET_THUC") || XOAY_MAC.ketThuc, 1320),
  dongPhut: 1290, // 21:30 đóng việc dài (không bắt đầu việc dài mới từ 21:00 — checkpoint2)
  catCungPhut: 1310, // 21:50 cắt cứng mọi hoạt động (trừ TK) để về tập trung TK 22:00
  checkpoint1: 1080, // 18:00 bắt kịp
  checkpoint2: 1260, // 21:00 không bắt đầu việc dài mới
  phaBuoc: Math.max(1, +CO.doc("VL_XOAY_PHA_BUOC") || +XOAY_MAC.phaBuoc || 20),
  tieuDoiLech: Math.max(0, +CO.doc("VL_XOAY_TIEU_DOI") || +XOAY_MAC.tieuDoiLech || 10),
  trongNhomBuoc: Math.max(0, +CO.doc("VL_XOAY_TRONG_NHOM") || +XOAY_MAC.trongNhomBuoc || 2),
  buocXoay: 53, // bước xoay suất theo ngày (nguyên tố cùng nhau với N=170/208; 53 quay nhanh hơn 7 — đo ở drill)
  suatSN: 25, suatRTB: 3, suatPH: 40, suatPLD: 20,
};
const xoayNgaySo = (now) => Math.floor(((+now || Date.now()) + 7 * 3600e3) / 86400000); // số ngày VN
const xoayPhut = (now) => GV.vn(now || Date.now()).phut;
const xoayGioHM = (ms) => GV.vn(ms).hm;
const xoayHM = (p) => `${String(Math.floor(p / 60)).padStart(2, "0")}:${String(p % 60).padStart(2, "0")}`;
const XOAY_THU_TU = [
  ["sat", "dt", "mc", "va"], ["dt", "mc", "va", "sat"], ["mc", "va", "sat", "dt"],
  ["va", "sat", "dt", "mc"], ["sat", "mc", "dt", "va"], ["dt", "va", "mc", "sat"],
];
function xoayGioDangChay(gios, daiPhut, phut) {
  for (const g of gios) { const p = GV.phutCua(g); if (phut >= p && phut < p + daiPhut) return g; }
  return null;
}
function xoaySuat(bot, khoaPhu, suat) { // suất xoay theo ngày: (idx + ngaySo*7 + khóa phụ) % N < suất
  const n = Math.max(1, bots.length || SO_TOI_DA);
  return ((bot.idx + xoayNgaySo() * XOAY.buocXoay + khoaPhu) % n) < suat;
}
function xoaySuatSN(bot, gioStr) {
  let gios = null;
  try { gios = SN().CF.gio; } catch { return false; }
  if (!Array.isArray(gios) || !gios.length) return false;
  const g = gioStr || xoayGioDangChay(gios, 20, xoayPhut());
  if (!g) return false;
  const wi = gios.indexOf(g);
  if (wi < 0) return false;
  return xoaySuat(bot, wi * 97, XOAY.suatSN);
}
function xoaySuatRTB(bot) { return xoaySuat(bot, 0, XOAY.suatRTB); }
function xoaySuatPH(bot) { return xoaySuat(bot, 0, XOAY.suatPH); }
function xoaySuatPLD(bot, denMs) { // denMs = ms bắt đầu chuyến; chuyến 22:00 thuộc TK, không thuộc ngày làm việc
  if (denMs == null) return false;
  const gio = Math.floor(GV.vn(denMs).phut / 60);
  if (gio === 22) return false;
  return xoaySuat(bot, gio * 13, XOAY.suatPLD);
}
function xoayTkTran(bot, gioStr) { // trận ban ngày: mỗi acc qua cổng vào tối thiểu 1/3 trận; trận 22:00 bắt buộc
  if (!gioStr) return true;
  if (gioStr === "22:00") return true;
  let gios = null;
  try { gios = TK().CF.gio; } catch { return true; }
  const ds = (Array.isArray(gios) ? gios : [gios]).filter((g) => g !== "22:00").sort();
  const i = ds.indexOf(gioStr);
  if (i < 0) return true;
  return (bot.idx + xoayNgaySo()) % 3 === i;
}
function xoayTkSapMo(bot) { // trận TK đang mở hoặc sắp mở trong cửa báo trước
  // MIỄN TRỪ (Huy 03/12/2026): bỏ cổng cấp/phí phía bot — cổng cấp/phí còn
  // lại trong tong-kim.js lam() cũng đã miễn cho bot; đây chỉ còn cửa giờ.
  try {
    if (!tkDuocVao(bot)) return false;
    const L = TK().lich();
    if (L && (L.pha === "bd" || L.pha === "danh") && Date.now() < (L.het || 0)) return true;
    const den = tapGioTiep(TK().CF.gio, TK().CF, Date.now());
    const bt = Math.max(0, +TK().CF.baoTruoc || 0);
    return !!(den && (den - Date.now()) / 60000 <= bt);
  } catch { return false; }
}
function xoayTk22DangMo() {
  try { const L = TK().lich(); return !!(L && L.gio === "22:00" && (L.pha === "bd" || L.pha === "danh") && Date.now() < (L.het || 0)); } catch { return false; }
}
function xoayViecXong(bot, viec, ngay) { // "xong" theo định nghĩa suất (THIET-KE.md §3): đủ điều kiện + được phân suất
  if (bot.xoayCat && bot.xoayCat[viec] === ngay) return true; // bị cắt cứng 21:50 — lý do chặn TK
  if (viec === "sat") return bot.hdNgay.sat === ngay;
  if (viec === "dt") return bot.hdNgay.dt === ngay;
  if (viec === "mc") {
    // MIỄN TRỪ (Huy 03/12/2026): bỏ shortcut cấp < 120 — bot thấp vẫn được
    // xếp Minh Chủ như thường; cổng cấp trong minh-chu.js cũng đã miễn cho bot.
    return bot.hdNgay.mc === ngay;
  }
  if (viec === "va") {
    if (bot.idx % 3 === 0) { // đội trưởng sở hữu checklist VA của bộ 3
      if (bot.xoayVaBoNgay === ngay) { bot.xoayChan = { ...(bot.xoayChan || {}), va: "bo-3-thieu-doi" }; return true; }
      return bot.hdNgay.va === ngay;
    }
    const truong = bots[bot.idx - (bot.idx % 3)]; // thành viên: xong khi bộ 3 đã vào ải / đội trưởng đã bỏ
    if (!truong) { bot.xoayChan = { ...(bot.xoayChan || {}), va: "khong-bo-3" }; return true; }
    if (truong.hdNgay && truong.hdNgay.va === ngay) return true;
    if (truong.xoayVaBoNgay === ngay) { bot.xoayChan = { ...(bot.xoayChan || {}), va: "bo-3-thieu-doi" }; return true; }
    if (bot.xoayVaXongNgay === ngay) return true;
    return false;
  }
  return false;
}
function xoayDongBoHang(bot, ngay) {
  if (!bot.xoayHang) return;
  while (bot.xoayChiSo < bot.xoayHang.length) {
    const v = bot.xoayHang[bot.xoayChiSo];
    if (v === "va" && bot.idx % 3 !== 0) { bot.xoayChiSo++; continue; } // thành viên: VA theo lời mời, không chặn hàng đợi riêng
    if (xoayViecXong(bot, v, ngay)) bot.xoayChiSo++;
    else break;
  }
}
function xoayConViecDai(bot, ngay) {
  if (!bot.xoayHang) return 99;
  let n = 0;
  for (let i = bot.xoayChiSo; i < bot.xoayHang.length; i++) if (!xoayViecXong(bot, bot.xoayHang[i], ngay)) n++;
  return n;
}
function xoayDongBo(bot, now) { // tính lại 1 lần/ngày: hàng đợi + lệch pha bắt đầu (xác định từ idx + ngày VN)
  if (!XOAY.bat) return;
  const ngay = ngayVN();
  if (bot.xoayNgay === ngay && bot.xoayHang) return;
  const ns = xoayNgaySo(now);
  const perm = XOAY_THU_TU[(bot.idx + ns) % XOAY_THU_TU.length];
  let viTri = 0;
  for (const b of bots) if (b !== bot && b.party === bot.party && b.idx < bot.idx) viTri++;
  const pha = bot.party == null ? Math.floor((bot.idx | 0) / 8) : bot.party;
  const tieuDoi = Math.floor(viTri / 4);
  bot.xoayNgay = ngay;
  bot.xoayHang = perm.slice();
  bot.xoayChiSo = 0;
  bot.xoayPha = pha;
  bot.xoayViTri = viTri;
  bot.xoayBatDauPhut = XOAY.batDauPhut + pha * XOAY.phaBuoc + tieuDoi * XOAY.tieuDoiLech + (viTri % 4) * XOAY.trongNhomBuoc;
  bot.xoayBatKip = false; bot.xoayBatKipNgay = null;
  bot.xoayVaBoNgay = null; bot.xoayVaTu = 0; bot.xoayVaMoi = false; bot.xoayVaMoiDen = 0; bot.xoayVaDefer = 0;
  bot.xoayCat = {}; bot.xoayChan = {}; bot.xoaySatDangChay = false;
  xoayDongBoHang(bot, ngay);
}
function xoayBatKipCapNhat(bot, phut) { // checkpoint 18:00: còn ≥2 việc dài → bắt kịp (bỏ sạp dài, rút nghỉ Sát thủ)
  if (!XOAY.bat || bot.xoayBatKip) return;
  if (phut >= XOAY.checkpoint1 && xoayConViecDai(bot, ngayVN()) >= 2) {
    bot.xoayBatKip = true; bot.xoayBatKipNgay = ngayVN();
    log(`bắt kịp 18:00 (${bot.h.name}): còn ${xoayConViecDai(bot, ngayVN())} việc dài — bỏ sạp dài, rút nghỉ Sát thủ`);
  }
}
function xoayThuViec(bot, viec, viTri) { // thử bắt đầu 1 việc dài theo hàng đợi; false = chưa vào được (hàng đợi giữ nguyên)
  if (viec === "sat") return hdSatVao(bot);
  if (viec === "dt") return hdDtVao(bot);
  if (viec === "mc") return hdMcVao(bot);
  if (viec === "va") {
    if (bot.idx % 3 !== 0) return false; // thành viên chỉ vào theo lời mời (hdVaThanhVien)
    if (Date.now() < (bot.hdNghi.va || 0)) return false; // đang chờ thử lại sau từ chối: chưa tính là bỏ
    // Thành viên đang ở hoạt động THEO GIỜ (không nhường được): dời VA xuống cuối hàng, thử lại sau
    // (tối đa 2 lần thì bỏ hôm nay) — không giữ thành viên đứng chờ, không bỏ ngay sau 60 giây.
    const tv = [bots[bot.idx + 1], bots[bot.idx + 2]];
    if (tv.some((m) => m && m.mode === "hd" && m.hd && ["tk", "ph", "btg", "sn", "rtb", "pld"].includes(m.hd.loai))) {
      if ((bot.xoayVaDefer | 0) >= 2) { bot.xoayVaBoNgay = ngayVN(); bot.xoayChan = { ...(bot.xoayChan || {}), va: "bo-3-thieu-doi" }; xoayDongBoHang(bot, ngayVN()); return false; }
      bot.xoayVaDefer = (bot.xoayVaDefer | 0) + 1;
      const at = viTri != null ? viTri : bot.xoayHang.indexOf("va");
      if (at >= 0 && bot.xoayHang[at] === "va") bot.xoayHang.push(bot.xoayHang.splice(at, 1)[0]);
      return false;
    }
    const ok = hdVaVao(bot);
    if (ok) { bot.xoayVaMoi = false; bot.xoayVaTu = 0; return true; }
    // Chưa đủ đội: giăng cờ mời để thành viên đang làm việc dài nhường (hdCoUuTien);
    // thử lại trong 60 giây, quá thì bỏ VA hôm nay (lý do chặn hợp lệ, không kẹt cả hàng).
    const now = Date.now();
    if (!bot.xoayVaTu) bot.xoayVaTu = now;
    bot.xoayVaMoi = true; bot.xoayVaMoiDen = now + 30000;
    if (now - bot.xoayVaTu > 60000) { bot.xoayVaBoNgay = ngayVN(); bot.xoayVaMoi = false; xoayDongBoHang(bot, ngayVN()); }
    return false;
  }
  return false;
}


// ---------- bảng bãi train theo cấp (20 dải — thiết kế bot-reset-lv1-2611 §3, hiệu chuẩn bằng số đo thật) ----------
// Dải [lo, lo+10): cấp lo..lo+9 train ở bãi chính; quá 9 con/bãi thì tràn sang bãi phụ cùng dải.
// lo/hi của bãi khớp đúng dải (map.json zones) nên capVao không chặn; mobLv kẹp trong [lo, hi] của bãi.
const BANDS = [
  { lo: 1, chinh: 140, phu: [] },
  { lo: 10, chinh: 2, phu: [195] },
  { lo: 20, chinh: 3, phu: [7, 19, 70, 43, 179] },
  { lo: 30, chinh: 92, phu: [90, 193, 74, 145] },
  { lo: 40, chinh: 21, phu: [41, 122, 167] },
  { lo: 50, chinh: 42, phu: [] },
  { lo: 60, chinh: 56, phu: [68, 342, 341] },
  { lo: 70, chinh: 319, phu: [224] },
  { lo: 80, chinh: 319, phu: [320, 123] }, // hiệu chuẩn 26/11/2026: 319 hơn 320 ở cả 2 cửa (924/790 vs 852/745 giết/giờ, 0 chết)
  { lo: 90, chinh: 225, phu: [] },
  { lo: 100, chinh: 225, phu: [226] }, // hiệu chuẩn 26/11/2026: 225 gấp đôi 226 ở cửa 5' (1020 vs 480 giết/giờ), 0 chết
  { lo: 110, chinh: 226, phu: [93] }, // hiệu chuẩn 26/11/2026: 226 ít chết hơn 93 (0 vs 1), exp tương đương
  { lo: 120, chinh: 75, phu: [] },
  { lo: 130, chinh: 227, phu: [] },
  { lo: 140, chinh: 321, phu: [] },
  { lo: 150, chinh: 322, phu: [] },
  { lo: 160, chinh: 336, phu: [] },
  { lo: 170, chinh: 340, phu: [] },
  { lo: 180, chinh: 201, phu: [] },
  { lo: 190, chinh: 205, phu: [] },
];
function baiChoCap(lvl) {
  const l = Math.max(1, Math.min(200, Math.floor(+lvl || 1)));
  let b = BANDS[0];
  for (const x of BANDS) if (l >= x.lo) b = x;
  return b;
}
// Tâm train từng bãi (ô đi được thật, sinh bởi gen-zones-train.mjs). Thiếu file thì dùng bãi cố định trong config.
let ZONE_TRAIN = null;
try {
  const zf = JSON.parse(fs.readFileSync(path.join(__dirname, "npc-choi-zones.json"), "utf8"));
  ZONE_TRAIN = zf.zones || null;
} catch (e) { console.log("[npc-choi] không đọc được npc-choi-zones.json — dùng bãi cố định trong config:", e.message); }
const GIET_TRIP = +CO.doc("VL_NPC_CHOI_GIET") || 40;   // giết chừng này con thì về thành 1 chuyến
const STALL_MS = (+CO.doc("VL_NPC_CHOI_SAP") || 120) * 1000; // sạp mở chừng này rồi đóng, đi train tiếp
const SAT_NGHI_MS = (+CO.doc("VL_NPC_CHOI_SAT_NGHI") || 600) * 1000; // nghỉ sau mỗi boss Sát thủ xong: về train/bày sạp, khỏi đứng yên cả chuỗi 8 boss
const ACCT0 = "npcmau1"; // tài khoản bot mẫu đầu tiên (Pháp Không) — giữ để tương thích harness cũ
const TEN0 = "Pháp Không";
const FAC_TEN = { shaolin: "Thiếu Lâm", tianwang: "Thiên Vương", tangmen: "Đường Môn", wudu: "Ngũ Độc", emei: "Nga Mi", cuiyan: "Thúy Yên", gaibang: "Cái Bang", tianren: "Thiên Nhẫn", wudang: "Võ Đang", kunlun: "Côn Lôn" };
const TEN_NHANH = { "-1": "Tay không", 0: "Kiếm", 1: "Đao", 2: "Côn", 3: "Thương", 4: "Chùy", 5: "Song đao", 100: "Phi tiêu", 101: "Phi đao", 102: "Tụ tiễn" };

const N = DO.NOI, BY = N.BY;
// Đồ MAXPING theo phái — cùng bảng ma-qua.js doTheoPhai (vũ khí theo nhánh, còn lại theo giới + hệ),
// chỉ đổi ngựa horse:10/horse:55 -> horse:131 Siêu Quang (ngựa cấp 150, tốc độ 100, dùng được ở cấp 200).
const VU_KHI = { 0: "meleeweapon:10", 1: "meleeweapon:20", 2: "meleeweapon:30", 3: "meleeweapon:40", 4: "meleeweapon:50", 5: "meleeweapon:60", 100: "rangeweapon:10", 101: "rangeweapon:20", 102: "rangeweapon:30" };
function doTheoPhai(h, eqt) {
  const series = h.series | 0, nu = h.sex === "f", fac = +h.fac, mon = [], wk = VU_KHI[eqt];
  if (wk) mon.push({ k: wk, n: 1, dong: 6, he: series });
  const ao = nu ? (series === 4 ? "armor:90" : fac === 6 ? "armor:130" : "armor:120") : (series === 4 ? "armor:20" : fac === 6 ? "armor:60" : "armor:50");
  const mu = nu ? (series === 4 ? "helm:90" : "helm:130") : (series === 4 ? "helm:20" : "helm:50");
  mon.push({ k: ao, n: 1, dong: 6, he: series }, { k: "ring:10", n: 2, dong: 6, he: series },
    { k: nu ? "amulet:10" : "amulet:20", n: 1, dong: 6, he: series }, { k: nu ? "boot:40" : "boot:20", n: 1, dong: 6, he: series },
    { k: "belt:20", n: 1, dong: 6, he: series }, { k: mu, n: 1, dong: 6, he: series },
    { k: nu ? "cuff:10" : "cuff:20", n: 1, dong: 6, he: series }, { k: nu ? "pendant:10" : "pendant:20", n: 1, dong: 6, he: series },
    { k: "horse:131", n: 1, dong: 6, he: series }, { k: "ms:26", n: 15 }, { k: "ms:22", n: 15 });
  return mon;
}

const QC = "Đồ ngon, tới xem"; // lời rao sạp, 15 chữ (giới hạn chợ trời 16)
const LOOK_KEYS = ["helm", "armor", "weapon", "horse", "mantle"];

// ---------- lọc đồ ngon bày sạp (Huy lệnh 26/11/2026: chỉ bày đồ chỉ số ngon, không bán đồ rác;
// ĐỔI LUẬT Huy lệnh 23:32 01/12/2026: chỉ bày đồ từ 6 dòng trở lên, còn lại bán hết cho shop NPC) ----------
// Thang của game sẵn có, không bịa thang mới:
//  - số dòng xanh it.d (gieoDong — do.js): đồ rơi thường 0–6 dòng, Bảo rương đồ xanh tối thiểu 3 dòng,
//    Trợ Thủ "Bán đồ trong túi" cũng lấy số dòng làm mốc giữ / bán (h.locDo, do.js banTuBan).
//  - chất từng dòng: giá trị dòng / mức cao nhất của thuộc tính đó trong bảng client
//    (assets/data/dong-xanh.json — cùng bảng gieoDong dùng; chỉ tính dòng có khoảng biến thiên).
// NGON = từ NGON_DONG dòng trở lên (mặc định 6). Ngoại lệ cũ "đúng 2 dòng mà có 1 dòng đạt >= NGON_CHAT
// trần" ĐÃ BỎ theo lệnh mới: dưới 6 dòng thì bán shop NPC hết, kể cả 2 dòng chất cao.
// NGON_CHAT/chatLuongMon giữ nguyên cho harness ngoài dùng (export), laDoNgon không còn xét chất dòng.
// Mô phỏng cũ (ngưỡng 3 dòng, 30.000 món rơi thật ở bãi bot, quái 165–195): ~5,1% món đạt.
// Món rác bán cho NPC ở viecThanh (banRac/banThua — lệnh Huy 01:49 27/11/2026 + 23:32 01/12/2026).
const NGON_DONG = Math.max(1, +CO.doc("VL_NPC_CHOI_DONG") || 6);
const NGON_CHAT = Math.min(1, Math.max(0, +CO.doc("VL_NPC_CHOI_CHAT") || 0.7));
const CHAT_CHUNG_MS = Math.max(1000, +CO.doc("VL_NPC_CHOI_CHAT_CHUNG") || 30000); // kênh chung: cả bầy bot gộp lại tối đa 1 tin trả lời / 30 giây (lệnh Huy 12:39 26/11 — không làm loãng kênh)
const DX_TRAN = (() => { // khóa thuộc tính -> mức cao nhất (chỉ dòng biến thiên: trần > sàn)
  try {
    const rows = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets", "data", "dong-xanh.json"), "utf8")).rows || [];
    const lo = new Map(), hi = new Map();
    for (const r of rows) { const p = r.p && r.p[0]; if (!p) continue; lo.set(r.k, Math.min(lo.get(r.k) ?? Infinity, p[0])); hi.set(r.k, Math.max(hi.get(r.k) ?? -Infinity, p[1])); }
    const m = new Map();
    for (const [k, h] of hi) if (h > (lo.get(k) ?? h)) m.set(k, h);
    return m;
  } catch { return new Map(); }
})();
function chatLuongMon(it) { // dòng tốt nhất đạt bao nhiêu % trần thuộc tính đó (0 = không có dòng biến thiên)
  let q = 0;
  for (const [k, v] of (it.d || [])) { const h = DX_TRAN.get(k); if (h) q = Math.max(q, v / h); }
  return q;
}

// ---------- chiến đấu ----------
const NG_THUOC = { hp: 0.5, mp: 0.3 }; // ngưỡng uống thuốc = Trợ Thủ mặc định (SL 0,5 / NL 0,3)
const THUOC_HP = "potion:3", THUOC_MP = "potion:8"; // Kim Sáng Dược (đại) / Ngưng Thần đan (đại)
const LEASH = 700;            // người chơi: không đuổi quá 700 (đơn vị logic) quanh chỗ bị đánh
const DANH_TOI_DA = 20000;    // người chơi: đánh trả tối đa 20 giây rồi thôi (không dây dưa / grief)
const QUAI_DANH_XS = 1 / 6;   // mỗi nhịp ở bãi: xác suất 1 con quái quanh đó chủ động đánh bot (mô phỏng aggro)
const SCALE = 0.75, TICK_GIAY = 1 / 18; // = src/game/rules.js SCALE / TICK (không export — ghi trị giống hệt)
const KHAC = [1, 4, 3, 0, 2];  // hệ khắc: Kim→Mộc, Mộc→Thổ, Thủy→Hỏa, Hỏa→Kim, Thổ→Thủy (vocong.js KHAC)
const ELEM_KEYS = { colddamage_v: "cold", firedamage_v: "fire", lightingdamage_v: "light" }; // vocong.js ELEM

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (L) => L[Math.floor(Math.random() * L.length)];
const boDau = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();

let bots = []; // [{ cfg, tab, tk, h, fakeTk, key, zone, x, y, dir, act, ... }] — bot 0 = Pháp Không
let timer = null, timerHien = null, timerThu = null, timerBang = null, tickN = 0;
const choDanh = new Map(); // tài khoản người chơi -> [đòn đánh trả đang chờ gửi kèm nhịp sau] (layDanhCho)
let traLoiChungAll = 0; // chống spam TIN RAO: chỉ rao dùng (Huy 10:18 27/11/2026: câu trả lời trực tiếp không qua cửa chung 30s nữa)
const tenBot = new Set(); // tên nhân vật của bầy bot — bot CHỈ trả lời người chơi thật, không trả lời tin của bot khác (khỏi vòng lặp bot tự hỏi tự đáp khi AI không còn qua cửa chung 30s; Huy 10:18 27/11/2026)
let traLoiNhan = new Map(); // nhận câu hỏi công khai (Huy 10:18 27/11/2026): 1 câu hỏi chỉ 1 bot nhận, khỏi 170 con cùng trả lời; khóa = kênh|người|nội dung, hết hạn sau NHAN_MS (10 giây, bằng traLoiDen)
const NHAN_MS = 10000;
function nhanCauHoi(msg) { // true = bot này nhận câu này; false = bot khác đã nhận rồi
  const khoa = `${msg.ch || ""}|${msg.name || ""}|${String(msg.text || "")}`;
  const t = Date.now();
  for (const [k, v] of traLoiNhan) if (t - v > NHAN_MS) traLoiNhan.delete(k); // dọn nhận cũ
  if (traLoiNhan.has(khoa)) return false;
  traLoiNhan.set(khoa, t);
  return true;
}
const log = (...a) => console.log("[npc-choi]", ...a);

function tenMayChu() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets", "server.json"), "utf8")).name || "S1"; }
  catch { return "S1"; }
}

// ---------- trần exp/ngày + bãi theo cấp + đo lường (reset lv1, 26/11/2026) ----------
// Tiến trình tổng exp của anh hùng: Σ need(1..lvl-1) + exp hiện tại — tính lại được từ dữ liệu
// sẵn có, mọi nguồn exp (grind + hoạt động) đều đi qua đây nên trần bắt được hết.
function tienTrinh(h) {
  let t = (h.exp || 0);
  for (let lv = 1; lv < (h.lvl | 0); lv++) t += N.need(lv);
  // Chuyển sinh: mỗi vòng đã qua = đủ tổng exp 1→200 (EXP_MAXPING, đã kẹp Q2) + phần 1→90 bỏ qua
  // khi về cấp 90 (Σneed 1..89 ≈ 234M, ~1% — chấp vào trần ngày, như bản 3 vòng cũ)
  return t + (h.reborn | 0) * EXP_MAXPING;
}
// Chạm trần ngày chưa? MIỄN TRỪ (Huy 03/12/2026): bot do mình quản lý không
// chịu trần exp/ngày — luôn false. Vẫn cập nhật mốc botHam (dấu nhận diện bot
// + đo lường); EXP_NGAY chỉ còn là số liệu tham khảo, không chặn gì nữa.
// Hệ quả: nhánh "nghi"/nghiCho vì chạm trần không bao giờ vào nữa; bot cày
// không giới hạn, lên cấp/chuyển sinh theo đúng luật chung như người chơi.
function hetTran(bot) {
  const h = bot.h; if (!h) return false;
  const ngay = ngayVN();
  const bh = h.botHam && typeof h.botHam === "object" ? h.botHam : null;
  if (!bh || bh.ngay !== ngay) { h.botHam = { ngay, moc: tienTrinh(h) }; }
  return false;
}
// Ghi số liệu đo lường (chỉ khi VL_NPC_CHOI_DO=1): 1 dòng JSON / sự kiện, không bao giờ làm kẹt nhịp.
const DO_LUONG_DIR = path.join(D.ROOT, "do-luong");
let doLuongDirOk = false;
function ghiDoLuong(bot, loai, data) {
  if (!DO_MODE) return;
  try {
    if (!doLuongDirOk) { fs.mkdirSync(DO_LUONG_DIR, { recursive: true }); doLuongDirOk = true; }
    fs.appendFileSync(path.join(DO_LUONG_DIR, bot.cfg.acct + ".jsonl"),
      JSON.stringify({ t: Date.now(), loai, lvl: bot.h.lvl | 0, zone: bot.zone, ...(data || {}) }) + "\n");
  } catch {}
}
// Bình theo cấp: dưới cấp 3 mua/uống bình tiểu (50 lượng), từ cấp 3 bình đại (250 lượng).
// (do.js không kiểm tra cấp khi mua/uống thuốc — người chơi có tiền vẫn mua được bình đại ở cấp 1;
// chia 2 nấc này theo đúng thiết kế, rẻ cho cấp thấp, không phải luật cấm.)
function thuocCap(bot) {
  return (bot.h.lvl | 0) < 3 ? ["potion:1", "potion:6"] : [THUOC_HP, THUOC_MP];
}
// Bãi train hiện tại của bot (động theo cấp) hoặc bãi cố định trong config (đường cũ / đo lường).
function baiTrain(bot) {
  return bot.baiTrain || { zone: bot.cfg.zone, cx: bot.cfg.cx, cy: bot.cfg.cy, r: bot.cfg.r || 320, mobs: bot.cfg.mobs, mobLv: bot.cfg.mobLv };
}
function tamBai(zone, idx) { // 1 điểm đi được thật trong bãi (điểm thứ idx), hoặc null nếu không có dữ liệu
  const zt = ZONE_TRAIN && ZONE_TRAIN[+zone];
  if (!zt || !Array.isArray(zt.pts) || !zt.pts.length) return null;
  return zt.pts[(idx | 0) % zt.pts.length];
}
// ---------- TRAIN TRẢI MAP + XOAY TUA VÒNG TRÒN (Huy lệnh 07:34 + 09:22 03/12/2026) ----------
// Không theo cấp: 130 bot chia đều khắp vòng tròn map, mỗi party (team) 1 map,
// train ~1 giờ rồi xoay sang map kế tiếp, cứ thế hết vòng tròn; cả 18 party đều
// xoay. Mỗi bãi nhiều điểm, 1 con/điểm, ≤9 con/map; chết về thành quay lại đúng
// điểm trong cùng vòng; 65/65 phe, 18 party, 3 ca xoay giữ nguyên.
//  - Vòng của party p ở thời điểm t: vị trí bắt đầu = (thứ tự party + số vòng
//    đã qua − hạ bậc) trong vòng tròn; lệch pha từng party (xoayLechMs) để khỏi
//    130 con chuyển cùng lúc — 0 = xoay đồng loạt đúng giờ VN.
//  - Hạ bậc (chỉ khi bãi thật sự không ăn được — đo được, không đoán): chết
//    ≥ chetGio lần/giờ ở cùng bãi thì hạ 1 bậc; giết bị chặn ≥ boToiDa con mà
//    0 con tính (cửa capVao: cấp < cấp vào bãi) thì nhảy xuống sàn khả thi.
//    Vòng mới thì thử lại từ đầu (hạ bậc reset), tránh kẹt vĩnh viễn ở map thấp.
let _PARTY_TT = null;
function partyThuTu() { // thứ tự party có trong config (0–8 Đại Tống, 13–21 Đại Kim)
  if (!_PARTY_TT) _PARTY_TT = [...new Set((CFG.bots || []).map((c) => partyCuaBot(c.acct)).filter((p) => p != null))].sort((a, b) => a - b);
  return _PARTY_TT;
}
function partyBase(bot) {
  const ds = partyThuTu();
  const i = ds.indexOf(bot.party);
  return i >= 0 ? i : ((bot.idx | 0) % Math.max(1, ds.length));
}
function vongMapCua(bot) { // số vòng xoay hiện tại của party này (giờ VN + lệch pha + lệnh xoay ngay)
  const cd = caiDat();
  if (!cd.xoayBat) { // tắt xoay: đóng băng vòng — kể cả bot chưa từng gán bãi (trước đây _xmVong null thì vẫn chạy theo đồng hồ, drill P2b rớt)
    if (bot._xmVong == null) bot._xmVong = Math.floor((Date.now() + GV.VN) / (Math.max(1, cd.xoayPhut | 0) * 60000)) + (cd.dichVong | 0);
    return bot._xmVong;
  }
  const ck = Math.max(1, cd.xoayPhut | 0) * 60000;
  const lech = Math.min(Math.max(0, cd.xoayLechMs | 0), ck - 1) * partyBase(bot);
  return Math.floor((Date.now() + GV.VN + lech) / ck) + (cd.dichVong | 0);
}
function tronHien() { // vòng tròn hiện hành, chỉ giữ zone có dữ liệu bãi
  const ds = caiDat().vongTron.filter((z) => ZONE_TRAIN && ZONE_TRAIN[z]);
  if (ds.length) return ds;
  return MAP_XOAY_MAC.filter((z) => ZONE_TRAIN && ZONE_TRAIN[z]);
}
function loCuaZone(z) { // cấp thấp nhất của bãi (cửa capVao) — ZONE_TRAIN, không thì dải BANDS
  const zt = ZONE_TRAIN && ZONE_TRAIN[z];
  if (zt && zt.lo != null) return zt.lo | 0;
  for (const b of BANDS) if (b.chinh === z) return b.lo;
  return 1;
}
function phuCuaTron(tron) { // bãi phụ làm tràn, sau vòng tròn, không trùng
  const ds = [];
  for (const b of BANDS) for (const z of b.phu) if (!tron.includes(z) && ZONE_TRAIN && ZONE_TRAIN[z] && !ds.includes(z)) ds.push(z);
  return ds;
}
function ungVienXoay(bot, vong, ha) { // ứng viên theo thứ tự ưu tiên: từ vị trí vòng tròn, rồi bãi phụ
  const tron = tronHien(), n = tron.length;
  const tronPos = (((partyBase(bot) + vong) % n) + n) % n;
  const batDau = Math.max(0, tronPos - (ha | 0)); // hạ bậc: lùi về map thấp hơn, không quấn lên map cao
  return [...tron.slice(batDau), ...tron.slice(0, batDau), ...phuCuaTron(tron)];
}
function demChet(bot, zone) { // số lần chết ở zone này trong 60 phút qua
  const lich = bot._chetLich || [], gio = Date.now() - 3600000;
  let n = 0;
  for (const c of lich) if (c.z === zone && c.t > gio) n++;
  return n;
}
function viTriTron(bot) { // vị trí bãi hiện tại của bot trong vòng tròn (không có thì vị trí vòng)
  const tron = tronHien();
  const i = tron.indexOf(bot.baiTrain && bot.baiTrain.zone);
  if (i >= 0) return i;
  return (((partyBase(bot) + vongMapCua(bot)) % tron.length) + tron.length) % tron.length;
}
function sanKhaThi(bot) { // vị trí sàn khả thi: map thấp nhất mà cấp bot đủ cửa vào, không cao hơn vị trí hiện tại
  const tron = tronHien(), lvl = bot.h.lvl | 0;
  const vt = viTriTron(bot);
  let j = -1;
  for (let i = 0; i <= vt && i < tron.length; i++) if (loCuaZone(tron[i]) <= lvl) j = i;
  return j < 0 || j === vt ? -1 : j;
}
// Chọn bãi + điểm riêng ổn định: vòng tròn xoay tua, trong bãi chọn ĐIỂM ÍT BOT
// NHẤT (20 điểm/bãi). Áp cho mọi cách tạo bot. Chỉ gọi ở ranh giới chuyến / lúc
// xoay vòng — không dịch chuyển giữa trận. Giữ bãi cũ trong cùng vòng nếu chưa
// quá tải (≤12): chết về thành quay lại đúng điểm cũ, không nhảy bãi mỗi chuyến.
function capNhatBai(bot) {
  const cfg = bot.cfg;
  if (!ZONE_TRAIN || DO_MODE) {
    bot.baiTrain = { zone: cfg.zone, cx: cfg.cx, cy: cfg.cy, r: cfg.r || 320, mobs: cfg.mobs, mobLv: cfg.mobLv };
    return bot.baiTrain;
  }
  const lvl = bot.h.lvl | 0;
  const cd = caiDat();
  const vong = vongMapCua(bot);
  const ep = bot._xmEp === true;
  if (bot._xmVong !== vong) { bot._xmVong = vong; bot._xmHa = 0; } // vòng mới: thử lại từ đầu
  let ha = bot._xmHa | 0;
  let cands = ungVienXoay(bot, vong, ha);
  // Chết nhiều ở bãi đầu danh sách thì hạ 1 bậc (tối đa 5 bậc/vòng, không hạ dưới sàn 0).
  while (ha < 5) {
    const z0 = cands[0];
    const tron = tronHien();
    const pos0 = tron.indexOf(z0);
    if (pos0 <= 0 || demChet(bot, z0) < cd.chetGio) break;
    ha++; bot._xmHa = ha; cands = ungVienXoay(bot, vong, ha);
  }
  const demZone = new Map(), demDiem = new Map();
  for (const b of bots) {
    const T = b.baiTrain; if (!T) continue;
    if (b._xmVong !== vong) continue; // bãi của VÒNG CŨ (bot chưa sang vòng mới: đang hoạt động/về thành) — không chiếm chỗ vòng này, kẻo đếm ảo làm tràn dây chuyền (drill v2 P2: party 16 dạt sang 320/225)
    demZone.set(T.zone, (demZone.get(T.zone) || 0) + 1);
    const k = T.zone + ":" + (T.pt != null ? T.pt : (T.cx + "," + T.cy));
    demDiem.set(k, (demDiem.get(k) || 0) + 1);
  }
  const cu = bot.baiTrain;
  let chon = cands[0], itNhat = Infinity;
  if (ep || (bot._xmHa | 0) > 0) {
    // GHIM bãi hạ bậc: bot đang bị ép gán lại do chết nhiều/bị chặn thì ở đúng
    // bãi đã hạ, KHÔNG tràn lên bãi cao hơn khi bãi sàn đầy (drill v2 lượt 3:
    // 26 lượt hạ bậc tràn ngược 322->336, 321->322 vì bãi sàn đủ 9 con).
    chon = cands[0];
  } else {
    for (const z of cands) {
      const n = demZone.get(z) || 0;
      if (n < 9) { chon = z; break; }
      if (n < itNhat) { itNhat = n; chon = z; }
    }
  }
  if (!ep && cu && cu.zone === chon && (demZone.get(chon) || 0) <= 12) {
    const Z0 = N.ZONES && N.ZONES.get ? N.ZONES.get(+cu.zone) : null;
    if (Z0 && Array.isArray(Z0.m) && Z0.m.length) { cu.mobs = Z0.m; cu.mobLv = Math.max(Z0.lo | 0, Math.min(Z0.hi | 0, lvl)); }
    return cu;
  }
  const zt = ZONE_TRAIN[chon];
  if (!zt || !Array.isArray(zt.pts) || !zt.pts.length) {
    bot.baiTrain = { zone: cfg.zone, cx: cfg.cx, cy: cfg.cy, r: cfg.r || 320, mobs: cfg.mobs, mobLv: cfg.mobLv };
    return bot.baiTrain;
  }
  let ptIdx = 0, ptIt = Infinity;
  for (let i = 0; i < zt.pts.length; i++) {
    const n = demDiem.get(chon + ":" + i) || 0;
    if (n < ptIt) { ptIt = n; ptIdx = i; }
  }
  const pt = zt.pts[ptIdx];
  const Z = N.ZONES && N.ZONES.get ? N.ZONES.get(+chon) : null;
  const mobs = (Z && Array.isArray(Z.m) && Z.m.length) ? Z.m : cfg.mobs;
  const mobLv = Z ? Math.max(Z.lo | 0, Math.min(Z.hi | 0, lvl)) : cfg.mobLv;
  const zoneCu = cu && cu.zone;
  bot.baiTrain = { zone: chon, cx: pt[0], cy: pt[1], r: zt.r || 320, mobs, mobLv, pt: ptIdx };
  bot._xmEp = false;
  // Thời gian đứng bãi chỉ reset khi bãi THẬT SỰ đổi: bot về thành rồi quay lại
  // cùng bãi (gán lại mới nhưng cùng zone) thì vẫn tính tiếp, kẻo vòng lặp
  // về thành/bị đánh hết thuốc reset clock 120 giây mãi, kiểm tra "bãi không
  // ăn được" không bao giờ nổ (drill v2 lượt 4: 2/3 bot cấp 1 kẹt ở bãi 201).
  if (zoneCu !== chon) { bot._baiTu = Date.now(); bot._baiGiet0 = bot.stats.giet | 0; bot._baiBo0 = bot.stats.bo | 0; }
  return bot.baiTrain;
}
// Đưa bot về đúng chỗ train hiện tại (bãi theo cấp), ghi hiện diện.
function veBaiTrain(bot) {
  const T = baiTrain(bot);
  const kpB = tkKep(T.zone, T.cx, T.cy);
  bot.zone = T.zone; bot.x = kpB[0]; bot.y = kpB[1]; bot.dir = 2;
  try { DO.baiNay(bot.key, T.zone); } catch {}
  hienDien(bot);
}
// Bảng chiêu theo cấp hiện tại (cache theo cấp + sách đã học) — gọi đầu mỗi nhịp, rẻ khi chưa lên cấp.
function lamMoiTab(bot) {
  const lvl = bot.h.lvl | 0;
  if (lvl !== bot.tabLvl) {
    bot.tab = BC.bangChieu(bot.cfg.fac, bot.cfg.eqt, lvl, new Set(bot.h.books || []));
    bot.tabLvl = lvl;
  }
}

// Tài khoản + nhân vật bot: có sẵn thì dùng lại (đúng tên + đúng phái), chưa có thì tạo mới
// (đồ MAXPING + lên 200 đúng luật chung). nameSet: tên đã có (quét 1 lần lúc khởi động) + tên đã nhận.
function taoBot(cfg, tab, nameSet) {
  const tkCu = D.docTk(cfg.acct);
  if (tkCu && tkCu.nv && tkCu.nv[0]) {
    const h0 = tkCu.nv[0];
    if (h0.name === cfg.ten && +h0.fac === cfg.fac) {
      if (!tkCu.npc) { tkCu.npc = 1; D.ghiTk(tkCu); }
      return { tk: tkCu, h: h0, moi: false };
    }
    throw new Error(`Tài khoản ${cfg.acct} đã có nhân vật khác (${h0.name}) — không ghi đè`);
  }
  let ten = null;
  for (const cand of [cfg.ten, ...(cfg.tenDuPhong || [])]) {
    if (!nameSet.has(D.khoaTen(cand))) { ten = cand; break; }
  }
  if (!ten) throw new Error(`Tên ${cfg.ten} và tên dự phòng đều đã có người dùng`);
  nameSet.add(D.khoaTen(ten));
  const t = Date.now();
  const h = { v: 1, slot: 0, name: ten, server: tenMayChu(), lvl: 1, exp: 0, gold: 0, xu: 0, bag: [], equip: {}, looks: {},
    uN: 0, locDo: 0, sex: cfg.sex, series: cfg.series, fac: cfg.fac, facKey: cfg.facKey, start: {}, created: t, last: t,
    attr: { ...tab.attr }, skills: { ...tab.skills, ...tab.luyen }, books: [...tab.books],
    luyen: { ...tab.luyen0 } }; // độ luyện ở cấp đang có = 0: vừa chạm trần bảng luyện (như công cụ quản trị)
  const tk = { v: 1, ten: cfg.acct, bam: D.bam(crypto.randomBytes(24).toString("hex")), admin: false, phien: null,
    nv: [h, null, null], tao: t, vao: null, npc: 1 };
  DO.taoQua(h, { tien: TIEN_MAXPING, xu: XU_MAXPING, mon: doTheoPhai(h, cfg.eqt) }); // đồ + tiền + Xu như mã MAXPING
  h.exp += EXP_MAXPING;
  const len = N.lenCap(h); // lên cấp đúng luật chung, trần 200
  if (h.lvl !== 200) throw new Error(`Lên cấp MAXPING chỉ tới cấp ${h.lvl} (cần 200)`);
  N.themChong(h, BY.get("potion:3"), 20); // Kim Sáng Dược (đại): hồi sinh lực
  N.themChong(h, BY.get("potion:8"), 20); // Ngưng Thần đan (đại): hồi nội lực
  DO.chuan(h);
  // Mặc đồ: túi -> ô trang bị theo SLOT_OF của máy chủ (nhẫn 2 chiếc: Ring1 rồi Ring2)
  for (const it of [...h.bag]) {
    const x = BY.get(it.k); if (!x || typeof x.t !== "number") continue;
    let slot = DO.SLOT_OF[x.t]; if (!slot) continue;
    if (slot === "Ring1" && h.equip.Ring1) slot = "Ring2";
    if (h.equip[slot]) continue;
    h.equip[slot] = it; h.bag.splice(h.bag.indexOf(it), 1);
  }
  for (const [slot, it] of Object.entries(h.equip)) {
    const x = BY.get(it.k);
    if (x && LOOK_KEYS.includes(x.g) && x.id) h.looks[x.g] = x.id; // kiểu dáng người khác nhìn thấy
  }
  DO.chuan(h);
  D.ghiTk(tk);
  try { NK.ghi("npc", cfg.acct, ten, `Tạo NPC: ${FAC_TEN[cfg.facKey]} hệ ${TEN_NHANH[cfg.eqt]}, cấp 200, đồ MAXPING + ngựa Siêu Quang (lên ${len} cấp)`); } catch {}
  return { tk, h, moi: true };
}

// Tạo bot mới từ cấp 1 — NHƯ NGƯỜI CHƠI THẬT MỚI TẠO NHÂN VẬT (lệnh Huy 18:51 26/11/2026):
// lvl 1, exp 0, gold 0, xu 0, túi rỗng, không đồ, không sách, không bình, không ngựa.
// Mọi thứ sau đó đều farm/lên cấp/mua bằng đúng luật chung. Tên/phái/nhánh/giới/hệ đặt sẵn như cũ.
function taoBotCap1(cfg, nameSet) {
  const tkCu = D.docTk(cfg.acct);
  if (tkCu && tkCu.nv && tkCu.nv[0]) {
    const h0 = tkCu.nv[0];
    if (h0.name === cfg.ten && +h0.fac === cfg.fac) {
      if (!tkCu.npc) { tkCu.npc = 1; D.ghiTk(tkCu); }
      return { tk: tkCu, h: h0, moi: false };
    }
    throw new Error(`Tài khoản ${cfg.acct} đã có nhân vật khác (${h0.name}) — không ghi đè`);
  }
  let ten = null;
  for (const cand of [cfg.ten, ...(cfg.tenDuPhong || [])]) {
    if (!nameSet.has(D.khoaTen(cand))) { ten = cand; break; }
  }
  if (!ten) throw new Error(`Tên ${cfg.ten} và tên dự phòng đều đã có người dùng`);
  nameSet.add(D.khoaTen(ten));
  const t = Date.now();
  const h = { v: 1, slot: 0, name: ten, server: tenMayChu(), lvl: 1, exp: 0, gold: 0, xu: 0, bag: [], equip: {}, looks: {},
    uN: 0, locDo: 0, sex: cfg.sex, series: cfg.series, fac: cfg.fac, facKey: cfg.facKey, start: {}, created: t, last: t,
    attr: {}, skills: {}, books: [], luyen: {} };
  const tk = { v: 1, ten: cfg.acct, bam: D.bam(crypto.randomBytes(24).toString("hex")), admin: false, phien: null,
    nv: [h, null, null], tao: t, vao: null, npc: 1 };
  DO.chuan(h);
  D.ghiTk(tk);
  try { NK.ghi("npc", cfg.acct, ten, `Tạo NPC: ${FAC_TEN[cfg.facKey]} hệ ${TEN_NHANH[cfg.eqt]}, cấp 1 (reset lv1 — không đồ/tiền/sách cấp phát)`); } catch {}
  // Đo lường (chỉ máy thử): đặt cấp đo bằng đúng hàm lên cấp của game, để đo bãi theo cấp.
  if (DO_MODE && Number.isInteger(cfg.lvl) && cfg.lvl > 1) {
    h.exp = tienTrinh({ lvl: cfg.lvl, exp: 0 });
    const len = N.lenCap(h);
    if (h.lvl !== cfg.lvl) throw new Error(`Đặt cấp đo chỉ tới cấp ${h.lvl} (cần ${cfg.lvl})`);
    h.exp = 0;
    DO.chuan(h);
    D.ghiTk(tk);
    try { NK.ghi("npc", cfg.acct, ten, `Đặt cấp đo: lên ${len} cấp tới cấp ${cfg.lvl} (chỉ máy thử)`); } catch {}
  }
  return { tk, h, moi: true };
}

// Ép bảng chiêu của bot về đúng chuẩn phái (cả khi tài khoản đã tạo từ bản cũ thiếu / thừa chiêu).
function chuanChieu(bot) {
  const tab = bot.tab;
  // Chiêu luyện đã học (sách) giữ nguyên cấp do độ luyện quyết — bảng theo cấp không cấp phát lại.
  const luyenCu = {};
  for (const [id, lv] of Object.entries(bot.h.skills || {})) if (DO.laLuyen(id) && (lv | 0) > 0) luyenCu[id] = lv | 0;
  bot.h.skills = { ...tab.skills, ...tab.luyen, ...luyenCu };
  bot.h.books = [...tab.books];
  bot.h.luyen = { ...tab.luyen0 };
  bot.h.attr = { ...tab.attr };
}

// Đồng bộ chiêu + tiềm năng theo cấp hiện tại (chạy ở thành, sau mỗi lần lên cấp):
// bảng chiêu suy lại ở cấp mới (đúng ngân sách điểm đã kiếm được — không cho thêm điểm),
// chiêu luyện đã học giữ nguyên, sách giữ nguyên. Trả true nếu có đổi.
function dongBoCap(bot) {
  const lvl = bot.h.lvl | 0;
  if (lvl === bot.capDaDongBo) return false;
  bot.tab = BC.bangChieu(bot.cfg.fac, bot.cfg.eqt, lvl, new Set(bot.h.books || []));
  bot.tabLvl = lvl;
  const luyenCu = {};
  for (const [id, lv] of Object.entries(bot.h.skills || {})) if (DO.laLuyen(id) && (lv | 0) > 0) luyenCu[id] = lv | 0;
  bot.h.skills = { ...bot.tab.skills, ...luyenCu };
  bot.h.attr = { ...bot.tab.attr };
  DO.hamChieu(bot.h);
  bot.capDaDongBo = lvl;
  ghiDoLuong(bot, "cap", {});
  tinhChiSo(bot); // chiêu/tiềm năng đổi thì chỉ số đổi: tính lại (máu/nội lực đầy ở thành như cũ)
  log(`đồng bộ cấp ${lvl} (${bot.h.name}): ${Object.keys(bot.tab.skills).length} chiêu, bãi ${bot.baiTrain ? bot.baiTrain.zone : bot.cfg.zone}`);
  return true;
}


// ---------- bot giong nguoi (30/11/2026, staging — chi doi cach the hien / thoi gian thao tac) ----------
// Nguyen tac: khong doi phan thuong, ti le, tien do, toc do thiet ke, noi dung nhiem vu.
// Moi cho doi chi them: dung o tam tuong tac, quay mat ve muc tieu, cho o nhip nguoi co
// jitter rieng tung bot (deadline Date.now + ri + hash theo tai khoan), lech pha giua cac bot.
// Nhap tick chung 1,5 giay giu nguyen (kien truc) — lech pha o tang thao tac, khong phai tang tick.
// Ngua: trang thai _gnNgua chi la hinh + nhip dung (khong tang buoc buocToi — toc do giu nguyen).
// Cooldown doi ngua 3 giay (world.js NGUA_CHO / tkbot NGUA_CHO), nghi 5 giay sau khi xuong vi
// chieu cam ngua (tkbot NGUA_NGHI). Khong co lenh cam cuoi moi cho doi thoai/vat pham/vao tran/
// vao nha trong code game — cho nao xuong ngua duoi day la QUY UOC THE HIEN, ghi ro tung cho.
const GN_NGUA_CHO = 3000;   // doi ngua cach nhau >= 3 giay (world.js:72-74, tkbot.js:53)
const GN_NGUA_NGHI = 5000;  // xuong vi chieu cam ngua thi 5 giay moi len lai (tkbot.js:57)
const GN_LA_HAN_TOI_DA = 3; // dungLaHan: toi da 3 quyen/chuyen ve thanh (truoc: 10 quyen/1 nhip)
function _gnDangCuoi(bot) { return bot._gnNgua !== false; } // undefined = chua doi trang thai: nhu cu, ve cuoi
function _gnCoNgua(bot) { return !!(bot.look && bot.look.horse); } // co ngua trong look dang mac (tinhChiSo)
function _gnNguaMoiDoi(bot) { return Date.now() - (bot._gnNguaLuc || 0) < 1500; } // vua len/xuong: nhip nay dung
function _gnQuayMat(bot, x, y) { // quay mat ve muc tieu, cung cong thuc 8 huong _dirCua (snapshot giu huong khi dung)
  const dx = x - bot.x, dy = (y - bot.y) * 2;
  if (Math.hypot(dx, dy) > 5) bot.dir = _dirCua(dx, dy);
}
function _gnChoKhoa(bot, khoa, a, b) { // cho co jitter rieng tung bot; tra false khi dang cho, true khi het cho
  const now = Date.now();
  if (bot._gnKhoa !== khoa) {
    bot._gnKhoa = khoa;
    bot._gnChoDen = now + a + (tkHash(`${bot.cfg.acct}|${khoa}`) % Math.max(1, b - a)) + ri(0, 250);
    return false;
  }
  if (now < bot._gnChoDen) return false;
  bot._gnKhoa = null; bot._gnChoDen = 0; return true;
}
function _gnSanSangDanh(bot, khoa, a, b) { // cho don dau 1 lan/muc tieu: xong roi thi giu san sang cho toi khi doi muc tieu
  if (bot._gnDanhKhoa === khoa) return true;
  if (!_gnChoKhoa(bot, "danh:" + khoa, a, b)) return false;
  bot._gnDanhKhoa = khoa; return true;
}
function _gnSanSang(bot, khoa, x, y, tam, a, b, xuong) { // dung o tam + quay mat + cho; tra true moi duoc thao tac
  const d = Math.hypot(x - bot.x, (y - bot.y) * 2);
  if (d > tam) { _gnQuayMat(bot, x, y); return false; }
  if (xuong) _gnXuongNguaNgay(bot);
  _gnQuayMat(bot, x, y);
  return _gnChoKhoa(bot, khoa, a, b);
}
function _gnLenNgua(bot) { // tra false o nhip len ngua (dung 1 nhip), true khi da cuoi / khong co ngua de len
  if (!_gnCoNgua(bot) || _gnDangCuoi(bot)) return true;
  const now = Date.now();
  if (now < (bot._gnNguaNghiDen || 0)) return false;
  if (now - (bot._gnNguaLuc || 0) < GN_NGUA_CHO) return false;
  bot._gnNgua = true; bot._gnNguaLuc = now; return false;
}
function _gnXuongNgua(bot) { // xuong vi chieu cam ngua (horse===1): + nghi 5 giay; tra false o nhip xuong
  if (!_gnDangCuoi(bot)) return true;
  const now = Date.now();
  if (now - (bot._gnNguaLuc || 0) < GN_NGUA_CHO) return false;
  bot._gnNgua = false; bot._gnNguaLuc = now; bot._gnNguaNghiDen = now + GN_NGUA_NGHI; return false;
}
function _gnXuongNguaNgay(bot) { // xuong ngay theo quy uoc the hien (thanh/ruong/giao thu/hai...): nhip dung do cua cho ben goi
  if (!_gnDangCuoi(bot)) return;
  bot._gnNgua = false; bot._gnNguaLuc = Date.now();
}
function _gnChuanBiNguaDi(bot, x, y) { // di xa (> 1 buoc 200) thi len ngua truoc; chang ngan giu nguyen trang thai
  const d = Math.hypot(x - bot.x, (y - bot.y) * 2);
  if (d <= 200 || !_gnCoNgua(bot)) return true;
  return _gnLenNgua(bot);
}
function _gnHorseChieu(bot) { // horse cua chieu sap dung trong bang xoay (chi doc, khong tien vongChieu); 0 = khong ro
  // Pha 1: horse của chiêu SẼ CAST (chung pick với peek/cast); não TẮT thì đúng chiêu đầu như cũ.
  try {
    const chon = _chonChieuChung(bot);
    if (chon) { const C = bot.chiSo; return (C.db[chon.id] && C.db[chon.id].horse) | 0; }
  } catch {}
  return 0;
}
function _gnChoPhepDanhTk(bot) { // dung luat chieu horse===1/2 cho hinh cuoi (khong doi luat sat thuong)
  if (_gnNguaMoiDoi(bot)) return false;
  const hv = _gnHorseChieu(bot);
  if (hv === 1 && _gnDangCuoi(bot)) return _gnXuongNgua(bot);
  if (hv === 2 && !_gnDangCuoi(bot) && _gnCoNgua(bot)) return _gnLenNgua(bot);
  return true;
}
function _gnTamDanh(bot) { // tam chieu sap dung + dung sai 250 (DUNG_SAI_TAM); mac dinh 90 + 250
  try {
    const C = bot.chiSo; if (!C) return 340;
    const { vocong } = napDuLieuBot();
    const xoay = bot.tab.xoay || [];
    if (naoDuocChay()) { // Pha 1: tầm của chiêu SẼ CAST (scorer pick), đúng với cổng peek
      const chon = _chonChieuChung(bot);
      if (chon) return chon.tam + DUNG_SAI_TAM;
    }
    for (let k = 0; k < xoay.length; k++) { // như cũ: chiêu lv > 0 đầu tiên, bất kể nội lực
      const id = xoay[(bot.vongChieu + k) % xoay.length];
      const lv = C.H.skills[id] | 0; if (lv <= 0) continue;
      return skTam(C.db[id], vocong.lvAttrs(C.db[id], lv)) + DUNG_SAI_TAM;
    }
  } catch {}
  return 340;
}
function _gnChieuSapDung(bot) { // đọc, KHÔNG đổi vongChieu: chiêu donHoatDong sắp dùng (để phát chieuBot đúng chiêu)
  // Quét y hệt chonChieu (xoay từ vongChieu, lv > 0, nội lực >= cost * 1.1) nhưng không tiến vongChieu,
  // không trừ nội lực. Phải giữ đồng bộ với chonChieu; drill đợt A kiểm tra FX khớp đòn 1-1.
  // Pha 1: dùng chung _chonChieuChung (memo theo nhịp) nên peek và cast là 1 chiêu, kể cả khi não BẬT.
  try {
    const chon = _chonChieuChung(bot);
    return chon ? { id: chon.id, lv: chon.lv } : null;
  } catch {}
  return null;
}
// QĐ-2 T1 (05/12/2026): cổng theo tầng + MỘT peek mỗi nhịp trong hdTkTick.
// HẰNG RIÊNG cho cổng máy chủ — CẤM đụng DUNG_SAI_TAM/SAI_TAM (dung sai tầng báo cáo của xuLyMotBao,
// khai chung 1 dòng ~2192: vị trí báo lệch >250 thì từ chối; tầm báo skTam + DUNG_SAI_TAM).
// Mặc định cả 3 tầng = 250, tức đúng cổng đợt A; T2 quét ứng viên theo tầng, H-B2 chốt số.
// H-B2 (Muse chọn theo lệnh Huy 14:42 05/12/2026 — điểm giữa dải quét T1+T2): [220, 190, 0].
const QD2_DS_TANG = [220, 190, 0]; // dung sai cổng theo tầng [ngắn, giữa, dài]
function _qd2Tang(tamThat) { return tamThat <= 200 ? 0 : (tamThat <= 700 ? 1 : 2); } // tầm thật đo được: 90 -> ngắn, 448 -> giữa, 960 -> dài
function _gnPeekTk(bot) { // MỘT peek mỗi nhịp: quét Y HỆT _gnChieuSapDung (lv > 0, nội lực >= cost * 1.1, KHÔNG tiến vongChieu) rồi tính tầm thật + tầng + cổng. Chỉ đọc, không đổi trạng thái bot.
  try {
    const sk = _gnChieuSapDung(bot);
    if (sk) {
      const C = bot.chiSo; const { vocong } = napDuLieuBot();
      const tamThat = skTam(C.db[sk.id], vocong.lvAttrs(C.db[sk.id], sk.lv));
      const tang = _qd2Tang(tamThat);
      return { id: sk.id, lv: sk.lv, tamThat, tang, ds: QD2_DS_TANG[tang], cong: tamThat + QD2_DS_TANG[tang] };
    }
  } catch {}
  // Không có chiêu đủ nội lực: giữ đúng cổng đợt A (_gnTamDanh — tầm chiêu đầu lv>0 + 250, không kiểm
  // nội lực) để các nhánh áp sát/veto không đổi hành vi; donHoatDong vẫn trả 0 như cũ, không đòn thật.
  return { id: 0, lv: 0, tamThat: null, tang: -1, ds: 0, cong: _gnTamDanh(bot) };
}
function _gnApSatVaDanh(bot, x, y, khoa, apDung) { // ap sat -> trong tam moi danh; don dau cho 1 nhip; ket thi danh nhu TK
  if (!_gnChuanBiNguaDi(bot, x, y)) { bot.act = "stand"; return false; }
  const tam = _gnTamDanh(bot);
  const d0 = Math.hypot(x - bot.x, (y - bot.y) * 2);
  buocToi(bot, x, y, 200);
  if (d0 > tam && !bot.buocKet) { bot.act = "run"; return false; }
  _gnQuayMat(bot, x, y);
  if (!_gnSanSangDanh(bot, khoa, 500, 1800)) { bot.act = "stand"; return false; }
  if (!_gnChoPhepDanhTk(bot)) { bot.act = "stand"; return false; }
  bot.act = "attack";
  const dmg = donHoatDong(bot);
  if (dmg > 0) { try { apDung(dmg); } catch {} }
  return true;
}
function _gnBuocToiTanTk(bot, sx, sy) { // TK: len ngua truoc khi di xa; nhip len ngua tra true de ben goi dung yen
  if (!_gnChuanBiNguaDi(bot, sx, sy)) { bot.act = "stand"; return true; }
  return buocToiTan(bot, sx, sy);
}
function _gnXepNhat(bot, gs, dem) { // giet xong chua nhat ngay: xep hang, nhat o nhip sau (han vat roi 133 giay — do.js TD.giay)
  bot._gnRoi = bot._gnRoi || [];
  bot._gnRoi.push({ gs: gs.slice(), dem, den: Date.now() + ri(600, 1400) });
}
function _gnNhatFlush(bot) { // chay dau tickBot: nhat cac me da het cho; chet thi giu lai, hoi sinh xong moi nhat
  const Q = bot._gnRoi;
  if (!Q || !Q.length) return;
  if (bot.mode === "chet") return;
  const now = Date.now();
  while (Q.length && now >= (Q[0].den || 0)) {
    const lot = Q.shift();
    try {
      const n = DO.nhat(bot.h, bot.key, lot.gs);
      if (lot.dem) { bot.stats.nhat += (n.nhan || []).length; bot.stats.tienNhat += n.tien || 0; }
    } catch (e) { log(`nhặt đồ lỗi (${bot.h.name}):`, e.message); }
  }
}
function _gnUongKhiCan(bot, kHp, kMp) { // duoi nguong thi cho 1 nhip (jitter) moi uong; binh cu con tac dung thi khong dot binh moi
  if (!bot.chiSo) return;
  const now = Date.now();
  bot._gnUongDen = bot._gnUongDen || {};
  for (const [k, loai, nguong] of [[kHp, "hp", NG_THUOC.hp], [kMp, "mp", NG_THUOC.mp]]) {
    const cur = loai === "hp" ? bot.hpCur / bot.hpMax : bot.mpCur / bot.mpMax;
    const pot = loai === "hp" ? bot.potHp : bot.potMp;
    if (cur >= nguong || pot) { bot._gnUongDen[loai] = 0; continue; }
    if (!bot._gnUongDen[loai]) { bot._gnUongDen[loai] = now + ri(300, 900); continue; }
    if (now < bot._gnUongDen[loai]) continue;
    if (uongThat(bot, k)) bot._gnUongDen[loai] = 0;
  }
}
// Viec thanh theo dung thu tu cu, moi nhip 1 viec + cho giua cac viec (xem viecThanh).
const GN_VIEC_DS = ["onl", "thuongDN", "laHan", "dongBoCap", "suaDo", "macDoRoi", "ktQuyetDinh", "banRac", "banThua", "muaBinh", "muaNgua", "hocSach", "quetSap", "chuanKT", "boSungChieu", "nopLuyen", "phuQuy"];
const GN_VIEC_JOB = {
  onl: (bot) => { try { ONL().dem(bot.h, bot.key, true); } catch {} try { ONL().lam(bot.h, bot.key, { viec: "nhan" }); } catch {} try { PD().lam(bot.h, bot.key, { viec: "nhan" }); } catch {} },
  thuongDN: (bot) => { nhanThuongDangNhap(bot); },
  laHan: (bot) => { dungLaHan(bot); },
  dongBoCap: (bot) => { dongBoCap(bot); },
  suaDo: (bot) => { suaDo(bot); },
  macDoRoi: (bot) => { macDoRoi(bot); },
  ktQuyetDinh: (bot, Q) => { try { Q.doiKT += KT.quyetDinh(bot) || 0; } catch (e) { log(`quyết định kinh tế lỗi (${bot.h.name}):`, e.message); } },
  banRac: (bot) => { try { KT.banRac(bot); } catch (e) { log(`bán rác lỗi (${bot.h.name}):`, e.message); } },
  banThua: (bot) => { try { KT.banThua(bot); } catch (e) { log(`bán thừa lỗi (${bot.h.name}):`, e.message); } },
  muaBinh: (bot) => { try { muaBinh(bot); } catch (e) { log(`mua bình lỗi (${bot.h.name}):`, e.message); } },
  muaNgua: (bot) => { muaNgua(bot); },
  hocSach: (bot) => { hocSach(bot); },
  quetSap: (bot, Q) => { try { Q.doiKT += KT.quetSapMua(bot) || 0; } catch (e) { log(`quét sạp mua lỗi (${bot.h.name}):`, e.message); } },
  chuanKT: (bot, Q) => { if (Q.doiKT) { try { DO.chuan(bot.h); tinhChiSo(bot); } catch (e) { log(`làm mới chỉ số lỗi (${bot.h.name}):`, e.message); } } },
  boSungChieu: (bot) => { boSungChieu(bot); },
  nopLuyen: (bot) => { nopLuyen(bot); },
  phuQuy: (bot) => { phuQuyTown(bot); },
};

function snapshot(bot) {
  const hp = bot.hpMax ? Math.max(0, Math.min(100, Math.round((100 * (bot.hpCur ?? bot.hpMax)) / bot.hpMax))) : 100;
  const mp = bot.mpMax ? Math.max(0, Math.min(100, Math.round((100 * (bot.mpCur ?? bot.mpMax)) / bot.mpMax))) : 100;
  // P1 (26/11/2026): 3 mốc nội suy / lần hiện diện + số đòn atkN + cờ fight, để client
  // vẽ chuyển động mượt và phát lại động tác đánh (world.js updateOther chỉ phát khi atkN đổi).
  // act suy từ mục tiêu (đường đánh trả không tự đặt act) — sạp / chết / đứng không có mục tiêu nên không ảnh hưởng.
  // Chuyển động chân thật (28/11/2026): mốc phủ KÍN khoảng hiện diện — trước 3 mốc chỉ phủ
  // 1000ms trong khi hiện diện cách nhau 1500ms nên client hết mốc, bot đứng chết ~0,5 giây
  // mỗi nhịp rồi nhảy đoạn mới. Nay 4 mốc phủ đủ span, nội suy THẲNG đều (e = f): mỗi đoạn
  // con 1/3 quãng đường trong 1/3 span, tốc vẽ = tốc trung bình thật của đoạn — khớp cách
  // client nội suy tuyến tính giữa 2 mốc (world.js updateOther). Bỏ smoothstep + Bézier
  // (30/11/2026): smoothstep làm tốc vẽ xung 0,78× → 1,44× → 0,78× mỗi đoạn, Bézier bịa
  // góc cua bot không hề đi (bước tick của bot là thẳng — buocToi). Dịch tức thời
  // (đổi map/về thành, đoạn > 600): giữ kiểu cũ thẳng/1 giây.
  // Số lần gửi, nhịp hiện diện, va chạm, đích đến không đổi.
  const t = Date.now(), px = bot.px ?? bot.x, py = bot.py ?? bot.y;
  const span = Math.max(500, Math.min(3000, t - (bot._pxT || t - 1500)));
  const doiMap = bot._pxZone != null && bot._pxZone !== bot.zone;
  bot.px = bot.x; bot.py = bot.y; bot._pxZone = bot.zone; bot._pxT = t;
  const act = bot.mucTieu ? "attack" : bot.act;
  // Ngồi (bày sạp/nghỉ) hay ĐANG MỞ SẠP mà look còn ngựa thì client tra bảng cưỡi ngựa, cột SitDown = -1
  // với cả 256 hàng vũ khí -> jx.draw trả rỗng, mất hẳn thân người (chỉ còn bảng/tên/vòng).
  // Luật client: ngồi = đã xuống ngựa (người thật ngồi khi cưỡi ngựa bị chặn). Chỉ mốc sit
  // bỏ ngựa khỏi look gửi đi; bot.look gốc không đổi, train/đánh vẫn cưỡi ngựa như cũ.
  // Giong nguoi: look gui di ton trong trang thai cuoi cua bot (_gnNgua). _gnNgua === false moi bo ngua;
  // undefined = chua tung doi trang thai thi giu look goc nhu cu. Ngoi van bo ngua nhu cu.
  // A4 (mục 2, 30/11/2026): chủ sạp ĐỨNG trông sạp cũng xuống ngựa — sạp đang mở thì
  // look gửi đi không có ngựa, dù act là "stand".
  // Kiểm lại mảnh 2 (01/12/2026, Huy nhắc lại "chỉ cho mở sạp, không cho ngồi bày bán"):
  // sạp đang mở thì KHÔNG BAO GIỜ gửi tư thế ngồi — chốt ở phễu duy nhất này, mọi
  // đường (kể cả "nghi" mở sạp cùng nhịp sau khi đã gán sit, hay chạm trần chuyển sang
  // "nghi") đều không lọt sit ra dây. "sit" chỉ gửi khi sạp đóng (ngồi nghỉ thuần).
  const sapMo = !!(bot.h && bot.h.sap && bot.h.sap.mo);
  const actGui = (act === "sit" && sapMo) ? "stand" : act;
  const look = (actGui === "sit" || sapMo || bot._gnNgua === false) ? { ...bot.look, horse: 0 } : { ...bot.look };
  const dx = bot.x - px, dy = bot.y - py, dy2 = dy * 2, dai = Math.hypot(dx, dy2);
  if (dai > 20) bot.dir = _dirCua(dx, dy2); // hướng đứng = hướng vừa đi (trước gần như hằng số 2)
  // act theo từng mốc (30/11/2026): mốc cuối giữ act cuối đoạn như cũ (attack khi có mục
  // tiêu, để client phát lại đòn theo atkN lúc tới nơi); các mốc giữa là "run" khi đoạn này
  // bot thật sự di chuyển (dai > 20, cùng ngưỡng đổi hướng) và act cuối là run/attack.
  // Trước đây cả 4 mốc mang "attack" mỗi khi có mục tiêu nên bot đi trong tư thế đánh,
  // chân không bước mà thân vẫn tịnh tiến (updateOther chỉ dùng tChay lúc act = "run").
  // Đứng/đánh tại chỗ (dai ≤ 20), ngồi, chết: mọi mốc giữ nguyên act cuối đoạn.
  const actGiua = dai > 20 && (actGui === "run" || actGui === "attack") ? "run" : actGui;
  const mocCu = (f) => [t - Math.round((1 - f) * 1000), Math.round(px + dx * f), Math.round(py + dy * f), bot.dir, f < 1 ? actGiua : actGui, bot.atkN | 0, 1, bot.mucTieu ? 1 : 0];
  if (doiMap || dai > 600) return { zone: bot.zone, lvl: bot.h.lvl | 0, npc: 1, look, tr: [mocCu(1 / 3), mocCu(2 / 3), mocCu(1)], hp, mp, ...(bot.buffs && bot.buffs.size ? { bl: [...bot.buffs.keys()] } : {}) };
  const moc = (f) => [t - Math.round((1 - f) * span), Math.round(px + dx * f), Math.round(py + dy * f), bot.dir, f < 1 ? actGiua : actGui, bot.atkN | 0, 1, bot.mucTieu ? 1 : 0];
  return { zone: bot.zone, lvl: bot.h.lvl | 0, npc: 1, look, tr: [moc(0), moc(1 / 3), moc(2 / 3), moc(1)], hp, mp, ...(bot.buffs && bot.buffs.size ? { bl: [...bot.buffs.keys()] } : {}) };
}

function hienDien(bot) {
  try {
    const r = TG.nhip(bot.fakeTk, { o: 0, tin: bot.lastTin, s: snapshot(bot) });
    // lastTin=null = chưa nhận đợt nào: đợt đầu chỉ ghi mốc, không trả lời tin cũ.
    // (Khởi tạo 0 là sai: tinId=0 khiến mốc không bao giờ ghi, rồi tin đầu tiên bị bỏ.)
    if (r && typeof r.tinId === "number") { if (bot.lastTin !== null && bot.lastTin !== undefined) docTin(bot, r.tin || []); bot.lastTin = r.tinId; }
  } catch (e) { if (!bot.loiHien || Date.now() - bot.loiHien > 60000) { bot.loiHien = Date.now(); log(`nhịp hiện diện lỗi (${bot.h.name}):`, e.message); } }
}

function soThuoc(bot, k) { return (bot.h.bag || []).filter((o) => o.k === k).reduce((t, o) => t + (o.n || 0), 0); }

function gietMot(bot, mob, lv) {
  const T = baiTrain(bot);
  const truTuong = mob == null; // giết trừu tượng (không có mục tiêu thật): nhịp sinh tinh anh mới áp được
  mob = mob || pick(T.mobs); lv = lv || T.mobLv;
  const x = bot.x, y = bot.y;
  // Chuyển sinh bước 2 (bot cần hồn): cứ 50 con trừu tượng thì 1 con tính là tinh anh (đúng nhịp
  // QD.tinhAnhMoi của quai-chung.js:1362) để hồn Linh Hồn Chiến có đường rơi 40%. Cổng TA_GAP/taBai
  // trong gietQuai tự chặn khi bãi không có tinh anh (con đó chỉ tính "bo"). Trước đây gietMot luôn
  // r[3]=0 nên bot không bao giờ có hồn, kẹt vĩnh viễn ở bước 2. Chỉ khi còn thiếu hồn (đã nộp + túi < cần);
  // giết có mục tiêu (vongDanh) giữ nguyên quái thường.
  let loai = 0;
  if (truTuong) {
    const D = bot.h && bot.h.cs;
    if (D && D.buoc === 2) {
      const M = CS().muc(D.vong);
      const trongTui = (bot.h.bag || []).reduce((t, it) => t + (it && it.k === CS().HON ? (it.n | 0) || 1 : 0), 0);
      if (D.hon + trongTui < M.hon) { bot._taDem = (bot._taDem | 0) + 1; if (bot._taDem % 50 === 0) loai = 2; }
    }
  }
  let kq;
  try { kq = DO.gietQuai(bot.h, [[bot.zone, mob, lv, loai, 0, x, y]], { ten: bot.cfg.acct, admin: false, key: bot.key }); }
  catch (e) { log(`giết quái lỗi (${bot.h.name}):`, e.message); return; }
  if (!kq || !kq.n) { bot.stats.bo += (kq && kq.bo) || 1; return; } // bị luật chặn: đếm để thấy trong kiểm chứng
  bot.kills++; bot.stats.giet++; bot.stats.kn += kq.kn || 0;
  ghiDoLuong(bot, "giet", { kn: kq.kn || 0, mob, mobLv: lv });
  ghiLuyenGiet(bot);
  const gs = [...(kq.roi || []).map((r) => r[2]), ...(kq.nhan || []).map((m) => m && m.g)].filter((g) => Number.isFinite(+g));
  if (gs.length) _gnXepNhat(bot, gs, true); // giet -> nhat o nhip sau, khong cung nhip
}

function giaCua(it) { try { return DO.giaBan(it) | 0; } catch { return 0; } }
function laDoFarm(it) {
  const x = BY.get(it.k);
  return !!(x && typeof x.t === "number" && x.t <= 10 && !it.kbh && !it.het && giaCua(it) > 0);
}
function laDoNgon(it) { // chỉ bày đồ ngon: đủ 6 dòng trở lên (Huy lệnh 23:32 01/12/2026 — xem khối lọc đồ ngon ở trên)
  const d = it.d || [];
  return laDoFarm(it) && d.length >= NGON_DONG;
}

function moSap(bot, dich) { // BỎ HẲN bày bán của BOT (Huy lệnh 14:05 02/12/2026): bot không mở sạp dưới bất kỳ đường nào. Sạp của NGƯỜI CHƠI không đụng (cho-troi.js "mo" giữ nguyên). Mọi chỗ gọi moSap đều rơi về đường không-sạp (ban -> luyen, nghi -> lang thang tản ra).
  return false;
  _gnXuongNguaNgay(bot); // bay sap thi xuong ngua + ngoi (luat client: ngoi = da xuong ngua)
  // Dọn món rác còn nằm trên sạp từ trước (bản cũ bày tất cả): thu về túi; túi đầy thì để lại chuyến sau.
  // Món ngon còn trên sạp: định giá lại theo chất nếu lệch ≥10% (công thức đổi / đồ đổi tay) — khỏi spam sạp vì lệch nhỏ.
  for (const it of [...((bot.h.sap && bot.h.sap.ds) || [])]) {
    if (laDoNgon(it)) {
      try {
        const moi = KT.giaChat(bot.h, it);
        if (moi > 0 && (it.gia | 0) > 0 && Math.abs(moi - (it.gia | 0)) / (it.gia | 0) >= 0.10) {
          CHO.lam(bot.fakeTk, bot.h, 0, { viec: "dinhGia", u: it.u, gia: moi });
        }
      } catch (e) { /* dưới cấp 80 / lỗi: giữ giá cũ */ }
      continue;
    }
    try { CHO.lam(bot.fakeTk, bot.h, 0, { viec: "thuHoi", u: it.u }); }
    catch (e) { /* túi đầy / món vướng: để lại, không kẹt */ }
  }
  let dinh = 0;
  for (const it of [...bot.h.bag]) {
    if (!laDoNgon(it)) continue; // đồ rác không bày (bán cho NPC ở viecThanh — lệnh Huy 01:49 27/11/2026)
    try { CHO.lam(bot.fakeTk, bot.h, 0, { viec: "dinhGia", u: it.u, gia: KT.giaChat(bot.h, it) }); dinh++; }
    catch (e) { /* món không lên sạp được thì để túi */ }
  }
  if (!dinh && !(bot.h.sap && (bot.h.sap.ds || []).length)) {
    bot.demKhongSap = (bot.demKhongSap || 0) + 1; // toàn đồ rác / chưa có đồ: về train, khỏi spam nhật ký
    if (bot.demKhongSap % 10 === 1) log(`không có đồ ngon để bày (${bot.h.name}) — về train tiếp`);
    return false;
  }
  try { CHO.lam(bot.fakeTk, bot.h, 0, { viec: "loiRao", qc: QC }); } catch (e) { log(`đặt lời rao lỗi (${bot.h.name}):`, e.message); return false; }
  const dsDiem = thanhCua(bot).stalls;
  for (let i = 0; i < dsDiem.length; i++) {
    const [sx0, sy0] = dsDiem[(i + (dich | 0)) % dsDiem.length];
    const kpM = tkKep(thanhCua(bot).zone, sx0, sy0); const sx = kpM[0], sy = kpM[1]; // 23: điểm sạp phải là ô đi được theo lưới client
    bot.x = sx; bot.y = sy; hienDien(bot); // chỗ mở sạp = chỗ đang đứng (nhịp gần nhất của máy chủ)
    try {
      const r = CHO.lam(bot.fakeTk, bot.h, 0, { viec: "mo", on: 1, bai: thanhCua(bot).zone, x: sx, y: sy });
      bot.stallSpot = [sx, sy];
      log(`mở sạp ở ${thanhCua(bot).ten}: ${bot.h.name} — ${r && r.msg ? r.msg : ""}`);
      return true;
    } catch (e) { /* chỗ này sát sạp khác / ngoài vùng an toàn: thử điểm dự phòng */ }
  }
  log(`không mở được sạp (${bot.h.name}) — 3 điểm đều vướng, về train tiếp`);
  return false;
}

function dongSap(bot) {
  try { CHO.lam(bot.fakeTk, bot.h, 0, { viec: "mo", on: 0 }); } catch {}
  const tin = bot.h.choTin || [];
  if (tin.length) { bot.stats.ban += tin.length; log(`sạp báo (${bot.h.name}):`, tin.join(" · ")); bot.h.choTin = []; }
}

// Rao BÁN (lệnh Huy 12:39 26/11 — bot được phép rao mua bán): chỉ khi sạp đang mở và có đồ; đi qua cửa
// tiết lưu kênh chung RIÊNG cho rao (traLoiChungAll / CHAT_CHUNG_MS) — từ 27/11/2026 câu trả lời trực tiếp
// không qua cửa này nữa nên cửa này chỉ còn siết rao (cả bầy ≤ ~2 tin rao/phút).
// ĐX-1 (Huy duyệt 00:42 27/11/2026): rao lần đầu 5–15 giây sau khi mở sạp; còn ngồi bán thì rao lại mỗi ~100 giây (+ jitter).
// Sạp trống thì không rao. Rao MUA không làm (xem báo cáo đợt việc): giao dịch cần 2 trình duyệt thẩm định
// lẫn nhau, bot không có cơ chế an toàn để nhận mua đồ người chơi.
const RAO_BAN_MS = 1200 * 1000; // ĐX-1: còn ngồi bán thì rao lại mỗi ~1200 giây (qua cửa chung nên cả bầy ≤ ~2 tin/phút)
const RAO_MAX = 100; // Huy chốt 01:15 27/11/2026: tin rao ≤100 ký tự (trần TIN_MAX ở the-gioi.js) — rút ở ranh giới từ, giữ nguyên tên + giá cả 2 món
function rutTinRao(mon, monDau, tenThanh) {
  // Ưu tiên: giữ nguyên danh sách món → rút khẩu hiệu trước → rút đầu → cuối cùng chỉ còn món đầu (không bao giờ cắt giữa tên/giá)
  const khauHieu = ["Tới mà xem, đừng hỏi nhiều.", "Tới mà xem.", "Tới xem."];
  const ten = tenThanh || "Biện Kinh";
  const daus = [`Bán đồ ngon ở sạp ${ten}: `, `Sạp ${ten}: `, ""];
  for (const d of daus)
    for (const kh of khauHieu) {
      const t = `${d}${mon}. ${kh}`;
      if (t.length <= RAO_MAX) return t;
    }
  for (const d of daus) { const t = d + mon; if (t.length <= RAO_MAX) return t; }
  return monDau; // tên/giá quá dài: chỉ món đầu nguyên vẹn
}
function raoBan(bot) {
  // BỎ HẲN rao sạp của BOT (Huy lệnh 14:05 02/12/2026, cùng lệnh bỏ bày bán): không rao dưới bất kỳ đường nào, kể cả VL_NPC_CHOI_RAO=1. Sạp của người chơi không đụng.
  return;
  // Huy lệnh 18:26 30/11/2026: TẮT rao bán thế giới. Chỉ bật lại khi VL_NPC_CHOI_RAO=1.
  // Sạp/bày bán, trả lời khi hỏi (traLoi) và chat tám giữ nguyên — chỉ đường quảng cáo định kỳ này chết.
  if (CO.doc("VL_NPC_CHOI_RAO") !== "1") return;
  const ds = (bot.h.sap && bot.h.sap.mo && bot.h.sap.ds) || [];
  if (!ds.length) return; // sạp trống / chưa mở: không rao
  const t = Date.now();
  if (t - traLoiChungAll < CHAT_CHUNG_MS) { bot.raoDen = t + 1500; return; } // ĐX-1: cửa chung bận thì thử lại nhịp sau (1,5 giây), khỏi dời +30 giây rồi mất lượt khi sạp đóng
  const dsMon = ds.slice(0, 2).map((it) => `<${DO.tenMon(it) || "?"}> ${(it.gia | 0) || giaCua(it)} lượng`); // giá niêm yết thật trên sạp; tên trong <> để hiện link món (its theo thứ tự)
  const tin = rutTinRao(dsMon.join(", "), dsMon[0], thanhCua(bot).ten);
  traLoiChungAll = t;
  bot.raoDen = t + RAO_BAN_MS + ri(0, 20 * 1000);
  try {
    const sap = bot.h.sap || {}, its = ds.slice(0, 2).map((it) => { const { x, y, ...r } = it; return JSON.parse(JSON.stringify(r)); });
    TG.chat(bot.fakeTk, { o: 0, ch: "CH_WORLD", t: tin, its, toas: [{ z: sap.bai || thanhCua(bot).zone, x: Math.round(sap.x != null ? sap.x : bot.x || 0), y: Math.round(sap.y != null ? sap.y : bot.y || 0) }] }, true);
  } catch (e) { log(`rao bán lỗi (${bot.h.name}):`, e.message); }
}

// ---------- chuyển sinh của bot (Q6 — Huy quyết 13:49 ngày 27/11/2026) ----------
// Bot cấp 200 + đã bái nhập phái thì tự đi chuỗi nhiệm vụ như người chơi, trần đếm/ngày như nhau
// (chuyen-sinh.js ngayMoi). Bước 1 (giết quái ngang cấp) và bước 3 (dấu Boss) chạy tự động qua đúng
// móc gietQuai (do.js) / ghiDau (boss-tg.js) sẵn có — ở đây chỉ lái nhận (buoc 0), nộp hồn (buoc 2)
// và xác nhận (buoc 4). Đo lường (DO_MODE) thì không lái, giữ số đo grind thuần.
// Xác nhận chỉ khi không trong hoạt động (hd) và không đang chết — khỏi lột xác giữa trận.
// ---------- chat tám (phân cụm, Huy lệnh 16:41 29/11/2026) ----------
// Bot CHỈ chủ động nói khi rảnh hết (mode "cho"/"nghi" — ngồi ở thành).
// Trước đây bot chỉ trả lời khi được hỏi + rao sạp; đây là hành vi mới.
// Chống spam: cả dàn ≤1 tin/60s (cấu hình), mỗi bot ≤1 tin/30 phút; câu mẫu
// là câu kể (không hỏi), ≤100 ký tự, giọng gắt sẵn có. Bot không trả lời tin
// tám của bot khác (luật tenBot ở traLoi) nên không có vòng lặp tự hỏi tự đáp.
const CHAT_TAM = [
  "Train cả buổi mới được có nhiêu đây, quái dai như đỉa.",
  "Ai bán đồ ngon thì ghé sạp, ta ngồi đây tới chiều.",
  "Mới lụm được món khá, để dành mặc chứ không bán đâu.",
  "Boss ra thì gọi nhau một tiếng, đừng có ăn mảnh.",
  "Dã Tẩu hôm nay chạy muốn gãy chân, còn mấy vòng nữa.",
  "Sát thủ khó nhằn thật, boss trâu quá trời.",
  "Chuyển sinh thêm vòng nữa là khỏe, ráng cày thôi.",
  "Tiền trang dạo này đông quá, chen không nổi.",
  "Ngựa chạy nhanh thật, cưỡi một vòng quanh thành đã ghê.",
  "Ai rảnh thì ra Ba Lăng ngồi chơi, đông vui lắm.",
  "Đồ rớt toàn rác, bán NPC được mấy đồng bạc.",
  "Luyện chiêu mãi chưa lên, chắc phải kiếm sách.",
  "Tối nay Tống Kim, phe nào cũng đánh tới chết.",
  "Phong Hỏa tối nay ai đi thì đi sớm, khỏi chen.",
  "Nhím béo chạy nhanh quá, rượt không kịp.",
  "Rương thần bí toàn đồ lạ, mở thử mới biết.",
  "Mưa gió gì cũng train, cấp không tự lên được.",
  "Bãi {bai} hôm nay đông người train quá.",
  "Đứng đây ngắm người qua lại cũng vui.",
  "Mới sửa đồ xong, tốn một mớ lượng.",
  "Ai có sách dư thì bán rẻ cho ta một quyển.",
  "Lên cấp rồi, ráng thêm chút nữa là tới.",
  "Đói thuốc quá, lát về thành mua bình.",
  "Chiều nay đi săn boss, đông vui lắm.",
  "Sạp ta có đồ mới, ai cần thì ghé xem.",
];
let chatTamLanAll = 0, chatTamDem = 0;
function chatTam(bot) {
  if (!CUM.ban || !CUM.chatTam || DO_MODE) return;
  if (!bot || (bot.mode !== "cho" && bot.mode !== "nghi")) return; // chỉ lúc rảnh hết ở thành
  const now = Date.now();
  if (now - chatTamLanAll < CUM.chatTamGiay * 1000) return; // cửa chung cả dàn
  if (bot.chatTamLan && now - bot.chatTamLan < CUM.chatTamBotPhut * 60 * 1000) return;
  if (bot.traLoiDen && now < bot.traLoiDen) return; // vừa trả lời ai đó thì thôi, khỏi 2 tin liền
  const ngaySo = Math.floor((now + 7 * 3600e3) / 86400e3); // ngày VN — đổi câu theo ngày
  const chon = (bot.idx * 31 + ngaySo + Math.floor(now / (CUM.chatTamBotPhut * 60 * 1000))) % CHAT_TAM.length;
  let noi = CHAT_TAM[chon];
  if (noi.includes("{bai}")) noi = noi.replace("{bai}", DO.tenBai(bot.zone) || "bãi quái");
  if (noi.length > 100) noi = noi.slice(0, 100);
  chatTamLanAll = now; bot.chatTamLan = now; chatTamDem++;
  try { TG.chat(bot.fakeTk, { o: 0, ch: "CH_WORLD", t: noi }); }
  catch (e) { log(`chat tám lỗi (${bot.h.name}):`, e.message); }
}

// ---------- hội thoại thế giới có tư duy (Huy lệnh 14:09 02/12/2026 — việc 48) ----------
// Bot rảnh ở thành mở chuyện với nhau trên kênh thế giới: AI sinh từng câu nối
// nội dung câu trước, qua lại 2–4 lượt rồi dứt chủ đề. Thay thế chat tám câu
// cứng khi bật (VL_NPC_CHOI_HOI_THOAI=1, mặc định BẬT): AI tắt/hỏng/hết ngân
// sách thì IM — không câu mẫu, không lặp. Tắt hẳn (VL_NPC_CHOI_HOI_THOAI=0)
// thì chatTam cũ chạy như cũ. Trả lời khi NGƯỜI CHƠI hỏi (traLoi) không đổi;
// rao bán thế giới vẫn TẮT như lệnh 30/11/2026.
const HOI_THOAI_BAT = CO.doc("VL_NPC_CHOI_HOI_THOAI") !== "0";
const HT_GIAN_CACH_MS = Math.max(30, +CO.doc("VL_NPC_CHOI_HT_GIAN_CACH") || 600) * 1000; // giữa 2 cuộc
const HT_LUOT_GIAY = Math.max(3, +CO.doc("VL_NPC_CHOI_HT_LUOT_GIAY") || 25); // giữa 2 lượt
const HT_LUOT_TOI_DA = Math.max(2, Math.min(6, +CO.doc("VL_NPC_CHOI_HT_LUOT") || 4));
const HT_BOT_PHUT = Math.max(1, +CO.doc("VL_NPC_CHOI_HT_BOT_PHUT") || 30); // mỗi bot cách nhau tối thiểu bấy nhiêu phút giữa 2 cuộc (sàn 1 phút để drill nén nhịp được; mặc định 30)
const HT_CHU_DE = [
  { id: "train", ten: "cày cấp ở bãi quái" },
  { id: "boss", ten: "săn boss" },
  { id: "tongkim", ten: "Tống Kim" },
  { id: "chieuthuc", ten: "chiêu thức và sách võ công" },
  { id: "ngua", ten: "ngựa và đường đi" },
  { id: "chuyensinh", ten: "chuyển sinh" },
  { id: "do", ten: "đồ rớt và sửa đồ" },
  { id: "tientrang", ten: "tiền trang và buôn bán" },
  { id: "monphai", ten: "chuyện môn phái" },
  { id: "thuoc", ten: "thuốc và bình máu" },
];
let ht = null; // cuộc đang mở: { a, b, lichSu, luotToiDa, chuDe, chuDeId, den, dangCho }
let htLanCuoi = 0, htDem = 0, htChuDeGan = [];
let htGanDay = []; // câu đã gửi gần đây (chuẩn hóa), tối đa 30 — chống lặp toàn cục
const htChuan = (s) => boDau(s).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
function htCtx(bot) {
  return { ten: bot.h.name, facKey: bot.cfg.facKey || bot.h.facKey, zone: bot.zone, zoneTen: DO.tenBai(bot.zone), x: bot.x, y: bot.y, toaDoClient: null };
}
function htBotRanh(bot, now) {
  return !!bot && (bot.mode === "cho" || bot.mode === "nghi") && !(bot.traLoiDen && now < bot.traLoiDen) && !(bot.htLan && now - bot.htLan < HT_BOT_PHUT * 60 * 1000);
}
function htChonDoi(bot) {
  const ds = bots.filter((b) => b !== bot && htBotRanh(b, Date.now()));
  if (!ds.length) return null;
  const cung = ds.filter((b) => b.zone === bot.zone);
  const pool = cung.length ? cung : ds;
  return pool[ri(0, pool.length - 1)];
}
function htChuDeChon(bot) {
  const gio = GV.vn().phut;
  const tkSap = [650, 770, 1010, 1320].some((p) => gio >= p - 60 && gio < p); // 10:50/12:50/16:50/22:00 giờ VN
  let ung = HT_CHU_DE.filter((c) => !htChuDeGan.includes(c.id));
  if (!ung.length) { htChuDeGan = []; ung = HT_CHU_DE.slice(); }
  if (tkSap) { const c = ung.find((x) => x.id === "tongkim"); if (c) return c; }
  const vai = cumVai(bot).vai;
  const goiY = vai === "sanboss" ? "boss" : vai === "nhiemvu" ? "train" : null;
  if (goiY) { const c = ung.find((x) => x.id === goiY); if (c) return c; }
  return ung[ri(0, ung.length - 1)];
}
function htBoiCanh(bot, doi) {
  const vai = cumVai(bot).vai;
  const viec = vai === "train" ? "train quái" : vai === "nhiemvu" ? "chạy nhiệm vụ" : vai === "sanboss" ? "săn boss" : "nghỉ ở thành";
  return `${GV.vn().hm} giờ Việt Nam, đang ${viec} ở ${DO.tenBai(bot.zone) || "thành"}, nói chuyện với ${doi.h.name} (${FAC_TEN[doi.cfg.facKey] || "Võ Lâm"}).`;
}
function htGui(bot, text) {
  try { TG.chat(bot.fakeTk, { o: 0, ch: "CH_WORLD", t: String(text).slice(0, 100) }); return true; }
  catch (e) { log(`hội thoại gửi lỗi (${bot.h.name}):`, e.message); return false; }
}
function htNhan(trang, nguoi, text) {
  if (trang !== ht) return; // cuộc đã dứt/thay — bỏ câu trễ
  trang.dangCho = false;
  if (!text) { ht = null; return; } // AI hỏng: dứt im, không câu mẫu
  const ch = htChuan(text);
  if (!ch || htGanDay.includes(ch) || trang.lichSu.some((l) => htChuan(l.text) === ch)) { ht = null; return; } // lặp: dứt im
  if (!htGui(nguoi, text)) { ht = null; return; }
  trang.lichSu.push({ ten: nguoi.h.name, text: String(text) });
  htGanDay.push(ch); if (htGanDay.length > 30) htGanDay.shift();
  htDem++;
  trang.moi = Date.now();
  if (trang.lichSu.length >= trang.luotToiDa) { ht = null; return; }
  trang.den = Date.now() + (HT_LUOT_GIAY + ri(0, 15)) * 1000;
}
function htGoi(trang, moDau) {
  const nguoi = trang.lichSu.length % 2 === 0 ? trang.a : trang.b;
  const doi = nguoi === trang.a ? trang.b : trang.a;
  trang.dangCho = true;
  const ok = AIQL.hoiChuyen({
    bot: htCtx(nguoi), doiPhuong: { ten: doi.h.name, facKey: doi.cfg.facKey || doi.h.facKey },
    chuDe: trang.chuDe, boiCanh: htBoiCanh(nguoi, doi),
    lichSu: trang.lichSu, moDau,
    gui: (text) => htNhan(trang, nguoi, text),
  });
  if (!ok) ht = null; // hàng đầy/hết ngân sách: dứt im
}
function troChuyenTick(bot) {
  if (!CUM.ban || !CUM.chatTam || DO_MODE) return;
  if (!HOI_THOAI_BAT) { chatTam(bot); return; }
  if (!AIQL.bat()) return; // AI tắt/chưa có khóa: IM, không câu cứng
  const now = Date.now();
  if (ht) {
    if (!ht.dangCho && now - ht.moi > 180 * 1000) { ht = null; return; } // kẹt quá lâu KHÔNG có lượt gọi đang chạy: dọn (moi cập nhật mỗi lượt gửi; lượt đầu den=0 nên không dùng den làm mốc)
    if (ht.dangCho || now < ht.den) return;
    const nguoi = ht.lichSu.length % 2 === 0 ? ht.a : ht.b;
    if (nguoi !== bot) return; // chưa tới lượt con này
    if (nguoi.mode !== "cho" && nguoi.mode !== "nghi") { ht = null; return; } // bận việc: dứt im
    if (nguoi.traLoiDen && now < nguoi.traLoiDen) { ht.den = now + 10000; return; } // vừa trả lời người chơi: chờ thêm 10 giây
    htGoi(ht, false);
    return;
  }
  if (now - htLanCuoi < HT_GIAN_CACH_MS) return;
  if (!htBotRanh(bot, now)) return;
  const doi = htChonDoi(bot);
  if (!doi) return;
  const chuDe = htChuDeChon(bot);
  ht = { a: bot, b: doi, lichSu: [], luotToiDa: ri(2, HT_LUOT_TOI_DA), chuDe: chuDe.ten, chuDeId: chuDe.id, den: 0, dangCho: false, moi: now };
  htLanCuoi = now; bot.htLan = now; doi.htLan = now;
  htChuDeGan.push(chuDe.id); if (htChuDeGan.length > 4) htChuDeGan.shift();
  htGoi(ht, true);
}

// Sau lột xác: về thành (mode "ve") + xóa bãi train để capNhatBai chọn lại bãi theo cấp 90.
function hdChuyenSinh(bot) {
  try {
    const h = bot.h; if (!h || DO_MODE) return;
    if ((h.lvl | 0) < 200 || h.fac == null || (h.reborn | 0) >= 10) return;
    const D = h.cs && typeof h.cs === "object" ? h.cs : null;
    if (!D || !D.buoc) { if (!_gnChoKhoa(bot, "cs-nhan", 700, 2300)) return; try { CS().lam(h, { viec: "nhan" }, bot.key); } catch {} return; } // chưa nhận / vừa xong vòng: nhận vòng mới (lỗi thường: đội đang đánh boss — nhịp sau thử lại, không ghi log)
    if (D.buoc === 2) { if (!_gnChoKhoa(bot, "cs-nop", 700, 2300)) return; try { CS().lam(h, { viec: "nop" }, bot.key); } catch {} return; } // có hồn trong túi thì nộp (hết trần ngày / hết hồn thì thôi)
    if (D.buoc >= 4 && bot.mode !== "hd" && bot.mode !== "chet") {
      if (!CS().botMienPhi(bot.key, D.vong) && (h.gold | 0) < CS().muc(D.vong).phi) return; // chưa đủ phí: chờ kiếm tiền, không gọi xacNhan để khỏi spam log loi() mỗi nhịp (vòng 10 miễn phí cho bot — Huy chốt 15:44 28/11/2026)
      if (!_gnChoKhoa(bot, "cs-xacNhan", 700, 2300)) return;
      const kq = CS().lam(h, { viec: "xacNhan" }, bot.key);
      if (kq && kq.chuyenSinh) {
        boMucTieu(bot); bot.baiTrain = null; bot.mode = "ve";
        log(`chuyển sinh lần ${kq.chuyenSinh} — về cấp 90, về thành (${h.name})`);
      }
    }
  } catch (e) { log(`chuyển sinh lỗi (${bot.h && bot.h.name}):`, e.message); }
}

// Dàn cảnh test (F10 — dan-canh-test.js, Huy lệnh 08:14 29/11/2026): hook lười, rẻ khi không
// dàn cảnh (1 cờ trong module). Nạp lười để tránh require vòng (dan-canh-test.js require
// ngược file này). Đặt ở đầu tickBot để chặn MỌI đường (cả hdTick qua mode "hd" và
// hdChuyenSinh chạy mỗi nhịp trước điều phối mode).
let _dcMod = null, _dcThu = false;
function dcTieu(bot) {
  if (!_dcThu) { _dcThu = true; try { _dcMod = require("./dan-canh-test"); } catch { _dcMod = null; } }
  return !!(_dcMod && _dcMod.tieuTick(bot));
}
// Chế độ "danh" (29/11/2026): hook trả false để AI thường chạy, nên cửa vào hoạt động có
// giờ (hdKiemTra) phải chặn riêng ở đây — không còn cách nào khác (hook không chặn được
// lệnh gọi sau nó trong cùng nhịp). Đúng lời hứa "đang dàn cảnh thì không vào hoạt động"
// như giu/chay. Không dàn cảnh thì chỉ thêm 1 đọc cờ mỗi nhịp.
function dcDanh() {
  if (!_dcThu) { _dcThu = true; try { _dcMod = require("./dan-canh-test"); } catch { _dcMod = null; } }
  return !!(_dcMod && _dcMod._test && _dcMod._test.cheDo() === "danh");
}
function tickBot(bot) {
  try {
    if (bot._dungTam) return; // Pha 0 (khung dừng 1 bot): cờ chỉ đặt qua bảng điều khiển, mặc định không có — bỏ qua nhịp, giữ nguyên trạng thái.
    if (dcTieu(bot)) return; // dàn cảnh test: tập hợp/đứng yên/chạy vòng ở Ba Lăng
    // Tỷ võ (mảnh 7 đợt 1): đang tỷ võ thì đứng yên, không làm việc khác; hết trận
    // (máy chủ hủy/chết) thì xóa bot.tv, về lại vòng thường. Chưa vào trận: thăm dò lời mời.
    // Tỷ võ đợt 2: đang đấu thì đánh như người thật (chiêu mạnh nhất + buff + thuốc);
    // hết trận thì vongTyVo dọn bot.tv và trả false để về vòng thường.
    if (bot.tv && vongTyVo(bot)) return;
    if (tvNhanMoi(bot)) return;
    _gnNhatFlush(bot); // nhat do da giet o nhip truoc: khong nhat cung nhip voi giet
    if (bot.mode !== "tap" && bot.tap) delete bot.tap; // trạng thái tập trung chỉ sống trong mode "tap" (chết / vào hoạt động / dàn cảnh đều xóa)
    try { ONL().dem(bot.h, bot.key, false); } catch {} // online tích lũy theo nhịp thật (≤90 giây mới tính)
    lamMoiTab(bot); // lên cấp thì bảng chiêu theo kịp (chiêu/tiềm năng mới chỉ áp ở thành — như người chơi cộng điểm)
    hdChuyenSinh(bot); // Q6: bot cấp 200 thì đi chuỗi chuyển sinh (nhận/nộp/xác nhận); bước 1 + 3 chạy qua đúng gietQuai/ghiDau sẵn có
    if (bot.mode === "hd") { hdTick(bot); return; }
    if (bot.mode === "tap") { tapTick(bot); return; } // tập trung trước hoạt động (Huy lệnh 12:12 29/11/2026)
    // Rally phiên thử (Huy lệnh 18:35–18:36 29/11/2026): bot train/bày sạp/nghỉ tự qua
    // tham gia ngay khi có phiên thử mở — không chờ chu kỳ sạp/nghỉ, không vướng trần exp
    // (phiên thử không thưởng). Dàn cảnh test vẫn chặn; đo lường (DO_MODE) tắt.
    if ((bot.mode === "luyen" || bot.mode === "cho" || bot.mode === "nghi") && !DO_MODE && !dcDanh() && thuVao(bot)) { hdTick(bot); return; }
    // Chạm trần exp/ngày thì không vào hoạt động nữa (kể cả đang bày sạp) — về nghỉ ở thành.
    if ((bot.mode === "luyen" || bot.mode === "cho") && !DO_MODE && (!hetTran(bot) || xoayTkSapMo(bot)) && !dcDanh()) hdKiemTra(bot); // hoạt động có giờ: vào đúng cửa, hết thì về train/sạp (chạm trần vẫn vào TK 22:00 — THIET-KE.md §7.2)
    if (bot.mode === "hd") { hdTick(bot); return; }
    if (bot.mode === "luyen") {
      // Chạm trần: dừng giết, về thành nghỉ (bày sạp/ngồi chơi) tới ngày mới — không nhận thêm exp.
      if (!DO_MODE && hetTran(bot)) {
        boMucTieu(bot);
        const th = thanhCua(bot);
        if (caiDat().choNgoai && !coSlotThanh(th.zone)) {
          // Trần thành: thành đầy thì nghỉ chờ NGOÀI, không vào thành trong ngày.
          bot.mode = "nghi"; bot.nghiCho = true; bot.nghiDich = null;
          bot.daMoSapNghi = false; bot.nghiDiLai = false; bot.nghiDen = 0;
          duaVeBai(bot); luu(bot);
          log(`chạm trần exp/ngày — thành ${th.ten} đầy, nghỉ chờ ngoài (${bot.h.name}, cấp ${bot.h.lvl})`);
          return;
        }
        const kpN = diemVaoThanh(bot); // tản ra: điểm vào thành riêng từng bot, không dồn về stalls[0]
        bot.mode = "nghi"; bot.nghiCho = false; bot.zone = th.zone; bot.x = kpN[0]; bot.y = kpN[1];
        bot.dir = 2; bot.act = (bot.h.sap && bot.h.sap.mo) ? "stand" : "sit"; bot.daMoSapNghi = false; bot.nghiDiLai = false; bot.nghiDen = 0; // H2: reset chu ky sap/di-lai cua "nghi" — kiểm lại mảnh 2 (01/12): sạp đang mở thì đứng như nhánh "nghi" dưới, không ngồi
        try { DO.baiNay(bot.key, th.zone); } catch {}
        hienDien(bot); viecThanh(bot, true); luu(bot);
        log(`chạm trần exp/ngày — về thành nghỉ (${bot.h.name}, cấp ${bot.h.lvl})`);
        return;
      }
      // Xoay tua map (v2): tới vòng mới thì chuyển map ngay khi đang rảnh (không
      // mục tiêu), đi thẳng bãi mới bằng đường game có sẵn — không qua thành.
      const cdX = caiDat();
      if (cdX.xoayBat) {
        const vg = vongMapCua(bot);
        if (vg !== bot._xmVong && !bot.mucTieu) {
          const T0 = capNhatBai(bot);
          if (T0 && T0.zone !== bot.zone) { veBaiTrain(bot); log(`xoay map: ${bot.h.name} -> bãi ${T0.zone} (vòng ${vg})`); }
        }
      }
      // Bãi không ăn được (v2): đứng đủ lâu mà 0 con tính + bị chặn nhiều (cửa
      // capVao: cấp < cấp vào bãi) thì nhảy xuống sàn khả thi, khỏi đứng chết dí.
      if ((tickN + bot.idx) % 20 === 0 && bot._baiTu && Date.now() - bot._baiTu >= 120000) {
        const giet = (bot.stats.giet | 0) - (bot._baiGiet0 | 0), bo = (bot.stats.bo | 0) - (bot._baiBo0 | 0);
        if (giet === 0 && bo >= cdX.boToiDa) {
          const j = sanKhaThi(bot);
          if (j >= 0) {
            const tron = tronHien(), zCu = bot.zone;
            const circPos = (((partyBase(bot) + vongMapCua(bot)) % tron.length) + tron.length) % tron.length;
            bot._xmHa = Math.max(0, circPos - j); bot._xmEp = true;
            boMucTieu(bot);
            const T0 = capNhatBai(bot);
            if (T0 && T0.zone !== bot.zone) veBaiTrain(bot);
            log(`bãi không ăn được: ${bot.h.name} cấp ${bot.h.lvl} rời bãi ${zCu} (0 giết/${bo} chặn) -> sàn bãi ${T0 ? T0.zone : "?"}`);
          }
        }
      }
      const T = baiTrain(bot);
      if (!bot.mucTieu) {
        // Lang thang đi BỘ (28/11/2026): trước gán thẳng vị trí mỗi nhịp nên bot
        // nhấp nháy lung tung không va chạm; nay chọn đích rồi đi qua buocToi
        // (có va chạm, tốc độ riêng, nghỉ ngẫu nhiên), tới nơi thì đứng đánh/
        // ngó quanh như người cày. Vùng và tần suất đổi chỗ giữ nguyên.
        const lt = bot._langThang;
        const toiDich = lt && Math.hypot(lt[0] - bot.x, (lt[1] - bot.y) * 2) <= 60;
        if (!lt || toiDich || bot.buocKet) {
          if (Math.random() < 0.3) { // đứng lại: đánh/ngó quanh, nghỉ 1 nhịp
            bot._langThang = null; bot.dir = ri(0, 7);
            bot.act = Math.random() < 0.7 ? "attack" : "stand";
            bot._nghiTuTick = tickN; bot._nghiDenTick = tickN + 1;
          } else {
            bot._langThang = [
              Math.max(T.cx - T.r, Math.min(T.cx + T.r, bot.x + ri(-250, 250))),
              Math.max(T.cy - T.r, Math.min(T.cy + T.r, bot.y + ri(-150, 150))),
            ];
          }
        }
        if (bot._langThang) {
          const ox = bot.x, oy = bot.y;
          buocToi(bot, bot._langThang[0], bot._langThang[1], 200);
          bot.act = (bot.x !== ox || bot.y !== oy) ? "run" : "stand";
        }
      }
      // Máu / nội lực thật: hồi theo nhịp từ bình đã uống, uống khi dưới ngưỡng Trợ Thủ, quái có thể đánh trước.
      hoiTheoNhip(bot);
      const [kHp, kMp] = thuocCap(bot);
      if (bot.chiSo) {
        _gnUongKhiCan(bot, kHp, kMp); // P2 giu nguyen trong _gnUongKhiCan: binh cu con tac dung thi khong dot binh moi
        if (!bot.mucTieu && Math.random() < QUAI_DANH_XS) quaiTanCong(bot);
      }
      // Pha 1 (não): nhịp người có trần — đứng nghỉ 1 nhịp khi rảnh (không mục tiêu),
      // sau hồi máu/uống thuốc, không động quái đánh trước. Não TẮT: như cũ.
      if (naoDuocChay() && !bot.mucTieu && NAO().nghiNhip(bot, tickN)) { bot.act = "stand"; }
      else if (bot.mucTieu) vongDanh(bot);
      // Giãn đều: mỗi bot chỉ giết trừu tượng 1 con / 3 nhịp (4,5 giây) — 170 bot không dồn luật giết cùng lúc.
      else if ((tickN + bot.idx) % 3 === 0) gietMot(bot);
      // Hết thuốc thì về thành — nhưng chỉ khi có tiền mua (không tiền thì ở lại farm tiếp,
      // kẻo về thành tay không rồi lại ra ngay, kẹt vòng lặp ve/ban/luyen).
      const hetThuoc = soThuoc(bot, kHp) + soThuoc(bot, kMp) < 6 && (bot.h.gold || 0) >= 50;
      if (bot.kills >= GIET_TRIP || N.oTrong(bot.h) < 6 || hetThuoc) {
        boMucTieu(bot);
        bot.mode = "ve"; log(`về thành: ${bot.h.name} ${bot.kills} con, ô trống ${N.oTrong(bot.h)}, thuốc còn ${soThuoc(bot, kHp) + soThuoc(bot, kMp)} bình`);
      }
    } else if (bot.mode === "chet") {
      bot.act = "die";
      if (Date.now() - bot.chetLuc >= 3000) { bot.mode = "ve"; bot._tuChet = true; hoiDay(bot); log(`hồi sinh ở ${thanhCua(bot).ten} (${bot.h.name}), máu / nội lực đầy`); }
    } else if (bot.mode === "ve") {
      const th = thanhCua(bot);
      if (bot.zone !== th.zone && caiDat().choNgoai && !coSlotThanh(th.zone)) {
        // Trần thành (07:34 03/12/2026): hết slot thì KHÔNG dịch vào thành.
        if (bot._tuChet) { // chết: hồi sinh ngay tại bãi, bỏ việc thành chuyến này
          bot._tuChet = false; hoiDay(bot);
          bot.mode = "luyen"; bot._gnViec = null; duaVeBai(bot); luu(bot);
          log(`trần-thành: ${bot.h.name} chết, thành ${th.ten} đầy — hồi sinh tại bãi`);
        } else { // về chuyến: chờ ở điểm train của nó, tối đa 60 giây (mode "veCho")
          bot.mode = "veCho"; bot.veChoDen = bot.veChoDen || Date.now() + 60000; bot._gnViec = null;
          const w = diemChoNgoai(bot);
          bot.zone = w[0]; bot.x = w[1]; bot.y = w[2]; bot.dir = 2; bot.act = "stand";
          bot.px = bot.x; bot.py = bot.y; bot._pxZone = bot.zone; bot._pxT = Date.now();
          try { DO.baiNay(bot.key, bot.zone); } catch {}
          hienDien(bot);
          log(`trần-thành: ${bot.h.name} chờ ngoài thành ${th.ten} (đầy ${tranThanh()}/${tranThanh()})`);
        }
      } else {
        bot._tuChet = false; bot.veChoDen = 0; // vào thành được: chuyến chờ kết thúc, xóa hạn chờ cũ
      const kpV = diemVaoThanh(bot); // tản ra: điểm vào thành riêng từng bot, không dồn về stalls[0]
      bot.zone = th.zone; bot.x = kpV[0]; bot.y = kpV[1]; bot.dir = 2; bot.act = "stand";
      // Về thành là DỊCH TỨC THỜI (Huy lệnh 06:43 01/12/2026: bot chết về thẳng
      // thành tức thì, KHÔNG ĐƯỢC LƯỚT về): reset mốc nội suy về đúng chỗ mới
      // TRƯỚC khi gửi hiện diện, kẻo snapshot() thấy đoạn nhảy > 600 mà phát mốc
      // nội suy 1 giây — client vẽ bot lướt ngang bản đồ về thành. Mốc reset thì
      // mọi mốc đều ở chỗ mới, client vẽ bot đã đứng ở thành ngay.
      bot.px = bot.x; bot.py = bot.y; bot._pxZone = bot.zone; bot._pxT = Date.now();
      // Bình mua bằng lượng farm được ở viecThanh (muaBinh) — KHÔNG cấp phát miễn phí như P2 cũ.
      DO.baiNay(bot.key, th.zone); hienDien(bot);
      _gnXuongNguaNgay(bot); // ve thanh thi xuong ngua lam viec (quy uoc the hien; nhip dung do lich viecThanh)
      if (viecThanh(bot)) { bot.mode = "ban"; bot.kills = 0; luu(bot); }
      else bot.act = "stand"; // lich viec chua xong: dung o thanh, nhip sau lam viec tiep
      } // het nhom "ve" co slot (tran thanh)
    } else if (bot.mode === "veCho") {
      // Chờ slot vào thành ở điểm train: có slot thì vào thành ở nhịp sau; quá
      // 60 giây thì bỏ việc thành chuyến này, quay ra bãi train luôn.
      const th = thanhCua(bot);
      if (coSlotThanh(th.zone)) { bot.mode = "ve"; /* giữ veChoDen: thua xổ số slot mà bật lại veCho thì hạn chờ cũ vẫn tính tiếp, không reset */ }
      else if (Date.now() >= (bot.veChoDen || 0)) {
        bot.mode = "luyen"; bot.veChoDen = 0; bot._gnViec = null; duaVeBai(bot); luu(bot);
        log(`trần-thành: ${bot.h.name} chờ quá 60 giây — bỏ việc thành, ra bãi`);
      } else bot.act = "stand";
    } else if (bot.mode === "ban") {
      if (DO_MODE) { // đo lường: bỏ qua sạp, về train ngay để đo grind thuần
        bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); bot.act = "run"; luu(bot);
      } else {
        napLai(bot); // bán hàng trong lúc bày sạp ghi thẳng tệp (cho-troi.js "mua"): nạp lại trước khi mở sạp, khỏi bị luu() ghi đè mất tiền bán + khỏi bày lại món đã bán
        bot.mode = (XOAY.bat && bot.xoayBatKip) ? "luyen" : (moSap(bot) ? "cho" : "luyen"); // bỏ bày bán 14:05 02/12: moSap luôn false -> ra train ngay, không qua "cho"
        if (bot.mode === "cho") { bot.stallDen = Date.now() + STALL_MS; bot.raoDen = Date.now() + ri(5, 15) * 1000; } // ĐX-1: rao đầu 5–15 giây sau khi mở sạp, trong cửa sạp mở (STALL_MS 120s)
        else { capNhatBai(bot); veBaiTrain(bot); bot.act = "run"; }
        luu(bot);
      }
    } else if (bot.mode === "cho") {
      bot.act = "stand"; // A4: bày sạp thì ĐỨNG trông sạp, không ngồi (sạp vẫn mở, mua/bán/rao không đổi)
      if (Date.now() >= (bot.raoDen || 0)) raoBan(bot); // rao bán thưa, qua cửa tiết lưu chung
      // H2 (ket-sap): sap LUON dong dung hen 120s, ke ca khi cham tran — cua hetTran cu giu sap mo toi ngay moi, pha luat xoay filler 30 phut (THIET-KE.md §3.6). An toan: ve "luyen" roi nhanh "luyen" kiem hetTran truoc khi giet (khong nhan them exp), bot cham tran lap tuc chuyen sang "nghi" o nhip ke.
      if (Date.now() >= bot.stallDen) {
        napLai(bot); // như trên: tiền bán + món đã bán + tin báo sạp nằm ở tệp, nạp lại trước khi đóng sạp khỏi ghi đè mất
        dongSap(bot);
        bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); bot.act = "run";
        hoiDay(bot); luu(bot);
        log(`đóng sạp, ra train tiếp (${bot.h.name})`);
      }
    } else if (bot.mode === "nghi") {
      // H2 (ket-sap): nghi vi cham tran — o thanh, xoay filler NHIN THAY DUOC: sap 120s -> di lai quanh thanh ~90s -> sap lai (doi cho) -> ... Khong filler nao qua 30 phut (THIET-KE.md §3.6); sap khong bao gio mo qua hen. Bot cham tran VAN duoc keo ve TK 22:00 (cua xoayTkSapMo + tapVao) — truoc day nhanh nay khong bao gio goi hdKiemTra nen cua TK o hdKiemTra la code chet doi voi bot "nghi".
      const th = thanhCua(bot);
      if (bot.nghiCho) {
        // Nghỉ chờ NGOÀI thành (trần thành): không ép về thành, lang thang quanh
        // điểm train của nó, không giết quái (không nhận thêm exp). Hết trần thì
        // ra train như nhánh thường; ở ngoài tới ngày mới, không quay vào thành
        // lại trong ngày (tránh vào-ra giằng co với trần).
        if (!hetTran(bot)) {
          bot.nghiCho = false; bot.nghiDich = null;
          bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); bot.act = "run";
          hoiDay(bot); luu(bot);
          log(`hết nghỉ chờ ngoài — ra train tiếp (${bot.h.name}, cấp ${bot.h.lvl})`);
        } else {
          const T = baiTrain(bot);
          if (!bot.nghiDich) bot.nghiDich = [Math.round(T.cx + ri(-T.r, T.r)), Math.round(T.cy + ri(-Math.round(T.r / 2), Math.round(T.r / 2)))];
          const dich = bot.nghiDich;
          if (Math.hypot(dich[0] - bot.x, (dich[1] - bot.y) * 2) <= 60) bot.nghiDich = null;
          else { const ox = bot.x, oy = bot.y; buocToi(bot, dich[0], dich[1], 200); bot.act = (bot.x !== ox || bot.y !== oy) ? "run" : "stand"; if (bot.buocKet) bot.nghiDich = null; }
        }
      } else {
      bot.zone = th.zone; bot.act = (bot.h.sap && bot.h.sap.mo) ? "stand" : "sit"; // A4: sạp mở thì đứng; chưa mở sạp thì ngồi nghỉ như cũ
      if (!hetTran(bot)) { // ngày mới: đóng sạp (nếu có), ra train tiếp
        if (bot.h.sap && bot.h.sap.mo) { napLai(bot); dongSap(bot); }
        bot.daMoSapNghi = false; bot.nghiDiLai = false; bot.nghiDen = 0;
        bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); bot.act = "run";
        hoiDay(bot); luu(bot);
        log(`hết nghỉ — ra train tiếp (${bot.h.name}, cấp ${bot.h.lvl})`);
      } else if (!DO_MODE && XOAY.bat && xoayTkSapMo(bot) && tapVao(bot, "tk")) {
        // Tap trung TK: tapVao da dong sap an toan; bot chuyen sang mode "tap".
        bot.nghiDiLai = false; bot.nghiDen = 0;
      } else if (bot.nghiDiLai) {
        // Pha di lai TẢN RA (bỏ bày bán): di BO tới điểm lang thang riêng trong thành, khong giet (khong nhan them exp). Không neo ở điểm sạp.
        if (!bot.nghiDich) bot.nghiDich = diemTanThanh(bot);
        const dich = bot.nghiDich;
        if (Math.hypot(dich[0] - bot.x, (dich[1] - bot.y) * 2) <= 60) { bot.nghiDich = diemTanThanh(bot); bot.act = Math.random() < 0.5 ? "sit" : "stand"; bot.dir = ri(0, 7); }
        else { const ox = bot.x, oy = bot.y; buocToi(bot, dich[0], dich[1], 200); bot.act = (bot.x !== ox || bot.y !== oy) ? "run" : "stand"; if (bot.buocKet) bot.nghiDich = diemTanThanh(bot); } // kẹt tường: chọn đích mới ngay như nhánh luyen, khỏi đứng chết tới hết chặng 60–90s
        if (Date.now() >= (bot.nghiDen || 0)) { bot.nghiDiLai = false; bot.nghiDich = null; } // het pha di lai: bắt chặng lang thang mới
      } else {
        // BỎ bày bán: không mở sạp, không rao — bắt chặng lang thang tản ra trong thành. Sạp cũ còn mở sót (từ trước lúc gỡ) thì đóng khi hết hẹn như cũ.
        if (bot.h.sap && bot.h.sap.mo && Date.now() >= (bot.stallDen || 0)) {
          napLai(bot); dongSap(bot);
          log(`đóng sạp cũ còn sót, đi lại quanh thành (${bot.h.name})`);
        }
        bot.nghiDich = diemTanThanh(bot);
        bot.nghiDiLai = true; bot.nghiDen = Date.now() + ri(60, 90) * 1000;
      }
      } // het nhom "nghi" trong thanh (tran thanh)
    }
    if (bot.mode === "cho" || bot.mode === "nghi") troChuyenTick(bot); // rảnh hết ở thành: hội thoại AI nối nội dung (tắt thì chatTam cũ bên trong)
    if ((tickN + bot.idx) % 20 === 0) { if (bot.mode === "cho" || bot.mode === "nghi") napLai(bot); luu(bot); } // ngồi bán / ngồi nghỉ: h không đổi trong bộ nhớ, nạp lại trước khi lưu để khỏi ghi đè mất tiền bán + món đã bán (ghi thẳng tệp lúc bày sạp)
  } catch (e) { log(`tick lỗi (${bot.h.name}):`, e.message); }
}

function luu(bot) { try { bot.h.last = Date.now(); D.ghiTk(bot.tk); } catch (e) { log(`lưu lỗi (${bot.h.name}):`, e.message); } try { if (naoDuocChay()) NAO().xaKienThuc(false); } catch {} } // Pha 1: xả bảng kiến thức chung (throttle 15 phút + chỉ khi có thay đổi)

// ---------- dữ liệu + chỉ số (đúng luật client: rules.js + vocong.js + itemdb.js) ----------
function napDuLieu() {
  const ROOT = path.join(__dirname, "..");
  const rules = require(path.join(ROOT, "src", "game", "rules.js"));
  const vocong = require(path.join(ROOT, "src", "game", "vocong.js"));
  const itemdb = require(path.join(ROOT, "src", "game", "itemdb.js"));
  const docJSON = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
  const SK = docJSON("assets/web/skill/skills.json");
  const db = vocong.suaVoCong({ ...(SK.skills || {}) });
  const CHR = docJSON("assets/data/char.json");
  const MS = docJSON("assets/data/mobstats.json");
  const DEF = docJSON("assets/data/monsters.json");
  const VC = docJSON("assets/web/vocong/vocong.json");
  // ItemDB của client nạp bằng fetch trình duyệt — máy chủ không có: nạp từ đĩa y hệt ItemDB.load().
  const pack = docJSON("assets/web/item/items.json");
  const goc = docJSON("assets/data/do-goc.json");
  const attr = docJSON("assets/data/attr.json");
  const th = docJSON("assets/data/thuoc.json");
  itemdb.ItemDB.pack = pack;
  itemdb.ItemDB.by = new Map(pack.items.map((x) => [x.k, x]));
  for (const [k, x] of Object.entries(th.items || {})) itemdb.ItemDB.by.set(k, { ...x, k, thuoc: 1 });
  itemdb.ItemDB.goc = goc.items; itemdb.ItemDB.serDmg = attr.serDmg || {};
  return { rules, vocong, itemdb, db, CHR, MS, DEF, PACK: VC.sk || {}, factions: SK.factions || [] };
}
const napDuLieuBot = (() => { let cache = null; return () => cache || (cache = napDuLieu()); })();

// buffsMap: bùa lợi đang có tác dụng (Map id -> {attrs, het}) — chỉ bot tỷ võ đợt 2
// dùng; người chơi tính ở máy mình, máy chủ luôn để trống (không đổi hành vi cũ).
function tinhChiSoCua(h, buffsMap) {
  const { rules, vocong, itemdb, db, CHR } = napDuLieuBot();
  const skills = { ...(h.skills || {}) };
  const H = { name: h.name, lvl: h.lvl, sex: h.sex, series: h.series, fac: +h.fac, facKey: h.facKey || BC.FACKEY[+h.fac],
    start: {}, attr: { ...(h.attr || {}) }, equip: h.equip || {}, skills, looks: h.looks || {}, books: h.books || [], mt: h.mt || 0, luyen: h.luyen || {} };
  const idx = (H.series | 0) * 2 + (H.sex === "f" ? 1 : 0);
  H.start = { ...((CHR.start || [])[idx] || {}), ...(h.start || {}) };
  const start = (CHR.factions || []).find((f) => f.id === +h.fac) || {};
  if (start.series != null) H.series = start.series;
  itemdb.syncRanged(H);
  const wk = itemdb.weaponKind(H);
  // Vòng sáng đang học (kindOf "aura", không nhắm địch) đi qua danh sách ngoai — mỗi nhánh có vòng riêng.
  const ngoai = Object.keys(H.skills).filter((id) => (H.skills[id] | 0) > 0 && vocong.kindOf(db[id], db) === "aura")
    .map((id) => [+id, H.skills[id] | 0]);
  const buffs = buffsMap || new Map();
  const B = vocong.mergeB(itemdb.equipStats(H, false), vocong.skillB(H, db, wk, buffs, null, ngoai));
  const p = rules.heroStats(H, CHR, B);
  const sup = vocong.skillSupport(H, db);
  return { H, wk, db, p, sup, buffs, hpM: p.hpMax, mpM: p.mpMax };
}

function tinhChiSo(bot) {
  bot.chiSo = tinhChiSoCua(bot.h, bot.buffs);
  bot.hpMax = bot.chiSo.hpM; bot.mpMax = bot.chiSo.mpM;
  bot.hpCur = bot.hpMax; bot.mpCur = bot.mpMax;
  bot.look = { ...bot.h.looks };
}
// Tính lại chỉ số GIỮ NGUYÊN tỉ lệ máu/nội lực hiện tại (như client refreshStats):
// dùng khi bùa lợi có mới/hết trong trận tỷ võ — tinhChiSo() hồi đầy máu, sai.
function lamMoiChiSo(bot) {
  if (!bot.chiSo) { tinhChiSo(bot); return; }
  const kh = bot.hpMax > 0 ? bot.hpCur / bot.hpMax : 1, km = bot.mpMax > 0 ? bot.mpCur / bot.mpMax : 1;
  bot.chiSo = tinhChiSoCua(bot.h, bot.buffs);
  bot.hpMax = bot.chiSo.hpM; bot.mpMax = bot.chiSo.mpM;
  bot.hpCur = bot.hpCur > 0 ? Math.max(1, Math.min(bot.hpMax, Math.round(bot.hpMax * kh))) : 0;
  bot.mpCur = Math.max(0, Math.min(bot.mpMax, Math.round(bot.mpMax * km)));
}
function hoiDay(bot) { bot.hpCur = bot.hpMax; bot.mpCur = bot.mpMax; bot.cd = {}; bot.mucTieu = null; bot.potHp = bot.potMp = null; bot._gnMuc = null; bot._gnDanhDen = 0; if (bot.buffs) bot.buffs.clear(); if (bot.chiSo) lamMoiChiSo(bot); }
function uongThat(bot, k) {
  if (!bot.chiSo || bot.hpCur <= 0) return false;
  const x = BY.get(k); if (!x) return false;
  const i = (bot.h.bag || []).findIndex((o) => o.k === k && (o.n || 0) > 0);
  if (i < 0) return false;
  const it = bot.h.bag[i]; it.n -= 1; if (!it.n) bot.h.bag.splice(i, 1);
  // Mô hình client (world.js drink): bình mới thay bình cũ cùng loại, hồi ở nhịp sau, mỗi nửa giây 1 lần.
  if (x.hp) bot.potHp = { v: x.hp[0], con: x.hp[1] };
  if (x.mp) bot.potMp = { v: x.mp[0], con: x.mp[1] };
  bot.stats.thuoc++;
  return true;
}
function hoiTheoNhip(bot) {
  if (!bot.chiSo || bot.hpCur <= 0) return;
  for (const [key, field, max] of [["potHp", "hpCur", bot.hpMax], ["potMp", "mpCur", bot.mpMax]]) {
    const pot = bot[key]; if (!pot) continue;
    const heal = pot.v * Math.min(3, Math.max(0, pot.con / 0.5)); // nhịp 1,5 giây = 3 lần nửa giây
    bot[field] = Math.min(max, bot[field] + heal);
    pot.con -= 1.5;
    if (pot.con <= 0) bot[key] = null;
  }
}

// ---------- quái mô phỏng (chỉ số thật + hệ số bãi như client spawnMob) ----------
function quaiMau(bot, id, lv) {
  const { rules, MS, DEF } = napDuLieuBot();
  const B = ((DO.LUAT.canBang || {}).bai || {})[bot.zone] || {};
  const sid = B.chiSo && MS.mobs[B.chiSo] ? B.chiSo : id;
  const def = DEF[id] || DEF[String(id)] || {};
  const st = rules.mobStats(def, sid, lv, 0, 75, MS, undefined);
  const km = B.mau ?? 1, kd = B.satThuong ?? 1;
  const hpMax = Math.max(1, Math.round(st.hpMax * km));
  const ten = def.n || def.name || ("Quái " + id);
  return { loai: "quai", id, lv, ten, x: bot.x + ri(-40, 40), y: bot.y + ri(-25, 25), hpMax, hpCur: hpMax,
    mpMax: 100, mpCur: 100, series: st.series, def: Math.round(st.def * (B.neTranh ?? 1)), res: st.res,
    dmg: st.dmg.map((v) => Math.round(v * kd)), ar: Math.max(1, Math.round(st.ar * (B.chinhXac ?? 1))),
    exp: st.exp, mau: hpMax };
}
function taoMucQuai(bot, id, lv, ten) {
  const m = quaiMau(bot, id, lv);
  if (ten) m.ten = ten;
  return m;
}
function boMucTieu(bot) { bot.mucTieu = null; bot.danhBatDau = 0; bot._gnMuc = null; bot._gnDanhDen = 0; bot._gnKhoa = null; bot._gnChoDen = 0; bot._gnDanhKhoa = null; }

// ---------- công thức sát thương (vocong.js skDamage / handDamage, đọc nguyên) ----------
const NOI_CONG = +((DO.LUAT && DO.LUAT.noiCong) || 0);
function skTam(s, A) { return ((A.skill_attackradius && A.skill_attackradius[0]) || s.radius || 75); }
function skCost(s, A) { return (A.skill_cost_v && A.skill_cost_v[0]) || 0; }
function cdMs(s, A, packK) {
  const ticks = Math.max(18, (A.skill_mintimepercast_v && A.skill_mintimepercast_v[0]) || 0, (packK && packK.tpc) || 0);
  return Math.round((ticks * 1000) / 18); // tối thiểu 18 vòng = 1 giây (nhịp ra đòn của client)
}
function elemChinh(s, A) {
  for (const key of Object.keys(ELEM_KEYS)) if (A[key]) return ELEM_KEYS[key];
  return "phys";
}
function elemOf(p, s, A) {
  const extra = s.phys ? p.elem : p.elemMagic, hoan = (s.phys ? p.hoanElem : p.hoanMagic) || {}, out = [];
  for (const [key, t] of Object.entries(ELEM_KEYS)) {
    const a = A[key], add = (s.phys ? extra[t] || 0 : 0) + (a ? (s.phys ? 0 : extra[t] || 0) + (hoan[t] || 0) : 0);
    if (!a && !add) continue;
    let lo = (a ? a[0] : 0) + add, hi = (a ? a[2] || a[0] : 0) + add;
    if (t === "fire") hi *= 1 + (p.enh.fire || 0) / 100;
    if (t === "light") lo = Math.min(hi, lo * (1 + (p.enh.light || 0) / 100));
    out.push([t, lo, hi]);
  }
  return out;
}
function noiK(p, s) { return s && !s.phys && NOI_CONG > 0 ? 1 + ((p.eng || 0) * NOI_CONG) / 100 : 1; }
function kyK(s, facKey) {
  const K = DO.LUAT && DO.LUAT.kyNangPhai;
  if (!K || !s) return 1;
  const p = K.phai && facKey != null ? +K.phai[facKey] : NaN, c = K.chieu ? +K.chieu[s.id] : NaN;
  return (p > 0 ? p / 100 : 1) * (c > 0 ? c / 100 : 1);
}
function serK(p, s, A, eSeries, heroSeries) {
  const se = s && s.series >= 0 ? s.series : heroSeries;
  const X = (A.seriesdamage_p && A.seriesdamage_p[0]) || 0;
  const ser = (KHAC[se] === eSeries ? X : KHAC[eSeries] === se ? -X : 0) + (p.vsSeries[eSeries] || 0);
  return Math.max(0.1, 1 + ser / 100);
}
// Chiêu con (sub.child / pack kid): dòng sát thương ở chiêu con, cấp theo chiêu cha (kidLv = -1).
function gocSatThuong(C, id) {
  const s = C.db[id];
  if (!s) return null;
  const child = s.sub && s.sub.child, g = child && C.db[child] ? C.db[child] : s;
  return { s: g, goc: child && C.db[child] ? child : id, cha: s };
}
// Sát thương 1 đòn của chiêu id lên mục tiêu e ({def, res, series}) hoặc thô (e = null: người chơi —
// máy người đó tự trừ khiên/nội lực hộ thân, máy chủ chỉ gửi số thô). rollTrung: xét trúng/trượt như
// client (chỉ dùng khi xét báo đòn của người chơi; đòn của bot luôn trúng để khỏi flaky).
function tinhSatThuong(C, id, e, rollTrung) {
  const { rules, vocong, PACK } = napDuLieuBot();
  const g = gocSatThuong(C, id);
  if (!g) return { v: 0, none: true };
  const lv = C.H.skills[id] | 0;
  if (lv <= 0) return { v: 0, none: true };
  const s = g.s, A = vocong.lvAttrs(s, lv);
  const packK = PACK[id] || {};
  if (rollTrung && packK.useAR !== 0) {
    const ar = C.p.ar * (1 + ((A.attackrating_p && A.attackrating_p[0]) || 0) / 100);
    const defV = e ? Math.max(0, e.def || 0) : 0;
    const ign = Math.min(100, (C.p.ignoreDef || 0) + ((A.ignoredefense_p && A.ignoredefense_p[0]) || 0));
    if (e && Math.random() * 100 >= rules.hitPercent(ar, defV * (1 - ign / 100))) return { miss: true, v: 0 };
  }
  const mobRes = (k) => e ? Math.min(95, (e.res && e.res[k]) || 0) : 0;
  let v = 0, cold = 0;
  const cha = g.cha;
  const vlNoi = cha.phys || !(A.physicsenhance_p || A.physicsdamage_v) ? 0 : ((C.p.elemMagic && C.p.elemMagic.physics) || 0) + ((C.p.hoanMagic && C.p.hoanMagic.physics) || 0);
  if (A.physicsenhance_p || A.physicsdamage_v || vlNoi) {
    let ph = A.physicsenhance_p ? ri(C.p.dmg[0], C.p.dmg[1]) * (1 + A.physicsenhance_p[0] / 100) : 0;
    if (A.physicsdamage_v) ph += ri(A.physicsdamage_v[0], A.physicsdamage_v[2] || A.physicsdamage_v[0]);
    ph += vlNoi;
    v += Math.max(0, (ph * (100 - mobRes("phys"))) / 100);
  }
  for (const [t, lo, hi] of elemOf(C.p, cha, A)) {
    const x = Math.max(0, (ri(Math.floor(lo), Math.floor(hi)) * (100 - mobRes(t))) / 100);
    v += x; if (t === "cold") cold = x;
  }
  const supPct = (C.sup && C.sup[id]) || 0;
  const nk = noiK(C.p, cha), kk = kyK(cha, C.H.facKey);
  const serKF = e && e.series != null ? serK(C.p, cha, A, e.series, C.H.series) : 1;
  v *= (1 + supPct / 100) * serKF * nk * kk;
  if (A.poisondamage_v) {
    const [v0, tm, every] = A.poisondamage_v;
    const add = (cha.phys ? C.p.elem.poison || 0 : C.p.elemMagic.poison || 0) + (((cha.phys ? C.p.hoanElem : C.p.hoanMagic) || {}).poison || 0);
    const pv = (v0 * (1 + supPct / 100) + add) * nk * kk;
    const dur = (tm || 54) * (1 + (C.p.enh.poison || 0) / 100), ev = Math.max(1, every || 9);
    v += Math.max(0, ((pv * Math.floor(dur / ev)) * (100 - mobRes("poison"))) / 100) * serKF;
  }
  const crit = Math.random() * 100 < ((A.deadlystrike_p && A.deadlystrike_p[0]) || 0) + (C.p.crit || 0);
  if (crit) v *= 2;
  if (!v) return { v: 0, none: true };
  return { v: Math.max(1, Math.floor(v)), crit, cold };
}
function tenChieu(bot, id) {
  const s = bot.chiSo && bot.chiSo.db[id];
  return String((s && s.n) || ("Chiêu " + id)).split("_")[0].trim();
}

// Ra 1 chiêu của bot lên mục tiêu (null = ngoài tầm / sai vũ khí / thiếu nội lực — không tốn gì).
function donChieu(bot, id, muc) {
  const C = bot.chiSo;
  if (!C) return null;
  const { vocong, PACK } = napDuLieuBot();
  const cha = C.db[id];
  if (!cha) return null;
  const lv = C.H.skills[id] | 0;
  if (lv <= 0) return null;
  const kind = vocong.kindOf(cha, C.db);
  if (kind !== "attack" && kind !== "curse") return null;
  const g = gocSatThuong(C, id);
  const A = vocong.lvAttrs(g.s, lv);
  const tam = skTam(cha, vocong.lvAttrs(cha, lv));
  const dx = bot.x - muc.x, dy = (bot.y - muc.y) * 2;
  if (Math.hypot(dx, dy) > tam) return null;
  if (!vocong.eqtOk(cha, C.wk)) return null;
  const cost = skCost(cha, vocong.lvAttrs(cha, lv));
  if (bot.mpCur < cost) return null;
  const kq = tinhSatThuong(C, id, muc.loai === "quai" ? muc : null, false);
  bot.mpCur = Math.max(0, bot.mpCur - cost);
  bot.cd[id] = Date.now() + cdMs(cha, vocong.lvAttrs(cha, lv), PACK[id]);
  if (kq.miss) { if (naoDuocChay()) NAO().ghiThatBaiChieu(bot, id); return { id, lv, sat: 0, miss: true, kind, tam, mp: cost }; }
  if (kq.none) { if (naoDuocChay()) NAO().ghiThatBaiChieu(bot, id); return { id, lv, sat: 0, none: true, kind, tam, mp: cost }; }
  const out = { id, lv, sat: kq.v, crit: kq.crit, cold: kq.cold || 0, loai: elemChinh(cha, A), kind, tam, mp: cost };
  if (muc.loai === "quai") apDungLenMuc(bot, muc, out);
  return out;
}
function danhThuong(bot, muc) {
  const C = bot.chiSo;
  if (!C) return null;
  const dx = bot.x - muc.x, dy = (bot.y - muc.y) * 2;
  if (Math.hypot(dx, dy) > 90) return null;
  bot.stats.danhThuong++;
  if (muc.loai === "quai") {
    const { rules } = napDuLieuBot();
    const base = ri(C.p.dmg[0], C.p.dmg[1]);
    let v = Math.max(1, Math.floor((base * (100 - Math.min(95, (muc.res && muc.res.phys) || 0))) / 100));
    for (const t of ["cold", "fire", "light"]) {
      const el = (C.p.elem && C.p.elem[t]) || 0;
      if (el > 0) v += Math.max(0, Math.floor((el * (100 - Math.min(95, (muc.res && muc.res[t]) || 0))) / 100));
    }
    v = Math.floor(v * serK(C.p, { series: C.H.series }, {}, muc.series, C.H.series));
    const crit = Math.random() * 100 < (C.p.crit || 0);
    if (crit) v *= 2;
    const out = { id: 0, sat: Math.max(1, v), crit, cold: 0, loai: "phys", kind: "attack", tam: 90, mp: 0 };
    apDungLenMuc(bot, muc, out);
    return out;
  }
  const sat = Math.max(1, ri(C.p.dmg[0], C.p.dmg[1]));
  return { id: 0, sat, loai: "phys", kind: "attack", tam: 90, mp: 0 };
}
// ---------- chọn chiêu dùng chung peek/cast (Pha 1 não bot) ----------
// Một lượt quét duy nhất trên bot.tab.xoay từ vongChieu, vị ngữ y hệt cũ
// (lv > 0, nội lực >= cost * 1.1, không kiểm hồi chiêu — xem chonChieu).
// Não TẮT: lấy chiêu sẵn sàng ĐẦU TIÊN như cũ, không memo, không đổi hành vi.
// Não BẬT: scorer xếp hạng toàn bộ danh sách sẵn sàng; pick memo theo
// (tickN, vongChieu) để peek (_gnChieuSapDung, không tiến vongChieu) và cast
// (chonChieu, tiến vongChieu) trong cùng 1 nhịp dùng CHUNG 1 chiêu — peek≡cast
// 1-1, cổng theo tầng của peek đúng với đòn thật. Memo chỉ dùng lại khi pick
// vẫn sẵn sàng và vongChieu chưa tiến (tức chưa có cast nào trong nhịp này).
function _danhSachChieuSanSang(bot) {
  const C = bot.chiSo;
  if (!C) return [];
  const { vocong } = napDuLieuBot();
  const xoay = (bot.tab && bot.tab.xoay) || [];
  const ds = [];
  for (let k = 0; k < xoay.length; k++) {
    const id = xoay[(bot.vongChieu + k) % xoay.length];
    const lv = C.H.skills[id] | 0;
    if (lv <= 0) continue;
    const A = vocong.lvAttrs(C.db[id], lv);
    if (bot.mpCur < skCost(C.db[id], A) * 1.1) continue;
    ds.push({ id, lv, k, tam: skTam(C.db[id], A), phi: skCost(C.db[id], A) });
    if (!naoDuocChay()) break; // não TẮT: dừng ở chiêu đầu như cũ (cùng chi phí quét)
  }
  return ds;
}
function _chonChieuChung(bot) {
  const ds = _danhSachChieuSanSang(bot);
  if (!ds.length) return null;
  if (!naoDuocChay()) return ds[0];
  const n = NAO().lay(bot);
  const memo = n && n._chieuMemo;
  if (memo && memo.tick === tickN && memo.vc === bot.vongChieu) {
    const cu = ds.find((c) => c.id === memo.id);
    if (cu) return cu;
  }
  // D9 (duyệt 17:16 05/12/2026): lớp phủ khắc chế — phái địch lấy từ mục tiêu TK
  // dính (bot.hd.tkMuc, facKey gắn lúc chọn mục tiêu): cùng 1 nguồn cho peek và
  // cast trong nhịp nên memo (tickN, vongChieu) giữ peek≡cast; ngoài TK hoặc
  // không rõ phái thì ctx null → đúng y hệt cũ.
  let ctx = null;
  try {
    const hd = bot.hd;
    if (hd && hd.loai === "tk" && hd.tkMuc && hd.tkMuc.facKey) ctx = NAO().ctxKhacChe(bot, hd.tkMuc.facKey);
  } catch {}
  const chon = NAO().chonChieu(ds, bot, ctx) || ds[0];
  if (n) n._chieuMemo = { tick: tickN, vc: bot.vongChieu, id: chon.id, lv: chon.lv, k: chon.k };
  return chon;
}
function chonChieu(bot, muc) {
  const C = bot.chiSo;
  if (!C) return 0;
  const { vocong } = napDuLieuBot();
  // KHÔNG kiểm hồi chiêu ở đây: xoay chiêu 4 chiêu / nhịp 1,5 giây đã giãn mỗi chiêu ≥ 4,5 giây,
  // dài hơn mọi hồi chiêu (tối đa 3 giây) nên hồi chiêu không bao giờ là nút thắt; cd vẫn ghi ở
  // donChieu để quan sát. Chiêu đầu lặp 2 lần trong bảng chỉ để mở màn: chọn rồi thì bỏ qua ô trùng
  // kế tiếp để xoay tiếp (không đánh cùng chiêu 2 vòng liền).
  const xoay = bot.tab.xoay;
  const chon = _chonChieuChung(bot);
  if (!chon) return 0;
  // Tiến vongChieu qua chiêu đã chọn (giữ đúng cơ chế cũ: bỏ qua ô trùng kế tiếp).
  // Não TẮT: chon là chiêu sẵn sàng đầu tiên — đúng y hệt vòng lặp cũ.
  let nx = (bot.vongChieu + chon.k + 1) % xoay.length;
  for (let g = 0; g < xoay.length && xoay[nx] === chon.id; g++) nx = (nx + 1) % xoay.length;
  bot.vongChieu = nx;
  return chon.id;
}
// ---------- hiệu ứng chiêu của bot acc cho máy khác thấy (8-bot-acc-hieu-ung, 30/11/2026) ----------
// Vấn đề: bot chỉ tính sát thương phía máy chủ, không phát tin hiệu ứng nào — máy khác chỉ
// thấy động tác đánh (atkN) mà không thấy đạn của chiêu, người chơi chết mà không hiểu vì sao.
// Cơ chế: sau mỗi lần bot ra chiêu thật, gửi tin MỸ PHẨM "chieuBot" cho cả bãi; client vẽ lại
// qua chieuAo (ao:true — đạn chỉ vẽ, không sát thương, không phát lại, không nhận tkA).
// TUYỆT ĐỐI KHÔNG gửi tkc/"chieu" giả: máy nhận sẽ phát lại thành đạn thật trúng người → nhân
// đôi sát thương. Tin mỹ phẩm không đụng đường tính sát thương (chỉ đọc kq/bot/muc, gọi sau
// khi kq đã tính xong). Tắt bằng VL_NPC_CHOI_CHIEUBOT=0.
const WS_BOT = () => require("./ws"); // nạp lười như BTG/SN/RTB, khỏi vòng require
const CHIEUBOT_TAT = CO.doc("VL_NPC_CHOI_CHIEUBOT") === "0";
function baoChieuBot(bot, muc, kq) {
  if (CHIEUBOT_TAT || !kq || !kq.id || !muc || !bot || !bot.h || bot.mode === "chet") return;
  const now = Date.now();
  if (now - (bot._cbT || 0) < 900) return; // chống spam: tối đa ~1 tin/giây/bot (nhịp đánh 1,5 giây)
  bot._cbT = now;
  try {
    WS_BOT().guiBai(bot.zone, { t: "chieuBot", ten: bot.h.name, id: kq.id | 0, lv: Math.min(99, kq.lv | 0),
      x: Math.round(bot.x), y: Math.round(bot.y),
      px: Math.round(muc.x ?? bot.x), py: Math.round(muc.y ?? bot.y) }, null, true); // roi: tin bỏ được
  } catch (e) { /* tin mỹ phẩm: lỗi gửi thì bỏ, không ảnh hưởng đòn đánh */ }
}
function danhBot(bot, muc) {
  const id = chonChieu(bot, muc);
  let kq = null;
  if (id) kq = donChieu(bot, id, muc);
  if (!kq) kq = danhThuong(bot, muc); // donChieu trả null (hết tầm / thiếu nội lực / sai vũ khí) thì đánh thường như cũ; miss/none (sat 0) thì không đánh bù
  if (kq && kq.sat > 0) bot.atkN = (bot.atkN | 0) + 1; // P1: đòn trúng tăng số đòn để client phát lại động tác đánh
  baoChieuBot(bot, muc, kq); // 8-bot-acc-hieu-ung: hiện hiệu ứng chiêu cho máy khác (chỉ vẽ, không dame)
  return kq;
}
function thuKetLieu(bot, m) {
  const C = bot.chiSo;
  for (const id of bot.tab.finishers) {
    if ((C.H.skills[id] | 0) <= 0) continue;
    if (bot.cd[id] && bot.cd[id] > Date.now()) continue;
    const kq = donChieu(bot, id, m);
    if (kq) { baoChieuBot(bot, m, kq); return kq; } // 8-bot-acc-hieu-ung: đòn kết liễu không qua danhBot
  }
  return null;
}

// Chỉ trừ máu (không khóa mục tiêu — bên gọi tự khóa). Trả false nếu bot đã chết / không nhận đòn.
function apDungDon(bot, dmg, nguon) {
  if (!bot.chiSo || bot.mode === "chet" || bot.hpCur <= 0) return false;
  const tru = Math.max(1, Math.round(dmg || 0));
  bot.hpCur = Math.max(0, bot.hpCur - tru);
  bot.stats.nhanDon++;
  if (bot.hpCur <= 0) chetBot(bot, nguon);
  return true;
}
// Đòn trực tiếp lên bot 0 (harness + đường nội bộ): đúng luật từ chối + đánh trả ngay vòng đầu.
// d = { nguon: "nguoi"|"quai", ten, dmg, x, y, id?, lv?, tk? }
function nhanDon(d) {
  const bot = bots[0];
  if (!bot) return { ok: false, lyDo: "bot-tat" };
  if (d && d.tk && TG.an(d.tk)) return { ok: false, lyDo: "dang-tang-hinh" }; // tàng hình: không đánh được bot
  return nhanDonBot(bot, d || {});
}
function nhanDonBot(bot, d) {
  if (!bot.chiSo) return { ok: false, lyDo: "bot-tat" };
  if (bot.mode === "chet" || bot.hpCur <= 0) return { ok: false, lyDo: "da-chet" };
  if (bot.mode !== "luyen" || O_THANH(bot.zone)) return { ok: false, lyDo: "vung-an-toan" };
  const dmg = d.dmg;
  if (!Number.isFinite(dmg) || dmg <= 0) return { ok: false, lyDo: "khong-sat-thuong" };
  apDungDon(bot, dmg, d);
  if (bot.mode === "chet") return { ok: true, chet: true };
  if (d.nguon === "quai") {
    if (!bot.mucTieu) { bot.mucTieu = taoMucQuai(bot, d.id, d.lv, d.ten); bot.danhBatDau = Date.now(); }
    return { ok: true };
  }
  const moi = !bot.mucTieu;
  if (moi) {
    bot.mucTieu = { loai: "nguoi", ten: d.ten, tk: d.tk || d.ten, x: d.x ?? bot.x, y: d.y ?? bot.y,
      hpMax: d.hpMax || 999999, hpCur: d.hpCur ?? d.hpMax ?? 999999 };
    bot.gocX = bot.x; bot.gocY = bot.y; bot.danhBatDau = Date.now(); bot.danhTuChoi = 0;
  } else {
    if (Number.isFinite(d.x)) bot.mucTieu.x = d.x;
    if (Number.isFinite(d.y)) bot.mucTieu.y = d.y;
  }
  if (moi) {
    const kq = danhBot(bot, bot.mucTieu);
    if (kq && kq.sat > 0) {
      bot.lastDanhNguoi = { st: kq.sat, chieu: tenChieu(bot, kq.id), id: kq.id };
      bot.stats.gayNguoi += kq.sat;
    }
  }
  return { ok: true };
}

function layDanhCho(tk) {
  const ds = choDanh.get(tk) || [];
  choDanh.delete(tk);
  return ds;
}

// ---------- móc báo đòn npcHit: kiểm tra chống giả, máy chủ tự tính sát thương ----------
// Báo: [seq, mã chiêu, x, y, t] — x/y là VỊ TRÍ NGƯỜI ĐÁNH (không có đích, không có sát thương).
// Mỗi tài khoản: seq tăng đơn điệu; hồi chiêu riêng từng chiêu (đòn thường 300ms, chiêu 600ms);
// ≥5 lần bị từ chối thì ngó lơ 60 giây. Đích = bot đang train gần nhất cùng bãi.
const MAX_BAO = 40, SAI_TAM = 250, DUNG_SAI_TAM = 250;
const baoTK = new Map(); // tk -> { seq, cd: Map(id -> lúc hết), tuChoi, camDen }
function layRec(tk) {
  let r = baoTK.get(tk);
  if (!r) { r = { seq: 0, cd: new Map(), tuChoi: 0, camDen: 0 }; baoTK.set(tk, r); }
  return r;
}
function ghiTuChoi(tk, rec) {
  rec.tuChoi++;
  if (rec.tuChoi >= 5) rec.camDen = Date.now() + 60000;
}
function gocVaCap(h, id, db) {
  const s = db[id];
  if (!s) return null;
  const lv = (h.skills || {})[id] | 0;
  if (lv <= 0) return null;
  return { goc: id, lv, s };
}
// tkTen: tài khoản người báo đòn — bot đang tỷ võ với đúng người này thì vẫn là đích
// hợp lệ dù đang ở thành (vùng an toàn): đòn trong trận không đi đường "vung-an-toan".
function giaiQuyetDich(hien, bx, by, tkTen) {
  const zone = hien && hien.zone;
  const px = hien && Number.isFinite(hien.x) ? hien.x : bx;
  const py = hien && Number.isFinite(hien.y) ? hien.y : by;
  let dich = null, dMin = Infinity;
  for (const b of bots) {
    const tvDau = b.tv && tkTen && tvDoiThuTk(b) === tkTen;
    if (!tvDau && (b.mode !== "luyen" || O_THANH(b.zone))) continue;
    if (!b.chiSo || b.hpCur <= 0) continue;
    if (zone != null && b.zone !== zone) continue;
    const d = Math.hypot(px - b.x, (py - b.y) * 2);
    if (d < dMin) { dMin = d; dich = b; }
  }
  return dich;
}
function tinhDonThuongNguoi(C, e) {
  const { rules } = napDuLieuBot();
  const r = rules.heroDamage(C.p, e);
  if (r.miss) return { miss: true, v: 0 };
  return { v: Math.max(1, Math.floor(r.v)), crit: r.crit, cold: r.cold || 0 };
}
function xuLyMotBao(tk, h, hien, C, r, now) {
  const tkTen = (tk && tk.ten) || "?";
  const rec = layRec(tkTen);
  const tuChoi = (lyDo) => { ghiTuChoi(tkTen, rec); return { ok: false, lyDo }; };
  if (rec.camDen && now < rec.camDen) return { ok: false, lyDo: "dang-cam" };
  if (!Array.isArray(r) || r.length < 5) return tuChoi("sai-bao");
  const [seq, id, bx, by, t] = r;
  if (![seq, id, bx, by, t].every(Number.isFinite)) return tuChoi("sai-bao");
  if (seq <= rec.seq) return tuChoi("trung-seq");
  rec.seq = Math.max(rec.seq, seq); // seq đã dùng thì không dùng lại, kể cả khi báo này bị từ chối sau đó
  if (now - t > 2000 || t > now + 500) return tuChoi("sai-gio");
  const { vocong } = napDuLieuBot();
  const db = (C && C.db) || napDuLieuBot().db;
  const s = db[id];
  if (id !== 0 && !s) return tuChoi("khong-co-chieu");
  let lv = 1, cost = 0;
  if (id !== 0) {
    const g = gocVaCap(h, id, db);
    if (!g) return tuChoi("chua-hoc");
    lv = g.lv;
    if (!vocong.eqtOk(g.s, C.wk)) return tuChoi("sai-vu-khi");
    if (vocong.kindOf(g.s, db) !== "attack") return tuChoi("khong-gay-sat-thuong");
    cost = skCost(g.s, vocong.lvAttrs(g.s, lv));
    const mpMax = (C.p && C.p.mpMax) || 0;
    const mpPct = hien && Number.isFinite(hien.mp) ? hien.mp : 100;
    if (cost > (mpMax * (mpPct + 25)) / 100) return tuChoi("thieu-noi-luc");
  }
  if (hien && Number.isFinite(hien.x) && Number.isFinite(hien.y)) {
    if (Math.hypot(bx - hien.x, (by - hien.y) * 2) > SAI_TAM) return tuChoi("lech-vi-tri");
  }
  const bot = giaiQuyetDich(hien, bx, by, tkTen);
  if (!bot) return tuChoi("bot-an-toan");
  // Tỷ võ — đếm ngược sau khi đồng ý: đòn trong 5 giây đầu không gây sát thương
  // (chặn ở đây, cùng chỗ tvn/danhDoiThu; báo vẫn nhận, seq đã dùng, không tốn
  // hồi chiêu, không khóa mục tiêu, không tính là từ chối chống giả).
  if (bot.tv) {
    try {
      const cap = TT().capDauCua(bot.cfg.acct);
      if (cap && cap.doiThu === tkTen && cap.demHet && Date.now() < cap.demHet) return { ok: true, dmg: 0 };
    } catch {}
  }
  const hx = hien && Number.isFinite(hien.x) ? hien.x : bx, hy = hien && Number.isFinite(hien.y) ? hien.y : by;
  const tam = id === 0 ? 90 : skTam(s, vocong.lvAttrs(s, lv)) + DUNG_SAI_TAM;
  if (Math.hypot(hx - bot.x, (hy - bot.y) * 2) > tam) return tuChoi("ngoai-tam");
  const last = rec.cd.get(id) || 0, cdCan = id === 0 ? 300 : 600;
  if (now - last < cdCan) return tuChoi("chua-hoi-chieu");
  rec.cd.set(id, now); // trượt vẫn tốn hồi chiêu
  const e = { def: bot.chiSo.p.def, res: bot.chiSo.p.res, series: bot.chiSo.H.series };
  const kq = id === 0 ? tinhDonThuongNguoi(C, e) : tinhSatThuong(C, id, e, true);
  if (kq.miss) {
    if (!bot.mucTieu && bot.mode !== "chet") khoaVaDanhNgay(bot, h, tkTen, hx, hy);
    return { ok: true, dmg: 0, miss: true };
  }
  if (kq.none || !(kq.v > 0)) return { ok: true, dmg: 0 };
  const moiKhoa = !bot.mucTieu;
  apDungDon(bot, kq.v, { loai: "nguoi", ten: h.name, x: hx, y: hy });
  if (bot.mode !== "chet" && moiKhoa) khoaVaDanhNgay(bot, h, tkTen, hx, hy);
  return { ok: true, dmg: kq.v, ...(bot.mode === "chet" ? { chet: true } : {}) };
}
// Khóa mục tiêu người đánh + đánh trả NGAY 1 vòng, xếp hàng gửi kèm chính nhịp này
// (api.js đọc layDanhCho ngay sau nhanBaoDon) — như đòn trực tiếp nhanDon.
function khoaVaDanhNgay(bot, h, tkTen, hx, hy) {
  bot.mucTieu = { loai: "nguoi", ten: h.name, tk: tkTen, x: hx, y: hy, hpMax: 999999, hpCur: 999999 };
  bot.gocX = bot.x; bot.gocY = bot.y; bot.danhBatDau = Date.now(); bot.danhTuChoi = 0;
  const kq = danhBot(bot, bot.mucTieu);
  xepDanhTra(bot, bot.mucTieu, kq);
}
function xepDanhTra(bot, m, kq) {
  if (!kq || !(kq.sat > 0)) return;
  if (bot.tv) return; // đang tỷ võ: đòn trả qua rơ-le tvt của vòng tỷ võ, không xếp npcDanh (kẻo nhân đôi + lách hạn mức trận)
  if (m && m.tk && TG.an(m.tk)) return; // tàng hình: không xếp đòn đánh trả cho người đang ẩn
  bot.stats.gayNguoi += kq.sat;
  bot.lastDanhNguoi = { st: kq.sat, chieu: tenChieu(bot, kq.id), id: kq.id };
  const key = m.tk || m.ten;
  const ds = choDanh.get(key) || [];
  ds.push({ st: kq.sat, id: kq.id, loai: kq.loai, ten: bot.h.name, crit: !!kq.crit, cold: kq.cold || 0 });
  choDanh.set(key, ds);
}
function nhanBaoDon(tk, h, o, ds) {
  if (!Array.isArray(ds) || !ds.length) return { ok: false, lyDo: "rong" };
  if (!bots.length) return { ok: false, lyDo: "bot-tat" };
  const tkTen = (tk && tk.ten) || "?";
  const rec = layRec(tkTen);
  if (TG.an(tkTen)) return { ok: false, lyDo: "dang-tang-hinh" }; // tàng hình: không đánh được bot, khỏi xếp đánh trả
  if (rec.camDen && Date.now() < rec.camDen) return { ok: false, lyDo: "dang-cam" };
  if (!h || typeof h !== "object") return { ok: false, lyDo: "khong-co-hero" };
  // Hiện diện xét từ bản máy chủ giữ (TG.dangChoi — nhịp TRƯỚC, vì api.js xử lý npcHit trước khi
  // gửi TG.nhip của nhịp này). o chỉ là chỉ số ô nhân vật, KHÔNG phải hiện diện. Không có hiện diện
  // (gọi trực tiếp trong kiểm chứng) thì xét theo tọa độ báo + không kiểm vùng/chết.
  let hien = null;
  try { hien = TG.dangChoi(tkTen) || null; } catch {}
  if (!hien) {
    const tr = o && o.s && o.s.tr && o.s.tr[0];
    if (tr) hien = { name: h.name, zone: o.s.zone, hp: o.s.hp, mp: o.s.mp, x: tr[1], y: tr[2] };
  }
  if (hien && hien.hp != null && hien.hp <= 0) { ghiTuChoi(tkTen, rec); return { ok: false, lyDo: "da-chet" }; }
  const C = tinhChiSoCua(h);
  const now = Date.now();
  const kq = [];
  let firstRej = null;
  for (const b of ds.slice(0, MAX_BAO)) {
    if (!Array.isArray(b)) continue; // báo dạng object giả danh: bỏ qua, không đếm
    const r = xuLyMotBao(tk, h, hien, C, b, now);
    if (r && r.ok) kq.push(r);
    else if (r && !firstRej) firstRej = r;
  }
  if (kq.length) return { ok: true, kq };
  if (firstRej) return firstRej; // cả đợt bị loại (vd bot đang an toàn): trả đúng lý do
  return { ok: true, kq: [] };
}

function apDungLenMuc(bot, m, kq) {
  if (m.loai !== "quai" || !kq || !(kq.sat > 0)) return;
  bot.stats.gay += kq.sat;
  m.hpCur = Math.max(0, m.hpCur - kq.sat);
  if (m.hpCur <= 0) {
    if (m.id != null && m.lv != null) { gietMot(bot, m.id, m.lv); bot.stats.gietThat++; }
    log(`đánh chết ${m.ten} (${bot.h.name})`);
    boMucTieu(bot);
  }
}
function vongDanh(bot) {
  const m = bot.mucTieu;
  if (!m || !bot.chiSo) return;
  if (m.loai === "nguoi" && m.tk && TG.an(m.tk)) { boMucTieu(bot); return; } // tàng hình: bot thôi nhắm / đánh trả người đang ẩn — khỏi dồn đòn vào người không dính đòn
  // Don dau sau khi nham muc tieu moi: dung, quay mat, cho 1 nhip co jitter (danh tra ngay khi bi danh
  // o nhanDonBot/khoaVaDanhNgay giu nguyen — do la phan xa khi bi danh, khong phai toi noi roi danh).
  if (bot._gnMuc !== m) { bot._gnMuc = m; bot._gnDanhDen = Date.now() + ri(500, 1800); _gnQuayMat(bot, m.x, m.y); bot.act = "stand"; return; }
  if (Date.now() < (bot._gnDanhDen || 0)) { _gnQuayMat(bot, m.x, m.y); bot.act = "stand"; return; }
  bot.act = "attack";
  if (m.loai === "quai") {
    if (m.hpCur <= 0) { boMucTieu(bot); return; }
    // P3: 1 trận tối đa 45 giây — đánh mãi không chết (sát thương thấp) thì coi như hạ xong
    // bằng đòn trừu tượng đúng luật giết quái của con đó, tránh đứng chết cứng 69 giây.
    if (bot.danhBatDau && Date.now() - bot.danhBatDau > 45000) {
      if (m.id != null && m.lv != null) { gietMot(bot, m.id, m.lv); bot.stats.gietThat++; }
      else gietMot(bot);
      log(`hạ ${m.ten} sau 45 giây kẹt trận (${bot.h.name})`);
      boMucTieu(bot);
      return;
    }
    // Nhích chỗ lúc đánh (28/11/2026): trước gán thẳng vị trí; nay qua buocToi
    // bước nhỏ (có va chạm), nhìn như dịch chân lúc đánh.
    buocToi(bot,
      Math.max(bot.x - 20, Math.min(bot.x + 20, bot.x + ri(-20, 20))),
      Math.max(bot.y - 12, Math.min(bot.y + 12, bot.y + ri(-12, 12))), 48);
    danhBot(bot, m);
    return;
  }
  const dx = bot.x - m.x, dy = (bot.y - m.y) * 2;
  if (Math.hypot(dx, dy) > 448 || Math.hypot(bot.x - bot.gocX, (bot.y - bot.gocY) * 2) > LEASH || Date.now() - bot.danhBatDau > DANH_TOI_DA) {
    boMucTieu(bot); // quá tầm / quá dây / quá 20 giây: thôi ngay, không dây dưa
    return;
  }
  bot.danhTuChoi = 0;
  let kq = null;
  if (m.hpCur != null && m.hpMax && m.hpCur / m.hpMax < 0.4) kq = thuKetLieu(bot, m);
  if (!kq) kq = danhBot(bot, m);
  xepDanhTra(bot, m, kq);
}
function quaiTanCong(bot) {
  const { rules } = napDuLieuBot();
  const T = baiTrain(bot);
  const mob = pick(T.mobs), lv = T.mobLv;
  const m = taoMucQuai(bot, mob, lv);
  const r = rules.mobDamage({ ar: m.ar, dmg: m.dmg }, bot.chiSo.p);
  const sat = r.miss ? 0 : Math.max(1, Math.round(r.v));
  if (sat > 0) apDungDon(bot, sat, { loai: "quai", ten: m.ten, x: m.x, y: m.y });
  if (bot.mode !== "chet" && !bot.mucTieu && bot.mode === "luyen") {
    bot.mucTieu = m; bot.danhBatDau = Date.now();
    log(`quái đánh trước ${bot.h.name} — đánh trả`);
  }
}
function chetBot(bot, nguon) {
  if (bot.mode === "chet") return;
  bot.mode = "chet"; bot.chetLuc = Date.now(); bot.act = "die"; bot.hpCur = 0; bot._gnMuc = null; bot._gnDanhDen = 0; bot._gnKhoa = null; bot._gnChoDen = 0; bot._gnDanhKhoa = null;
  bot.potHp = bot.potMp = null;
  // Lịch chết (v2): chết nhiều ở cùng bãi thì ép gán lại (hạ bậc) ở chuyến sau.
  bot._chetLich = bot._chetLich || [];
  bot._chetLich.push({ z: bot.zone, t: Date.now() });
  if (bot._chetLich.length > 40) bot._chetLich.splice(0, bot._chetLich.length - 40);
  // Pha 1 (não): trí nhớ chết + thận trọng ngưỡng ≥3 + kiến thức chung (≥3 bot báo mới bền).
  if (naoDuocChay()) { NAO().ghiChet(bot, bot.zone); NAO().ghiNhanKienThuc(bot, "chet-nhieu", "zone:" + (bot.zone | 0)); }
  if (demChet(bot, bot.zone) >= caiDat().chetGio) bot._xmEp = true;
  if (bot.tv) { delete bot.tv; try { TT().chetBot(bot.cfg.acct); } catch { /* trận đã hết */ } } // tỷ võ: chết thì trận kết thúc, người kia thắng (đợt 1)
  boMucTieu(bot);
  ghiDoLuong(bot, "chet", {});
  if (bot.h.sap && bot.h.sap.mo) dongSap(bot);
  // MIỄN TRỪ (Huy 03/12/2026): bot nhà không chịu phạt chết (DO.chet trừ exp/
  // vàng như người chơi) — chết chỉ mất 3 giây hồi sinh về thành, không mất
  // tiến trình. Acc người chơi vẫn chịu phạt như cũ (đường này chỉ của bot).
  log(`chết (${bot.h.name}) — hồi sinh ở thành sau 3 giây`);
}

// ---------- chat ----------
// Tin từ TG.nhip có dạng { id, ch, name, text } — ch là kênh (CH_WORLD/PRIVATE/...),
// text là nội dung. Trả lời qua TG.chat(tk, { o, ch, t, toi? }) — đúng 2 đối số.
// ĐX-2 (Huy duyệt 00:42 27/11/2026): tọa độ client (X/Y) từ vị trí thật của bot — đúng công thức
// main.js setHudMap (toClient): X = floor((reg[0]*512 + x/s)/256), Y = floor((reg[1]*1024 + 2y/s)/512),
// với reg = client.region của bản đồ chứa bãi, s = scale bản đồ (0,75); dữ liệu lấy đúng chỗ
// npc-gan.js vẫn dùng (N.ZONES / N.FULL / N.MAPS). Không có region thì trả null (không bịa tọa độ).
function toaDoClient(bot) {
  try {
    const Z = N.ZONES.get(bot.zone | 0);
    const M = (Z && ((N.FULL && N.FULL.maps && N.FULL.maps[Z.map]) || (N.MAPS && N.MAPS.maps && N.MAPS.maps[Z.map]))) || null;
    const c = M && M.client;
    if (!c || !Array.isArray(c.region)) return null;
    const s = +(N.MAPS && N.MAPS.scale) || 0.75;
    const X = Math.floor((c.region[0] * 512 + bot.x / s) / 256);
    const Y = Math.floor((c.region[1] * 1024 + (2 * bot.y) / s) / 512);
    if (!Number.isFinite(X) || !Number.isFinite(Y)) return null;
    return `${X}/${Y}`;
  } catch { return null; }
}
function duoiToaDo(bot) { // đuôi tọa độ gắn vào mọi câu trả lời; không có region thì không gắn (không bịa)
  const td = toaDoClient(bot);
  return td ? ` Ta đang ở ${DO.tenBai(bot.zone) || "bãi quái"} (${td}).` : "";
}
// Gửi câu trả lời của bot, không bao giờ nuốt (Huy 08:42 30/11/2026 — log live
// "Admin đang không ở đây"): gửi riêng mà người nhận "đang không ở đây" (vừa rời
// game, hoặc tàng hình mà lọt qua cửa trên) thì gửi lại công khai kênh thế giới,
// cùng nội dung — lỗi khác (tiết lưu 429…) thì chỉ ghi log như cũ, không gửi lại.
function guiTraLoi(nhan, bot, ch, t, riengGui, tenNhan) {
  try {
    TG.chat(bot.fakeTk, { o: 0, ch, t, ...(riengGui ? { toi: tenNhan } : {}) });
  } catch (e) {
    if (riengGui && /đang không ở đây/.test(e.message || "")) {
      try { TG.chat(bot.fakeTk, { o: 0, ch: "CH_WORLD", t }); }
      catch (e2) { log(`${nhan} lỗi (${bot.h.name}):`, e2.message); }
    } else log(`${nhan} lỗi (${bot.h.name}):`, e.message);
  }
}
function traLoi(bot, msg) {
  // Chỉ trả lời tin chat thật của người chơi. Tin hệ thống (CH_SYSTEM) và các kênh khác không
  // phải lời hỏi — trả lời chúng vừa lỗi kênh, vừa đốt cửa tiết lưu kênh chung (26/11/2026).
  // Kênh bang (CH_TONG — Huy 16:09 28/11/2026: bot như người chơi thật, chat bang như người chơi):
  // trả lời cả tin hỏi ở kênh bang; tin hệ thống kênh bang (name rỗng) thì không.
  if (msg.ch !== "CH_WORLD" && msg.ch !== "CH_NEARBY" && msg.ch !== "CH_CITY" && msg.ch !== "CH_TEAM" && msg.ch !== "PRIVATE" && msg.ch !== "CH_TONG") return;
  const n = msg.name || "", txt = String(msg.text || "");
  if (!n || n === bot.h.name || !txt.trim()) return;
  if (tenBot.has(n)) return; // tin của bot khác trong bầy — chỉ trả lời người chơi thật
  if (bot.traLoiDen && Date.now() < bot.traLoiDen) return; // 10 giây mới trả lời cùng người 1 lần
  const rieng = msg.ch === "PRIVATE";
  // Tàng hình (Huy 08:42 30/11/2026 — log live "Admin đang không ở đây"): nhip()
  // giấu tên thật thành "Admin" và KHÔNG kèm cờ an/tk/zone, nên bot chỉ nhận biết
  // được qua tên hiển thị. Nhắn mật tới "Admin" thì chat() timTen("Admin") không
  // thấy ai → ném lỗi → câu trả lời rớt im lặng. Người tàng hình thì KHÔNG nhắn
  // mật nữa: nhắn mật + tàng hình thì trả lời công khai kênh thế giới (vùng gửi
  // không xác định được từ tin nhận — thế giới chắc chắn tới được người hỏi);
  // kênh công khai giữ nguyên kênh gốc, không gắn toi.
  const anHoi = n === "Admin";
  const chTraLoi = anHoi && rieng ? "CH_WORLD" : (msg.ch || "CH_WORLD");
  const riengThat = rieng && !anHoi;
  const t = boDau(txt);
  // Kênh công khai: 1 câu hỏi chỉ 1 bot nhận (theo nội dung, hết hạn 10s) — khỏi 170
  // con cùng trả lời 1 câu. Tin mật chỉ đúng bot nhận nên khỏi nhận.
  if (!rieng && !nhanCauHoi(msg)) return;
  let noi = null, coToaDo = false; // ĐX-2: nhánh "ở đâu" tự gắn tọa độ đầy đủ, các nhánh khác gắn đuôi sau
  if (/\b(gia|bao nhieu|bao nhiêu)\b/.test(t)) {
    if (bot.h.sap && bot.h.sap.mo) {
      const ds = (bot.h.sap.ds || []).slice(0, 2).map((it) => `${DO.tenMon(it) || "?"} ${giaCua(it)} lượng`).join(", ");
      noi = ds ? `Sạp ta ở Biện Kinh đang bán: ${ds}. Muốn mua thì tới mà xem.` : "Sạp ta trống trơn. Đừng hỏi nữa.";
    } else noi = "Ta không bày sạp. Đồ thừa thì bán cửa hàng. Cần gì thì hỏi."; // bỏ bày bán: không hứa mở sạp
  } else if (/(o dau|o đâu|dang o dau|dang o đâu|o cho nao)/.test(t)) {
    const td = toaDoClient(bot); // ĐX-2: câu tọa độ đầy đủ, tính từ vị trí thật lúc trả lời
    if (td) { noi = `Ta đang ở ${DO.tenBai(bot.zone) || "bãi quái"} (${td}). Muốn gặp thì tự tới, đừng hỏi nhiều.`; coToaDo = true; }
    else noi = `Ta đang train ở ${DO.tenBai(bot.zone) || "bãi quái"}. Muốn gặp thì tự tới, đừng hỏi nhiều.`;
  } else {
    // Câu hỏi tự do (chào, giúp, hỏi thân phận, mọi câu khác): AI TRẢ LỜI TRỰC TIẾP
    // (Huy 10:18 27/11/2026 — "cho ai trả luôn trả lời đi"), không qua cửa tiết lưu
    // kênh chung 30s; cửa đó chỉ còn giữ cho tin rao. Câu mẫu từng
    // nhánh chỉ dùng khi AI không nhận (tắt/hàng đầy) — không bao giờ im lặng.
    // Nhánh giá/ở đâu ở trên giữ nguyên (số liệu hệ thống, không qua AI).
    let mau;
    if (/(giup|giúp|huong dan|hướng dẫn|lam gi|làm gì)/.test(t)) mau = "Muốn hỏi đồ thì gõ 'giá'. Ta chỉ nói một lần."; // bỏ bày bán: không chỉ sạp
    else if (/(xin chao|xin chào|hello|chao|chào)/.test(t)) mau = "Ờ. Cần gì thì nói mau.";
    else if (/(ban co|bạn có|may co|mày có|npc|bot|nguoi may|người máy|ai quan ly|ai quản lý)/.test(t)) mau = "Ta là nhân vật máy do máy chủ chạy. Train quái, bán đồ cho cửa hàng, đánh trả như người chơi. Có việc thì nói, không thì tránh ra.";
    else mau = "Hỏi giá thì gõ 'giá', hỏi chỗ thì gõ 'ở đâu'. Đừng nói nhảm.";
    const guiAI = (t) => { guiTraLoi("trả lời AI", bot, chTraLoi, t, riengThat, n); };
    const nhan = AIQL.hoi({
      // toaDoClient: tọa độ DẠNG CLIENT như ĐX-2, tính từ vị trí thật lúc hỏi (thống nhất
      // 27/11/2026 — câu AI không còn kèm tọa độ thô "(x, y)" nữa); null thì ai-quan-ly.js tự rơi về dạng thô.
      bot: { ten: bot.h.name, facKey: bot.cfg.facKey || bot.h.facKey, zone: bot.zone, zoneTen: DO.tenBai(bot.zone), x: bot.x, y: bot.y, toaDoClient: toaDoClient(bot) },
      cauHoi: txt, rieng,
      gui: guiAI,
      duPhong: () => mau,
    });
    if (nhan) { bot.traLoiDen = Date.now() + 10000; return; } // AI đã nhận: giữ nhịp 10s/bot như cũ, khỏi nhận thêm câu khác trong lúc chờ AI
    noi = mau;
  }
  if (!coToaDo) { // ĐX-2: các nhánh khác thêm đuôi tọa độ ngắn; dài quá trần 100 thì rút câu chính, giữ tọa độ
    const duoi = duoiToaDo(bot);
    if (duoi) {
      noi += duoi;
      if (noi.length > 100) { // rút câu chính ở ranh giới từ, giữ nguyên đuôi tọa độ
        const gioiHan = noi.slice(0, 100 - duoi.length);
        const cat = gioiHan.lastIndexOf(" ");
        noi = (cat > 20 ? gioiHan.slice(0, cat) : gioiHan) + duoi;
      }
    }
  }
  if (noi.length > 100) noi = noi.slice(0, 100);
  bot.traLoiDen = Date.now() + 10000;
  guiTraLoi("trả lời chat", bot, chTraLoi, noi, riengThat, n);
}
function docTin(bot, ds) {
  if (!Array.isArray(ds)) return;
  // TG.nhip đã lọc: chỉ tin bot này được thấy (tin mật chỉ đúng người nhận).
  for (const m of ds) {
    if (!m || typeof m !== "object") continue;
    traLoi(bot, m);
  }
}

// ---------- hoạt động (lệnh Huy 12:29 26/11: bot tham gia mọi hoạt động; Tống Kim chia 2 phe) ----------
// Nguyên tắc: chỉ gọi đúng hàm module sẵn có, đúng luật (hạn mức, phí, cấp, số lần/ngày) —
// không bịa luật riêng. Bot không có trình duyệt nên 3 module có móc hiện diện BOT (quai-chung,
// phong-hoa, tong-kim). Hết hoạt động thì về train/sạp như cũ. Mọi lỗi đều bắt, không kẹt.
const ngayVN = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
function dichChuyen(bot, zone, x, y) {
  const kp = tkKep(zone, x, y); x = kp[0]; y = kp[1]; // 23: đích dịch chuyển phải là ô đi được theo lưới client
  bot.zone = zone; bot.x = x; bot.y = y; bot.mucTieu = null; bot._gnKhoa = null; bot._gnChoDen = 0; bot._gnDanhKhoa = null; // toi noi moi: cho tuong tac tinh lai tu dau
  try { DO.baiNay(bot.key, zone); } catch {}
  hienDien(bot);
}
function napLai(bot) { // module khác ghi thẳng tệp tài khoản (thưởng Tống Kim / phí Vượt Ải): nạp lại, khỏi bị luu() ghi đè mất
  try {
    const tk = D.docTk(bot.cfg.acct), h = tk && Array.isArray(tk.nv) ? tk.nv[0] : null;
    if (h && h.name === bot.h.name) { bot.h = h; bot.fakeTk.nv[0] = h; bot.tk = tk; tinhChiSo(bot); return true; }
  } catch (e) { log(`nạp lại lỗi (${bot.h.name}):`, e.message); }
  return false;
}
// Chuyển động chân thật (28/11/2026 — Huy: bot nhìn không chân thật): tốc độ
// riêng từng con + nghỉ ngẫu nhiên 1 nhịp khi đi đường không mục tiêu. Chỉ đổi
// CÁCH ĐI NHÌN THẤY: đích đến, va chạm, tốc độ trung bình cả bầy không đổi.
const _tocDoCua = (bot) => {
  if (bot._tocDo) return bot._tocDo;
  bot._tocDo = 0.92 + ((tkHash(`toc|${bot.cfg.acct}`) % 1000) / 1000) * 0.16;
  return bot._tocDo;
};
const _dirCua = (dx, dy2) => (Math.round(Math.atan2(-dx, dy2) / (Math.PI / 4)) % 8 + 8) % 8; // giống src/dir.js
const _coTheNghi = (bot) => { // đi đường không mục tiêu: 5% nghỉ 1 nhịp (lệch pha cả bầy)
  if (bot.mucTieu || bot.buocKet) return;
  if (Math.random() < 0.05) { bot._nghiTuTick = tickN; bot._nghiDenTick = tickN + 1; }
};
function buocToi(bot, x, y, buoc = 160) {
  buoc *= _tocDoCua(bot); // tốc độ riêng từng con, trung bình cả bầy không đổi
  // Nghỉ 1 nhịp đã chốt từ nhịp trước (chỉ đi đường không mục tiêu mới nghỉ).
  if (!bot.mucTieu && bot._nghiTuTick != null && tickN > bot._nghiTuTick && tickN <= bot._nghiDenTick) {
    bot.act = "stand"; return false;
  }
  // Chống xuyên tường (27/11/2026): bước thẳng cũ đi xuyên ô vật cản; nay kiểm tra toàn bộ đoạn
  // bước theo lưới j.obs (tkDiDuoc, ô 24×12, mẫu mỗi 6 đơn vị để không nhảy qua tường mỏng),
  // kẹt thì trượt dọc tường (lệch ±30°/±60°), kẹt hẳn thì đứng lại + báo bot.buocKet để nhịp gọi
  // chọn lại mục tiêu/điểm — không dịch chuyển tức thời, không kẹt vĩnh viễn.
  // Sửa 28/11/2026 (lỗ nhánh d <= buoc): trước đây đoạn ngắn chỉ kiểm ô đích nên bước thẳng
  // xuyên tường mỏng (đo 8 đoạn/trận Tống Kim); nay kiểm toàn bộ đoạn, mẫu mỗi 6 đơn vị
  // (tỉ lệ như nhánh xa); bị chặn thì bước từng phần có trượt như nhánh xa (độ dài bước = d,
  // không vượt đích) thay vì đứng chết.
  bot.buocKet = false;
  const dx = x - bot.x, dy = (y - bot.y) * 2, d = Math.hypot(dx, dy);
  if (d <= buoc) {
    const n = Math.max(1, Math.ceil(d / 6));
    let thong = true;
    for (let i = 1; i <= n; i++) {
      if (!tkDiDuoc(bot.zone, bot.x + (dx * i) / n, bot.y + ((y - bot.y) * i) / n)) { thong = false; break; }
    }
    if (thong && tkThong(bot.zone, bot.x, bot.y, x, y)) { bot.x = x; bot.y = y; _coTheNghi(bot); return true; }
    // Bị chặn giữa đường (kể cả chỉ cắt góc 1 ô tường — tkThong bắt): rơi xuống bước từng phần có trượt bên dưới.
  }
  const goc = Math.atan2(dy, dx);
  const dai = Math.min(d, buoc); // nhánh xa: dai = buoc như cũ; đoạn ngắn bị chặn: không vượt đích
  for (const lech of [0, Math.PI / 6, -Math.PI / 6, Math.PI / 3, -Math.PI / 3]) {
    const a = goc + lech, sx = Math.cos(a) * dai, sy = (Math.sin(a) * dai) / 2;
    // Mẫu theo độ dài ĐÃ TỈ LỆ (dai/6): ô lưới 24×12, mẫu thưa theo hypot chưa tỉ lệ
    // nhảy qua góc tường ở bước gần dọc (đo đơn vị 28/11/2026: 1/40 lọt).
    const n = Math.max(1, Math.ceil(dai / 6));
    let k = n;
    for (let i = 1; i <= n; i++) {
      if (!tkDiDuoc(bot.zone, bot.x + (sx * i) / n, bot.y + (sy * i) / n)) { k = i - 1; break; }
    }
    // Lùi bước cho tới khi đoạn thẳng đi được đúng luật client (chặn cắt góc tường).
    if (k > 0) {
      const ox0 = bot.x, oy0 = bot.y;
      while (k > 0 && !tkThong(bot.zone, ox0, oy0, ox0 + (sx * k) / n, oy0 + (sy * k) / n)) k--;
      if (k > 0) { bot.x += (sx * k) / n; bot.y += (sy * k) / n; _coTheNghi(bot); return false; }
    }
  }
  bot.buocKet = true; return false;
}
function donHoatDong(bot) { // 1 đòn đánh hoạt động: chiêu xoay + sát thương đúng công thức client (tinhSatThuong)
  const id = chonChieu(bot, null), C = bot.chiSo;
  if (!id || !C) return 0;
  const lv = C.H.skills[id] | 0; if (lv <= 0) return 0;
  try {
    const { vocong } = napDuLieuBot();
    const cost = skCost(C.db[id], vocong.lvAttrs(C.db[id], lv));
    if (bot.mpCur < cost) return 0;
    const kq = tinhSatThuong(C, id, null, false);
    if (kq.miss || kq.none || !(kq.v > 0)) return 0;
    bot.mpCur = Math.max(0, bot.mpCur - cost);
    bot.atkN = (bot.atkN | 0) + 1;
    return kq.v;
  } catch { return 0; }
}
function mobCuaBai(zone) {
  try {
    const Z = DO.NOI && DO.NOI.ZONES && DO.NOI.ZONES.get(+zone);
    if (!Z || !Array.isArray(Z.m) || !Z.m.length) return null;
    return { mob: Z.m[Math.floor(Math.random() * Z.m.length)], lv: Z.hi || Z.lo || 1 };
  } catch { return null; }
}
function gietTaiBai(bot, zone, mob, lv, r3 = 0, he = 0) { // giết 1 con ở bãi bất kỳ qua đúng DO.gietQuai + nhặt đồ
  let kq;
  try { kq = DO.gietQuai(bot.h, [[zone, mob, lv, r3, he, Math.round(bot.x), Math.round(bot.y)]], { ten: bot.cfg.acct, admin: false, key: bot.key }); }
  catch (e) { return 0; }
  if (!kq || !kq.n) return 0;
  bot.kills++; bot.stats.giet++; bot.stats.kn += kq.kn || 0;
  const gs = [...(kq.roi || []).map((r) => r[2]), ...(kq.nhan || []).map((m) => m && m.g)].filter((g) => Number.isFinite(+g));
  if (gs.length) _gnXepNhat(bot, gs, false); // nhu gietMot: nhat o nhip sau
  ghiLuyenGiet(bot);
  return kq.n;
}
function ghiLuyenGiet(bot) { // luyện chiêu kết liễu: ~6 đòn trúng / con (trừu tượng như gietMot) — flush ở thành
  const fin = (bot.tab.finishers || []).find((id) => (bot.h.skills[id] | 0) > 0);
  if (fin) bot.luyenDem[fin] = (bot.luyenDem[fin] | 0) + 6;
}
function ketThucHd(bot, lyDo) { // dọn móc hiện diện, về bãi train, ghi log
  bot._gnKhoa = null; bot._gnChoDen = 0; bot._gnMuc = null; bot._gnDanhDen = 0; bot._gnDanhKhoa = null;
  delete bot.lenhNgoai; // lệnh ngoài (bảng điều khiển bot) không dính sang hoạt động / ngày sau
  const hd = bot.hd; bot.hd = null;
  // Xoay tua: thành viên Vượt Ải xong ải thì ghi lại để hàng đợi của nó biết (§4.3).
  if (XOAY.bat && hd && hd.loai === "va" && lyDo === "xong ải") bot.xoayVaXongNgay = ngayVN();
  // Bỏ chuyến thuyền giữa chừng (hết giờ/nhường): xóa trạng thái thuyền kẻo kẹt ở bờ Bắc chuyến sau.
  if (hd && hd.loai === "pld" && bot.h && bot.h.pld) { try { delete bot.h.pld; } catch {} }
  // Hết giờ (45 phút) mà chưa xong việc ngày: nghỉ hoạt động đó 5 phút để hoạt động cày khác tới lượt, khỏi vào lại ngay rồi kẹt cả ngày.
  if (hd && lyDo === "quá giờ" && (hd.loai === "sat" || hd.loai === "dt" || hd.loai === "mc")) bot.hdNghi[hd.loai] = Date.now() + 5 * 60 * 1000;
  try {
    if (hd) {
      if (hd.loai === "tk") TK().botRa(bot.cfg.acct);
      if (hd.loai === "ph") PH().botRa(bot.cfg.acct);
      if (hd.loai === "sat" || hd.loai === "dt") QCH().botRa(bot.cfg.acct);
      if (hd.loai === "va" && hd.doi) { try { TD().raDoi(bot.cfg.acct, ""); } catch {} }
    }
  } catch {}
  if (hd && hd.loai === "tk") { try { napLai(bot); } catch {} }
  bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); bot.act = "run";
  hienDien(bot); luu(bot);
  log(`hết hoạt động ${hd ? hd.loai : "?"} (${bot.h.name}): ${lyDo}`);
}
function batDauHd(bot, loai, them = {}) { // vào mode hoạt động (đóng sạp trước nếu đang bày)
  if (bot.h.sap && bot.h.sap.mo) { try { dongSap(bot); } catch {} }
  bot.hd = { loai, batDau: Date.now(), ...them };
  bot.mode = "hd"; bot.mucTieu = null; bot.act = "stand"; bot._gnKhoa = null; bot._gnChoDen = 0; bot._gnDanhKhoa = null;
  log(`vào hoạt động ${loai} (${bot.h.name})`);
}

// ----- Tống Kim: phe ổn định = chỉ số bot % 2 (0 Tống / 1 Kim); đăng ký phe ít người hơn nếu phe ưu tiên đầy -----
// Lựa chọn đội vào Tống Kim (Huy đính chính 00:10 ngày 30/11/2026): KHÔNG bỏ
// bot nào — 170 con vẫn chạy hết bình thường (train, nhiệm vụ, bán đồ); chỉ 8
// party đầu mỗi bên (party 0–7 Đại Tống, 13–20 Đại Kim, đúng 8 người/party)
// được qua cổng báo danh vào trận (cả trận thật lẫn phiên thử). Party còn lại
// vẫn hoạt động bình thường ngoài trận, không vào. Cổng đặt ở hdTkVao — mọi
// đường vào (lịch, rally phiên thử, điều phối hoạt động) đều qua đây; chặn
// trước dichChuyen để bot ngoài không bị kéo về Điểm báo danh rồi kẹt.
// VL_TK_PARTY_VAO: số party mỗi bên được vào trận (mặc định 8).
const TK_PARTY_VAO = Math.max(1, +CO.doc("VL_TK_PARTY_VAO") || 8);
const tkDuocVao = (bot) => {
  // MIỄN TRỪ (Huy 03/12/2026): bỏ cổng party — mọi party đều được vào trận,
  // xài chung 1 dàn bot, không phân biệt party đầu/cuối. Giữ hàm để các điểm
  // gọi không đổi; TK_PARTY_VAO còn lại chỉ để tham khảo.
  return true;
};
function hdTkVao(bot) {
  const L = TK().lich();
  if (!L || (L.pha !== "bd" && L.pha !== "danh") || Date.now() >= (L.het || 0)) return false;
  const key = `${L.gio || ""}|${L.kc || 0}`;
  if (bot.hdNgay.tk === key) return false;
  if (!tkDuocVao(bot)) return false; // party ngoài 8 party đầu mỗi bên: không vào trận, vẫn làm việc khác bình thường
  // MIỄN TRỪ (Huy 03/12/2026): bỏ cổng cấp/phí — bot dưới cấp 100 / thiếu vàng
  // vẫn báo danh được; cổng thật trong tong-kim.js lam() cũng đã miễn cho bot.
  const pheUu = bot.idx % 2;
  dichChuyen(bot, 37, bot.cfg.stalls[0][0], bot.cfg.stalls[0][1]); // phải ở Biện Kinh / Điểm báo danh mới báo danh được
  tinhChiSo(bot);
  let dk = null;
  for (const x of [pheUu, 1 - pheUu]) {
    try {
      const r = TK().lam(bot.h, { viec: "phe", x, o: 0 }, bot.cfg.acct);
      const D = TK()._thu.D;
      dk = D && D.dk.get(bot.cfg.acct + "|0");
      if (dk) { bot.hdDi = r && r.vao; break; }
    } catch (e) { log(`Tống Kim báo danh lỗi (${bot.h.name}):`, e.message); }
  }
  if (!dk) return false;
  const D = TK()._thu.D;
  const vao = bot.hdDi;
  const trai = D.trai[dk.phe];
  const cho = (D.loai === "tran" && !D.batDau) ? tkChoDung(bot, dk.phe, D) : null; // vào sớm: về thẳng chỗ đứng riêng, không chồng ở điểm trại (Huy lệnh 22:03 27/11/2026)
  dichChuyen(bot, vao ? vao.zone : D.bai, cho ? cho[0] : (vao && vao.at ? vao.at[0] : trai[0]), cho ? cho[1] : (vao && vao.at ? vao.at[1] : trai[1]));
  const m = TK().botVao(bot.cfg.acct, bot.h, 0, bot.hpMax);
  if (!m) return false;
  bot.hdNgay.tk = key;
  batDauHd(bot, "tk", { phe: dk.phe });
  return true;
}
// ----- Bãi thử Tống Kim (Huy lệnh 14:06 03/12/2026 — bỏ bot giả, bãi thử dùng dàn bot thật) -----
// Quản trị mở bãi thử (loai "thu", không lịch): bot rảnh vào đánh như trận
// qua botVaoThu (không báo danh, không cổng cấp/phí — như người vào bãi thử);
// phe ưu tiên idx % 2, phe đông hơn thì sang phe ít. Cổng party tkDuocVao
// giữ như trận (party ngoài vẫn làm việc khác). Đóng bãi thì hdTkTick cho về
// train (D mất). Không quân / Nguyên Soái / thưởng ở bãi thử — như cũ.
function hdThuVao(bot) {
  let T = null;
  try { T = TK().baiThu(); } catch { return false; }
  if (!T) return false;
  if (bot.hdNgay.thu === T.mo) return false;
  if (!tkDuocVao(bot)) return false;
  const D = TK()._thu.D;
  if (!D) return false;
  const dem = [0, 0];
  for (const m of D.nguoi.values()) dem[m.phe]++;
  let phe = bot.idx % 2;
  if (dem[phe] > dem[1 - phe]) phe = 1 - phe;
  const tr = T.trai[phe];
  dichChuyen(bot, T.bai, tr[0], tr[1]);
  tinhChiSo(bot);
  const m = TK().botVaoThu(bot.cfg.acct, bot.h, 0, phe, bot.hpMax);
  if (!m) return false;
  bot.hdNgay.thu = T.mo;
  batDauHd(bot, "tk", { phe, thu: 1 });
  return true;
}
// Tản ra trong Tống Kim (27/11/2026): trước đây mọi bot áp sát đúng điểm mục tiêu nên chồng lên nhau (đo thật: 148/170 bot trong vòng R=300, khoảng cách gần nhất ~0).
// Mỗi bot giữ 1 góc + bán kính riêng quanh mục tiêu + bị đẩy khỏi bot cùng phe gần đó. Sát thương không đổi (botDanh/botBiDanh không xét khoảng cách).
function gocTan(bot) { let h = 0; const s = String((bot.cfg && bot.cfg.acct) || ""); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function diemTan(bot, x, y, phe, keyMuc, R0) {
  const h = gocTan(bot), g = (h % 360) * Math.PI / 180, R = R0 > 0 ? R0 : 120 + (h % 60);
  let nx = x + R * Math.cos(g), ny = y + (R / 2) * Math.sin(g);
  const day = (ox, oy) => {
    const d = Math.hypot(ox - nx, (oy - ny) * 2);
    if (d < 60) {
      if (d > 0.01) { const k = (60 - d) / d; nx += (nx - ox) * k; ny += ((ny - oy) * k) / 2; }
      else { nx += 60 * Math.cos(g + 1); ny += 30 * Math.sin(g + 1); }
    }
  };
  for (const o of bots) {
    if (o === bot || !o.hd || o.hd.loai !== "tk" || o.hd.phe !== phe) continue;
    day(o.x, o.y);
    const t = o.hd.tkMuc; // điểm tản đã chốt của bot cùng phe nhắm cùng mục tiêu: ổn định hơn vị trí tức thời (sửa chạy loạn 27/11/2026)
    if (t && t.key === keyMuc && t.sx != null) day(t.sx, t.sy);
  }
  if (!tkDiDuoc(bot.zone, nx, ny)) { // điểm tản trong tường: kẹp về ô đi được gần nhất (chống xuyên tường 27/11/2026)
    let tim = false;
    for (let r = 24; r <= 480 && !tim; r += 24) {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4, px = nx + r * Math.cos(a), py = ny + (r / 2) * Math.sin(a);
        if (tkDiDuoc(bot.zone, px, py)) { nx = px; ny = py; tim = true; break; }
      }
    }
    if (!tim) { nx = x; ny = y; } // sâu trong vùng tường: về vị trí neo (mục tiêu/doanh — ô đi được trong thực tế), khỏi đứng ở điểm cấm
  }
  return [nx, ny];
}
// ---- chỗ đứng chờ Tống Kim (Huy lệnh 22:03 27/11/2026): mỗi bot 1 chỗ RIÊNG, tản ra, đứng yên như người chơi thật ----
// Ô đi được phía máy chủ: đọc đúng lưới j.obs như client map.js (bit 1 = vật cản, ô 24×12), qua N.ZONES[].jmo như cho-troi.js đọc jmo.an.
// Lưới đi được ĐÚNG LUẬT CLIENT (23 — bot xuyên tường trong thành): GameMap (src/game/map.js)
// chỉ giữ vùng liên thông LỚN NHẤT + các vùng m.giu (8 hướng, chéo khi 2 ô kề cạnh trống);
// lưới thô j.obs còn cho đi cả vùng pocket (ô trống nhưng tách rời) mà client vẽ là tường —
// bot đứng/đi trong pocket thì người chơi thấy lướt xuyên tường. tkDiDuoc + BFS bẫy + kẹp đích
// đều dùng lưới lọc này; map không có jmo thì giữ hành vi cũ (đi tự do trong khung).
const TK_FULL = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets/web/map/full/index.json"), "utf8")); } catch { return null; } })();
const TK_LUOI = new Map(); // jmoKey -> { gw, gh, cw, ch, grid, comp } (grid: 1 = đi được theo client)
function tkLuoi(jmoKey) {
  if (!jmoKey) return null;
  let g = TK_LUOI.get(jmoKey);
  if (g) return g;
  const J = TK_FULL && TK_FULL.jmo && TK_FULL.jmo[jmoKey];
  if (!J || !J.obs) return null;
  const gw = J.gw, gh = J.gh, cw = J.cw, ch = J.ch, n = gw * gh;
  const b = Buffer.from(J.obs, "base64");
  const free = new Uint8Array(n);
  for (let i = 0; i < n; i++) free[i] = (b[i >> 3] >> (i & 7)) & 1 ? 0 : 1;
  const nb = (i) => {
    const x = i % gw, y = (i / gw) | 0, out = [];
    const ok = (X, Y) => X >= 0 && Y >= 0 && X < gw && Y < gh && free[Y * gw + X];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (!ok(X, Y)) continue;
      if (dx && dy && !(ok(x + dx, y) && ok(x, y + dy))) continue;
      out.push(Y * gw + X);
    }
    return out;
  };
  const comp = new Int32Array(n).fill(-1), sizes = [];
  const q = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (!free[s] || comp[s] >= 0) continue;
    const c = sizes.length; let head = 0, tail = 0; q[tail++] = s; comp[s] = c;
    while (head < tail) { const i = q[head++]; for (const k of nb(i)) if (comp[k] < 0) { comp[k] = c; q[tail++] = k; } }
    sizes.push(tail);
  }
  let giu = new Set([sizes.indexOf(Math.max(...sizes))]);
  const m = TK_FULL && TK_FULL.maps && Object.values(TK_FULL.maps).find((mm) => mm.jmo === jmoKey);
  if (m && m.giu && m.giu.length) {
    const k = new Set();
    for (const [x, y] of m.giu) {
      const cx = Math.floor(x / cw), cy = Math.floor(y / ch); let c = -1, bd = Infinity;
      for (let dy = -24; dy <= 24; dy++) for (let dx = -12; dx <= 12; dx++) {
        const X = cx + dx, Y = cy + dy, d = Math.hypot(dx * cw, dy * ch * 2);
        if (X >= 0 && Y >= 0 && X < gw && Y < gh && free[Y * gw + X] && d < bd) { bd = d; c = comp[Y * gw + X]; }
      }
      if (c >= 0) k.add(c);
    }
    if (k.size) giu = k;
  }
  const grid = new Uint8Array(n);
  for (let i = 0; i < n; i++) grid[i] = free[i] && giu.has(comp[i]) ? 1 : 0;
  g = { gw, gh, cw, ch, grid, comp };
  TK_LUOI.set(jmoKey, g);
  return g;
}
function tkDiDuoc(bai, x, y) {
  const Z = N.ZONES.get(bai | 0), g = Z && tkLuoi(Z.jmo);
  if (!g) return x >= 0 && y >= 0; // không lưới: trong khung như client khi grid null (vùng gọi đã giới hạn)
  const cx = Math.floor(x / g.cw), cy = Math.floor(y / g.ch);
  if (!(cx >= 0 && cy >= 0 && cx < g.gw && cy < g.gh)) return false;
  return g.grid[cy * g.gw + cx] === 1;
}
// Đoạn thẳng a -> b có đi được không, đúng luật map.clear() của client (Amanatides–Woo;
// qua đúng góc ô thì 2 ô kề cũng phải đi được). Mẫu điểm mỗi 6 đơn vị của buocToi có thể
// lọt qua góc 1 ô tường (đo 23C: 3/227 bước) — kiểm này chặn nốt.
function tkThong(bai, ax, ay, bx, by) {
  const Z = N.ZONES.get(bai | 0), g = Z && tkLuoi(Z.jmo);
  if (!g) return true; // không lưới: mẫu điểm của buocToi đã kiểm, không có dữ liệu tường để đối chiếu
  const W = g.gw, H = g.gh, grid = g.grid, cw = g.cw, ch = g.ch;
  const ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x] === 1;
  let x = Math.floor(ax / cw), y = Math.floor(ay / ch);
  const x1 = Math.floor(bx / cw), y1 = Math.floor(by / ch), dx = bx - ax, dy = by - ay, sx = Math.sign(dx), sy = Math.sign(dy);
  if (!ok(x, y) || !ok(x1, y1)) return false;
  const tdx = dx ? Math.abs(cw / dx) : Infinity, tdy = dy ? Math.abs(ch / dy) : Infinity;
  let tx = dx ? (sx > 0 ? (x + 1) * cw - ax : ax - x * cw) / Math.abs(dx) : Infinity;
  let ty = dy ? (sy > 0 ? (y + 1) * ch - ay : ay - y * ch) / Math.abs(dy) : Infinity;
  for (let guard = W + H + 4; (x !== x1 || y !== y1) && guard > 0; guard--) {
    if (Math.abs(tx - ty) < 1e-9) {
      if (!ok(x + sx, y) || !ok(x, y + sy)) return false;
      x += sx; y += sy; tx += tdx; ty += tdy;
    } else if (tx < ty) { x += sx; tx += tdx; } else { y += sy; ty += tdy; }
    if (!ok(x, y)) return false;
  }
  return true;
}
// Kẹp đích đặt bot (dịch chuyển / sạp / sinh) về tâm ô đi được gần nhất theo lưới client
// (như nearestCell + center của client). Đích đã đi được thì giữ nguyên; không lưới thì giữ
// nguyên; sâu trong vùng tường thì giữ nguyên đích (không bịa chỗ khác).
const TK_KEP_CACHE = new Map();
function tkKep(bai, x, y) {
  const Z = N.ZONES.get(bai | 0), g = Z && tkLuoi(Z.jmo);
  if (!g) return [x, y];
  const cx = Math.floor(x / g.cw), cy = Math.floor(y / g.ch);
  if (cx >= 0 && cy >= 0 && cx < g.gw && cy < g.gh && g.grid[cy * g.gw + cx] === 1) return [x, y];
  const key = (Z.jmo || bai) + "|" + Math.round(x) + "|" + Math.round(y);
  const hit = TK_KEP_CACHE.get(key);
  if (hit) return hit;
  let best = null, bd = Infinity;
  for (let r = 1; r <= 40 && !best; r++) {
    for (let dy = -r * 2; dy <= r * 2; dy++) for (let dx = -r; dx <= r; dx++) {
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= g.gw || Y >= g.gh || g.grid[Y * g.gw + X] !== 1) continue;
      const d = Math.hypot(dx * g.cw, dy * g.ch * 2);
      if (d < bd) { bd = d; best = [(X + 0.5) * g.cw, (Y + 0.5) * g.ch]; }
    }
  }
  const out = best || [x, y];
  if (TK_KEP_CACHE.size > 2000) TK_KEP_CACHE.clear();
  TK_KEP_CACHE.set(key, out);
  return out;
}
function tkHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ----- Bẫy cổng hậu doanh phía máy chủ (sửa 28/11/2026 — Huy duyệt 00:58) -----
// Người chơi ra khỏi hậu doanh bằng bẫy ra.bay -> ra.toi (tongkim.js bay /
// tkbot.js tkRaHau); phía máy chủ trước đây không có code bẫy nào nên bot đi
// bộ thẳng vào hàng rào và kẹt vĩnh viễn. Trường khoảng cách BFS (mốc đường
// tính sẵn): flood-fill 1 lần/trận/phe từ các ô đi được quanh điểm bẫy, bot
// đi theo ô kề có khoảng cách nhỏ dần. Không port A* của client (map.js
// path): nặng, cần cả bộ máy lưới/vùng-liên; BFS đủ vì chỉ cần tới bẫy
// trong cùng vùng-liên, tính 1 lần rồi dùng chung cho cả trận.
const TK_BAY = new Map(); // key gio|kc|phe -> { dist, gw, gh, cw, ch, bay, toi, bayR, rect, ok }
function tkBayDiem(a) { // [x, y] từ JSON thô -> số hữu hạn
  if (!Array.isArray(a)) return [];
  const o = [];
  for (const v of a) if (Array.isArray(v) && Number.isFinite(+v[0]) && Number.isFinite(+v[1])) o.push([+v[0], +v[1]]);
  return o;
}
function tkBayDuLieu(D, phe) {
  const key = `${D.bai}|${D.gio || ""}|${D.kc || 0}|${phe}`; // khóa gồm bai: bãi thử kc=0 mọi lần, khác zone mà chung khóa thì trường BFS của zone cũ bị dùng sai
  const cu = TK_BAY.get(key);
  if (cu) return cu;
  const e = { ok: false, dist: null, gw: 0, gh: 0, cw: 24, ch: 12, bay: [], toi: [], bayR: 24, rect: null, veBay: [], veToi: [] };
  TK_BAY.set(key, e);
  if (TK_BAY.size > 4) TK_BAY.delete(TK_BAY.keys().next().value); // chỉ giữ vài trận gần nhất
  try {
    const T = (D.td && Array.isArray(D.td.phe) && D.td.phe[phe]) || {};
    const ra = T.ra || {};
    e.bay = tkBayDiem(ra.bay); e.toi = tkBayDiem(ra.toi);
    const ve = T.ve || {}; // bẫy VỀ (sửa 28/11/2026): cùng entry cache, khỏi tính BFS riêng
    e.veBay = tkBayDiem(ve.bay); e.veToi = tkBayDiem(ve.toi);
    e.bayR = (D.td && +D.td.bayR > 0) ? +D.td.bayR : 24;
    const vg = T.hau && Array.isArray(T.hau.vung) ? T.hau.vung[0] : null;
    if (vg && vg.length >= 4) e.rect = [+vg[0], +vg[1], +vg[2], +vg[3]];
    if (!e.bay.length || !e.toi.length) return e;
    const Z = N.ZONES.get(D.bai | 0), g = Z && tkLuoi(Z.jmo);
    if (!g) return e;
    const { gw, gh, cw, ch, grid } = g;
    e.gw = gw; e.gh = gh; e.cw = cw; e.ch = ch;
    const di = (cx, cy) => cy * gw + cx;
    const trong = (cx, cy) => cx >= 0 && cy >= 0 && cx < gw && cy < gh && grid[di(cx, cy)] === 1;
    const dist = new Int32Array(gw * gh).fill(-1);
    const q = new Int32Array(gw * gh);
    let head = 0, tail = 0;
    const gieo = (cx, cy) => { const i = di(cx, cy); if (dist[i] < 0) { dist[i] = 0; q[tail++] = i; } };
    // Gieo: mọi ô đi được có tâm trong tầm kích hoạt quanh điểm bẫy (đứng lên
    // là qua cổng, như client giẫm bẫy theo khoảng cách — không cần tới đúng ô).
    const R = e.bayR + 16; // +16 như tkRaHau: đường dừng ở tâm ô đi được gần nhất
    for (const [bx, by] of e.bay) {
      const x0 = Math.max(0, Math.floor((bx - R) / cw)), x1 = Math.min(gw - 1, Math.floor((bx + R) / cw));
      const y0 = Math.max(0, Math.floor((by - R) / ch)), y1 = Math.min(gh - 1, Math.floor((by + R) / ch));
      for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
        if (!trong(cx, cy)) continue;
        if (Math.hypot((cx + 0.5) * cw - bx, ((cy + 0.5) * ch - by) * 2) <= R) gieo(cx, cy);
      }
    }
    if (tail === 0) { // dự phòng: bẫy nằm sâu trong tường, không ô nào trong tầm -> gieo ô đi được gần nhất mỗi điểm bẫy
      for (const [bx, by] of e.bay) {
        let tot = -1, totD = Infinity;
        const x0 = Math.max(0, Math.floor(bx / cw) - 60), x1 = Math.min(gw - 1, Math.floor(bx / cw) + 60);
        const y0 = Math.max(0, Math.floor(by / ch) - 60), y1 = Math.min(gh - 1, Math.floor(by / ch) + 60);
        for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
          if (!trong(cx, cy)) continue;
          const d = Math.hypot((cx + 0.5) * cw - bx, ((cy + 0.5) * ch - by) * 2);
          if (d < totD) { totD = d; tot = di(cx, cy); }
        }
        if (tot >= 0) { dist[tot] = 0; q[tail++] = tot; }
      }
    }
    if (tail === 0) return e;
    while (head < tail) { // 8 hướng, không cắt góc (đúng luật vùng-liên của client)
      const i = q[head++], cx = i % gw, cy = (i / gw) | 0, d = dist[i] + 1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (!trong(nx, ny) || dist[di(nx, ny)] >= 0) continue;
        if (dx && dy && !(trong(cx + dx, cy) && trong(cx, cy + dy))) continue;
        dist[di(nx, ny)] = d; q[tail++] = di(nx, ny);
      }
    }
    e.dist = dist; e.ok = true;
  } catch { /* không lưới/dữ liệu: giữ hành vi cũ, không sập nhịp bot */ }
  return e;
}
function tkBayTai(e, x, y) { // khoảng cách BFS từ ô của (x, y) tới bẫy; -1 = khác vùng / không lưới
  if (!e || !e.ok || !e.dist) return -1;
  const cx = Math.floor(x / e.cw), cy = Math.floor(y / e.ch);
  if (!(cx >= 0 && cy >= 0 && cx < e.gw && cy < e.gh)) return -1;
  return e.dist[cy * e.gw + cx];
}
function tkBayTrongRect(e, x, y) { const r = e.rect; return !!r && x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3]; }
function tkBayGan(e, x, y) { // khoảng cách logic tới điểm bẫy gần nhất
  let m = Infinity;
  for (const p of e.bay) { const d = Math.hypot(x - p[0], (y - p[1]) * 2); if (d < m) m = d; }
  return m;
}
function tkBayDiemGan(e, x, y) {
  let tot = null, m = Infinity;
  for (const p of e.bay) { const d = Math.hypot(x - p[0], (y - p[1]) * 2); if (d < m) { m = d; tot = p; } }
  return tot;
}
function tkBayDich(bot, D, phe, e) { // qua cổng: tới 1 điểm ra.toi ngẫu nhiên, lệch vào ô đi được như client dichChuyen
  const c = e.toi[(Math.random() * e.toi.length) | 0];
  let x = c[0], y = c[1];
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 30;
    const nx = c[0] + Math.cos(a) * r, ny = c[1] + Math.sin(a) * r * 0.5;
    if (tkDiDuoc(D.bai, nx, ny)) { x = nx; y = ny; break; }
  }
  dichChuyen(bot, D.bai, Math.round(x), Math.round(y));
  bot.hd.tkMuc = null; bot.hd.mucTk = null; bot.hd.tkKet = 0; // chọn lại mục tiêu/điểm tản ở chiến trường
  bot.act = "stand";
}
// Ra quân so le đầu trận (30/11/2026 — cổng B, bot acc; cổng A ở client src/game/tkbot.js tkRaHau dùng cùng lưới sóng, hằng số ghi riêng vì 2 file không chung nhau):
// 1 sóng = 3000 ms; đội CÔNG theo đội (sóng 0–5 = 0–15 giây), đội GIỮ ra sóng 7–8 (21–24 giây); sóng 6 (18 giây) là khoảng trống đệm, không ai ra.
const TK_RA_QUAN_SONG_MS = 3000, TK_RA_QUAN_THU_MS = 21000;
// Trễ lần ra đầu (ms) theo lệnh đội lúc khai chiến. lenCho null/lỗi -> 0 (ra ngay, không kẹt bot). Chỉ GIỮ là thủ; mọi cheDo khác (cong/ungCuu/...) là công.
// lenCho đã throttle 5 giây trong capNhat (chi-huy-tk.js) nên gọi thêm ở cổng không tốn.
function tkRaQuanTre(bot, D, phe) {
  try {
    const lenh = CH().lenCho(bot.cfg.acct, D, phe);
    if (!lenh) return 0;
    if (lenh.cheDo === "giu") return TK_RA_QUAN_THU_MS + Math.max(0, Math.min(1, (lenh.doi | 0) - 6)) * TK_RA_QUAN_SONG_MS;
    return Math.max(0, Math.min(5, lenh.doi | 0)) * TK_RA_QUAN_SONG_MS;
  } catch { return 0; }
}
// Lệnh đội hiện tại có phải giữ hậu doanh? Đội RÚT (neo luôn là traiTa) hoặc
// đội GIỮ neo traiTa (viTri("traiTa") === D.trai[phe] — so theo tọa độ, khỏi
// động vào chi-huy-tk.js). Dùng chung cho miễn trừ tkBayRa + cổng tkBayVe.
// lenCho đã throttle 5 giây trong capNhat nên gọi thêm mỗi nhịp không tốn.
// Không lệnh / lỗi: false (giữ hành vi cũ: ra cổng đánh).
function tkLenhVeNha(bot, D, phe) {
  try {
    const lenh = CH().lenCho(bot.cfg.acct, D, phe);
    if (!lenh) return false;
    if (lenh.cheDo === "rut") return true;
    if (lenh.cheDo === "giu" && D.trai && D.trai[phe]) {
      const tr = D.trai[phe];
      return Math.abs(lenh.neo[0] - tr[0]) <= 2 && Math.abs(lenh.neo[1] - tr[1]) <= 2;
    }
  } catch {}
  return false;
}
// Bot còn ở phía hậu doanh thì nhịp này chỉ lo ra cổng. Trả true = đã xử
// lý (đi tới bẫy / dịch chuyển), nhịp gọi return; false = đã ở chiến trường.
function tkBayRa(bot, D, phe) {
  const e = tkBayDuLieu(D, phe);
  if (!e || !e.ok) return false;
  const tai = tkBayTai(e, bot.x, bot.y);
  if (!(tai >= 0 || tkBayTrongRect(e, bot.x, bot.y))) return false;
  if (tkLenhVeNha(bot, D, phe)) return false; // giữ hậu doanh (sửa 28/11/2026): đã về nhà thì ở yên, không ra cổng
  // Ra quân so le (30/11/2026): chỉ chặn LẦN RA ĐẦU sau khai chiến; ra lại sau hồi sinh không chờ (bot.hd.tkRaQuan khóa gio|kc như bot.tkCho).
  // Vào muộn (đã quá trễ) thì ra ngay. Đang chờ: đứng yên, trả true để hdTkTick dừng nhịp (như nhánh chờ trước khai chiến), không gọi buocToi/BFS.
  const hd = bot.hd, raKey = `${D.gio || ""}|${D.kc || 0}`;
  if (hd && hd.tkRaQuan !== raKey) {
    if (Date.now() - (D.kc || 0) < tkRaQuanTre(bot, D, phe)) { bot.act = "stand"; return true; }
    hd.tkRaQuan = raKey;
  }
  if (tkBayGan(e, bot.x, bot.y) <= e.bayR + 16) { tkBayDich(bot, D, phe, e); return true; }
  if (tai > 0) { // đi theo trường BFS: ô kề có khoảng cách nhỏ dần
    const cx = Math.floor(bot.x / e.cw), cy = Math.floor(bot.y / e.ch);
    let tot = null, totD = tai;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (!(nx >= 0 && ny >= 0 && nx < e.gw && ny < e.gh)) continue;
      const d = e.dist[ny * e.gw + nx];
      if (d >= 0 && d < totD) { totD = d; tot = [(nx + 0.5) * e.cw, (ny + 0.5) * e.ch]; }
    }
    if (tot) {
      buocToi(bot, tot[0], tot[1], 200);
      bot.act = bot.buocKet ? "stand" : "run";
      if (!bot.buocKet && tkBayGan(e, bot.x, bot.y) <= e.bayR + 16) tkBayDich(bot, D, phe, e);
      return true;
    }
    bot.act = "stand"; return true;
  }
  if (tai === 0) { bot.act = "stand"; return true; } // đã ở ô bẫy: nhịp sau kích hoạt theo khoảng cách
  // Túi khác vùng (chỗ chờ cũ / ngoài hàng rào): đi thẳng tới điểm bẫy gần
  // nhất — bẫy kích hoạt theo khoảng cách nên qua được cả khi có tường chắn.
  const c = tkBayDiemGan(e, bot.x, bot.y);
  if (c) { buocToi(bot, c[0], c[1], 200); bot.act = bot.buocKet ? "stand" : "run"; }
  else bot.act = "stand";
  return true;
}
// ----- Bẫy cổng VỀ phía máy chủ (sửa 28/11/2026 — Huy lệnh 01:22 "nào hợp lý thì triển khai") -----
// Đối xứng tkBayRa: bot được lệnh về giữ hậu doanh (đội RÚT / đội GIỮ neo traiTa)
// mà còn ở ngoài chiến trường, giẫm bẫy ve.bay -> ve.toi thì về nhà như người
// chơi (tongkim.js bay / tkbot.js tkVe — tọa độ lấy từ D.td, không hardcode).
// CHỈ khi có lệnh về nhà: bot đang đánh mà vô tình giẫm bẫy thì KHÔNG bị giật
// về (người chơi tự chọn đường đi; bot không có "ý định" ngoài lệnh đội —
// giật về giữa lúc đánh sẽ phá đội hình và tạo vòng lặp về <-> ra với tkBayRa).
// Không dữ liệu ve thì giữ hành vi cũ. Trả true = đã dịch chuyển, nhịp gọi return.
function tkBayVe(bot, D, phe) {
  const e = tkBayDuLieu(D, phe);
  if (!e || !e.ok || !e.veBay.length || !e.veToi.length) return false;
  if (!tkLenhVeNha(bot, D, phe)) return false;
  const tai = tkBayTai(e, bot.x, bot.y);
  if (tai >= 0 || tkBayTrongRect(e, bot.x, bot.y)) return false; // đã ở hậu doanh: để tkBayRa / đứng neo xử lý
  let gan = Infinity;
  for (const p of e.veBay) { const d = Math.hypot(bot.x - p[0], (bot.y - p[1]) * 2); if (d < gan) gan = d; }
  if (!(gan <= e.bayR + 16)) return false;
  const c = e.veToi[(Math.random() * e.veToi.length) | 0];
  let x = c[0], y = c[1];
  for (let i = 0; i < 6; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 30;
    const nx = c[0] + Math.cos(a) * r, ny = c[1] + Math.sin(a) * r * 0.5;
    if (tkDiDuoc(D.bai, nx, ny)) { x = nx; y = ny; break; }
  }
  dichChuyen(bot, D.bai, Math.round(x), Math.round(y));
  bot.hd.tkMuc = null; bot.hd.mucTk = null; bot.hd.tkKet = 0; // về nhà: bỏ mục tiêu/điểm tản cũ, chọn lại sau
  bot.act = "stand";
  return true;
}
// ----- Tìm đường BFS khi kẹt (B2-1 — Huy duyệt 06:46 28/11/2026) -----
// buocToi tham lam (thẳng + trượt ±30°/±60°) kẹt ở hàng rào/hành lang cong:
// cả 5 hướng đều bị chặn ngay mẫu đầu nên bot đứng chết rồi chọn lại đúng mục
// tiêu cũ. Khi kẹt >= 3 nhịp, đi 1 bước theo trường khoảng cách BFS tới điểm
// tản/mục tiêu (tái dùng kiểu tkBayDuLieu: flood-fill từ đích, 8 hướng không
// cắt góc, tính theo nhu cầu, cache theo trận/phe/ô đích, dừng sớm khi tới
// được ô bot — không tính sẵn toàn map). Không lưới/không tới được: null,
// nhịp gọi giữ hành vi cũ. Chỉ dùng trong nhánh kẹt, không đụng buocToi.
const TK_BFS = new Map(); // key gio|kc|phe|cx|cy đích -> {dist: Map, gw, gh, cw, ch, ok}
const TK_BFS_TOI_DA = 6; // số trường giữ lại (đích đổi liên tục theo điểm tản)
const TK_BFS_CELL_TOI_DA = 60000; // chặn flood vô hạn
const TK_THONG_KE = { bfsTinh: 0, bfsBuoc: 0, bfsHong: 0, camBo: 0 }; // chỉ đếm phục vụ đo, không đổi hành vi
function tkBfsBuoc(bot, D, phe, sx, sy) { // 1 bước (tâm ô kề) theo trường BFS; null = không có đường/không lưới
  if (sx == null || sy == null) return null;
  const Z = N.ZONES.get(D.bai | 0), g = Z && tkLuoi(Z.jmo);
  if (!g) return null;
  const { gw, gh, cw, ch, grid } = g;
  const di = (cx, cy) => cy * gw + cx;
  const trong = (cx, cy) => cx >= 0 && cy >= 0 && cx < gw && cy < gh && grid[di(cx, cy)] === 1;
  const dcx = Math.floor(sx / cw), dcy = Math.floor(sy / ch);
  const bcx = Math.floor(bot.x / cw), bcy = Math.floor(bot.y / ch);
  const canCell = bcx >= 0 && bcy >= 0 && bcx < gw && bcy < gh ? di(bcx, bcy) : -1;
  const key = `${D.gio || ""}|${D.kc || 0}|${phe}|${dcx}|${dcy}`;
  let e = TK_BFS.get(key);
  if (e && (canCell < 0 || !e.dist.has(canCell))) e = null; // trường cũ dừng sớm trước ô bot này: tính lại
  if (!e) {
    e = { dist: new Map(), gw, gh, cw, ch, ok: false };
    TK_BFS.set(key, e);
    if (TK_BFS.size > TK_BFS_TOI_DA) TK_BFS.delete(TK_BFS.keys().next().value);
    let goc = [];
    if (trong(dcx, dcy)) goc = [[dcx, dcy]];
    else for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (trong(dcx + dx, dcy + dy)) goc.push([dcx + dx, dcy + dy]);
    if (goc.length && canCell >= 0) {
      const q = [];
      for (const [cx, cy] of goc) { const i = di(cx, cy); if (!e.dist.has(i)) { e.dist.set(i, 0); q.push(i); } }
      let head = 0, thay = e.dist.has(canCell);
      while (head < q.length && !thay) {
        const i = q[head++], cx = i % gw, cy = (i / gw) | 0, d = e.dist.get(i) + 1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = cx + dx, ny = cy + dy, ni = di(nx, ny);
          if (!trong(nx, ny) || e.dist.has(ni)) continue;
          if (dx && dy && !(trong(cx + dx, cy) && trong(cx, cy + dy))) continue;
          e.dist.set(ni, d); q.push(ni);
          if (ni === canCell) thay = true;
        }
        if (e.dist.size > TK_BFS_CELL_TOI_DA) break;
      }
      e.ok = e.dist.has(canCell);
      if (e.ok) TK_THONG_KE.bfsTinh++;
    }
  }
  if (!e.ok || canCell < 0) { TK_THONG_KE.bfsHong++; return null; }
  const d0 = e.dist.get(canCell);
  if (d0 <= 1) return [sx, sy]; // kề đích: về thẳng đích
  let tot = null, totD = d0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = bcx + dx, ny = bcy + dy;
    if (!(nx >= 0 && ny >= 0 && nx < gw && ny < gh)) continue;
    const d = e.dist.get(di(nx, ny));
    if (d != null && d < totD) { totD = d; tot = [(nx + 0.5) * cw, (ny + 0.5) * ch]; }
  }
  if (!tot) { TK_THONG_KE.bfsHong++; return null; }
  TK_THONG_KE.bfsBuoc++;
  return tot;
}
// B1-3: giới hạn số bot 1 phe dồn Nguyên Soái (độc chiếm Soái khóa trận).
// 6 ≈ 1/3 đội 17 — Soái vẫn có người đánh, còn lại đánh người/quân như cũ.
// Đếm TRỰC TIẾP (không qua demMucLuc cache theo nhịp): cache khiến cả 40 bot
// trong cùng 1 nhịp đều thấy số cũ và cùng lấy Soái (đo 28/11: 20/20 mỗi phe).
const TK_SOAI_TOI_DA = 6;
function tkSoaiDay(phe) {
  let n = 0;
  for (const o of bots) {
    if (!o.hd || o.hd.loai !== "tk" || o.hd.phe !== phe) continue;
    const tm = o.hd.tkMuc;
    if (tm && tm.loai === "soai") n++;
  }
  return n;
}
// B2-3: mục tiêu vừa bị bỏ vì kẹt thì cấm chọn lại 2 nhịp (phá vòng kẹt -> chọn lại đúng mục tiêu cũ).
function tkBiCam(bot, key) { const c = bot.hd && bot.hd.tkCam; return !!(c && c.key === key && tickN < c.den); }
function tkChoTrongBay(D, phe, x, y) { // chỗ đứng chờ phải cùng vùng-liên với bẫy; không dữ liệu bẫy thì giữ hành vi cũ
  const e = tkBayDuLieu(D, phe);
  if (!e || !e.ok) return true;
  return tkBayTai(e, x, y) >= 0;
}
function tkJit(seed, amp) { const h = tkHash(seed); return [(h % (2 * amp + 1)) - amp, ((h >>> 9) % (2 * amp + 1)) - amp]; } // >>> không dấu: >> bị dấu khi h ≥ 2^31 khiến jy tới -54, phá khoảng cách tối thiểu (đo 29,1px 27/11/2026)
// Chỗ đứng chờ: lưới ô 96×96 trong vùng hậu doanh + jitter ±18; mỗi ô tối đa 1 bot/phe/trận -> cách nhau ≥ 60 theo cấu trúc.
// Tính 1 lần lúc vào, lưu bot.tkCho (key = giờ|kc: ổn định qua khởi động lại cùng trận); chỉ nhận điểm đi được.
function tkChoDung(bot, phe, D) {
  const key = `${D.gio || ""}|${D.kc || 0}`;
  const cu = bot.tkCho;
  if (cu && cu.key === key && cu.phe === phe && Array.isArray(cu.at)) return cu.at;
  const T = (D.td && Array.isArray(D.td.phe) && D.td.phe[phe]) || {};
  const vg = T.hau && Array.isArray(T.hau.vung) ? T.hau.vung[0] : null;
  const tam = (D.trai && D.trai[phe]) || [0, 0];
  const x1 = vg ? +vg[0] : tam[0] - 400, y1 = vg ? +vg[1] : tam[1] - 300, x2 = vg ? +vg[2] : tam[0] + 400, y2 = vg ? +vg[3] : tam[1] + 300;
  const OM = 96, cols = Math.max(1, Math.floor((x2 - x1) / OM)), rows = Math.max(1, Math.floor((y2 - y1) / OM)), nO = cols * rows;
  const lay = new Set();
  for (const b of bots) { const c = b.tkCho; if (c && c.key === key && c.phe === phe && c.o != null && b !== bot) lay.add(c.o); }
  const h = tkHash(`${key}|${bot.cfg.acct}|${phe}`);
  let chon = null;
  for (let i = 0; i < nO && !chon; i++) {
    const o = (h + i) % nO;
    if (lay.has(o)) continue;
    const bx = x1 + (o % cols) * OM + OM / 2, by = y1 + ((o / cols) | 0) * OM + OM / 2;
    for (let v = 0; v < 5; v++) {
      const [jx, jy] = tkJit(`${h}:${v}`, 18), px = Math.round(bx + jx), py = Math.round(by + jy);
      if (px < x1 || py < y1 || px > x2 || py > y2 || !tkDiDuoc(D.bai, px, py) || !tkChoTrongBay(D, phe, px, py)) continue;
      chon = { o, at: [px, py] }; break;
    }
  }
  if (!chon) { // hết ô trống/đi được: quét lại mọi ô (bỏ ô đã chiếm), jitter rộng, vẫn kiểm đi được + cách ≥ 48 mọi chỗ đã gán
    const diem = [];
    for (const b of bots) { const c = b.tkCho; if (c && c.key === key && c.phe === phe && Array.isArray(c.at) && b !== bot) diem.push(c.at); }
    const xa = (px, py) => diem.every((q) => (px - q[0]) * (px - q[0]) + (py - q[1]) * (py - q[1]) >= 60 * 60);
    for (let i = 0; i < nO && !chon; i++) {
      const o = (h + i) % nO;
      if (lay.has(o)) continue;
      const bx = x1 + (o % cols) * OM + OM / 2, by = y1 + ((o / cols) | 0) * OM + OM / 2;
      for (let v = 0; v < 40 && !chon; v++) {
        const [jx, jy] = tkJit(`${h}:f${v}`, 30), px = Math.round(bx + jx), py = Math.round(by + jy);
        if (px >= x1 && py >= y1 && px <= x2 && py <= y2 && xa(px, py) && tkDiDuoc(D.bai, px, py) && tkChoTrongBay(D, phe, px, py)) chon = { o, at: [px, py] };
      }
    }
    if (!chon) { // vẫn không có: lấy mẫu 200 điểm trong vùng, chọn điểm xa nhất so với các chỗ đã gán (maximin), vẫn kiểm đi được
      let tot = null, totD = -1;
      for (let v = 0; v < 200; v++) {
        const [jx, jy] = tkJit(`${h}:m${v}`, 100000), px = x1 + ((jx % (x2 - x1)) + (x2 - x1)) % (x2 - x1), py = y1 + ((jy % (y2 - y1)) + (y2 - y1)) % (y2 - y1);
        if (!tkDiDuoc(D.bai, px, py) || !tkChoTrongBay(D, phe, px, py)) continue;
        const dmin = diem.length ? Math.min(...diem.map((q) => (px - q[0]) * (px - q[0]) + (py - q[1]) * (py - q[1]))) : 1e12;
        if (dmin > totD) { totD = dmin; tot = [px, py]; }
      }
      chon = tot ? { o: -1, at: tot } : { o: -1, at: [Math.round(tam[0]), Math.round(tam[1])] };
    }
  }
  bot.tkCho = { key, phe, o: chon.o, at: chon.at };
  return chon.at;
}
// dem bot cung phe dang nham moi muc tieu — tinh 1 lan moi nhip 1500ms, chon muc tieu tan ra (toi da 3 bot/muc tieu, het thi lay gan nhat)
let demMucTick = -1, demMuc = new Map();
function demMucLuc() {
  if (demMucTick === tickN) return demMuc;
  demMucTick = tickN; demMuc = new Map();
  for (const o of bots) {
    if (!o.hd || o.hd.loai !== "tk" || !o.hd.mucTk) continue;
    const k = o.hd.phe + "|" + o.hd.mucTk;
    demMuc.set(k, (demMuc.get(k) || 0) + 1);
  }
  return demMuc;
}
// Dính mục tiêu + vùng chết (sửa chạy loạn 27/11/2026 — giữ nguyên luật 3 bot/mục tiêu + chống chồng đống,
// giữ nguyên cơ chế sát thương botDanh/botBiDanh không xét khoảng cách):
// bot giữ mục tiêu tới khi mục tiêu chết/mất/xa quá ngưỡng mới chọn lại; tới trong vùng chết quanh
// điểm tản đã chốt thì ĐỨNG YÊN đánh, không bước nữa. Điểm tản chỉ tính lúc chọn mục tiêu (hoặc khi
// mục tiêu dịch đáng kể), không tính lại mỗi nhịp từ vị trí tức thời của hàng xóm (điểm đến rung
// liên tục làm bot không bao giờ tới nơi nên chạy vòng mãi).
const TK_GIU_XA = 900;    // giữ mục tiêu đang dính tới khi xa hơn ngưỡng này mới chọn lại
const TK_VUNG_CHET = 120; // trong vùng này quanh điểm tản đã chốt thì đứng yên, không bước tiếp
const TK_TAN_DICH = 150;  // mục tiêu dịch quá ngưỡng này (so với lúc chốt điểm tản) thì tính lại điểm tản
// S2 (đợt A, 05/12/2026): tọa độ quân/Soái chỉ "sống" khi có chủ trận tươi — cùng luật chonChu
// (tong-kim.js:229): D.chu != null && now - D.chuTk <= 2000. D.vt không có timestamp từng con,
// nên độ tươi chỉ định nghĩa được theo phòng. Hết tươi thì tọa độ là điểm nhà tĩnh (vtSong=false).
function tkChuTuoi(D) { try { return !!D && D.chu != null && (Date.now() - (D.chuTk || 0)) <= 2000; } catch { return false; } }
function buocToiTan(bot, sx, sy) {
  if (sx == null || sy == null) return true; // chưa có điểm tản: đứng yên, khỏi chạy giả
  const d = Math.hypot(sx - bot.x, (sy - bot.y) * 2);
  if (d <= TK_VUNG_CHET) return true;
  const toi = buocToi(bot, sx, sy, 200);
  return bot.buocKet ? "ket" : toi; // kẹt tường: báo riêng để nhịp gọi đứng lại + chọn lại điểm/mục tiêu
}
function datMucTk(bot, phe, tm) {
  const p = tm.x == null ? null : diemTan(bot, tm.x, tm.y, phe, tm.key);
  tm.sx = p ? p[0] : null; tm.sy = p ? p[1] : null; tm.ax = tm.x; tm.ay = tm.y;
  bot.hd.tkMuc = tm; bot.hd.mucTk = tm.key;
  return tm;
}
function mucTkHien(bot, D, phe) {
  const tm = bot.hd && bot.hd.tkMuc;
  if (!tm) return null;
  // Nguyên Soái địch vừa xuất hiện thì dồn vào ngay (giữ luật cũ: soái luôn ưu tiên nhất) —
  // trừ khi đã đủ người dồn (B1-3) hoặc bot này vừa bị cấm chọn Soái vì kẹt (B2-3): giữ mục tiêu cũ.
  if (tm.loai !== "soai") {
    for (const e of D.binh.values()) if (e.phe !== phe && e.bac === 5 && e.mau > 0 && tkSoaiDay(phe) < TK_SOAI_TOI_DA && !tkBiCam(bot, "soai" + e.id)) return null;
  }
  let x = null, y = null, ok = false;
  if (tm.loai === "soai") {
    const e = D.binh.get(tm.id);
    if (e && e.phe !== phe && e.bac === 5 && e.mau > 0) {
      ok = true;
      const v = tkChuTuoi(D) ? D.vt.get(tm.id) : null; // S2: Soái cũng chỉ sống khi chủ trận tươi + D.vt có vị trí
      if (v) { x = v[0]; y = v[1]; tm.vtSong = true; }
      else { x = e.x; y = e.y; tm.vtSong = false; } // điểm nhà tĩnh: tới đó rồi CHỜ, không đánh
    }
  } else if (tm.loai === "nguoi") {
    const mm = TK().botNguoi(tm.tk);
    if (mm && mm.hp > 0) { const p = TG.dangChoi(tm.tk); if (p && p.zone === D.bai) { x = p.x; y = p.y; ok = true; tm.vtSong = true; } } // người: vị trí từ bản ghi đang chơi, luôn sống
  } else {
    const b = D.bot.get(tm.id) || D.binh.get(tm.id);
    if (b && b.phe !== phe && !b.chet && b.mau > 0) {
      ok = true;
      const v = tkChuTuoi(D) ? D.vt.get(tm.id) : null;
      if (v) { x = v[0]; y = v[1]; tm.vtSong = true; }
      else if (Number.isFinite(+b.x) && Number.isFinite(+b.y)) { x = +b.x; y = +b.y; tm.vtSong = false; } // điểm nhà tĩnh
      else { x = null; y = null; tm.vtSong = false; } // không tọa độ nào: nhánh tm.x==null xử lý (về neo, chờ)
    }
  }
  if (!ok) return null;
  if (x != null) {
    const dKc = Math.hypot(x - bot.x, (y - bot.y) * 2);
    if (dKc > TK_GIU_XA) { // ân hạn đang khép (đợt A): chỉ bỏ khi xa quá ngưỡng VÀ không khép lại
      const dangKhep = tm._kc != null && dKc < tm._kc;
      tm._kc = dKc;
      if (!dangKhep) return null; // mục tiêu chạy quá xa: chọn lại
    } else tm._kc = dKc;
    if (tm.sx == null || tm.ax == null || Math.hypot(x - tm.ax, (y - tm.ay) * 2) > TK_TAN_DICH) {
      const p = diemTan(bot, x, y, phe, tm.key);
      tm.sx = p[0]; tm.sy = p[1]; tm.ax = x; tm.ay = y;
    }
    tm.x = x; tm.y = y;
  } else { tm.x = null; tm.y = null; } // S2: mất tọa độ thì về nhánh tm.x==null, khỏi đánh vào tọa độ cũ
  bot.hd.mucTk = tm.key;
  return tm;
}
function chonMucTk(bot, D, phe, neoL) {
  // Thứ tự ưu tiên giữ như cũ: Nguyên Soái địch > người địch gần nhất > bot/quân địch,
  // với 3 nới theo Huy duyệt 06:46 28/11/2026: B1-3 Soái có trần dồn, B1-1 đội CÔNG
  // được đánh quân khi hết người địch trong tầm giao chiến, B2-3 cấm chọn lại mục tiêu vừa bỏ vì kẹt.
  const soaiDu = tkSoaiDay(phe) >= TK_SOAI_TOI_DA;
  for (const e of D.binh.values()) {
    if (e.phe === phe || e.bac !== 5 || !(e.mau > 0)) continue;
    if (!soaiDu && !tkBiCam(bot, "soai" + e.id)) { // S2: vị trí sống từ D.vt khi chủ trận tươi, không thì điểm nhà
      const vS = tkChuTuoi(D) ? D.vt.get(e.id) : null;
      return datMucTk(bot, phe, { loai: "soai", key: "soai" + e.id, id: e.id, x: vS ? vS[0] : e.x, y: vS ? vS[1] : e.y, binh: true, vtSong: !!vS });
    }
    break; // Soái đã đủ người dồn / bị cấm: xuống nhánh dưới, không xét Soái nữa
  }
  const ds = [];
  for (const x of D.nguoi.values()) {
    if (x.phe === phe || x.tk === bot.cfg.acct) continue;
    if (!x.bot) continue; // người thật: máu do trình duyệt họ tự trừ, bot không có đường gửi đòn tới — chỉ đánh được bot/người-máy khác
    const mm = TK().botNguoi(x.tk); if (!mm || !(mm.hp > 0)) continue;
    const p = TG.dangChoi(x.tk);
    if (!p || p.zone !== D.bai) continue;
    // D9 (duyệt 17:16 05/12/2026): phái địch gắn lên ứng viên để lớp phủ khắc chế
    // đọc ở cả peek lẫn cast; bot địch tra theo acct trong dàn (D.nguoi không giữ phái).
    const doi = bots.find((b) => b.cfg && b.cfg.acct === x.tk);
    ds.push({ d: Math.hypot(p.x - bot.x, (p.y - bot.y) * 2), tk: x.tk, x: p.x, y: p.y,
      facKey: doi ? (doi.cfg.facKey || null) : null });
  }
  ds.sort((a, b) => a.d - b.d);
  const dem = demMucLuc();
  // B1-1: đội CÔNG chỉ ưu tiên người khi còn người địch trong tầm giao chiến của đội
  // (quanh neo, bán kính bk); hết thì xuống đánh quân. Đội GIỮ/RÚT giữ thứ tự cũ.
  // Không có lệnh đội: coi như CÔNG, tầm quanh vị trí bot, bk 600 như đội công.
  const cheDo = neoL ? neoL.cheDo : "cong";
  const tam = neoL ? neoL.neo : [bot.x, bot.y];
  const bk = neoL ? (neoL.bk || 600) : 600;
  const hetNguoiGan = cheDo === "cong" && !ds.some((c) => Math.hypot(c.x - tam[0], (c.y - tam[1]) * 2) <= bk);
  // Bãi thử (loai "thu"): không có quân NPC/Nguyên Soái — bot địch là nội dung duy nhất,
  // nên chọn địch gần nhất dù còn xa (bỏ bot giả thì nhánh quân bên dưới rỗng; không sửa
  // thì bot đứng chết ở điểm tản, 0 điểm). Trận thật (loai "tran") giữ nguyên luật cũ.
  if (!hetNguoiGan || D.loai === "thu") {
    // Pha 1 (não): scorer chỉ xếp hạng trong số ứng viên ĐÃ QUA cổng cứng
    // (không bị cấm + dưới trần 3 bot/mục tiêu); cổng dự phòng giữ như cũ.
    const quaCong = ds.filter((c) => !tkBiCam(bot, c.tk) && (dem.get(phe + "|" + c.tk) || 0) < 3);
    const chon = (naoDuocChay() ? NAO().chonMuc(quaCong, bot) : quaCong[0]) || ds.find((c) => !tkBiCam(bot, c.tk));
    // D9: facKey đi kèm mục tiêu dính (tm) — nguồn duy nhất cho lớp phủ khắc chế ở peek/cast.
    if (chon) return datMucTk(bot, phe, { loai: "nguoi", key: chon.tk, tk: chon.tk, x: chon.x, y: chon.y, nguoi: true, vtSong: true, facKey: chon.facKey || null });
  }
  const vt = D.vt, ds2 = [];
  for (const b of [...D.bot.values(), ...D.binh.values()]) {
    if (b.phe === phe || b.chet || !(b.mau > 0)) continue;
    if (b.bac === 5 && (soaiDu || tkBiCam(bot, "soai" + b.id))) continue; // B1-3: Soái không dồn qua nhánh quân
    const v = tkChuTuoi(D) ? vt.get(b.id) : null; // S2: D.vt chỉ sống khi chủ trận tươi
    let bx = v ? v[0] : null, by = v ? v[1] : null;
    const song = !!v;
    // B1-2: dự phòng khi vt rỗng (không có trình duyệt chủ trận báo vị trí).
    // ĐÃ XÁC MINH 28/11/2026: quân KHÔNG di chuyển phía máy chủ (e.x/e.y chỉ đổi
    // lúc sinh/hồi sinh — đó là điểm nhà, không phải vị trí đang đánh); bot máy
    // chủ D.bot không có x/y. Dùng điểm nhà cho quân (đánh theo mã, sát thương
    // botDanh không xét khoảng cách nên đòn vẫn trúng thật), bot máy chủ giữ null
    // (đánh mù như nhánh x==null cũ). Ghi rõ: tọa độ này TĨNH, không phải vị trí sống.
    if (bx == null && Number.isFinite(+b.x) && Number.isFinite(+b.y)) { bx = +b.x; by = +b.y; }
    ds2.push({ d: bx == null ? 1e9 : Math.hypot(bx - bot.x, (by - bot.y) * 2), id: b.id, x: bx, y: by, binh: !!b.bac, vtSong: song });
  }
  ds2.sort((a, b) => a.d - b.d);
  // Pha 1 (não): như nhánh người — scorer chỉ xếp hạng trong số đã qua cổng cứng.
  const quaCong2 = ds2.filter((c) => !tkBiCam(bot, "b" + c.id) && (dem.get(phe + "|b" + c.id) || 0) < 3);
  const chon2 = (naoDuocChay() ? NAO().chonMuc(quaCong2, bot) : quaCong2[0]) || ds2.find((c) => !tkBiCam(bot, "b" + c.id));
  if (chon2) return datMucTk(bot, phe, { loai: "bot", key: "b" + chon2.id, id: chon2.id, x: chon2.x, y: chon2.y, binh: chon2.binh, vtSong: chon2.vtSong });
  return null;
}
function diemDoanh(bot, D, phe) {
  // Điểm tản ở doanh địch: doanh không di chuyển nên chốt 1 lần cho cả trận, khỏi tính lại mỗi nhịp.
  const hd = bot.hd;
  if (!hd.tkDoanh) { const tr = D.trai[1 - phe]; const p = diemTan(bot, tr[0], tr[1], phe, "doanh"); hd.tkDoanh = { sx: p[0], sy: p[1] }; }
  return hd.tkDoanh;
}
// Điểm tản quanh neo của đội (chỉ huy tổ đội): cache theo khoa lệnh, kẹp ô đi được qua diemTan sẵn có (không viết lại kiểm tra tường).
function neoTam(bot, neoL, phe) {
  const hd = bot.hd;
  if (!hd.tkNeo || hd.tkNeo.khoa !== neoL.khoa) {
    // Đội giữ cổng cánh (giuTan): neo đã là điểm riêng trên hàng thủ — chỉ
    // tản nhẹ quanh điểm đó, không vẽ vòng lớn 120–179 như neo chung.
    const p = diemTan(bot, neoL.neo[0], neoL.neo[1], phe, "neo" + neoL.khoa, neoL.giuTan ? 48 : 0);
    hd.tkNeo = p ? { khoa: neoL.khoa, sx: p[0], sy: p[1] } : { khoa: neoL.khoa, sx: neoL.neo[0], sy: neoL.neo[1] };
  }
  return hd.tkNeo;
}
function veNeo(bot, D, phe, neoL) { return neoL ? neoTam(bot, neoL, phe) : diemDoanh(bot, D, phe); }
function hdTkTick(bot) {
  const D = TK()._thu.D;
  if (!D || D.ket) return ketThucHd(bot, "trận xong");
  const m = TK().botNguoi(bot.cfg.acct);
  if (!m) return ketThucHd(bot, "không còn trong phòng");
  if (D.loai === "tran" && !D.batDau) { // pha chờ (vào sớm — Huy lệnh 22:03 27/11/2026): đứng yên tại chỗ đứng riêng, không đi lại, không chạy sang doanh địch
    const cd = tkChoDung(bot, m.phe, D);
    if (Math.hypot(cd[0] - bot.x, cd[1] - bot.y) > 30) dichChuyen(bot, D.bai, cd[0], cd[1]); // lệch chỗ (hồi sinh/lạc) -> về chỗ 1 lần, không đi bộ
    bot.act = "stand";
    return;
  }
  if ((m.hp | 0) <= 0) { // chờ hồi sinh ở hậu doanh
    if (Date.now() >= (m.hoiLuc || 0)) { TK().botHoiSinh(bot.cfg.acct); const tr = D.trai[m.phe]; dichChuyen(bot, D.bai, tr[0], tr[1]); }
    bot.hd.tkMuc = null; bot.hd.mucTk = null; bot.hd.tkDoanh = null; bot.hd.tkKet = 0; // chết thì bỏ mục tiêu/điểm tản cũ, hồi sinh chọn lại
    bot.act = "stand"; return;
  }
  const phe = m.phe; // dmg tính lười (donHoatDong trừ nội lực): chỉ tính khi sắp ra đòn thật, khỏi đốt nội lực ở nhịp áp sát
  if ((D.batDau || D.loai === "thu") && tkBayRa(bot, D, phe)) return; // còn ở hậu doanh: ra cổng bẫy trước, chưa đánh (sửa bẫy cổng 28/11/2026; bãi thử cũng cần — cổng doanh khép kín trên lưới va chạm)
  if ((D.batDau || D.loai === "thu") && tkBayVe(bot, D, phe)) return; // lệnh về giữ hậu doanh: giẫm bẫy về thì về nhà (sửa bẫy về 28/11/2026)
  // Chỉ huy tổ đội (chi-huy-tk.js): lệnh theo đội — neo + bán kính giao chiến; đội đổi lệnh thì giãn xuất phát 0–2 nhịp, khỏi ùa đi cùng lúc.
  let neoL = null;
  try { neoL = CH().lenCho(bot.cfg.acct, D, phe); } catch { neoL = null; }
  if (neoL) {
    if (bot.hd.tkKhoa !== neoL.khoa) { bot.hd.tkKhoa = neoL.khoa; bot.hd.tkChoLenh = tickN + (tkHash(bot.cfg.acct) % 3); }
    if (tickN < (bot.hd.tkChoLenh || 0)) { bot.act = "stand"; return; }
  }
  // Mục tiêu dính: giữ tới khi chết/mất/xa quá ngưỡng mới chọn lại (sửa chạy loạn 27/11/2026).
  let tm = mucTkHien(bot, D, phe) || chonMucTk(bot, D, phe, neoL);
  const peek = _gnPeekTk(bot); // QĐ-2 T1: MỘT peek mỗi nhịp — mọi cổng dưới dùng chung, không quét lại
  if (neoL && neoL.cheDo !== "cong" && neoL.cheDo !== "ungCuu" && tm && tm.x != null && Math.hypot(tm.x - neoL.neo[0], (tm.y - neoL.neo[1]) * 2) > neoL.bk && Math.hypot(tm.x - bot.x, (tm.y - bot.y) * 2) > peek.cong) { // mục tiêu ngoài khu vực đội GIỮ/RÚT và ngoài tầm chiêu: bỏ, về neo; đã trong tầm thì veto thua, khỏi bỏ mục tiêu giữa lúc đang đánh (đợt A; QĐ-2 T1: cổng theo tầng từ peek duy nhất của nhịp)
    bot.hd.tkMuc = null; bot.hd.mucTk = null; bot.hd.tkKet = 0; tm = null; // B2-2: bỏ mục tiêu thì reset đếm kẹt
  }
  if (!tm) { // không còn mục tiêu: về neo đội (có chỉ huy) hoặc tiến về doanh địch (không chỉ huy), tới điểm tản thì đứng chờ
    bot.hd.mucTk = null; bot.hd.tkKet = 0; // B2-2: không mục tiêu thì không còn kẹt tồn đọng
    const c = veNeo(bot, D, phe, neoL);
    const toi0 = _gnBuocToiTanTk(bot, c.sx, c.sy);
    if (toi0 === "ket") { // B2-1: kẹt đường về neo thì thử 1 bước BFS, không đứng chết
      const step = tkBfsBuoc(bot, D, phe, c.sx, c.sy);
      if (step) { buocToi(bot, step[0], step[1], 200); bot.act = bot.buocKet ? "stand" : "run"; }
      else bot.act = "stand";
    } else bot.act = toi0 ? "stand" : "run";
    return;
  }
  // Pha 1 (não): rút lui thận trọng khi máu thấp — sau lệnh chỉ huy (neo GIỮ/RÚT thắng
  // não), trước mọi nhánh đánh. Chỉ đổi hành động của bot này; cổng chung dưới không đổi.
  // Về neo đội / doanh địch bằng đúng đường về neo của nhánh không-mục-tiêu (kẹt thì BFS).
  if (naoDuocChay() && (!neoL || neoL.cheDo === "cong" || neoL.cheDo === "ungCuu")) {
    const hpFrac = m.hpMax > 0 ? m.hp / m.hpMax : 1;
    if (NAO().danhGiaRut(bot, hpFrac, neoL).rut) {
      const c = veNeo(bot, D, phe, neoL);
      const toiR = _gnBuocToiTanTk(bot, c.sx, c.sy);
      if (toiR === "ket") {
        const step = tkBfsBuoc(bot, D, phe, c.sx, c.sy);
        if (step) { buocToi(bot, step[0], step[1], 200); bot.act = bot.buocKet ? "stand" : "run"; }
        else bot.act = "stand";
      } else bot.act = toiR ? "stand" : "run";
      return;
    }
  }
  if (tm.nguoi) {
    const d = Math.hypot(tm.x - bot.x, (tm.y - bot.y) * 2);
    if (d > peek.cong) { // S1 + QĐ-2 T1: cổng theo tầng từ peek duy nhất của nhịp (thay cổng 400 riêng nhánh người)
      // SỬA 26/11/2026 (bot Tống Kim không đánh nhau): còn người địch sống thì áp sát đúng người đó, không rẽ sang quân.
      // Kẹt tường xử lý như nhánh cuối (sửa 28/11/2026): đếm nhịp, tính lại điểm tản, bỏ mục tiêu — khỏi đứng chết vĩnh viễn.
      const toi = _gnBuocToiTanTk(bot, tm.sx, tm.sy);
      if (toi === "ket") {
        const k = (bot.hd.tkKet | 0) + 1; bot.hd.tkKet = k;
        let diDuoc = false;
        if (k >= 3) { // B2-1: kẹt 3 nhịp thì thử 1 bước BFS tới điểm tản; đi được thì hết kẹt
          const step = tkBfsBuoc(bot, D, phe, tm.sx != null ? tm.sx : tm.x, tm.sy != null ? tm.sy : tm.y);
          if (step) { buocToi(bot, step[0], step[1], 200); if (!bot.buocKet) { bot.hd.tkKet = 0; bot.act = "run"; diDuoc = true; } }
        }
        if (!diDuoc) {
          bot.act = "stand";
          if (k % 3 === 0) tm.ax = null;
          if (k >= 10) { // B2-2 + B2-3: bỏ mục tiêu, reset kẹt, cấm chọn lại mục tiêu này 2 nhịp
            bot.hd.tkMuc = null; bot.hd.mucTk = null; bot.hd.tkKet = 0;
            bot.hd.tkCam = { key: tm.key, den: tickN + 2 }; TK_THONG_KE.camBo++;
          }
        }
      } else {
        bot.hd.tkKet = 0;
        bot.act = toi ? "stand" : "run";
      }
      return;
    }
  }
  if (tm.x == null) { // S1+S2: không tọa độ sống thì về neo đội / tiến về doanh địch rồi CHỜ — không tính đòn
    bot.hd.tkKet = 0;
    const c = veNeo(bot, D, phe, neoL);
    const toiN = _gnBuocToiTanTk(bot, c.sx, c.sy);
    if (toiN === "ket") { // kẹt đường về neo: thử 1 bước BFS như nhánh không mục tiêu, không đứng chết
      const step = tkBfsBuoc(bot, D, phe, c.sx, c.sy);
      if (step) { buocToi(bot, step[0], step[1], 200); bot.act = bot.buocKet ? "stand" : "run"; }
      else bot.act = "stand";
    } else bot.act = toiN ? "stand" : "run";
    return;
  }
  const toi = _gnBuocToiTanTk(bot, tm.sx, tm.sy);
  if (toi === "ket") { // S1: kẹt tường thì thử 1 bước BFS như nhánh người — đi được thì chạy tiếp, không đánh nhịp này
    const k = (bot.hd.tkKet | 0) + 1; bot.hd.tkKet = k;
    let diDuoc = false;
    const step = tkBfsBuoc(bot, D, phe, tm.sx != null ? tm.sx : tm.x, tm.sy != null ? tm.sy : tm.y);
    if (step) { buocToi(bot, step[0], step[1], 200); if (!bot.buocKet) { bot.hd.tkKet = 0; diDuoc = true; } }
    if (diDuoc) { bot.act = "run"; return; }
    if (k % 3 === 0) tm.ax = null; // mỗi 3 nhịp kẹt: tính lại điểm tản ở nhịp sau
    if (k >= 10) { // B2-2 + B2-3: kẹt 10 nhịp: bỏ mục tiêu, chọn lại, cấm chọn lại mục tiêu này 2 nhịp
      bot.hd.tkMuc = null; bot.hd.mucTk = null; bot.hd.tkKet = 0;
      bot.hd.tkCam = { key: tm.key, den: tickN + 2 }; TK_THONG_KE.camBo++;
      bot.act = "stand"; return;
    }
    bot.act = "stand"; // kẹt nhưng chưa bỏ: cổng chung dưới quyết có đánh không (chỉ khi trong tầm)
  } else {
    bot.hd.tkKet = 0;
    bot.act = toi ? "attack" : "run"; // tạm — cổng chung dưới chốt lại trước khi tính đòn
  }
  // ----- CỔNG CHUNG S1+S2 (đợt A): sau bước di chuyển, đo tới tm.x/tm.y thật -----
  if ((tm.loai === "bot" || tm.loai === "soai") && !tm.vtSong) { // S2: tọa độ điểm nhà tĩnh — tới nơi rồi CHỜ, không tính đòn
    bot.act = (toi === true || toi === "ket") ? "stand" : "run";
    return;
  }
  const tam = peek.cong; // QĐ-2 T1: cổng theo tầng từ peek duy nhất của nhịp (tamThat + dung sai tầng)
  const dTam = (tm.x == null || tm.y == null) ? 1e9 : Math.hypot(tm.x - bot.x, (tm.y - bot.y) * 2);
  if (dTam > tam) { // S1: ngoài tầm thì chỉ di chuyển, không tính đòn
    bot.act = "run";
    if (toi === true) tm.ax = null; // đã tới điểm tản mà vẫn ngoài tầm: tính lại điểm tản nhịp sau
    return;
  }
  if (!_gnChoPhepDanhTk(bot)) { bot.act = "stand"; return; } // chieu horse===1 thi xuong ngua truoc, horse===2 thi len ngua truoc
  bot.act = "attack";
  const skDung = peek.id ? { id: peek.id, lv: peek.lv } : null; // QĐ-2 T1: dùng lại peek của nhịp (đọc trước donHoatDong — nó tiến vongChieu — nên không quét lại), để phát chieuBot đúng chiêu
  const dmg = donHoatDong(bot);
  if (dmg <= 0) { bot.act = "stand"; return; } // S4: không đòn thật thì không giữ tư thế đánh
  // S3-nối (TONG-HOP §4#2): đòn thật vừa tính mới phát tin mỹ phẩm chieuBot — máy chủ chưa từng phát cho đòn TK.
  // Chống spam 900ms + VL_NPC_CHOI_CHIEUBOT=0 giữ trong baoChieuBot. Tuyệt đối không gửi tkc/"chieu" giả.
  try { if (skDung) baoChieuBot(bot, { x: tm.x, y: tm.y }, { id: skDung.id, lv: skDung.lv, sat: dmg }); } catch {}
  if (tm.nguoi) TK().botBiDanh(tm.tk, bot.cfg.acct, dmg);
  else TK().botDanh(bot.cfg.acct, [[tm.id, dmg]]);
}

// ----- Phong Hỏa Liên Thành: 40 bot, đánh quân Tống (phe falsy) -----
function hdPhVao(bot) {
  const L = PH().lich();
  if (!L || !L.mo || Date.now() >= (L.kc || 0)) return false;
  if (bot.hdNgay.ph === String(L.u)) return false;
  // MIỄN TRỪ (Huy 03/12/2026): bỏ cổng cấp 90 + phí 1M phía bot; phong-hoa.js
  // lam() cũng đã miễn cấp/phí cho bot.
  dichChuyen(bot, 37, bot.cfg.stalls[0][0], bot.cfg.stalls[0][1]);
  let r;
  try { r = PH().lam(bot.h, { viec: "vao" }, bot.cfg.acct); } catch (e) { log(`Phong Hỏa báo danh lỗi (${bot.h.name}):`, e.message); return false; }
  if (!r || !r.vao) return false;
  dichChuyen(bot, r.vao.zone, r.vao.at ? r.vao.at[0] : 0, r.vao.at ? r.vao.at[1] : 0);
  PH().botVao(bot.cfg.acct);
  bot.hdNgay.ph = String(L.u);
  batDauHd(bot, "ph", { dem: 0 });
  return true;
}
function hdPhTick(bot) {
  const D = PH()._thu.D;
  if (!D || D.ket) { try { PH().nhanThuong(bot.h, bot.cfg.acct, bot.key, false); } catch {} return ketThucHd(bot, "trận xong"); }
  bot.hd.dem = (bot.hd.dem | 0) + 1;
  if (bot.hd.dem % 10 === 0) { try { PH().nhanThuong(bot.h, bot.cfg.acct, bot.key, false); } catch {} }
  let gan = 1e12, muc = null;
  for (const e of D.q.values()) {
    if (e.phe || e.mau <= 0) continue;
    const d = Math.hypot(e.x - bot.x, (e.y - bot.y) * 2);
    if (d < gan) { gan = d; muc = e; }
  }
  if (!muc) { bot.act = "stand"; return; }
  _gnApSatVaDanh(bot, muc.x, muc.y, "ph:" + muc.uid, (dmg) => { try { PH().danh(bot.cfg.acct, PH().BAI, { s: ++bot.hdSeq, d: [[muc.uid, dmg]] }); } catch {} });
}

// ----- Boss Hoàng Kim: xoay 20 suất/phiên cho bot CẦN dấu chuyển sinh -----
// Trần 20 bot/phiên giữ nguyên như cũ (bot.idx < 20) — chỉ đổi NGƯỜI được chọn: ưu tiên bot đang ở
// bước 3 (cần dấu Boss), ít dấu nhất trước; còn suất thì bot khác. Xếp hạng tính lại khi đổi phiên
// hoặc mỗi 60 giây (dấu chỉ đổi khi boss chết nên hạng ổn định trong phiên). Không tăng quân đánh
// boss, không đụng cân bằng boss — chỉ chia đều suất cho dàn bot cùng làm nhiệm vụ vòng 10.
const BTG_TOI_DA = 20;
let btgChon = { u: null, at: 0, ds: [] };
function duocDanhBtg(bot) {
  let u = null;
  try { const tt = BTG().trangThai(bot.cfg.acct); u = tt ? String(tt.u) : null; } catch {}
  const t = Date.now();
  if (btgChon.u !== u || t - btgChon.at > 60000) {
    // Phân cụm (Huy lệnh 16:41 29/11/2026): suất Boss chỉ xét trong pool được
    // vào Boss — cụm sanboss + bot đang ở bước 3 chuyển sinh (cần dấu, mọi cụm).
    // Không lọc thì top-20 theo idx toàn là cụm khác, cổng cụm chặn ngược lại
    // thành ra không bot nào vào Boss. Cụm TẮT thì pool = tất cả như cũ.
    const ung = [...bots].filter((b) => {
      if (XOAY.bat) return true; // xoay tua: pool = cả dàn, xếp hạng theo nhu cầu + xoay theo ngày (THIET-KE.md §4.4)
      if (!CUM.ban) return true;
      const D = b.h && b.h.cs;
      if (D && typeof D === "object" && D.buoc === 3) return true;
      return cumVai(b).vai === "sanboss";
    });
    const ns = xoayNgaySo();
    const xep = ung.map((b) => {
      const D = b.h && b.h.cs;
      return { b, uu: D && D.buoc === 3 ? 0 : 1, dau: (D && D.dau) | 0, idx: b.idx, xoay: (b.idx + ns * XOAY.buocXoay) % Math.max(1, bots.length) };
    }).sort((a, c) => (a.uu - c.uu) || (a.dau - c.dau) || ((XOAY.bat ? a.xoay - c.xoay : a.idx - c.idx)));
    btgChon = { u, at: t, ds: xep.slice(0, BTG_TOI_DA).map((x) => x.b) };
  }
  return btgChon.ds.includes(bot);
}

// ----- Boss Hoàng Kim: 20 bot -----
function hdBtgVao(bot) {
  if (!BTG().dangCo()) return false;
  const tt = BTG().trangThai(bot.cfg.acct);
  if (!tt || tt.ket) return false;
  if (bot.hdNgay.btg === String(tt.u)) return false;
  bot.hdNgay.btg = String(tt.u);
  dichChuyen(bot, tt.bai, tt.x, tt.y);
  batDauHd(bot, "btg", { u: tt.u, dem: 0 });
  return true;
}
function hdBtgTick(bot) {
  const tt = BTG().trangThai(bot.cfg.acct);
  if (!tt || tt.ket || !BTG().dangCo()) { try { BTG().nhanThuong(bot.h, bot.cfg.acct); } catch {} return ketThucHd(bot, "boss xong"); }
  bot.hd.dem = (bot.hd.dem | 0) + 1;
  if (bot.hd.dem % 20 === 0) { try { BTG().nhanThuong(bot.h, bot.cfg.acct); } catch {} }
  if (bot.zone !== tt.bai) dichChuyen(bot, tt.bai, tt.x, tt.y);
  _gnApSatVaDanh(bot, tt.x, tt.y, "btg:" + tt.u, (dmg) => { try { BTG().danh(bot.cfg.acct, tt.u, dmg); } catch {} });
}

// ----- Nhường sân boss (Huy duyệt 01:24 27/11/2026, cách 2): có người thật còn sống trong tầm quanh
// Nhím/Sát thủ thì bot không đánh con đó; người rời/chết thì đánh lại. Chặn theo KHOẢNG CÁCH + còn sống
// (hp > 0, đúng luật cổng của san-nhim.js), KHÔNG chặn theo "có người trong bãi" (tránh AFK đóng băng bot).
// Hiện diện lấy 1 lần/giây qua TG.dsDangChoi (có sẵn), gom theo bãi, cả bầy dùng chung — không quét mỗi tick.
const NHUONG_TAM = Math.max(1, +CO.doc("VL_NPC_CHOI_NHUONG_TAM") || 1200); // cùng CF.gan của Săn Nhím
const NHUONG_CACHE_MS = 1000;
const BOT_ACCT = new Set((CFG.bots || []).map((b) => b.acct)); // tài khoản bot — loại khỏi "người thật"
let nhuongCache = { at: 0, theoBai: new Map() }; // zone -> [[x, y], ...] (chỉ người thật còn sống)
function nguoiThatGan(bai, x, y) {
  const t = Date.now();
  if (t - nhuongCache.at > NHUONG_CACHE_MS) {
    const theoBai = new Map();
    try {
      for (const p of TG.dsDangChoi()) {
        if (BOT_ACCT.has(p.tk) || !(p.hp > 0)) continue;
        const L = theoBai.get(p.zone) || [];
        L.push([p.x, p.y]);
        theoBai.set(p.zone, L);
      }
    } catch {}
    nhuongCache = { at: t, theoBai };
  }
  const L = nhuongCache.theoBai.get(+bai);
  if (!L) return false;
  for (const [px, py] of L) if (Math.hypot(px - x, py - y) <= NHUONG_TAM) return true;
  return false;
}

// ----- Săn Nhím: 30 bot, tối đa 10 con/ngày -----
function hdSnVao(bot) {
  if (!SN().dangCo()) return false;
  // MIỄN TRỪ (Huy 03/12/2026): bỏ giới hạn 10 con/ngày — bot săn hết đợt.
  const tt = SN().trangThai(bot.cfg.acct);
  if (!tt || !tt.ds || !tt.ds.some((n) => !n[8] && n[5] > 0)) return false;
  batDauHd(bot, "sn", {});
  return true;
}
function hdSnTick(bot) {
  const tt = SN().trangThai(bot.cfg.acct);
  if (!tt || !tt.ds || !tt.ds.some((n) => !n[8] && n[5] > 0)) { try { SN().nhanThuong(bot.h); } catch {} return ketThucHd(bot, "hết đợt"); }
  if (!tt || !tt.ds || !tt.ds.some((n) => !n[8] && n[5] > 0)) { try { SN().nhanThuong(bot.h); } catch {} return ketThucHd(bot, "hết đợt"); }
  // MIỄN TRỪ (Huy 03/12/2026): bỏ dừng ở 10 con/ngày — săn tới hết đợt.
  let gan = 1e12, muc = null;
  for (const n of tt.ds) {
    if (n[8] || n[5] <= 0) continue;
    if (nguoiThatGan(n[1], n[2], n[3])) continue; // nhường sân: có người thật gần con này thì không tranh
    const d = (n[1] === bot.zone ? Math.hypot(n[2] - bot.x, (n[3] - bot.y) * 2) : 1e6 + Math.abs(n[1] - bot.zone));
    if (d < gan) { gan = d; muc = n; }
  }
  if (!muc) { bot.act = "stand"; bot.stats.nhuong = (bot.stats.nhuong | 0) + 1; return; } // mọi con đều có người gần: đứng chờ, không rời hoạt động
  if (bot.zone !== muc[1]) dichChuyen(bot, muc[1], muc[2], muc[3]);
  _gnApSatVaDanh(bot, muc[2], muc[3], "sn:" + muc[0], (dmg) => { try { SN().danh(bot.cfg.acct, muc[0], dmg); } catch {} });
}

// ----- Rương Thần Bí: 10 bot -----
function hdRtbVao(bot) {
  // MIỄN TRỪ (Huy 03/12/2026): bỏ cổng cấp mở rương phía bot.
  const ds = RTB().dong();
  if (!ds.length) return false;
  const r = ds[0];
  dichChuyen(bot, r[1], r[2], r[3]);
  batDauHd(bot, "rtb", { id: r[0], bai: r[1], x: r[2], y: r[3] });
  return true;
}
function hdRtbTick(bot) {
  const ds = RTB().dong(), r = ds.find((x) => x[0] === bot.hd.id);
  if (!r) return ketThucHd(bot, "rương đã mất");
  if (bot.zone !== r[1]) dichChuyen(bot, r[1], r[2], r[3]);
  const toi = buocToi(bot, r[2], r[3], 200);
  bot.act = toi ? "attack" : "run";
  if (!toi) return;
  if (!_gnSanSang(bot, "rtb:" + bot.hd.id, r[2], r[3], 70, 700, 2300, true)) { bot.act = "stand"; return; } // dung, quay mat, xuong ngua, cho roi moi mo
  try { RTB().mo(bot.cfg.acct, bot.h, r[0]); bot.stats.ruong = (bot.stats.ruong | 0) + 1; }
  catch (e) { log(`mở rương lỗi (${bot.h.name}):`, e.message); }
  return ketThucHd(bot, "đã mở rương");
}

// ----- Phong Lăng Độ: 20 bot/chuyến, vé Kỳ Trân Các 5 Xu -----
function hdPldVao(bot) {
  let L;
  try { L = PLD().lich(); } catch { return false; }
  if (!L || L.nghi) return false;
  const t = L.t | 0, baoDanh = (PLD().CF && PLD().CF.baoDanh) || 10;
  if (t < 0 || t >= baoDanh) return false; // chỉ lên thuyền trong 10 phút báo danh đầu giờ chẵn
  const key = `${L.chuyen}|${bot.idx % 3}`;
  if (bot.hdNgay.pld === key) return false;
  const CF = PLD().CF, veKey = CF.lenhBai;
  dichChuyen(bot, 37, bot.cfg.stalls[0][0], bot.cfg.stalls[0][1]); // mua vé ở thành
  _gnXuongNguaNgay(bot); // o thanh mua ve thi xuong ngua (quy uoc the hien)
  if (!_gnChoKhoa(bot, "pld-mua", 700, 2300)) return false; // cho 1 nhip roi moi mua ve (mua + len thuyen giu lien nhau nhu 1 giao dich)
  let ve = bot.h.bag.find((o) => o.k === veKey && (o.n || 1) <= 1);
  if (!ve) {
    try { DO.lam(bot.h, { act: "muaKtc", k: veKey, n: 1 }, bot.key, bot.fakeTk); } catch (e) { log(`mua vé PLĐ lỗi (${bot.h.name}):`, e.message); return false; }
    ve = bot.h.bag.find((o) => o.k === veKey && (o.n || 1) <= 1);
    if (!ve) return false;
  }
  const ben = (bot.idx % 3) + 1, NAM = PLD().NAM;
  dichChuyen(bot, NAM, bot.x, bot.y);
  let r;
  try { r = PLD().lam(bot.h, { viec: "lenhBai", ben, u: [ve.u] }, bot.cfg.acct, 0); } catch (e) { log(`lên thuyền lỗi (${bot.h.name}):`, e.message); return false; }
  if (!r || !r.di) return false;
  bot.hdNgay.pld = key;
  dichChuyen(bot, r.di.z, r.di.at ? r.di.at[0] : bot.x, r.di.at ? r.di.at[1] : bot.y);
  batDauHd(bot, "pld", { ben, gd: "thuyen" });
  return true;
}
function hdPldTick(bot) {
  const P = bot.h.pld;
  // Sau cập bờ, h.pld = {bac:1} không còn `chuyen` — vẫn ở pha bờ Bắc, phải đi veNam, không được thoát.
  if (!P || (!P.chuyen && !P.bac)) return ketThucHd(bot, "không còn trên thuyền");
  let L;
  try { L = PLD().lam(bot.h, { viec: "lich" }, bot.cfg.acct, 0); } catch { return ketThucHd(bot, "không đọc được lịch thuyền"); }
  const t = L && L.lich ? L.lich.t : 99, capBo = (PLD().CF && PLD().CF.capBo) || 39;
  if (bot.hd.gd === "thuyen") {
    if (t >= capBo) {
      let r;
      try { r = PLD().lam(bot.h, { viec: "cap" }, bot.cfg.acct, 0); } catch { return ketThucHd(bot, "cập bờ lỗi"); }
      if (r && r.di) dichChuyen(bot, r.di.z, r.di.at ? r.di.at[0] : bot.x, r.di.at ? r.di.at[1] : bot.y);
      bot.hd.gd = "bac"; bot.hd.bacDen = Date.now() + 3000;
      return;
    }
    const mz = mobCuaBai(bot.zone);
    if (mz) gietTaiBai(bot, bot.zone, mz.mob, mz.lv, 0, 0);
    bot.act = "attack";
    return;
  }
  if (Date.now() < (bot.hd.bacDen || 0)) { bot.act = "stand"; return; }
  try { const r = PLD().lam(bot.h, { viec: "veNam", ben: bot.hd.ben }, bot.cfg.acct, 0); if (r && r.di) dichChuyen(bot, r.di.z, r.di.at ? r.di.at[0] : bot.x, r.di.at ? r.di.at[1] : bot.y); } catch {}
  return ketThucHd(bot, "đi thuyền xong");
}

// ----- Boss Sát thủ: toàn bộ bot, tối đa 8 boss/ngày, gộp giản sau khi xong -----
function hdSatVao(bot) {
  if (bot.hdNgay.sat === ngayVN()) return false;
  if (Date.now() < (bot.hdNghi.sat || 0)) return false;
  try { TLAM().lam(bot.h, { viec: "mo", loai: "st" }, bot.cfg.acct); }
  catch (e) { log(`mở khóa Sát thủ lỗi (${bot.h.name}):`, e.message); bot.hdNghi.sat = Date.now() + 10 * 60 * 1000; return false; }
  batDauHd(bot, "sat", { dem: 0, dem0: (bot.h.satThu && bot.h.satThu.dem) | 0 });
  if (XOAY.bat) bot.xoaySatDangChay = true; // chuỗi Sát thủ đang chạy (kể cả lúc nghỉ giữa boss) — được làm nốt tới cắt cứng 21:50
  return true;
}
function hdSatTick(bot) {
  bot.hd.dem = (bot.hd.dem | 0) + 1;
  if (bot.hd.dem > 900) { hdSatGop(bot); return ketThucHd(bot, "quá giờ"); }
  const demHien = (bot.h.satThu && bot.h.satThu.dem) | 0;
  if (bot.hd.dem0 != null && demHien > bot.hd.dem0) { bot.hdNghi.sat = Date.now() + (XOAY.bat && bot.xoayBatKip ? SAT_NGHI_MS / 2 : SAT_NGHI_MS); return ketThucHd(bot, "xong 1 boss — về train"); }
  if (!_gnChoKhoa(bot, "sat-buoc", 500, 1600)) { bot.act = "stand"; return; } // 1 buoc/nhip co cho, khong goi buocTu lien tuc
  let r;
  try { r = SAT().buocTu(bot.h); } catch (e) { log(`Sát thủ lỗi (${bot.h.name}):`, e.message); return ketThucHd(bot, "lỗi buocTu"); }
  if (!r) return ketThucHd(bot, "không có bước");
  if (r.tiep === "het" || r.tiep === "dung") { hdSatGop(bot); bot.hdNgay.sat = ngayVN(); bot.xoaySatDangChay = false; return ketThucHd(bot, r.tiep === "het" ? "đủ 8 boss" : `dừng: ${r.ly || ""}`); }
  if (r.tiep !== "danh" || !r.boss) return;
  const B = r.boss, S = SAT().ST.boss[B.id] || {};
  const bai = B.bai;
  if (bot.zone !== bai) { dichChuyen(bot, bai, B.x, B.y); if (QCH().bat(bai)) QCH().botVao(bot.cfg.acct, bai); return; }
  if (QCH().bat(bai)) {
    QCH().botVao(bot.cfg.acct, bai); // đăng ký mỗi nhịp: bot train sẵn ở đúng bãi thì nhánh "vừa tới" không chạy, không có hiện diện thì boss không sinh
    try { QCH().nvSat(bot.cfg.acct, B.id); } catch {}
    const ds = QCH().ds(bai).filter((m) => m[8] === B.id && m[4] > 0);
    if (!ds.length) { bot.act = "stand"; return; }
    const m = ds[0];
    if (nguoiThatGan(bai, m[6], m[7])) { bot.act = "stand"; bot.stats.nhuong = (bot.stats.nhuong | 0) + 1; return; } // nhường sân: có người thật gần boss thì không đánh (đánh lại khi người rời/chết)
    _gnApSatVaDanh(bot, m[6], m[7], "sat:" + m[0], (dmg) => { try { QCH().danh(bot.cfg.acct, bai, { s: ++bot.hdSeq, d: [[m[0], dmg]] }); } catch {} });
    try { QCH().nhanThuong(bot.h, bot.cfg.acct, bot.key, false); } catch {}
    return;
  }
  const he = (bot.h.satThu && bot.h.satThu.he) | 0;
  const n = gietTaiBai(bot, bai, S.tpl || B.id, S.lv || 200, 3, he);
  bot.act = n ? "attack" : "stand";
}
function hdSatGop(bot) { // 5 Sát Thủ lệnh -> 1 giản (đúng luật gop, dùng lệnh của chính bot)
  try {
    const uids = bot.h.bag.filter((o) => { try { return (DO.NOI.BY.get(o.k) || {}).satThu === "lenh"; } catch { return false; } }).map((o) => o.u);
    if (uids.length) SAT().lam(bot.h, { viec: "gop", u: uids }, bot.cfg.acct);
  } catch (e) { log(`gộp giản lỗi (${bot.h.name}):`, e.message); }
}

// ----- Dã Tẩu: toàn bộ bot, theo đúng buocTu (không hủy dồn dập) -----
function hdDtVao(bot) {
  if (bot.hdNgay.dt === ngayVN()) return false;
  if (Date.now() < (bot.hdNghi.dt || 0)) return false;
  try { TLAM().lam(bot.h, { viec: "mo", loai: "dt" }, bot.cfg.acct); }
  catch (e) { log(`mở khóa Dã Tẩu lỗi (${bot.h.name}):`, e.message); bot.hdNghi.dt = Date.now() + 10 * 60 * 1000; return false; }
  batDauHd(bot, "dt", { dem: 0, choDen: 0 });
  return true;
}
function hdDtTick(bot) {
  bot.hd.dem = (bot.hd.dem | 0) + 1;
  if (bot.hd.dem > 900) { bot.hdNgay.dt = ngayVN(); return ketThucHd(bot, "quá giờ"); }
  if (Date.now() < (bot.hd.choDen || 0)) { bot.act = "stand"; return; }
  if ((bot.hd.dtCon | 0) > 0) { // dang giet 5 con cua buoc "danh": 1 con/nhip, khong burst 5 con/1 nhip
    const bai = bot.hd.dtBai || bot.cfg.zone, mz = mobCuaBai(bai);
    if (!mz) { bot.hd.dtCon = 0; return; }
    gietTaiBai(bot, bai, mz.mob, mz.lv, 0, 0);
    bot.hd.dtCon -= 1; bot.act = "attack"; return;
  }
  if (!_gnChoKhoa(bot, "dt-buoc", 500, 1600)) { bot.act = "stand"; return; } // 1 buoc/nhip co cho
  {
    let r;
    try { r = DT().buocTu(bot.h, { thuong: "kn", giuHuy: 2, gian: 0, huy: "dung", bot: 1 }); } catch (e) { log(`Dã Tẩu lỗi (${bot.h.name}):`, e.message); return ketThucHd(bot, "lỗi buocTu"); }
    if (!r) return ketThucHd(bot, "không có bước");
    if (r.tiep === "het" || r.tiep === "dung" || r.tiep === "tui") { bot.hdNgay.dt = ngayVN(); return ketThucHd(bot, `${r.tiep}${r.ly ? ": " + r.ly : ""}`); }
    if (r.tiep === "cho") { bot.hd.choDen = Date.now() + ((r.giay | 0) || 60) * 1000; return; }
    if (r.tiep === "danh") {
      const bai = r.bai || bot.cfg.zone;
      if (bot.zone !== bai) { const mz = mobCuaBai(bai); const tam = tamBai(bai, bot.idx); dichChuyen(bot, bai, tam ? tam[0] : bot.cfg.cx, tam ? tam[1] : bot.cfg.cy); if (!mz) return; }
      const mz = mobCuaBai(bai);
      if (!mz) return;
      bot.hd.dtBai = bai; bot.hd.dtCon = 5;
      gietTaiBai(bot, bai, mz.mob, mz.lv, 0, 0); bot.hd.dtCon -= 1;
      bot.act = "attack";
      return;
    }
    // "lai": buocTu đã tiến bước — nhịp sau gọi tiếp 1 bước (không gọi dồn 3 lần/nhịp như cũ)
  }
}

// ----- Võ Lâm Minh Chủ: giết + giao thư + hái (theo đúng MC.lam) -----
let MC_JSON = null;
function mcJson() {
  if (!MC_JSON) { try { MC_JSON = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets", "data", "minh-chu.json"), "utf8")); } catch { MC_JSON = {}; } }
  return MC_JSON;
}
function hdMcVao(bot) {
  // MIỄN TRỪ (Huy 03/12/2026): bỏ cổng cấp 120 phía bot; minh-chu.js lam()
  // cũng đã miễn cấp cho bot. Giữ cờ hdNgay (1 chuỗi/ngày) + nghỉ lỗi.
  if (bot.hdNgay.mc === ngayVN()) return false;
  if (Date.now() < (bot.hdNghi.mc || 0)) return false;
  const tt = MC().tomTat(bot.h);
  if (tt && tt.xong && tt.xong.giet && tt.xong.thu && tt.xong.hai) { bot.hdNgay.mc = ngayVN(); return false; }
  batDauHd(bot, "mc", { buoc: "giet", dem: 0 });
  return true;
}
function hdMcTick(bot) {
  bot.hd.dem = (bot.hd.dem | 0) + 1;
  if (bot.hd.dem > 900) { bot.hdNgay.mc = ngayVN(); return ketThucHd(bot, "quá giờ"); }
  if (bot.hd.buoc === "giet") {
    let G = bot.h && bot.h.mc && bot.h.mc.giet;
    if (!G) { if (!_gnChoKhoa(bot, "mc-nhanGiet", 700, 2300)) { bot.act = "stand"; return; } try { MC().lam(bot.h, { viec: "nhanGiet" }, bot.cfg.acct); } catch (e) { log(`Minh Chủ nhận giết lỗi (${bot.h.name}):`, e.message); bot.hd.buoc = "thu"; return; } G = bot.h && bot.h.mc && bot.h.mc.giet; if (!G) { bot.hd.buoc = "thu"; return; } }
    if (!G) { bot.hd.buoc = "thu"; return; }
    const bai = G.bai || G.zone, mob = G.mob || G.tpl || G.id || G.quai, can = G.can | 0, n = G.n | 0;
    if (!bai || !mob || !can) { bot.hd.buoc = "thu"; return; }
    if (n >= can) { if (!_gnChoKhoa(bot, "mc-xongGiet", 700, 2300)) { bot.act = "stand"; return; } try { MC().lam(bot.h, { viec: "xongGiet" }, bot.cfg.acct); } catch {} bot.hd.buoc = "thu"; return; }
    { const tam = tamBai(bai, bot.idx); if (bot.zone !== bai) dichChuyen(bot, bai, tam ? tam[0] : bot.cfg.cx, tam ? tam[1] : bot.cfg.cy); }
    const mz = mobCuaBai(bai);
    gietTaiBai(bot, bai, mob, (mz && mz.lv) || 200, 0, 0);
    bot.act = "attack";
    return;
  }
  if (bot.hd.buoc === "thu") {
    let T = bot.h && bot.h.mc && bot.h.mc.thu;
    if (!T) { if (!_gnChoKhoa(bot, "mc-nhanThu", 700, 2300)) { bot.act = "stand"; return; } try { MC().lam(bot.h, { viec: "nhanThu" }, bot.cfg.acct); } catch (e) { log(`Minh Chủ nhận thư lỗi (${bot.h.name}):`, e.message); bot.hd.buoc = "hai"; return; } T = bot.h && bot.h.mc && bot.h.mc.thu; if (!T) { bot.hd.buoc = "hai"; return; } }
    if (!T) { bot.hd.buoc = "hai"; return; }
    const nn = (mcJson().nguoiNhan || []).find((x) => x.ten === T.ai) || (mcJson().nguoiNhan || [])[0];
    if (!nn) { bot.hd.buoc = "hai"; return; }
    const bai = Array.isArray(nn.bai) ? nn.bai[0] : nn.bai;
    if (bot.zone !== bai) { dichChuyen(bot, bai, nn.x || 0, nn.y || 0); return; }
    buocToi(bot, nn.x || 0, nn.y || 0, 200);
    if (!_gnSanSang(bot, "thu:" + T.ai, nn.x || 0, nn.y || 0, 70, 700, 2300, true)) { bot.act = "stand"; return; } // dung sat nguoi nhan (ganNguoi <= 300), quay mat, xuong ngua, cho roi moi trao
    let ok = false;
    try { const r = MC().traoThu(bot.h, bot.cfg.acct, T.ai); ok = !!(r && r.tin && /trao/i.test(r.tin)); } catch {}
    if (!ok) {
      try { MC().lam(bot.h, { viec: "matThu" }, bot.cfg.acct); const r = MC().traoThu(bot.h, bot.cfg.acct, T.ai); ok = !!(r && r.tin && /trao/i.test(r.tin)); } catch {}
    }
    if (ok) { try { MC().lam(bot.h, { viec: "xongThu" }, bot.cfg.acct); } catch {} }
    else log(`Minh Chủ giao thư chưa được (${bot.h.name}, ai=${T.ai}) — bỏ bước này hôm nay`);
    bot.hd.buoc = "hai";
    return;
  }
  // hái: giết hộ vệ cụm cây rồi hái đủ số lượng
  let H = bot.h && bot.h.mc && bot.h.mc.hai;
  if (!H) { try { MC().lam(bot.h, { viec: "nhanHai" }, bot.cfg.acct); } catch (e) { log(`Minh Chủ nhận hái lỗi (${bot.h.name}):`, e.message); bot.hdNgay.mc = ngayVN(); return ketThucHd(bot, "không nhận hái được"); } H = bot.h && bot.h.mc && bot.h.mc.hai; }
  if (!H) { bot.hdNgay.mc = ngayVN(); return ketThucHd(bot, "không có nhiệm vụ hái"); }
  const cay = (mcJson().cay || []).find((c) => c.loai === H.loai && (c.bai === H.bai || (Array.isArray(c.bai) && c.bai.includes(H.bai)))) || (mcJson().cay || []).find((c) => c.loai === H.loai);
  if (!cay) { log(`Minh Chủ: không thấy cây loại ${H.loai} trong dữ liệu — bỏ hái`); bot.hdNgay.mc = ngayVN(); return ketThucHd(bot, "không có dữ liệu cây"); }
  const bai = Array.isArray(cay.bai) ? cay.bai[0] : (cay.bai || H.bai);
  if (bot.zone !== bai) { dichChuyen(bot, bai, cay.x || 0, cay.y || 0); return; }
  const co = (bot.h.bag || []).filter((o) => o.k === H.mon).reduce((s, o) => s + (o.n || 1), 0);
  if (co >= (H.can | 0)) { try { MC().lam(bot.h, { viec: "xongHai" }, bot.cfg.acct); } catch {} bot.hdNgay.mc = ngayVN(); return ketThucHd(bot, "xong Minh Chủ"); }
  let ve = [];
  try { const s = MC().veTT(bot.cfg.acct); ve = Array.isArray(s) ? s : (s && (s.s || s.ds)) || []; } catch {}
  // Hộ Vệ canh cây: veTT không trả mã cụm (hàng [u,bai,x,y,mau,...]) — lấy Hộ Vệ còn sống cùng bãi, đứng gần cây.
  const song = ve.filter((g) => { const gb = g[1] != null ? g[1] : g.bai; const gm = g[4] != null ? g[4] : g.mau; const gx = g[2] != null ? g[2] : g.x, gy = g[3] != null ? g[3] : g.y; return gb === bai && gm > 0 && Math.hypot(gx - (cay.x || 0), (gy - (cay.y || 0)) * 2) < 800; });
  if (song.length) {
    const g = song[0], gx = g[2] != null ? g[2] : g.x, gy = g[3] != null ? g[3] : g.y, uid = g[0] != null ? g[0] : g.u;
    _gnApSatVaDanh(bot, gx, gy, "mc-ve:" + uid, (dmg) => { try { MC().danhVe(bot.cfg.acct, uid, dmg); } catch {} });
    return;
  }
  if (!bot.hd.batLuc) { // chi cho truoc haiBat; cua cho 3 giay haiBat->hai o duoi phai chay tu do, khong duoc vu trang lai
    buocToi(bot, cay.x || 0, cay.y || 0, 200);
    if (!_gnSanSang(bot, "hai:" + cay.id, cay.x || 0, cay.y || 0, 70, 700, 2300, true)) { bot.act = "stand"; return; } // dung sat cay (kiemCay gan <= 250), quay mat, xuong ngua, cho roi moi haiBat
    try { const r = MC().lam(bot.h, { viec: "haiBat", cay: cay.id }, bot.cfg.acct); if (r) bot.hd.batLuc = Date.now(); } catch (e) { log(`hái bắt đầu lỗi (${bot.h.name}):`, e.message); } return; }
  if (Date.now() - bot.hd.batLuc >= 3000) {
    try { MC().lam(bot.h, { viec: "hai", cay: cay.id }, bot.cfg.acct); } catch (e) { log(`hái lỗi (${bot.h.name}):`, e.message); }
    bot.hd.batLuc = 0;
  }
}

// ----- Vượt Ải: đội 3 bot cùng bộ 3 (đội trưởng idx%3==0) -----
// ----- Tỷ võ trong thành (mobi-3011 mảnh 7, đợt 1) -----
// Bot được mời tỷ võ thì LUÔN ĐỒNG Ý — chỉ khi đang rảnh (luyen/cho/nghi, không
// làm hoạt động, không chết, không tập trung) + đang đứng trong vùng an toàn của
// thành (anBits, như máy chủ kiểm người chơi). Đồng ý rồi ĐỨNG YÊN (bot.tv) tới
// hết trận; bot đánh thật (Hướng A) là đợt 2. Móc như hdVaThanhVien thăm dò TD().
function tvNhanMoi(bot) {
  if (bot.tv || bot.mode === "hd" || bot.mode === "chet" || bot.mode === "tap" || bot.hd) return false;
  if (bot.mode !== "luyen" && bot.mode !== "cho" && bot.mode !== "nghi") return false;
  let c;
  try { c = TT().cua(bot.cfg.acct); } catch { return false; }
  if (!c || !c.moi || !c.moi.length) return false;
  const m = c.moi[0];
  try { if (!TT().trongThanh(bot.zone, bot.x, bot.y)) return false; } catch { return false; }
  try { TT().lam(bot.cfg.acct, { viec: "nhan", id: m.id }); } catch { return false; }
  // Sổ trận đợt 2: tài khoản đối thủ (để đòn npcHit khớp đúng cặp), điểm bắt đầu
  // (quay về nếu lỡ bước ra ngoài vùng an toàn), số sát thương đã gây trong trận.
  let doiThuTk = null;
  try { const cap = TT().capDauCua(bot.cfg.acct); doiThuTk = cap && cap.doiThu; } catch {}
  bot.tv = { doiThu: m.tu, doiThuTk, luc: Date.now(), daGay: 0, x0: bot.x, y0: bot.y };
  bot.mucTieu = null;
  log(`[TV2] ${bot.h.name} nhận tỷ võ với ${m.tu} — đợt 2: đánh như người thật`);
  return true;
}

// ----- Tỷ võ đợt 2: bot đánh như người thật (Huy lệnh 00:44 01/12/2026) -----
// Chiêu mạnh nhất + buff các kiểu + bơm máu/mana đầy đủ, qua đúng luật client:
// sát thương do tinhSatThuong tính như đòn đánh trả thường, gửi qua rơ-le tvt của
// ti-thi.js — không dùng npcDanh để khỏi nhân đôi + lách hạn mức trận. Bùa lợi của
// bot tính phía máy chủ (tinhChiSoCua nhận Map buffs) vì client bot không tự niệm.
function tvLog(bot, o) { try { log(`[TV2] ${bot.h.name} ${JSON.stringify(o)}`); } catch {} }
function tvDoiThuTk(bot) {
  if (!bot.tv) return null;
  if (bot.tv.doiThuTk) return bot.tv.doiThuTk;
  try { const cap = TT().capDauCua(bot.cfg.acct); if (cap) { bot.tv.doiThuTk = cap.doiThu; return cap.doiThu; } } catch {}
  return null;
}
// Sát thương kỳ vọng XÁC ĐỊNH của một chiêu lên mục tiêu trung tính (chỉ để XẾP HẠNG
// chiêu mạnh nhất; số thật vẫn do donChieu/tinhSatThuong tính): trung điểm mọi khoảng
// damage, bám sát từng thành phần của tinhSatThuong (vật lý, nguyên tố, nội công,
// hỗ trợ, độc, kỳ vọng chí mạng). Mục tiêu trung tính: kháng 0, khắc hệ 1, luôn trúng.
function uocSatThuong(C, id) {
  const { vocong } = napDuLieuBot();
  const g = gocSatThuong(C, id);
  if (!g) return 0;
  const lv = C.H.skills[id] | 0;
  if (lv <= 0) return 0;
  const s = g.s, A = vocong.lvAttrs(s, lv);
  const mid = (a) => { if (!a) return 0; return a.length >= 3 ? (a[0] + (a[2] ?? a[0])) / 2 : (a[0] + (a[1] ?? a[0])) / 2; };
  let v = 0;
  const cha = g.cha;
  const vlNoi = cha.phys || !(A.physicsenhance_p || A.physicsdamage_v) ? 0 : ((C.p.elemMagic && C.p.elemMagic.physics) || 0) + ((C.p.hoanMagic && C.p.hoanMagic.physics) || 0);
  if (A.physicsenhance_p || A.physicsdamage_v || vlNoi) {
    let ph = A.physicsenhance_p ? mid(C.p.dmg) * (1 + A.physicsenhance_p[0] / 100) : 0;
    if (A.physicsdamage_v) ph += mid(A.physicsdamage_v);
    ph += vlNoi;
    v += Math.max(0, ph);
  }
  for (const [t, lo, hi] of elemOf(C.p, cha, A)) v += Math.max(0, (Math.floor(lo) + Math.floor(hi)) / 2);
  const supPct = (C.sup && C.sup[id]) || 0;
  const nk = noiK(C.p, cha), kk = kyK(cha, C.H.facKey);
  v *= (1 + supPct / 100) * nk * kk;
  if (A.poisondamage_v) {
    const [v0, tm, every] = A.poisondamage_v;
    const add = (cha.phys ? (C.p.elem && C.p.elem.poison) || 0 : (C.p.elemMagic && C.p.elemMagic.poison) || 0) + (((cha.phys ? C.p.hoanElem : C.p.hoanMagic) || {}).poison || 0);
    const pv = (v0 * (1 + supPct / 100) + add) * nk * kk;
    const dur = (tm || 54) * (1 + (C.p.enh.poison || 0) / 100), ev = Math.max(1, every || 9);
    v += Math.max(0, pv * Math.floor(dur / ev));
  }
  const critP = ((A.deadlystrike_p && A.deadlystrike_p[0]) || 0) + (C.p.crit || 0);
  v *= (1 + critP / 100);
  return v;
}
// Chiêu buff dùng được của bot (đã học, đúng vũ khí, có dòng thuộc tính có thời
// lượng). Loại chiêu hồi máu (bơm bằng thuốc, không đốt mana niệm) và ẩn thân
// (khỏi mất hình giữa trận). Tính 1 lần lúc vào trận, lưu ở bot.tv.buffIds.
function dsBuff(bot) {
  const C = bot.chiSo; if (!C) return [];
  const { vocong } = napDuLieuBot();
  const out = [];
  for (const [idStr, lv] of Object.entries(C.H.skills)) {
    const id = +idStr; if (!(lv > 0)) continue;
    const s = C.db[id]; if (!s) continue;
    if (vocong.kindOf(s, C.db) !== "buff") continue;
    if (!vocong.eqtOk(s, C.wk)) continue;
    if (vocong.isHeal && vocong.isHeal(s, lv)) continue;
    const attrs = vocong.statsOnly(vocong.lvAttrs(s, lv));
    if (attrs.hide) continue;
    if (!Object.keys(attrs).length) continue;
    out.push(id);
  }
  return out.sort((a, b) => a - b);
}
// Niệm 1 chiêu buff như người chơi: tốn mana, đặt hồi chiêu, cộng bùa vào bot.buffs
// rồi tính lại chỉ số (giữ tỉ lệ máu/mana). Trả false nếu không niệm được.
function dungBuff(bot, id) {
  const C = bot.chiSo; if (!C) return false;
  const { vocong, PACK } = napDuLieuBot();
  const lv = C.H.skills[id] | 0; if (lv <= 0) return false;
  const s = C.db[id]; if (!s) return false;
  if (vocong.kindOf(s, C.db) !== "buff") return false;
  if (!vocong.eqtOk(s, C.wk)) return false;
  const A = vocong.lvAttrs(s, lv);
  const cost = skCost(s, A);
  if (bot.mpCur < cost) return false;
  const now = Date.now();
  if (bot.cd[id] && bot.cd[id] > now) return false;
  const attrs = vocong.statsOnly(A);
  let dur = 0; for (const v of Object.values(attrs)) if (v[1] > 0) dur = Math.max(dur, v[1]);
  if (!dur || !Object.keys(attrs).length) return false;
  bot.mpCur = Math.max(0, bot.mpCur - cost);
  bot.cd[id] = now + cdMs(s, A, (PACK || {})[id]);
  if (!bot.buffs) bot.buffs = new Map();
  bot.buffs.set(id, { id, lv, attrs, het: now + Math.round((dur * 1000) / 18) });
  lamMoiChiSo(bot);
  try { baoChieuBot(bot, { x: bot.x, y: bot.y }, { id, lv, sat: 0 }); } catch {}
  return true;
}
function quetBuffTyVo(bot) {
  if (!bot.buffs || !bot.buffs.size) return false;
  const now = Date.now(); let doi = false;
  for (const [id, b] of bot.buffs) if (b.het <= now) { bot.buffs.delete(id); doi = true; }
  if (doi) lamMoiChiSo(bot);
  return doi;
}
function xoaBuffTyVo(bot) {
  if (bot.buffs && bot.buffs.size) { bot.buffs.clear(); lamMoiChiSo(bot); }
}
// Chiêu tấn công dùng được, xếp theo sát thương kỳ vọng giảm dần (chiêu luyện loại
// ra: chỉ dùng kết liễu như lúc train). Lọc tầm trước, còn hồi chiêu/mana thì loại.
function ungVienChieu(bot, dist) {
  const C = bot.chiSo; if (!C) return [];
  const { vocong } = napDuLieuBot();
  const now = Date.now(), out = [];
  for (const [idStr, lv] of Object.entries(C.H.skills)) {
    const id = +idStr; if (!(lv > 0)) continue;
    const s = C.db[id]; if (!s) continue;
    if (vocong.kindOf(s, C.db) !== "attack") continue;
    if (DO.laLuyen(id)) continue;
    if (!vocong.eqtOk(s, C.wk)) continue;
    const A = vocong.lvAttrs(s, lv);
    if (bot.mpCur < skCost(s, A) * 1.1) continue;
    if (bot.cd[id] && bot.cd[id] > now) continue;
    const tam = skTam(s, A);
    if (dist > tam) continue;
    out.push({ id, diem: uocSatThuong(C, id), tam });
  }
  out.sort((a, b) => b.diem - a.diem || a.id - b.id);
  return out;
}
// Tầm xa nhất trong số chiêu tấn công dùng được (để biết có cần áp sát không).
function tamLonNhat(bot) {
  const C = bot.chiSo; if (!C) return 90;
  const { vocong } = napDuLieuBot();
  const now = Date.now();
  let m = 90;
  for (const [idStr, lv] of Object.entries(C.H.skills)) {
    const id = +idStr; if (!(lv > 0)) continue;
    const s = C.db[id]; if (!s || vocong.kindOf(s, C.db) !== "attack" || DO.laLuyen(id)) continue;
    if (!vocong.eqtOk(s, C.wk)) continue;
    const A = vocong.lvAttrs(s, lv);
    if (bot.mpCur < skCost(s, A) * 1.1) continue;
    if (bot.cd[id] && bot.cd[id] > now) continue;
    m = Math.max(m, skTam(s, A));
  }
  return m;
}
// Đánh 1 đòn: thử chiêu theo thứ tự mạnh dần xuống, đòn đầu tiên donChieu nhận
// (kể cả sát thương 0 — đã tốn lượt như client) thì thắng; hết chiêu thì đánh thường.
function danhManhNhat(bot, muc) {
  const dx = bot.x - muc.x, dy = (bot.y - muc.y) * 2, dist = Math.hypot(dx, dy);
  const uv = ungVienChieu(bot, dist);
  const ds = uv.map((u) => ({ id: u.id, diem: Math.round(u.diem), tam: Math.round(u.tam) }));
  for (const c of uv) {
    const kq = donChieu(bot, c.id, muc);
    if (kq) return { ...kq, chon: c.id, diem: c.diem, ungVien: ds };
  }
  const kq = danhThuong(bot, muc);
  if (kq) return { ...kq, chon: 0, diem: 0, ungVien: ds };
  return null;
}
// Một nhịp tỷ võ (1,5 giây): trả true = trận còn chạy (đã xử lý xong nhịp),
// false = trận đã hết (dọn xong, về vòng thường).
function vongTyVo(bot) {
  try { return vongTyVoTrong(bot); }
  catch (e) { try { log("vongTyVo lỗi:", e.message); } catch {} try { xoaBuffTyVo(bot); } catch {} bot.mucTieu = null; delete bot.tv; return false; }
}
function vongTyVoTrong(bot) {
  let cap = null;
  try { cap = TT().capDauCua(bot.cfg.acct); } catch { cap = null; }
  if (!cap) { xoaBuffTyVo(bot); bot.mucTieu = null; delete bot.tv; return false; }
  if (!bot.chiSo || bot.hpCur <= 0) return true; // chưa sẵn sàng / đã chết: chờ quét trận xử lý
  let hien = null;
  try { hien = TG.dangChoi(cap.doiThu); } catch {}
  if (!hien) return true; // đối thủ chưa có nhịp mới: chờ, quét máy chủ hủy nếu rời game
  const muc = bot.mucTieu && bot.mucTieu.loai === "nguoi" && bot.mucTieu.tk === cap.doiThu
    ? bot.mucTieu
    : (bot.mucTieu = { loai: "nguoi", ten: cap.doiThuTen || cap.doiThu, tk: cap.doiThu, x: hien.x, y: hien.y });
  muc.x = hien.x; muc.y = hien.y;
  // Bơm máu/mana: hồi theo nhịp + uống thuốc đúng ngưỡng Trợ Thủ, đúng bình theo cấp.
  hoiTheoNhip(bot);
  const [kHp, kMp] = thuocCap(bot);
  if (bot.hpCur / bot.hpMax < NG_THUOC.hp && !bot.potHp && uongThat(bot, kHp)) tvLog(bot, { sk: "thuoc", loai: "hp", hp: Math.round((100 * bot.hpCur) / bot.hpMax) });
  if (bot.mpCur / bot.mpMax < NG_THUOC.mp && !bot.potMp && uongThat(bot, kMp)) tvLog(bot, { sk: "thuoc", loai: "mp", mp: Math.round((100 * bot.mpCur) / bot.mpMax) });
  // Buff: hết hạn thì quét, thiếu thì niệm lại (tốn mana + hồi chiêu như người chơi).
  // Nhịp nào niệm bùa thì thôi không đánh (như người chơi không vừa niệm vừa đánh).
  if (!bot.tv.buffIds) bot.tv.buffIds = dsBuff(bot);
  quetBuffTyVo(bot);
  let niem = 0; const daNiem = [];
  const now = Date.now();
  for (const id of bot.tv.buffIds) {
    const b = bot.buffs.get(id);
    if (b && b.het - now > 1500) continue;
    if (dungBuff(bot, id)) { niem++; daNiem.push(id); }
  }
  if (niem) { tvLog(bot, { sk: "buff", niem, ids: daNiem, buffs: [...bot.buffs.keys()] }); return true; }
  // Áp sát nếu ngoài tầm chiêu mạnh nhất (đích còn trong thành mới bước).
  const dx = bot.x - muc.x, dy = (bot.y - muc.y) * 2, dist = Math.hypot(dx, dy);
  if (dist > tamLonNhat(bot) && TT().trongThanh(bot.zone, muc.x, muc.y)) {
    buocToi(bot, muc.x, muc.y, 160);
    if (!TT().trongThanh(bot.zone, bot.x, bot.y)) buocToi(bot, bot.tv.x0, bot.tv.y0, 160); // lỡ ra ngoài: quay về điểm đấu
  }
  // Đánh: dưới 40% máu thì kết liễu, không thì chiêu mạnh nhất, hết thì đánh thường.
  const hpPct = Number.isFinite(hien.hp) ? hien.hp : 100;
  let kq = null, cach = "", daBao = false, r = null;
  if (hpPct < 40) { kq = thuKetLieu(bot, muc); if (kq) { cach = "ket-lieu"; daBao = true; } }
  if (!kq) { r = danhManhNhat(bot, muc); if (r) { kq = r; cach = r.chon ? "manh-nhat" : "danh-thuong"; } }
  if (kq && kq.sat > 0) {
    bot.atkN = (bot.atkN | 0) + 1;
    if (!daBao) baoChieuBot(bot, muc, kq);
    let gui = 0;
    try { gui = TT().danhDoiThu(bot.cfg.acct, cap.doiThu, kq) || 0; } catch { gui = 0; }
    bot.tv.daGay = (bot.tv.daGay | 0) + gui;
    bot.stats.gayNguoi += gui;
    bot.lastDanhNguoi = { st: gui, chieu: tenChieu(bot, kq.id), id: kq.id };
    tvLog(bot, { sk: "danh", cach, id: kq.id, chieu: tenChieu(bot, kq.id), sat: kq.sat, gui, crit: !!kq.crit, hpDoiThu: hpPct, kc: Math.round(dist), ...(r && r.ungVien ? { ungVien: r.ungVien } : {}) });
  } else if (kq) {
    tvLog(bot, { sk: "danh", cach, id: kq.id, sat: 0, miss: !!kq.miss, none: !!kq.none, hpDoiThu: hpPct, kc: Math.round(dist) });
  }
  bot.dir = _dirCua(muc.x - bot.x, (muc.y - bot.y) * 2); // quay mặt về đối thủ
  return true;
}

function hdVaThanhVien(bot) { // thành viên: thấy lời mời của đội trưởng bộ 3 thì nhận + vào mode chờ
  if (bot.idx % 3 === 0) return false;
  let c;
  try { c = TD().cua(bot.cfg.acct); } catch { return false; }
  if (!c || !c.moi || !c.moi.length) return false;
  const truong = bots[bot.idx - (bot.idx % 3)];
  const m = c.moi.find((x) => x.tu === (truong && truong.h.name));
  if (!m) return false;
  try { TD().lam(bot.cfg.acct, { viec: "nhan", id: m.id }); } catch { return false; }
  batDauHd(bot, "va", { doi: truong.cfg.acct, gd: "choVao" });
  return true;
}
function hdVaVao(bot) { // đội trưởng: lập đội + mời 2 thành viên bộ 3
  if (bot.idx % 3 !== 0 || bot.idx + 2 >= bots.length) return false;
  if (bot.hdNgay.va === ngayVN()) return false;
  if (Date.now() < (bot.hdNghi.va || 0)) return false; // vừa bị từ chối: chờ rồi thử lại, khỏi đốt cả ngày
  const tv = [bots[bot.idx + 1], bots[bot.idx + 2]];
  if (tv.some((b) => !b || b.mode === "hd" || b.mode === "chet")) return false;
  try {
    TD().lam(bot.cfg.acct, { viec: "lap" });
    for (const b of tv) TD().lam(bot.cfg.acct, { viec: "moi", ten: b.h.name });
  } catch (e) { log(`Vượt Ải lập đội lỗi (${bot.h.name}):`, e.message); return false; }
  batDauHd(bot, "va", { doi: 1, gd: "cho", choDen: Date.now() + 20000 });
  return true;
}
function hdVaTick(bot) {
  if (bot.hd.gd === "cho") {
    let tv = [];
    try { const d = TD().thanhVien(bot.cfg.acct); tv = (d && d.tv) || []; } catch {}
    if (tv.length >= 3) { bot.hd.gd = "vao"; return; }
    if (Date.now() > (bot.hd.choDen || 0)) return ketThucHd(bot, "đủ đội không kịp");
    bot.act = "stand"; return;
  }
  if (bot.hd.gd === "vao") {
    if (!_gnChoKhoa(bot, "va-vao", 700, 2300)) { bot.act = "stand"; return; } // dung truoc cua ai, cho roi moi xin vao
    let r = null;
    try { r = VAI().lam(bot.h, { viec: "vao" }, bot.fakeTk); } catch (e) { log(`Vượt Ải vào lỗi (${bot.h.name}):`, e.message); return ketThucHd(bot, "vào ải lỗi"); }
    // "vao" trả say(...) khi thiếu điều kiện (tiền/giản/lượt) — ghi rõ lý do, nghỉ 10 phút rồi thử lại, khỏi nuốt lặng + đốt cả ngày.
    if (r && r.say) {
      const ly = String((r.say.text || r.say) + "").replace(/<[^>]*>/g, "").slice(0, 120);
      log(`Vượt Ải bị từ chối (${bot.h.name}):`, ly);
      bot.hdNghi.va = Date.now() + 10 * 60 * 1000;
      return ketThucHd(bot, "vào ải bị từ chối");
    }
    bot.hdNgay.va = ngayVN();
    bot.hd.gd = "danh"; return;
  }
  if (bot.hd.gd === "choVao") { // thành viên chờ đội trưởng kéo vào
    if (Date.now() - bot.hd.batDau > 30000) return ketThucHd(bot, "chờ vào ải quá lâu");
    let di = null;
    try { di = VAI().layDi(bot.cfg.acct); } catch {}
    if (di && di.di) { dichChuyen(bot, di.di.z, di.di.at ? di.di.at[0] : bot.x, di.di.at ? di.di.at[1] : bot.y); napLai(bot); bot.hd.gd = "danh"; return; }
    bot.act = "stand"; return;
  }
  // danh
  let tt = null;
  try { tt = VAI().tomTat(bot.h); } catch {}
  const dang = tt && tt.dang;
  if (!dang || dang.ket) {
    try { VAI().nhanPhong(bot.h, bot.cfg.acct, bot.key); } catch {}
    try { VAI().lam(bot.h, { viec: "ra" }, bot.fakeTk); } catch {}
    return ketThucHd(bot, "xong ải");
  }
  if (!bot.hd.phong) {
    let di = null;
    try { di = VAI().layDi(bot.cfg.acct); } catch {}
    if (di && di.di) dichChuyen(bot, di.di.z, di.di.at ? di.di.at[0] : bot.x, di.di.at ? di.di.at[1] : bot.y);
    bot.hd.phong = dang.phong;
  }
  let P = null, Pbai = null;
  try { P = VAI()._thu.PHONG.get(dang.phong); Pbai = P && P.bai; } catch {}
  if (Pbai && bot.zone !== Pbai) { try { dichChuyen(bot, Pbai, bot.x, bot.y); } catch {} }
  bot.hd.dem = (bot.hd.dem | 0) + 1;
  if (bot.hd.dem % 10 === 0) { try { VAI().nhanPhong(bot.h, bot.cfg.acct, bot.key); } catch {} }
  let gan = 1e12, muc = null;
  if (P && P.q) for (const e of P.q.values()) {
    if (!(e.mau > 0)) continue;
    const d = Math.hypot((e.x || 0) - bot.x, ((e.y || 0) - bot.y) * 2);
    if (d < gan) { gan = d; muc = e; }
  }
  if (!muc) { bot.act = "stand"; return; }
  _gnApSatVaDanh(bot, muc.x || 0, muc.y || 0, "va:" + muc.uid, (dmg) => { try { VAI().danhP(bot.cfg.acct, { s: ++bot.hdSeq, d: [[muc.uid, dmg]] }); } catch {} });
}

// ----- tập trung trước hoạt động (Huy lệnh 12:12 29/11/2026) -----
// Cửa sổ báo trước CF.baoTruoc phút: bot rảnh dừng việc, về điểm tập trung của hoạt động đó,
// đứng chờ; cửa mở thì vào bằng đúng hàm hdXxxVao sẵn có. Chỉ dùng luật sẵn có của từng hoạt
// động (cấp/phí/giới hạn idx) — không bịa luật mới, không tạo thêm bản sao/template bot.
// Bot đang trong hoạt động khác (mode "hd") không bị kéo ra giữa chừng; bot chạm trần exp/ngày
// không tập trung (luật hetTran như cũ); dàn cảnh test vẫn chặn (dcDanh); đo lường (DO_MODE) tắt.
// Điểm tập trung: Biện Kinh (TK/PH/RTB), bãi Boss 225 (BTG), Ba Lăng/Biện Kinh (SN), bến bờ Nam (PLD).
// Điểm boss đọc đúng dữ liệu boss-tg.json như boss-tg.js; bến đọc đúng phong-lang-do.json.
const TAP_BTG_CHO = (() => { try { const d = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets/data/boss-tg.json"), "utf8")); const L = (d.cho || []).filter((c) => Number.isFinite(+c.x) && Number.isFinite(+c.y)); return L.length ? L.map((c) => [+c.x, +c.y]) : null; } catch { return null; } })() || [[2556, 1794], [1764, 1326], [1116, 882]];
const TAP_PLD_BEN = (() => { try { const d = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "assets/data/phong-lang-do.json"), "utf8")); const L = d.ben && d.ben.nam; return Array.isArray(L) && L.length ? L.map((p) => [+p[0], +p[1]]) : null; } catch { return null; } })() || [[3128, 7904], [6215, 6457], [12449, 5326]];
const TAP_53 = (() => { const L = []; for (const b of (CFG.bots || [])) for (const p of (b.stalls53 || [])) if (Array.isArray(p)) L.push([+p[0], +p[1]]); return L; })(); // điểm Ba Lăng (mẫu dan-canh-test.js)
// Giờ bắt đầu gần nhất (> now, hôm nay/ngày mai) của lịch "HH:MM", tôn trọng ngày bật + CF.bat.
function tapGioTiep(gios, CF, now) {
  const L = (Array.isArray(gios) ? gios : [gios]).filter(GV.hopLe).sort();
  if (!L.length || !CF || CF.bat === false) return null;
  const hom = GV.vn(now).ngay;
  for (let d = 0; d <= 1; d++) {
    const ngay = GV.sangNgay(hom, d);
    for (const g of L) {
      const tu = GV.lucCua(ngay, g);
      if (tu <= now) continue;
      if (!GV.thuOk(CF, tu)) continue;
      return tu;
    }
  }
  return null;
}
const TAP_HD = [
  { id: "btg", ten: "Boss Hoàng Kim", tenMap: "bãi Boss",
    cf: () => BTG().CF, gio: () => BTG().CF.gio,
    dk: (bot) => duocDanhBtg(bot),
    diem: (bot) => { const s = TAP_BTG_CHO[bot.idx % TAP_BTG_CHO.length]; return [225, s[0], s[1]]; },
    vao: (bot) => hdBtgVao(bot),
    mo: () => { try { return BTG().dangCo(); } catch { return false; } } },
  { id: "sn", ten: "Săn Nhím", tenMap: "Ba Lăng / Biện Kinh",
    cf: () => SN().CF, gio: () => SN().CF.gio,
    dk: (bot, den) => { const g = den ? xoayGioHM(den) : null; if (XOAY.bat && g === "23:40") return false; const chon = XOAY.bat ? xoaySuatSN(bot, g) : bot.idx < 30; return chon && (SN().demNgay(bot.h.name) | 0) < 10; },
    diem: (bot) => {
      if (bot.idx % 2 === 1 && TAP_53.length) { const p = TAP_53[bot.idx % TAP_53.length]; return [53, p[0], p[1]]; }
      const s = bot.cfg.stalls[0]; return [37, s[0], s[1]];
    },
    vao: (bot) => hdSnVao(bot),
    mo: () => { try { return SN().dangCo(); } catch { return false; } } },
  { id: "rtb", ten: "Rương Thần Bí", tenMap: "Biện Kinh",
    cf: () => RTB().CF, gio: () => [RTB().CF.gio],
    dk: (bot) => (XOAY.bat ? xoaySuatRTB(bot) : bot.idx < 10), // MIỄN TRỪ: bỏ cổng cấp mở rương
    diem: (bot) => { const s = bot.cfg.stalls[0]; return [37, s[0], s[1]]; },
    vao: (bot) => hdRtbVao(bot),
    mo: () => { try { return RTB().dong().length > 0; } catch { return false; } } },
  { id: "ph", ten: "Phong Hỏa", tenMap: "Biện Kinh",
    cf: () => PH().CF, gio: () => [PH().CF.gio],
    dk: (bot) => (XOAY.bat ? xoaySuatPH(bot) : true), // MIỄN TRỪ: bỏ cổng cấp/phí Phong Hỏa
    diem: (bot) => { const s = bot.cfg.stalls[0]; return [37, s[0], s[1]]; },
    vao: (bot) => hdPhVao(bot),
    mo: () => { try { const L = PH().lich(); return !!(L && L.mo); } catch { return false; } } },
  { id: "tk", ten: "Tống Kim", tenMap: "Biện Kinh",
    cf: () => TK().CF, gio: () => TK().CF.gio,
    // Chỉ party được vào trận (tkDuocVao, Hunk B) mới tập trung: party ngoài khỏi đóng sạp/di chuyển vô ích rồi bị chặn ở hdTkVao.
    dk: (bot, den) => tkDuocVao(bot) && (!XOAY.bat || xoayTkTran(bot, den ? xoayGioHM(den) : null)),
    diem: (bot) => { const s = bot.cfg.stalls[0]; return [37, s[0], s[1]]; },
    vao: (bot) => hdTkVao(bot),
    mo: () => { try { const L = TK().lich(); return !!(L && (L.pha === "bd" || L.pha === "danh") && Date.now() < (L.het || 0)); } catch { return false; } } },
  { id: "pld", ten: "Phong Lăng Độ", tenMap: "bến bờ Nam",
    cf: () => PLD().CF, gio: () => (PLD().CF.gio || []).map((g) => `${String(g | 0).padStart(2, "0")}:00`),
    dk: (bot, den) => XOAY.bat ? (bot.h.fac != null && xoaySuatPLD(bot, den)) : (bot.idx < 20 && bot.h.fac != null),
    diem: (bot) => { const p = TAP_PLD_BEN[bot.idx % TAP_PLD_BEN.length]; return [336, p[0], p[1]]; },
    vao: (bot) => hdPldVao(bot),
    mo: () => { try { const L = PLD().lich(); if (!L || L.nghi) return false; const t = L.t | 0; return t >= 0 && t < ((PLD().CF && PLD().CF.baoDanh) || 10); } catch { return false; } } },
];
let tapCache = { tick: -1, ds: [] };
const tapSong = new Map(); // "id|den" -> đã báo sóng tập trung
function tapQuet() { // tính 1 lần mỗi nhịp cho cả dàn (lịch + trạng thái mở), khỏi 200 bot cùng tính
  if (tapCache.tick === tickN) return tapCache.ds;
  const now = Date.now(), ds = [];
  for (const T of TAP_HD) {
    let den = null, bt = 0, mo = false;
    try { bt = Math.max(0, +T.cf().baoTruoc || 0); if (bt > 0) den = tapGioTiep(T.gio(), T.cf(), now); } catch {}
    try { mo = T.mo(); } catch {}
    ds.push({ T, den, bt, mo });
  }
  tapCache = { tick: tickN, ds };
  return ds;
}
function tapTim(bot) { // hoạt động sắp diễn ra mà bot đủ điều kiện — theo đúng thứ tự hdKiemTra
  const now = Date.now();
  for (const e of tapQuet()) {
    if (!e.den || e.bt <= 0) continue;
    if ((e.den - now) / 60000 > e.bt) continue; // chưa tới cửa sổ báo trước
    if (now > e.den + 120000 && !e.mo) continue; // quá giờ + đã đóng: hết cửa sổ
    let ok = false;
    try { ok = e.T.dk(bot, e.den); } catch { ok = false; }
    if (ok) return e;
  }
  return null;
}
function tapDiem(bot, T) { // điểm tập trung: cụm theo party quanh tâm (đi được thật, mẫu diemTan)
  const [zone, cx, cy] = T.diem(bot);
  // Tâm cụm của party: 13 cụm quanh điểm tập trung, thành viên rải trong cụm của mình.
  const p = (bot.party == null ? 0 : bot.party) % 13, ag = (p / 13) * Math.PI * 2;
  const ccx = cx + 220 * Math.cos(ag), ccy = cy + 110 * Math.sin(ag);
  const h = tkHash(`tap|${bot.cfg.acct}|${T.id}`), g = (h % 360) * Math.PI / 180, R = 60 + (h % 80);
  let nx = ccx + R * Math.cos(g), ny = ccy + (R / 2) * Math.sin(g);
  if (!tkDiDuoc(zone, nx, ny)) {
    let tim = false;
    for (let r = 24; r <= 360 && !tim; r += 24) for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, px = ccx + r * Math.cos(a), py = ccy + (r / 2) * Math.sin(a);
      if (tkDiDuoc(zone, px, py)) { nx = px; ny = py; tim = true; break; }
    }
    if (!tim) { nx = cx; ny = cy; }
  }
  return [zone, nx, ny];
}
function tapVao(bot, idChi) { // bot rảnh thấy cửa sổ báo trước -> dừng việc, hẹn giờ về điểm tập trung; idChi = chỉ tập trung đúng hoạt động đó (TK cho bot chạm trần / khung đêm)
  let e = null;
  if (idChi) {
    const now0 = Date.now();
    for (const x of tapQuet()) {
      if (x.T.id !== idChi || !x.den || x.bt <= 0) continue;
      if ((x.den - now0) / 60000 > x.bt) continue;
      if (now0 > x.den + 120000 && !x.mo) continue;
      let ok = false;
      try { ok = x.T.dk(bot, x.den); } catch { ok = false; }
      if (ok) { e = x; break; }
    }
  } else e = tapTim(bot);
  if (!e) return false;
  // Đóng sạp an toàn như batDauHd: đồ trên sạp giữ nguyên danh sách, tiền bán đã ghi thẳng tệp
  // (cho-troi.js "mua" ghi ngay + choTin); nạp lại trước khi đóng khỏi bị luu() ghi đè mất.
  if (bot.h.sap && bot.h.sap.mo) { try { napLai(bot); dongSap(bot); } catch {} }
  boMucTieu(bot);
  // Xuất phát theo sóng party: 13 sóng/bang, mỗi sóng 5 giây, trong sóng rải theo idx —
  // cả party đi cùng nhau, tổng < 70 giây (rút kinh nghiệm vụ đồng bộ sau khởi động).
  const song = ((bot.party == null ? 0 : bot.party) % 13) * 5000 + ((bot.idx * 7919) % 5000);
  bot.tap = { id: e.T.id, den: e.den, di: Date.now() + song, daToi: false, thatBaiTu: 0 };
  bot.mode = "tap"; bot.mucTieu = null; bot.act = "stand";
  const k = `${e.T.id}|${e.den}`;
  if (!tapSong.has(k)) { tapSong.set(k, 1); log(`tập trung ${e.T.ten}: cửa sổ ${e.bt} phút — dàn bot dừng việc, về ${e.T.tenMap} (26 party, sóng 5 giây/party)`); }
  hienDien(bot); luu(bot);
  return true;
}
function tapTick(bot) { // mode "tap": chờ giờ xuất phát -> về điểm tập trung -> cửa mở thì vào
  try {
    if (DO_MODE) { delete bot.tap; bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); return; }
    hoiTheoNhip(bot);
    // Rally phiên thử: đang chờ hoạt động theo lịch mà có phiên thử (kể cả hoạt động khác) mở thì qua tham gia ngay.
    if (!dcDanh() && thuVao(bot)) { delete bot.tap; return; }
    const tap = bot.tap, T = tap && TAP_HD.find((x) => x.id === tap.id), now = Date.now();
    if (!tap || !T) { delete bot.tap; bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); return; }
    let mo = false;
    try { mo = T.mo(); } catch {}
    if (now > tap.den + 120000 && !mo) { delete bot.tap; bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); bot.act = "run"; hienDien(bot); luu(bot); return; } // hết cửa sổ + đã đóng
    if (now < tap.di) { bot.act = "stand"; return; } // chưa tới giờ xuất phát (rải 90 giây): đứng chờ tại chỗ
    if (!tap.daToi) {
      const [zone, x, y] = tapDiem(bot, T);
      dichChuyen(bot, zone, x, y);
      _gnXuongNguaNgay(bot); // toi diem tap trung thi xuong ngua dung cho (quy uoc the hien)
      tap.daToi = true; tap.cx = x; tap.cy = y;
      hienDien(bot);
    }
    let vao = false;
    try { vao = T.vao(bot); } catch (e) { log(`tập trung vào ${T.id} lỗi (${bot.h.name}):`, e.message); }
    if (vao) { delete bot.tap; return; } // batDauHd đã đặt mode "hd"
    // Mở rồi mà vào không được 60 giây liền: thả về train, khỏi đứng chờ hết hoạt động.
    if (mo) {
      if (!tap.thatBaiTu) tap.thatBaiTu = now;
      else if (now - tap.thatBaiTu > 60000) { delete bot.tap; bot.mode = "luyen"; capNhatBai(bot); veBaiTrain(bot); bot.act = "run"; hienDien(bot); luu(bot); return; }
    } else tap.thatBaiTu = 0;
    bot.act = "stand"; // đứng chờ ở điểm tập trung: nhìn về điểm hẹn, thỉnh thoảng mới nhích nhẹ (không xoay đều như chong chóng)
    if (tap.cx != null && Date.now() >= (tap._gnNgoDen || 0)) {
      tap._gnNgoDen = Date.now() + ri(8000, 20000) + (tkHash(bot.cfg.acct) % 5000);
      if (Math.random() < 0.7) _gnQuayMat(bot, tap.cx, tap.cy);
      else buocToi(bot, tap.cx + ((bot.idx * 37) % 80) - 40, tap.cy + ((bot.idx * 53) % 60) - 30, 60);
    }
    if ((tickN + bot.idx) % 20 === 0) luu(bot);
  } catch (e) { log(`tập trung lỗi (${bot.h.name}):`, e.message); }
}

// ----- rally phiên thử (Huy lệnh 18:35–18:36 29/11/2026) -----
// Bấm "Mở thử" ở F10 → Lịch hoạt động thì dàn bot tự qua tham gia phiên thử, không chỉ
// trận theo lịch. Phiên thử chỉ sống vài phút và không có cửa sổ báo trước, nên đường
// tập trung theo lịch (tapVao — chờ đúng giờ) không bao giờ bắt được nó; bot đang bày
// sạp ("cho") / nghỉ chạm trần ("nghi") cũng không bao giờ tới được hdKiemTra. Rally này
// chạy mỗi nhịp cho bot rảnh/bày sạp/nghỉ/tập trung, dùng đúng hàm vào sẵn có của từng
// hoạt động (hdTkVao/hdPhVao/hdBtgVao/hdSnVao/hdRtbVao) + đúng cổng tham gia của nó
// (cấp/phí/giới hạn idx/cụm — như hdKiemTra). Phiên thử vốn không thưởng/không tính
// lượt (mỗi module tự chặn ở cửa trao thưởng), nên bot chạm trần vào thử cũng không
// nhận thêm exp — an toàn khi bỏ qua cổng hetTran ở riêng đường này. Bot đang làm hoạt
// động có giờ khác (mode "hd" loại btg/sn/rtb/ph/pld/tk) không bị cướp ngang; bot làm
// việc dài (sat/dt/mc/va) vẫn nhường qua hdCoUuTien như cũ. Phong Lăng Độ là chuyến
// riêng của từng nhân vật (không có phiên chung) và Phú Quý chỉ là quay xem trước
// không trạng thái — hai hoạt động đó không có rally. Dàn cảnh test vẫn chặn như cũ.
let thuCache = { tick: -1, ds: [] };
const thuSong = new Map(); // khóa phiên thử -> đã báo rally (khỏi lặp log mỗi nhịp)
function thuQuet() { // phiên thử đang mở, tính 1 lần mỗi nhịp cho cả dàn (như tapQuet)
  if (thuCache.tick === tickN) return thuCache.ds;
  const ds = [];
  try { const L = TK().lich(); if (L && L.thu && (L.pha === "bd" || L.pha === "danh")) ds.push({ id: "tk", ten: "Tống Kim", key: `tk|${L.kc || 0}`, het: L.het || 0 }); } catch {}
  try { const L = PH().lich(); if (L && L.thu && L.mo) ds.push({ id: "ph", ten: "Phong Hỏa", key: `ph|${L.u || 0}`, het: L.het || 0 }); } catch {}
  try { const T = BTG().thuDang(); if (T) ds.push({ id: "btg", ten: "Boss Hoàng Kim", key: `btg|${T.u}`, het: T.het || 0 }); } catch {}
  try { const T = SN().thuDang(); if (T) ds.push({ id: "sn", ten: "Săn Nhím", key: `sn|${T.u}`, het: T.het || 0 }); } catch {}
  try { const T = RTB().thuDang(); if (T) ds.push({ id: "rtb", ten: "Rương Thần Bí", key: `rtb|${T.het || 0}`, het: T.het || 0 }); } catch {}
  thuCache = { tick: tickN, ds };
  return ds;
}
function thuDuDieuKien(bot, tr) { // cổng tham gia như hdKiemTra, chỉ đọc — chưa dịch chuyển/chạm trạng thái
  try {
    if (tr.id === "tk") return tkDuocVao(bot); // party ngoài: khỏi rally (thuVao đóng sạp trước khi hdTkVao chặn)
    if (tr.id === "ph") return (XOAY.bat ? xoaySuatPH(bot) : bot.idx < 40); // MIỄN TRỪ: bỏ cổng cấp/phí Phong Hỏa
    if (tr.id === "btg") { if (XOAY.bat) return duocDanhBtg(bot); const vai = cumVai(bot).vai; return (vai === "sanboss" || vai === "tat" || cumBuoc3(bot)) && duocDanhBtg(bot); }
    if (tr.id === "sn") return XOAY.bat ? xoaySuatSN(bot, null) : cumVaoSan(bot, 30);
    if (tr.id === "rtb") return XOAY.bat ? xoaySuatRTB(bot) : cumVaoSan(bot, 10);
  } catch { return false; }
  return false;
}
function thuVao(bot) { // bot rảnh/bày sạp/nghỉ/tập trung thấy phiên thử -> vào ngay; false = không có phiên thử / không đủ điều kiện / vào hụt
  const ds = thuQuet();
  if (!ds.length) return false;
  for (const tr of ds) {
    if (!thuDuDieuKien(bot, tr)) continue;
    // Đóng sạp an toàn như tapVao trước khi vào: nạp lại khỏi luu() ghi đè mất tiền/món đã bán.
    if (bot.h.sap && bot.h.sap.mo) { try { napLai(bot); dongSap(bot); } catch {} }
    bot.daMoSapNghi = false;
    let ok = false;
    try { ok = tr.id === "tk" ? hdTkVao(bot) : tr.id === "ph" ? hdPhVao(bot) : tr.id === "btg" ? hdBtgVao(bot) : tr.id === "sn" ? hdSnVao(bot) : hdRtbVao(bot); }
    catch (e) { log(`phiên thử vào ${tr.id} lỗi (${bot.h.name}):`, e.message); }
    if (ok) {
      if (!thuSong.has(tr.key)) { thuSong.set(tr.key, 1); log(`phiên thử ${tr.ten}: dàn bot tự qua tham gia (rally thử)`); }
      return true;
    }
  }
  return false;
}

// ----- điều phối hoạt động: gọi mỗi nhịp khi bot rảnh (train/sạp) -----
function hdKiemTra(bot) {
  if (bot.hdNgay.ngay !== ngayVN()) bot.hdNgay = { ngay: ngayVN() };
  if (!(XOAY.bat && hetTran(bot)) && hdVaThanhVien(bot)) return; // xoay tua: bot chạm trần không theo lời mời VA (chỉ TK 22:00)
  try {
    // Lệnh ngoài từ bảng điều khiển bot (F10 — bot-dieu-khien.js, lenhNgoai): ưu tiên Dã Tẩu ở lần điều phối tới.
    // Chỉ khi bot rảnh — đang làm hoạt động khác (mode "hd") thì lệnh chờ nhịp sau, không cướp ngang.
    if (bot.lenhNgoai && bot.lenhNgoai.loai === "dt") {
      if (bot.mode === "hd" || bot.hd) return;
      let xong = bot.hdNgay.dt === ngayVN(); // đã kết thúc Dã Tẩu hôm nay (het/dung/tui/quá giờ)
      // MIỄN TRỪ (Huy 03/12/2026): bỏ kiểm tra xongNgay >= 40 — giới hạn 40
      // nhiệm vụ/ngày trong da-tau.js đã miễn cho bot, cờ hdNgay.dt vẫn chặn
      // vào lại trong ngày (giới hạn phiên, không phải luật game).
      if (xong) delete bot.lenhNgoai; // đã xong thật: bỏ lệnh, rơi xuống chuỗi thường
      else if (hdDtVao(bot)) { delete bot.lenhNgoai; return; } // đã vào Dã Tẩu: xóa cờ, khỏi làm lại
      // hdDtVao false (đang nghỉ / mở khóa hụt): giữ cờ, rơi xuống chuỗi thường — nhịp sau thử lại,
      // ketThucHd sẽ xóa cờ khi hoạt động khác kết thúc.
    }
    if (XOAY.bat) {
      // Xoay tua (THIET-KE.md §4–§6): lịch riêng từng acc, 01:00–22:00, chu kỳ theo xong việc.
      xoayDongBo(bot);
      const ngay = ngayVN(), phut = xoayPhut();
      // Cắt cứng 21:50 cho chuỗi Sát thủ đang nghỉ giữa boss (bot ở filler, không qua hdTick):
      // ghi lý do chặn TK để hàng đợi biết, không kẹt dở không lý do.
      if (phut >= XOAY.catCungPhut && phut < XOAY.ketThucPhut && bot.xoaySatDangChay && bot.hdNgay.sat !== ngay) {
        bot.xoayCat = { ...(bot.xoayCat || {}), sat: ngay }; bot.xoaySatDangChay = false;
      }
      // Chạm trần: chỉ Tống Kim chốt ngày, còn lại filler nhìn thấy được (train/sạp/chat) — §7.2.
      if (hetTran(bot)) { if (xoayTkSapMo(bot)) tapVao(bot, "tk"); return; }
      // Khung đêm / đuôi ngày: không bắt đầu việc mới (trừ TK 22:00 + SN 23:40 tự nguyện).
      if (phut < XOAY.batDauPhut || phut >= XOAY.ketThucPhut) {
        if (xoayTkSapMo(bot) && tapVao(bot, "tk")) return;
        if (phut >= 23 * 60 + 35 && xoaySuatSN(bot, "23:40") && hdSnVao(bot)) return; // SN 23:40: tự nguyện, không tính checklist
        return;
      }
      // Việc theo giờ — theo suất xoay (§4.4), không cổng idx cứng.
      if (duocDanhBtg(bot) && hdBtgVao(bot)) return;
      if (xoaySuatSN(bot, null) && hdSnVao(bot)) return;
      if (xoaySuatRTB(bot) && hdRtbVao(bot)) return;
      if (xoaySuatPH(bot) && hdPhVao(bot)) return;
      { let L = null; try { L = TK().lich(); } catch {}
        if (L && xoayTkTran(bot, L.gio) && hdTkVao(bot)) return; }
      if (hdThuVao(bot)) return; // bãi thử đang mở: vào đánh như trận (không lịch, không thưởng)
      { let L = null; try { L = PLD().lich(); } catch {}
        if (L && !L.nghi && xoaySuatPLD(bot, L.chuyen) && hdPldVao(bot)) return; }
      if (tapVao(bot)) return; // cửa sổ báo trước 5 phút: tập trung về map hoạt động, khỏi bắt việc dài mới
      // Việc dài theo lịch riêng: chưa tới pha của mình thì filler; sau 21:00 không bắt đầu việc dài mới.
      if (phut < (bot.xoayBatDauPhut || 0)) return;
      if (phut >= XOAY.checkpoint2) {
        // Sau 21:00 chỉ cho chuỗi Sát thủ ĐANG CHẠY làm nốt tới cắt cứng 21:50; việc dài mới thì không.
        xoayDongBoHang(bot, ngay);
        if (bot.xoaySatDangChay && bot.xoayHang && bot.xoayHang[bot.xoayChiSo] === "sat" && hdSatVao(bot)) return;
        return;
      }
      xoayBatKipCapNhat(bot, phut);
      xoayDongBoHang(bot, ngay);
      // Pha 1 (não): lớp phủ lịch — chỉ đổi THỨ TỰ thử việc dài còn lại theo mục tiêu;
      // vòng lặp vẫn thử hết, lịch xoay/sự kiện đã thắng trước khi tới đây.
      // Não TẮT: đúng thứ tự XOAY như cũ.
      if (bot.xoayHang) {
        const conLai = bot.xoayHang.slice(bot.xoayChiSo);
        const thuTu = naoDuocChay() ? NAO().thuTuViec(bot, conLai) : conLai;
        for (const viec of thuTu) { const i = bot.xoayHang.indexOf(viec, bot.xoayChiSo); if (xoayThuViec(bot, viec, i)) return; }
      }
      return;
    } else {
    // Phân cụm (Huy lệnh 16:41 29/11/2026): chỉ đổi việc NỀN lúc rảnh.
    // Hoạt động lớn theo giờ (Phong Hỏa/Tống Kim/Phong Lăng Độ) + tập trung
    // tapVao: mọi cụm đều tham gia như cũ, cụm không đè. Bot đang ở bước 3
    // chuyển sinh được vào Boss ở mọi cụm (cần dấu) — luật ưu tiên B3 cũ giữ.
    // Lệnh ngoài F10 (khối lenhNgoai ở trên) vẫn thắng cụm — người điều khiển ra lệnh tay.
    const cum = cumVai(bot), vai = cum.vai;
    const vaoBoss = vai === "sanboss" || vai === "tat" || cumBuoc3(bot);
    const vaoQuest = vai === "nhiemvu" || vai === "tat";
    // Giới hạn theo idx đã đủ (30 Nhím / 10 Rương / 40 Phong Hỏa); Boss xoay 20 suất/phiên
    // (duocDanhBtg) — không bọc thêm theo tổng số bot, khỏi làm đợt kiểm ít bot mất hoạt động giờ.
    if (vaoBoss && duocDanhBtg(bot) && hdBtgVao(bot)) return;
    if (cumVaoSan(bot, 30) && hdSnVao(bot)) return;
    if (cumVaoSan(bot, 10) && hdRtbVao(bot)) return;
    if (bot.idx < 40 && hdPhVao(bot)) return;
    if (hdTkVao(bot)) return;
    if (hdThuVao(bot)) return; // bãi thử đang mở: vào đánh như trận (không lịch, không thưởng)
    if (bot.idx < 20 && hdPldVao(bot)) return;
    if (tapVao(bot)) return; // cửa sổ báo trước 5 phút: tập trung về map hoạt động, khỏi bắt việc dài mới
    if (vaoQuest) {
      if (hdSatVao(bot)) return;
      if (hdDtVao(bot)) return;
      if (hdMcVao(bot)) return;
      if (hdVaVao(bot)) return;
    }
    }
  } catch (e) { log(`điều phối hoạt động lỗi (${bot.h.name}):`, e.message); }
}
function hdCoUuTien(bot) { // rẻ, không tác dụng phụ: có hoạt động THEO GIỜ đang mở mà bot đủ điều kiện + chưa nhường cho đợt này không?
  if (XOAY.bat) { // xoay tua: nhường theo suất xoay (§4.4) + mời Vượt Ải của bộ 3 (§4.3); hết nhánh này thì return, không rơi xuống cổng cụm cũ
    try {
      if (bot.idx % 3 !== 0) { // thành viên: đội trưởng đang chờ đủ đội thì nhường việc dài cho Vượt Ải
        const truong = bots[bot.idx - (bot.idx % 3)];
        if (truong && truong.xoayVaMoi && Date.now() < (truong.xoayVaMoiDen || 0)) return "va" + (truong.cfg ? truong.cfg.acct : "");
      }
      if (duocDanhBtg(bot) && BTG().dangCo()) {
        const tt = BTG().trangThai(bot.cfg.acct);
        if (tt && !tt.ket && bot.hdNgay.btg !== String(tt.u) && bot.hdNhuong !== "btg" + tt.u) return "btg" + tt.u;
      }
      if (xoaySuatSN(bot, null) && SN().dangCo()) {
        const tt = SN().trangThai(bot.cfg.acct);
        if (tt && tt.ds && tt.ds.some((n) => !n[8] && n[5] > 0) && (SN().demNgay(bot.h.name) | 0) < 10 && bot.hdNhuong !== "sn" + tt.u) return "sn" + tt.u;
      }
      if (xoaySuatRTB(bot)) {
        const ds = RTB().dong();
        if (ds.length && (bot.h.lvl | 0) >= 120 && bot.hdNhuong !== "rtb" + ds[0][0]) return "rtb" + ds[0][0];
      }
      if (xoaySuatPH(bot)) {
        const L = PH().lich();
        if (L && L.mo && Date.now() < (L.kc || 0) && bot.hdNgay.ph !== String(L.u) && bot.hdNhuong !== "ph" + L.u) return "ph" + L.u;
      }
      {
        const L = TK().lich();
        if (L && tkDuocVao(bot) && xoayTkTran(bot, L.gio) && (L.pha === "bd" || L.pha === "danh") && Date.now() < (L.het || 0) && bot.hdNgay.tk !== `${L.gio || ""}|${L.kc || 0}` && bot.hdNhuong !== "tk" + L.kc) return "tk" + L.kc;
      }
      {
        const L = PLD().lich();
        if (L && !L.nghi && xoaySuatPLD(bot, L.chuyen)) {
          const t = L.t | 0, baoDanh = (PLD().CF && PLD().CF.baoDanh) || 10;
          const key = `${L.chuyen}|${bot.idx % 3}`;
          if (t >= 0 && t < baoDanh && bot.hdNgay.pld !== key && bot.hdNhuong !== "pld" + L.chuyen) return "pld" + L.chuyen;
        }
      }
    } catch {}
    return null;
  }
  try {
    // Phân cụm (Huy lệnh 16:41 29/11/2026): bot đang làm việc dài chỉ nhường cho
    // hoạt động mà cụm của nó được vào — khỏi thoát Sát thủ/Dã Tẩu ra rồi lại
    // không vào được Boss/Nhím/Rương vì khác cụm. Phong Hỏa/Tống Kim/Phong Lăng Độ
    // là hoạt động chung nên mọi cụm đều nhường như cũ.
    const vai = cumVai(bot).vai;
    const vaoBoss = vai === "sanboss" || vai === "tat" || cumBuoc3(bot);
    if (vaoBoss && duocDanhBtg(bot) && BTG().dangCo()) {
      const tt = BTG().trangThai(bot.cfg.acct);
      if (tt && !tt.ket && bot.hdNgay.btg !== String(tt.u) && bot.hdNhuong !== "btg" + tt.u) return "btg" + tt.u;
    }
    if (cumVaoSan(bot, 30) && SN().dangCo()) {
      const tt = SN().trangThai(bot.cfg.acct);
      if (tt && tt.ds && tt.ds.some((n) => !n[8] && n[5] > 0) && (SN().demNgay(bot.h.name) | 0) < 10 && bot.hdNhuong !== "sn" + tt.u) return "sn" + tt.u;
    }
    if (cumVaoSan(bot, 10)) {
      const ds = RTB().dong();
      if (ds.length && (bot.h.lvl | 0) >= 120 && bot.hdNhuong !== "rtb" + ds[0][0]) return "rtb" + ds[0][0];
    }
    if (bot.idx < 40) {
      const L = PH().lich();
      if (L && L.mo && Date.now() < (L.kc || 0) && bot.hdNgay.ph !== String(L.u) && bot.hdNhuong !== "ph" + L.u) return "ph" + L.u;
    }
    {
      const L = TK().lich();
      if (L && tkDuocVao(bot) && (L.pha === "bd" || L.pha === "danh") && Date.now() < (L.het || 0) && bot.hdNgay.tk !== `${L.gio || ""}|${L.kc || 0}` && bot.hdNhuong !== "tk" + L.kc) return "tk" + L.kc; // party ngoài: khỏi nhường việc dài cho trận không được vào
    }
    if (bot.idx < 20) {
      const L = PLD().lich();
      if (L && !L.nghi) {
        const t = L.t | 0, baoDanh = (PLD().CF && PLD().CF.baoDanh) || 10;
        const key = `${L.chuyen}|${bot.idx % 3}`;
        if (t >= 0 && t < baoDanh && bot.hdNgay.pld !== key && bot.hdNhuong !== "pld" + L.chuyen) return "pld" + L.chuyen;
      }
    }
  } catch {}
  return null;
}
function hdTick(bot) {
  try {
    hoiTheoNhip(bot);
    if (bot.chiSo) {
      const [kHp, kMp] = thuocCap(bot);
      _gnUongKhiCan(bot, kHp, kMp);
    }
    if (bot.hd) {
      // Nhường hoạt động theo giờ: bot đang cày dài (Sát thủ/Dã Tẩu/Minh Chủ/chờ ải) thì thoát
      // để tham gia hoạt động có cửa giờ; mỗi đợt chỉ nhường 1 lần (khỏi vào-ra liên tục).
      // Xoay tua: bot đang đánh Boss 20:30 phải nhường trận TK 22:00 (§5.2) — code cũ chỉ nhường việc dài.
      if (XOAY.bat && bot.hd.loai === "btg" && xoayTk22DangMo()) { bot.hdNhuong = "tk22"; return ketThucHd(bot, "nhường Tống Kim 22:00"); }
      if (bot.hd.loai === "sat" || bot.hd.loai === "dt" || bot.hd.loai === "mc" || (bot.hd.loai === "va" && bot.hd.gd !== "danh")) {
        const k = hdCoUuTien(bot);
        if (k) { bot.hdNhuong = k; return ketThucHd(bot, "nhường hoạt động giờ"); }
      }
      // Cắt cứng 21:50: mọi hoạt động (trừ chính trận TK) dừng để về tập trung (§5.2); việc dài bị cắt ghi lý do chặn TK, không tính chưa xong.
      if (XOAY.bat && bot.hd.loai !== "tk" && xoayPhut() >= XOAY.catCungPhut && xoayPhut() < XOAY.ketThucPhut) {
        if (bot.hd.loai === "sat" || bot.hd.loai === "dt" || bot.hd.loai === "mc" || bot.hd.loai === "va") bot.xoayCat = { ...(bot.xoayCat || {}), [bot.hd.loai]: ngayVN() };
        return ketThucHd(bot, "cắt cứng 21:50 — về Tống Kim");
      }
      if (Date.now() - bot.hd.batDau > 45 * 60 * 1000) return ketThucHd(bot, "quá giờ");
      const fn = { tk: hdTkTick, ph: hdPhTick, btg: hdBtgTick, sn: hdSnTick, rtb: hdRtbTick, pld: hdPldTick, sat: hdSatTick, dt: hdDtTick, mc: hdMcTick, va: hdVaTick }[bot.hd.loai];
      if (fn) fn(bot);
      else ketThucHd(bot, "loại lạ");
      hienDien(bot);
    }
  } catch (e) { log(`hoạt động lỗi (${bot.h.name}):`, e.message); ketThucHd(bot, "lỗi: " + e.message); }
}

// ----- việc ở thành: sửa đồ, nâng chiêu, luyện, Phú Quý, online/phúc duyên -----
function suaDo(bot) { // sửa độ bền <= mốc cảnh báo (LUAT.sua.bao=5) bằng đúng phí của game, chỉ khi về thành
  const bao = (DO.LUAT && DO.LUAT.sua && DO.LUAT.sua.bao) || 5;
  for (const slot of Object.keys(bot.h.equip || {})) {
    const it = bot.h.equip[slot];
    if (!it || it.ben == null || it.ben > bao) continue;
    try { DO.lam(bot.h, { act: "sua", slot }, bot.key, bot.fakeTk); log(`sửa đồ ${slot} (${bot.h.name})`); }
    catch (e) { log(`sửa đồ ${slot} lỗi (${bot.h.name}):`, e.message); }
  }
}
function boSungChieu(bot) { // nâng chiêu ĐÃ CÓ về đúng bảng phái, trong ngân sách điểm còn lại, kẹp trần — không mở chiêu mới, không cho điểm
  try {
    const tab = bot.tab, h = bot.h;
    let dung = 0;
    try { dung = DO.diemDaDung(h); } catch { dung = 0; }
    const tong = ((h.lvl | 0) - 1) + (h.mt | 0);
    let con = Math.max(0, tong - dung);
    if (con <= 0) return;
    for (const [idS, cap] of Object.entries(tab.skills || {})) {
      const id = +idS, co = (h.skills[id] | 0);
      if (co >= cap || co <= 0) continue;
      const them = Math.min(cap - co, con);
      h.skills[id] = co + them; con -= them;
      if (con <= 0) break;
    }
    DO.hamChieu(h);
    log(`bổ sung chiêu (${bot.h.name}): còn ${con} điểm`);
  } catch (e) { log(`bổ sung chiêu lỗi (${bot.h.name}):`, e.message); }
}
function nopLuyen(bot) { // xả độ luyện đã ghi: luyenDon theo đợt <=150 + luyenKn theo exp tăng
  try {
    const zone = bot.cfg.zone;
    for (const [idS, so] of Object.entries(bot.luyenDem || {})) {
      const id = +idS;
      let con = so | 0;
      while (con > 0) {
        const don = Math.min(150, con);
        try { DO.luyenDon(bot.h, [[id, don]], zone); } catch (e) { log(`luyện đơn lỗi (${bot.h.name}):`, e.message); break; }
        con -= don;
      }
      bot.luyenDem[id] = 0;
    }
    const kn = (bot.stats.kn | 0) - (bot.knMoc | 0);
    if (kn > 0) { try { DO.luyenKn(bot.h, kn); } catch {} bot.knMoc = bot.stats.kn | 0; }
  } catch (e) { log(`nộp luyện lỗi (${bot.h.name}):`, e.message); }
}
function phuQuyTown(bot) { // mua hộp ở Thần Tài + dùng + nhận thưởng, đúng luật PQ (1 Xu/hộp, cấp>=60, <10 lần/đợt)
  try {
    const CF = PQ().CF;
    let hop = bot.h.bag.filter((o) => o.k === (CF.mon || "ms:2402")).reduce((s, o) => s + (o.n || 1), 0);
    const xu = bot.h.xu | 0;
    if (hop < 1 && xu >= (CF.gia || 1) && (bot.h.lvl | 0) >= (CF.cap || 60)) {
      try { PQ().lam(bot.h, { viec: "mua", n: 1 }, bot.cfg.acct); hop = 1; } catch (e) { log(`mua Phú Quý lỗi (${bot.h.name}):`, e.message); }
    }
    if (hop >= 1) {
      const o = bot.h.bag.find((x) => x.k === (CF.mon || "ms:2402"));
      if (o) { try { DO.lam(bot.h, { act: "dung", so: 10 + ri(0, 89), u: o.u }, bot.key, bot.fakeTk); } catch (e) { log(`dùng Phú Quý lỗi (${bot.h.name}):`, e.message); } }
    }
    try { PQ().lam(bot.h, { viec: "nhanThuong" }, bot.cfg.acct); } catch {}
    try { PQ().lam(bot.h, { viec: "nhanDb" }, bot.cfg.acct); } catch {}
  } catch (e) { log(`Phú Quý lỗi (${bot.h.name}):`, e.message); }
}
// Mua bình bằng lượng farm được (đúng đường mua ở tiệm của người chơi — DO.lam "mua"):
// mua tới 20 bình mỗi loại, chỉ mua đủ tiền, thiếu tiền thì mua ít / không mua, không cấp bù.
// (Sửa lỗ hổng P2: trước đây nạp đầy 20+20 bằng themChong không trừ tiền.)
// Giữ dự trữ (Huy lệnh 23:53 28/11/2026): chỉ tiêu phần vàng trên mức dự trữ duTru (tiền thuốc
// 1 chuyến × 1,5) để còn sửa đồ/nâng cấp — không mua tới sạch tiền; sắp hết bình (< 6) thì mua
// khẩn cấp tới 6, vẫn chừa 50 lượng.
function muaBinh(bot) {
  const h = bot.h, [kHp, kMp] = thuocCap(bot);
  const duTruMua = KT.duTru(bot);
  for (const k of [kHp, kMp]) {
    const x = BY.get(k); if (!x) continue;
    const co = soThuoc(bot, k), can = Math.max(0, 20 - co);
    if (can <= 0) continue;
    const gia1 = x.gia | 0; if (!(gia1 > 0)) continue;
    let n = Math.min(can, Math.floor(Math.max(0, (h.gold | 0) - duTruMua) / gia1));
    if (n < 1 && co < 6) n = Math.min(can, Math.floor(Math.max(0, (h.gold | 0) - 50) / gia1));
    if (n < 1) continue;
    try {
      const truoc = h.gold | 0;
      DO.lam(h, { act: "mua", k, n }, bot.key, bot.fakeTk);
      ghiDoLuong(bot, "muaBinh", { k, n, gia: truoc - (h.gold | 0) });
      log(`mua ${n} ${x.n} (${h.name}): -${truoc - (h.gold | 0)} lượng`);
    } catch (e) { log(`mua bình lỗi (${h.name}):`, e.message); }
  }
}
// Mặc đồ rơi được: món tốt nhất đủ điều kiện vào ô trống / thay món yếu hơn — đúng đường mặc
// của người chơi (DO.lam "mac"/"thao", yeuCau chặn sai cấp bên trong). Đồ ngon còn lại để bày sạp.
function macDoRoi(bot) {
  const h = bot.h;
  const ung = [];
  for (const it of [...(h.bag || [])]) {
    const x = BY.get(it.k);
    if (!x || typeof x.t !== "number") continue;
    if (x.thuoc || x.ktc || x.phu) continue;
    if (it.kbh || it.het) continue;
    if (x.dung && x.dung.loai === "sach") continue;
    ung.push(it);
  }
  if (!ung.length) return;
  const lvYc = (it) => ((BY.get(it.k) || {}).lv | 0);
  const diemDong = (it) => (it.d || []).reduce((s, r) => s + (r[1] | 0), 0);
  ung.sort((a, b) => (lvYc(b) - lvYc(a)) || ((b.d || []).length - (a.d || []).length) || (diemDong(b) - diemDong(a)));
  let doi = false;
  for (const it of ung) {
    if (!h.bag.includes(it)) continue;
    const x = BY.get(it.k);
    let slot = DO.SLOT_OF[x.t]; if (!slot) continue;
    if (slot === "Ring1") slot = !h.equip.Ring1 ? "Ring1" : !h.equip.Ring2 ? "Ring2" : "Ring1";
    const cu = h.equip[slot];
    if (cu && (lvYc(cu) > lvYc(it) || (lvYc(cu) === lvYc(it) && ((cu.d || []).length >= (it.d || []).length)))) continue;
    if (cu) { try { DO.lam(h, { act: "thao", slot }, bot.key, bot.fakeTk); } catch { continue; } }
    try {
      DO.lam(h, { act: "mac", u: it.u, ...(slot === "Ring1" || slot === "Ring2" ? { slot } : {}) }, bot.key, bot.fakeTk);
      doi = true;
    } catch { /* không mặc được (sai cấp/giới/vũ khí): để túi, bày sạp sau */ }
  }
  if (doi) { DO.chuan(h); tinhChiSo(bot); }
}
// Mua ngựa ở tiệm bằng lượng farm: thang ngựa bán ở tiệm theo hệ (lv 20→72), con tốt nhất đủ cấp.
// Ngựa lv 80/150 (horse:51+, horse:131) KHÔNG bán ở tiệm — bot dừng ở ngựa lv 72, chờ nguồn khác.
const NGUA_CAP = [20, 25, 30, 35, 40, 45, 50, 55, 60, 72];
function capCuaNgua(k) {
  const m = /^horse:(\d+)$/.exec(String(k || ""));
  if (!m) return 0;
  const n = +m[1];
  if (n > 50) return 150; // ngựa đặc biệt (mã bài/KTC), không bán ở tiệm
  return NGUA_CAP[(n - 1) % 10] || 0;
}
function muaNgua(bot) {
  const h = bot.h, s = h.series | 0;
  if (!(s >= 0 && s <= 4)) return;
  const lvl = h.lvl | 0;
  let muc = -1;
  for (let i = 0; i < NGUA_CAP.length; i++) if (lvl >= NGUA_CAP[i]) muc = i;
  if (muc < 0) return; // chưa đủ cấp cưỡi ngựa
  const khoa = "horse:" + (s * 10 + muc + 1);
  let co = 0;
  for (const it of [...(h.bag || []), ...Object.values(h.equip || {})]) {
    if (it && typeof it.k === "string" && it.k.startsWith("horse:")) co = Math.max(co, capCuaNgua(it.k));
  }
  if (co >= NGUA_CAP[muc]) return; // đã có ngựa ngang / hơn
  try {
    const truoc = h.gold | 0;
    DO.lam(h, { act: "mua", k: khoa, n: 1 }, bot.key, bot.fakeTk);
    ghiDoLuong(bot, "muaNgua", { k: khoa, gia: truoc - (h.gold | 0) });
    log(`mua ngựa ${khoa} (${h.name}): -${truoc - (h.gold | 0)} lượng`);
  } catch { /* chưa đủ tiền / túi đầy: để chuyến sau, không cấp bù */ }
}
// Học sách luyện rơi/mua được (đúng đường đọc sách của người chơi — DO.lam "dung" -> dungVat case "sach";
// gọi thẳng act "sach" thì lam không nhận, rơi "Không rõ việc gì" — lỗi cũ lặng lẽ từ trước, sửa 27/11/2026):
// đúng phái, đủ cấp, chưa học. Không có sách thì không có chiêu luyện — như người chơi mới.
function hocSach(bot) {
  const h = bot.h;
  for (const it of [...(h.bag || [])]) {
    const x = BY.get(it.k), d = x && x.dung;
    if (!d || d.loai !== "sach" || !d.chieu) continue;
    if (d.phai !== +h.fac) continue;
    if ((h.lvl | 0) < (d.cap | 0)) continue;
    if ((h.books || []).includes(+d.chieu)) continue;
    try { DO.lam(h, { act: "dung", u: it.u }, bot.key, bot.fakeTk); log(`học sách chiêu ${d.chieu} (${h.name})`); }
    catch (e) { log(`học sách lỗi (${h.name}):`, e.message); }
  }
}
function nhanThuongDangNhap(bot) { // thưởng đăng nhập ngày (Xu) — đúng luật thuongDN (do.js): 1 lần/tài khoản/ngày, chuỗi theo nhân vật; quá 42 ngày: trả 5 Xu lấy 60 Xu, không đủ Xu thì về lại ngày 1. Ghi vào bot.tk THẬT (luu() ngay sau viecThanh mới bền; fakeTk chỉ là shim, không ghi).
  try {
    const h = bot.h, tk = bot.tk;
    if (!h || !tk) return;
    const xem = DO.thuongDN(h, tk, {});
    if (!xem || !xem.tt || xem.tt.da) return;
    const n = xem.tt.n | 0;
    const b = n >= 43 ? ((h.xu | 0) >= 5 ? { nhan: 42, chon: "tra" } : { nhan: 42, chon: "lai" }) : { nhan: n };
    const r = DO.thuongDN(h, tk, b);
    if (r && r.xu) log(`thưởng đăng nhập (${h.name}): +${r.xu} Xu (ngày ${n})`);
  } catch (e) { log(`thưởng đăng nhập lỗi (${bot.h && bot.h.name}):`, e.message); }
}
function dungLaHan(bot) { // Thiết La Hán ms:23 — đúng luật case laHan (do.js): cấp ≤ 180, tối đa 10 quyển + trần kinh nghiệm/ngày; chạm trần thì case ném lỗi, dừng, để mai.
  const h = bot.h;
  if (!h || (h.lvl | 0) > 180) return;
  for (let i = 0; i < GN_LA_HAN_TOI_DA; i++) { // giong nguoi: dung tung quyen, toi da 3/chuyen (tong dung khong doi theo thoi gian)
    const o = (h.bag || []).find((x) => x.k === "ms:23");
    if (!o) return;
    try { DO.lam(h, { act: "dung", u: o.u }, bot.key, bot.fakeTk); }
    catch { return; }
  }
}
function _gnViecHet(bot) { // than viecThanh cu, chay het 1 lan (chi nhanh cham-tran dung; nhanh ve dung lich ben duoi)
 // chạy 1 lần mỗi lần về thành, trước khi lưu
  try { ONL().dem(bot.h, bot.key, true); } catch {}
  try { ONL().lam(bot.h, bot.key, { viec: "nhan" }); } catch {}
  try { PD().lam(bot.h, bot.key, { viec: "nhan" }); } catch {}
  nhanThuongDangNhap(bot); dungLaHan(bot);
  dongBoCap(bot); suaDo(bot); macDoRoi(bot);
  // Kinh tế bot (Huy chốt 00:36 27/11/2026): mặc đồ hơn theo S2, bán rác + bán thừa cho NPC
  // (lệnh 01:49 27/11/2026 + 23:53 28/11/2026), mua bình giữ dự trữ, quét sạp người khác mua
  // món nâng cấp/sách. Thứ tự: mặc trước -> bán sau -> mua bình bằng tiền vừa bán ngay trong
  // chuyến này -> mua ngựa/học sách -> quét sạp bằng phần còn lại.
  // Lỗi kinh tế không được kẹt chuyến về thành: bắt riêng từng bước.
  let doiKT = 0;
  try { doiKT += KT.quyetDinh(bot); } catch (e) { log(`quyết định kinh tế lỗi (${bot.h.name}):`, e.message); }
  try { KT.banRac(bot); } catch (e) { log(`bán rác lỗi (${bot.h.name}):`, e.message); }
  try { KT.banThua(bot); } catch (e) { log(`bán thừa lỗi (${bot.h.name}):`, e.message); }
  try { muaBinh(bot); } catch (e) { log(`mua bình lỗi (${bot.h.name}):`, e.message); }
  muaNgua(bot); hocSach(bot);
  try { doiKT += KT.quetSapMua(bot); } catch (e) { log(`quét sạp mua lỗi (${bot.h.name}):`, e.message); }
  if (doiKT) { try { DO.chuan(bot.h); tinhChiSo(bot); } catch (e) { log(`làm mới chỉ số lỗi (${bot.h.name}):`, e.message); } }
  boSungChieu(bot); nopLuyen(bot); phuQuyTown(bot);
}
function viecThanh(bot, chayHet) { // ve thanh: dung, xuong ngua, roi lam tung viec 1 nhip/viec + cho giua cac viec
  // Thu tu viec + noi dung tung viec giu nguyen _gnViecHet; chi tach thoi gian thuc hien. Tra true khi xong het.
  if (chayHet) { bot._gnViec = null; _gnViecHet(bot); return true; }
  if (!bot._gnViec) bot._gnViec = { i: 0, doiKT: 0, ds: GN_VIEC_DS };
  const Q = bot._gnViec;
  if (Q.i >= Q.ds.length) { bot._gnViec = null; return true; }
  const ten = Q.ds[Q.i];
  if (!_gnChoKhoa(bot, "viec:" + ten, 500, 1600)) return false;
  try { GN_VIEC_JOB[ten](bot, Q); } catch (e) { log(`việc thành ${ten} lỗi (${bot.h.name}):`, e.message); }
  Q.i++;
  if (Q.i >= Q.ds.length) { bot._gnViec = null; return true; }
  return false;
}


// ---------- bang hội (Huy lệnh 16:08–16:09 28/11/2026) ----------
// Bot như người chơi thật trong hệ bang hội: nửa đầu dàn bot vào Đại Tống (phe Chánh), nửa sau
// vào Đại Kim (phe Tà). Đổi quy tắc chia chỉ cần sửa 1 chỗ: BANG_BOT / RANH_BANG_CU ở dưới.
// Bang chủ vẫn là người chơi thật (TYT1/TNT1); bot chỉ làm thành viên (cv "de" — bang-hoi.js
// vaoBangBot). Nhãn bang, danh sách thành viên, đếm online, chat bang đều đi đường chung của
// người chơi (the-gioi.js nhip/chat/dangChoi, bang-hoi.js nhan/xemCua) nên tự hiện như người chơi.
const BANG_BOT = ["Đại Tống", "Đại Kim"];
// Ranh bang của 170 bot GỐC (85/85) — đóng băng: bot mới PHẢI ghi cfg.bang, không thì ranh
// nửa-dàn theo số bot hiện tại sẽ xô bot cũ idx 85-99 sang Đại Tống (máy chủ thử đã thấy
// 115/85). Trên live bot cũ giữ bang cũ nhờ vaoBangBot daCo; ranh này để bangDuKien +
// chia party đúng 104/104 cả ở scratch lẫn live.
const RANH_BANG_CU = 85;
const bangCuaCfg = (cfg, idx) => {
  const bang = cfg ? cfg.bang : null;
  if (bang === 0 || bang === 1) return bang;
  return idx < RANH_BANG_CU ? 0 : 1;
};
// Bang của bot: cfg.bang (0/1) nếu ghi rõ trong config; không ghi thì theo ranh 85 gốc.
const bangCuaBot = (bot) => BANG_BOT[bangCuaCfg(bot && bot.cfg, bot && bot.idx)];
// 26 party điều phối (Huy chốt 29/11/2026: mỗi bang 104 acc = 13 team, mỗi team đúng 8
// người — trần tổ đội to-doi.js: MAX_TEAM_MEMBER 7 đội viên + đội trưởng = 8). Party 0-12
// Đại Tống, 13-25 Đại Kim; trong bang xếp theo idx, 8 người/party, không party lẻ.
// Chỉ là nhóm điều phối cho tập trung/điều đội — KHÔNG lập party thật (to-doi): party thật
// cần đội trưởng đủ cấp thống soái, và Vượt Ải vẫn lập đội 3 theo idx%3 (đừng phá).
const PARTY_CUA = (() => {
  const m = new Map(), dem = [0, 0];
  (CFG.bots || []).forEach((c, i) => { const g = bangCuaCfg(c, i); m.set(c.acct, g * 13 + Math.floor(dem[g]++ / 8)); });
  return m;
})();
const partyCuaBot = (acct) => PARTY_CUA.get(acct);
function vaoBang(bot) {
  if (bot._bangOk) return;
  try {
    const r = BH().vaoBangBot(bot.cfg.acct, 0, bot.h.name, bangCuaBot(bot));
    if (r.vao || r.daCo) bot._bangOk = true;
  } catch (e) { log(`vào bang lỗi (${bot.h.name}):`, e.message); }
}

// ---------- vòng đời ----------
function test1DangChoi() {
  try { return !!TG.dangChoi("test1"); }
  catch { return false; }
}
function khoiTaoBot(cfg, idx, nameSet) {
  // CAP1 (mặc định): tạo mới từ cấp 1, không cấp phát. CAP1=0: đường cũ MAXPING cấp 200 (chỉ hồi quy/rollback).
  const { tk, h, moi } = CAP1 ? taoBotCap1(cfg, nameSet) : taoBot(cfg, BC.bangChieu(cfg.fac, cfg.eqt), nameSet);
  const tab = BC.bangChieu(cfg.fac, cfg.eqt, h.lvl, new Set(h.books || []));
  const bot = { cfg, tab, tk, h, idx, party: partyCuaBot(cfg.acct), fakeTk: { ten: cfg.acct, admin: false, nv: [h] }, key: cfg.acct + "|0",
    zone: cfg.zone, x: cfg.cx, y: cfg.cy, dir: 2, act: "stand", mode: "luyen", kills: 0, cd: {}, mucTieu: null,
    _gnNgua: true, _gnNguaLuc: 0,
    vongChieu: 0, danhBatDau: 0, danhTuChoi: 0, gocX: cfg.cx, gocY: cfg.cy, chetLuc: 0, lastTin: null, atkN: 0, px: cfg.cx, py: cfg.cy,
    traLoiDen: 0, traLoiChung: 0, stallDen: 0, stallSpot: null, lastDanhNguoi: null, potHp: null, potMp: null, buffs: new Map(),
    hd: null, hdNgay: {}, luyenDem: {}, knMoc: 0, hdSeq: 0, hdNhuong: "", hdNghi: {},
    tabLvl: h.lvl | 0, capDaDongBo: h.lvl | 0, daMoSapNghi: false, baiTrain: null, nghiDiLai: false, nghiDen: 0, stallVong: 0, nghiCho: false, veChoDen: 0, _xmHa: 0, _xmEp: false, _chetLich: [], _baiTu: 0, _baiGiet0: 0, _baiBo0: 0, // H2: truong chu ky filler cua "nghi" + v2: xoay tua / ha bac
    stats: { giet: 0, kn: 0, nhat: 0, tienNhat: 0, bo: 0, thuoc: 0, ban: 0, danhThuong: 0, nhanDon: 0, gay: 0, gayNguoi: 0, gietThat: 0 }, moi };
  chuanChieu(bot);
  capNhatBai(bot);
  const T = baiTrain(bot);
  const kpK = tkKep(T.zone, T.cx, T.cy);
  bot.zone = T.zone; bot.x = kpK[0]; bot.y = kpK[1]; bot.gocX = kpK[0]; bot.gocY = kpK[1]; bot.px = kpK[0]; bot.py = kpK[1];
  DO.baiNay(bot.key, bot.zone);
  tinhChiSo(bot);
  return bot;
}
function batDau() {
  if (bots.length) return { ok: true, daChay: true, soBot: bots.length };
  if (test1DangChoi()) {
    const err = new Error("test1 đang chơi — không chạy NPC để khỏi động vào phiên của Huy; thử lại sau 60 giây");
    err.code = "test1-dang-choi";
    throw err;
  }
  const nameSet = new Set();
  try {
    for (const ten of D.dsTk()) { const t = D.docTk(ten); if (t && t.nv && t.nv[0]) nameSet.add(D.khoaTen(t.nv[0].name)); }
  } catch (e) { log("quét tên lỗi:", e.message); }
  // Huy lệnh 30/11/2026: mỗi bên đúng 64 — chia đều theo bang thay vì lấy N con đầu danh sách
  // (85 con đầu toàn Đại Tống nên lấy 128 con đầu sẽ lệch 85/43). Quota mỗi bên = nửa tổng
  // (bên 0 nhận phần lẻ khi tổng lẻ): 128 → 64/64, 170 → 85/85, 208 → 104/104. Giữ nguyên idx
  // gốc của từng bot nên party/sóng tập trung không đổi.
  const DS_CHON = (() => { const lay = [[], []]; const han = [Math.ceil(SO_TOI_DA / 2), Math.floor(SO_TOI_DA / 2)]; CFG.bots.forEach((c, i) => { const g = bangCuaCfg(c, i); if (lay[g].length < han[g]) lay[g].push(i); }); return [...lay[0], ...lay[1]]; })();
  // Thứ tự party CHỈ tính trên dàn đang chạy (DS_CHON), không tính toàn config:
  // config có 26 party mà vòng tròn chỉ có 20 map — tính theo toàn config thì
  // base 20..25 đè lên base 0..5, 2 party chung 1 map rồi tràn dây chuyền
  // (drill v2 P0/P2: 16 map, party 16/18/19 lệch bãi). Đặt TRƯỚC vòng tạo bot
  // vì khoiTaoBot -> capNhatBai đã dùng partyBase ngay con đầu tiên.
  _PARTY_TT = [...new Set(DS_CHON.map((i) => partyCuaBot(CFG.bots[i].acct)).filter((p) => p != null))].sort((a, b) => a - b);
  const created = [], loi = [];
  for (const i of DS_CHON) {
    const cfg = CFG.bots[i];
    try { const bot = khoiTaoBot(cfg, i, nameSet); bots.push(bot); created.push(bot); }
    catch (e) { loi.push(`${cfg.acct}: ${e.message}`); log(`tạo bot lỗi (${cfg.acct}):`, e.message); }
  }
  if (!bots.length) throw new Error("Không tạo được bot nào: " + loi.join(" | "));
  if (loi.length) log(`cảnh báo: ${loi.length} bot không chạy:`, loi.join(" | "));
  for (const b of created) if (b.h && b.h.name) tenBot.add(b.h.name);
  // Vòng dưới chân bot chuyển sinh 10 (Huy lệnh 29/11/2026): bot ×10 chưa có dấu vongKieuRd thì gán ngẫu nhiên
  // chia đều cả dàn (tronVong — mỗi kiểu ~1/10), lưu bền — bot đã có kiểu/dấu thì giữ nguyên, không random lại.
  // Chạy 1 lần lúc boot, sau khi tạo bot; bot lên ×10 sau này được gán ngay lúc chuyển sinh (chuyen-sinh.js xacNhan).
  try {
    const CS = require("./chuyen-sinh");
    const can = bots.filter((b) => b.h && (b.h.reborn | 0) >= 10 && !b.h.vongKieuRd);
    const chia = CS.tronVong(can.length);
    let gan = 0;
    can.forEach((b, i) => { b.h.vongKieu = chia[i]; b.h.vongKieuRd = 1; try { luu(b); gan++; } catch (e) { log(`vòng chuyển sinh: lưu lỗi (${b.h.name}):`, e.message); } });
    if (can.length) log(`vòng chuyển sinh: gán ngẫu nhiên ${gan}/${can.length} bot ×10 chưa có kiểu (bot đã có kiểu giữ nguyên)`);
  } catch (e) { log("vòng chuyển sinh backfill lỗi:", e.message); }
  // Bang hội: cho cả dàn bot vào 2 bang (idempotent — đã là thành viên thì giữ nguyên);
  // thử lại mỗi 60 giây cho bot nào chưa vào được (bang chưa lập, đang chờ rời bang...).
  for (const b of bots) vaoBang(b);
  const vao = bots.filter((b) => b._bangOk);
  log(`vào bang: ${vao.length}/${bots.length} bot đã ở bang (${BANG_BOT.map((t) => `${t}: ${vao.filter((b) => bangCuaBot(b) === t).length}`).join(", ")})`);
  // Phân cụm (Huy lệnh 16:41 29/11/2026): in 1 dòng để kiểm boot — cụm tính theo (party, ca), không lưu trạng thái.
  try { const d = { train: 0, nhiemvu: 0, sanboss: 0, tat: 0 }; for (const b of bots) d[cumVai(b).vai]++; log(`phân cụm: ca ${cumCa()} — train ${d.train}, nhiệm vụ ${d.nhiemvu}, săn boss ${d.sanboss}${d.tat ? `, chưa phân ${d.tat}` : ""} (cụm ${CUM.ban ? "BẬT" : "TẮT"}, chat tám ${CUM.ban && CUM.chatTam ? "BẬT" : "TẮT"})`); } catch (e) { log("phân cụm: đếm lỗi:", e.message); }
  try { if (XOAY.bat) { let mn = 1e9, mx = -1; for (const b of bots) { xoayDongBo(b); if (b.xoayBatDauPhut < mn) mn = b.xoayBatDauPhut; if (b.xoayBatDauPhut > mx) mx = b.xoayBatDauPhut; } log(`xoay tua: BẬT — ${bots.length} bot, bắt đầu ${xoayHM(mn)}–${xoayHM(mx)} (pha party ${XOAY.phaBuoc} phút, tiểu đội ${XOAY.tieuDoiLech} phút, trong nhóm ${XOAY.trongNhomBuoc} phút), kết thúc ${xoayHM(XOAY.ketThucPhut)}`); } } catch (e) { log("xoay tua: đếm lỗi:", e.message); }
  timerBang = setInterval(() => { for (const b of bots) vaoBang(b); }, 60000);
  // Bot nhẹ 13/12/2026 (mẫu Unity Capacity1000: chia lát theo ngân sách): tick não chia 3 lát × 500ms
  // theo idx%3 thay vì dồn toàn bộ bot vào 1 lượt 1500ms (gai CPU/event-loop). Mỗi bot vẫn tick đúng
  // 1 lần/1500ms, tickN chỉ tăng khi đủ 1 vòng 3 lát nên mọi mốc định kỳ theo tickN giữ nguyên.
  let latTick = 0;
  timer = setInterval(() => {
    const lat = latTick++ % 3;
    if (lat === 0) tickN++;
    for (const b of bots) if (b.idx % 3 === lat) tickBot(b);
    if (lat === 2 && tickN % 4 === 0) tranQuetThanh();
  }, 500);
  let latN = 0;
  timerHien = setInterval(() => {
    const lat = latN++ % LAT;
    for (const b of bots) if (b.idx % LAT === lat) hienDien(b);
  }, 500);
  const zones = {};
  for (const b of bots) zones[b.zone] = (zones[b.zone] || 0) + 1;
  log(`đã chạy ${bots.length} NPC (${created.filter((b) => b.moi).length} mới tạo, ${created.length - created.filter((b) => b.moi).length} dùng lại) — bãi: ${Object.entries(zones).map(([z, n]) => `${DO.tenBai(+z) || z}:${n}`).join(", ")}`);
  return { ok: true, soBot: bots.length, zones };
}
function dung() {
  if (timer) clearInterval(timer);
  if (timerHien) clearInterval(timerHien);
  if (timerThu) clearInterval(timerThu);
  if (timerBang) clearInterval(timerBang);
  timer = timerHien = timerThu = timerBang = null;
  ht = null; htLanCuoi = 0; // hội thoại dang dở: dứt, khỏi giữ tham chiếu bot đã dừng
  for (const b of bots) {
    try { if (b.h.sap && b.h.sap.mo) dongSap(b); } catch {}
    try { luu(b); } catch {}
    try { TG.roi(b.cfg.acct); } catch {}
  }
  log(`đã dừng ${bots.length} NPC`);
  bots = [];
  tenBot.clear();
}
function trangThai() {
  const b0 = bots[0];
  if (!b0) return { bat: false, soBot: 0 };
  return {
    bat: true, soBot: bots.length, ten: b0.h.name, phai: FAC_TEN[b0.cfg.facKey], he: TEN_NHANH[b0.cfg.eqt],
    cap: b0.h.lvl, mode: b0.mode, zone: b0.zone, x: b0.x, y: b0.y, hp: Math.round(100 * (b0.hpCur || 0) / (b0.hpMax || 1)),
    mp: Math.round(100 * (b0.mpCur || 0) / (b0.mpMax || 1)),
    hpCur: b0.hpCur, hpMax: b0.hpMax, mpCur: b0.mpCur, mpMax: b0.mpMax,
    skills: { ...b0.h.skills }, vuKhi: b0.chiSo ? b0.chiSo.wk : null, mucTieu: b0.mucTieu,
    lastDanhNguoi: b0.lastDanhNguoi, kills: b0.kills, stats: { ...b0.stats },
    gold: b0.h.gold, xu: b0.h.xu, oTrong: N.oTrong(b0.h), thuoc: { hp: soThuoc(b0, THUOC_HP), mp: soThuoc(b0, THUOC_MP) },
    sap: !!(b0.h.sap && b0.h.sap.mo),
    bots: bots.map((b) => ({ ten: b.h.name, phai: FAC_TEN[b.cfg.facKey], he: TEN_NHANH[b.cfg.eqt], mode: b.mode, zone: b.zone, x: b.x, y: b.y, kills: b.kills, hp: Math.round(100 * (b.hpCur || 0) / (b.hpMax || 1)) })),
  };
}
function tuDong() {
  if (CO.doc("VL_NPC_CHOI") !== "1") return null;
  try { batDau(); }
  catch (e) {
    if (e.code === "test1-dang-choi") {
      log(e.message);
      if (!timerThu) timerThu = setInterval(() => {
        if (bots.length) { clearInterval(timerThu); timerThu = null; return; }
        try { batDau(); clearInterval(timerThu); timerThu = null; log("test1 đã rời — NPC bắt đầu chạy"); }
        catch (e2) { if (e2.code !== "test1-dang-choi") { log("khởi động NPC lỗi:", e2.message); clearInterval(timerThu); timerThu = null; } }
      }, 60000);
      return null;
    }
    log("khởi động NPC lỗi:", e.message);
  }
  return null;
}

const B0 = () => bots[0] || null;
const TAB0 = () => BC.bangChieu(0, 2);
// ----- Bảng điều khiển bot (F10 — may-chu/bot-dieu-khien.js): snapshot chỉ đọc + lệnh ngoài -----
// tomTatBot: CHỈ ĐỌC — dựng object từ trạng thái trong bộ nhớ, không gọi ghi tệp, không đổi h.
function tomTatBot(bot) {
  if (!bot || !bot.h) return null;
  const h = bot.h, D = h.daTau || {};
  let ct = null; try { ct = DT().chiTiet(h); } catch {}
  const daTau = ct
    ? { xongNgay: ct.xongNgay | 0, nhanNgay: ct.nhanNgay | 0, thu: ct.thu | 0, buoc: ct.buoc | 0, tienDo: ct.tienDo || null }
    : { xongNgay: 0, nhanNgay: 0, thu: 0, buoc: D.buoc | 0, tienDo: null };
  let tl = null; try { tl = TLAM().tomTat(h); } catch {}
  const tuLam = tl ? { dt: tl.dt | 0, st: tl.st | 0 } : { dt: 0, st: 0 };
  let oTrong = 0; try { oTrong = N.oTrong(h); } catch {}
  // Trường CỘNG THÊM cho tầng tổ đội / chi tiết bot (28/11/2026, lệnh tổ đội): không đổi trường đã có.
  // Bang KHÔNG nằm trong h — bang-hoi.js lưu ở bảng DL.bang[].tv (khóa tk+ô 0), đọc qua idCua/bangTheoId
  // (chỉ đọc, O(1)); chưa vào bang nào thì bang = null (client hiện "—"). bangDuKien là quy tắc chia của
  // npc-choi.js (bangCuaBot: cfg.bang, không thì ranh 85 gốc) — dùng để chia tổ đội khi bang thật chưa có.
  // party: nhóm điều phối 26 party (0-12 Đại Tống, 13-25 Đại Kim, 8 người/party) cho tập trung/điều đội.
  let bang = null; try { const id = BH().idCua(bot.cfg.acct, 0); const B = id != null ? BH().bangTheoId(id) : null; bang = B ? B.ten : null; } catch {}
  const ng = bot.hdNghi || {};
  const cum = cumVai(bot); // phân cụm (Huy lệnh 16:41 29/11/2026) — chỉ đọc, không đổi hành vi
  return { acct: bot.cfg.acct, idx: bot.idx | 0, ten: h.name, phai: FAC_TEN[bot.cfg.facKey], lvl: h.lvl | 0, xu: h.xu | 0,
    gold: h.gold | 0, mode: bot.mode, act: bot.act || null, hdLoai: bot.hd ? bot.hd.loai : null, hdDem: bot.hd ? (bot.hd.dem | 0) : 0,
    daTau, tuLam, nghiDen: ng.dt || 0, nghi: { sat: ng.sat || 0, dt: ng.dt || 0, mc: ng.mc || 0, va: ng.va || 0 }, oTrong,
    lenh: bot.lenhNgoai ? bot.lenhNgoai.loai : null,
    tamDung: !!bot._dungTam, nao: naoDuocChay() ? "bat" : "tat", // Pha 0: khung não — não chưa có nên nao luôn "tat" khi cổng đóng.
    bang, bangDuKien: bangCuaBot(bot), bangOk: !!bot._bangOk, party: bot.party == null ? null : bot.party,
    cum: cum.vai, cumNhom: cum.nhom, cumCa: cum.ca,
    xoay: XOAY.bat ? { hang: bot.xoayHang || null, chiSo: bot.xoayChiSo || 0, batDauPhut: bot.xoayBatDauPhut || null, batKip: !!bot.xoayBatKip, chan: bot.xoayChan || {} } : null,
    zone: bot.zone | 0, x: Math.round(bot.x || 0), y: Math.round(bot.y || 0), zoneGoc: bot.cfg.zone | 0,
    facKey: bot.cfg.facKey, series: bot.cfg.series, eqt: bot.cfg.eqt, he: TEN_NHANH[bot.cfg.eqt] || null };
}
const layTatBot = () => bots; // chỉ đọc — mảng bots theo định nghĩa chỉ chứa bot, không có tài khoản người chơi
const layBotTheoIdx = (i) => { const n = Number(i); return Number.isInteger(n) && n >= 0 ? (bots[n] || null) : null; };
// Đặt / xóa lệnh ngoài trên bot (lenh = {loai, luc} | null để xóa). Tìm trong bots[] — ngoài dàn bot thì trả null.
function raLenhBot(acctHoacIdx, lenh) {
  let bot = null;
  if (typeof acctHoacIdx === "string")
    bot = bots.find((b) => b.cfg.acct === acctHoacIdx || (b.tk && b.tk.ten === acctHoacIdx)) || null;
  if (!bot && (typeof acctHoacIdx === "number" || /^\d+$/.test(String(acctHoacIdx)))) bot = bots[+acctHoacIdx] || null;
  if (!bot) return null;
  if (lenh == null) delete bot.lenhNgoai; else bot.lenhNgoai = lenh;
  return bot;
}

// ---------- KHUNG NÃO PHA 0 (QĐ-7/QĐ-12 — chỉ khung + cổng, CHƯA có não để nối) ----------
// Não mặc định TẮT (D2): cổng naoDuocChay() chỉ mở khi VL_NAO_BOT=1 VÀ kill-switch chưa chốt.
// Chưa có code não nào gọi cổng này — cổng luôn đóng cho tới khi Pha 1 nối não vào.
// Kill-switch chốt cứng: naoKillSwitch() đặt naoKill=true, cổng đóng cho tới khi khởi động lại máy chủ.
// Dừng 1 bot: cờ bot._dungTam — tickBot trả về ngay ở đầu nhịp, bot giữ nguyên trạng thái trong
// bộ nhớ (không lưu, không rời game, không mất hoạt động dở). Mở lại bằng naoMoBot().
// Mọi lệnh ghi đều qua nhật ký kiểm tra bền (nhatKyDK + NK "qt") như các lệnh điều khiển khác.
let naoKill = false;
function naoDuocChay() { return !naoKill && CO.doc("VL_NAO_BOT") === "1"; }
function naoTrangThai() {
  return { bat: naoDuocChay(), kill: naoKill, env: CO.doc("VL_NAO_BOT") || null,
    cheDo: "utility (Pha 1: loi nao)", soBot: bots.length,
    tamDung: bots.filter((b) => b._dungTam).length };
}
function naoChiTiet(bot) { // Pha 1: xem não 1 bot (QĐ-12) — chỉ đọc, không đổi trạng thái
  if (!bot) return null;
  try { return NAO().tomTat(bot); } catch { return null; }
}
function naoKillSwitch(nguon) {
  naoKill = true;
  nhatKyDK({ lenh: "nao-kill", nguon: nguon || "?" });
  try { NK.ghi("qt", nguon || "nao", null, "Não bot: KILL-SWITCH — não TẮT cứng, cổng naoDuocChay() đóng cho tới khi khởi động lại máy chủ."); } catch {}
  return naoTrangThai();
}
function naoTimBot(acctHoacIdx) {
  let bot = null;
  if (typeof acctHoacIdx === "string")
    bot = bots.find((b) => b.cfg.acct === acctHoacIdx || (b.tk && b.tk.ten === acctHoacIdx)) || null;
  if (!bot && (typeof acctHoacIdx === "number" || /^\d+$/.test(String(acctHoacIdx)))) bot = bots[+acctHoacIdx] || null;
  return bot;
}
function naoDungBot(acctHoacIdx, nguon) {
  const bot = naoTimBot(acctHoacIdx);
  if (!bot) return null;
  bot._dungTam = true;
  nhatKyDK({ lenh: "nao-dung-bot", nguon: nguon || "?", acct: bot.cfg.acct, idx: bot.idx });
  try { NK.ghi("qt", nguon || "nao", null, `Não bot: tạm dừng ${bot.h.name} (${bot.cfg.acct}) — tickBot bỏ qua cho tới khi mở lại.`); } catch {}
  return bot;
}
function naoMoBot(acctHoacIdx, nguon) {
  const bot = naoTimBot(acctHoacIdx);
  if (!bot) return null;
  delete bot._dungTam;
  nhatKyDK({ lenh: "nao-mo-bot", nguon: nguon || "?", acct: bot.cfg.acct, idx: bot.idx });
  try { NK.ghi("qt", nguon || "nao", null, `Não bot: mở lại ${bot.h.name} (${bot.cfg.acct}).`); } catch {}
  return bot;
}
function naoDungDan(nguon) {
  let n = 0;
  for (const b of bots) { if (!b._dungTam) { b._dungTam = true; n++; } }
  nhatKyDK({ lenh: "nao-dung-dan", nguon: nguon || "?", soBot: n });
  try { NK.ghi("qt", nguon || "nao", null, `Não bot: tạm dừng cả dàn (${n} bot) — mở lại bằng mo-dan, không cần khởi động lại.`); } catch {}
  return { soBot: n };
}
function naoMoDan(nguon) {
  let n = 0;
  for (const b of bots) { if (b._dungTam) { delete b._dungTam; n++; } }
  nhatKyDK({ lenh: "nao-mo-dan", nguon: nguon || "?", soBot: n });
  try { NK.ghi("qt", nguon || "nao", null, `Não bot: mở lại cả dàn (${n} bot).`); } catch {}
  return { soBot: n };
}
function dungDan(nguon) { // Dừng HẲN cả dàn: gọi dung() có sẵn (xóa timer, lưu bot, rời game, bots=[]) — cần khởi động lại máy chủ để chạy lại.
  dung();
  nhatKyDK({ lenh: "nao-dung-han", nguon: nguon || "?" });
  try { NK.ghi("qt", nguon || "nao", null, "Não bot: dừng HẲN cả dàn — cần khởi động lại máy chủ để chạy lại."); } catch {}
  return { chay: false, soBot: 0 };
}

// ---------- ĐIỀU KHIỂN BOT TRAIN: bảng F10 (quanTri) + API khóa (dieuKhien) ----------
// Cùng 1 bộ xử lý, 2 cổng khác nhau: F10 qua cổng tk.admin (api.js), API khóa qua
// cổng VL_BOT_DIEU_KHIEN_KEY (api.js — không phiên, không tài khoản). Mọi lệnh GHI
// đều ghi nhật ký kiểm tra bền (nhatKyDK + NK "qt"), KHÔNG ghi khóa.
//   xem: trạng thái hiện tại (cài đặt + số bot/map + số bot/thành + vòng từng party + mode)
//   luu: { caiDat: {...} } — gộp từng phần, kiểm tra, lưu bền, áp dụng ngay
//   macDinh: về mặc định (giữ dichVong — vòng tay không bị kéo ngược)
//   xoayNgay: cả dàn tiến 1 vòng ngay (dichVong++, lưu bền)
//   veThanh: bot đang train thì về thành 1 chuyến (đường ve có sẵn, qua cổng trần)
//   diTrain: bot đang ở thành (ve/ban/veCho) thì ra bãi train ngay
function trangThaiBot() {
  const cd = caiDat();
  const demZone = {}, modeDem = {}, vongParty = {};
  for (const b of bots) {
    const z = b.baiTrain && b.baiTrain.zone;
    if (z != null) demZone[z] = (demZone[z] || 0) + 1;
    modeDem[b.mode] = (modeDem[b.mode] || 0) + 1;
    vongParty[b.party] = vongMapCua(b);
  }
  const tenZone = {};
  try { for (const z of tronHien()) { const zt = ZONE_TRAIN[z]; tenZone[z] = (zt && zt.ten) || ("bãi " + z); } } catch {}
  return { chay: bots.length > 0, soBot: bots.length, caiDat: { ...cd }, demZone, demThanh: demThanhTat(), modeDem, vongParty, tenZone, tranThanh: tranThanh() };
}
const _loiCD = (msg, code = 400) => { throw Object.assign(new Error(msg), { code }); };
function apCaiDat( patch, nguon ) {
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) _loiCD("Cài đặt gửi lên không đúng dạng.");
  const hop = kiemCaiDat({ ...caiDat(), ...patch });
  if (!hop.ok) _loiCD(hop.loi);
  luuCaiDat(hop.cd, nguon);
  nhatKyDK({ lenh: "luu", nguon: nguon || "?", caiDat: hop.cd });
  try { NK.ghi("qt", nguon || "bot-api", null, `Bot train: đổi cài đặt (xoay ${hop.cd.xoayBat ? "bật" : "tắt"} ${hop.cd.xoayPhut} phút, lệch ${hop.cd.xoayLechMs}ms, trần ${hop.cd.tranThanh}/thành, chờ ngoài ${hop.cd.choNgoai ? "bật" : "tắt"}, ${hop.cd.vongTron.length} map)`); } catch {}
  return { msg: "Đã lưu cài đặt bot train, áp dụng ngay, không cần khởi động lại.", caiDat: hop.cd };
}
function veThanhLenh(nguon) {
  let n = 0;
  for (const b of bots) {
    if (b.mode !== "luyen") continue;
    boMucTieu(b); b.mode = "ve"; b._gnViec = null; n++;
  }
  nhatKyDK({ lenh: "veThanh", nguon: nguon || "?", soBot: n });
  try { NK.ghi("qt", nguon || "bot-api", null, `Bot train: gọi ${n} bot đang train về thành 1 chuyến`); } catch {}
  return { msg: `Đã gọi ${n} bot đang train về thành 1 chuyến (qua cổng trần thành).`, soBot: n };
}
function diTrainLenh(nguon) {
  let n = 0;
  for (const b of bots) {
    if (!["ve", "ban", "veCho"].includes(b.mode)) continue;
    if (b.zone === thanhCua(b).zone || THANH_DEM.has(b.zone)) { boMucTieu(b); b.mode = "luyen"; b._gnViec = null; capNhatBai(b); veBaiTrain(b); n++; }
  }
  nhatKyDK({ lenh: "diTrain", nguon: nguon || "?", soBot: n });
  try { NK.ghi("qt", nguon || "bot-api", null, `Bot train: cho ${n} bot đang ở thành ra bãi train ngay`); } catch {}
  return { msg: `Đã cho ${n} bot đang ở thành ra bãi train ngay.`, soBot: n };
}
function quanTri(qt, b) {
  const viec = String((b && b.viec) || "xem");
  if (viec === "xem") return trangThaiBot();
  if (viec === "luu") return { ...apCaiDat(b.caiDat, qt && qt.ten), ...trangThaiBot() };
  if (viec === "macDinh") {
    const giu = caiDat().dichVong;
    const mac = CD_MAC_DINH(); mac.dichVong = giu;
    luuCaiDat(mac, qt && qt.ten);
    nhatKyDK({ lenh: "macDinh", nguon: (qt && qt.ten) || "?", caiDat: mac });
    return { msg: "Đã về cài đặt mặc định (giữ nguyên vòng tay đã xoay).", ...trangThaiBot() };
  }
  if (viec === "xoayNgay") return { ...xoayNgayLenh(qt && qt.ten), ...trangThaiBot() };
  if (viec === "veThanh") return { ...veThanhLenh(qt && qt.ten), ...trangThaiBot() };
  if (viec === "diTrain") return { ...diTrainLenh(qt && qt.ten), ...trangThaiBot() };
  _loiCD("Việc này không hợp lệ. Đừng bấm nữa.");
}
function xoayNgayLenh(nguon) {
  const cd = caiDat();
  const moi = { ...cd, dichVong: (cd.dichVong | 0) + 1 };
  luuCaiDat(moi, nguon);
  nhatKyDK({ lenh: "xoayNgay", nguon: nguon || "?", dichVong: moi.dichVong });
  try { NK.ghi("qt", nguon || "bot-api", null, `Bot train: xoay ngay 1 vòng (vòng tay ${moi.dichVong})`); } catch {}
  return { msg: "Cả dàn sẽ xoay sang map kế tiếp trong vòng tròn ngay khi rảnh (không qua thành).", dichVong: moi.dichVong };
}
function dieuKhien(b, ip) { // API khóa (api.js đã kiểm khóa): cùng việc như quanTri + ghi IP gọi
  const viec = String((b && b.viec) || "xem");
  const NGUON = "bot-api" + (ip && ip !== "?" ? "@" + ip : "");
  if (viec === "xem") return { ok: 1, ...trangThaiBot() };
  if (viec === "luu") return { ok: 1, ...apCaiDat(b.caiDat, NGUON), ...trangThaiBot() };
  if (viec === "macDinh") return { ok: 1, ...quanTri({ ten: NGUON }, { viec: "macDinh" }) };
  if (viec === "xoayNgay") return { ok: 1, ...xoayNgayLenh(NGUON), ...trangThaiBot() };
  if (viec === "veThanh") return { ok: 1, ...veThanhLenh(NGUON), ...trangThaiBot() };
  if (viec === "diTrain") return { ok: 1, ...diTrainLenh(NGUON), ...trangThaiBot() };
  _loiCD("Việc này không hợp lệ.");
}
module.exports = {
  batDau, dung, trangThai, tuDong, nhanDon, nhanBaoDon, layDanhCho,
  soBot: () => bots.length, // số bot đang chạy (nhẹ, không dựng object trạng thái) — đếm online (Huy chốt 16:21 28/11/2026: bot như người chơi thật, tính bot luôn)
  layBotTheoTen: (ten, tenNv) => bots.find((b) => b.tk && b.tk.ten === ten && b.h && b.h.name === tenNv) || null,
  layTatBot, layBotTheoIdx, tomTatBot, raLenhBot, // bảng điều khiển bot (chỉ đọc + lệnh ngoài; không phơi batDau/dung)
  naoDuocChay, naoTrangThai, naoKillSwitch, naoDungBot, naoMoBot, naoDungDan, naoMoDan, dungDan, naoChiTiet, // khung não Pha 0 (QĐ-7/QĐ-12) + xem não Pha 1 (QĐ-12)
  dichChuyen, buocToi, ketThucHd, dongSap, hoiDay, veBaiTrain, tkDiDuoc, // dàn cảnh test (dan-canh-test.js — chỉ thêm export, không đổi hàm)
  quanTri, dieuKhien, caiDat, ghiKiemTra: (o) => nhatKyDK(o), // điều khiển bot train: bảng F10 (quan-tri.js) + API khóa (api.js)
  ACCT: ACCT0, TEN: TEN0,
  _test: {
    layS: () => B0(),
    layTat: () => bots,
    tinhChiSo: () => { const b = B0(); if (b) tinhChiSo(b); },
    tinhChiSoCua,
    quaiMau: (id, lv) => { const b = B0(); return b ? quaiMau(b, id, lv) : null; },
    danhChieu: (id, muc) => { const b = B0(); return b ? donChieu(b, id, muc) : null; },
    danhThuong: (muc) => { const b = B0(); return b ? danhThuong(b, muc) : null; },
    chonChieu: (muc) => { const b = B0(); return b ? chonChieu(b, muc) : 0; },
    baoChieuBot,
    nhanDon,
    nhanBaoDon,
    layDanhCho,
    xuLyMotBao: (tk, h, hien, C, r, now) => xuLyMotBao(tk, h, hien, C, r, now),
    vongDanh: () => { const b = B0(); if (b) vongDanh(b); },
    quaiTanCong: () => { const b = B0(); if (b) quaiTanCong(b); },
    chetBot: (m) => { const b = B0(); if (b) chetBot(b, m); },
    chetBotI: (i, m) => { const b = bots[i]; if (b) chetBot(b, m || "drill"); }, // drill v2: giết 1 bot theo đúng đường chết thật (ghi _chetLich)
    laDoNgon: (it) => laDoNgon(it),
    chatLuongMon: (it) => chatLuongMon(it),
    uongThat: (k) => { const b = B0(); return b ? uongThat(b, k) : false; },
    hoiTheoNhip: () => { const b = B0(); if (b) hoiTheoNhip(b); },
    hoiDay: () => { const b = B0(); if (b) hoiDay(b); },
    // Trả lời chat khi được hỏi (chỉ kiểm chứng — sửa tàng hình 30/11/2026):
    // cùng đường code thật, không đổi hành vi; harness gọi trực tiếp thay vì qua nhịp.
    traLoi: (bot, msg) => traLoi(bot, msg),
    docTin: (bot, ds) => docTin(bot, ds),
    CHIEU: TAB0().skills, LUYEN_BOT: TAB0().luyen, SACH_BOT: TAB0().books, bangChieu: BC.bangChieu,
    // Helper theo chỉ số bot — chỉ phục vụ kiểm chứng, cùng đường code thật, không đổi hành vi.
    botAt: (i) => bots[i] || null,
    // Chống xuyên tường (chỉ kiểm chứng): lưới đi được + bước thật + đặt vị trí bot.
    diDuocI: (bai, x, y) => tkDiDuoc(bai, x, y),
    kepI: (bai, x, y) => tkKep(bai, x, y), // 23: kẹp đích về ô đi được theo lưới client
    thongI: (bai, ax, ay, bx, by) => tkThong(bai, ax, ay, bx, by), // 23: đoạn thẳng có thông theo luật client không
    diemTanI: (i, x, y, phe, key) => { const b = bots[i]; return b ? diemTan(b, x, y, phe, key) : null; },
    tkKetI: (i) => { const b = bots[i]; return b && b.hd ? (b.hd.tkKet | 0) : 0; },
    tkThongKeI: () => ({ ...TK_THONG_KE, bfsCache: TK_BFS.size, soaiToiDa: TK_SOAI_TOI_DA }), // B1/B2 (chỉ đo)
    buocToiI: (i, x, y, buoc) => { const b = bots[i]; if (!b) return null; const ox = b.x, oy = b.y; const toi = buocToi(b, x, y, buoc || 200); return { toi, ket: !!b.buocKet, x: b.x, y: b.y, dx: b.x - ox, dy: b.y - oy }; },
    datViTriI: (i, zone, x, y) => { const b = bots[i]; if (!b) return false; b.zone = zone; b.x = x; b.y = y; b.buocKet = false; return true; },
    tinhChiSoI: (i) => { const b = bots[i]; if (b) tinhChiSo(b); },
    chonChieuI: (i, muc) => { const b = bots[i]; return b ? chonChieu(b, muc) : 0; },
    danhBotI: (i, muc) => { const b = bots[i]; return b ? danhBot(b, muc) : null; },
    nhanDonI: (i, d) => { const b = bots[i]; return b ? nhanDonBot(b, d || {}) : { ok: false, lyDo: "khong-co-bot" }; },
    quaiMauI: (i, id, lv) => { const b = bots[i]; return b ? quaiMau(b, id, lv) : null; },
    vongDanhI: (i) => { const b = bots[i]; if (b) vongDanh(b); },
    uongThatI: (i, k) => { const b = bots[i]; return b ? uongThat(b, k) : false; },
    gnFlushI: (i) => { const b = bots[i]; if (b) _gnNhatFlush(b); },
    gnTrangThaiI: (i) => { const b = bots[i]; if (!b) return null; return { ngua: _gnDangCuoi(b), coNgua: _gnCoNgua(b), khoa: b._gnKhoa || null, choDen: b._gnChoDen || 0, roi: (b._gnRoi || []).length, muc: !!b._gnMuc }; },
    hoiTheoNhipI: (i) => { const b = bots[i]; if (b) hoiTheoNhip(b); },
    // Reset lv1 + hãm tốc (chỉ kiểm chứng): bảng bãi, tiến trình exp, trần ngày, việc ở thành.
    baiChoCap,
    tienTrinh: (i) => { const b = bots[i]; return b ? tienTrinh(b.h) : null; },
    hetTranI: (i) => { const b = bots[i]; return b ? hetTran(b) : null; },
    cumI: (i) => { const b = bots[i]; return b ? cumVai(b) : null; }, // phân cụm: {nhom, ca, vai}
    xoayI: (i) => { const b = bots[i]; if (!b) return null; xoayDongBo(b); return { bat: XOAY.bat, hang: b.xoayHang, chiSo: b.xoayChiSo, batDauPhut: b.xoayBatDauPhut, batKip: !!b.xoayBatKip, chan: b.xoayChan || {} }; }, // xoay tua: hàng đợi việc dài + lệch pha của bot
    naoTomTatI: (i) => { const b = bots[i]; return b ? naoChiTiet(b) : null; }, // Pha 1: xem não 1 bot (chỉ kiểm chứng)
    naoDatMucTieuI: (i, muc) => { const b = bots[i]; if (!b) return null; return NAO().datMucTieu(b, muc); }, // Pha 1: đặt mục tiêu dài hạn (chỉ kiểm chứng)
    naoGhiNhanI: (i, loai, nd) => { const b = bots[i]; if (!b) return null; return NAO().ghiNhanKienThuc(b, loai, nd); }, // Pha 1: báo cáo kiến thức (chỉ kiểm chứng)
    naoDocI: () => NAO().docKienThuc(), // Pha 1: đọc bảng kiến thức chung đã duyệt (chỉ kiểm chứng)
    naoXaI: () => NAO().xaKienThuc(true), // Pha 1: xả bền bảng kiến thức ngay (chỉ kiểm chứng)
    naoNghiI: (i, tick) => { const b = bots[i]; if (!b) return false; return NAO().nghiNhip(b, tick); }, // Pha 1: nhịp nghỉ (chỉ kiểm chứng)
    naoRutI: (i, hpFrac, neoL) => { const b = bots[i]; if (!b) return null; return NAO().danhGiaRut(b, hpFrac, neoL || null); }, // Pha 1: quyết định rút (chỉ kiểm chứng)
    naoThuTuI: (i, hang) => { const b = bots[i]; if (!b) return null; return NAO().thuTuViec(b, hang); }, // Pha 1: thứ tự việc dài (chỉ kiểm chứng)
    naoChieuI: (i) => { const b = bots[i]; if (!b) return null; return _gnChieuSapDung(b); }, // Pha 1: chiêu peek (chỉ kiểm chứng)
    naoDuocChayI: () => naoDuocChay(), // Pha 1: cổng não (chỉ kiểm chứng)
    cumDem: () => { const d = { train: 0, nhiemvu: 0, sanboss: 0, tat: 0 }; for (const b of bots) d[cumVai(b).vai]++; return { ...d, chatTam: chatTamDem, hoiThoai: htDem }; },
    // Hội thoại thế giới có tư duy (chỉ kiểm chứng — cùng đường code thật, không đổi hành vi):
    hoiThoaiI: () => (ht ? { a: ht.a.h.name, b: ht.b.h.name, luot: ht.lichSu.length, luotToiDa: ht.luotToiDa, chuDe: ht.chuDe, dangCho: !!ht.dangCho, lichSu: ht.lichSu.map((l) => ({ ...l })) } : null),
    hoiThoaiDemI: () => htDem,
    datModeI: (i, mode) => { const b = bots[i]; if (!b) return false; b.mode = mode; if (mode === "cho") b.stallDen = Date.now() + 600000; return true; }, // ép mode bot (drill hội thoại: cho + sạp còn hạn để tick giữ mode, khỏi lật về luyen ngay trong cùng nhịp)
    troChuyenTickI: (i) => { const b = bots[i]; if (!b) return false; troChuyenTick(b); return true; }, // gọi trực tiếp đường trigger hội thoại (cùng mẫu hook traLoi: cùng code thật, harness gọi thay nhịp)
    dongBoCapI: (i) => { const b = bots[i]; return b ? dongBoCap(b) : false; },
    muaBinhI: (i) => { const b = bots[i]; if (b) muaBinh(b); },
    macDoRoiI: (i) => { const b = bots[i]; if (b) macDoRoi(b); },
    muaNguaI: (i) => { const b = bots[i]; if (b) muaNgua(b); },
    thuocCapI: (i) => { const b = bots[i]; return b ? thuocCap(b) : null; },
    capNhatBaiI: (i) => { const b = bots[i]; return b ? capNhatBai(b) : null; },
    baiTrainI: (i) => { const b = bots[i]; return b ? { ...(b.baiTrain || {}) } : null; },
    tranDemI: () => ({ cap: tranThanh(), dem: demThanhTat() }),
    ungVienI: (i) => { const b = bots[i]; return b ? ungVienXoay(b, vongMapCua(b), b._xmHa | 0) : []; },
    xoayMapI: (i) => { const b = bots[i]; if (!b) return null; return { party: b.party, base: partyBase(b), vong: vongMapCua(b), ha: b._xmHa | 0, tron: tronHien(), bai: { ...(b.baiTrain || {}) }, chetLich: (b._chetLich || []).slice() }; },
    caiDatI: () => ({ ...caiDat() }),
    vongTronI: () => tronHien(),
  },
};
