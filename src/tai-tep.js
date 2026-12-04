// Tải 1 tệp có hạn "không nhận thêm byte nào quá ms" (anh 28/10 "thanh loading kiểm tra kĩ, tránh lỗi dẫn đến không đồng bộ game"): mạng /
// đường hầm khựng thì bỏ (lỗi — người gọi tải lại lúc cần), nhả kết nối ngay. Tính theo lúc khựng chứ không theo tổng thời gian: tệp lớn trên
// mạng chậm vẫn tải được miễn còn nhận byte. Thử 28/10: trình duyệt chỉ mở 6 kết nối tới 1 máy chủ http (HTTP/1.1) — 6 yêu cầu khựng mà chờ
// mãi (hay chờ 60 giây) là chặn luôn mọi yêu cầu khác (hình nhân vật, ô bản đồ, cả lúc đổi bản đồ sau đó).
//   const ab = await layTep(url);          // ArrayBuffer; lỗi / khựng: ném lỗi
// Bảng phiên bản thư mục assets/ (GET /api/tai-nguyen, may-chu/tai-nguyen.js): khóa npc.json / jxchar.json
// khỏi bị bản cất cũ kẹt (bẫy rồng v4). Hỏi no-store, có hạn 6 giây, nhớ chung 10 phút; lỗi -> null
// (người gọi vẫn tải no-cache, chỉ mất ?v=). Không dùng cho file khác.
let _ban = null, _banLuc = 0, _banHoi = null;
export function layBanThuMuc() {
  if (_ban && Date.now() - _banLuc < 10 * 60e3) return Promise.resolve(_ban);
  if (!_banHoi) _banHoi = (async () => {
    const ctl = new AbortController(), het = setTimeout(() => ctl.abort(), 6000);
    try {
      const r = await fetch("/api/tai-nguyen", { cache: "no-store", signal: ctl.signal });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      _ban = j && j.thu ? j.thu : null; _banLuc = Date.now();
    } catch { _ban = null; } finally { clearTimeout(het); _banHoi = null; }
    return _ban;
  })();
  return _banHoi;
}
// Phiên bản thư mục chứa file kho (vd "assets/web/npc/" -> thu["assets/web/npc"]) hoặc null.
export async function banThuMuc(base) {
  const thu = await layBanThuMuc().catch(() => null);
  if (!thu) return null;
  const dir = String(base).replace(/\/$/, "");
  return thu[dir] || null;
}

export async function layTep(url, ms = 15000) {
  const ctl = new AbortController(); let t = 0;
  const keo = () => { clearTimeout(t); t = setTimeout(() => ctl.abort(), ms); };
  keo();
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(r.status);
    if (!r.body || !r.body.getReader) return await r.arrayBuffer();
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; keo(); parts.push(value); n += value.length; }
    const out = new Uint8Array(n); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out.buffer;
  } finally { clearTimeout(t); }
}
