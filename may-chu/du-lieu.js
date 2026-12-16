// Kho dữ liệu máy chủ: thư mục du-lieu/ (không phát ra ngoài — may-chu/tep.js chỉ phát game.html, src/, assets/).
//   du-lieu/tai-khoan/<tên>.json  1 tài khoản: { v, ten, bam, admin, phien, nv: [nhân vật | null ×3], tao, vao }
//   du-lieu/da-xoa/               nhân vật đã xóa (giữ lại để cứu nếu xóa nhầm)
//   du-lieu/sao-luu/<ngày>/       bản sao tai-khoan/ (+ ma-qua.json, bang-hoi.json — anh 14/11) mỗi ngày, giữ SAO_LUU_GIU bản mới nhất
// Đọc / ghi đồng bộ, mỗi lần 1 file nhỏ: 10 người chơi thì đủ, không phải giữ bộ nhớ đệm (quan-tri.js sửa file lúc máy chủ đang
// chạy vẫn đúng). Ghi an toàn: ghi file tạm rồi đổi tên — tắt máy giữa chừng không hỏng file cũ.
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = process.env.VL_DU_LIEU || path.join(__dirname, "..", "du-lieu"); // VL_DU_LIEU: thư mục khác (chạy thử không đụng dữ liệu thật)
const TK = path.join(ROOT, "tai-khoan");
const SLOT_N = 3, SAO_LUU_GIU = 7;
const TEN_RE = /^[a-z0-9_]{3,20}$/; // tên tài khoản: chữ thường không dấu, số, _
// Huy 22:05 14/12/2026: tạm đóng tạo tài khoản + chơi game của người chơi khác — chỉ test1–test5 vào được
// (kể cả tài khoản quản trị ngoài danh sách test cũng bị chặn). Mở lại: đặt VL_MO_NGUOI_CHOI=1 rồi khởi động lại.
const CHI_TEST = new Set(["test1", "test2", "test3", "test4", "test5"]);
const moNguoiChoi = () => process.env.VL_MO_NGUOI_CHOI === "1";
const duocVao = (ten) => moNguoiChoi() || CHI_TEST.has(tenTk(ten));
const CAU_CHI_TEST = "Máy chủ đang bảo trì nội bộ — tạm đóng tạo tài khoản và chỉ tài khoản test của quản trị mới vào được. Dữ liệu của bạn vẫn được giữ nguyên, hẹn gặp lại sau!";

const tenTk = (s) => String(s || "").trim().toLowerCase();
const fileTk = (ten) => path.join(TK, ten + ".json");

function ghi(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, file);
}

function docTk(ten) {
  ten = tenTk(ten);
  if (!TEN_RE.test(ten)) return null;
  try { return JSON.parse(fs.readFileSync(fileTk(ten), "utf8")); } catch { return null; }
}
const ghiTk = (tk) => ghi(fileTk(tk.ten), tk);
const coTk = (ten) => { ten = tenTk(ten); return TEN_RE.test(ten) && fs.existsSync(fileTk(ten)); }; // tệp tài khoản còn không (docTk null = thiếu tệp hoặc đọc lỗi — bang-hoi.js trả kiếm)
function dsTk() {
  let l = []; try { l = fs.readdirSync(TK); } catch {}
  return l.filter((f) => f.endsWith(".json")).map((f) => docTk(f.slice(0, -5))).filter(Boolean);
}

// mật khẩu: scrypt + muối ngẫu nhiên; so bằng timingSafeEqual
function bam(mk) {
  const muoi = crypto.randomBytes(16);
  return "scrypt$" + muoi.toString("hex") + "$" + crypto.scryptSync(String(mk), muoi, 64).toString("hex");
}
function dungMk(tk, mk) {
  const [kieu, muoi, h] = String(tk.bam || "").split("$");
  if (kieu !== "scrypt" || !muoi || !h) return false;
  const a = crypto.scryptSync(String(mk), Buffer.from(muoi, "hex"), 64), b = Buffer.from(h, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// tài khoản đầu tiên của máy chủ là quản trị
function taoTk(ten, mk, admin) {
  ten = tenTk(ten);
  // đóng đăng ký mọi đường người chơi (F10 + dòng lệnh đều qua đây); bot nội bộ bottdNNN (bot tư duy) + botktNNN
  // (45 bot kiểm thành, Huy 16/12/2026 — đợt 44/45 botkt bị cổng này chặn nên 0 bot lên live) không phải tài khoản người chơi
  if (!moNguoiChoi() && !/^bottd\d{3}$/.test(ten) && !/^botkt0(?:0[1-9]|[1-3]\d|4[0-5])$/.test(ten)) throw new Error(CAU_CHI_TEST);
  if (!TEN_RE.test(ten)) throw new Error("Tên tài khoản 3–20 ký tự: chữ thường không dấu, số, dấu _");
  if (String(mk || "").length < 4) throw new Error("Mật khẩu cần ít nhất 4 ký tự");
  if (docTk(ten)) throw new Error(`Tài khoản ${ten} đã có`);
  const tk = { v: 1, ten, bam: bam(mk), admin: !!admin || dsTk().length === 0, phien: null, nv: Array(SLOT_N).fill(null), tao: Date.now(), vao: null };
  ghiTk(tk);
  return tk;
}
function doiMk(ten, mk) {
  const tk = docTk(ten); if (!tk) throw new Error(`Không có tài khoản ${tenTk(ten)}`);
  if (String(mk || "").length < 4) throw new Error("Mật khẩu cần ít nhất 4 ký tự");
  tk.bam = bam(mk); tk.phien = null; ghiTk(tk); // đổi mật khẩu thì đăng xuất mọi nơi
  return tk;
}

// tên nhân vật dùng chung cả máy chủ: so không phân biệt hoa thường, gộp khoảng trắng
const khoaTen = (s) => String(s || "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
function tenDaCo(ten) {
  const k = khoaTen(ten);
  return dsTk().some((tk) => tk.nv.some((h) => h && khoaTen(h.name) === k));
}

function catXoa(tk, o) {
  const h = tk.nv[o]; if (!h) return;
  ghi(path.join(ROOT, "da-xoa", `${tk.ten}-${o}-${Date.now()}.json`), h);
}

// xóa tài khoản (bảng quản trị — anh 09/11): chuyển tệp sang da-xoa/ — xóa nhầm thì chép ngược về tai-khoan/ là có lại
function xoaTk(ten) {
  ten = tenTk(ten);
  const dich = path.join(ROOT, "da-xoa", `tk-${ten}-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(dich), { recursive: true });
  fs.renameSync(fileTk(ten), dich);
}

// sao lưu tai-khoan/ vào sao-luu/<YYYY-MM-DD>/ (mỗi ngày 1 bản, giữ SAO_LUU_GIU bản mới nhất)
function saoLuu() {
  const ngay = new Date().toISOString().slice(0, 10), dir = path.join(ROOT, "sao-luu", ngay);
  let l = []; try { l = fs.readdirSync(TK).filter((f) => f.endsWith(".json")); } catch {}
  if (!l.length) return null;
  fs.mkdirSync(dir, { recursive: true });
  for (const f of l) fs.copyFileSync(path.join(TK, f), path.join(dir, f));
  // mã kích hoạt (may-chu/ma-qua.js — tên có dấu "-" nên không trùng tên tài khoản)
  try { fs.copyFileSync(path.join(ROOT, "ma-qua.json"), path.join(dir, "ma-qua.json")); } catch {}
  // bang hội (anh 14/11 — may-chu/bang-hoi.js: nguồn duy nhất của thành viên / chức vụ / khảo nghiệm; tệp ghi gộp ~2 giây nên bản chép trễ tối đa chừng đó)
  try { fs.copyFileSync(path.join(ROOT, "bang-hoi.json"), path.join(dir, "bang-hoi.json")); } catch {}
  const cu = fs.readdirSync(path.join(ROOT, "sao-luu")).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().slice(0, -SAO_LUU_GIU);
  for (const d of cu) fs.rmSync(path.join(ROOT, "sao-luu", d), { recursive: true, force: true });
  return dir;
}

module.exports = { ROOT, SLOT_N, CHI_TEST, moNguoiChoi, duocVao, CAU_CHI_TEST, tenTk, docTk, ghiTk, coTk, dsTk, taoTk, doiMk, dungMk, bam, khoaTen, tenDaCo, catXoa, xoaTk, saoLuu };
