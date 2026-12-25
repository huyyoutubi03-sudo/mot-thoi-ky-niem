// Giao diện trong game giống client PC (kho assets/ui/hud — tools/build-hud-pack.mjs). Mọi tọa độ theo hệ 1024×768 của client:
//   - dải trên (dán mép trên): Cấp · Thể lực · Sinh lực · Nội lực · Kinh nghiệm · Hạng; bản đồ nhỏ góc phải (小地图_小.ini);
//   - dải dưới (dán mép dưới): 9 ô đồ, 2 ô kỹ năng T / P, ô chat + nút chọn kênh, nút chức năng, Kỳ Trân Các; khung chat nhiều kênh
//     + khung tin hệ thống (消息集合面板_左.ini).
// Hai dải căn giữa màn hình; bản đồ nhỏ dán góc phải trên, khung chat dán góc trái dưới của trình duyệt (anh muốn 23/10 — cách mép
// giữ như client ở 1024 px); cửa sổ hẹp hơn 1024 px thì thu nhỏ. Font: "VK Sans Serif 13/16" (Vn.fon của client).
//
//   const hud = await Hud.load(); hud.mount(el, { onButton(key, on), onSend(channel, text), onMapClick(x, y), onGoto(X, Y),
//     onSlot(i, e), onSlotMenu(i, e), onSlotTip(i, e) (i = -1: rời ô) });   9 ô đồ phím 1–9
//   hud.setQuick([{ ic, n, tu, skill } | null × 9])  ô dùng nhanh: icon, số bình, ngưỡng tự uống (%); skill = ô chứa võ công (không số);
//     cb.onSlotDown(i, e) bấm xuống ô (kéo sang ô khác / ra ngoài để gỡ)
//   hud.setSkills({ left, right: { ic, n, tip? } | null })  2 ô kỹ năng T / P (võ công 25/10): bấm -> cb.onSkillSlot("left" | "right", ô);
//     rê chuột -> cb.onSkillTip("left" | "right", e), rời ô -> cb.onSkillTip(null) (ô xem chiêu như client)
//   hud.setTroThu(mở)                  nút Trợ Thủ ở cột icon phải (bấm: onButton("TroThu"), chuột phải: onButton("Auto")) — khung nhấn khi mở
//     cột icon mép phải (như client icon_bar.ini — x 994, từ y 300, ô 25): Đăng nhập nhận thưởng (icon [Icon_5]): bấm -> onButton("NhanThuong")
//   hud.setPhanThan(mở)  ô 4 cột icon: Phân Thân (icon_bar.ini [Icon_4], 23 × 23 — anh 05/11): bấm -> onButton("PhanThan")
//   hud.setHuongDan(mở) / hud.chamHuongDan(có)  ô 3 cột icon: Hướng dẫn hoạt động (icon [Icon_1], 25 × 25 — anh 05/11): bấm -> onButton("HuongDan");
//     khung nhấn khi mở, chấm đỏ khi có hoạt động đang diễn ra (huongdan.js)
//   hud.setDoi([{ ten, truong, toi, xa, hp, mp, tip }], toiDa)  bảng đội ngũ góc trái dưới hàng biểu tượng trạng thái (29/10 — client
//     队伍一览信息.ini; dòng đầu thu gọn / mở, trên 4 người 2 cột); cb.onDoi() khi bấm 1 người
//   hud.datBoCuc(bc) · keoBang(bật) · boCucNay() · boCucDoi() · boCucMacDinh()  bố cục: kéo thả bảng nhiệm vụ / đội ngũ / biểu tượng trạng thái /
//     mộc nhân luyện công (29/10 lần 3 — Trợ Thủ → Khác); thanh Lưu bố cục · Mặc định · Hủy -> cb.onBoCuc("luu" | "macDinh" | "huy")
//   hud.setStates([{ img, t (giây còn lại | null), n, d, xau }])  hàng biểu tượng trạng thái góc trái trên (27/10 — client 技能状态列表.ini:
//     ô 24 × 24, 10 ô / hàng, chữ thời gian dưới ô "%dh" / "%dm" / "%ds" màu 55,231,63; rê chuột: tên vàng + tác dụng trong ô xem của game —
//     data-tip, windows.js _tipChu)
//   hud.setNhiemVu([{ ten, muc: [{ ten, phu, dong: [[[chữ, màu?, khóa bấm?], …], …] }] }])  bảng nhiệm vụ góc trái (anh 28/10): nhóm (Chính
//     tuyến / Phụ tuyến / Hằng ngày) -> mục (Dã Tẩu, Sát thủ …) -> dòng gồm các đoạn chữ; đoạn có khóa bấm được -> cb.onNhiemVu(khóa).
//     Nút mũi tên của client (sys_up / sys_down) ở đầu bảng: thu gọn / mở rộng (nhớ ở máy này)
//   hud.update({ lvl, life, lifeMax, mana, manaMax, stamina, staminaMax, exp, expMax, rank });
//   hud.msg(text)                       tin hệ thống (khung tin hệ thống, chữ vàng như client)
//   hud.chat(channel, name, text, self) tin chat theo kênh (khung chat; thẻ lọc theo kênh)
//   hud.setMap({ key, name, toClient(x, y) -> [X, Y], fromClient(X, Y) -> [x, y] }); hud.drawMinimap({ player, mobs, others, path, goal })
import { BieuCam } from "./bieucam.js";
import { chuMau } from "./npcdlg.js"; // tin hệ thống có thẻ màu <color=…> (anh 13/11)
import { XUC_XAC, bauCuaChu } from "./baucua.js";
import { kyChuan, voKy } from "./an-ky.js"; // ấn ký bản gốc (anh 11/11): ô chữ góc trái phải có chữ ký

const BASE = "assets/ui/hud/";
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${typeof v === "number" ? v + "px" : v}`).join(";");
const rgb = (c) => `rgb(${c.join(",")})`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// viền chữ 1 điểm (client: TextBorderColor / DrawFontWithBorder). Kênh không ghi màu viền (CH_SYSTEM — tin báo cả máy chủ: nhặt đồ 6 dòng,
// qua Vượt Ải) thì không viền — bản trước rgb(null) lỗi giữa nhịp, mất luôn kết quả giết quái của nhịp đó (thấy 28/10)
const border = (c) => { if (!c) return "text-shadow:none"; const k = rgb(c); return `text-shadow:1px 0 ${k},-1px 0 ${k},0 1px ${k},0 -1px ${k},1px 1px ${k},-1px -1px ${k},1px -1px ${k},-1px 1px ${k}`; };
// Thẻ lọc của khung chat. Client ghi mặt nạ kênh theo mã nội bộ của engine (không có trong dữ liệu) -> lọc theo nghĩa của thẻ.
// "TIN" = thông báo của game (hud.msg — nhặt đồ, vứt đồ, kinh nghiệm, Sơn Hà Xã Tắc, tin thuyền…): anh 27/10 "cho vô khung chat, ở kênh Khác",
// "Tất cả cũng phải hiển thị nội dung bên Khác vì nó là kênh tổng" -> thẻ Khác + Tất cả. Anh 01/11: "tách thông báo khác ra khỏi kênh tất cả,
// thêm kênh tổ đội, chat ở tần số nào thì hiển thị ở kênh tương ứng" -> Tất cả = mọi tin chat của người chơi; Khác = thông báo của game (TIN) +
// tin báo cả máy chủ / quản trị (CH_SYSTEM); thẻ Đội ngũ (CH_TEAM — thêm lúc nạp, Hud.load) như Mật / Phòng / Bang hội / Môn phái. Anh 02/11:
// "trừ nhận exp với tiền nằm cố định ở kênh Khác, các dòng nhận đồ, nhặt trang bị hay thông báo khác hiển thị ở kênh Tất cả" -> Tất cả = tin
// chat + mọi thông báo trừ dòng nhận kinh nghiệm / tiền khi đánh quái, nhặt tiền (m.nhan — hud.msg tham số nhan); Khác = mọi thông báo như cũ
const THONG_BAO = new Set(["TIN", "CH_SYSTEM"]);
// màu chữ nền của tin hệ thống (CH_SYSTEM — anh 13/11 chọn mẫu C "đừng để thông báo toàn màu đỏ"): vàng nhạt (Gold của bảng màu engine) thay đỏ 255,0,0 của
// client; tên nhân vật xanh ngọc / phần thưởng xanh lá là thẻ <color=…> trong chữ của tin (may-chu/mau-tin.js -> npcdlg.js chuMau)
const MAU_HE_THONG = [243, 194, 90];
const TAB_FILTER = {
  "Tất cả": (m) => !m.nhan,
  "Mật": (m) => m.ch === "PRIVATE",
  "Đội ngũ": (m) => m.ch === "CH_TEAM",
  "Phòng": (m) => m.ch === "CH_CHATROOM",
  "Bang hội": (m) => m.ch === "CH_TONG" || m.ch === "CH_TONGUNION",
  "Môn phái": (m) => m.ch === "CH_FACTION",
  "Khác": (m) => THONG_BAO.has(m.ch),
};

export class Hud {
  static async load() {
    const r = await fetch(BASE + "hud.json");
    if (!r.ok) throw new Error("Không đọc được hud.json");
    const meta = await r.json();
    // thẻ "Đội ngũ" sau thẻ Mật (anh 01/11 — client không có thẻ này); mỗi thẻ giữ bề rộng của client (60) — bản đầu thu hẹp cho cả dãy dài như cũ
    // thì chữ các thẻ lệch, khoảng cách không đều (anh 01/11 "bố cục text các kênh lệch")
    const T = meta.chat.tabs;
    if (!T.list.some((t) => t.label === "Đội ngũ")) T.list.splice(2, 0, { label: "Đội ngũ", type: 1, mask: 0 });
    for (const f of meta.fonts) document.fonts.add(await new FontFace(f.family, `url(${BASE}${f.file})`).load()); // nạp trước khi vẽ chữ lên canvas
    const hud = new Hud(meta);
    // biểu tượng ngũ hành cạnh tên quái (vẽ trên canvas nên nạp sẵn)
    hud.seriesImgs = ((meta.npc && meta.npc.series) || []).map((s) => { if (!s) return null; const im = new Image(); im.src = BASE + s.file; return im; });
    return hud;
  }
  // hình ngũ hành của hệ s (0 Kim, 1 Mộc, 2 Thủy, 3 Hỏa, 4 Thổ) hoặc null
  seriesImg(s) { const im = (this.seriesImgs || [])[s]; return im && im.complete && im.naturalWidth ? im : null; }

  constructor(meta) {
    this.M = meta; this.el = null; this.toggles = {};
    this.msgs = []; this.tab = "Tất cả"; this.channel = "CH_NEARBY"; this.lastSend = {}; this.matToi = null; // matToi: người nhận tin mật (datMat)
    this.mmImg = null; this.mmMap = null; this.mmBig = false; this.mmWorld = false; this.mmMode = "small";
  }

  mount(parent, cb = {}) {
    const M = this.M, B = M.buttons, F = M.frame, C = M.chat, MM = M.minimap;
    this.cb = cb;
    const root = document.createElement("div");
    root.id = "jxhud";
    const at = (r, cls, html = "", extra = {}, attrs = "") => `<div class="${cls}"${attrs} style="${css({ left: r.x, top: r.y, width: r.w, height: r.h, ...extra })}">${html}</div>`;
    const img = (s, f = 0) => ({ "background-image": `url(${BASE}${s.file})`, "background-size": `${s.w * s.frames}px ${s.h}px`, "background-position": `${-f * s.w}px 0` });

    // ---- dải trên + bản đồ nhỏ ----
    const top = document.createElement("div");
    top.className = "jx-top";
    top.style.cssText = css({ width: F.w, height: M.top.h, "background-image": `url(${BASE}${M.top.file})` });
    top.innerHTML =
      at({ x: M.logo.x, y: M.logo.y, w: M.level.x - M.logo.x - 50, h: 13 }, "jx-logo", M.logo.text) +
      at(M.level, "jx-lv") +
      M.bars.map((b) => at(b, `jx-bar ${b.key}`, `<i style="${css({ background: grad(b.color) })}"></i><span></span>`)).join("") +
      at(M.rank, "jx-rank");
    top.querySelectorAll(".jx-bar").forEach((el, i) => (el.title = M.bars[i].n));
    top.querySelector(".jx-lv").title = "Cấp";
    // ô Hạng: thứ tự cấp trong máy chủ (nhịp — may-chu/xep-hang.js); bấm: khung xếp hạng của client (排名.ini — anh 27/10, bước 7)
    const rk = top.querySelector(".jx-rank"); rk.title = "Hạng cấp trong máy chủ — bấm: bảng xếp hạng"; rk.onclick = () => cb.onButton && cb.onButton("XepHang");

    // ---- bản đồ nhỏ: khối riêng dán góc phải trên của trình duyệt (anh muốn 23/10); cách mép phải giữ như client ở 1024 px ----
    // ảnh + chấm vẽ trên canvas; dải tối mờ sau tên; tên bãi (bấm: chọn bãi); tọa độ (bấm: gõ tọa độ để đi tới); 4 nút
    const X0 = (this.mmX0 = Math.min(MM.x, MM.pos.x)), XM = (r) => ({ ...r, x: r.x - X0 });
    const mm = document.createElement("div");
    mm.className = "jx-mmbox";
    // cột icon bên phải như client (icon_bar.ini: x 994, ô 25 × 25, xếp dọc, 7 ô) — anh 27/10: "cho xuống dưới tí để tránh lúc phóng to bản
    // đồ, sau này còn thêm icon khác": đầu cột ở y 300, dưới bản đồ nhỏ phóng to (ruột 256 × 256 + dòng "Tự đánh" dời xuống tới y ~293). Icon
    // thêm sau xếp tiếp ICON_COT.o điểm một ô. Ô 1: Đăng nhập nhận thưởng (icon 23 × 23, 3 khung: 0 thường, 1 nhấn). Ô 2: Trợ Thủ (anh 27/10
    // "đồng bộ với icon điểm danh" — trước là nút tròn 20 × 20 cạnh chữ "Tự đánh"; hình ô cột icon: cong-cu/dung-khung-cua-hang.mjs)
    const ICON_COT = { x: 994, y: 300, o: 25 }, oCot = (i) => ({ x: ICON_COT.x + 1, y: ICON_COT.y + i * ICON_COT.o + 1, w: 23, h: 23 });
    // ô 3 (anh 05/11): Hướng dẫn hoạt động — icon client 25 × 25 lấp đủ ô (icon_bar.ini [Icon_1] guidebutton.spr: 0 thường, 1 nhấn / rê)
    // ô 4 (anh 05/11): Phân Thân — icon_bar.ini [Icon_4] \spr\Ui3\pet\icon.spr (hình người xanh như bóng — 23 × 23, 3 khung; cong-cu/dung-phan-than.mjs)
    // ô 5 (anh 09/11): Nhóm Zalo — mở mã QR (src/game/nhomzalo.js), hình 72 × 72 thu về ô 23
    // ô 6 (anh 10/11 lần 3 "icon đặt mọi nơi"): Bầu Cua — chỉ hiện từ 5 phút trước giờ mở tới hết giờ, chữ đếm ngược bên trái (setBauCua)
    const LP = oCot(0), TT = oCot(1), HD = { x: ICON_COT.x, y: ICON_COT.y + 2 * ICON_COT.o, w: 25, h: 25 }, PTB = oCot(3), ZL = oCot(4), BCB = oCot(5);
    mm.style.cssText = css({ width: F.w - X0, height: Math.max(MM.y + MM.h + 14, BCB.y + BCB.h) });
    mm.innerHTML =
      at(XM(MM.rect), "jx-mm", `<canvas width="${MM.rect.w}" height="${MM.rect.h}"></canvas>`) +
      at(XM(MM.shadow), "jx-mm-shadow", "", { background: `rgba(${MM.shadow.color.join(",")},${(MM.shadow.alpha / 255).toFixed(2)})` }) +
      at(XM(MM.name), "jx-mm-name", "", { color: rgb(MM.name.color), "text-align": MM.name.align === 2 ? "right" : MM.name.align === 1 ? "center" : "left" }) +
      at(XM(MM.pos), "jx-mm-pos", "", { color: rgb(MM.pos.color) }) +
      `<input class="jx-mm-input" maxlength="16" spellcheck="false" style="${css({ left: MM.pos.x - X0, top: MM.pos.y, width: MM.pos.w, height: MM.pos.h })}">` +
      Object.entries(MM.buttons).map(([k, b]) => `<div class="jx-btn jx-mmbtn" data-k="${k}" title="${esc(b.tip)}" style="${css({ left: b.x - X0, top: b.y, width: b.w, height: b.h, ...img(b, b.up) })}"></div>`).join("") +
      `<div class="jx-auto" style="${css({ left: MM.x - X0, top: MM.y + MM.h + 1, width: MM.w })}" title="Tự đánh (phím Z)"></div>`;
    mm.insertAdjacentHTML("beforeend", `<div class="jx-btn jx-lpbtn" title="Đăng nhập nhận thưởng" style="${css({ left: LP.x - X0, top: LP.y, width: LP.w, height: LP.h, "background-image": `url(${BASE}btn/nhanthuong.png)`, "background-position": "0 0" })}"></div>`);
    // nút Trợ Thủ (game thêm): icon "Chủ động công kích" của thanh đồng hành client trong ô cột icon
    mm.insertAdjacentHTML("beforeend", `<div class="jx-btn jx-ttbtn" title="Trợ Thủ — bấm: mở / đóng (phím K) · chuột phải: bật / tắt tự đánh" style="${css({ left: TT.x - X0, top: TT.y, width: TT.w, height: TT.h, "background-image": `url(${BASE}btn/trothu_cot.png)`, "background-position": "0 0" })}"></div>`);
    mm.insertAdjacentHTML("beforeend", `<div class="jx-btn jx-hdbtn" title="Hướng dẫn hoạt động — lịch, giờ, yêu cầu, tra cứu rơi đồ và rương" style="${css({ left: HD.x - X0, top: HD.y, width: HD.w, height: HD.h, "background-image": `url(${BASE}btn/huongdan.png)`, "background-position": "0 0" })}"></div>`);
    mm.insertAdjacentHTML("beforeend", `<div class="jx-btn jx-ptbtn" title="Phân Thân — thuê phân thân của cao thủ khác đi theo hỗ trợ, đánh quái" style="${css({ left: PTB.x - X0, top: PTB.y, width: PTB.w, height: PTB.h, "background-image": `url(${BASE}btn/phanthan.png)`, "background-position": "0 0" })}"></div>`);
    mm.insertAdjacentHTML("beforeend", `<div class="jx-btn jx-zlbtn" style="${css({ left: ZL.x - X0, top: ZL.y, width: ZL.w, height: ZL.h, "background-image": `url(${BASE}btn/zalo.png)`, "background-size": "100% 100%" })}"></div>`);
    mm.insertAdjacentHTML("beforeend", `<div class="jx-bcbtn" style="${css({ left: BCB.x - X0, top: BCB.y, width: BCB.w, height: BCB.h })}">${XUC_XAC}</div><div class="jx-bcchu" style="${css({ left: BCB.x - X0 - 4, top: BCB.y + 2 })}"></div>`);
    // ổ khóa an toàn (anh 10/11 — mật khẩu cấp 2, src/game/khoaantoan.js): đúng chỗ client — securitylock_icon.ini Left 650 Top 20 ở màn 800 × 600 =
    // sát trái bản đồ nhỏ (小地图_小.ini Left 670), cách mép trên 20 -> ở khung 1024: x = bản đồ nhỏ - 21. Hình 19 × 23, 2 khung (0 thường, 1 rê chuột):
    // khoa_dong (đang khóa) / khoa_mo (đang mở hoặc chưa đặt mật khẩu cấp 2 — thêm chấm đỏ nhắc đặt). Bản đồ nhỏ phóng to: dời theo (_mmButton)
    mm.insertAdjacentHTML("beforeend", `<div class="jx-btn jx-katbtn" style="${css({ left: MM.rect.x - 21 - X0, top: 20, width: 19, height: 23, "background-image": `url(${BASE}btn/khoa_mo.png)`, "background-position": "0 0" })}"></div>`);
    mm.querySelector(".jx-mm-pos").title = MM.pos.tip;

    // ---- khung chat: khối riêng dán góc trái dưới của trình duyệt (anh muốn 23/10); cách mép như client ở 1024 px ----
    const S = C.strip;
    const yc = Math.min(C.list.y, C.tabs.y, ...Object.values(S).filter(Boolean).map((r) => r.y));
    const YC = (r) => ({ ...r, y: r.y - yc });
    const chat = document.createElement("div");
    chat.className = "jx-chatbox";
    chat.style.cssText = css({ width: Math.max(C.list.x + C.list.w, C.sys.x + C.sys.w, C.tabs.x + C.tabs.dx * C.tabs.list.length), height: F.h - yc });
    let ch = "";
    // thanh cuộn trái của khung chat: đỉnh, ruột lặp, nút bóng nền, đáy; nút khung tin hệ thống
    if (S.mid) ch += at(YC({ x: S.mid.x, y: S.mid.y, w: S.mid.w, h: S.shadow.y - S.mid.y }), "jx-strip", "", { "background-image": `url(${BASE}${S.mid.file})`, "background-repeat": "repeat-y" }, ' data-s="mid"');
    for (const k of ["top", "bottom"]) if (S[k]) ch += at(YC(S[k]), "jx-strip", "", img(S[k]), ` data-s="${k}"${k === "top" ? ' title="Kéo lên / xuống: đổi chiều cao khung chat"' : ""}`);
    for (const k of ["shadow", "sysUp", "sysDown", "sysOpen"]) if (S[k]) ch += at(YC(S[k]), "jx-btn jx-cbtn", "", img(S[k], S[k].up), ` data-c="${k}" title="${esc(S[k].tip)}"`);
    ch += at(YC(C.list), "jx-chat");
    ch += at(YC(C.sys), "jx-sys", "", { color: rgb(C.sys.color) });
    ch += C.tabs.list.map((t, i) => at(YC({ x: C.tabs.x + i * C.tabs.dx, y: C.tabs.y, w: C.tabs.w, h: C.tabs.h + 2 }), "jx-tab", esc(t.label), {}, ` data-t="${esc(t.label)}"`)).join("");
    chat.innerHTML = ch;

    // ---- dải dưới (căn giữa): ô chat gõ chữ, 9 ô đồ, 2 ô kỹ năng, nút ----
    const btns = Object.entries(B).filter(([k]) => k !== "InputBack");
    const y0 = Math.min(M.bot.y, ...btns.map(([, b]) => b.y));
    const bot = document.createElement("div");
    bot.className = "jx-bot";
    bot.style.cssText = css({ width: F.w, height: F.h - y0, "background-image": `url(${BASE}${M.bot.file})`, "background-position": `0 ${M.bot.y - y0}px` });
    const Y = (r) => ({ ...r, y: r.y - y0 });
    const ib = B.InputBack, inp = M.input;
    let html = "";
    html += `<div class="jx-inback" style="${css({ left: ib.x, top: ib.y - y0, width: ib.w, height: ib.h, "background-image": `url(${BASE}${ib.file})` })}"></div>` +
      `<input class="jx-input" maxlength="${inp.max || 80}" spellcheck="false" style="${css({ left: inp.x, top: inp.y - y0, width: inp.w, height: inp.h, color: `rgb(${inp.color})` })}">` +
      at(Y({ ...M.channel, w: 20, h: 20 }), "jx-chbtn", "");
    M.items.forEach((r, i) => (html += at(Y(r), "jx-slot", "", {}, ` data-slot="${i}"`)));
    for (const side of ["left", "right"]) html += at(Y(M.skills[side]), "jx-slot jx-skill", "", {}, ` data-skill="${side}"`);
    for (const [k, b] of btns) html += `<div class="jx-btn" data-k="${k}" title="${esc(b.tip)}" style="${css({ left: b.x, top: b.y - y0, width: b.w, height: b.h, ...img(b, b.up) })}"></div>`;
    // trung tâm tin hệ thống (client 系统消息.ini KUiSysMsgCentre: biểu tượng [MsgIcon_*] 24 × 24 ở mép phải, dòng chữ [MsgText] bên trái — anh 06/11
    // chiều "cái icon này bỏ góc này đi em", mũi tên trong ảnh: từ cuối dòng ô tin hệ thống sang góc phải dưới, ngay trên nút Bảo vật): biểu tượng
    // 组队 (moiDoi) + bảng dòng lời mời bên trái biểu tượng, đáy ngang đáy biểu tượng (bấm biểu tượng: hiện / ẩn — moiIcon)
    const MK = B.Market, TIN = { x: MK ? Math.round(MK.x + MK.w / 2 - 12) : 902, y: MK ? MK.y - 30 : 650, w: 24, h: 24 };
    html += at(Y(TIN), "jx-tinic", "<b></b>", { "background-image": `url(${BASE}btn/tin_doi.png)` }, ' title="Lời mời tổ đội / bang hội — bấm để xem, trả lời"');
    html += `<div class="jx-moip" style="${css({ right: F.w - TIN.x - 4, bottom: F.h - TIN.y - TIN.h })}"></div>`;
    bot.innerHTML = html;
    // ---- hàng biểu tượng trạng thái: dán góc trái trên (ảnh client anh gửi 27/10: sát mép trái, ngay dưới dải trên) ----
    const sb = document.createElement("div");
    sb.className = "jx-stbar";
    // ---- bảng nhiệm vụ: góc trái, dưới hàng biểu tượng trạng thái (anh 28/10) ----
    const nv = document.createElement("div");
    nv.className = "jx-nvbang";
    nv.innerHTML = `<div class="jx-nv-dau"><span>Nhiệm vụ</span><i class="jx-nv-nut"></i></div><div class="jx-nv-than"></div>`;
    // ---- bảng đội ngũ: góc trái, dưới hàng biểu tượng trạng thái, trên bảng nhiệm vụ (anh 29/10 — setDoi) ----
    const doi = document.createElement("div");
    doi.className = "jx-doi";
    doi.onclick = (e) => { if (e.target.closest(".jx-doi-tv") && this.cb.onDoi) this.cb.onDoi(); };
    // HUD vùng (main truyền s.zoneHud trong drawMinimap): góc trên giữa, dưới dải trên, không che minimap (game.css .jx-zonehud)
    const zh = document.createElement("div"); zh.className = "jx-zonehud"; zh.style.display = "none";
    root.append(top, bot, chat, mm, sb, doi, nv, zh); this.zoneEl = zh;
    // Giao diện HUD mới (24/12/2026, ?hud=cu = giao diện gốc để so sánh): khung chân dung góc trái trên chứa
    // thanh máu/nội lực/thể lực/kinh nghiệm (dời nút thanh sẵn có, giữ nguyên hành vi), nút thu gọn/mở nhớ lựa chọn
    this.hudCu = /[?&]hud=cu\b/.test(location.search);
    if (/[?&]fps=1\b/.test(location.search)) document.body.classList.add("fps-hien"); // GIAOD3: FPS ẩn mặc định, ?fps=1 mới hiện
    if (!this.hudCu) {
      root.classList.add("hud-moi");
      const chan = document.createElement("div");
      chan.className = "jx-hud2-chan";
      chan.innerHTML = `<div class="jx-hud2-mat"><span class="jx-hud2-chu">V</span><b class="jx-hud2-cap"></b></div>
        <div class="jx-hud2-than"><div class="jx-hud2-ten"><span class="jx-hud2-name">Nhân vật</span></div></div>`;
      const than = chan.querySelector(".jx-hud2-than");
      const nhan = { life: "Sinh lực", mana: "Nội lực", stamina: "Thể lực", exp: "Kinh nghiệm" };
      for (const k of ["life", "mana", "stamina", "exp"]) {
        const bar = top.querySelector(`.jx-bar.${k}`); if (!bar) continue;
        const hang = document.createElement("div"); hang.className = `jx-hud2-hang ${k}`;
        hang.innerHTML = `<label>${nhan[k]}</label>`; hang.appendChild(bar); than.appendChild(hang);
      }
      const tenHang = chan.querySelector(".jx-hud2-ten");
      const lv = top.querySelector(".jx-lv"), rk2 = top.querySelector(".jx-rank");
      if (lv) { lv.classList.add("jx-hud2-lv"); tenHang.appendChild(lv); }
      if (rk2) { rk2.classList.add("jx-hud2-rank"); rk2.title = "Hạng cấp trong máy chủ — bấm: bảng xếp hạng"; tenHang.appendChild(rk2); }
      root.appendChild(chan); this.hud2Chan = chan;
      const gon = document.createElement("button");
      gon.type = "button"; gon.className = "jx-hud-gon"; gon.textContent = "Thu gọn HUD";
      gon.title = "Thu gọn / mở thanh máu, nội lực, kinh nghiệm và hàng chiêu";
      const datGon = (g) => { root.classList.toggle("hud-gon", g); gon.textContent = g ? "Mở HUD" : "Thu gọn HUD"; gon.setAttribute("aria-expanded", String(!g)); };
      try { datGon(localStorage.getItem("vl-hud-gon") === "1"); } catch { datGon(false); }
      gon.onclick = (e) => { e.preventDefault(); e.stopPropagation(); const g = !root.classList.contains("hud-gon"); datGon(g); try { localStorage.setItem("vl-hud-gon", g ? "1" : "0"); } catch {} };
      gon.onpointerdown = (e) => e.stopPropagation();
      root.appendChild(gon); this.hudGonBtn = gon;
    }
    // Bản đồ thế giới: overlay gắn thẳng vào body — nằm trong #jxhud (z-index 3 + pointer-events:none) thì bị cửa sổ
    // #jxwin (z 4) che và click xuyên qua không đóng/chạy được (lỗi live 15/12). Ở body + z 9500 + pointer-events:auto
    // (game.css) mới chắc chắn trên mọi HUD.
    document.querySelectorAll("body > .jx-worldmap").forEach((el) => el.remove());
    const wo = document.createElement("div"); wo.className = "jx-worldmap"; wo.style.display = "none";
    wo.innerHTML = `<div class="jx-wm-head"><b>Bản đồ thế giới — Chiến Võ Lâm Xưa</b><span>11 vùng · 255 bãi · bấm để chạy tới · Esc để đóng</span><button type="button">Đóng ✕</button></div><canvas></canvas><div class="jx-wm-foot"></div>`;
    document.body.appendChild(wo); this.worldEl = wo;
    // chặn click/chạm xuyên xuống game phía dưới overlay
    for (const ev of ["pointerdown", "mousedown", "touchstart"]) wo.addEventListener(ev, (e) => e.stopPropagation());
    wo.querySelector("button").onclick = (e) => { e.preventDefault(); e.stopPropagation(); this._dongWorldMap(); };
    wo.onclick = (e) => { e.stopPropagation(); if (e.target === wo || e.target.classList.contains("jx-wm-head") || e.target.classList.contains("jx-wm-foot")) this._dongWorldMap(); }; // bấm nền đóng
    wo.querySelector("canvas").onclick = (e) => { e.preventDefault(); e.stopPropagation(); const t = this._wmT; if (!t) return;
      const r = e.currentTarget.getBoundingClientRect();
      const u = Math.max(0, Math.min(1, ((e.clientX - r.left) / r.width * t.cw - t.dx) / t.dw));
      const v = Math.max(0, Math.min(1, ((e.clientY - r.top) / r.height * t.ch - t.dy) / t.dh));
      this._dongWorldMap(); // đóng ngay trước khi main dịch chuyển/chạy tới (test), không để overlay che màn chờ
      cb.onMapClick && cb.onMapClick(t.ox + u * t.w, t.oy + v * t.h); };
    // Esc đóng bản đồ thế giới (capture: không để game mở thêm bảng Esc phía dưới)
    addEventListener("keydown", (e) => { if (this.mmWorld && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this._dongWorldMap(); } }, true);
    parent.appendChild(root);
    this.el = root; this.top = top; this.bot = bot; this.chatBox = chat; this.mm = mm; this.stBar = sb; this.nvBang = nv; this.doiBang = doi;
    this._nvBang(nv);

    // ---- nút: khung Up / Over / Down theo ini; nút bật / tắt giữ khung Down khi bật ----
    const wire = (el, b, key, onClick) => {
      const frame = (f) => (el.style.backgroundPositionX = `${-(f ?? b.up) * b.w}px`);
      const rest = () => frame(b.check && this.toggles[key] ? b.down : b.up);
      rest();
      el.onmouseenter = () => b.over != null && !(b.check && this.toggles[key]) && frame(b.over);
      el.onmouseleave = rest;
      el.onpointerdown = (e) => { e.preventDefault(); e.stopPropagation(); }; el.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); b.down != null && frame(b.down); };
      el.onmouseup = rest;
      el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); if (b.check) { this.toggles[key] = !this.toggles[key]; rest(); } onClick(this.toggles[key]); }; // bam bieu tuong khong xuyen xuong dat
      el._rest = rest;
    };
    bot.querySelectorAll(".jx-slot[data-slot]").forEach((el) => {
      const i = +el.dataset.slot;
      el.onclick = (e) => cb.onSlot && cb.onSlot(i, e);
      el.onpointerdown = (e) => cb.onSlotDown && cb.onSlotDown(i, e);
      el.oncontextmenu = (e) => { e.preventDefault(); if (cb.onSlotMenu) cb.onSlotMenu(i, e); };
      el.onmousemove = (e) => cb.onSlotTip && cb.onSlotTip(i, e);
      el.onmouseleave = () => cb.onSlotTip && cb.onSlotTip(-1);
    });
    bot.querySelectorAll(".jx-skill[data-skill]").forEach((el) => {
      el.onclick = (e) => { e.stopPropagation(); if (cb.onSkillTip) cb.onSkillTip(null); if (cb.onSkillSlot) cb.onSkillSlot(el.dataset.skill, el); };
      el.oncontextmenu = (e) => { e.preventDefault(); el.onclick(e); };
      el.onmousemove = (e) => cb.onSkillTip && cb.onSkillTip(el.dataset.skill, e);
      el.onmouseleave = () => cb.onSkillTip && cb.onSkillTip(null);
    });
    bot.querySelectorAll(".jx-btn[data-k]").forEach((el) => { const k = el.dataset.k; wire(el, B[k], k, (on) => cb.onButton && cb.onButton(k, on)); });
    mm.querySelectorAll(".jx-mmbtn").forEach((el) => { const k = el.dataset.k; wire(el, MM.buttons[k], k, () => this._mmButton(k)); });
    chat.querySelectorAll(".jx-cbtn").forEach((el) => { const k = el.dataset.c; wire(el, S[k], "c_" + k, (on) => this._chatButton(k, on)); });
    // ô tin hệ thống dưới khung chat (SysRoom của client — anh 27/10: "vũ khí không phù hợp, lên ngựa không đánh được, nội lực không đủ thì ở
    // dưới"): câu cảnh báo (hud.canh) — mở sẵn, nút bật / tắt của client
    this.toggles.c_sysOpen = true; chat.querySelector('[data-c="sysOpen"]')._rest();
    chat.querySelector(".jx-sys").addEventListener("click", (e) => { const a = e.target.closest(".moi:not(.tat) a[data-v]"); if (a) this.moiChon(+a.parentNode.dataset.id, a.dataset.v); });
    // biểu tượng lời mời tổ đội (góc phải dưới): bấm -> hiện / ẩn dòng lời mời bên trái (cb.onMoi(null, null): chỉ tiếng bấm); chữ trong dòng -> trả lời
    bot.querySelector(".jx-tinic").onclick = (e) => { e.stopPropagation(); this.moiIcon(); if (this.cb.onMoi) this.cb.onMoi(null, null); };
    bot.querySelector(".jx-moip").addEventListener("click", (e) => { e.stopPropagation(); const a = e.target.closest(".moi a[data-v]"); if (a) this.moiChon(+a.parentNode.dataset.id, a.dataset.v); });
    this._keoChat(chat);

    // ---- chat ----
    const input = bot.querySelector(".jx-input"), back = bot.querySelector(".jx-inback");
    input.onfocus = () => (back.style.backgroundPositionX = `${-ib.w}px`);
    input.onblur = () => (back.style.backgroundPositionX = "0px");
    input.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { this.send(); input.blur(); }
      if (e.key === "Escape") input.blur();
    };
    chat.querySelectorAll(".jx-tab").forEach((el) => (el.onclick = () => { this.tab = el.dataset.t; this._renderChat(); this._veGhim(); })); // thẻ Bang hội: ghim công cáo (ghimTab)
    bot.querySelector(".jx-chbtn").onclick = () => this._channelMenu();
    chat.querySelector(".jx-chat").onwheel = (e) => { e.currentTarget.scrollTop += e.deltaY; };
    // khoe đồ (anh 12/11 — main.js khoeDo): rê chuột (máy tính) / chạm (điện thoại — khung chat dienthoai.js cũng vẽ bằng chatHtml) chữ <tên đồ>
    // của tin -> ô xem món (cb.onKhoe); rời chữ -> ẩn
    let khoeDang = null;
    const khoeXem = (e, cham) => {
      const s = e.target && e.target.closest ? e.target.closest(".jx-khoe") : null, m = s && this.msgs.find((x) => x.kid === +s.dataset.kid);
      if (m && m.it) { khoeDang = s; if (this.cb.onKhoe) this.cb.onKhoe(m.it, e); if (cham) e.stopPropagation(); }
      else if (khoeDang && !cham) { khoeDang = null; if (this.cb.onKhoe) this.cb.onKhoe(null); }
    };
    addEventListener("mousemove", (e) => khoeXem(e, false), true);
    addEventListener("click", (e) => khoeXem(e, true), true);
    // nhắn tin mật (anh 13/11 "ctrl + click vào tên người đang rao để nhắn tin với họ"): Ctrl + bấm tên người nói ở khung chat; điện thoại (không có Ctrl):
    // chạm tên ở khung chat
    addEventListener("click", (e) => {
      const s = e.target && e.target.closest ? e.target.closest(".jx-ten") : null; if (!s) return;
      if (!e.ctrlKey && !document.body.classList.contains("dt")) return;
      e.stopPropagation(); e.preventDefault(); this.datMat(s.dataset.ten);
    }, true);
    this._setChannel(this.channel);
    this._renderChat();

    // ---- bản đồ nhỏ ----
    this.mmCv = mm.querySelector(".jx-mm canvas");
    this.mmCv.onclick = (e) => {
      if (!this.mmView) return;
      const r = this.mmCv.getBoundingClientRect(), k = this.mmCv.width / r.width;
      const sc = this.mmView.sc || 1, px = (e.clientX - r.left) * k / sc + this.mmView.x, py = (e.clientY - r.top) * k / sc + this.mmView.y;
      const [mox, moy] = this.mmOffset || [0, 0]; cb.onMapClick && cb.onMapClick(px / (this.mmScaleUsed || MM.scale) + mox, py / (this.mmScaleUsed || MM.scale) + moy);
    };
    // bấm tên bãi: bản đồ lớn / nhỏ như phím Tab (anh 26/10: bỏ menu chọn bãi — đi bãi bằng Xa phu)
    const nameEl = mm.querySelector(".jx-mm-name");
    nameEl.onclick = () => this._mmButton("SwitchBtn");
    nameEl.title = "Bấm: bản đồ lớn / nhỏ (Tab)";
    // giữ chuột phải kéo: xem chỗ khác của bản đồ như client (Ba Lăng rộng) — khung đứng yên ở chỗ đã kéo; bấm chuột phải không kéo, phím
    // Tab hoặc đổi bản đồ thì về lại theo nhân vật. Bấm chuột trái vẫn là chạy tới chỗ bấm
    this.mmCv.oncontextmenu = (e) => e.preventDefault();
    this.mmCv.onpointerdown = (e) => {
      if (e.button !== 2 || !this.mmView) return;
      e.preventDefault(); e.stopPropagation();
      const r = this.mmCv.getBoundingClientRect(), k = this.mmCv.width / r.width, x0 = e.clientX, y0 = e.clientY, v0 = { ...this.mmView };
      let moved = false;
      const mv = (ev) => {
        const dx = (ev.clientX - x0) * k, dy = (ev.clientY - y0) * k;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        if (moved) this.mmFree = { x: v0.x - dx, y: v0.y - dy };
      };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (!moved) this.mmFree = null; };
      addEventListener("pointermove", mv); addEventListener("pointerup", up);
    };
    const posEl = mm.querySelector(".jx-mm-pos"), posIn = mm.querySelector(".jx-mm-input");
    this.mmNameEl = nameEl; this.mmPosEl = posEl; // đệm phần tử: drawMinimap gọi mỗi khung, khỏi querySelector lại (FPS)
    posEl.onclick = () => { posIn.style.display = "block"; posIn.value = ""; posIn.placeholder = posEl.textContent; posIn.focus(); };
    posIn.onkeydown = (e) => {
      e.stopPropagation();
      // tọa độ hiển thị trên map mở rộng đã cộng lệch không âm (_toaDoLech — drawMinimap): nhập theo số đang hiện thì trừ lệch
      // về tọa độ client gốc cho onGoto; nhập số âm (kiểu cũ) thì giữ nguyên, không trừ lệch
      if (e.key === "Enter") { const m = /^\s*(-?\d+)\s*[\/ ,.]\s*(-?\d+)\s*$/.exec(posIn.value);
        if (m && cb.onGoto) { const [lx, ly] = this._toaDoLech || [0, 0];
          cb.onGoto(+m[1] < 0 ? +m[1] : +m[1] - lx, +m[2] < 0 ? +m[2] : +m[2] - ly); }
        else if (posIn.value.trim()) this.msg("Tọa độ ghi dạng 200/200"); hidePos(); }
      if (e.key === "Escape") hidePos();
    };
    // ẩn ngay (không đợi mất focus — trang ẩn / chưa focus được thì sự kiện blur không tới)
    const hidePos = () => { posIn.style.display = "none"; posIn.blur(); };
    posIn.onblur = hidePos;
    mm.querySelector(".jx-auto").onclick = () => cb.onButton && cb.onButton("Auto");
    const tt = (this.ttBtn = mm.querySelector(".jx-ttbtn"));
    tt.onmousedown = (e) => { e.preventDefault(); tt.style.backgroundPosition = "-23px 0"; };
    tt.onmouseleave = tt.onmouseup = () => this.setTroThu(this.ttOpen);
    tt.onclick = () => cb.onButton && cb.onButton("TroThu");
    tt.oncontextmenu = (e) => { e.preventDefault(); if (cb.onButton) cb.onButton("Auto"); };
    const lp = mm.querySelector(".jx-lpbtn");
    lp.onmousedown = (e) => { e.preventDefault(); lp.style.backgroundPosition = "-23px 0"; };
    lp.onmouseleave = lp.onmouseup = () => { lp.style.backgroundPosition = "0 0"; };
    lp.onclick = () => cb.onButton && cb.onButton("NhanThuong");
    const hd = (this.hdBtn = mm.querySelector(".jx-hdbtn"));
    hd.onmousedown = (e) => { e.preventDefault(); hd.style.backgroundPosition = "-25px 0"; };
    hd.onmouseleave = hd.onmouseup = () => this.setHuongDan(this.hdOpen);
    hd.onclick = () => cb.onButton && cb.onButton("HuongDan");
    // Phân Thân (anh 05/11): 3 khung — 0 thường, 1 rê / nhấn / khung đang mở
    const ptb = (this.ptBtn = mm.querySelector(".jx-ptbtn"));
    ptb.onmousedown = (e) => { e.preventDefault(); ptb.style.backgroundPosition = "-23px 0"; };
    ptb.onmouseenter = () => { ptb.style.backgroundPosition = "-23px 0"; };
    ptb.onmouseleave = ptb.onmouseup = () => this.setPhanThan(this.ptOpen);
    ptb.onclick = () => cb.onButton && cb.onButton("PhanThan");
    mm.querySelector(".jx-zlbtn").onclick = () => cb.onButton && cb.onButton("NhomZalo");
    for (const s of [".jx-bcbtn", ".jx-bcchu"]) mm.querySelector(s).onclick = () => cb.onButton && cb.onButton("BauCua");
    const kat = (this.katBtn = mm.querySelector(".jx-katbtn"));
    kat.onmouseenter = () => { kat.style.backgroundPosition = "-19px 0"; };
    kat.onmouseleave = () => { kat.style.backgroundPosition = "0 0"; };
    kat.onmousedown = (e) => e.preventDefault();
    kat.onclick = () => cb.onButton && cb.onButton("KhoaAnToan");
    this.setKhoaAnToan(this.katTt || { co: 0, mo: 0 });

    this.layout();
    addEventListener("resize", () => this.layout());
    return this;
  }

  // 9 ô đồ của dải dưới (phím 1–9, client ShortcutUseItem): q = { ic, n, tu } | null
  setQuick(list) {
    const sig = JSON.stringify(list);
    if (!this.bot || sig === this._qSig) return;
    this._qSig = sig;
    this.bot.querySelectorAll(".jx-slot[data-slot]").forEach((el) => {
      const q = list[+el.dataset.slot];
      // GIAOD3: số phím 1–9 luôn hiện ở góc ô (kể cả ô trống), ô trống viền sáng rõ (game.css .trong)
      el.innerHTML = (q ? `<img class="jx-qi" src="assets/web/icon/${esc(q.ic)}" alt="" draggable="false">${q.skill ? "" : `<b class="jx-qn">${q.n}</b>`}${q.tu ? `<i class="jx-qa">${q.tu}%</i>` : ""}` : "")
        + `<b class="jx-phim">${+el.dataset.slot + 1}</b>`;
      el.classList.toggle("trong", !q);
      el.classList.toggle("empty", !!q && !q.skill && !q.n);
      el.classList.toggle("ky", !!(q && q.skill)); // ô đang là võ công (điện thoại ngang: hình cắt tròn — game.css)
    });
  }

  // 2 ô kỹ năng: icon chiêu đang chọn (chưa chọn: trống = đòn thường). Rê chuột: ô xem chiêu của game (cb.onSkillTip) — bản đầu là chữ
  // title của trình duyệt (anh 26/10 "hiển thị thông tin kĩ năng đồng bộ game")
  setSkills(o) {
    const sig = JSON.stringify(o);
    if (!this.bot || sig === this._sSig) return;
    this._sSig = sig;
    for (const side of ["left", "right"]) {
      const el = this.bot.querySelector(`.jx-skill[data-skill="${side}"]`), q = o[side]; if (!el) continue;
      el.innerHTML = (q && q.ic ? `<img class="jx-qi" src="assets/web/icon/${esc(q.ic)}" alt="" draggable="false">` : "")
        + `<b class="jx-phim">${side === "left" ? "T" : "P"}</b>`; // GIAOD3: phím ô chiêu T/P
      el.classList.toggle("trong", !(q && q.ic));
      if (q && q.tip) el.dataset.tip = q.tip; else delete el.dataset.tip; // ô T đang là đòn thường: chữ gợi ý (windows.js _tipChu)
    }
  }

  // lớp hồi chiêu trên ô có võ công (anh 26/10: Đoạn Hồn Thích có hồi chiêu mà người chơi không biết): c = { left, right, slots: [× 9] },
  // mỗi ô { k: phần còn lại 0..1, s: giây còn } | null — quạt tối quét theo chiều kim đồng hồ + số giây. Gọi mỗi khung (main.js hud)
  setCooldowns(c) {
    if (!this.bot) return;
    const put = (el, v) => {
      if (!el) return;
      let o = el.querySelector(".jx-cd");
      if (!v) { if (o) o.remove(); return; }
      if (!o) { o = document.createElement("i"); o.className = "jx-cd"; el.appendChild(o); }
      o.style.background = `conic-gradient(rgba(0,0,0,.62) ${(v.k * 360).toFixed(1)}deg, rgba(0,0,0,0) 0)`;
      const t = v.s >= 10 ? String(Math.ceil(v.s)) : v.s.toFixed(1);
      if (o.textContent !== t) o.textContent = t;
    };
    put(this.bot.querySelector('.jx-skill[data-skill="left"]'), c.left);
    put(this.bot.querySelector('.jx-skill[data-skill="right"]'), c.right);
    this.bot.querySelectorAll(".jx-slot[data-slot]").forEach((el) => put(el, (c.slots || [])[+el.dataset.slot]));
  }

  // ---------- ô chữ góc trái dải trên (mục DateTime của client) ----------
  // Lần lượt mỗi 3 giây: chữ logo · ngày giờ · máy chủ · số người trực tuyến · mạng (anh muốn 23/10). get() -> { server, online,
  // ping (ms | null) }. Mạng theo ngưỡng client: < SmoothPing "Hoạt động tốt", < CrowdPing "Quá đông người", còn lại "Bị gián đoạn".
  // Rê chuột: màu OverColor + chú thích của client; bấm: sang chữ kế.
  setInfo(get) {
    this.info = get; this.infoI = 0; this.infoAt = 0;
    const el = this.top.querySelector(".jx-logo"), L = this.M.logo;
    el.title = L.tip;
    el.onmouseenter = () => { this.infoOver = true; this.tickInfo(performance.now(), true); };
    el.onmouseleave = () => { this.infoOver = false; this.tickInfo(performance.now(), true); };
    el.onmousedown = () => (el.style.color = rgb(L.sel));
    el.onclick = () => { this.infoI++; this.infoAt = performance.now(); this.tickInfo(this.infoAt, true); };
  }
  netState(ms) { const N = this.M.logo.net; return ms == null ? N[N.length - 1] : N.find((n) => n.ping != null && ms < n.ping) || N[N.length - 1]; }
  tickInfo(now, force) {
    if (!this.el || !this.info) return;
    if (now - this.infoAt >= 3000) { this.infoI++; this.infoAt = now; force = true; }
    if (!force && now - (this.infoDrawn || 0) < 500) return;
    this.infoDrawn = now;
    const L = this.M.logo, s = this.info(), d = new Date(), z = (n) => String(n).padStart(2, "0");
    const net = this.netState(s.ping);
    const items = [
      [L.text, L.color],
      [`${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())} ${z(d.getDate())}-${z(d.getMonth() + 1)}-${d.getFullYear()}`, L.color],
      [s.server, L.color],
      [`Trực tuyến: ${s.online}`, L.color],
      [s.ping == null ? net.msg : `${net.msg} ${Math.round(s.ping)} ms`, net.color],
      ...(s.ky ? [[s.ky, L.color]] : []), // chữ ký bản gốc (anh 11/11 — an-ky.js KY_NGAN)
    ];
    const [t, c] = items[this.infoI % items.length], el = this.top.querySelector(".jx-logo");
    if (force && (!s.ky || ((kyChuan() ^ 0x5a5a1234) >>> 0) !== 1475302667)) voKy("dải trên");
    if (el.textContent !== t) el.textContent = t;
    el.style.color = rgb(this.infoOver ? L.over : c);
  }

  // con trỏ chuột của client (ui\ui3\公共.ini CursorList: 0 thường, 1 tấn công, 2 nói chuyện NPC, 3 nhặt đồ…) -> giá trị CSS cursor
  // đường dẫn đầy đủ: url() trong biến CSS được tính theo file CSS dùng biến đó (src/game/game.css), không theo trang
  cursorCss(i) { const c = (this.M.cursors || [])[i] || (this.M.cursors || [])[0]; return c ? `url("${new URL(BASE + c.file, location.href).href}") ${c.hx} ${c.hy}, auto` : "auto"; }
  // phím Del của client (ClearMessage): xóa tin trong khung chat
  clearChat() { this.msgs = []; this._renderChat(); }

  setToggle(k, on) { this.toggles[k] = on; const el = this.el.querySelector(`[data-k="${k}"]`); if (el && el._rest) el._rest(); }
  // hàng biểu tượng trạng thái (xem đầu file). Chỉ dựng lại khi danh sách / chữ thời gian đổi
  setStates(list) {
    if (!this.stBar) return;
    // ≥ 1 ngày: "13n" (anh 16/11 — Nhất Kỷ / Càn khôn 14 ngày: "335h" dài quá ô 24 điểm, chữ 2 biểu tượng dính nhau)
    const gio = (t) => (t == null ? "" : t >= 86400 ? Math.floor(t / 86400) + "n" : t >= 3600 ? Math.floor(t / 3600) + "h" : t >= 60 ? Math.floor(t / 60) + "m" : Math.max(0, Math.ceil(t)) + "s");
    const L = list.slice(0, 20).map((s) => [s.img, gio(s.t), s.n, s.d, s.xau ? 1 : s.hoi ? 2 : 0]), sig = JSON.stringify(L); // 2: chiêu tự phát đang hồi (anh 17/11 — hình xám)
    if (sig === this._stSig) return;
    this._stSig = sig;
    this.stBar.innerHTML = L.map(([img, g, n, d, xau], i) => `<div class="jx-st${xau === 1 ? " xau" : xau === 2 ? " hoi" : ""}" data-tip="${esc(`<color=Yellow>${n}<color>` + (d ? "\n" + d : ""))}" style="${css({ left: (i % 10) * 24, top: Math.floor(i / 10) * 36 })}"><img src="assets/ui/${img}" alt=""><span>${g}</span></div>`).join("");
  }
  // ---------- bảng nhiệm vụ góc trái ----------
  _nvBang(nv) {
    let gon = false;
    try { gon = localStorage.getItem("vl_nvGon") === "1"; } catch {}
    const nut = nv.querySelector(".jx-nv-nut"), dau = nv.querySelector(".jx-nv-dau");
    const ve = (f) => { nut.style.backgroundImage = `url(${BASE}btn/${this.nvGon ? "sys_down" : "sys_up"}.png)`; nut.style.backgroundPosition = `${-15 * f}px 0`; };
    const dat = (g) => { this.nvGon = g; nv.classList.toggle("gon", g); dau.dataset.tip = g ? "Bấm: mở rộng bảng nhiệm vụ" : "Bấm: thu gọn bảng nhiệm vụ"; ve(0); try { localStorage.setItem("vl_nvGon", g ? "1" : "0"); } catch {} this._nvCao(); };
    dau.onmouseenter = () => ve(2); dau.onmouseleave = () => ve(0);
    dau.onmousedown = (e) => { e.preventDefault(); ve(1); };
    dau.onclick = () => dat(!this.nvGon);
    const than = nv.querySelector(".jx-nv-than");
    than.onclick = (e) => { const k = e.target.closest("[data-k]"); if (k && this.cb.onNhiemVu) this.cb.onNhiemVu(k.dataset.k); };
    than.onwheel = (e) => { than.scrollTop += e.deltaY; e.stopPropagation(); };
    dat(gon);
  }
  // chỗ đứng các bảng bên trái: hàng biểu tượng trạng thái dưới dải trên; bảng đội ngũ + bảng nhiệm vụ dưới 2 hàng biểu tượng (bảng đo sát thương
  // của mộc nhân — mocnhan.js, góc trái trên — đang mở thì xuống dưới bảng đó). Bảng đã kéo chỗ khác (bố cục — keoBang) đứng theo chỗ đã kéo,
  // bảng còn lại xếp như trên. Chiều cao tối đa bảng nhiệm vụ: tới đỉnh khung chat (khung chat kéo cao được) nếu khung chat nằm dưới bảng, không
  // thì tới đáy màn hình; ít nhất 160
  _nvCao() {
    const nv = this.nvBang; if (!nv || !this.chatBox) return;
    const s = this._tiLe(), bc = this.bc || {}, mn = document.querySelector(".mn"), d = this.doiBang;
    const dat = (el, c, top) => { if (c) return this._dat(el, c, s); el.style.left = ""; el.style.top = top; };
    dat(this.stBar, bc.st, 28 + (this.lech || 0) + "px");
    if (mn) dat(mn, bc.mn, "");
    let y = 28 + (this.lech || 0) + (bc.st ? 4 : 76 * s);
    // GIAOD4: HUD mới có khung chân dung góc trái trên — bảng đội/nhiệm vụ xuống dưới chân dung, không che tiêu đề + nút thu gọn
    if (this.hud2Chan && !bc.doi && !bc.nv) y = Math.max(y, this.hud2Chan.getBoundingClientRect().bottom + 8);
    if (mn && !bc.mn && (mn.classList.contains("on") || mn.classList.contains("bc-keo"))) y = Math.max(y, mn.getBoundingClientRect().bottom + 6);
    // bảng đội ngũ (có đội) nằm ngay dưới, bảng nhiệm vụ xuống dưới nó
    if (d) { dat(d, bc.doi, Math.round(y) + "px"); if (!bc.doi && (d.classList.contains("on") || d.classList.contains("bc-keo"))) y += d.offsetHeight * s + 4; }
    dat(nv, bc.nv, Math.round(y) + "px");
    const r = nv.getBoundingClientRect(), c = this.chatBox.getBoundingClientRect(), day = r.left < c.right && r.top < c.top ? c.top : innerHeight;
    nv.querySelector(".jx-nv-than").style.maxHeight = Math.max(48, (day - r.top) / s - 18 - 6) + "px"; // không ép cao tối thiểu lớn: bảng nhiệm vụ không đè khung chat/bảng dưới (quest chồng)
  }
  setNhiemVu(nhom) {
    if (!this.nvBang) return;
    const sig = JSON.stringify(nhom);
    if (sig === this._nvSig) return this._nvCao();
    this._nvSig = sig;
    const doan = ([t, mau, k]) => `<span${k ? ` class="bam" data-k="${esc(k)}"` : ""}${mau ? ` style="color:${rgb(mau)}"` : ""}>${esc(t)}</span>`;
    this.nvBang.querySelector(".jx-nv-than").innerHTML = nhom.length ? nhom.map((g) => `<div class="jx-nv-nhom">${esc(g.ten)}</div>` + g.muc.map((m) =>
      `<div class="jx-nv-muc"><div class="jx-nv-ten">${esc(m.ten)}${m.phu ? ` <span>${esc(m.phu)}</span>` : ""}</div>` +
      m.dong.map((d) => `<div class="jx-nv-dong">${d.map(doan).join("")}</div>`).join("") + "</div>").join("")).join("")
      : `<div class="jx-nv-dong trong">Chưa nhận nhiệm vụ nào</div>`;
    this._nvCao();
  }
  setTroThu(open) { this.ttOpen = !!open; if (this.ttBtn) this.ttBtn.style.backgroundPosition = open ? "-23px 0" : "0 0"; }
  setHuongDan(open) { this.hdOpen = !!open; if (this.hdBtn) this.hdBtn.style.backgroundPosition = open ? "-25px 0" : "0 0"; }
  chamHuongDan(co) { if (this.hdBtn) this.hdBtn.classList.toggle("co-moi", !!co); }
  // ô 4 cột icon: Phân Thân (anh 05/11) — khung đang mở: khung 1 (sáng)
  setPhanThan(open) { this.ptOpen = !!open; if (this.ptBtn) this.ptBtn.style.backgroundPosition = open ? "-23px 0" : "0 0"; }
  // biểu tượng Bầu Cua (anh 10/11 lần 3 "icon đặt mọi nơi" — nhịp "bcua", may-chu/bau-cua.js nhipCon): ô 6 cột icon + chữ đếm ngược; ngoài giờ ẩn
  setBauCua(s) {
    const b = this.mm && this.mm.querySelector(".jx-bcbtn"), c = this.mm && this.mm.querySelector(".jx-bcchu"); if (!b || !c) return;
    b.classList.toggle("hien", !!s); c.classList.toggle("hien", !!s); c.classList.toggle("dat", !!s && s.p === "dat");
    const chu = bauCuaChu(s); if (c.textContent !== chu) c.textContent = chu;
  }
  // ổ khóa an toàn (anh 10/11 — main.js KAT onDoi, nhịp km): { co: đã có mật khẩu cấp 2, mo: trang này đang mở } -> hình khóa / mở + chữ rê chuột
  setKhoaAnToan(tt) {
    this.katTt = tt; const b = this.katBtn; if (!b || !tt) return;
    const dong = !!(tt.co && !tt.mo);
    b.style.backgroundImage = `url(${BASE}btn/${dong ? "khoa_dong" : "khoa_mo"}.png)`;
    b.classList.toggle("co-moi", !tt.co);
    b.title = !tt.co ? "Khóa an toàn — chưa đặt mật khẩu cấp 2\nBấm để đặt: bảo vệ giao dịch, bày bán / mua ở Chợ Trời, vứt đồ, hủy vật phẩm, xóa nhân vật"
      : dong ? "Khóa an toàn — đang khóa\nBấm để mở khóa hoặc đổi mật khẩu" : "Khóa an toàn — đang mở (tới khi thoát game hoặc tải lại trang)\nBấm để khóa lại hoặc đổi mật khẩu";
  }
  // dòng đếm giờ trên thuyền Phong Lăng Độ (main.js pldTick — anh 27/10): giữa phía trên màn hình như dòng tin chạy của client
  // (新闻消息来了.ini: rộng 400, chữ cỡ 14 màu 255,253,122, nền bóng đen độ trong 80); text null = ẩn
  setThuyen(text) {
    if (!this.el) return;
    let d = this.el.querySelector(".jx-thuyen");
    if (!d) { d = document.createElement("div"); d.className = "jx-thuyen"; this.el.appendChild(d); }
    this.thuyenOn = !!text;
    d.style.display = text ? "" : "none";
    if (text && typeof text === "string" && this.thuyenThem) text += this.thuyenThem; // Cuồng nộ liên kích (cuongno.js — anh 18/11)
    if (text && d.textContent !== text) d.textContent = text;
  }
  // số phần thưởng đang chờ nhận trên nút Nhận thưởng (anh 03/11 chọn "chấm đỏ có số" — main.js capNhatThuong): như số đỏ thẻ điện thoại; 0 = ẩn
  datThuong(n) {
    const b = this.mm && this.mm.querySelector(".jx-lpbtn"); if (!b) return;
    let s = b.querySelector(".jx-ntso");
    if (!s) { s = document.createElement("b"); s.className = "jx-ntso"; b.appendChild(s); }
    s.textContent = n > 0 ? String(n) : ""; s.style.display = n > 0 ? "" : "none";
    b.title = n > 0 ? `Nhận thưởng — ${n} phần thưởng chưa nhận` : "Đăng nhập nhận thưởng";
  }
  setAuto(on) { const el = this.mm.querySelector(".jx-auto"); el.textContent = "Tự đánh: " + (on ? "Bật" : "Tắt"); el.classList.toggle("off", !on); }

  // bảng đội ngũ (anh 29/10 "sau khi vào pt cần hiện bảng thông tin nhân vật trong team, tham khảo client"): client 队伍一览信息.ini — mỗi người
  // 1 ô 135 × 17, chữ cỡ 12 màu 165,255,203 canh giữa trên nền \spr\ui3\frame_member.spr (bản client này thiếu file hình -> khung tối viền
  // mảnh), client đặt ở (10, 36) — chỗ đó đã là hàng biểu tượng trạng thái nên xuống ngay dưới hàng đó. Thêm thanh sinh lực / nội lực mỏng
  // dưới tên. rows = [{ ten, truong, toi (là mình), xa (khác bản đồ / rời mạng — chữ xám, không thanh), hp, mp (%), tip }] | [] (ẩn)
  // Anh 29/10 lần 2 ("đội 8 người sẽ chèn mất thanh nhiệm vụ"): dòng đầu "Đội ngũ n / tối đa" thu gọn / mở như bảng nhiệm vụ (mũi tên sys_up /
  // sys_down của client, nhớ ở localStorage vl_doiGon); đội trên 4 người xếp 2 cột (mỗi ô 105) — 8 người chỉ 4 hàng. toiDa = số người tối đa.
  // Anh 29/10 lần 3 ("8 người 2 cột … thu gọn lại để khi full cũng đỡ rối"): thử mỗi người 1 dòng (sinh lực làm nền đỏ sau tên) — anh xem ảnh 2
  // kiểu rồi chọn lại kiểu này ("thanh máu với mana chọn style này đẹp rồi")
  setDoi(rows, toiDa) {
    const d = this.doiBang; if (!d) return;
    const sig = JSON.stringify([rows, toiDa]);
    if (sig === this._doiSig) return;
    this._doiSig = sig;
    const on = !!(rows && rows.length);
    d.classList.toggle("on", on);
    if (!on) { d.innerHTML = ""; return this._nvCao(); }
    if (this.doiGon == null) { try { this.doiGon = localStorage.getItem("vl_doiGon") === "1"; } catch { this.doiGon = false; } }
    d.classList.toggle("gon", this.doiGon); d.classList.toggle("hai", rows.length > 4);
    d.innerHTML = `<div class="jx-nv-dau jx-doi-dau" data-tip="${this.doiGon ? "Bấm: mở bảng đội ngũ" : "Bấm: thu gọn bảng đội ngũ"}"><span>Đội ngũ ${rows.length}${toiDa ? " / " + toiDa : ""}</span><i class="jx-nv-nut"></i></div>
      <div class="jx-doi-ds">${rows.map((r) => `<div class="jx-doi-tv${r.toi ? " toi" : ""}${r.xa ? " xa" : ""}" data-tip="${esc(r.tip)}">
      <div class="jx-doi-ten">${r.truong ? '<b class="jx-doi-truong">★</b> ' : ""}${esc(r.ten)}</div>${r.xa ? "" : `<div class="jx-doi-hp"><i style="width:${r.hp}%"></i></div><div class="jx-doi-mp"><i style="width:${r.mp}%"></i></div>`}</div>`).join("")}</div>`;
    const dau = d.querySelector(".jx-doi-dau"), nut = dau.querySelector(".jx-nv-nut");
    const ve = (f) => { nut.style.backgroundImage = `url(${BASE}btn/${this.doiGon ? "sys_down" : "sys_up"}.png)`; nut.style.backgroundPosition = `${-15 * f}px 0`; };
    dau.onmouseenter = () => ve(2); dau.onmouseleave = () => ve(0);
    dau.onmousedown = (e) => { e.preventDefault(); ve(1); };
    dau.onclick = (e) => { e.stopPropagation(); this.doiGon = !this.doiGon; try { localStorage.setItem("vl_doiGon", this.doiGon ? "1" : "0"); } catch {} this._doiSig = null; this.setDoi(rows, toiDa); };
    ve(0);
    this._nvCao();
  }
  // bộ đo FPS phải xuống dưới dải trên (main.js datFps — cửa sổ không phóng to): hàng biểu tượng trạng thái + bảng bên trái lùi xuống px
  datLech(px) { this.lech = px; this._nvCao(); }

  // ---------- bố cục: kéo thả bảng (anh 29/10 lần 3 "cho phép kéo thả các tab trên màn hình … lưu, lần sau vào lại acc đó lấy bố cục đó") ----------
  // Bảng kéo được: nhiệm vụ, đội ngũ, biểu tượng trạng thái, mộc nhân luyện công. bc = { khóa: [x, y, neo phải] } theo đơn vị khung 1024 (chia
  // tỉ lệ thu nhỏ s): x tính từ mép trái, hoặc từ mép phải khi bảng nằm nửa phải màn hình (đổi cỡ cửa sổ vẫn bám đúng mép); y từ mép trên.
  // Bảng không có trong bc xếp như cũ (_nvCao). Lưu theo nhân vật ở máy chủ: main.js boCuc -> hero.auto.boCuc
  _tiLe() { return Math.min(1, innerWidth / this.M.frame.w); }
  _bangKeo() {
    return [["nv", "Nhiệm vụ", this.nvBang], ["doi", "Đội ngũ", this.doiBang], ["st", "Biểu tượng trạng thái", this.stBar], ["mn", "Mộc nhân luyện công", document.querySelector(".mn")]].filter((b) => b[2]);
  }
  // đặt bảng el theo chỗ đã lưu c (giữ trong màn hình: ít nhất 24 điểm ảnh của bảng còn thấy theo chiều dọc)
  _dat(el, c, s) {
    const r = el.getBoundingClientRect(), x = c[2] ? innerWidth - c[0] * s - r.width : c[0] * s;
    el.style.left = Math.round(Math.max(0, Math.min(innerWidth - r.width, x))) + "px";
    el.style.top = Math.round(Math.max(0, Math.min(innerHeight - Math.min(r.height, 24), c[1] * s))) + "px";
  }
  // chỗ bảng el đang đứng -> [x, y, neo phải]
  _cho(el, s) {
    const r = el.getBoundingClientRect(), phai = r.left + r.width / 2 > innerWidth / 2 ? 1 : 0;
    return [Math.round((phai ? innerWidth - r.right : r.left) / s), Math.round(r.top / s), phai];
  }
  datBoCuc(bc) { this.bcLuu = JSON.stringify(bc || {}); this.bc = JSON.parse(this.bcLuu); this._nvCao(); }
  boCucNay() { return JSON.parse(JSON.stringify(this.bc || {})); }
  boCucDoi() { return JSON.stringify(this.bc || {}) !== (this.bcLuu || "{}"); }
  boCucMacDinh() { this.bc = {}; this._nvCao(); }
  // chế độ kéo thả: bảng hiện khung vàng nét đứt (bảng đang ẩn — chưa có đội, xa mộc nhân — cũng hiện để đặt chỗ), giữ chuột trái kéo; thanh
  // giữa trên màn hình: Lưu bố cục · Mặc định · Hủy -> cb.onBoCuc("luu" | "macDinh" | "huy")
  keoBang(on) {
    on = !!on;
    if (on === !!this.dangKeo || !this.el) return;
    this.dangKeo = on;
    if (on) {
      const bar = (this.bcBar = document.createElement("div"));
      bar.className = "jx-bcbar";
      bar.innerHTML = `<span>Giữ chuột trái kéo các bảng có khung vàng tới chỗ mới</span><b data-k="luu">Lưu bố cục</b><b data-k="macDinh">Mặc định</b><b data-k="huy">Hủy</b>`;
      bar.onclick = (e) => { const b = e.target.closest("[data-k]"); if (b && this.cb.onBoCuc) this.cb.onBoCuc(b.dataset.k); };
      this.el.appendChild(bar);
      // khung kéo nằm trong bảng; bảng vẽ lại ruột (setDoi / setStates thay innerHTML) thì gắn lại
      const lap = () => { if (!this.dangKeo) return; for (const [k, ten, el] of this._bangKeo()) this._khungKeo(k, ten, el); this._bcLap = requestAnimationFrame(lap); };
      lap();
    } else {
      cancelAnimationFrame(this._bcLap);
      for (const [, , el] of this._bangKeo()) { el.classList.remove("bc-keo"); const v = el.querySelector(":scope > .bc-vien"); if (v) v.remove(); }
      if (this.bcBar) { this.bcBar.remove(); this.bcBar = null; }
    }
    this._nvCao();
  }
  _khungKeo(k, ten, el) {
    if (!el.classList.contains("bc-keo")) { el.classList.add("bc-keo"); this._nvCao(); }
    if (el.querySelector(":scope > .bc-vien")) return;
    const v = document.createElement("div");
    v.className = "bc-vien";
    v.innerHTML = `<span>${esc(ten)}</span>`;
    // kéo theo chuột cả trang (khung có thể bị vẽ lại giữa chừng — thanh máu đồng đội đổi)
    v.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      const r0 = el.getBoundingClientRect(), dx = e.clientX - r0.left, dy = e.clientY - r0.top;
      const mv = (ev) => {
        const r = el.getBoundingClientRect();
        el.style.left = Math.round(Math.max(0, Math.min(innerWidth - r.width, ev.clientX - dx))) + "px";
        el.style.top = Math.round(Math.max(0, Math.min(innerHeight - Math.min(r.height, 24), ev.clientY - dy))) + "px";
        this.bc = { ...this.bc, [k]: this._cho(el, this._tiLe()) };
        this._nvCao();
      };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); document.body.classList.remove("bc-dang-keo"); };
      addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
      document.body.classList.add("bc-dang-keo");
    };
    el.appendChild(v);
  }
  // cửa sổ hẹp hơn 1024 px: thu nhỏ cho vừa (2 dải căn giữa; bản đồ nhỏ dán góc phải trên, khung chat dán góc trái dưới)
  layout() {
    const s = Math.min(1, innerWidth / this.M.frame.w);
    const sg = this.hudCu ? s : s * 0.86; // HUD mới gọn 14%: thấy nhiều màn chơi hơn, ô chiêu vẫn đủ bấm
    this.top.style.transform = `translateX(-50%) scale(${sg})`;
    this.bot.style.transform = `translateX(-50%) scale(${sg})`;
    this.mm.style.transform = this.stBar.style.transform = this.nvBang.style.transform = this.doiBang.style.transform = `scale(${s})`;
    // GIAOD4: khung chat thấp/gọn hơn (0,85) và nằm TRÊN thanh chiêu — neo đáy chat cách đỉnh dải dưới 8px, không che ô chiêu 1–9
    this.chatBox.style.transform = `scale(${this.hudCu ? s : s * 0.85})`;
    this.chatBox.style.bottom = this.hudCu ? "" : Math.round(this.bot.getBoundingClientRect().height + 8) + "px";
    if (this.hud2Chan) this.hud2Chan.style.transform = `scale(${Math.min(1, Math.max(0.58, innerWidth / 1150))})`;
    this._nvCao();
  }

  update(s) {
    if (!this.el) return; // chưa dựng (đồng hồ dự phòng có thể gọi trước khi vào game xong)
    const M = this.M, key = JSON.stringify(s);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.el.querySelector(".jx-lv").textContent = this.hudCu ? s.lvl : "Cấp " + s.lvl;
    this.el.querySelector(".jx-rank").textContent = this.hudCu ? (s.rank ?? "?") : "Hạng " + (s.rank ?? "?");
    if (this.hud2Chan) {
      const cap = this.hud2Chan.querySelector(".jx-hud2-cap");
      if (cap && cap.textContent !== String(s.lvl)) cap.textContent = s.lvl;
      if (s.name) {
        const nm = this.hud2Chan.querySelector(".jx-hud2-name"), chu = this.hud2Chan.querySelector(".jx-hud2-chu");
        if (nm && nm.textContent !== s.name) nm.textContent = s.name;
        const dau = [...String(s.name).trim()][0] || "V";
        if (chu && chu.textContent !== dau) chu.textContent = dau;
      }
    }
    const vals = { stamina: [s.stamina, s.staminaMax], life: [s.life, s.lifeMax], mana: [s.mana, s.manaMax], exp: [s.exp, s.expMax] };
    this.el.querySelectorAll(".jx-bar").forEach((el, i) => {
      const k = M.bars[i].key, [v, mx] = vals[k], r = mx > 0 ? Math.max(0, Math.min(1, v / mx)) : 0;
      // vẽ thanh bằng transform (không đổi width gây layout); chỉ ghi khi giá trị thật đổi
      const tr = `scaleX(${r.toFixed(4)})`;
      if (el.firstChild.style.transform !== tr) el.firstChild.style.transform = tr;
      const chu = k === "exp" ? (r * 100).toFixed(2) + "%" : `${Math.ceil(v)}/${mx}`;
      if (el.lastChild.textContent !== chu) el.lastChild.textContent = chu;
    });
  }

  // ---------- chat ----------
  // Tin hệ thống: khung chat thẻ "Khác" (chữ vàng 255,249,148 — MsgColor của khung tin client; đang xem thẻ khác thì chữ thẻ "Khác" đổi màu
  // SpecialColor của client tới khi bấm xem) + sổ ở ô tin hệ thống dưới khung chat (giữ tối đa theo ini)
  // text: chuỗi | [[chữ, màu?], …] (màu [r, g, b] — tô từng đoạn: tên đồ theo màu tên vật client…); mau: màu cả dòng (mặc định màu tin client);
  // nhan: dòng nhận kinh nghiệm / tiền khi đánh quái, nhặt tiền — chỉ ở thẻ Khác (thông báo khác hiện cả ở Tất cả). Thẻ Khác đổi màu khi có
  // dòng mới mà thẻ đang xem không hiện
  msg(text, mau, nhan = false) {
    if (!this.el) return;
    const parts = Array.isArray(text) ? text : null;
    // chống spam/dính toast: cùng một nội dung lặp lại trong 4 giây chỉ hiện 1 lần (dòng nhận exp/tiền nhan
    // chỉ gộp khi trùng hệt trong 0,8 giây — số tiền/exp khác nhau vẫn hiện đủ); mỗi lần gộp cũng khỏi vẽ lại chat
    const khoaTin = (parts ? parts.map(([t]) => t).join("") : String(text)) + "|" + (nhan ? 1 : 0);
    const bayTin = performance.now(), hanTin = nhan ? 800 : 4000;
    this._tinGan = this._tinGan || new Map();
    if (bayTin - (this._tinGan.get(khoaTin) || -1e9) < hanTin) { this._tinGop = (this._tinGop || 0) + 1; return; }
    this._tinGan.set(khoaTin, bayTin);
    if (this._tinGan.size > 120) for (const [k, t] of this._tinGan) if (bayTin - t > 4000) this._tinGan.delete(k);
    if (this.tab !== "Khác" && (this.tab !== "Tất cả" || nhan)) this.tinMoi = true;
    this.chat("TIN", "", parts ? parts.map(([t]) => t).join("") : text, false, { parts, mau, ...(nhan ? { nhan: 1 } : {}) });
  }
  // ghim của quản trị (anh 03/11 "làm 1 cái ghim cho admin, để gửi thông báo code hay gì mới" — chọn kiểu 1; main.js ghimNhan): dòng "[Ghim] …"
  // chữ vàng nền tối viền vàng ở đầu danh sách chat, danh sách chừa khoảng trên bằng dòng ghim; × = ẩn trên máy này tới khi có ghim mới
  // (localStorage vl_ghimAn = mã ghim). Điện thoại vẽ ở khung chat của nó (dienthoai.js _xepChat — ghimHien / anGhim)
  ghim(g) { this.ghimTin = g && g.t ? g : null; this._veGhim(); }
  ghimHien() {
    if (this.ghimAn == null) { try { this.ghimAn = localStorage.getItem("vl_ghimAn") || ""; } catch { this.ghimAn = ""; } }
    const g = this.ghimTin; return g && this.ghimAn !== String(g.id) ? g : null;
  }
  // công cáo bang hội (anh 14/11 — Bang hội đợt 1, main.js bhGhim): ghim đầu thẻ Bang hội của khung chat (thẻ khác: ghim của quản trị như cũ); × ẩn trên máy này tới
  // khi công cáo đổi (localStorage vl_ghimBhAn). g = { id, t } | null
  ghimBang(g) { this.ghimBh = g && g.t ? g : null; this._veGhim(); }
  // ghim hiện ở thẻ tab: { id, t, bh? } | null (điện thoại dùng chung — dienthoai.js _xepChat)
  ghimTab(tab = this.tab) {
    const g = this.ghimBh;
    if (tab === "Bang hội" && g) {
      if (this.ghimBhAn == null) { try { this.ghimBhAn = localStorage.getItem("vl_ghimBhAn") || ""; } catch { this.ghimBhAn = ""; } }
      if (this.ghimBhAn !== String(g.id)) return { ...g, bh: 1 };
    }
    return this.ghimHien();
  }
  // chữ 1 dòng của ghim công cáo: bỏ thẻ màu, nối các dòng, cắt 160 chữ
  ghimChu(g) { const t = String(g.t || "").replace(/<color(?:=[^>]*)?>/gi, "").replace(/\s*\r?\n\s*/g, " · ").trim(); return t.length > 160 ? t.slice(0, 159) + "…" : t; }
  anGhim(bh) {
    if (bh) { const g = this.ghimBh; if (!g) return; this.ghimBhAn = String(g.id); try { localStorage.setItem("vl_ghimBhAn", this.ghimBhAn); } catch {} return this._veGhim(); }
    const g = this.ghimTin; if (!g) return;
    this.ghimAn = String(g.id); try { localStorage.setItem("vl_ghimAn", this.ghimAn); } catch {}
    this._veGhim();
  }
  _veGhim() {
    const box = this.chatBox, L = box && box.querySelector(".jx-chat"); if (!L) return;
    const g = this.ghimTab(); let el = box.querySelector(".jx-ghim");
    if (!g) { if (el) el.remove(); L.style.paddingTop = ""; return; }
    if (!el) { el = document.createElement("div"); el.className = "jx-ghim"; el.addEventListener("click", (e) => { if (e.target.closest(".x")) this.anGhim(el.dataset.bh === "1"); }); box.appendChild(el); }
    el.dataset.bh = g.bh ? "1" : "";
    el.innerHTML = g.bh ? `<b>[Công cáo]</b> ${esc(this.ghimChu(g))}<span class="x" title="Ẩn công cáo bang hội (công cáo đổi thì hiện lại)">×</span>`
      : `<b>[Ghim]</b> ${esc(g.t)}<span class="x" title="Ẩn dòng ghim (có ghim mới thì hiện lại)">×</span>`;
    Object.assign(el.style, { left: L.style.left, top: L.style.top, width: L.style.width });
    L.style.paddingTop = el.offsetHeight + "px";
  }
  // câu cảnh báo (thiếu nội lực, sai vũ khí, đang cưỡi ngựa, không dùng được Thổ Địa Phù…): ô tin hệ thống dưới khung chat, chữ đỏ, giữ tối đa theo ini
  canh(text) {
    if (!this.el) return;
    // chống spam/dính: câu cảnh báo trùng trong 4 giây chỉ hiện 1 lần; tối đa 4 dòng cảnh báo cùng lúc,
    // mỗi dòng tự hết hạn sau 6 giây (dòng lời mời .moi không bị đụng tới)
    const bay = performance.now();
    this._canhGan = this._canhGan || new Map();
    if (bay - (this._canhGan.get(text) || -1e9) < 4000) { this._tinGop = (this._tinGop || 0) + 1; return; }
    this._canhGan.set(text, bay);
    if (this._canhGan.size > 80) for (const [k, t] of this._canhGan) if (bay - t > 4000) this._canhGan.delete(k);
    const box = this.chatBox.querySelector(".jx-sys"), d = document.createElement("div");
    d.className = "jx-canh"; d.textContent = text; d.style.color = "rgb(255,112,96)";
    box.appendChild(d);
    const dongCanh = [...box.querySelectorAll(":scope > .jx-canh")];
    while (dongCanh.length > 4) dongCanh.shift().remove();
    while (box.children.length > this.M.chat.sys.max) { const f = box.querySelector(":scope > .jx-canh") || box.firstChild; f.remove(); }
    setTimeout(() => d.remove(), 6000); // tự hết hạn, không dính mãi che HUD
    box.scrollTop = box.scrollHeight;
  }
  // ---------- trung tâm tin hệ thống: lời mời tổ đội (client 系统消息.ini KUiSysMsgCentre + ô tin hệ thống HitText — anh 06/11 "làm thông báo pt
  // theo client, sau đó nếu người đã có pt rồi, tổ đội khác pt thì vẫn hiện lời mời dưới dạng icon, bấm vào sẽ ra thông tin") ----------
  // moiDoi(ds, coDoi): ds = lời mời còn chờ [{ id, tu, het }] — danh sách của máy chủ (nhịp, to-doi.js cua().moi) là gốc: lời mời mất khỏi danh
  // sách (đã trả lời / hết hạn) thì dòng thôi bấm được, biểu tượng ẩn khi hết lời mời. Lời mời mới: chưa ở đội ≥ 2 người -> thêm dòng "<tên> mời
  // bạn gia nhập nhóm của họ  Đồng ý  Cự tuyệt  Xem nhẹ" (câu client G_SysMsgCentre_0, G_ACCEPT / REFUSE / IGNORE_WORD) vào ô tin hệ thống; đang
  // ở đội: chỉ biểu tượng. Biểu tượng 组队 (góc phải dưới, trên nút Bảo vật) nhấp nháy (khung 0 ↔ 1) khi có lời mời chưa xem; ≥ 2 lời mời: số nhỏ.
  // Anh 06/11 chiều "giao diện lúc bấm vào để đồng ý hay từ chối em cũng học theo client đi, làm đơn giản chứ đừng mở hẳn 1 pop up … nếu anh muốn
  // đổi pt thì anh sẽ bấm vào và đồng ý": bấm biểu tượng -> hiện / ẩn các dòng lời mời ngay bên trái biểu tượng (.jx-moip, cùng chữ bấm như ô tin hệ
  // thống — không mở khung giữa màn hình). Bấm chữ -> cb.onMoi(m, v): "nhan" / "tuChoi" = trả lời (đang ở đội: Đồng ý là rời đội đang ở, vào đội
  // mới — máy chủ kiểm điều kiện trước); "Xem nhẹ" = bỏ ở máy này (không gửi gì — boMoi). Điện thoại vẽ bảng riêng từ moiTrangThai (dienthoai.js)
  moiDoi(ds, coDoi) {
    if (!this.el) return;
    const S = this._moi || (this._moi = { ds: [], bo: new Set(), da: new Set(), chuaXem: false, mo: false });
    const con = new Set(ds.map((m) => m.id));
    for (const id of [...S.da]) if (!con.has(id)) { S.da.delete(id); S.bo.delete(id); }
    for (const m of ds) if (!S.da.has(m.id)) {
      S.da.add(m.id); if (S.bo.has(m.id)) continue;
      if (!S.mo) S.chuaXem = true; // bảng dòng đang mở: lời mời mới hiện luôn trong bảng, không nhấp nháy
      if (!coDoi || m.bh) this._dongMoi(m); // lời mời vào bang (m.bh — anh 14/11): luôn có dòng ở ô tin hệ thống
    }
    S.ds = ds.filter((m) => !S.bo.has(m.id));
    this._veMoi();
  }
  // 1 dòng lời mời: tên + câu client + 3 chữ bấm (ô tin hệ thống và bảng cạnh biểu tượng dùng chung). Lời mời vào bang (m.bh = tên bang — anh 14/11, client không có câu
  // này: theo mẫu câu mời tổ đội client.txt:212)
  _chuMoi(m) { return `<div class="moi" data-id="${m.id}">${esc(m.tu)} ${m.bh != null ? `mời bạn gia nhập bang hội <span class="bh">${esc(m.bh)}</span>` : "mời bạn gia nhập nhóm của họ"} <a data-v="nhan">Đồng ý</a> <a data-v="tuChoi">Cự tuyệt</a> <a data-v="an">Xem nhẹ</a></div>`; }
  _dongMoi(m) {
    const box = this.chatBox.querySelector(".jx-sys");
    box.insertAdjacentHTML("beforeend", this._chuMoi(m));
    while (box.children.length > this.M.chat.sys.max) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
  }
  // bấm chữ trong dòng (máy tính: ô tin hệ thống / bảng cạnh biểu tượng; điện thoại: nút của bảng — dienthoai.js)
  moiChon(id, v) {
    const m = ((this._moi || {}).ds || []).find((x) => x.id === id); if (!m) return;
    if (v === "an") { if (this.cb.onMoi) this.cb.onMoi(null, null); return this.boMoi(id); }
    if (this.cb.onMoi) this.cb.onMoi(m, v);
  }
  // bỏ lời mời ở máy này (Xem nhẹ / đã trả lời): dòng thôi bấm được, bớt khỏi biểu tượng + bảng
  boMoi(id) {
    const S = this._moi; if (!S) return;
    S.bo.add(id); S.ds = S.ds.filter((m) => m.id !== id);
    this._veMoi();
  }
  // bấm biểu tượng (điện thoại: nút — dienthoai.js): hiện / ẩn bảng dòng lời mời, thôi nhấp nháy
  moiIcon() {
    const S = this._moi; if (!S || !S.ds.length) return;
    S.mo = !S.mo; S.chuaXem = false; this._veMoi();
  }
  moiTrangThai() { const S = this._moi, n = S ? S.ds.length : 0; return { n, nhay: !!S && S.chuaXem && n > 0, mo: !!S && S.mo && n > 0, ds: S ? S.ds : [] }; }
  moiCon(id) { const S = this._moi; return !!S && S.ds.some((m) => m.id === id); } // lời mời còn chờ (chưa trả lời / chưa hết hạn / chưa Xem nhẹ)
  _veMoi() {
    const S = this._moi, n = S.ds.length, ic = this.bot.querySelector(".jx-tinic"), p = this.bot.querySelector(".jx-moip");
    if (!n) { S.chuaXem = false; S.mo = false; }
    ic.classList.toggle("hien", n > 0); ic.classList.toggle("nhay", S.chuaXem);
    ic.firstChild.textContent = n > 1 ? n : "";
    const sig = S.mo ? S.ds.map((m) => m.id).join(",") : ""; // vẽ lại bảng chỉ khi đổi danh sách (nhịp gọi mỗi giây — giữ chữ đang rê chuột)
    if (p.dataset.sig !== sig) { p.dataset.sig = sig; p.innerHTML = sig ? S.ds.map((m) => this._chuMoi(m)).join("") : ""; p.classList.toggle("hien", !!sig); }
    this.chatBox.querySelectorAll(".jx-sys .moi:not(.tat)").forEach((d) => { if (!S.ds.some((m) => m.id === +d.dataset.id)) d.classList.add("tat"); });
  }
  // kéo mẩu trên cùng của dải trái lên / xuống: danh sách chat cao thêm về phía trên (client 消息集合面板_左.ini SizeUp, WindowRange 26–640 —
  // đỉnh khung tới y 26); các phần dưới (thẻ, ô tin hệ thống, nút) giữ chỗ. Nhớ chiều cao ở máy này (localStorage)
  _keoChat(chat) {
    const C = this.M.chat;
    const H0 = parseFloat(chat.style.height), maxCao = Math.max(0, C.list.y - 26);
    const ve = (cao) => {
      this.chatCao = cao = Math.max(0, Math.min(maxCao, Math.round(cao)));
      chat.style.height = H0 + cao + "px";
      for (const el of chat.children) {
        if (el.classList.contains("jx-ghim")) continue; // dòng ghim: theo đỉnh danh sách (_veGhim)
        if (el._y0 == null) { el._y0 = parseFloat(el.style.top) || 0; el._h0 = parseFloat(el.style.height) || 0; }
        const s = el.dataset.s, list = el.classList.contains("jx-chat");
        el.style.top = (list || s === "top" ? el._y0 : s === "mid" ? el._y0 : el._y0 + cao) + "px";
        if (list || s === "mid") el.style.height = el._h0 + cao + "px";
      }
      this._veGhim();
      const box = chat.querySelector(".jx-chat"); box.scrollTop = box.scrollHeight;
    };
    let cao0 = 0; try { cao0 = +localStorage.getItem("vl_chatCao") || 0; } catch {}
    ve(cao0);
    const top = chat.querySelector('[data-s="top"]'); if (!top) return;
    top.style.cursor = "ns-resize";
    top.addEventListener("pointerdown", (e) => {
      e.preventDefault(); e.stopPropagation();
      const y0 = e.clientY, c0 = this.chatCao || 0, sc = chat.getBoundingClientRect().height / chat.offsetHeight || 1;
      const mv = (ev) => ve(c0 + (y0 - ev.clientY) / sc);
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); try { localStorage.setItem("vl_chatCao", String(this.chatCao || 0)); } catch {} };
      addEventListener("pointermove", mv); addEventListener("pointerup", up);
    });
  }
  // Tin chat theo kênh (CH_NEARBY, CH_TEAM, CH_WORLD, …, PRIVATE): biểu tượng kênh + tên + chữ, màu / viền của kênh
  chat(ch, name, text, self = false, them = null) { // them: { parts, mau, nhan } của thông báo (msg); { it, itMau } của tin khoe đồ
    const moi = { ch, name, text, self, ...(them || {}) };
    if (moi.it) moi.kid = this._kid = (this._kid || 0) + 1; // tin khoe đồ: mã để chữ <tên đồ> tìm lại món (mount — khoeXem)
    this.msgs.push(moi);
    // tin chat, thông báo (TIN) và dòng nhận kinh nghiệm / tiền (TIN nhan) giữ riêng mỗi loại tối đa list.max dòng — dòng nhận dồn dập khi đánh
    // quái không đẩy mất thông báo nhặt đồ / tin chat
    const loai = (m) => (m.ch === "TIN" ? (m.nhan ? 2 : 1) : 0), cung = this.msgs.filter((m) => loai(m) === loai(moi));
    if (cung.length > this.M.chat.list.max) this.msgs.splice(this.msgs.indexOf(cung[0]), 1);
    this._renderChat();
  }
  send() {
    const input = this.bot.querySelector(".jx-input"), t = input.value.trim();
    if (!t) return;
    const c = this.M.chat.channels[this.channel] || { menu: "Mật", interval: 0, num: 0 }, now = performance.now(), last = this.lastSend[this.channel] || []; // PRIVATE (tin mật) không có trong bảng kênh
    // giới hạn gửi của kênh (SendMsgInterval ms cho SendMsgNum tin) như client
    const recent = last.filter((x) => now - x < (c.interval || 0));
    if (c.num && recent.length >= c.num) { this.canh(`${c.menu}: gửi quá nhanh, chờ ${Math.ceil(((c.interval || 0) - (now - recent[0])) / 1000)} giây`); return; }
    this.lastSend[this.channel] = [...recent, now];
    input.value = "";
    this.cb.onSend && this.cb.onSend(this.channel, t);
  }
  _setChannel(id) {
    if (id === "PRIVATE" && !this.matToi) id = "CH_NEARBY"; // tin mật cần người nhận (datMat)
    if (id !== "PRIVATE") this.matToi = null; // chọn kênh khác: thôi nhắn tin mật
    this.channel = id;
    const c = id === "PRIVATE" ? this.M.chat.stranger : this.M.chat.channels[id], el = this.bot.querySelector(".jx-chbtn"), inp = this.bot.querySelector(".jx-input");
    el.style.cssText += ";" + css({ "background-image": c && c.menuImg ? `url(${BASE}${c.menuImg.file})` : "none" });
    el.title = id === "PRIVATE" ? "Nhắn tin mật: " + this.matToi : "Kênh nói: " + c.menu;
    if (inp) inp.placeholder = id === "PRIVATE" ? `Mật ${this.matToi}: …` : "";
  }
  // nhắn tin mật (anh 13/11): Ctrl + bấm tên người nói ở khung chat / menu người chơi "Nhắn tin mật" -> nói ở kênh Mật với người đó (ô gõ ghi "Mật <tên>");
  // chọn kênh khác thì thôi. Máy chủ chỉ chuyển cho đúng người đó (may-chu/the-gioi.js chat — PRIVATE), không trực tuyến thì báo
  datMat(ten) {
    ten = String(ten || "").trim(); if (!ten) return;
    this.matToi = ten; this._setChannel("PRIVATE");
    this.msg(`Nhắn tin mật với ${ten} — gõ rồi Enter. Chọn kênh khác để thôi.`);
    const a = document.querySelector("body.dt .dt-cgo") || this.bot.querySelector(".jx-input"); if (a) a.focus();
  }
  _channelMenu() {
    document.querySelector(".jx-menu")?.remove();
    const C = this.M.chat, m = document.createElement("div");
    m.className = "jx-menu jx-chmenu";
    m.innerHTML = Object.entries(C.channels).filter(([id]) => id !== "CH_SYSTEM").map(([id, c]) =>
      `<div data-ch="${id}" style="color:${rgb(c.color)};${border(c.border)}">${c.menuImg ? `<i style="background-image:url(${BASE}${c.menuImg.file})"></i>` : ""}${esc(c.menu)}</div>`).join("");
    m.onclick = (e) => { const d = e.target.closest("[data-ch]"); if (d) { this._setChannel(d.dataset.ch); m.remove(); this.bot.querySelector(".jx-input").focus(); } };
    popup(m, this.bot.querySelector(".jx-chbtn").getBoundingClientRect(), "up");
  }
  _chatButton(k, on) {
    if (k === "shadow") this.chatBox.querySelector(".jx-chat").classList.toggle("shade", !!on);
    else if (k === "sysOpen") this.chatBox.querySelector(".jx-sys").style.visibility = on ? "visible" : "hidden";
    else if (k === "sysUp" || k === "sysDown") this.chatBox.querySelector(".jx-sys").scrollTop += k === "sysUp" ? -15 : 15;
  }
  _renderChat() {
    const C = this.M.chat, box = this.chatBox.querySelector(".jx-chat");
    this.chatBox.querySelectorAll(".jx-tab").forEach((el) => {
      if (el.dataset.t === "Khác" && this.tab === "Khác") this.tinMoi = false;
      const on = el.dataset.t === this.tab, moi = el.dataset.t === "Khác" && this.tinMoi && !on, c = on ? C.tabs.sel : moi ? C.tabs.special : C.tabs.color, b = on ? C.tabs.selBorder : C.tabs.border;
      el.style.cssText = el.style.cssText.replace(/;?color:[^;]*|;?text-shadow:[^;]*/g, "") + `;color:${rgb(c)};${border(b)}`;
    });
    const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 4;
    box.innerHTML = this.chatHtml(this.tab);
    if (atBottom || !this._chatInit) box.scrollTop = box.scrollHeight;
    this._chatInit = true;
  }
  // các dòng tin của thẻ lọc tab: khung chat máy tính + khung chat của giao diện điện thoại dọc (dienthoai.js)
  chatHtml(tab) {
    const C = this.M.chat, f = TAB_FILTER[tab] || TAB_FILTER["Tất cả"];
    return this.msgs.filter(f).map((m) => {
      if (m.ch === "TIN") return `<div style="color:${rgb(m.mau || C.sys.color)};${border([0, 0, 0])}">${m.parts ? m.parts.map(([t, c]) => (c ? `<span style="color:${rgb(c)}">${esc(t)}</span>` : esc(t))).join("") : esc(m.text)}</div>`;
      const c = m.ch === "PRIVATE" ? (m.self ? C.self : C.stranger) : C.channels[m.ch] || C.channels.CH_NEARBY;
      const ic = m.ch === "PRIVATE" ? c.img : m.self && C.self.img && m.ch === "CH_NEARBY" ? C.self.img : c.textImg;
      // chữ chat: mã biểu cảm (":)", "(kl)"…) thành hình động như client (bieucam.js)
      // tin hệ thống: thẻ màu (tên người, phần thưởng — anh 13/11); tin của bang không tên người nói (vào / rời, bổ nhiệm, khảo nghiệm, công cáo — anh 14/11) cũng vậy
      return `<div style="color:${rgb(m.ch === "CH_SYSTEM" ? MAU_HE_THONG : c.color)};${border(c.border)}">${ic ? `<i style="${css({ "background-image": `url(${BASE}${ic.file})`, width: ic.w, height: ic.h })}"></i>` : ""}${this._dauTin(m)}${m.it ? this._khoeHtml(m) : m.ch === "CH_SYSTEM" || (m.ch === "CH_TONG" && !m.name) ? chuMau(m.text) : BieuCam.html(m.text)}</div>`;
    }).join("");
  }
  // đầu dòng tin: tên người nói — Ctrl + bấm (điện thoại: chạm) để nhắn tin mật (anh 13/11); tin mật: "Bạn nói với X: " / "X nói với bạn: " (GM giữ "GM: ")
  _dauTin(m) {
    const ten = (n) => `<span class="jx-ten" data-ten="${esc(n)}">${esc(n)}</span>`;
    if (m.ch === "PRIVATE" && m.name !== "GM") return m.self ? `Bạn nói với ${m.toi ? ten(m.toi) : "?"}: ` : `${ten(m.name)} nói với bạn: `;
    return m.name ? `${m.self || m.name === "GM" ? esc(m.name) : ten(m.name)}: ` : "";
  }
  // tin khoe đồ: chữ <…> đầu tiên = chỗ rê / chạm xem món (màu theo món — main.js khoeThem)
  _khoeHtml(m) {
    const t = m.text, r = /<[^<>]{1,80}>/.exec(t); if (!r) return BieuCam.html(t);
    return BieuCam.html(t.slice(0, r.index)) + `<span class="jx-khoe" data-kid="${m.kid}" style="color:${rgb(m.itMau || [100, 180, 255])}">${esc(r[0])}</span>` + BieuCam.html(t.slice(r.index + r[0].length));
  }
  // chèn "<tên đồ>" vào ô chat đang dùng (điện thoại dọc: ô gõ của khung chat — dienthoai.js) — mỗi tin 1 món: bỏ <…> đã chèn trước; quá dài -> false
  chenKhoe(ten) {
    const dt = document.querySelector("body.dt .dt-cgo"), a = dt || this.bot.querySelector(".jx-input"); if (!a) return false;
    const the = `<${ten}>`, cu = a.value.replace(/<[^<>]*>/g, "").replace(/\s{2,}/g, " ").trim(), moi = cu ? `${cu} ${the}` : the;
    if (a.maxLength > 0 && moi.length > a.maxLength) return false;
    a.value = moi; a.focus(); a.setSelectionRange(moi.length, moi.length);
    return true;
  }

  // ---------- bản đồ nhỏ ----------
  setMap(m) {
    this.mmMap = m; this._dongWorldMap(true);
    const info = this.M.minimap.maps[m.key];
    this.mmImg = null; this.mmFree = null;
    this._mmSig = null; this._zoneNow = null; this._toaDoLech = [0, 0]; this._mmNameFit30 = null; // dot31 setMap ghi ten dai, reset fit de drawMinimap ghi lai ten ngan
    if (document.fonts?.ready) document.fonts.ready.then(() => { this._mmNameFit30 = null; }); // dot33 font VK nap muon doi be rong chu, refit tranh ellipsis cat ten
    if (info) { const im = new Image(); im.onload = () => { this.mmImg = im; this._mmSig = null; }; im.src = BASE + info.file; }
    // tên gốc của bãi chỉ là điểm khởi đầu: drawMinimap cập nhật lại theo vùng thật mỗi nhịp (zoneInfo),
    // không giữ "Biện Kinh" khi đã dịch chuyển ra vành 1–11 (lỗi live e7e2d9e)
    const ne = this.mmNameEl || this.mm.querySelector(".jx-mm-name");
    ne.textContent = m.name; ne.title = m.name + " — bấm: bản đồ lớn / nhỏ (Tab)";
  }
  _mmButton(k) {
    if (k === "SwitchBtn") { if (this.mmWorld) return;
      this.mmBig = !this.mmBig; this.mmFree = null;
      const cv = this.mmCv, R = this.M.minimap.rect;
      // phóng to: khung ruột 2 lần (client có bản "浏览版" lớn hơn — ở đây giữ chỗ cũ, phóng ruột ra phía trái / dưới)
      const s = this.mmBig ? 2 : 1, dx = R.w * (s - 1), dy = R.h * (s - 1), MM = this.M.minimap;
      cv.width = R.w * s; cv.height = R.h * s;
      const X0 = this.mmX0;
      cv.parentElement.style.cssText += ";" + css({ left: R.x - dx - X0, width: R.w * s, height: R.h * s });
      // tên bãi + dải mờ giãn sang trái; tọa độ, 4 nút, "Tự đánh" dời xuống mép dưới
      const set = (sel, o) => this.mm.querySelectorAll(sel).forEach((el) => (el.style.cssText += ";" + css(o(el))));
      set(".jx-mm-shadow", () => ({ left: MM.shadow.x - dx - X0, width: MM.shadow.w + dx }));
      set(".jx-mm-name", () => ({ left: MM.name.x - dx - X0, width: MM.name.w + dx }));
      set(".jx-mm-pos, .jx-mm-input", () => ({ top: MM.pos.y + dy }));
      set(".jx-mmbtn", (el) => ({ top: MM.buttons[el.dataset.k].y + dy }));
      set(".jx-auto", () => ({ top: MM.y + MM.h + 1 + dy }));
      set(".jx-katbtn", () => ({ left: R.x - dx - 21 - X0 })); // ổ khóa an toàn: vẫn sát trái bản đồ nhỏ
      return;
    }
    if (k === "WorldMapBtn") { if (!this.bk8Canvas) { this.msg("Bản đồ Ba Lăng — dùng Xa phu để đi các bãi"); return; } if (this.mmWorld) { this._dongWorldMap(); return; }
      this.mmWorld = true; this.mmMode = "world";
      if (this.worldEl) this.worldEl.style.display = "flex";
      this.msg("Bản đồ thế giới: 11 vùng, 255 bãi — bấm lên bản đồ để chạy tới, Esc để đóng"); return; }
    const tip = { BtnFlag: "Cắm cờ: bấm lên bản đồ nhỏ để chạy tới chỗ đó", CaveMapBtn: "Bản đồ sơn động — chưa có" }[k];
    if (tip) this.msg(tip);
  }
  // đóng bản đồ thế giới (nút Đóng / Esc / bấm nền / bấm canvas chạy tới / đổi bản đồ); im = không báo tin hệ thống
  _dongWorldMap(im) {
    const dangMo = this.mmWorld;
    this.mmWorld = false; this.mmMode = this.mmBig ? "big" : "small";
    if (this.worldEl) this.worldEl.style.display = "none";
    if (dangMo && !im) this.msg("Đóng bản đồ thế giới");
  }
  // HUD vùng góc trên giữa: s.zoneHud (main truyền qua drawMinimap mỗi khung, từ bk8Mgr.zoneInfo(x, y) tại
  // vị trí thật) — dạng thật của zoneInfo là { ring, region, habitat, diaHinh, cap } (bien-kinh-8-vanh-game.js),
  // bản cũ chỉ đọc ten/name/phu/text nên rỗng, HUD/minimap cứ giữ tên bãi "Biện Kinh" (lỗi live e7e2d9e).
  // Cũng nhận chuỗi / mảng dòng / { ten|title|name|region, phu|sub|text|diaHinh, ring, cap, lo, hi }.
  // soQuai: số quái sống thuộc đúng vành hiện tại (drawMinimap lọc theo bk8Ring; vành 0/11 = 0).
  setZoneHud(z) { this._zoneHud(z); }
  _zoneParse(z) {
    if (!z) return null;
    if (typeof z === "string") return { ten: z, phu: "", ring: null, region: z, ngan: z };
    if (Array.isArray(z)) return { ten: z[0] || "", phu: z.slice(1).join(" · "), ring: null, region: z[0] || "", ngan: z[0] || "" };
    if (typeof z !== "object") return null;
    const ring = Number.isFinite(+z.ring) && z.ring != null ? +z.ring : Number.isFinite(+z.vanh) && z.vanh != null ? +z.vanh : null;
    const region = z.region || z.ten || z.title || z.name || z.vung || "";
    const ten = !region ? (z.text || "") : ring >= 1 && !/^Vành\s*\d+/.test(region) ? `Vành ${ring} · ${region}` : region;
    const phuPhan = [];
    const bai = z.diaHinh || z.hab || z.tenBai || z.phu || z.sub || z.moTa || z.chiTiet || "";
    if (bai && bai !== region && !ten.includes(bai)) phuPhan.push(bai);
    if (ring === 11) phuPhan.push(bai && bai.includes("sương") ? "không có quái" : "sương bí ẩn · không có quái");
    else if (+z.cap > 0) phuPhan.push(`cấp quái ~${Math.round(+z.cap)}`);
    else if (+z.hi > 0) phuPhan.push(`cấp quái ${+z.lo || 1}–${+z.hi}`);
    if (!phuPhan.length && z.text && z.text !== ten) phuPhan.push(z.text);
    // tên ngắn cho dòng tên minimap (khung hẹp của client): "V8 · Bắc Băng Dương" thay vì cắt chữ
    const ngan = ring >= 1 ? `V${ring} · ${region}` : region; // dot30 khong cat ky tu (5/11 vung mat chu Duong), fit be rong that o drawMinimap
    return { ten, phu: phuPhan.join(" · "), ring, region, ngan };
  }
  _zoneHud(z, soQuai) {
    const el = this.zoneEl; if (!el) return;
    const v = this._zoneParse(z);
    this._zoneNow = v; // vùng thật hiện tại: tên minimap + đếm quái dùng chung, không đệm tên map cũ
    let ten = v ? v.ten : "", phu = v ? v.phu : "";
    if (v && soQuai != null) phu = (phu ? phu + " · " : "") + `quái trong vùng: ${soQuai}`;
    const sig = ten + "\n" + phu;
    if (sig === this._zhSig) return;
    this._zhSig = sig;
    el.style.display = ten || phu ? "" : "none";
    el.title = [ten, phu].filter(Boolean).join(" — ");
    if (this.el) this.el.classList.toggle("co-zonehud", !!(ten || phu)); // dòng thuyền lùi xuống dưới HUD vùng (game.css)
    el.innerHTML = (ten ? `<b>${esc(ten)}</b>` : "") + (phu ? `<span>${esc(phu)}</span>` : "");
  }
  drawWorld(s) {
    const wo = this.worldEl; if (!wo || !s.bk8Canvas) return;
    const cv = wo.querySelector("canvas"), foot = wo.querySelector(".jx-wm-foot"), head = wo.querySelector(".jx-wm-head");
    const im = s.bk8Canvas, dpr = Math.min(2, devicePixelRatio || 1);
    // canvas vừa đúng tỉ lệ ảnh + chừa chỗ đầu/chân trang trong màn hình: bản cũ canvas cao .82 màn hình cộng đầu/chân
    // tràn khỏi viewport (nhãn vùng 9 cắt trên, 7 cắt dưới, legend vương miện bị đẩy khỏi màn hình — lỗi live 15/12)
    const availW = Math.min(980, Math.max(280, innerWidth - 24)), availH = Math.min(700, Math.max(200, innerHeight - 132));
    let cw = availW, ch = cw * im.height / im.width;
    if (ch > availH) { ch = availH; cw = ch * im.width / im.height; }
    cw = Math.round(cw); ch = Math.round(ch);
    if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr)) {
      cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
      cv.style.width = cw + "px"; cv.style.height = ch + "px";
      head.style.width = foot.style.width = cw + "px"; // đầu/chân thẳng hàng mép canvas, không lệch/chữ nhật thừa
    }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [ox, oy] = s.bk8Offset || [0, 0];
    this._wmT = { cw, ch, dx: 0, dy: 0, dw: cw, dh: ch, ox, oy, w: s.bk8W || 72000, h: s.bk8H || 55200 };
    g.fillStyle = "#10202a"; g.fillRect(0, 0, cw, ch); g.drawImage(im, 0, 0, cw, ch); // không letterbox: hết chữ nhật xanh đè mép vùng
    const PX = (x) => (x - ox) / this._wmT.w * cw, PY = (y) => (y - oy) / this._wmT.h * ch;
    // chấm thủ lĩnh từ diem (boss / tên ♛): gộp trùng theo vành (đủ 10, không chấm đôi), clamp trọn cả
    // vương miện trong canvas (y ≥ 15: vương miện cao 13); giữ chỗ trước để nhãn vùng né, vẽ sau nhãn
    const bossTheoVanh = new Map();
    for (const q of s.diem || []) if (q.boss || /^♛/.test(q.ten || "")) {
      const khoa = q.ring != null ? "v" + q.ring : Math.round(q.x) + ":" + Math.round(q.y);
      if (!bossTheoVanh.has(khoa)) bossTheoVanh.set(khoa, q);
    }
    const boss = [...bossTheoVanh.values()]
      .map((q) => ({ x: Math.max(8, Math.min(cw - 8, PX(q.x))), y: Math.max(15, Math.min(ch - 8, PY(q.y))) }));
    const boxes = boss.map((b) => [b.x - 15, b.y - 16, b.x + 15, b.y + 10]), legend = [];
    boxes.push([PX(s.player.x) - 9, PY(s.player.y) - 9, PX(s.player.x) + 9, PY(s.player.y) + 9]); // dot28 giu cho cham nguoi choi
    const hep = cw < 560, fT = hep ? 12 : 15, fS = hep ? 10.5 : 12;
    // co chữ theo bề rộng thật đo được + cắt … chỉ khi đã co hết cỡ: nhãn không bao giờ tràn/cắt mép canvas
    const vuaChu = (chu, co, dam, rongToiDa) => {
      let c = co, t = String(chu || "");
      g.font = `${dam ? "bold " : ""}${c}px sans-serif`;
      while (c > 9 && g.measureText(t).width > rongToiDa) { c -= 0.5; g.font = `${dam ? "bold " : ""}${c}px sans-serif`; }
      while (t.length > 4 && g.measureText(t).width > rongToiDa) t = t.slice(0, -2).trimEnd() + "…";
      return { t, c, w: g.measureText(t).width };
    };
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const L of s.worldLabels || []) {
      const cx = L.u * cw, cy = L.v * ch;
      const rongToiDa = Math.max(60, cw - 24);
      const T = vuaChu(L.ring ? `${L.ring}. ${L.region}` : L.region, L.ring ? fT : fT - 2, true, rongToiDa);
      const S2 = L.sub && cw >= 560 ? vuaChu(L.sub, fS, false, rongToiDa) : null; // dot28 canvas hep bo dong phu, het chong nhan
      const tw = Math.min(cw - 8, Math.max(T.w, S2 ? S2.w : 0) + 16), th = S2 ? 36 : 22;
      let placed = null, duPhong = null;
      for (const [ox2, oy2] of [[0,0],[0,-32],[0,32],[-88,0],[88,0],[-88,-32],[88,32],[88,-32],[-88,32],[0,-62],[0,62],[-150,0],[150,0],[-150,-44],[150,44],[0,-92],[0,92],[-190,-70],[190,70]]) {
        const x = Math.max(tw / 2 + 4, Math.min(cw - tw / 2 - 4, cx + ox2)); // clamp trọn nhãn trong canvas theo chữ đã đo
        const y = Math.max(th / 2 + 4, Math.min(ch - th / 2 - 4, cy + oy2));
        const box = [x - tw / 2, y - th / 2, x + tw / 2, y + th / 2];
        if (!duPhong) duPhong = { x, y, box };
        if (!boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) { placed = { x, y, box }; break; } }
      if (!placed) { legend.push(L.region); continue; } // dot28 het cho thi vao legend footer, TUYET DOI khong dat chong
      boxes.push(placed.box);
      g.fillStyle = "rgba(6,12,16,.55)"; g.strokeStyle = "rgba(255,233,168,.28)"; g.lineWidth = 1;
      g.beginPath();
      if (g.roundRect) g.roundRect(placed.box[0], placed.box[1], tw, th, 4); else g.rect(placed.box[0], placed.box[1], tw, th);
      g.fill(); g.stroke();
      g.lineWidth = 4; g.strokeStyle = "rgba(0,0,0,.85)";
      g.font = `bold ${T.c}px sans-serif`;
      g.strokeText(T.t, placed.x, placed.y - (S2 ? 8 : 0));
      g.fillStyle = L.ring ? "#fff" : "#ffe680"; g.fillText(T.t, placed.x, placed.y - (S2 ? 8 : 0));
      if (S2) { g.font = `${S2.c}px sans-serif`; g.strokeText(S2.t, placed.x, placed.y + 10);
        g.fillStyle = "#d8e6c8"; g.fillText(S2.t, placed.x, placed.y + 10); }
    }
    // chấm thủ lĩnh: vòng trắng + chấm cam + vương miện vẽ tay (không phụ thuộc font có glyph ♛ hay không)
    for (const b of boss) {
      g.fillStyle = "#fff"; g.beginPath(); g.arc(b.x, b.y, 6.5, 0, 7); g.fill();
      g.fillStyle = "#ff7043"; g.strokeStyle = "#000"; g.lineWidth = 1.2;
      g.beginPath(); g.arc(b.x, b.y, 4.8, 0, 7); g.fill(); g.stroke();
      g.fillStyle = "#ffd94e"; g.beginPath(); // vương miện nhỏ trên chấm
      g.moveTo(b.x - 5, b.y - 7); g.lineTo(b.x - 5, b.y - 12); g.lineTo(b.x - 2.5, b.y - 9); g.lineTo(b.x, b.y - 13);
      g.lineTo(b.x + 2.5, b.y - 9); g.lineTo(b.x + 5, b.y - 12); g.lineTo(b.x + 5, b.y - 7); g.closePath(); g.fill(); g.stroke();
    }
    const hx = Math.max(7, Math.min(cw - 7, PX(s.player.x))), hy = Math.max(7, Math.min(ch - 7, PY(s.player.y)));
    g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(hx, hy, 5, 0, 7); g.fill(); g.stroke();
    const footHtml = `<span class="jx-wm-dot boss"></span>♛ thủ lĩnh vùng (${boss.length}) · <span class="jx-wm-dot toi"></span>vị trí của anh`
      + ` · cấp quái tăng theo khoảng cách từ Biện Kinh · bấm lên bản đồ để chạy tới`
      + (legend.length ? `<br>Nhãn chưa đặt được: ${esc(legend.join(" · "))}` : "");
    if (footHtml !== this._wmFoot) { this._wmFoot = footHtml; foot.innerHTML = footHtml; }
  }
  // vẽ mỗi khung: ảnh bản đồ nhỏ quanh người chơi + chấm quái / người chơi + đường đang đi; tọa độ client ở dưới
  drawMinimap(s) {
    if (!this.el || !s || !s.player) return;
    // vùng thật + đếm quái đúng vành hiện tại (bk8Ring của quái; vành 0 Biện Kinh / 11 Bồng Lai = 0,
    // không lấy số quái còn sót của vành trước) — cập nhật TRƯỚC throttle để dịch chuyển là HUD đổi ngay
    const p0 = s.player, vung = this._zoneParse(s.zoneHud);
    let soQuai = null;
    if (vung && vung.ring != null) {
      soQuai = 0;
      if (vung.ring >= 1 && vung.ring <= 10) for (const m of s.mobs || [])
        if (m.alive && !m.boss && (m.bk8Ring === vung.ring || (m.bk8Ring == null && Math.hypot(m.x - p0.x, (m.y - p0.y) * 2) <= 2600))) soQuai++;
    }
    this._zoneHud(s.zoneHud, soQuai);
    if (!this.mmMap) return;
    // tên trên minimap theo vùng thật (tên ngắn, title đầy đủ), không giữ tên bãi lúc setMap
    if (vung && vung.ten) {
      const ne = this.mmNameEl || this.mm.querySelector(".jx-mm-name");
      // dot30 cache khoa fit (ten+be rong khung): refit khi doi ten/phong-thu/font, khong pop tu gay reflow moi nhip
      const _fitKey30 = vung.ngan + "|" + ne.clientWidth;
      if (this._mmNameFit30 !== _fitKey30 || ne.textContent !== vung.ngan) { this._mmNameFit30 = _fitKey30; ne.textContent = vung.ngan;
        let _fs29 = 12; ne.style.fontSize = _fs29 + "px";
        while (_fs29 > 8.5 && ne.scrollWidth > ne.clientWidth + 1) { _fs29 -= .5; ne.style.fontSize = _fs29 + "px"; } }
      const td = vung.ten + (vung.phu ? " — " + vung.phu : "") + " · bấm: bản đồ lớn / nhỏ (Tab)";
      if (ne.title !== td) ne.title = td;
    }
    // tọa độ hiển thị không âm: map mở rộng (bk8Offset) thì cộng lệch từ góc tây-bắc của lưới mở rộng,
    // nhập tọa độ trừ lệch lại (mount — posIn); ngoài lưới (frontier) clamp về 0
    const [CX, CY] = this.mmMap.toClient(p0.x, p0.y);
    if (s.bk8Offset) {
      const [gx, gy] = this.mmMap.toClient(s.bk8Offset[0], s.bk8Offset[1]);
      this._toaDoLech = [Math.max(0, -gx), Math.max(0, -gy)];
    }
    const [lx, ly] = this._toaDoLech || [0, 0];
    const toaDo = `${Math.max(0, CX + lx)}/${Math.max(0, CY + ly)}`;
    const posEl = this.mmPosEl || this.mm.querySelector(".jx-mm-pos");
    if (posEl.textContent !== toaDo) posEl.textContent = toaDo; // chỉ ghi DOM khi đổi
    // throttle vẽ canvas: 80 ms/nhịp (trước 50 ms) + bỏ qua khi khung hình minimap không đổi (đứng yên);
    // dịch chuyển xa (nhảy > 600) vẽ ngay không chờ throttle. Đếm số lần vẽ/bỏ qua để đo FPS phần HUD.
    const nowMs = performance.now();
    const nhayXa = this._mmP && Math.hypot(p0.x - this._mmP[0], (p0.y - this._mmP[1]) * 2) > 600;
    if (this.mmWorld && this._wmT2 && nowMs - this._wmT2 < 250) { this._mmBo = (this._mmBo || 0) + 1; return; } // dot28 ban do the gioi 4 lan/giay
    if (!this.mmWorld && !nhayXa && this._mmT && nowMs - this._mmT < 80) { this._mmBo = (this._mmBo || 0) + 1; return; }
    this._mmT = nowMs; this._mmP = [p0.x, p0.y];
    if (this.mmWorld) { this._wmT2 = nowMs; this.drawWorld(s); return; } // dot28 mo ban do the gioi thi khong ve minimap nho ben duoi (FPS)
    const MM = this.M.minimap, cv = this.mmCv, g = cv.getContext("2d"), k = s.bk8Scale || MM.scale, p = s.player; this.mmScaleUsed = k;
    const W = cv.width, H = cv.height, im = s.bk8Canvas || this.mmImg, iw = im ? im.width : 0, ih = im ? im.height : 0;
    const [mox, moy] = s.bk8Offset || [0, 0]; this.mmOffset = [mox, moy]; this.bk8Canvas = s.bk8Canvas || null;
    const MX = (x) => (x - mox) * k, MY = (y) => (y - moy) * k;
    // khung xem: theo nhân vật, hoặc chỗ đã kéo bằng chuột phải (mmFree — giữ trong ảnh)
    // dot35 mmFree (keo xem cho khac) tu het han khi cham minh ra ngoai khung >16px:
    // truoc giu vinh vien, di bo ra khoi khung keo thi cham dinh mep + chu "vo tan" sai
    if (this.mmFree && (MX(p.x) < this.mmFree.x - 16 || MX(p.x) > this.mmFree.x + W + 16
      || MY(p.y) < this.mmFree.y - 16 || MY(p.y) > this.mmFree.y + H + 16)) this.mmFree = null;
    const F = this.mmFree, vx = Math.max(-32, Math.min(iw - W + 32, F ? F.x : MX(p.x) - W / 2)), vy = Math.max(-32, Math.min(ih - H + 32, F ? F.y : MY(p.y) - H / 2)); // dot35 view vuot bien +-32, cham sat bien nav khong dinh mep
    this.mmView = { x: iw > W ? vx : (iw - W) / 2, y: ih > H ? vy : (ih - H) / 2 };
    if (F) { F.x = this.mmView.x; F.y = this.mmView.y; } // kéo quá mép: dừng ở mép (kéo ngược lại là đi ngay)
    const ox = -this.mmView.x, oy = -this.mmView.y;
    // chữ ký khung minimap (vị trí chấm mình/quái/người/đường/điểm theo điểm ảnh): không đổi thì khỏi vẽ lại
    // toàn bộ canvas — đứng yên/đánh tại chỗ là trường hợp hay gặp nhất khi FPS thấp
    let sigMm = `${W}x${H}|${Math.round(ox + MX(p.x))},${Math.round(oy + MY(p.y))}|${Math.round(this.mmView.x)},${Math.round(this.mmView.y)}|${s.bk8Fog ? s.bk8Fog.chunks.size : 0}|${s.path ? s.path.length : 0}|${s.bk8Canvas?._miniVer || 0}|${s.path && s.path.length ? Math.round(s.path[s.path.length - 1][0]) + "," + Math.round(s.path[s.path.length - 1][1]) : ""}`; // dot29 mini tai xong dung yen cung ve lai
    const sigDiem = (dau, x, y, ten) => { const px = Math.round(ox + MX(x)), py = Math.round(oy + MY(y));
      if (px >= -8 && py >= -8 && px < W + 8 && py < H + 8) sigMm += `|${dau}${px},${py}${ten ? "," + ten : ""}`; };
    for (const m of s.mobs || []) if (m.alive) sigDiem("", m.x, m.y);
    for (const o of s.others || []) sigDiem("o", o.x, o.y);
    for (const d of s.diem || []) sigDiem("d", d.x, d.y, d.ten || "");
    if (sigMm === this._mmSig && !this.mmWorld) { this._mmBo = (this._mmBo || 0) + 1; return; }
    this._mmSig = sigMm; this._mmVe = (this._mmVe || 0) + 1;
    g.fillStyle = "#466f36"; g.fillRect(0, 0, W, H); // dot35 nen minimap mau dia hinh, het dai den mep
    // chỉ vẽ phần ảnh nền trong khung xem (bản cũ vẽ cả ảnh 1500×~1150 rồi để canvas cắt — tốn nhất phần HUD)
    if (im) {
      const sx = Math.max(0, this.mmView.x), sy = Math.max(0, this.mmView.y);
      const sw = Math.min(W, iw - sx), sh = Math.min(H, ih - sy);
      if (sw > 0 && sh > 0) g.drawImage(im, sx, sy, sw, sh, sx - this.mmView.x, sy - this.mmView.y, sw, sh);
    }
    // sương khám phá Biện Kinh: chưa đi tới thì phủ tối, chunk đã đi vẽ lại rõ; bí mật không hiện trước
    if (im && s.bk8Fog) {
      g.fillStyle = "rgba(10,18,20,.15)"; g.fillRect(0, 0, W, H); // dot6: sương minimap nhẹ, không tối đen
      const fog = s.bk8Fog;
      // dot27: chi quet chunk suong trong khung xem (truoc quet toan bo explored toi 4000
      // chunk + tao radial gradient moi chunk moi nhip ve -> ton FPS HUD)
      const _fcx0 = Math.floor((this.mmView.x / k + mox) / fog.w) - 1, _fcx1 = Math.floor(((this.mmView.x + W) / k + mox) / fog.w) + 1;
      const _fcy0 = Math.floor((this.mmView.y / k + moy) / fog.h) - 1, _fcy1 = Math.floor(((this.mmView.y + H) / k + moy) / fog.h) + 1;
      for (let fcy = _fcy0; fcy <= _fcy1; fcy++) for (let fcx = _fcx0; fcx <= _fcx1; fcx++) {
        if (!fog.chunks.has(fcx + "_" + fcy)) continue;
        const fx = (fcx * fog.w - fog.ox) * k + ox, fy = (fcy * fog.h - fog.oy) * k + oy;
        const fw = fog.w * k, fh = fog.h * k;
        if (fx + fw < 0 || fy + fh < 0 || fx > W || fy > H) continue;
        // vẽ lại chunk đã khám phá qua mặt nạ radial mềm: hết ô chữ nhật sương trên minimap
        const tw = Math.max(2, Math.round(fw)), th = Math.max(2, Math.round(fh));
        const tmp = this._fogTmp || (this._fogTmp = document.createElement("canvas"));
        if (tmp.width !== tw || tmp.height !== th) { tmp.width = tw; tmp.height = th; }
        const tg = tmp.getContext("2d"); tg.globalCompositeOperation = "source-over"; tg.clearRect(0, 0, tw, th);
        tg.drawImage(im, fx - ox, fy - oy, fw, fh, 0, 0, tw, th);
        tg.globalCompositeOperation = "destination-in";
        // dot28: mat na radial dung 1 lan dung lai, khong tao gradient moi chunk moi nhip (FPS HUD)
        if (!this._fogMask || this._fogMask.width !== tw || this._fogMask.height !== th) {
          const mc = document.createElement("canvas"); mc.width = tw; mc.height = th;
          const mg2 = mc.getContext("2d");
          const rg = mg2.createRadialGradient(tw / 2, th / 2, Math.min(tw, th) * .18, tw / 2, th / 2, Math.max(tw, th) * .72);
          rg.addColorStop(0, "rgba(0,0,0,1)"); rg.addColorStop(.72, "rgba(0,0,0,.92)"); rg.addColorStop(1, "rgba(0,0,0,0)");
          mg2.fillStyle = rg; mg2.fillRect(0, 0, tw, th); this._fogMask = mc; }
        tg.drawImage(this._fogMask, 0, 0);
        g.drawImage(tmp, fx, fy, fw, fh);
      }
    }
    if (s.path && s.path.length) {
      g.strokeStyle = rgb(MM.line); g.lineWidth = 1; g.beginPath(); g.moveTo(ox + MX(p.x), oy + MY(p.y));
      for (const [x, y] of s.path) g.lineTo(ox + MX(x), oy + MY(y));
      g.stroke();
    }
    // Tống Kim (anh 06/11 "như client: quân chấm hồng nhạt, phe ta chấm xanh lá, quân địch màu đỏ"): s.tk = { phe, pheNguoi } — quân NPC (tkq) hồng nhạt,
    // bot / người phe kia đỏ, bot / người phe mình xanh lá (s.dong = World.dongMinh)
    const TK = s.tk, HONG = "#ffb3d1", XANH = "#35e05a";
    const trongKhung = (x, y) => x >= -4 && y >= -4 && x < W + 4 && y < H + 4; // chấm ngoài khung: khỏi vẽ (quái vành khác còn sót)
    for (const m of s.mobs) {
      if (!m.alive) continue;
      const mx2 = Math.round(ox + MX(m.x)), my2 = Math.round(oy + MY(m.y));
      if (!trongKhung(mx2, my2)) continue;
      g.fillStyle = TK && m.tkq ? HONG : m.boss || m.sat ? "#ffb000" : "#ff3030"; // trùm / Boss Sát thủ: chấm cam to
      const r = m.boss || m.sat ? 2 : 1;
      g.fillRect(mx2 - r, my2 - r, r * 2 + 1, r * 2 + 1);
    }
    if (TK) for (const m of s.dong || []) { if (!m.alive) continue; const x = Math.round(ox + MX(m.x)), y = Math.round(oy + MY(m.y));
      if (!trongKhung(x, y)) continue; g.fillStyle = m.tkq ? HONG : XANH; g.fillRect(x - 1, y - 1, 3, 3); }
    // người chơi khác cùng bản đồ (máy chủ chung): chấm xanh dương viền đen (Tống Kim: phe mình xanh lá — phe kia đã vẽ đỏ ở mobs)
    for (const o of s.others || []) {
      let c = "#4fc3ff";
      if (TK) { const ph = TK.pheNguoi && TK.pheNguoi.get(o.name); if (ph != null && ph !== TK.phe) continue; c = XANH; }
      const x = Math.round(ox + MX(o.x)), y = Math.round(oy + MY(o.y));
      if (!trongKhung(x, y)) continue;
      g.fillStyle = "#000"; g.fillRect(x - 2, y - 2, 5, 5);
      g.fillStyle = c; g.fillRect(x - 1, y - 1, 3, 3);
    }
    // điểm đánh dấu của hoạt động (đua ngựa — duangua.js mm: hộp Đạo cụ hỗ trợ vàng, Ông chủ đường đua xanh lá): [{ x, y, c, r, ten?, duoi? }] — ten: chữ trắng viền đen
    // như tên chỗ in sẵn trên ảnh bản đồ nhỏ (anh 16/11 "Điểm xuất phát", "Đích"), trên chấm (duoi: dưới chấm — khỏi đè tên in sẵn)
    // nhãn điểm đánh dấu: ưu tiên thủ lĩnh > Sứ giả (chỉ khi gần + trọn trong khung) > điểm còn lại gần mình trước;
    // nhãn thử trên rồi dưới chấm, clamp trọn trong minimap, không đè nhãn khác/chấm mình (declutter — nhãn Sứ giả
    // bản cũ bị clamp mép nên lệch khỏi chấm và hiện cả khi đã đi xa/kéo khung xem chỗ khác)
    const hx0 = Math.round(ox + MX(p.x)), hy0 = Math.round(oy + MY(p.y));
    const laSuGia = (d) => !!(d.suGia || /Sứ giả/.test(d.ten || ""));
    const uuTien = (d) => (d.boss || /^♛/.test(d.ten || "") ? 0 : laSuGia(d) ? 1 : 2);
    const diemIn = (s.diem || []).map((d) => ({ d, x: Math.round(ox + MX(d.x)), y: Math.round(oy + MY(d.y)) }))
      .filter((q) => q.x > -8 && q.y > -8 && q.x < W + 8 && q.y < H + 8)
      .sort((a2, b2) => uuTien(a2.d) - uuTien(b2.d)
        || Math.hypot(a2.x - hx0, a2.y - hy0) - Math.hypot(b2.x - hx0, b2.y - hy0));
    let labelsLeft = W > 160 ? 4 : 2; // dot35 khung 128 chi 2 nhan, het chong
    const labelBoxes = [[hx0 - 4, hy0 - 4, hx0 + 4, hy0 + 4]];
    { let _nq35 = 0; for (const m of s.mobs || []) { if (!m.alive || _nq35 >= 40) continue; // dot35 nhan ne ca cham quai do
      const qx = Math.round(ox + MX(m.x)), qy = Math.round(oy + MY(m.y));
      if (qx >= 0 && qy >= 0 && qx < W && qy < H) { labelBoxes.push([qx - 3, qy - 3, qx + 3, qy + 3]); _nq35++; } } }
    const nhanDaVe = new Set();
    const rongNhan = this._rongNhan || (this._rongNhan = new Map());
    // dot28: ve MOI cham truoc + nap hop cham vao va cham, nhan ve sau khong bi cham de chu
    for (const { d, x, y } of diemIn) {
      const r = d.r || 2;
      const dx2 = uuTien(d) < 2 ? Math.max(3, Math.min(W - 4, x)) : x;
      const dy2 = uuTien(d) < 2 ? Math.max(3, Math.min(H - 4, y)) : y;
      g.fillStyle = "#000"; g.fillRect(dx2 - r - 1, dy2 - r - 1, r * 2 + 3, r * 2 + 3);
      g.fillStyle = d.c || "#ffd94e"; g.fillRect(dx2 - r, dy2 - r, r * 2 + 1, r * 2 + 1);
      labelBoxes.push([dx2 - r - 2, dy2 - r - 2, dx2 + r + 2, dy2 + r + 2]);
    }
    for (const { d, x: x0, y: y0 } of diemIn) {
      const r = d.r || 2;
      if (!d.ten || labelsLeft <= 0 || nhanDaVe.has(d.ten)) continue;
      const x = Math.max(8, Math.min(W - 8, x0)), y = Math.max(8, Math.min(H - 8, y0)); // dot33 kep diem nhan vao khung thay bo nhan sat mep phai
      if (laSuGia(d) && Math.hypot(x - hx0, y - hy0) > Math.max(W, H) * .85) continue;
      let _fs31 = 11; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = `${_fs31}px "VK Sans Serif 12", "IBM Plex Mono", monospace`;
      let tw = g.measureText(d.ten).width;
      while (_fs31 > 8.5 && tw + 4 > W - 4) { _fs31 -= .5; g.font = `${_fs31}px "VK Sans Serif 12", "IBM Plex Mono", monospace`; tw = g.measureText(d.ten).width; } // dot31 co chu vua khung, khong mat nhan
      if (tw + 4 > W - 4) continue;
      // dot28: thu 8 huong quanh cham, vung an toan y>=16 (duoi dai ten DOM), hop gom vien+dau
      const bw = tw + 4, bh = 16;
      const ungVien = [[0, -r - 10], [0, r + 10], [-bw / 2 - r - 3, 0], [bw / 2 + r + 3, 0],
        [-bw / 2 - r - 3, -12], [bw / 2 + r + 3, -12], [-bw / 2 - r - 3, 12], [bw / 2 + r + 3, 12]];
      if (d.duoi) ungVien.reverse();
      let ve = null;
      for (const [dx3, dy3] of ungVien) {
        const cx3 = Math.max(bw / 2 + 2, Math.min(W - bw / 2 - 2, x + dx3)); // dot31 kep tam hop vao khung
        const cy3 = Math.max(16 + bh / 2, Math.min(H - bh / 2 - 2, y + dy3));
        const box = [cx3 - bw / 2, cy3 - bh / 2, cx3 + bw / 2, cy3 + bh / 2];
        if (!labelBoxes.some((b2) => box[0] < b2[2] && box[2] > b2[0] && box[1] < b2[3] && box[3] > b2[1])) { ve = { cx3, cy3, box }; break; }
      }
      if (!ve) continue;
      labelBoxes.push(ve.box); labelsLeft--; nhanDaVe.add(d.ten);
      g.fillStyle = "#000"; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.fillText(d.ten, ve.cx3 + a, ve.cy3 + b);
      g.fillStyle = "#fff"; g.fillText(d.ten, ve.cx3, ve.cy3);
    }
    const hx = Math.max(3, Math.min(W - 4, hx0)), hy = Math.max(3, Math.min(H - 4, hy0));
    g.fillStyle = "#000"; g.fillRect(hx - 2, hy - 2, 5, 5);
    g.fillStyle = "#ffffff"; g.fillRect(hx - 1, hy - 1, 3, 3);
    if ((MX(p.x) < 0 || MX(p.x) > iw || MY(p.y) < 0 || MY(p.y) > ih) && (hx !== hx0 || hy !== hy0)) { // dot35 "vo tan" chi khi ngoai nav that
      g.font = `11px "VK Sans Serif 12", monospace`; g.textAlign = "center";
      const tx2 = Math.max(20, Math.min(W - 20, hx)), ty2 = Math.max(12, Math.min(H - 4, hy - 8));
      g.fillStyle = "#000"; g.fillText("vô tận", tx2, ty2 + 1);
      g.fillStyle = "#ffe9a8"; g.fillText("vô tận", tx2, ty2);
    }
    // tọa độ + tên vùng đã cập nhật ở đầu drawMinimap (trước throttle) — không ghi DOM lại ở đây
  }
}

// ruột thanh: sáng ở trên, tối dần xuống dưới (giống thanh client)
function grad([r, g, b]) {
  const k = (f) => `rgb(${Math.min(255, Math.round(r * f))},${Math.min(255, Math.round(g * f))},${Math.min(255, Math.round(b * f))})`;
  return `linear-gradient(${k(1.35)} 0%, ${k(1)} 45%, ${k(0.62)} 100%)`;
}

// Đặt menu bật lên cạnh 1 phần tử ("up": bên trên, "down": bên dưới); bấm ra ngoài thì đóng
export function popup(m, anchor, dir = "up") {
  document.body.appendChild(m);
  m.style.left = Math.max(4, Math.min(innerWidth - m.offsetWidth - 4, anchor.left)) + "px";
  m.style.top = (dir === "up" ? anchor.top - m.offsetHeight - 4 : anchor.bottom + 4) + "px";
  setTimeout(() => addEventListener("pointerdown", function off(e) { if (!m.contains(e.target)) { m.remove(); removeEventListener("pointerdown", off); } }), 0);
}
