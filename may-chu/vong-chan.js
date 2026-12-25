// Thần Long — NPC rồng vàng đổi hiệu ứng vòng dưới chân (Huy lệnh 29/11/2026).
// Đổi tùy thích trong 10 màu, bao nhiêu lần cũng được, MIỄN PHÍ, không yêu cầu chuyển sinh trước
// (vòng chỉ hiện khi đã chuyển sinh ≥ 1 lần — world.js _veVongSen; đổi trước vẫn giữ, lên chuyển sinh là thấy).
// POST /api/vong-chan { o, viec } — viec "mo" | "doi:<mã>" -> { say } | { say, msg, vongKieu } + nv (api.js).
// Đứng gần NPC mới được đổi: npc-gan.js vai "thanLong" (script s1:vong-chan trong npc-them.json).
// Tên NPC: "Thần Long" (Huy chốt 29/11/2026). Vị trí: 1 tọa độ duy nhất trong npc-them.json maps "53"
// (tạm ở giữa Ba Lăng hiện tại — chờ bản thiết kế lại Ba Lăng: dời về tâm sân mới, chỉ sửa 1 chỗ đó).
"use strict";
const CS = require("./chuyen-sinh");

const tenCua = (ma) => { const k = CS.KIEU_VONG.find(([, m]) => m === ma); return k ? k[0] : "Long (lam)"; };
const say = (text, opts) => ({ say: { text, opts } });
const menu = (h) => {
  const hien = CS.KIEU_HOP_LE(h.vongKieu);
  const opts = CS.KIEU_VONG.map(([ten, ma]) => [`${ma === hien ? "● " : ""}${ten}`, `doi:${ma}`]);
  opts.push(["Thôi, để sau", null]);
  return say(`Ta là Thần Long, giữ ngọn lửa dưới chân cho những người đã lột xác. Vòng của ngươi hiện là ${tenCua(hien)} — muốn đổi màu nào thì chọn, không tốn một xu, đổi bao nhiêu lần cũng được.`, opts);
};
function lam(h, body) {
  const viec = String((body && body.viec) || "mo");
  if (viec.startsWith("doi:")) {
    const ma = viec.slice(4);
    if (!CS.KIEU_VONG.some(([, m]) => m === ma)) return { msg: "Vòng đó ta chưa từng thấy. Chọn lại đi." };
    h.vongKieu = ma;
    const r = menu(h);
    r.msg = `Đã đổi vòng dưới chân thành ${tenCua(ma)} — miễn phí.`;
    r.vongKieu = ma; // client đồng bộ ngay (main.js vongChanFn), không chờ nhịp nv
    return r;
  }
  return menu(h);
}
module.exports = { lam };
