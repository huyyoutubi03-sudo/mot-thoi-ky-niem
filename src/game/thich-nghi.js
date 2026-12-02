// Bo dieu khien tu thich nghi (BAO-CAO-THICH-NGHI.md S3-S4; sua theo
// BAO-CAO-REVIEW-BO-SUNG.md S4 + BAO-CAO-FIXES.md).
// CHE DO MAC DINH LA "bong": chi do + phan loai + tinh bac + ghi log, KHONG tac
// dong num nao (main.js khong ap anh chup khi cheDo === "bong"). Che do "tac-dong"
// chi bat SAU khi hieu chuan S0-S5 + A/B >=3 lan khoa nguong/K1a (muc 2 bao cao
// fixes) — drill bat tam trong trang bang cach dat __TN.cheDo = "tac-dong".
// MOT NGUON SU THAT VE BAC DUY NHAT: chi ThichNghi nay quyet bac (muc 1); may
// 0DELTA-4 (tnBacKe) trong world.js da go. Tien to log "[TN]" chi cua bo nay.
// GAP-LOCK (ngu nghia da chot, muc 4): CHI CAM XUONG bac, VAN CHO LEN khi JS
// nhe keo dai — neu khong, may gap-bound se ket o bac thap du JS da nhe.
// LOGIC dot hiem: GIU BAC, khong doi bac. Khong co che do "spike-mode" dan viec
// that (muc 5): moi viec vo hinh trong loop deu thuoc K5/K7 hoac phai chay dong
// bo trong simulate, nen khong dan them; hanh vi that la giu bac + ghi log.
// K9 khong co num; K10 TAT moi bac (cong rieng, can Huy duyet); K11 chua co do
// mang cham + may yeu — ca 3 chi la mo ta trong KNOB, khong co consumer nao
// ngoai bang KNOB/anh chup. domMs: ms khung te nhat cua cot "khac"
// (hud()+drawMinimap()+DT.tick(), bao gom chat + Chien Bao qua TongKim.tick)
// trong cua so; hangDoiRong: hang cho WS rong VA khong con luot ve lai lop sang
// K1a la GIA TRI KHOI DIEM, chua hieu chuan; sau FIX2 cache pose gan nhu khong
// dung cho nhan vat nen hieu chuan K1a chi co y nghia sau quyet art/dung sai.
//
// Diem noi duy nhat: main.js (khoi tao + 2 moc gap trong loop() + goi
// danhGiaCuaSo() moi cua so 500 ms trong fpsTick() + dong bang khi resize/an).
// Khong import World/TongKim/Hud (tranh chu trinh) — moi tin hieu ngoai nhan qua tham so.

const CUA_SO_MS = 500; // nhịp đánh giá: theo cửa sổ 500 ms của fpsTick
const NGUONG_XUONG_P85 = 24; // ms, chỉ cột JS (logic + vẽ + khác), KHÔNG gồm gap
const NGUONG_LEN_P50 = 14; // ms
const MAU_XAU_LIEN_TIEP = 6; // ~3 s
const MAU_TOT_LIEN_TIEP = 12; // ~6 s
const COOLDOWN_MS = 5000;
const TY_LE_GAP_KHOA = 0.5; // gap p95 > 50% khung tường → GAP-LOCK (giữ bậc)
const KHOA_LUU = "vl_thichNghi_v1"; // gợi ý bậc khởi điểm, có phiên bản, theo máy
const NGAN_SACH_TU_THAN_P95 = 0.1; // ms/khung, §3.2
const NGAN_SACH_TU_THAN_TV = 0.05; // ms/khung, trung vị
const DEM_MAU_TOI_DA = 480; // bộ đệm vòng mẫu/khung
const LICH_SU_TOI_DA = 600; // cửa sổ giữ lại cho drill đọc
const LONGTASK_TOI_DA = 120;
const BURST_HE_SO = 3; // khung tuong > he so nay x nen truot (va > BURST_TOI_THIEU_MS) thi la burst
const BURST_TOI_THIEU_MS = 50; // ms
const WS_NANG_MS = 8; // ms WS trong cua so: du de xet GAP_WORK
const DOM_NANG_MS = 8; // ms DOM khung te nhat trong cua so: du de xet GAP_WORK
const LOGIC_DOT_HE_SO = 3; // max logic > he so nay x p50 logic (va > LOGIC_DOT_TOI_THIEU_MS) thi la dot hiem
const LOGIC_DOT_TOI_THIEU_MS = 30; // ms
const LOGIC_DOT_P95_MS = 20; // ms: p95 logic tren nguong nay + co burst thi cung la dot

// Bảng núm chỉ-đọc (§3.4). "luon bat" = việc của chặng 1/2, không theo bậc.
// K1a là mức định tính — số khung cụ thể do drill chặng 1/2 chốt; K10 TẮT mọi bậc (cổng riêng).
export const KNOB = Object.freeze({
  K1a: Object.freeze([32, 32, 48, 64]), // ngân sách nướng mới pose/khung — GIÁ TRỊ KHỞI ĐIỂM, chưa hiệu chuẩn (drill 3b chốt); B0/B1 = 32 = giá trị chặng 2 đã kiểm, B2/B3 nướng nhiều hơn khi vẽ nặng (đầu tư để khung sau rẻ)
  K1b: Object.freeze([8, 4, 2, 1]), // ngân sách vẽ lại ảnh chia sẻ / khung (R)
  K2: Object.freeze(["luon bat", "luon bat", "luon bat", "luon bat"]),
  K3: Object.freeze(["luon bat", "luon bat", "luon bat", "luon bat"]),
  K4: Object.freeze([8, 4, 2, 1]), // ngân sách giải mã FX/SPR / khung vẽ (K)
  K5: Object.freeze([1, 1, 2, 3]), // text HUD phụ mỗi N khung
  K6: Object.freeze(["luon bat", "luon bat", "luon bat", "luon bat"]),
  K7: Object.freeze(["ngay", "ngay", "dot<=8/khung", "dot<=4/khung"]),
  K8: Object.freeze(["luon bat", "luon bat", "luon bat", "luon bat"]),
  K9: Object.freeze(["khong co num", "khong co num", "khong co num", "khong co num"]), // KHONG CO NUM — chi mo ta, khong consumer
  K10: Object.freeze(["TAT", "TAT", "TAT", "TAT (cong rieng, can Huy duyet)"]), // TAT moi bac — khong consumer, chi bat khi co cong rieng + Huy duyet
  K11: Object.freeze(["ban kinh hien tai", "ban kinh hien tai", "giam 1 vong ke", "giam 1 vong ke"]), // CHUA NOI — chua co do mang cham + may yeu; chi mo ta, khong consumer
  // H8 — giảm hình nhìn thấy ở bậc 2–3 (Huy duyệt 18:35 02/12/2026, vượt R1 chỉ ở B2/B3):
  // glowTu = ẩn lớp sáng (_veLopSang) khi tầng xa >= giá trị; auraTu = ẩn hẳn aura
  // (vcDrawStates) khi tầng xa >= giá trị. null = không lược thêm. Mình luôn tầng 0
  // nên không bao giờ bị ẩn. B2: chỉ lớp sáng xa (tầng 2); B3: lớp sáng + aura từ tầng 1.
  H8: Object.freeze([null, null, Object.freeze({ glowTu: 2, auraTu: null }), Object.freeze({ glowTu: 1, auraTu: 1 })]),
});

const phanVi = (sapXep, p) => {
  if (!sapXep.length) return 0;
  const i = Math.min(sapXep.length - 1, Math.max(0, Math.ceil((p / 100) * sapXep.length) - 1));
  return sapXep[i];
};

export class ThichNghi {
  constructor(opts = {}) {
    // opts.cheDo: "bong" (mặc định, chặng 3a) chỉ đo + log, không tác động, không ghi
    // gợi ý bậc vào máy; "tac-dong" (chặng 3b) mới cho main.js đọc anhChup() để nối núm
    // và ghi gợi ý bậc đã ổn định vào localStorage. Mọi giá trị khác đều về "bong"
    // để không ai vô tình bật tác động từ module này.
    this.cheDo = opts.cheDo === "tac-dong" ? "tac-dong" : "bong";
    this._now = () => performance.now();
    this._lucTao = this._now();
    // Gợi ý bậc khởi điểm: chỉ là gợi ý — luôn thích nghi lại trong vài giây, không tin tuyệt đối.
    this.bac = 0;
    this._goiYTuLuu = null;
    try {
      const raw = localStorage.getItem(KHOA_LUU);
      if (raw) {
        const g = JSON.parse(raw);
        if (g && g.v === 1 && Number.isInteger(g.bac) && g.bac >= 0 && g.bac <= 3) {
          this.bac = g.bac;
          this._goiYTuLuu = g.bac;
        }
      }
    } catch {}
    this._log("[TN] khoi tao che do bong, bac khoi diem B" + this.bac + (this._goiYTuLuu != null ? " (goi y da luu)" : " (mac dinh)"));
    // Bộ đệm vòng mẫu/khung — cấp 1 lần, không cấp phát trong đường nóng.
    this._cap = DEM_MAU_TOI_DA;
    this._tKet = new Float64Array(this._cap); // mốc kết thúc khung (performance.now)
    this._gap = new Float32Array(this._cap);
    this._logic = new Float32Array(this._cap);
    this._ve = new Float32Array(this._cap);
    this._khac = new Float32Array(this._cap);
    this._ghi = 0; // tổng số mẫu đã ghi
    this._mocCuaSo = 0; // tổng số mẫu tại lần đánh giá trước
    // Trạng thái mốc gap: mốc bắt đầu khung hiện tại + mốc kết thúc khung trước.
    this._batDau = 0;
    this._ketTruoc = 0;
    this._gapHien = 0;
    this._coKhung = false;
    // Máy trạng thái bậc.
    this._demXau = 0;
    this._demTot = 0;
    this._nghiDen = 0; // hết cooldown mới được đếm lại
    this._dongBangDen = this._lucTao + 10000; // 10 s đầu sau vào game: đóng băng, không đếm
    this._bacOnDinhTu = this._lucTao;
    this._lanGhiGoiY = 0;
    this._cuaSoThu = 0;
    this._nenP50 = 0; // nền trượt p50 khung tường, để tách burst
    this._nenLichSu = [];
    this._lichSu = [];
    this._gapKhoaDangMo = false; // episode GAP-LOCK đang mở (để log 1 lần khi vào)
    // Tín hiệu ngoài (mặc định an toàn khi không ai gửi).
    this._tinHieu = { rafHz: 0, soThucThe: 0, wsMs: 0, domMs: 0, hangDoiRong: true };
    // Longtask / LoAF: chỉ tín hiệu, có guard, không bao giờ làm chết loop.
    this._longtask = []; // {t, dur}
    this._quanSat = null;
    this._dungQuanSat = false;
    this._docHeap = true;
    this._heap = []; // xu hướng, tối đa 12 mẫu, cấm làm ngưỡng cứng
    this._lanDocHeap = 0;
    this._boDanhGia = false; // cắt giảm mức 3: đánh giá 1000 ms thay vì 500 ms
    this._mucCatGiam = 0;
    this._batQuanSat();
    // Chi phí tự thân: thời lượng xử lý của chính bộ điều khiển.
    // Tách riêng 2 đường: từng khung (ngân sách §3.2) và đánh giá cửa sổ 500 ms
    // (chạy 1 lần/cửa sổ, không trộn vào mẫu từng khung).
    this._tuThan = new Float32Array(DEM_MAU_TOI_DA);
    this._tuThanGhi = 0;
    this._tuThanCuaSo = new Float32Array(120);
    this._tuThanCuaSoGhi = 0;
    // Mảng tạm sắp xếp phân vị — cấp 1 lần, tái dùng mỗi cửa sổ.
    this._sapJs = new Float32Array(DEM_MAU_TOI_DA);
    this._sapGap = new Float32Array(DEM_MAU_TOI_DA);
    this._sapLg = new Float32Array(DEM_MAU_TOI_DA);
    this._sapTuong = new Float32Array(DEM_MAU_TOI_DA);
    this._anhChup = null; // cache ảnh chụp theo bậc
    this._anhChupBac = -1;
    if (typeof window !== "undefined" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
      window.__TN = this; // drill đọc trạng thái (chỉ máy dev, như window.VL)
    }
  }

  // ---- Ghi log: 1 dòng/khi đổi bậc hoặc chuyển chế độ; không spam mỗi cửa sổ. ----
  _log(msg) {
    try { console.log(msg); } catch {}
  }

  _batQuanSat() {
    try {
      if (typeof PerformanceObserver === "undefined") return;
      const po = new PerformanceObserver((ds) => {
        try {
          for (const e of ds.getEntries()) {
            // Dùng startTime của entry (cùng đồng hồ performance.now), không dùng giờ
            // giao hàng — giao hàng trễ sẽ tính longtask cũ vào cửa sổ hiện tại.
            this._longtask.push({ t: e.startTime || this._now(), dur: e.duration || 0 });
            if (this._longtask.length > LONGTASK_TOI_DA) this._longtask.splice(0, this._longtask.length - LONGTASK_TOI_DA);
          }
        } catch {}
      });
      try { po.observe({ type: "longtask", buffered: false }); } catch {}
      try { po.observe({ type: "long-animation-frame", buffered: false }); } catch {} // LoAF: có thì dùng, không thì thôi
      this._quanSat = po;
    } catch {}
  }

  // ---- Mốc khung: gọi ở đầu loop() (sau guard world) và cuối loop() / nhánh khung bị hãm. ----
  batDauKhung() {
    const t0 = this._now();
    // Gap = thời gian trình duyệt ở ngoài callback của mình (raster/composite/present/GC...).
    this._gapHien = this._ketTruoc ? Math.max(0, t0 - this._ketTruoc) : 0;
    this._batDau = t0;
    this._coKhung = true;
  }

  // Khung bị hãm (khungNen/DT.khung) quay lại sớm: không có mẫu, nhưng cập nhật mốc kết
  // thúc để gap của khung sau không nuốt cả quãng hãm.
  ketKhungBo() {
    if (!this._coKhung) return;
    this._ketTruoc = this._now();
    this._coKhung = false;
  }

  ketKhung(cot) {
    if (!this._coKhung) return;
    const tKet = this._now(); // lấy mốc TRƯỚC khi xử lý, để chi phí tự thân không đội vào mẫu
    const i = this._ghi % this._cap;
    this._tKet[i] = tKet;
    this._gap[i] = this._gapHien;
    this._logic[i] = cot.logic || 0;
    this._ve[i] = cot.ve || 0;
    this._khac[i] = cot.khac || 0;
    this._ghi++;
    this._ketTruoc = tKet;
    this._coKhung = false;
    this._ghiTuThan(this._now() - tKet);
  }

  // ---- Tín hiệu ngoài (tùy chọn, không bắt buộc): rafHz, mật độ, WS/DOM, hàng đợi làm mới. ----
  tinHieu(t) {
    if (!t) return;
    if (t.rafHz != null) this._tinHieu.rafHz = t.rafHz;
    if (t.soThucThe != null) this._tinHieu.soThucThe = t.soThucThe;
    if (t.wsMs != null) this._tinHieu.wsMs = t.wsMs;
    if (t.domMs != null) this._tinHieu.domMs = t.domMs;
    if (t.hangDoiRong != null) this._tinHieu.hangDoiRong = !!t.hangDoiRong;
  }

  // ---- Đóng băng đếm: resize (2 s), tab ẩn (tới khi hiện + 2 s), tải map (2 s). ----
  baoResize() {
    this._dongBangDen = Math.max(this._dongBangDen, this._now() + 2000);
    this._log("[TN] dong bang dem 2s (resize)");
  }
  baoAn() {
    this._dongBangDen = Infinity;
  }
  baoHien() {
    this._dongBangDen = this._now() + 2000;
  }
  baoTaiMap() {
    // Điểm nối chặng 3b: main.js gotoZone gọi khi đổi bãi; chặng 3a chưa nối (ghi rõ ở báo cáo).
    this._dongBangDen = Math.max(this._dongBangDen, this._now() + 2000);
  }

  // ---- Ảnh chụp núm: đóng băng theo bậc hiện tại; chặng 3a KHÔNG ai đọc ngoài drill. ----
  anhChup() {
    if (this._anhChupBac !== this.bac || !this._anhChup) {
      const b = this.bac;
      this._anhChup = Object.freeze({
        bac: b, phienBan: 1,
        K1a: KNOB.K1a[b], K1b: KNOB.K1b[b], K2: KNOB.K2[b], K3: KNOB.K3[b],
        K4: KNOB.K4[b], K5: KNOB.K5[b], K6: KNOB.K6[b], K7: KNOB.K7[b],
        K8: KNOB.K8[b], K9: KNOB.K9[b], K10: KNOB.K10[b], K11: KNOB.K11[b],
        H8: KNOB.H8[b],
      });
      this._anhChupBac = b;
    }
    return this._anhChup;
  }

  hauToFps() {
    return " · thích nghi B" + this.bac;
  }

  _ghiTuThan(ms) {
    const i = this._tuThanGhi % this._tuThan.length;
    this._tuThan[i] = ms;
    this._tuThanGhi++;
  }

  _ghiTuThanCuaSo(ms) {
    const i = this._tuThanCuaSoGhi % this._tuThanCuaSo.length;
    this._tuThanCuaSo[i] = ms;
    this._tuThanCuaSoGhi++;
  }

  _thongKe(arr, n) {
    if (!n) return { soMau: 0, trungVi: 0, p95: 0 };
    const a = Array.from(arr.subarray(0, Math.min(n, arr.length))).sort((x, y) => x - y);
    return { soMau: n, trungVi: a[Math.floor(a.length / 2)], p95: a[Math.min(a.length - 1, Math.ceil(a.length * 0.95) - 1)] };
  }

  chiPhiTuThan() {
    const n = Math.min(this._tuThanGhi, this._tuThan.length);
    return this._thongKe(this._tuThan, n);
  }

  chiPhiCuaSo() {
    const n = Math.min(this._tuThanCuaSoGhi, this._tuThanCuaSo.length);
    return this._thongKe(this._tuThanCuaSo, n);
  }

  // ---- Đánh giá 1 cửa sổ 500 ms: gọi từ fpsTick(), sau mốc 500 ms. ----
  danhGiaCuaSo(tinHieu) {
    const t0 = this._now();
    if (tinHieu) this.tinHieu(tinHieu);
    this._cuaSoThu++;
    const tu = this._ghi;
    let tuTruoc = this._mocCuaSo;
    this._mocCuaSo = tu;
    let n = tu - tuTruoc;
    // Bộ đệm vòng chỉ giữ DEM_MAU_TOI_DA mẫu: cửa sổ dài hơn (fpsTick bị
    // trễ, vd sau thời gian dài không đánh giá) thì chỉ đánh giá 480 mẫu mới
    // nhất, đếm mẫu bỏ. Không chặn thì subarray(0, n) bị cắt ở 480 rồi
    // .set() ném RangeError (drill đám mây 02/12/2026).
    let mauBo = 0;
    if (n > this._cap) {
      mauBo = n - this._cap;
      tuTruoc = tu - this._cap;
      n = this._cap;
      this._log("[TN] cua so dai " + (n + mauBo) + " mau, chi danh gia " + n + " mau moi nhat, bo " + mauBo + " mau");
    }
    // Cắt giảm mức 3: đánh giá 1000 ms (bỏ 1 lần gọi xen kẽ), không bỏ mẫu.
    if (this._boDanhGia) { this._boDanhGia = false; this._ghiTuThanCuaSo(this._now() - t0); return null; }
    const banGhi = { cuaSo: this._cuaSoThu, bac: this.bac, phanLoai: "BO_QUA", hanhDong: "bo qua", mauBo };
    if (n < 3) {
      banGhi.phanLoai = "THIEU_MAU";
      banGhi.soMau = n;
      this._dayLichSu(banGhi);
      this._ghiTuThanCuaSo(this._now() - t0);
      return banGhi;
    }
    // Đóng băng / cooldown: không đếm, bỏ mẫu, không động bộ đếm.
    if (this._now() < this._dongBangDen || this._now() < this._nghiDen) {
      banGhi.phanLoai = this._now() < this._dongBangDen ? "DONG_BANG" : "COOLDOWN";
      banGhi.soMau = n;
      this._dayLichSu(banGhi);
      this._ghiTuThanCuaSo(this._now() - t0);
      return banGhi;
    }
    // Lấy mẫu cửa sổ: cộng 3 cột JS từng khung, tách burst khỏi nền.
    const jsTam = new Float32Array(n), gapTam = new Float32Array(n), lgTam = new Float32Array(n), tuongTam = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const idx = (tuTruoc + k) % this._cap;
      jsTam[k] = this._logic[idx] + this._ve[idx] + this._khac[idx];
      gapTam[k] = this._gap[idx];
      lgTam[k] = this._logic[idx];
      tuongTam[k] = this._gap[idx] + jsTam[k];
    }
    // Tách burst: khung tường > 3× nền trượt (và > 50 ms) thì tách khỏi nền, chỉ ghi log.
    // Burst chỉ tách khi LẺ (≤ 1/3 cửa sổ). Burst chiếm đa số = regime mới (vd gap kéo
    // dài sau khi đổi cảnh) thì KHÔNG tách — tách hết sẽ nuốt cả regime và tính sai bậc.
    const nen = this._nenP50 || 50;
    const laBurst = new Array(n);
    let soBurst = 0;
    for (let k = 0; k < n; k++) {
      laBurst[k] = tuongTam[k] > BURST_HE_SO * nen && tuongTam[k] > BURST_TOI_THIEU_MS;
      if (laBurst[k]) soBurst++;
    }
    const tachBurst = soBurst > 0 && soBurst <= Math.floor(n / 3);
    const maxLogicTatCa = (() => { let m = 0; for (let k = 0; k < n; k++) if (lgTam[k] > m) m = lgTam[k]; return m; })();
    const jsSach = [], gapSach = [], lgSach = [], tuongSach = [];
    for (let k = 0; k < n; k++) {
      if (tachBurst && laBurst[k]) continue;
      jsSach.push(jsTam[k]); gapSach.push(gapTam[k]); lgSach.push(lgTam[k]); tuongSach.push(tuongTam[k]);
    }
    const sapJs = this._sapJs.subarray(0, jsSach.length);
    const sapGap = this._sapGap.subarray(0, gapSach.length);
    const sapLg = this._sapLg.subarray(0, lgSach.length);
    const sapTuong = this._sapTuong.subarray(0, tuongSach.length);
    sapJs.set(jsSach); sapGap.set(gapSach); sapLg.set(lgSach); sapTuong.set(tuongSach);
    sapJs.sort(); sapGap.sort(); sapLg.sort(); sapTuong.sort();
    const p50JS = phanVi(sapJs, 50), p85JS = phanVi(sapJs, 85);
    const p95Gap = phanVi(sapGap, 95), p95Tuong = phanVi(sapTuong, 95);
    const p50Tuong = phanVi(sapTuong, 50), p95Logic = phanVi(sapLg, 95);
    // max logic tính trên TOÀN BỘ khung (kể cả burst đã tách) — đợt lẻ chỉ thấy qua max, không qua p95.
    const maxLogic = maxLogicTatCa;
    const tyLeGap = p95Tuong > 0 ? p95Gap / p95Tuong : 0;
    // Cập nhật nền trượt (trung vị 10 cửa sổ gần nhất).
    if (p50Tuong > 0) {
      this._nenLichSu.push(p50Tuong);
      if (this._nenLichSu.length > 10) this._nenLichSu.shift();
      const s = [...this._nenLichSu].sort((a, b) => a - b);
      this._nenP50 = s[Math.floor(s.length / 2)];
    }
    // Longtask trong cửa sổ (tín hiệu, không quyết bậc một mình).
    const tBatDau = tuTruoc >= 0 && n > 0 ? this._tKet[tuTruoc % this._cap] : t0;
    const coLongtask = this._longtask.some((e) => e.t >= tBatDau - CUA_SO_MS && e.t <= t0);
    // Phân loại nguyên nhân — thứ tự ưu tiên GAP > LOGIC > VE (thiết kế §3.3).
    let phanLoai;
    const jsNang = p85JS > NGUONG_XUONG_P85;
    const gapChiem = tyLeGap > TY_LE_GAP_KHOA;
    const logicDot = (maxLogic > LOGIC_DOT_HE_SO * Math.max(1, phanVi(sapLg, 50)) && maxLogic > LOGIC_DOT_TOI_THIEU_MS) || (soBurst > 0 && p95Logic > LOGIC_DOT_P95_MS);
    const logicChiem = p95Logic > 0.5 * Math.max(0.01, p85JS); // logic là cột JS chi phối
    const wsDomNang = this._tinHieu.wsMs > WS_NANG_MS || this._tinHieu.domMs > DOM_NANG_MS;
    if (gapChiem && !jsNang) phanLoai = "GAP";
    else if (gapChiem && jsNang && wsDomNang) phanLoai = "GAP_WORK";
    else if (logicDot && !jsNang) phanLoai = "LOGIC";
    else if (gapChiem && jsNang) phanLoai = "HON_HOP";
    else if (jsNang && logicChiem) phanLoai = "LOGIC_KEO_DAI"; // logic nặng kéo dài (không phải đợt lẻ): được xét xuống bậc, chỉ núm vô hình liên quan (3b)
    else if (jsNang) phanLoai = "VE";
    else phanLoai = "ON_DINH";
    banGhi.phanLoai = phanLoai;
    banGhi.p50JS = +p50JS.toFixed(2); banGhi.p85JS = +p85JS.toFixed(2);
    banGhi.wsMs = this._tinHieu.wsMs; banGhi.domMs = this._tinHieu.domMs; banGhi.hangDoiRong = this._tinHieu.hangDoiRong;
    banGhi.p95Gap = +p95Gap.toFixed(2); banGhi.tyLeGap = +tyLeGap.toFixed(2);
    banGhi.soMau = n; banGhi.soBurst = soBurst; banGhi.tachBurst = tachBurst; banGhi.coLongtask = coLongtask;
    banGhi.rafHz = this._tinHieu.rafHz; banGhi.soThucThe = this._tinHieu.soThucThe;
    // GAP-LOCK (ngu nghia da chot — BAO-CAO-FIXES.md muc 4): CHI CAM XUONG bac
    // khi gap chiem uu the (ha bac ve khong chua duoc gap), VAN CHO LEN bac theo
    // dung S4 khi JS nhe keo dai — neu khong, may gap-bound se ket o bac thap du
    // JS da nhe, trai cua drill dao chieu ("khong ket B3"). Veto !coLongtask o
    // ca 2 nhanh len bac la bao ve chong burst (S4: len bac chi khi khong burst);
    // longtask la bang chung burst, tac dung toi da la cham len 1 cua so.
    if (phanLoai === "GAP") {
      if (!this._gapKhoaDangMo) {
        this._log("[TN] GAP-LOCK: chi cam xuong, van cho len — bac B" + this.bac + " (gap p95=" + p95Gap.toFixed(1) + "ms, " + Math.round(tyLeGap * 100) + "% khung, JS p85=" + p85JS.toFixed(1) + "ms)");
        this._gapKhoaDangMo = true;
      }
      if (p50JS < NGUONG_LEN_P50 && soBurst === 0 && !coLongtask && this._tinHieu.hangDoiRong) {
        this._demTot++; this._demXau = 0;
        if (this._demTot >= MAU_TOT_LIEN_TIEP && this.bac > 0) {
          const cu = this.bac;
          this.bac--;
          this._demTot = 0; this._demXau = 0;
          this._nghiDen = this._now() + COOLDOWN_MS;
          this._bacOnDinhTu = this._now();
          this._anhChupBac = -1;
          this._log("[TN] B" + cu + " -> B" + this.bac + " (GAP, JS nhe keo dai, p50JS=" + p50JS.toFixed(1) + "ms, p85JS=" + p85JS.toFixed(1) + "ms)");
          banGhi.hanhDong = "len bac (gap-lock)";
        } else {
          banGhi.hanhDong = "gap-lock, dem len";
        }
        banGhi.demTot = this._demTot;
      } else {
        this._demXau = 0; this._demTot = 0;
        banGhi.hanhDong = "gap-lock giu bac";
      }
      this._dayLichSu(banGhi);
      this._sauDanhGia(t0);
      return banGhi;
    }
    this._gapKhoaDangMo = false;
    // LOGIC dot hiem: GIU BAC, khong doi bac. Khong co che do spike-mode dan viec
    // that (BAO-CAO-FIXES.md muc 5): viec vo hinh trong loop da thuoc K5/K7 hoac
    // phai chay dong bo trong simulate — hanh vi that o day la giu bac + ghi log.
    if (phanLoai === "LOGIC") {
      this._log("[TN] LOGIC dot hiem: giu bac B" + this.bac + " (max logic=" + maxLogic.toFixed(1) + "ms, burst=" + soBurst + ") — khong doi bac vi dot hiem");
      this._demXau = 0; this._demTot = 0;
      banGhi.hanhDong = "logic-dot-hiem giu bac";
      this._dayLichSu(banGhi);
      this._sauDanhGia(t0);
      return banGhi;
    }
    // Đếm xấu/tốt: xấu/tốt xen kẽ thì reset lẫn nhau (tiền lệ fpsTick/mucChatLuong).
    let hanhDong = "giu bac";
    if (phanLoai === "VE" || phanLoai === "GAP_WORK" || phanLoai === "HON_HOP" || phanLoai === "LOGIC_KEO_DAI") {
      this._demXau++; this._demTot = 0;
      if (this._demXau >= MAU_XAU_LIEN_TIEP && this.bac < 3) {
        const cu = this.bac;
        this.bac++;
        this._demXau = 0; this._demTot = 0;
        this._nghiDen = this._now() + COOLDOWN_MS;
        this._bacOnDinhTu = this._now();
        this._anhChupBac = -1;
        this._log("[TN] B" + cu + " -> B" + this.bac + " (" + phanLoai + ", p85JS=" + p85JS.toFixed(1) + "ms, p50JS=" + p50JS.toFixed(1) + "ms, gap=" + Math.round(tyLeGap * 100) + "%)");
        hanhDong = "xuong bac";
      }
    } else if (phanLoai === "ON_DINH" && p50JS < NGUONG_LEN_P50 && soBurst === 0 && !coLongtask && this._tinHieu.hangDoiRong) {
      this._demTot++; this._demXau = 0;
      if (this._demTot >= MAU_TOT_LIEN_TIEP && this.bac > 0) {
        const cu = this.bac;
        this.bac--;
        this._demTot = 0; this._demXau = 0;
        this._nghiDen = this._now() + COOLDOWN_MS;
        this._bacOnDinhTu = this._now();
        this._anhChupBac = -1;
        this._log("[TN] B" + cu + " -> B" + this.bac + " (ON_DINH, p50JS=" + p50JS.toFixed(1) + "ms, p85JS=" + p85JS.toFixed(1) + "ms)");
        hanhDong = "len bac";
      }
    } else {
      // Vùng chết 14–24 ms hoặc mẫu xấu/tốt xen kẽ: reset cả hai bộ đếm.
      this._demXau = 0; this._demTot = 0;
    }
    banGhi.hanhDong = hanhDong;
    banGhi.demXau = this._demXau; banGhi.demTot = this._demTot;
    this._dayLichSu(banGhi);
    // Gợi ý bậc lưu máy: chỉ khi ổn định ≥10 s, tối đa 1 lần/30 s. Chế độ tác động
    // (3b) thì ghi thật; chế độ bóng CHỈ GHI LOG, không ghi thật.
    if (this._now() - this._bacOnDinhTu >= 10000 && this._now() - this._lanGhiGoiY >= 30000) {
      this._lanGhiGoiY = this._now();
      if (this.cheDo === "tac-dong") {
        try { localStorage.setItem(KHOA_LUU, JSON.stringify({ v: 1, bac: this.bac })); } catch {}
        this._log("[TN] ghi goi y bac B" + this.bac + " vao " + KHOA_LUU);
      } else {
        this._log("[TN] (bong) se ghi goi y bac B" + this.bac + " vao " + KHOA_LUU + " — che do bong khong ghi that");
      }
    }
    this._sauDanhGia(t0);
    return banGhi;
  }

  _sauDanhGia(t0) {
    // Heap: đọc 1 lần/giây, chỉ xu hướng — cấm làm ngưỡng cứng.
    if (this._docHeap && this._now() - this._lanDocHeap >= 1000) {
      this._lanDocHeap = this._now();
      try {
        if (typeof performance !== "undefined" && performance.memory) {
          this._heap.push(performance.memory.usedJSHeapSize);
          if (this._heap.length > 12) this._heap.shift();
        }
      } catch {}
    }
    // Cắt giảm chi phí tự thân theo thứ tự: bỏ LoAF/longtask → bỏ heap → cửa sổ 1000 ms.
    const cp = this.chiPhiTuThan();
    if (cp.soMau >= 30 && cp.p95 > NGAN_SACH_TU_THAN_P95 && this._mucCatGiam < 3) {
      this._mucCatGiam++;
      if (this._mucCatGiam === 1 && this._quanSat) { try { this._quanSat.disconnect(); } catch {} this._dungQuanSat = true; }
      else if (this._mucCatGiam === 2) { this._docHeap = false; }
      else if (this._mucCatGiam === 3) { this._boDanhGia = true; }
      this._log("[TN] cat giam tu than -> muc " + this._mucCatGiam + " (p95=" + cp.p95.toFixed(3) + "ms, vuot " + NGAN_SACH_TU_THAN_P95 + "ms)");
    }
    this._ghiTuThanCuaSo(this._now() - t0);
  }

  _dayLichSu(banGhi) {
    this._lichSu.push(banGhi);
    if (this._lichSu.length > LICH_SU_TOI_DA) this._lichSu.splice(0, this._lichSu.length - LICH_SU_TOI_DA);
  }

  // Trạng thái đọc cho drill (không dùng trong game).
  trangThai() {
    const cp = this.chiPhiTuThan();
    const cs = this.chiPhiCuaSo();
    return {
      cheDo: this.cheDo, bac: this.bac, goiYTuLuu: this._goiYTuLuu,
      demXau: this._demXau, demTot: this._demTot,
      cuaSoThu: this._cuaSoThu, nenP50: +this._nenP50.toFixed(2),
      chiPhiTuThan: { soMau: cp.soMau, trungVi: +cp.trungVi.toFixed(4), p95: +cp.p95.toFixed(4) },
      chiPhiCuaSo: { soMau: cs.soMau, trungVi: +cs.trungVi.toFixed(4), p95: +cs.p95.toFixed(4) },
      mucCatGiam: this._mucCatGiam, dungQuanSat: this._dungQuanSat,
      heapMau: this._heap.length, longtask: this._longtask.length,
      lichSu: this._lichSu.slice(-120),
    };
  }
}

