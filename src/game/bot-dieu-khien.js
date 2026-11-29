// F10 → thẻ Bot điều khiển (bảng điều khiển NPC bot — khảo sát
// ~/workspace/vl1-mot-thoi-ky-niem/bang-dieu-khien-bot/KHAO-SAT.md §2.1, §4.3, §6 giai đoạn 4–5
// + THUC-HIEN-TO-DOI.md: tầng cả dàn → tổ đội → từng bot).
// Máy chủ: POST /api/quan-tri/bot-dieu-khien
//   {viec:"xem"} -> {soBot, ds:[hàng nhẹ]}; {viec:"xem", doi, trang, moiTrang} -> lọc tổ + phân trang
//   {viec:"doi"} -> danh sách tổ đội; {viec:"doi", doi} -> chi tiết tổ (tải khi mở tổ) + hàng nhẹ thành viên
//   {viec:"xem-bot", acct} -> chi tiết 1 bot (tải khi bấm vào bot — không tải kèm danh sách)
//   {viec:"lenh", acct|idx|doi, lenh:"dt-ngay"} / {viec:"xoa-lenh", acct|idx}.
// Trường null từ máy chủ = thật sự không có → hiện "—" kèm lý do, không tự điền giá trị giữ chỗ.
// Dùng lại class CSS sẵn có (.r/.dv-note/.qt-*), KHÔNG thêm CSS, KHÔNG sửa game.css/dienthoai.js.
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// chữ đưa vào khung hỏi client (richText tự thoát HTML; bỏ < > để chữ máy chủ gửi không thành thẻ màu) — như rt() ở quantri.js
// + lược hẳn thẻ màu dạng <color...> (ke ca dang co gach cheo) neu ten co san the (keo con manh the trong loi hoi).
// The DONG dung chuan engine la <color> khong gach cheo (npcdlg.js richText chi nhan <color...>, khong nhan dang gach cheo) —
// vi vay 3 chuoi hoi duoi dung <color> de dong, khong dung dang gach cheo.
const rt = (t) => String(t ?? "").replace(/<\/?color[^>]*>/gi, "").replace(/[<>]/g, "");
const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
const so = (n) => Math.round(n || 0).toLocaleString("vi-VN");
const TAI_MS = 10000; // tự tải lại mỗi 10 giây — như taiDs/taiLich, gọi ngầm (im) để không spam .qt-bao
const TRANG_MS = 20; // phân trang hiển thị: 20 bot/trang (hàng nhẹ đã tải; chi tiết tải riêng khi bấm)
// mốc Dã Tẩu ngày (cau-hinh.json daTau.mocNgay, xem KHAO-SAT.md §1.4): 20 NV +1 Xu, 30 NV +2 Xu, 40 NV +5 Xu
const MOC = [[20, 1], [30, 2], [40, 5]];
// nhãn hiển thị cho mã việc hiện tại (bot.hd.loai, xem KHAO-SAT.md §3.2) và mode — chỉ để hiển thị, mã lạ thì hiện nguyên mã
const HD_TEN = { tk: "Tống Kim", ph: "Phong Hỏa", btg: "Boss TG", sn: "Săn Nhím", rtb: "Rương", pld: "Phong Lăng Độ", sat: "Sát thủ", dt: "Dã Tẩu", mc: "Minh Chủ", va: "Vượt Ải" };
const MODE_TEN = { luyen: "Luyện", ve: "Về thành", ban: "Bày bán", cho: "Chờ", nghi: "Nghỉ", chet: "Chết", hd: "Hoạt động" };
const NHOM_DOI = { "toan-dan": "Cả dàn", hd: "Theo hoạt động", "hd-va": "Vượt Ải — bộ 3", bang: "Theo bang", bai: "Theo bãi", phai: "Theo phái", nhanh: "Theo phái + nhánh" };
const CV_TEN = { chu: "Bang chủ", lao: "Bang lão", doi: "Đội trưởng", de: "Đệ tử" };

export class BotDieuKhienQt {
  constructor(qt) {
    this.qt = qt; this.f = { q: "", phai: "", tt: "", sx: "xong" };
    this.d = null; this.dang = false; this.dangLenh = false; this.hen = 0; this.el = null; this._phaiKey = "";
    this.doi = ""; this.doiDs = null; this.doiCt = null; this.trang = 1;
    this.ct = null; this.dangCt = false; // chi tiết 1 bot (xem-bot), tải riêng khi bấm
  }

  // nguồn hàng nhẹ đang hiển thị: cả dàn (xem) hoặc thành viên tổ đã mở (doi?id)
  nguon() {
    if (this.doi && this.doiCt && Array.isArray(this.doiCt.ds)) return this.doiCt.ds;
    return this.d && Array.isArray(this.d.ds) ? this.d.ds : [];
  }

  render(body) {
    this.dung(); // vẽ lại (bấm lại thẻ) thì dừng interval cũ trước, tránh 2 interval cùng chạy
    const F = this.f;
    body.innerHTML = `<div data-bdk>
      <div class="r"><select data-in="doi" style="flex:1"><option value="">Cả dàn bot</option></select>
        <button data-bdk-act="dt-ngay-doi" title="Ra lệnh Dã Tẩu ngay cho tổ đội đang chọn (hoặc cả dàn nếu chưa chọn tổ)">Dã Tẩu ngay cho tổ này</button>
        <button data-bdk-act="dt-ngay-dan" title="Ra lệnh Dã Tẩu ngay cho cả dàn (tổ toan-dan)">Dã Tẩu ngay cho cả dàn</button>
        <button data-bdk-act="tai">Tải lại</button></div>
      <div class="r"><input data-in="q" placeholder="Tìm tên / tài khoản bot" value="${esc(F.q)}" style="flex:1" autocomplete="off">
        <select data-in="phai"><option value="">Mọi phái</option></select>
        <select data-in="tt">${[["", "Mọi trạng thái"], ["chua", "Chưa xong Dã Tẩu"], ["xong", "Đã đủ 40 Dã Tẩu"], ["dt", "Đang làm Dã Tẩu"], ["cap20", "Dưới cấp 20"], ["chuamo", "Chưa mở khóa Dã Tẩu"]].map(([v, n]) => `<option value="${v}"${F.tt === v ? " selected" : ""}>${n}</option>`).join("")}</select>
        <select data-in="sx">${[["xong", "Chưa xong Dã Tẩu lên đầu"], ["ten", "Tên A–Z"], ["lvl", "Cấp cao trước"], ["xu", "Xu nhiều trước"]].map(([v, n]) => `<option value="${v}"${F.sx === v ? " selected" : ""}>${n}</option>`).join("")}</select></div>
      <div class="dv-note">Chọn tổ đội thì bảng chỉ hiện thành viên tổ đó (một bot thuộc nhiều tổ cùng lúc — lệnh theo tổ nào chỉ lấy thành viên tổ đó). Bấm tên bot để xem chi tiết (cấp/phái/bang/tiền/đồ mặc/nhiệm vụ/trạng thái) — chi tiết tải riêng khi bấm. Lệnh “Dã Tẩu ngay” chỉ có hiệu lực ở lần điều phối tới khi bot rảnh — bot đang làm việc khác thì chờ, không cướp ngang; máy chủ từ chối bot đã đủ 40 hoặc dưới cấp 20 (không trừ Xu).</div>
      <div class="dv-note" data-bdk-dem></div><div class="dv-note" data-bdk-doi></div>
      <div data-bdk-ct></div><div data-bdk-ds></div><div class="r" data-bdk-trang></div></div>`;
    this.el = body.querySelector("[data-bdk]");
    this.el.addEventListener("input", (e) => { const t = e.target.closest("[data-in='q']"); if (t) { this.f.q = t.value; this.trang = 1; this.ve(); } });
    this.el.addEventListener("change", (e) => {
      const t = e.target.closest("[data-in]"); if (!t) return;
      if (t.dataset.in === "doi") { this.chonDoi(t.value); return; }
      this.f[t.dataset.in] = t.value; this.trang = 1; this.ve();
    });
    this.el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-bdk-act],[data-lenh],[data-xoa],[data-ct],[data-dongct]");
      if (!b) return;
      if (b.dataset.bdkAct === "tai") { this.tai(false); return; }
      if (b.dataset.bdkAct === "truoc") { if (this.trang > 1) { this.trang--; this.ve(); } return; }
      if (b.dataset.bdkAct === "sau") { this.trang++; this.ve(); return; }
      if (b.dataset.bdkAct === "dt-ngay-doi") { this.lenhDoi(this.doi || "toan-dan"); return; }
      if (b.dataset.bdkAct === "dt-ngay-dan") { this.lenhDoi("toan-dan"); return; }
      if (b.hasAttribute("data-dongct")) { this.ct = null; this.veCt(); return; }
      const o = this.nguon().find((x) => String(x.acct) === String(b.dataset.acct));
      if (!o) return;
      if (b.hasAttribute("data-ct")) this.xemBot(o);
      else if (b.hasAttribute("data-lenh")) this.lenh(o);
      else if (b.hasAttribute("data-xoa")) this.xoaLenh(o);
    });
    this.taiDoi(false);
    if (!this.d) this.tai(false); else this.ve();
    // tự tải lại 10 giây; dừng khi đóng bảng (qt.on=false), khi chuyển thẻ khác, hoặc khi thân thẻ bị thay (el rời DOM) —
    // toggle() của QuanTri chỉ dừng 2 interval của nó nên interval này tự dừng, không cần thêm điểm móc trong quantri.js
    this.hen = setInterval(() => {
      if (!this.el || !this.el.isConnected || this.qt.tab !== "botdk" || this.qt.on === false) { this.dung(); return; }
      this.tai(true);
    }, TAI_MS);
  }

  // dừng interval tự tải lại (đóng thẻ/đóng bảng)
  dung() { clearInterval(this.hen); this.hen = 0; }

  // danh sách tổ đội (tải 1 lần khi mở thẻ + khi bấm Tải lại; không tải lại mỗi nhịp)
  async taiDoi(im) {
    const j = await this.qt.goi("bot-dieu-khien", { viec: "doi" }, !!im);
    if (!this.el || !this.el.isConnected) return;
    if (j && Array.isArray(j.ds)) { this.doiDs = j.ds; this.veDoiSel(); this.ve(); }
  }
  veDoiSel() {
    const sel = this.el && this.el.querySelector("[data-in='doi']");
    if (!sel || !this.doiDs) return;
    const cur = this.doi;
    const nhom = [];
    for (const t of this.doiDs) { if (!nhom.includes(t.loai)) nhom.push(t.loai); }
    sel.innerHTML = `<option value="">Cả dàn bot</option>` + nhom.map((loai) => `<optgroup label="${esc(NHOM_DOI[loai] || loai)}">` +
      this.doiDs.filter((t) => t.loai === loai).map((t) => `<option value="${esc(t.id)}"${cur === t.id ? " selected" : ""}>${esc(t.ten)} (${so(t.soThanhVien)})</option>`).join("") + `</optgroup>`).join("");
  }

  async chonDoi(id) {
    this.doi = id || ""; this.trang = 1; this.ct = null; this.doiCt = null;
    if (!this.doi) { this.ve(); return; }
    this.ve();
    await this.taiDoiCt(false);
  }
  // chi tiết tổ đội: tải khi mở tổ (lười) — hàng nhẹ thành viên + tổng hợp Dã Tẩu của tổ
  async taiDoiCt(im) {
    if (!this.doi) return;
    const j = await this.qt.goi("bot-dieu-khien", { viec: "doi", doi: this.doi }, !!im);
    if (!this.el || !this.el.isConnected || this.qt.tab !== "botdk") return;
    if (j && j.doi) { this.doiCt = j; this.ve(); }
  }

  async tai(im) {
    if (this.dang) return;
    this.dang = true; this.ve();
    if (this.doi) await this.taiDoiCt(im);
    else {
      const j = await this.qt.goi("bot-dieu-khien", { viec: "xem" }, !!im);
      this.dang = false;
      if (!this.el || !this.el.isConnected || (this.qt.tab && this.qt.tab !== "botdk")) return;
      if (j) this.d = j;
      if (this.ct && this.ct.acct) await this.xemBot({ acct: this.ct.acct }, true);
      this.ve();
      return;
    }
    this.dang = false;
    if (this.ct && this.ct.acct) await this.xemBot({ acct: this.ct.acct }, true);
    this.ve();
  }

  // số nhiệm vụ Dã Tẩu đã xong hôm nay (hợp đồng: daTau.xongNgay/40); tienDo chỉ là dự phòng nếu máy chủ gửi xongNgay không phải số
  xongDt(o) { const dt = (o && o.daTau) || {}; let x = Number(dt.xongNgay); if (!Number.isFinite(x)) x = Number(dt.tienDo) || 0; return Math.max(0, Math.floor(x)); }
  mocKe(x) { if (x >= 40) return "đủ 40"; const m = MOC.find(([g]) => x < g); return m ? `mốc ${m[0]} (+${m[1]} Xu)` : "đủ 40"; }
  // nghiDen: mốc ms bot nghỉ thử lại (hdNghi) — hiện số phút còn lại; máy chủ có thể gửi giây thì đổi sang ms
  nghiConMs(ms0) { const n = Number(ms0) || 0, ms = n > 0 && n < 1e11 ? n * 1000 : n; return ms > Date.now() ? `nghỉ ${Math.ceil((ms - Date.now()) / 60000)} phút` : ""; }
  nghiCon(o) { return this.nghiConMs(o && o.nghiDen); }
  viec(o) {
    const hd = o.hdLoai ? (HD_TEN[o.hdLoai] || String(o.hdLoai)) : "", md = MODE_TEN[o.mode] || (o.mode ? String(o.mode) : "");
    let s = hd || md || "—";
    if (hd && o.hdDem != null) s += ` · ${so(o.hdDem)}`;
    if (hd && md && md !== "Hoạt động") s += ` (${md})`;
    const ng = this.nghiCon(o); if (ng) s += ` · ${ng}`;
    return s;
  }
  bangHien(o) {
    if (o.bang) return o.bang;
    if (o.bangDuKien) return `— (chưa vào bang thật; dự kiến ${o.bangDuKien})`;
    return "— (chưa rõ bang)";
  }
  baiHien(o) { return o.zone != null ? `bãi ${so(o.zone)}` : "— (chưa rõ bãi)"; }

  locSap() {
    const ds = this.nguon(), q = fold(this.f.q).trim(), F = this.f;
    const L = ds.map((o, i) => ({ o, i })).filter(({ o }) => {
      if (F.phai && String(o.phai ?? "") !== F.phai) return false;
      const xong = this.xongDt(o);
      if (F.tt === "chua" && xong >= 40) return false;
      if (F.tt === "xong" && xong < 40) return false;
      if (F.tt === "dt" && o.hdLoai !== "dt") return false;
      if (F.tt === "cap20" && (Number(o.lvl) || 0) >= 20) return false;
      if (F.tt === "chuamo" && o.tuLam && o.tuLam.dt) return false;
      if (q && !fold(`${o.ten || ""} ${o.acct || ""}`).includes(q)) return false;
      return true;
    });
    const ten = (o) => fold(o.ten || o.acct || "");
    if (F.sx === "ten") L.sort((a, b) => ten(a.o).localeCompare(ten(b.o)) || this.xongDt(a.o) - this.xongDt(b.o));
    else if (F.sx === "lvl") L.sort((a, b) => (Number(b.o.lvl) || 0) - (Number(a.o.lvl) || 0) || this.xongDt(a.o) - this.xongDt(b.o));
    else if (F.sx === "xu") L.sort((a, b) => (Number(b.o.xu) || 0) - (Number(a.o.xu) || 0) || this.xongDt(a.o) - this.xongDt(b.o));
    else L.sort((a, b) => this.xongDt(a.o) - this.xongDt(b.o) || ten(a.o).localeCompare(ten(b.o))); // mặc định: chưa xong lên đầu
    return L;
  }

  tongHopLine(th) {
    if (!th) return "";
    return `Dã Tẩu: ${so(th.daXong)} đã đủ 40 · ${so(th.dangLam)} đang làm · ${so(th.chuaXong)} chưa xong (thiếu Xu ${so(th.thieuXu)} · cấp < 20: ${so(th.capThap)} · đang nghỉ ${so(th.dangNghi)} · chờ điều phối ${so(th.chuaLam)}) · đã mở khóa ${so(th.daMoKhoa)}/${so(th.tong)}`;
  }

  ve() {
    if (!this.el) return;
    const dem = this.el.querySelector("[data-bdk-dem]"), doiBox = this.el.querySelector("[data-bdk-doi]"), box = this.el.querySelector("[data-bdk-ds]"), trangBox = this.el.querySelector("[data-bdk-trang]");
    if (!dem || !box) return;
    const ds = this.nguon();
    // ô chọn phái: dựng lại chỉ khi tập phái đổi (tránh mất lựa chọn lúc tự tải lại)
    const phais = [...new Set(ds.map((o) => String(o.phai ?? "")))].filter(Boolean).sort((a, b) => fold(a).localeCompare(fold(b)));
    const key = phais.join("|");
    if (key !== this._phaiKey) {
      this._phaiKey = key;
      const sel = this.el.querySelector("[data-in='phai']");
      if (sel) sel.innerHTML = `<option value="">Mọi phái</option>` + phais.map((p) => `<option value="${esc(p)}"${this.f.phai === p ? " selected" : ""}>${esc(p)}</option>`).join("");
    }
    if (this.doi && this.doiCt && this.doiCt.doi) {
      const t = this.doiCt.doi, th = this.doiCt.tongHopDt, tt = this.doiCt.tomTat;
      dem.textContent = `Tổ đội ${t.ten} · ${so(t.soThanhVien)} thành viên · ${this.tongHopLine(th)}${this.dang ? " · đang tải…" : ""}`;
      const lam = tt ? Object.entries(tt.dangLam || {}).map(([k, n]) => `${HD_TEN[k] || MODE_TEN[k] || k}: ${so(n)}`).join(" · ") : "";
      const bai = tt ? Object.entries(tt.bai || {}).map(([k, n]) => `${k}: ${so(n)}`).join(" · ") : "";
      doiBox.textContent = `${t.moTa || ""}${lam ? ` · Đang làm: ${lam}` : ""}${bai ? ` · Đang ở: ${bai}` : ""}${tt ? ` · Đã vào bang thật: ${so(tt.coBang)}/${so(t.soThanhVien)}` : ""}`;
    } else if (this.doi) {
      dem.textContent = "Đang tải tổ đội…"; doiBox.textContent = "";
    } else {
      const chua = ds.filter((o) => this.xongDt(o) < 40).length;
      const tong = Number(this.d && this.d.soBot);
      dem.textContent = `Đang chạy ${so(Number.isFinite(tong) ? tong : ds.length)} bot · ${so(chua)} chưa xong Dã Tẩu · ${so(ds.length - chua)} đã đủ 40${this.dang ? " · đang tải…" : ""}`;
      doiBox.textContent = this.doiDs ? `Có ${so(this.doiDs.length)} tổ đội (chọn ở ô trên để xem theo tổ).` : "";
    }
    const L = this.locSap();
    const tongTrang = Math.max(1, Math.ceil(L.length / TRANG_MS));
    if (this.trang > tongTrang) this.trang = tongTrang;
    const hien = L.slice((this.trang - 1) * TRANG_MS, this.trang * TRANG_MS);
    if (!L.length) { box.innerHTML = `<div class="dv-note">Không có bot nào khớp bộ lọc.</div>`; }
    else {
      box.innerHTML = `<div class="r"><span class="dv-note">Tên (bấm xem chi tiết) · Phái · Cấp · Xu · Bang · Bãi đang đứng · Việc hiện tại · Dã Tẩu hôm nay · Mở khóa</span></div>` + hien.map(({ o }) => {
        const xong = this.xongDt(o), du = xong >= 40, capThap = (Number(o.lvl) || 0) < 20;
        const tl = o.tuLam || {};
        const lyDo = du ? "đã đủ 40" : capThap ? "cấp < 20" : "";
        const nut = lyDo
          ? `<button data-lenh data-acct="${esc(o.acct || "")}" disabled title="${esc(lyDo)}">Dã Tẩu ngay</button><small class="dv-note">${esc(lyDo)}</small>`
          : `<button data-lenh data-acct="${esc(o.acct || "")}"${this.dangLenh ? " disabled" : ""}>Dã Tẩu ngay</button>`;
        return `<div class="r"><button data-ct data-acct="${esc(o.acct || "")}" title="Xem chi tiết ${esc(o.acct || "")}"><b class="qt-vang">${esc(o.ten || o.acct || "?")}</b></button>` +
          `<span>${esc(o.phai ?? "—")}</span><span>cấp ${so(o.lvl)}</span><span>${so(o.xu)} Xu</span>` +
          `<span>${esc(this.bangHien(o))}</span><span>${esc(this.baiHien(o))}</span>` +
          `<span>${esc(this.viec(o))}</span>` +
          `<span class="${du ? "qt-xanh" : "qt-vang"}">${so(xong)}/40 · ${esc(this.mocKe(xong))}</span>` +
          `<span class="${tl.dt ? "qt-xanh" : "qt-vang"}">${tl.dt ? "đã mở" : "chưa mở"}</span>` +
          `${nut}<button data-xoa data-acct="${esc(o.acct || "")}"${this.dangLenh ? " disabled" : ""} title="Xóa lệnh đang chờ của bot này (nếu có)">Xóa lệnh</button></div>`;
      }).join("");
    }
    if (trangBox) {
      const dau = L.length ? (this.trang - 1) * TRANG_MS + 1 : 0, cuoi = Math.min(L.length, this.trang * TRANG_MS);
      trangBox.innerHTML = L.length
        ? `<button data-bdk-act="truoc"${this.trang <= 1 ? " disabled" : ""}>← Trước</button><span class="dv-note">Trang ${so(this.trang)}/${so(tongTrang)} · hiện ${so(dau)}–${so(cuoi)} / ${so(L.length)} bot</span><button data-bdk-act="sau"${this.trang >= tongTrang ? " disabled" : ""}>Sau →</button>`
        : "";
    }
    this.veCt();
  }

  // ---- chi tiết 1 bot (khung riêng dưới dòng tổng, trên danh sách) ----
  veCt() {
    const box = this.el && this.el.querySelector("[data-bdk-ct]");
    if (!box) return;
    if (this.dangCt) { box.innerHTML = `<div class="dv-note">Đang tải chi tiết bot…</div>`; return; }
    const c = this.ct;
    if (!c) { box.innerHTML = ""; return; }
    const nv = c.nhiemVu || {}, dt = nv.daTau, st = nv.satThu, mc = nv.minhChu, tl = c.tuLam || {};
    const dtLine = !dt ? "— (không đọc được chi tiết Dã Tẩu)"
      : `${so(dt.xongNgay || 0)}/${so(dt.gioiHan || 40)} hôm nay · nhiệm vụ thứ ${so(dt.thu || 0)} · ${dt.nv ? esc(dt.nv) : "chưa nhận nhiệm vụ"}${dt.tienDo ? ` · tiến độ ${esc(dt.tienDo.join("/"))}` : ""}${dt.mocNgay ? ` · mốc ngày kế: ${esc(JSON.stringify(dt.mocNgay))}` : ""}${dt.no ? ` · nợ ${so(dt.no)} món` : ""}`;
    const stLine = !st ? "— (không đọc được Sát thủ)"
      : `${so(st.dem || 0)}/${so(st.toiDa || 8)} boss hôm nay · ${st.bossTen ? `đang nhận: ${esc(st.bossTen)}${st.bossTenBai ? ` ở ${esc(st.bossTenBai)}` : ""}` : "chưa nhận boss"}`;
    const mcLine = !mc ? "— (chưa đủ cấp 120 hoặc chưa có nhiệm vụ Minh Chủ)"
      : `giết ${mc.xong && mc.xong.giet ? "xong" : "chưa xong"} · thư ${mc.xong && mc.xong.thu ? "xong" : "chưa xong"} · hái ${mc.xong && mc.xong.hai ? "xong" : "chưa xong"}` +
        (mc.giet && (mc.giet.n != null || mc.giet.can != null) ? ` · giết ${so(mc.giet.n || 0)}/${so(mc.giet.can || 0)}` : "") +
        (mc.hai && mc.hai.co != null ? ` · hái đã có ${so(mc.hai.co)}` : "");
    const nghi = c.nghi || {};
    const nghiLine = ["sat", "dt", "mc", "va"].map((k) => { const s = this.nghiConMs(nghi[k]); return s ? `${k}: ${s}` : ""; }).filter(Boolean).join(" · ") || "không nghỉ";
    const eq = Array.isArray(c.equip) ? c.equip : [];
    const eqLine = eq.length
      ? eq.map((e) => `${esc(e.slot)}: ${e.ten ? esc(e.ten) : `— (món lạ k=${esc(e.k)})`}${e.soDong ? ` (${so(e.soDong)} dòng)` : ""}${e.con != null ? ` · bền ${so(e.con)}` : ""}`).join(" · ")
      : "— (không mặc món nào)";
    box.innerHTML = `<div class="r"><b class="qt-vang">${esc(c.ten || c.acct || "?")}</b><span>${esc(c.acct || "")}</span>` +
      `<span>${esc(c.phai || "—")} · ${esc(c.he || "—")}</span><span>cấp ${so(c.lvl)} · exp ${so(c.exp)}</span>` +
      `<button data-dongct>Đóng chi tiết</button></div>` +
      `<div class="dv-note">Bang: ${esc(c.bang || `— (chưa vào bang thật nào; dự kiến ${c.bangDuKien || "—"})`)}${c.bangCv ? ` · ${esc(CV_TEN[c.bangCv] || c.bangCv)}` : ""}${c.bangDh ? ` · danh hiệu ${esc(c.bangDh)}` : ""} · ` +
      `Tiền: ${so(c.gold)} lượng · ${so(c.xu)} Xu · ô trống ${so(c.oTrong)} · Bãi đang đứng: ${esc(c.bai || `bãi ${so(c.zone)}`)} (${so(c.x)}, ${so(c.y)}) · bãi gốc: ${esc(c.baiGoc || `bãi ${so(c.zoneGoc)}`)} · ` +
      `Việc: ${esc(this.viec(c))}${c.act ? ` · hành động: ${esc(c.act)}` : ""} · Nghỉ thử lại: ${esc(nghiLine)} · Lệnh chờ: ${c.lenh ? esc(c.lenh) : "— (không có lệnh chờ)"}</div>` +
      `<div class="dv-note">Đồ đang mặc: ${eqLine}</div>` +
      `<div class="dv-note">Dã Tẩu: ${dtLine}</div>` +
      `<div class="dv-note">Sát thủ: ${stLine} · Minh Chủ: ${mcLine} · Mở khóa hôm nay: Dã Tẩu ${tl.dt ? "đã mở" : "chưa mở"} · Sát thủ ${tl.st ? "đã mở" : "chưa mở"}${tl.gia ? ` (giá ${so(tl.gia.dt)} / ${so(tl.gia.st)} Xu)` : ""}</div>` +
      `<div class="r"><button data-lenh data-acct="${esc(c.acct || "")}"${this.dangLenh ? " disabled" : ""}>Dã Tẩu ngay</button><button data-xoa data-acct="${esc(c.acct || "")}"${this.dangLenh ? " disabled" : ""}>Xóa lệnh</button></div>`;
  }

  async xemBot(o, im) {
    if (this.dangCt) return;
    const acct = o.acct || (this.ct && this.ct.acct);
    if (!acct) return;
    this.dangCt = true; this.veCt();
    const j = await this.qt.goi("bot-dieu-khien", { viec: "xem-bot", acct }, !!im);
    this.dangCt = false;
    if (!this.el || !this.el.isConnected) return;
    if (j && j.acct) this.ct = j;
    this.veCt();
  }

  async lenhDoi(doiId) {
    if (this.dangLenh) return;
    const team = (this.doiDs || []).find((t) => t.id === doiId);
    const tenDoi = team ? team.ten : doiId;
    const api = this.qt.api;
    if (api && api.hoi && !(await api.hoi(`Cho tổ đội <color=yellow>${rt(tenDoi)}<color> làm Dã Tẩu ngay?<enter>Lệnh chỉ đặt cho thành viên tổ này; tổ khác không bị ảnh hưởng. Bot đang làm việc khác thì chờ, không cướp ngang. Bot đã đủ 40 hoặc dưới cấp 20 thì máy chủ từ chối từng bot, không trừ Xu.`, "Dã Tẩu ngay cho tổ", "Hủy bỏ"))) return;
    this.dangLenh = true; this.ve();
    try {
      const j = await this.qt.goi("bot-dieu-khien", { viec: "lenh", doi: doiId, lenh: "dt-ngay" });
      if (j) {
        const tc = (j.chiTiet && j.chiTiet.tuChoi) || [];
        const dem = {};
        for (const t of tc) dem[t.lyDo || t.ma] = (dem[t.lyDo || t.ma] || 0) + 1;
        const ly = Object.entries(dem).map(([k, n]) => `${k} ×${n}`).join("; ");
        if (this.qt.bao) this.qt.bao(`${j.msg || ""}${ly ? ` Từ chối: ${ly}.` : ""}`);
        await this.tai(true);
      }
    } finally { this.dangLenh = false; this.ve(); }
  }

  async lenh(o) {
    if (this.dangLenh) return;
    const ten = o.ten || o.acct || "?", api = this.qt.api;
    if (api && api.hoi && !(await api.hoi(`Cho bot <color=yellow>${rt(ten)}<color> làm Dã Tẩu ngay?<enter>Lệnh ưu tiên ở lần điều phối tới khi bot rảnh; bot đang làm việc khác thì chờ, không cướp ngang. Bot đã đủ 40 hoặc dưới cấp 20 thì máy chủ từ chối, không trừ Xu.`, "Dã Tẩu ngay", "Hủy bỏ"))) return;
    this.dangLenh = true; this.ve();
    try {
      const dinh = o.acct ? { acct: o.acct } : { idx: this.nguon().indexOf(o) };
      const j = await this.qt.goi("bot-dieu-khien", { viec: "lenh", ...dinh, lenh: "dt-ngay" });
      if (j) { if (typeof j.msg === "string" && j.msg && this.qt.bao) this.qt.bao(j.msg); await this.tai(true); }
    } finally { this.dangLenh = false; this.ve(); }
  }

  async xoaLenh(o) {
    if (this.dangLenh) return;
    const ten = o.ten || o.acct || "?", api = this.qt.api;
    if (api && api.hoi && !(await api.hoi(`Xóa lệnh đang chờ của bot <color=yellow>${rt(ten)}<color> (nếu có)?`, "Xóa lệnh", "Hủy bỏ"))) return;
    this.dangLenh = true; this.ve();
    try {
      const dinh = o.acct ? { acct: o.acct } : { idx: this.nguon().indexOf(o) };
      const j = await this.qt.goi("bot-dieu-khien", { viec: "xoa-lenh", ...dinh });
      if (j) { if (typeof j.msg === "string" && j.msg && this.qt.bao) this.qt.bao(j.msg); await this.tai(true); }
    } finally { this.dangLenh = false; this.ve(); }
  }
}
