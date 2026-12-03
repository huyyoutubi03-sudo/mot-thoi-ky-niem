// Thẻ F10 "Bot train" (Huy 09:26 ngày 03/12/2026): chỉnh cài đặt dàn bot train
// (xoay tua, vòng tròn map, trần thành, chờ ngoài) trên bảng điều khiển — không
// sửa code, không deploy lại; cài đặt lưu bền trên máy chủ, áp dụng ngay.
// Mẫu theo BotDieuKhienQt (bot-dieu-khien.js): render/tai/luu/macDinh, tự tải
// lại 10 giây tự dừng, không thêm CSS (dùng class sẵn có của quantri.js).
// Chỉ tài khoản quản trị mở được F10 (cổng tk.admin ở api.js).
"use strict";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const so = (v, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };

export class BotTrainQt {
  constructor(qt) { this.qt = qt; this.d = null; this.dang = false; this.hen = 0; this.el = null; }

  render(body) {
    if (this.el) { this.ve(); return; }
    this.el = document.createElement("div");
    this.el.innerHTML = `
      <div class="r">
        <b>Bot train — chia map, xoay tua, trần thành.</b>
        Đổi xong bấm <b>Lưu</b> là áp dụng ngay, không cần khởi động lại máy chủ.
        Cài đặt được lưu bền trên máy chủ (khởi động lại vẫn còn).
        <div class="dv-note">Vòng tròn: các map bot train xoay theo thứ tự ghi ở đây, mỗi party 1 map, hết 1 chu kỳ thì sang map kế tiếp. Bot chết nhiều ở bãi quá cấp sẽ tự xuống bãi thấp hơn trong vòng tròn; vòng mới thử lại từ đầu.</div>
      </div>
      <div class="r" data-btt-tt>Đang tải…</div>
      <div class="r">
        <label class="qt-l"><input type="checkbox" data-f="xoayBat"> Bật xoay tua map</label>
        <label class="qt-l">Chu kỳ xoay (phút): <input type="number" min="1" max="720" step="1" data-f="xoayPhut" style="width:70px"></label>
        <label class="qt-l">Lệch pha từng party (ms): <input type="number" min="0" step="1" data-f="xoayLechMs" style="width:90px"></label>
        <div class="dv-note">Lệch pha = mỗi party bắt đầu chu kỳ lệch nhau chừng này mili giây — để khỏi 130 con chuyển map cùng 1 lúc. 0 = cả dàn cùng xoay đúng giờ.</div>
        <label class="qt-l">Trần bot/thành: <input type="number" min="1" max="50" step="1" data-f="tranThanh" style="width:60px"></label>
        <label class="qt-l"><input type="checkbox" data-f="choNgoai"> Thành đầy thì bot chờ ngoài tới ngày mới (tắt = vẫn cho vào thành)</label>
        <label class="qt-l">Chết tối đa trước khi hạ bãi (lần/giờ): <input type="number" min="1" max="20" step="1" data-f="chetGio" style="width:60px"></label>
        <label class="qt-l">Quái bị chặn tối đa trước khi đổi bãi: <input type="number" min="1" max="200" step="1" data-f="boToiDa" style="width:60px"></label>
        <label class="qt-l">Vòng tròn map (id, cách nhau bằng dấu phẩy):<br><input type="text" data-f="vongTron" style="width:100%"></label>
        <div class="dv-note" data-btt-ten></div>
      </div>
      <div class="r">
        <button class="qt-btn" data-act="tai">Tải lại</button>
        <button class="qt-btn" data-act="luu">Lưu</button>
        <button class="qt-btn" data-act="macDinh">Về mặc định</button>
        <button class="qt-btn" data-act="xoayNgay">Xoay ngay 1 vòng</button>
        <button class="qt-btn" data-act="veThanh">Gọi cả dàn về thành</button>
        <button class="qt-btn" data-act="diTrain">Cho cả dàn ra train</button>
      </div>`;
    body.appendChild(this.el);
    this.el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const act = b.dataset.act;
      if (act === "tai") this.tai(false);
      else if (act === "luu") this.luu();
      else if (act === "macDinh") this.macDinh();
      else if (act === "xoayNgay") this.lenhl("xoayNgay", "Xoay cả dàn sang map kế tiếp ngay?");
      else if (act === "veThanh") this.lenhl("veThanh", "Gọi tất cả bot đang train về thành 1 chuyến?");
      else if (act === "diTrain") this.lenhl("diTrain", "Cho tất cả bot đang ở thành ra bãi train ngay?");
    });
    this.tai(false);
  }

  docForm() {
    const g = (f) => this.el.querySelector(`[data-f="${f}"]`);
    const tron = String(g("vongTron").value || "").split(",").map((s) => parseInt(s.trim(), 10)).filter((n) => Number.isInteger(n));
    return {
      xoayBat: !!g("xoayBat").checked,
      xoayPhut: so(g("xoayPhut").value, 60),
      xoayLechMs: so(g("xoayLechMs").value, 0),
      tranThanh: so(g("tranThanh").value, 10),
      choNgoai: !!g("choNgoai").checked,
      chetGio: so(g("chetGio").value, 3),
      boToiDa: so(g("boToiDa").value, 5),
      vongTron: tron,
    };
  }

  dienForm(cd) {
    const g = (f) => this.el.querySelector(`[data-f="${f}"]`);
    g("xoayBat").checked = !!cd.xoayBat;
    g("xoayPhut").value = cd.xoayPhut;
    g("xoayLechMs").value = cd.xoayLechMs;
    g("tranThanh").value = cd.tranThanh;
    g("choNgoai").checked = !!cd.choNgoai;
    g("chetGio").value = cd.chetGio;
    g("boToiDa").value = cd.boToiDa;
    g("vongTron").value = (cd.vongTron || []).join(", ");
  }

  async tai(im) {
    if (this.dang) return;
    this.dang = true;
    try {
      const j = await this.qt.goi("bot-train", { viec: "xem" }, im);
      if (!j || j.err) { this.bao(j && j.err ? String(j.err) : "Không tải được trạng thái bot train."); return; }
      this.d = j;
      this.dienForm(j.caiDat || {});
      this.ve();
    } catch (e) {
      this.bao("Lỗi tải trạng thái bot train: " + (e && e.message ? e.message : e));
    } finally {
      this.dang = false;
      this.henTuTai();
    }
  }

  henTuTai() {
    clearTimeout(this.hen);
    this.hen = setTimeout(() => { if (this.el && this.el.isConnected && (!this.qt.tab || this.qt.tab === "bottrain")) this.tai(true); }, 10000);
  }

  ve() {
    const d = this.d;
    if (!d || !this.el) return;
    const tt = this.el.querySelector("[data-btt-tt]");
    const ten = this.el.querySelector("[data-btt-ten]");
    const zones = Object.entries(d.demZone || {}).map(([z, n]) => `${esc((d.tenZone || {})[z] || ("bãi " + z))} (${z}): ${n}`).join(" · ");
    const thanh = Object.entries(d.demThanh || {}).map(([z, n]) => `${esc(z)}: ${n}/${d.tranThanh}`).join(" · ");
    const modes = Object.entries(d.modeDem || {}).map(([m, n]) => `${esc(m)}: ${n}`).join(" · ");
    tt.innerHTML = `<b>Đang chạy:</b> ${d.soBot} bot · <b>Chia map:</b> ${esc(zones || "chưa có")}<br>` +
      `<b>Trong thành:</b> ${esc(thanh || "không có")} · <b>Trạng thái:</b> ${esc(modes || "—")}`;
    ten.textContent = "Map trong vòng tròn: " + ((d.caiDat && d.caiDat.vongTron) || []).map((z) => `${(d.tenZone || {})[z] || ("bãi " + z)} (${z})`).join(", ");
  }

  bao(msg) { if (this.qt && this.qt.bao) this.qt.bao(msg); }

  async luu() {
    if (this.dang) return;
    this.dang = true;
    try {
      const j = await this.qt.goi("bot-train", { viec: "luu", caiDat: this.docForm() });
      if (!j || j.err) { this.bao(j && j.err ? String(j.err) : "Lưu không được."); return; }
      this.d = j;
      this.dienForm(j.caiDat || this.docForm());
      this.ve();
      this.bao(j.msg || "Đã lưu.");
    } catch (e) {
      this.bao("Lỗi lưu cài đặt: " + (e && e.message ? e.message : e));
    } finally {
      this.dang = false;
      this.henTuTai();
    }
  }

  async macDinh() {
    if (!this.qt.api || !(await this.qt.api.hoi("Về cài đặt mặc định của bot train? (Vòng tay đã xoay vẫn giữ nguyên.)", "Về mặc định", "Hủy bỏ"))) return;
    if (this.dang) return;
    this.dang = true;
    try {
      const j = await this.qt.goi("bot-train", { viec: "macDinh" });
      if (!j || j.err) { this.bao(j && j.err ? String(j.err) : "Không về mặc định được."); return; }
      this.d = j;
      this.dienForm(j.caiDat || {});
      this.ve();
      this.bao(j.msg || "Đã về mặc định.");
    } catch (e) {
      this.bao("Lỗi: " + (e && e.message ? e.message : e));
    } finally {
      this.dang = false;
      this.henTuTai();
    }
  }

  async lenhl(viec, hoiText) {
    if (!this.qt.api || !(await this.qt.api.hoi(hoiText, "Đồng ý", "Hủy bỏ"))) return;
    if (this.dang) return;
    this.dang = true;
    try {
      const j = await this.qt.goi("bot-train", { viec });
      if (!j || j.err) { this.bao(j && j.err ? String(j.err) : "Lệnh không chạy được."); return; }
      this.d = j;
      this.ve();
      this.bao(j.msg || "Đã gửi lệnh.");
    } catch (e) {
      this.bao("Lỗi gửi lệnh: " + (e && e.message ? e.message : e));
    } finally {
      this.dang = false;
      this.henTuTai();
    }
  }
}
