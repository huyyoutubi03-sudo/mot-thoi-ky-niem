// Tải trước lần đầu vào game (anh 28/10: "người chơi lần đầu vào game thì tự tải trước 1 phần tài nguyên — giao diện cơ bản, kĩ năng, shop
// thuốc — chỉ lần đầu, sau đó trình duyệt tự lưu để lần sau không phải tải lại").
//   dangKy()                       đăng ký service worker src/sw.js (lúc mở trang): giữ mọi file assets/ đã dùng trong Cache Storage
//   await taiTruoc(LOADING, P, hero)   lúc bấm Vào Trò Chơi: gói GET /api/tai-truoc (may-chu/tai-nguyen.js — giao diện, icon đồ + võ công,
//                                  bảng dữ liệu, tiếng cơ bản…) + hình / tiếng võ công CỦA PHÁI MÌNH (vocong.json). Cất vào cùng kho với
//                                  service worker (x-ban = phiên bản thư mục; riêng .json chấp nhận nhãn "json" của service worker — P1 29/11/2026).
//                                  Màn chờ chỉ chờ ĐỢT 1 (bảng dữ liệu, HUD, võ công phái mình); phần còn lại tải nền sau khi vào game (P3 29/11/2026),
//                                  nút "Vào game ngay" vẫn có trong lúc chờ đợt 1.
// Lần sau: khoa của gói (máy chủ băm phiên bản) + phái khớp với lần tải đủ trước (localStorage vl_taiTruoc) -> vào thẳng; thư mục nào đổi
// thì chỉ tải file đổi của thư mục đó. Trình duyệt không có Cache Storage (vào http qua mạng LAN): tải 1 lượt cho bộ nhớ đệm thường của
// trình duyệt (ảnh giữ 1 ngày).
const KHO = "vl-tn-1", SONG = 6, NHO = "vl_taiTruoc", HOI_MS = 6000;
const coKho = () => typeof caches !== "undefined" && self.isSecureContext;

export function dangKy() {
  if (!("serviceWorker" in navigator) || !self.isSecureContext) return;
  navigator.serviceWorker.register("src/sw.js", { scope: "/" }).catch(() => {});
}

// hình + tiếng của các chiêu (như VoCongPack.warm: vận công, đạn, chiêu con / sự kiện, hình trạng thái)
function voCong(M, ids) {
  const spr = new Set(), snd = new Set(), seen = new Set();
  const di = (id) => {
    const k = M.sk[id]; if (!k || seen.has(id)) return; seen.add(id);
    if (k.pre) spr.add(k.pre);
    for (const s of k.snd || []) if (s) snd.add(s);
    const st = k.state != null && M.st[k.state]; if (st && st.spr) spr.add(st.spr);
    const d = k.mis && M.mi[k.mis];
    if (d) { for (const a of [...(d.a || []), ...(d.b || [])]) if (a && a.spr) spr.add(a.spr); for (const s of d.snd || []) if (s) snd.add(s); }
    if (k.kid) di(k.kid);
    for (const v of Object.values(k.ev || {})) di(v);
  };
  for (const id of ids) di(id);
  const tep = new Set([...spr].map((k) => `assets/web/vocong/spr/${k}.spr`));
  for (const k of snd) if (M.snd[k]) tep.add(`assets/web/vocong/snd/${M.snd[k]}`);
  return tep;
}
const docNho = () => { try { return localStorage.getItem(NHO); } catch { return null; } };
const ghiNho = (v) => { try { localStorage.setItem(NHO, v); } catch {} };
const mb = (b, T) => (T < 1048576 ? Math.ceil(b / 1024) + " KB" : (b / 1048576).toFixed(1).replace(".", ",") + " MB");
const url = (p) => new URL("/" + p, location.origin).pathname; // khóa trong kho = đường dẫn đã mã hóa, như service worker thấy

export async function taiTruoc(L, P, hero) {
  let j;
  // hỏi danh sách gói có hạn HOI_MS (anh 10/11 21:05 "người ở ngoài không vào được game": máy chủ quá tải -> /api/tai-truoc treo, màn
  // "Đang vào game… 0%" chờ mãi). Quá hạn / lỗi: bỏ tải trước, vào game luôn — tài nguyên tải dần lúc chơi như bình thường
  const ctl = new AbortController(), hanHoi = setTimeout(() => ctl.abort(), HOI_MS);
  try { const r = await fetch("api/tai-truoc", { cache: "no-store", signal: ctl.signal }); if (!r.ok) return; j = await r.json(); } catch { return; } finally { clearTimeout(hanHoi); }
  const fac = (P.factions || []).find((f) => f.id === hero.fac), khoa = `${j.khoa}:${fac ? fac.key : "-"}`;
  const cu = docNho();
  if (cu === khoa) return;
  const vc = P.vc && P.vc.M ? voCong(P.vc.M, fac ? fac.skills : []) : new Set();
  const ds = j.ds.filter(([p]) => !p.startsWith("assets/web/vocong/") || p.endsWith(".json") || vc.has(p));
  const kho = coKho() ? await caches.open(KHO).catch(() => null) : null;
  // bỏ file đã có đúng phiên bản trong kho. JSON: service worker cất với nhãn "json" (src/sw.js phatJson — luôn hỏi lại máy chủ lúc dùng nên bản
  // trong kho luôn tươi); chấp nhận nhãn đó thì khỏi tải lại 4 bảng lớn đã tải ở lượt tải kho (P1, 29/11/2026).
  const laJson = (p) => p.endsWith(".json");
  const co = kho ? await Promise.all(ds.map(([p, , v]) => kho.match(url(p)).then((r) => !!r && (r.headers.get("x-ban") === v || (laJson(p) && r.headers.get("x-ban") === "json"))).catch(() => false))) : ds.map(() => false);
  const can = ds.filter((_, i) => !co[i]);
  if (!can.length) return ghiNho(khoa);

  // P3 (29/11/2026): chia 2 đợt — đợt 1 chỉ thứ cần ngay để chơi được (bảng dữ liệu, HUD, hình võ công phái mình); còn lại tải nền sau khi
  // đã vào game, ít luồng hơn để khỏi tranh kết nối với ô nền/vật thể lúc di chuyển. Mọi tệp đều tải đủ như cũ, chỉ khác thứ tự.
  const SONG_NEN = 3;
  const canNgay = (p) => laJson(p) || p.startsWith("assets/ui/hud/") || p.startsWith("assets/ui/fonts/") || p.startsWith("assets/ui/trang-thai/") ||
    p.startsWith("assets/ui/tongkim/") || (p.startsWith("assets/ui/") && p.split("/").length === 3) || p.startsWith("assets/web/item/") || vc.has(p);
  const dot1 = can.filter(([p]) => canNgay(p));
  const dot2 = can.filter(([p]) => !canNgay(p));

  const tong = dot1.reduce((a, f) => a + f[1], 0);
  let xong = 0, byte = 0, hong = 0;
  const ten = cu ? "Cập nhật tài nguyên" : "Tải phần chơi ngay, còn lại tải nền lúc chơi"; // cu: đã tải đủ 1 lần, nay có file đổi
  const bao = tong ? L.part(tong) : null;
  let hienTienDo = true; // chỉ cập nhật chữ/thanh màn chờ trong lúc đợt 1 còn chặn màn chờ; xong thì thôi (khỏi đè chữ màn chờ đổi bãi)
  const ve = () => { if (!hienTienDo) return; if (bao) bao(byte, tong); L.chu(`${ten}: ${mb(byte, tong)} / ${mb(tong, tong)} · ${xong} / ${dot1.length} tệp`); };
  const mot = async ([p, s, v]) => {
    try {
      const r = await fetch(url(p), { cache: kho ? "no-cache" : "default", headers: { "x-tai-truoc": "1" } });
      if (!r.ok) throw new Error(r.status);
      const b = await r.arrayBuffer();
      if (kho) await kho.put(url(p), new Response(b, { headers: { "Content-Type": r.headers.get("Content-Type") || "application/octet-stream", "x-ban": v } }));
    } catch { hong++; }
    xong++; byte += s; ve();
  };
  const chay = async (dsChay, song) => { let j2 = 0; const tho = async () => { while (j2 < dsChay.length) await mot(dsChay[j2++]); }; await Promise.all(Array.from({ length: song }, tho)); };
  // đợt 1: chờ xong (hoặc người chơi bấm "Vào ngay") mới vào game; các luồng đợt 1 chạy dở thì chạy tiếp ở nền như cũ
  let bo;
  const thoi = new Promise((r) => { bo = r; });
  let het1 = Promise.resolve();
  if (dot1.length) {
    L.start(null, ten + "…");
    ve();
    L.nut("Vào ngay, tải nốt lúc chơi.", () => bo());
    het1 = chay(dot1, SONG);
    await Promise.race([het1, thoi]);
    L.nut(null);
    hienTienDo = false;
  }
  // đợt 2: tải nền sau khi đã vào game, không chặn; ghi nhớ khoa chỉ khi cả 2 đợt xong không hỏng file nào
  if (dot2.length) {
    Promise.all([het1, chay(dot2, SONG_NEN)]).then(() => { if (!hong) ghiNho(khoa); }).catch(() => {});
    return;
  }
  het1.then(() => { if (!hong) ghiNho(khoa); }).catch(() => {});
}
