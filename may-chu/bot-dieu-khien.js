// Bảng điều khiển NPC bot — máy chủ (F10 → Bot điều khiển).
//   quanTri(qt, b) — qt = tài khoản quản trị đã qua cổng api.js (403 acc thường + khóa mk2),
//   KHÔNG tự kiểm tra admin ở đây (tin cổng, như mọi module quản trị khác — xem KHAO-SAT.md §2.2).
//   viec: "xem" | "doi" | "xem-bot" | "lenh" | "xoa-lenh" | "nao" | "nao-kill" | "dung-bot" | "mo-bot" | "dung-dan" | "mo-dan" | "dung-han"  (hợp đồng đầy đủ ở cuối file).
//   Lệnh chỉ đặt cờ bot.lenhNgoai trong bộ nhớ (mất khi khởi động lại máy chủ); npc-choi.js hdKiemTra
//   đọc cờ ở lần điều phối tới, chỉ khi bot rảnh — không cướp hoạt động đang làm, không gọi buocTu
//   trực tiếp từ API. Lỗi ném {code: 400, message} để api.js trả đúng mã.
//   Giai đoạn này KHÔNG làm: tự nhận thưởng thăng cấp, tự mở rương, đổi thứ tự ưu tiên Xu,
//   đổi trần 22,5 phút (cần Huy quyết riêng — KHAO-SAT.md §6).
//   Tổ đội (28/11/2026, lệnh bổ sung 23:58): dẫn xuất từ dữ liệu bot đang chạy — xem tinhDoi().
//   Một bot thuộc nhiều tổ đội cùng lúc (bang + bãi + phái + hoạt động); lệnh theo tổ nào chỉ lấy
//   thành viên tổ đó, tổ khác không bị ảnh hưởng.
//   Khung não Pha 0 (05/12/2026, QĐ-7/QĐ-12): viec "nao" | "nao-kill" | "dung-bot" | "mo-bot" |
//   "dung-dan" | "mo-dan" | "dung-han" — chỉ khung + cổng, chưa có não để nối; não mặc định TẮT,
//   kill-switch chốt cứng tới khi khởi động lại máy chủ. Nhật ký ghi qua NK "qt" như các lệnh khác.
"use strict";
const NPC = () => require("./npc-choi"); // lazy — tránh require vòng (npc-choi.js không require ngược file này)
const DT = () => require("./da-tau");
const DO = () => require("./do");
const NK = () => require("./nhat-ky");
const SAT = () => require("./sat-thu");
const MC = () => require("./minh-chu");
const BH = () => require("./bang-hoi");
const loi = (msg, code = 400) => { throw Object.assign(new Error(msg), { code }); };

// Ngưỡng idx trong hdKiemTra (npc-choi.js:2677-2686, đọc đúng code — không bịa):
//   Săn Nhím idx<30, Rương idx<10, Phong Hỏa idx<40, Phong Lăng Độ idx<20.
//   Boss Hoàng Kim KHÔNG theo idx cố định: xoay 20 suất/phiên (BTG_TOI_DA=20, duocDanhBtg).
//   Sát thủ / Minh Chủ / Tống Kim: không giới hạn idx trong hdKiemTra (cổng là cấp/phí/giờ).
//   Vượt Ải: bộ 3 theo idx%3 (đội trưởng idx%3==0, mời idx+1, idx+2 — hdVaVao/hdVaThanhVien).
const HD_IDX = [
  { id: "hd-sn", ten: "Săn Nhím", loai: "hd", nguong: 30, moTa: "idx<30 trong hdKiemTra; tối đa 10 con/ngày/bot" },
  { id: "hd-rtb", ten: "Rương Thần Bí", loai: "hd", nguong: 10, moTa: "idx<10 trong hdKiemTra; cần cấp 120" },
  { id: "hd-ph", ten: "Phong Hỏa", loai: "hd", nguong: 40, moTa: "idx<40 trong hdKiemTra; cần cấp 90 + phí 1.000.000 lượng" },
  { id: "hd-pld", ten: "Phong Lăng Độ", loai: "hd", nguong: 20, moTa: "idx<20 trong hdKiemTra; mỗi chuyến giờ chẵn 1 vé 5 Xu" },
];
const BTG_TOI_DA = 20;

// Hàng nhẹ cho danh sách (snapshot tomTatBot — đã có đủ trường nhẹ, không kèm đồ mặc/chi tiết).
function layHang() {
  return NPC().layTatBot().map((bot) => NPC().tomTatBot(bot)).filter(Boolean);
}

// Tìm bot trong mảng bots[] (theo định nghĩa chỉ chứa bot — tài khoản ngoài dàn không bao giờ lọt vào).
// Ưu tiên acct; idx chỉ khi không có acct. Trả null nếu không thấy (kể cả dàn chưa chạy).
function timBot(b) {
  const all = NPC().layTatBot();
  if (!all.length) return null;
  if (b.acct != null && String(b.acct) !== "") {
    const a = String(b.acct);
    return all.find((x) => x.cfg.acct === a || (x.tk && x.tk.ten === a)) || null;
  }
  if (b.idx != null && String(b.idx) !== "") return NPC().layBotTheoIdx(b.idx);
  return null;
}
const tenBot = (bot) => `${bot.h.name} (${bot.cfg.acct})`;

// ---------- tổng hợp tiến độ Dã Tẩu của một tập hàng (phân hoạch, thứ tự ưu tiên ghi rõ) ----------
//   daXong > dangLam > capThap > thieuXu > dangNghi > chuaLam. "thieuXu" = cấp ≥20, chưa mở khóa
//   Dã Tẩu hôm nay (tuLam.dt=0) và Xu < 10 (giá mở khóa tu-lam.js) — đo được, không suy đoán lý do khác.
//   "dangNghi" = nghiDen (hdNghi.dt) còn trong tương lai: mở khóa hụt / đang nghỉ thử lại 10 phút.
//   "chuaLam" = còn lại: đủ cấp + đủ Xu (hoặc đã mở khóa) nhưng chưa vào Dã Tẩu, đang chờ điều phối.
function tongHopDt(rows, now) {
  const t = now || Date.now();
  const kq = { tong: 0, daXong: 0, dangLam: 0, chuaXong: 0, capThap: 0, thieuXu: 0, dangNghi: 0, chuaLam: 0, daMoKhoa: 0 };
  for (const o of rows || []) {
    kq.tong++;
    const xong = (o.daTau && o.daTau.xongNgay) || 0;
    if (o.tuLam && o.tuLam.dt) kq.daMoKhoa++;
    if (xong >= 40) { kq.daXong++; continue; }
    if (o.hdLoai === "dt") { kq.dangLam++; continue; }
    if ((o.lvl | 0) < 20) { kq.capThap++; continue; }
    if (!(o.tuLam && o.tuLam.dt) && (o.xu | 0) < 10) { kq.thieuXu++; continue; }
    if ((o.nghiDen || 0) > t) { kq.dangNghi++; continue; }
    kq.chuaLam++;
  }
  kq.chuaXong = kq.tong - kq.daXong;
  return kq;
}

// ---------- tổ đội dẫn xuất (không ghi tệp, không đổi bot) ----------
// Nguồn duy nhất: bot đang chạy (cfg/idx/h.cs) + snapshot tomTatBot (bang thật/bang dự kiến,
// zone gốc, phái/nhánh). Đọc đúng quy tắc chia đã có trong npc-choi.js; KHÔNG bịa nhóm mới.
//   - bang: theo bangDuKien của snapshot (= bangCuaBot: idx < ceil(170/2) → Đại Tống, còn lại Đại Kim).
//     Bang THẬT (bang-hoi.js) có thể khác nếu bot chưa vào được (bang chưa lập / đang chờ) — snapshot
//     giữ cả hai trường bang (thật) và bangDuKien để đối chiếu; tổ đội lấy theo dự kiến (quy tắc chia).
//   - btg: xếp hạng đúng duocDanhBtg — ưu tiên bot ở bước 3 chuyển sinh (h.cs.buoc===3), ít dấu
//     (h.cs.dau) trước, hòa thì idx nhỏ trước; lấy 20 suất đầu. Thành viên XOAY theo phiên boss.
//   - va: bộ 3 theo floor(idx/3) — đội cuối chỉ còn 2 bot (idx 168, 169) nếu dàn lẻ.
function tinhDoi() {
  const bots = NPC().layTatBot();
  const rows = bots.map((bot) => NPC().tomTatBot(bot)).filter(Boolean);
  const mk = (id, ten, loai, moTa, idxs) => ({ id, ten, loai, moTa, soThanhVien: idxs.length, thanhVien: idxs.slice().sort((a, b) => a - b) });
  const teams = [];
  teams.push(mk("toan-dan", "Cả dàn bot", "toan-dan", "Tất cả bot đang chạy — lệnh cả dàn (không có doi) vẫn như cũ", rows.map((r) => r.idx)));
  for (const h of HD_IDX) teams.push(mk(h.id, h.ten, "hd", h.moTa, rows.filter((r) => r.idx < h.nguong).map((r) => r.idx)));
  const xepBtg = bots.map((b) => {
    const D = b.h && b.h.cs;
    return { idx: b.idx, uu: D && D.buoc === 3 ? 0 : 1, dau: (D && D.dau) | 0 };
  }).sort((a, b) => (a.uu - b.uu) || (a.dau - b.dau) || (a.idx - b.idx)).slice(0, BTG_TOI_DA).map((x) => x.idx);
  teams.push(mk("hd-btg", "Boss Hoàng Kim", "hd", "Xoay 20 suất/phiên theo duocDanhBtg (ưu tiên bước 3 chuyển sinh, ít dấu trước) — thành viên thay đổi theo phiên", xepBtg));
  teams.push(mk("hd-sat", "Sát thủ", "hd", "Không giới hạn idx trong hdKiemTra; tối đa 8 boss/ngày, phí mở khóa 5 Xu", rows.map((r) => r.idx)));
  teams.push(mk("hd-tk", "Tống Kim", "hd", "Không giới hạn idx trong hdKiemTra; cần cấp 100 + phí 3.000 lượng, theo giờ", rows.map((r) => r.idx)));
  teams.push(mk("hd-mc", "Minh Chủ", "hd", "Không giới hạn idx trong hdKiemTra; cần cấp 120", rows.map((r) => r.idx)));
  const trios = new Map();
  for (const r of rows) { const g = Math.floor(r.idx / 3); if (!trios.has(g)) trios.set(g, []); trios.get(g).push(r.idx); }
  for (const [g, idxs] of [...trios.entries()].sort((a, b) => a[0] - b[0])) {
    teams.push(mk(`va-${String(g + 1).padStart(2, "0")}`, `Vượt Ải — bộ 3 #${g + 1}`, "hd-va",
      `Đội trưởng idx ${g * 3} (idx%3==0) lập đội, mời idx ${g * 3 + 1} và ${g * 3 + 2}`, idxs));
  }
  const bangNhom = new Map();
  for (const r of rows) { if (!bangNhom.has(r.bangDuKien)) bangNhom.set(r.bangDuKien, []); bangNhom.get(r.bangDuKien).push(r.idx); }
  const BANG_ID = { "Đại Tống": "bang-dai-tong", "Đại Kim": "bang-dai-kim" };
  for (const [ten, idxs] of [...bangNhom.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    teams.push(mk(BANG_ID[ten] || `bang-${ten}`, `Bang ${ten}`, "bang", "Chia theo bangCuaBot (nửa đầu dàn → Đại Tống, nửa sau → Đại Kim); bang thật xem ở trường bang của từng bot", idxs));
  }
  const tenBai = (z) => { try { return DO().tenBai(z) || null; } catch { return null; } };
  const baiNhom = new Map();
  for (const r of rows) { if (!baiNhom.has(r.zoneGoc)) baiNhom.set(r.zoneGoc, []); baiNhom.get(r.zoneGoc).push(r.idx); }
  for (const [z, idxs] of [...baiNhom.entries()].sort((a, b) => a[0] - b[0])) {
    teams.push(mk(`bai-${z}`, tenBai(z) || `Bãi ${z}`, "bai", "Bãi train gốc trong npc-choi-config.json (cfg.zone) — khác bãi đang đứng (bot.zone) khi bot đi hoạt động", idxs));
  }
  const phaiNhom = new Map();
  for (const r of rows) { if (!phaiNhom.has(r.facKey)) phaiNhom.set(r.facKey, []); phaiNhom.get(r.facKey).push(r.idx); }
  for (const [k, idxs] of [...phaiNhom.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const mau = rows.find((r) => r.facKey === k);
    teams.push(mk(`phai-${k}`, mau ? mau.phai : k, "phai", "Chia theo cfg.fac/facKey (môn phái)", idxs));
  }
  const nhanhNhom = new Map();
  for (const r of rows) { const key = `${r.facKey}|${r.eqt}`; if (!nhanhNhom.has(key)) nhanhNhom.set(key, []); nhanhNhom.get(key).push(r.idx); }
  for (const [key, idxs] of [...nhanhNhom.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const mau = rows.find((r) => `${r.facKey}|${r.eqt}` === key);
    teams.push(mk(`nhanh-${key.replace("|", "-")}`, mau ? `${mau.phai} · ${mau.he || mau.eqt}` : key, "nhanh", "Chia theo phái + nhánh vũ khí (cfg.fac + cfg.eqt/series) — 17 nhánh, mỗi nhánh 10 bot", idxs));
  }
  return teams;
}
const doiTheoId = (id) => tinhDoi().find((t) => t.id === String(id)) || null;

// Tóm tắt nhẹ cho 1 tổ đội: đang làm gì (theo hdLoai/mode), đang ở bãi nào (bot.zone hiện tại),
// tổng hợp Dã Tẩu, số bot đã vào bang thật.
function tomTatDoi(team, rows) {
  const dangLam = {}, bai = {};
  let coBang = 0;
  for (const o of rows) {
    const k = o.hdLoai || o.mode || "—";
    dangLam[k] = (dangLam[k] || 0) + 1;
    let ten = null; try { ten = DO().tenBai(o.zone) || null; } catch {}
    const bk = ten || `Bãi ${o.zone}`;
    bai[bk] = (bai[bk] || 0) + 1;
    if (o.bang) coBang++;
  }
  return { dangLam, bai, daTau: tongHopDt(rows), coBang };
}

// xem: snapshot CHỈ ĐỌC. Không tham số → toàn dàn như cũ (tương thích client cũ).
//   doi=<id tổ đội>: chỉ thành viên tổ đó + doi + tongHopDt (tổng hợp Dã Tẩu của tổ).
//   trang=<n>&moiTrang=<m>: phân trang trên tập đã lọc (mặc định moiTrang 20 khi có trang;
//     không có 2 tham số này thì trả toàn bộ như cũ — client cũ không vỡ).
function xem(b) {
  let ds = layHang();
  let doiInfo = null, tongHop = null;
  if (b.doi != null && String(b.doi) !== "") {
    const team = doiTheoId(b.doi);
    if (!team) loi(`Không có tổ đội "${b.doi}" — gọi viec "doi" để xem danh sách tổ đội.`);
    const tap = new Set(team.thanhVien);
    ds = ds.filter((o) => tap.has(o.idx));
    doiInfo = { id: team.id, ten: team.ten, loai: team.loai, moTa: team.moTa, soThanhVien: team.soThanhVien };
    tongHop = tongHopDt(ds);
  }
  const coTrang = b.trang != null || b.moiTrang != null;
  if (!coTrang) return { soBot: ds.length, ds, ...(doiInfo ? { doi: doiInfo, tongHopDt: tongHop } : {}) };
  const moiTrang = Math.max(1, Math.min(100, parseInt(b.moiTrang, 10) || 20));
  const tongTrang = Math.max(1, Math.ceil(ds.length / moiTrang));
  const trang = Math.max(1, Math.min(tongTrang, parseInt(b.trang, 10) || 1));
  return { soBot: ds.length, trang, moiTrang, tongTrang, ds: ds.slice((trang - 1) * moiTrang, trang * moiTrang),
    ...(doiInfo ? { doi: doiInfo, tongHopDt: tongHop } : {}) };
}

// doi: liệt kê tổ đội (không id) — mỗi tổ kèm tóm tắt nhẹ; có id → chi tiết tổ + hàng nhẹ thành viên.
//   Hàng nhẹ = snapshot tomTatBot (không đồ mặc, không chi tiết nhiệm vụ — chi tiết bot xem ở xem-bot).
function doi(b) {
  const teams = tinhDoi();
  const rows = layHang();
  const theoIdx = new Map(rows.map((r) => [r.idx, r]));
  if (b.doi != null && String(b.doi) !== "") {
    const team = teams.find((t) => t.id === String(b.doi));
    if (!team) loi(`Không có tổ đội "${b.doi}" — gọi viec "doi" không tham số để xem danh sách tổ đội.`);
    const tv = team.thanhVien.map((i) => theoIdx.get(i)).filter(Boolean);
    return { doi: team, tomTat: tomTatDoi(team, tv), tongHopDt: tongHopDt(tv), ds: tv };
  }
  return { soDoi: teams.length, ds: teams.map((t) => ({ ...t, tomTat: tomTatDoi(t, t.thanhVien.map((i) => theoIdx.get(i)).filter(Boolean)) })) };
}

// Kiểm tra chung cho lệnh dt-ngay (dùng cho cả lệnh 1 bot và lệnh theo tổ — cùng rào chắn).
// Trả null nếu đặt được, còn lại trả {ma, lyDo} (lyDo ngắn, không kèm tên — tên ở ngoài).
// KHÔNG trừ Xu, KHÔNG đổi h ở bước nào.
function kiemTraLenh(bot) {
  const h = bot.h;
  if (!h) return { ma: "khong-co-nv", lyDo: "không có nhân vật trong bộ nhớ" };
  if (bot.hd && bot.hd.loai === "dt") return { ma: "dang-dt", lyDo: "đang làm Dã Tẩu rồi" };
  const lvl = h.lvl | 0;
  if (lvl < 20) return { ma: "cap-thap", lyDo: `mới cấp ${lvl} — chưa đủ cấp 20 (không trừ Xu)` };
  let ct = null; try { ct = DT().chiTiet(h); } catch {}
  const gioiHan = (ct && ct.gioiHan) || 40, xongNgay = ct ? (ct.xongNgay | 0) : 0;
  if (xongNgay >= gioiHan) return { ma: "du-40", lyDo: `đã đủ ${gioiHan} nhiệm vụ Dã Tẩu hôm nay (${xongNgay}/${gioiHan})` };
  if (bot.hdNgay && bot.hdNgay.dt === DO().NOI.ngayVN(Date.now()))
    return { ma: "ket-thuc", lyDo: `đã kết thúc Dã Tẩu hôm nay (${xongNgay}/${gioiHan} nhiệm vụ)` };
  return null;
}

// xem-bot: chi tiết 1 bot — CHỈ ĐỌC, tải riêng khi bấm vào bot (không kèm trong danh sách).
//   Số liệu lấy thật từ h/bot sống; trường nào không có thì null (client hiện "—" kèm lý do).
//   Đồ đang mặc: h.equip {slot: món} — tên qua bảng đồ DO (BY/tenMon); món lạ không có trong bảng
//   thì ten=null (không suy tên từ cấu hình mẫu). Tiến độ: Dã Tẩu DT.chiTiet + Sát thủ SAT.tomTat
//   (+ tên boss đang nhận) + Minh Chủ MC.tomTat (null khi chưa đủ cấp/chưa có — xem minh-chu.js tomTat).
function xemBot(b) {
  if (!NPC().layTatBot().length) loi("Dàn NPC bot chưa chạy — không xem được chi tiết bot.");
  const bot = timBot(b);
  if (!bot) loi("Không thấy bot này trong dàn NPC — chỉ xem được tài khoản bot, không chạm tài khoản người chơi.");
  const h = bot.h;
  if (!h) loi("Bot này chưa có nhân vật trong bộ nhớ.");
  const snap = NPC().tomTatBot(bot);
  let daTau = null; try { daTau = DT().chiTiet(h); } catch {}
  let tuLam = { dt: 0, st: 0 }; try { const tl = require("./tu-lam").tomTat(h); tuLam = { dt: tl.dt | 0, st: tl.st | 0, ngay: tl.ngay, gia: tl.gia }; } catch {}
  let satThu = null; try { satThu = SAT().tomTat(h); } catch {}
  if (satThu && satThu.nv) {
    try {
      const boss = SAT().ST.boss[satThu.nv];
      if (boss) satThu = { ...satThu, bossTen: boss.ten || null, bossCap: boss.cap | 0, bossBai: boss.bai | 0, bossTenBai: DO().tenBai(boss.bai) || null };
    } catch {}
  }
  let minhChu = null; try { minhChu = MC().tomTat(h); } catch {}
  if (minhChu) { try { minhChu = JSON.parse(JSON.stringify(minhChu)); } catch { minhChu = null; } }
  const equip = Object.entries(h.equip || {}).map(([slot, it]) => {
    if (!it || it.k == null) return { slot, k: null, ten: null, soDong: 0 };
    let ten = null;
    try { const x = DO().NOI.BY.get(it.k); if (x && x.n) ten = x.n; } catch {}
    if (!ten) { try { const t = DO().tenMon(it); if (t && t !== String(it.k)) ten = t; } catch {} }
    return { slot, k: it.k, ten, soDong: (it.d || []).length, ...(it.con != null ? { con: it.con } : {}) };
  }).sort((a, b) => String(a.slot).localeCompare(String(b.slot)));
  let bangCv = null, bangDh = null;
  try { const c = BH().cuaNv(bot.cfg.acct, 0, h.name); if (c && c.m) { bangCv = c.m.cv || null; bangDh = c.m.dh || null; } } catch {}
  let bai = null, baiGoc = null;
  try { bai = DO().tenBai(bot.zone) || null; } catch {}
  try { baiGoc = DO().tenBai(bot.cfg.zone) || null; } catch {}
  let hd = null;
  try { hd = bot.hd ? JSON.parse(JSON.stringify(bot.hd)) : null; } catch { hd = null; }
  return {
    acct: bot.cfg.acct, idx: bot.idx | 0, ten: h.name, phai: snap.phai, facKey: snap.facKey, he: snap.he,
    series: snap.series, eqt: snap.eqt, lvl: h.lvl | 0, exp: h.exp | 0,
    gold: h.gold | 0, xu: h.xu | 0, oTrong: snap.oTrong,
    bang: snap.bang, bangDuKien: snap.bangDuKien, bangOk: snap.bangOk, bangCv, bangDh,
    zone: snap.zone, x: snap.x, y: snap.y, bai, zoneGoc: snap.zoneGoc, baiGoc,
    mode: bot.mode, act: bot.act || null, hdLoai: snap.hdLoai, hdDem: snap.hdDem, hd,
    nghi: snap.nghi, nghiDen: snap.nghiDen,
    lenh: snap.lenh, lenhLuc: bot.lenhNgoai ? (bot.lenhNgoai.luc || null) : null,
    tuLam, nhiemVu: { daTau, satThu, minhChu }, equip,
  };
}

// lenh: giai đoạn 1 CHỈ nhận "dt-ngay" — ép bot ưu tiên Dã Tẩu ở lần điều phối tới.
//   Không doi: 1 bot như cũ (acct|idx). Có doi: chỉ thành viên tổ đó, kiểm tra từng bot bằng
//   kiemTraLenh — rào chắn y hệt lệnh 1 bot (cấp ≥20, chưa đủ 40, không trừ Xu khi từ chối);
//   tổ khác KHÔNG bị ảnh hưởng (không đặt cờ cho bot ngoài tổ). Ghi 1 dòng nhật ký theo tổ đội.
function lenh(qt, b) {
  if (String(b.lenh || "") !== "dt-ngay") loi(`Lệnh không rõ: ${String(b.lenh || "")} — giai đoạn này chỉ nhận "dt-ngay" (ép bot ưu tiên Dã Tẩu).`);
  if (!NPC().layTatBot().length) loi("Dàn NPC bot chưa chạy — không đặt lệnh được.");
  if (b.doi != null && String(b.doi) !== "") {
    const team = doiTheoId(b.doi);
    if (!team) loi(`Không có tổ đội "${b.doi}" — gọi viec "doi" để xem danh sách tổ đội.`);
    const nhan = [], tuChoi = [];
    for (const idx of team.thanhVien) {
      const bot = NPC().layBotTheoIdx(idx);
      if (!bot) { tuChoi.push({ idx, acct: null, ten: null, ma: "khong-co-bot", lyDo: "bot chưa chạy" }); continue; }
      const kt = kiemTraLenh(bot);
      if (kt) { tuChoi.push({ idx, acct: bot.cfg.acct, ten: bot.h ? bot.h.name : null, ma: kt.ma, lyDo: kt.lyDo }); continue; }
      NPC().raLenhBot(bot.cfg.acct, { loai: "dt", luc: Date.now() });
      nhan.push({ idx, acct: bot.cfg.acct, ten: bot.h.name });
    }
    const demLyDo = {};
    for (const t of tuChoi) demLyDo[t.ma] = (demLyDo[t.ma] || 0) + 1;
    const lyDoTom = Object.entries(demLyDo).map(([ma, n]) => `${ma}×${n}`).join(", ");
    NK().ghi("qt", qt.ten, null, `Bảng điều khiển bot — lệnh Dã Tẩu ngay theo tổ đội ${team.ten} (${team.id}): ${nhan.length} bot nhận lệnh, ${tuChoi.length} bị từ chối${lyDoTom ? ` (${lyDoTom})` : ""}`);
    return { msg: `Tổ đội ${team.ten}: ${nhan.length} bot nhận lệnh Dã Tẩu ngay, ${tuChoi.length} bị từ chối.`, doi: team.id, tenDoi: team.ten, lenh: "dt-ngay", nhan: nhan.length, tuChoi: tuChoi.length, chiTiet: { nhan, tuChoi } };
  }
  const bot = timBot(b);
  if (!bot) loi("Không thấy bot này trong dàn NPC — chỉ điều khiển được tài khoản bot, không chạm tài khoản người chơi.");
  const kt = kiemTraLenh(bot);
  if (kt) {
    if (kt.ma === "dang-dt") loi(`${tenBot(bot)} đang làm Dã Tẩu rồi — không cần đặt lệnh.`);
    if (kt.ma === "cap-thap") loi(`${tenBot(bot)} mới cấp ${bot.h.lvl | 0} — chưa đủ cấp 20 nhận Dã Tẩu. Không trừ Xu, không đặt lệnh (dưới cấp 20 mở khóa sẽ đốt 10 Xu mà không làm được nhiệm vụ).`);
    if (kt.ma === "du-40") loi(`${tenBot(bot)} ${kt.lyDo} — không làm lại.`);
    loi(`${tenBot(bot)} ${kt.lyDo} — lệnh sẽ không có tác dụng, sang ngày mới mới làm lại được.`);
  }
  const h = bot.h;
  let ct = null; try { ct = DT().chiTiet(h); } catch {}
  const gioiHan = (ct && ct.gioiHan) || 40, xongNgay = ct ? (ct.xongNgay | 0) : 0;
  NPC().raLenhBot(bot.cfg.acct, { loai: "dt", luc: Date.now() });
  NK().ghi("qt", qt.ten, null, `Bảng điều khiển bot — lệnh Dã Tẩu ngay cho ${tenBot(bot)} (cấp ${h.lvl | 0}, Dã Tẩu hôm nay ${xongNgay}/${gioiHan})`);
  return { msg: `Đã đặt lệnh Dã Tẩu ngay cho ${tenBot(bot)} — bot sẽ ưu tiên Dã Tẩu ở lần điều phối tới khi rảnh.`, acct: bot.cfg.acct, ten: h.name, lenh: "dt-ngay" };
}

// xoa-lenh: xóa cờ lenhNgoai của bot chỉ định (quản trị đổi ý trước khi lệnh kịp chạy).
function xoaLenh(qt, b) {
  if (!NPC().layTatBot().length) loi("Dàn NPC bot chưa chạy — không có lệnh nào để xóa.");
  const bot = timBot(b);
  if (!bot) loi("Không thấy bot này trong dàn NPC — chỉ điều khiển được tài khoản bot, không chạm tài khoản người chơi.");
  if (!bot.lenhNgoai) return { msg: `${tenBot(bot)} không có lệnh chờ nào.`, acct: bot.cfg.acct, ten: bot.h.name };
  const loaiCu = bot.lenhNgoai.loai;
  NPC().raLenhBot(bot.cfg.acct, null);
  NK().ghi("qt", qt.ten, null, `Bảng điều khiển bot — xóa lệnh chờ (${loaiCu}) của ${tenBot(bot)}`);
  return { msg: `Đã xóa lệnh chờ (${loaiCu}) của ${tenBot(bot)}.`, acct: bot.cfg.acct, ten: bot.h.name };
}


// ---------- khung não Pha 0: xem / kill-switch / dừng (cổng trong npc-choi.js) ----------
// "nao": trạng thái não toàn cục + hàng nhẹ từng bot (tomTatBot đã kèm tamDung/nao).
//   Có acct|idx → chi tiết 1 bot (xemBot + trường nao/tamDung). Không tham số → toàn dàn.
// "nao-kill": chốt kill-switch (não TẮT cứng tới khi khởi động lại máy chủ) — không mở lại được trong phiên.
// "dung-bot"/"mo-bot": tạm dừng / mở lại 1 bot (cờ _dungTam, tickBot bỏ qua, giữ nguyên trạng thái).
// "dung-dan"/"mo-dan": tạm dừng / mở lại cả dàn. "dung-han": dừng HẲN cả dàn (cần khởi động lại máy chủ).
function naoXem(b) {
  const tt = NPC().naoTrangThai();
  if ((b.acct != null && String(b.acct) !== "") || (b.idx != null && String(b.idx) !== "")) {
    const bot = timBot(b);
    if (!bot) loi("Không thấy bot này trong dàn NPC — chỉ xem được tài khoản bot, không chạm tài khoản người chơi.");
    return { ...xemBot(b), nao: tt, tamDung: !!bot._dungTam, naoChiTiet: NPC().naoChiTiet(bot) }; // Pha 1: kèm tóm tắt não (cá tính, mục tiêu, trí nhớ, lý do quyết định)
  }
  return { nao: tt, soBot: tt.soBot, ds: layHang() };
}
function naoKill(qt) {
  const tt = NPC().naoKillSwitch(qt.ten);
  return { msg: "Đã chốt KILL-SWITCH: não TẮT cứng, cổng đóng cho tới khi khởi động lại máy chủ.", nao: tt };
}
function dungMoBot(qt, b, mo) {
  if (!NPC().layTatBot().length) loi("Dàn NPC bot chưa chạy — không dừng/mở được bot nào.");
  const bot = timBot(b);
  if (!bot) loi("Không thấy bot này trong dàn NPC — chỉ điều khiển được tài khoản bot, không chạm tài khoản người chơi.");
  (mo ? NPC().naoMoBot : NPC().naoDungBot)(bot.cfg.acct, qt.ten);
  return { msg: mo ? `Đã mở lại ${tenBot(bot)} — bot chạy nhịp lại.` : `Đã tạm dừng ${tenBot(bot)} — bot đứng yên, giữ nguyên trạng thái, mở lại bằng "mo-bot".`,
    acct: bot.cfg.acct, ten: bot.h.name, tamDung: !mo };
}
function dungMoDan(qt, mo) {
  if (!NPC().layTatBot().length) loi("Dàn NPC bot chưa chạy — không dừng/mở được.");
  const kq = mo ? NPC().naoMoDan(qt.ten) : NPC().naoDungDan(qt.ten);
  return { msg: mo ? `Đã mở lại cả dàn (${kq.soBot} bot).` : `Đã tạm dừng cả dàn (${kq.soBot} bot) — mở lại bằng "mo-dan", không cần khởi động lại.`, ...kq };
}
function dungHan(qt) {
  if (!NPC().layTatBot().length) loi("Dàn NPC bot chưa chạy — không có gì để dừng.");
  const kq = NPC().dungDan(qt.ten);
  return { msg: "Đã dừng HẲN cả dàn — cần khởi động lại máy chủ để chạy lại.", ...kq };
}

function quanTri(qt, b) {
  b = b && typeof b === "object" ? b : {};
  const viec = String(b.viec || "xem");
  if (viec === "xem") return xem(b);
  if (viec === "doi") return doi(b);
  if (viec === "xem-bot") return xemBot(b);
  if (viec === "lenh") return lenh(qt, b);
  if (viec === "xoa-lenh") return xoaLenh(qt, b);
  if (viec === "nao") return naoXem(b);
  if (viec === "nao-kill") return naoKill(qt);
  if (viec === "dung-bot") return dungMoBot(qt, b, false);
  if (viec === "mo-bot") return dungMoBot(qt, b, true);
  if (viec === "dung-dan") return dungMoDan(qt, false);
  if (viec === "mo-dan") return dungMoDan(qt, true);
  if (viec === "dung-han") return dungHan(qt);
  loi("Việc không rõ");
}

module.exports = { quanTri, _test: { tinhDoi, tongHopDt } };

// ---- Hợp đồng API mở rộng (tổ đội + tầng chi tiết, 28/11/2026) ----
// POST /api/quan-tri/bot-dieu-khien (qua cổng admin + mk2 như cũ)
//   {viec:"xem"}                                   -> {soBot, ds:[hàng nhẹ tomTatBot]} (như cũ, đủ 170)
//   {viec:"xem", doi:"<id>"}                       -> {soBot, ds:[hàng nhẹ thành viên tổ], doi:{id,ten,loai,moTa,soThanhVien}, tongHopDt}
//   {viec:"xem", doi:"<id>", trang:1, moiTrang:20}  -> như trên + {trang, moiTrang, tongTrang}, ds = 1 trang
//   {viec:"xem", trang:1, moiTrang:20}              -> {soBot, trang, moiTrang, tongTrang, ds:[1 trang]}
//   {viec:"doi"}                                   -> {soDoi, ds:[{id,ten,loai,moTa,soThanhVien,thanhVien:[idx], tomTat:{dangLam,bai,daTau,coBang}}]}
//   {viec:"doi", doi:"<id>"}                       -> {doi:{...}, tomTat, tongHopDt, ds:[hàng nhẹ thành viên]}
//   {viec:"xem-bot", acct|idx}                     -> chi tiết 1 bot (xem xemBot(): tiền/Xu, bang, bãi,
//                                                     việc/trạng thái, nhiemVu{daTau,satThu,minhChu},
//                                                     equip[{slot,k,ten|null,soDong,con?}], tuLam)
//   {viec:"lenh", acct|idx, lenh:"dt-ngay"}        -> như cũ (1 bot)
//   {viec:"lenh", doi:"<id>", lenh:"dt-ngay"}      -> {msg, doi, tenDoi, lenh, nhan, tuChoi, chiTiet:{nhan:[{idx,acct,ten}], tuChoi:[{idx,acct,ten,ma,lyDo}]}}
//   {viec:"xoa-lenh", acct|idx}                    -> như cũ (1 bot; chưa có xoa-lenh theo tổ đội)
//   {viec:"nao"}                                     -> {nao:{bat,kill,env,cheDo,soBot,tamDung}, soBot, ds:[hàng nhẹ kèm tamDung/nao]}
//   {viec:"nao", acct|idx}                           -> chi tiết 1 bot (như xem-bot) + {nao, tamDung, naoChiTiet} (Pha 1)
//   {viec:"nao-kill"}                                -> chốt kill-switch (não TẮT cứng tới khi khởi động lại máy chủ)
//   {viec:"dung-bot"|"mo-bot", acct|idx}             -> tạm dừng / mở lại 1 bot
//   {viec:"dung-dan"|"mo-dan"}                       -> tạm dừng / mở lại cả dàn
//   {viec:"dung-han"}                                -> dừng HẲN cả dàn (cần khởi động lại máy chủ)
// Hàng nhẹ tomTatBot (thêm so với trước, không đổi trường cũ): idx, gold, act, nghi{...}, bang,
// bangDuKien, bangOk, zone, x, y, zoneGoc, facKey, series, eqt, he. bang=null = chưa vào bang thật nào.
// Trường null trong xem-bot = thật sự không có (vd ten món lạ, boss chưa nhận, Minh Chủ null) —
// client hiện "—" kèm lý do, không tự điền giá trị giữ chỗ.
