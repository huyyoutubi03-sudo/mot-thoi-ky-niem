// Lõi Biện Kinh 11 vòng châu/dương (10 vành quái + vành 11 sương bí ẩn) — dùng chung prototype trình duyệt và QA Node.
// Kiến thức áp dụng: Unity NavMesh bake (lưới đi được + geodesic), spatial hash,
// LOD theo khoảng cách/mật độ, object pool, autotile ranh vành, tick chia lát.

// 11 vòng châu/dương quanh Biện Kinh (Huy lệnh 22:37 + chốt 22:39 14/12/2026):
// quái/cấp 1-999 chỉ phân bổ 10 vành đầu (mỗi vành ~100 cấp, bãi giảm dần 50→5 = 255 bãi);
// vành 11 Châu Đại Dương để trống/sương bí ẩn phát triển sau, không sinh quái thường.
export const RINGS = [
  { ring: 1, name: "Vành 1 · Châu Á", region: "Châu Á", kind: "chau", lo: 1, hi: 100, sources: [140, 2], mons: [34, 42, 38, 12, 11, 33, 9001, 9002], boss: 33, color: "#7ec850", grade: "#a8d95a", gradeAlpha: 0.120, particle: "phan-hoa", decor: [[53, 6], [53, 7], [53, 8], [53, 10], [53, 13], [53, 25]], shape: [[0.04, 0.46], [0.22, 0.2], [0.6, 0.1], [0.9, 0.28], [0.84, 0.54], [0.7, 0.94], [0.5, 0.88], [0.44, 0.96], [0.3, 0.72], [0.16, 0.76], [0.08, 0.58]] },
  { ring: 2, name: "Vành 2 · Thái Bình Dương", region: "Thái Bình Dương", kind: "duong", lo: 101, hi: 200, sources: [340, 201], mons: [9004, 17, 24, 25, 26, 9005, 9018, 9019], boss: 9019, color: "#2e7fc4", grade: "#7fd4ee", gradeAlpha: 0.135, particle: "suong-bien", decor: [[580, 66], [580, 67], [580, 81], [580, 86], [580, 92], [580, 93]], shape: [[0.1, 0.3], [0.48, 0.12], [0.88, 0.34], [0.78, 0.78], [0.36, 0.88], [0.08, 0.5]] },
  { ring: 3, name: "Vành 3 · Châu Âu", region: "Châu Âu", kind: "chau", lo: 201, hi: 300, sources: [3, 92], mons: [5, 6, 7, 36, 37, 9006, 9007, 9008], boss: 9008, color: "#6fae62", grade: "#b8d98a", gradeAlpha: 0.150, particle: "suong", decor: [[336, 37], [336, 41], [336, 42], [336, 48], [336, 49], [336, 50]], shape: [[0.06, 0.62], [0.18, 0.5], [0.34, 0.34], [0.54, 0.1], [0.9, 0.36], [0.74, 0.58], [0.68, 0.88], [0.5, 0.82], [0.28, 0.64], [0.16, 0.72]] },
  { ring: 4, name: "Vành 4 · Đại Tây Dương", region: "Đại Tây Dương", kind: "duong", lo: 301, hi: 400, sources: [42, 56], mons: [154, 162, 149, 24, 26, 37, 9009, 9010], boss: 9010, color: "#2a6fb8", grade: "#8fd0e8", gradeAlpha: 0.165, particle: "gio-bien", decor: [[242, 2], [242, 3], [242, 4], [242, 5], [242, 6], [242, 57]], shape: [[0.3, 0.08], [0.62, 0.24], [0.5, 0.4], [0.7, 0.74], [0.4, 0.92], [0.32, 0.72], [0.42, 0.54], [0.34, 0.38]] },
  { ring: 5, name: "Vành 5 · Châu Phi", region: "Châu Phi", kind: "chau", lo: 401, hi: 500, sources: [227, 321], mons: [9003, 148, 536, 535, 601, 600, 9012, 9013], boss: 9013, color: "#d9a84e", grade: "#f2d98a", gradeAlpha: 0.180, particle: "than-lua", decor: [[853, 0], [853, 1], [853, 2], [853, 3], [380, 73], [380, 74]], shape: [[0.2, 0.22], [0.58, 0.12], [0.88, 0.44], [0.72, 0.6], [0.6, 0.92], [0.52, 0.96], [0.4, 0.64], [0.16, 0.44]] },
  { ring: 6, name: "Vành 6 · Ấn Độ Dương", region: "Ấn Độ Dương", kind: "duong", lo: 501, hi: 600, sources: [226, 93], mons: [561, 560, 559, 146, 147, 155, 156, 9011], boss: 146, color: "#1f9e9e", grade: "#8fe3d4", gradeAlpha: 0.195, particle: "dom-dom", decor: [[863, 8], [863, 16], [863, 29], [863, 37], [863, 38], [863, 41]], shape: [[0.16, 0.14], [0.62, 0.16], [0.84, 0.52], [0.52, 0.92], [0.22, 0.52]] },
  { ring: 7, name: "Vành 7 · Bắc Mỹ", region: "Bắc Mỹ", kind: "chau", lo: 601, hi: 700, sources: [319, 320], mons: [588, 589, 591, 590, 592, 593, 157, 169], boss: 590, color: "#5f9e6b", grade: "#c9b86b", gradeAlpha: 0.210, particle: "tro", decor: [[380, 26], [380, 28], [380, 29], [380, 30], [380, 32], [380, 39]], shape: [[0.04, 0.4], [0.28, 0.16], [0.76, 0.1], [0.9, 0.46], [0.68, 0.76], [0.46, 0.96], [0.18, 0.58]] },
  { ring: 8, name: "Vành 8 · Bắc Băng Dương", region: "Bắc Băng Dương", kind: "duong", lo: 701, hi: 800, sources: [322, 336], mons: [596, 595, 594, 597, 707, 9014, 9015, 9016], boss: 9016, color: "#a8d8ee", grade: "#ffffff", gradeAlpha: 0.225, particle: "tuyet", decor: [[242, 29], [242, 34], [242, 64], [242, 58], [336, 93], [336, 95]], shape: [[0.08, 0.44], [0.42, 0.16], [0.84, 0.3], [0.8, 0.7], [0.34, 0.82]] },
  { ring: 9, name: "Vành 9 · Nam Mỹ", region: "Nam Mỹ", kind: "chau", lo: 801, hi: 900, sources: [225, 321], mons: [559, 561, 560, 538, 537, 598, 599, 9017], boss: 598, color: "#3fae5f", grade: "#b8e26b", gradeAlpha: 0.240, particle: "phan-hoa", decor: [[863, 43], [863, 44], [863, 45], [380, 42], [380, 45], [853, 0]], shape: [[0.3, 0.12], [0.68, 0.16], [0.8, 0.3], [0.64, 0.7], [0.52, 0.97], [0.42, 0.64], [0.26, 0.28]] },
  { ring: 10, name: "Vành 10 · Nam Đại Dương", region: "Nam Đại Dương", kind: "duong", lo: 901, hi: 999, sources: [340, 205], mons: [704, 703, 705, 706, 159, 149, 708, 9020], boss: 9020, color: "#3a5f8f", grade: "#bfe3f7", gradeAlpha: 0.255, particle: "tro-do", decor: [[580, 66], [580, 67], [580, 81], [580, 86], [580, 92], [580, 94]], shape: [[0.04, 0.34], [0.46, 0.3], [0.9, 0.32], [0.78, 0.72], [0.3, 0.74], [0.1, 0.58]] },
  { ring: 11, name: "Vành 11 · Châu Đại Dương (sương bí ẩn)", region: "Châu Đại Dương", kind: "chau", lo: 0, hi: 0, empty: true, sources: [], mons: [], boss: null, color: "#cfd8d2", grade: "#e8f0ee", gradeAlpha: .34, particle: "suong", decor: [], shape: [[0.1, 0.42], [0.34, 0.24], [0.56, 0.18], [0.72, 0.36], [0.6, 0.64], [0.24, 0.62]] },
];
export const MONSTER_RINGS = 10; // vành có quái; vành 11 trống
export const TOTAL_RINGS = 11;

// Mỗi loài quái một bãi địa hình riêng trong vành (Huy lệnh 22:03 14/12/2026).
// ten = loài, diaHinh = sinh cảnh, mau/mauPhu = nền bãi, hoaVan = họa tiết nền.
export const HABITATS = [
  [ // vành 1 · Châu Á (cấp 1–100)
    { mon:34, ten:"Linh Miêu", diaHinh:"Đồng cỏ hoa", mau:"#82cc4f", mauPhu:"#bde76f", hoaVan:"hoa" },
    { mon:42, ten:"Hươu đốm", diaHinh:"Cỏ ven suối", mau:"#6dbf4f", mauPhu:"#a2e09c", hoaVan:"song" },
    { mon:38, ten:"Kim Tơ Hầu", diaHinh:"Rừng cây quả", mau:"#5bb14e", mauPhu:"#d8cf51", hoaVan:"tan-cay" },
    { mon:12, ten:"Nhím", diaHinh:"Bụi gai khô", mau:"#95bf4d", mauPhu:"#829e3d", hoaVan:"gai" },
    { mon:11, ten:"Heo rừng", diaHinh:"Đất ẩm bùn", mau:"#7caf46", mauPhu:"#767940", hoaVan:"bun" },
    { mon:33, ten:"Hoán hùng", diaHinh:"Hang đá cỏ", mau:"#87ba53", mauPhu:"#96a26d", hoaVan:"da" },
    { mon:9001, ten:"Thỏ Trắng Đồng Cỏ", diaHinh:"Thảm cỏ ngọc", mau:"#90d75f", mauPhu:"#e1f2c5", hoaVan:"hoa" },
    { mon:9002, ten:"Bướm Hoa Phấn", diaHinh:"Vườn hoa phấn", mau:"#beb690", mauPhu:"#e1e38d", hoaVan:"hoa" },
  ],
  [ // vành 2 · Thái Bình Dương (cấp 101–200)
    { mon:9004, ten:"Rùa Đá Suối", diaHinh:"Bãi đá ven suối", mau:"#5096a7", mauPhu:"#94dedd", hoaVan:"song" },
    { mon:17, ten:"Trâu rừng", diaHinh:"Đầm đảo Thái Bình", mau:"#4099a4", mauPhu:"#7fd4d1", hoaVan:"nuoc" },
    { mon:24, ten:"Kim Điêu", diaHinh:"Đảo đá Thái Bình Dương", mau:"#6193ad", mauPhu:"#cacd85", hoaVan:"vach-da" },
    { mon:25, ten:"Thương ưng", diaHinh:"Bờ biển gió Thái Bình", mau:"#579fa4", mauPhu:"#c3e8d6", hoaVan:"gio" },
    { mon:26, ten:"Kền Kền", diaHinh:"Đảo đá khô Thái Bình", mau:"#6e8e9b", mauPhu:"#728a87", hoaVan:"da-kho" },
    { mon:9005, ten:"Hươu Sương Bạc", diaHinh:"Đảo sương bạc", mau:"#71a5bd", mauPhu:"#c3e9ef", hoaVan:"suong" },
    { mon:9018, ten:"Cua Đá Đen", diaHinh:"Bãi cua đá đen", mau:"#2e5072", mauPhu:"#af7e79", hoaVan:"da-bien" },
    { mon:9019, ten:"Rồng Biển Cát", diaHinh:"Bờ cát rồng biển", mau:"#357493", mauPhu:"#d29a83", hoaVan:"cat-den" },
  ],
  [ // vành 3 · Châu Âu (cấp 201–300)
    { mon:5, ten:"Sói xám", diaHinh:"Rừng thông sương", mau:"#549d6f", mauPhu:"#cce8c7", hoaVan:"thong" },
    { mon:6, ten:"Sói đỏ", diaHinh:"Đất đỏ lá khô", mau:"#89894f", mauPhu:"#c37f50", hoaVan:"la-kho" },
    { mon:7, ten:"Sói xanh", diaHinh:"Rừng tre", mau:"#4ca563", mauPhu:"#b7df76", hoaVan:"tre" },
    { mon:36, ten:"Khỉ xám", diaHinh:"Tán rừng đá", mau:"#63a569", mauPhu:"#a4b695", hoaVan:"tan-cay" },
    { mon:37, ten:"Hắc Diệp Hầu", diaHinh:"Rừng lá đen", mau:"#468153", mauPhu:"#4b6040", hoaVan:"la-den" },
    { mon:9006, ten:"Dê Núi Xám", diaHinh:"Vách đá dê núi", mau:"#87a078", mauPhu:"#7e8666", hoaVan:"vach-da" },
    { mon:9007, ten:"Quạ Đá Đen", diaHinh:"Hẻm quạ đá", mau:"#5b7759", mauPhu:"#545f49", hoaVan:"hem-da" },
    { mon:9008, ten:"Gấu Đồi Nâu", diaHinh:"Hang gấu đồi", mau:"#818955", mauPhu:"#747049", hoaVan:"hang" },
  ],
  [ // vành 4 · Đại Tây Dương (cấp 301–400)
    { mon:154, ten:"Lưu Lương", diaHinh:"Trại gỗ đồi", mau:"#6e7e87", mauPhu:"#7a7c6f", hoaVan:"trai-go" },
    { mon:162, ten:"Đoản Kích", diaHinh:"Bãi đá sỏi", mau:"#68849f", mauPhu:"#b9cbc9", hoaVan:"soi" },
    { mon:149, ten:"Trường Thương", diaHinh:"Đường mòn đất cứng", mau:"#75878e", mauPhu:"#818880", hoaVan:"duong-mon" },
    { mon:24, ten:"Kim Điêu", diaHinh:"Đỉnh đá xám", mau:"#6082a7", mauPhu:"#c9cb8c", hoaVan:"vach-da" },
    { mon:26, ten:"Kền Kền", diaHinh:"Hẻm đá khô", mau:"#5f7589", mauPhu:"#657676", hoaVan:"hem-da" },
    { mon:37, ten:"Hắc Diệp Hầu", diaHinh:"Rừng đá", mau:"#477584", mauPhu:"#506f6f", hoaVan:"la-den" },
    { mon:9009, ten:"Rắn Đá Vằn", diaHinh:"Khe đá rắn vằn", mau:"#568184", mauPhu:"#506f65", hoaVan:"doc" },
    { mon:9010, ten:"Dơi Hang Tím", diaHinh:"Hang dơi tím", mau:"#3c528b", mauPhu:"#aab0e5", hoaVan:"hang" },
  ],
  [ // vành 5 · Châu Phi (cấp 401–500)
    { mon:9003, ten:"Cáo Lửa Đồng", diaHinh:"Đồng cỏ cháy nắng", mau:"#dda844", mauPhu:"#d77f50", hoaVan:"la-kho" },
    { mon:148, ten:"Báo đốm", diaHinh:"Rừng đầm", mau:"#849a4f", mauPhu:"#736a44", hoaVan:"dom" },
    { mon:536, ten:"Tật Vũ", diaHinh:"Cát gió", mau:"#ddaf57", mauPhu:"#fae8ad", hoaVan:"cat-gio" },
    { mon:535, ten:"Tật Phong", diaHinh:"Cồn cát", mau:"#d9a044", mauPhu:"#f5d98a", hoaVan:"con-cat" },
    { mon:601, ten:"Sãn Vũ", diaHinh:"Rừng khô", mau:"#be9a4f", mauPhu:"#9c864e", hoaVan:"rung-kho" },
    { mon:600, ten:"Giáng Chùy", diaHinh:"Mỏ đá đỏ", mau:"#b97d43", mauPhu:"#e6b976", hoaVan:"mo-da" },
    { mon:9012, ten:"Bọ Cạp Cát Vàng", diaHinh:"Cồn cát bọ cạp", mau:"#e1ba55", mauPhu:"#b29244", hoaVan:"con-cat" },
    { mon:9013, ten:"Lạc Đà Lửa", diaHinh:"Đường cát lửa", mau:"#d98f44", mauPhu:"#b26a44", hoaVan:"cat-gio" },
  ],
  [ // vành 6 · Ấn Độ Dương (cấp 501–600)
    { mon:561, ten:"Lưu Vân", diaHinh:"Bờ đầm sương", mau:"#429e8a", mauPhu:"#beebdc", hoaVan:"suong" },
    { mon:560, ten:"Lưu Quang", diaHinh:"Bãi sen sáng", mau:"#39a77d", mauPhu:"#d3bdca", hoaVan:"sen" },
    { mon:559, ten:"Thanh Phong", diaHinh:"Rừng ngập nước", mau:"#288a7b", mauPhu:"#85d9b7", hoaVan:"nuoc" },
    { mon:146, ten:"Đoạt Mệnh Liêm", diaHinh:"Đầm lau sậy", mau:"#499e73", mauPhu:"#c9dca4", hoaVan:"lau-say" },
    { mon:147, ten:"Đao khách", diaHinh:"Trại gỗ đầm", mau:"#519679", mauPhu:"#6d7d6b", hoaVan:"trai-go" },
    { mon:155, ten:"Hắc Cân", diaHinh:"Bãi bùn đen", mau:"#37766f", mauPhu:"#46675e", hoaVan:"bun" },
    { mon:156, ten:"Ảnh Côn", diaHinh:"Bụi tre nước", mau:"#319e82", mauPhu:"#b5eb9a", hoaVan:"tre" },
    { mon:9011, ten:"Ếch Độc Đầm Sen", diaHinh:"Đầm sen ếch độc", mau:"#319e71", mauPhu:"#d3bdca", hoaVan:"sen" },
  ],
  [ // vành 7 · Bắc Mỹ (cấp 601–700)
    { mon:588, ten:"Bôn Lôi", diaHinh:"Sườn đá sét", mau:"#66797f", mauPhu:"#c9b8cb", hoaVan:"set" },
    { mon:589, ten:"Ngân Nha", diaHinh:"Hang đá đen", mau:"#4b6458", mauPhu:"#cdccba", hoaVan:"hang" },
    { mon:591, ten:"Độc Bộ", diaHinh:"Đầm độc núi", mau:"#568a59", mauPhu:"#bed36b", hoaVan:"doc" },
    { mon:590, ten:"Đông Bắc hổ", diaHinh:"Rừng núi lạnh", mau:"#538264", mauPhu:"#dddcbc", hoaVan:"thong" },
    { mon:592, ten:"Xích Chưởng", diaHinh:"Đất đỏ núi lửa", mau:"#797050", mauPhu:"#d8904c", hoaVan:"nham" },
    { mon:593, ten:"Tuyết ảnh", diaHinh:"Sườn tuyết đá", mau:"#8ab0a3", mauPhu:"#ece6cb", hoaVan:"tuyet" },
    { mon:157, ten:"Đông Bắc sơn tặc", diaHinh:"Doanh trại rừng Bắc Mỹ", mau:"#799e62", mauPhu:"#8e7443", hoaVan:"doanh-trai" },
    { mon:169, ten:"Sơn tặc", diaHinh:"Trại gỗ Bắc Mỹ", mau:"#5a6e52", mauPhu:"#b49d75", hoaVan:"doanh-trai" },
  ],
  [ // vành 8 · Bắc Băng Dương (cấp 701–800)
    { mon:596, ten:"Hàn Thương", diaHinh:"Đồng tuyết", mau:"#c6e4f3", mauPhu:"#ffffff", hoaVan:"tuyet" },
    { mon:595, ten:"Lạc Quang", diaHinh:"Hồ băng", mau:"#a3d6ee", mauPhu:"#f0fcff", hoaVan:"ho-bang" },
    { mon:594, ten:"Đao Trảm", diaHinh:"Rừng thông tuyết", mau:"#91bed0", mauPhu:"#78978d", hoaVan:"thong-tuyet" },
    { mon:597, ten:"Đoạt Phách", diaHinh:"Hang băng", mau:"#86b8d7", mauPhu:"#eaf8ff", hoaVan:"hang-bang" },
    { mon:707, ten:"Thần Tý", diaHinh:"Đỉnh băng", mau:"#b5def3", mauPhu:"#ffffff", hoaVan:"dinh-bang" },
    { mon:9014, ten:"Cáo Tuyết Trắng", diaHinh:"Đồng tuyết cáo trắng", mau:"#d1eaf5", mauPhu:"#d5edfa", hoaVan:"tuyet" },
    { mon:9015, ten:"Cú Băng Lam", diaHinh:"Rừng thông cú băng", mau:"#7db0d0", mauPhu:"#eaf8ff", hoaVan:"thong-tuyet" },
    { mon:9016, ten:"Gấu Băng Vương", diaHinh:"Hang gấu băng", mau:"#a3d6ee", mauPhu:"#ffffff", hoaVan:"hang-bang" },
  ],
  [ // vành 9 · Nam Mỹ (cấp 801–900)
    { mon:559, ten:"Thanh Phong", diaHinh:"Rừng thông núi", mau:"#3f8956", mauPhu:"#a8d993", hoaVan:"thong" },
    { mon:561, ten:"Lưu Vân", diaHinh:"Bãi mây đá", mau:"#5f9887", mauPhu:"#d7e8cb", hoaVan:"may" },
    { mon:560, ten:"Lưu Quang", diaHinh:"Thung lũng đá sáng", mau:"#719d66", mauPhu:"#e6e793", hoaVan:"da-sang" },
    { mon:538, ten:"Tật Điện", diaHinh:"Đất nứt sét", mau:"#829153", mauPhu:"#e6e77f", hoaVan:"nut-set" },
    { mon:537, ten:"Tật Viêm", diaHinh:"Dung nham", mau:"#6b6e3b", mauPhu:"#e69e43", hoaVan:"nham" },
    { mon:598, ten:"Sương Đao", diaHinh:"Ốc đảo sương", mau:"#8bb466", mauPhu:"#a8e3af", hoaVan:"oc-dao" },
    { mon:599, ten:"Lãnh Cung", diaHinh:"Đá cát lạnh", mau:"#82ab79", mauPhu:"#d1e7c3", hoaVan:"da-cat" },
    { mon:9017, ten:"Sói Băng Xanh", diaHinh:"Sườn Andes tuyết", mau:"#62bcaa", mauPhu:"#5e8d75", hoaVan:"tuyet-da" },
  ],
  [ // vành 10 · Nam Đại Dương (cấp 901–999)
    { mon:704, ten:"Tẩu Thạch", diaHinh:"Bãi đá biển đen", mau:"#3a465f", mauPhu:"#a09f9c", hoaVan:"da-bien" },
    { mon:703, ten:"Phi Sa", diaHinh:"Cát đen gió", mau:"#434b5c", mauPhu:"#c6bd9c", hoaVan:"cat-den" },
    { mon:705, ten:"Sa Đạo", diaHinh:"Cồn cát biển", mau:"#555360", mauPhu:"#d4c494", hoaVan:"con-cat" },
    { mon:706, ten:"Mạc Tặc", diaHinh:"Trại cát đen", mau:"#334055", mauPhu:"#a07574", hoaVan:"trai-cat" },
    { mon:159, ten:"Hoa Bắc sơn tặc", diaHinh:"Bến đá", mau:"#3d536d", mauPhu:"#aad9f1", hoaVan:"ben-da" },
    { mon:149, ten:"Trường Thương", diaHinh:"Đường ven biển", mau:"#5d5c69", mauPhu:"#e0dcb0", hoaVan:"duong-bien" },
    { mon:708, ten:"Lãnh Thương", diaHinh:"Băng biển Nam Đại Dương", mau:"#7697b5", mauPhu:"#88a2b3", hoaVan:"tuyet-da" },
    { mon:9020, ten:"Quỷ Tro Đỏ", diaHinh:"Đồng tro quỷ đỏ", mau:"#3a3b51", mauPhu:"#e98074", hoaVan:"nham" },
  ],
  [], // vành 11 · Châu Đại Dương: trống/sương bí ẩn, chưa có bãi quái
];

// --- Cấp 1-999 + loài quái mới (Huy lệnh 22:31 14/12/2026) ---
// 10 vành quái phủ 1-999 (mỗi vành ~100 cấp), bãi giảm dần 50→5 (255 bãi), mỗi loài một bãi + dải cấp riêng;
// vành 11 Châu Đại Dương + vùng vô tận ngoài biên là sương bí ẩn, không sinh quái thường.
// Loài mới (9001-9020): hình biến thể từ sprite sẵn (goc) + nhuộm màu (tint) +
// kích thước (scale) + hiệu ứng hệ chiêu (heSt); chỉ số/hành vi/đồ rơi riêng.
// hanhVi: toc = tốc chạy, mau = máu, st = sát thương, ne = né, tam = tầm đánh thêm.
export const LEVEL_MAX = 999;
export const BOSS_GAP = 5; // quái thường luôn thấp hơn thủ lĩnh vùng ít nhất 5 cấp; boss = đúng trần vùng
// Điểm về thành Biện Kinh cho menu Sứ giả: khóa cố định "ve-thanh-bien-kinh", ring 0, đáp giữa thành an toàn.
export const CITY_TELEPORT = { id: "ve-thanh-bien-kinh", key: "ve-thanh-bien-kinh", ring: 0,
  region: "Biện Kinh", ten: "Về thành Biện Kinh", x: 15661, y: 9985, bossX: null, bossY: null, city: true };
// Kẹp máu mọi đường spawn/hồi: hp không bao giờ vượt hpMax (thanh máu không tràn >100%).
export function clampHp(m) {
  if (!m) return m;
  m.hpMax = Math.max(1, Math.round(m.hpMax || 1));
  m.hp = Math.max(0, Math.min(m.hpMax, Math.round(m.hp ?? m.hpMax)));
  return m;
}
export const NEW_MONS = [
  { id:9001, ten:"Thỏ Trắng Đồng Cỏ", goc:34, tint:"brightness(1.5) saturate(0.25)", scale:0.85, series:1, chieu:"Nhảy Đá Sau", heSt:"phys", hanhVi:{toc:1.35,mau:0.8,st:0.85,ne:1.3,tam:0}, roi:"thảo dược, da thỏ" },
  { id:9002, ten:"Bướm Hoa Phấn", goc:24, tint:"sepia(1) saturate(3) hue-rotate(290deg) brightness(1.15)", scale:0.7, series:1, chieu:"Phấn Mê", heSt:"poison", hanhVi:{toc:1.2,mau:0.7,st:0.9,ne:1.5,tam:60}, roi:"phấn hoa, cánh bướm" },
  { id:9003, ten:"Cáo Lửa Đồng", goc:5, tint:"sepia(1) saturate(3.5) hue-rotate(-25deg)", scale:1.0, series:3, chieu:"Cắn Lửa", heSt:"fire", hanhVi:{toc:1.25,mau:0.95,st:1.15,ne:1.1,tam:0}, roi:"đuôi cáo lửa" },
  { id:9004, ten:"Rùa Đá Suối", goc:33, tint:"sepia(1) saturate(2) hue-rotate(90deg) brightness(0.9)", scale:1.2, series:2, chieu:"Mai Đá Chắn", heSt:"phys", hanhVi:{toc:0.6,mau:1.8,st:0.9,ne:0.8,tam:0}, roi:"mai rùa đá" },
  { id:9005, ten:"Hươu Sương Bạc", goc:42, tint:"brightness(1.35) saturate(0.4) hue-rotate(160deg)", scale:1.1, series:2, chieu:"Sừng Sương", heSt:"cold", hanhVi:{toc:1.3,mau:1.0,st:1.05,ne:1.35,tam:0}, roi:"sừng bạc, sương ngọc" },
  { id:9006, ten:"Dê Núi Xám", goc:42, tint:"saturate(0.35) brightness(1.05)", scale:1.1, series:4, chieu:"Húc Vách Đá", heSt:"phys", hanhVi:{toc:1.15,mau:1.2,st:1.2,ne:0.95,tam:0}, roi:"sừng dê núi" },
  { id:9007, ten:"Quạ Đá Đen", goc:26, tint:"brightness(0.55) saturate(0.6)", scale:0.9, series:0, chieu:"Mổ Mắt Đá", heSt:"phys", hanhVi:{toc:1.25,mau:0.85,st:1.1,ne:1.4,tam:80}, roi:"lông quạ đen" },
  { id:9008, ten:"Gấu Đồi Nâu", goc:15, tint:"sepia(1) saturate(2.2) hue-rotate(-15deg) brightness(0.85)", scale:1.35, series:4, chieu:"Vả Đồi Đất", heSt:"phys", hanhVi:{toc:0.85,mau:1.7,st:1.35,ne:0.85,tam:0}, roi:"mật gấu, da gấu" },
  { id:9009, ten:"Rắn Đá Vằn", goc:21, tint:"sepia(1) saturate(2.5) hue-rotate(55deg)", scale:1.0, series:1, chieu:"Cắn Độc Vằn", heSt:"poison", hanhVi:{toc:1.1,mau:1.0,st:1.25,ne:1.15,tam:20}, roi:"nanh rắn, mật rắn" },
  { id:9010, ten:"Dơi Hang Tím", goc:27, tint:"sepia(1) saturate(3) hue-rotate(230deg) brightness(0.8)", scale:0.8, series:2, chieu:"Hút Máu Đêm", heSt:"poison", hanhVi:{toc:1.4,mau:0.8,st:1.1,ne:1.45,tam:40}, roi:"cánh dơi tím" },
  { id:9011, ten:"Ếch Độc Đầm Sen", goc:41, tint:"sepia(1) saturate(3.5) hue-rotate(65deg)", scale:0.95, series:1, chieu:"Phun Độc Sen", heSt:"poison", hanhVi:{toc:1.05,mau:1.1,st:1.2,ne:1.1,tam:120}, roi:"da ếch độc, hạt sen" },
  { id:9012, ten:"Bọ Cạp Cát Vàng", goc:558, tint:"sepia(1) saturate(3) hue-rotate(15deg) brightness(1.1)", scale:1.05, series:4, chieu:"Chích Độc Cát", heSt:"poison", hanhVi:{toc:0.95,mau:1.25,st:1.3,ne:1.0,tam:10}, roi:"đuôi bọ cạp vàng" },
  { id:9013, ten:"Lạc Đà Lửa", goc:42, tint:"sepia(1) saturate(3.2) hue-rotate(-30deg)", scale:1.3, series:3, chieu:"Phun Lửa Cát", heSt:"fire", hanhVi:{toc:0.9,mau:1.6,st:1.25,ne:0.85,tam:100}, roi:"bướu lửa, da lạc đà" },
  { id:9014, ten:"Cáo Tuyết Trắng", goc:5, tint:"brightness(1.6) saturate(0.2)", scale:1.0, series:2, chieu:"Cắn Băng Tuyết", heSt:"cold", hanhVi:{toc:1.35,mau:1.0,st:1.2,ne:1.4,tam:0}, roi:"đuôi cáo tuyết" },
  { id:9015, ten:"Cú Băng Lam", goc:24, tint:"sepia(1) saturate(3) hue-rotate(175deg)", scale:0.95, series:2, chieu:"Vuốt Băng Lam", heSt:"cold", hanhVi:{toc:1.3,mau:0.9,st:1.25,ne:1.45,tam:90}, roi:"lông cú băng" },
  { id:9016, ten:"Gấu Băng Vương", goc:15, tint:"brightness(1.45) saturate(0.5) hue-rotate(170deg)", scale:1.55, series:2, chieu:"Vả Băng Vương", heSt:"cold", hanhVi:{toc:0.8,mau:2.0,st:1.5,ne:0.8,tam:0}, roi:"mật gấu băng, vuốt băng" },
  { id:9017, ten:"Sói Băng Xanh", goc:7, tint:"sepia(1) saturate(2.5) hue-rotate(165deg) brightness(1.1)", scale:1.05, series:2, chieu:"Cắn Sói Băng", heSt:"cold", hanhVi:{toc:1.3,mau:1.1,st:1.3,ne:1.2,tam:0}, roi:"nanh sói băng" },
  { id:9018, ten:"Cua Đá Đen", goc:45, tint:"brightness(1.05) saturate(1.5) hue-rotate(-20deg)", scale:1.7, dy:14, series:4, chieu:"Kẹp Đá Đen", heSt:"phys", hanhVi:{toc:0.75,mau:1.8,st:1.4,ne:0.85,tam:0}, roi:"càng cua đá đen" },
  { id:9019, ten:"Rồng Biển Cát", goc:19, tint:"sepia(1) saturate(2.8) hue-rotate(140deg)", scale:1.45, series:3, chieu:"Phun Lửa Biển Cát", heSt:"fire", hanhVi:{toc:1.0,mau:1.9,st:1.55,ne:0.95,tam:140}, roi:"vảy rồng biển, sừng cát" },
  { id:9020, ten:"Quỷ Tro Đỏ", goc:40, tint:"sepia(1) saturate(4) hue-rotate(-35deg) brightness(0.95)", scale:1.3, series:3, chieu:"Tro Đỏ Thiêu Hồn", heSt:"fire", hanhVi:{toc:1.15,mau:1.6,st:1.6,ne:1.1,tam:60}, roi:"tro quỷ đỏ, than hồn" },
];

// --- 255 bãi giảm dần theo diện tích thật châu/dương (Huy chốt 22:53 14/12/2026) ---
// Loài thêm mã 9101 trở đi: hình biến thể từ sprite sẵn của vành + nhuộm màu + kích thước,
// chiêu/hành vi/đồ rơi riêng; mỗi loài một bãi địa hình riêng + dải cấp riêng (4-5 cấp/loài).
const EXTRA_SPECIES_240 = [[["Hổ Vằn Tre", "Rừng tre hổ vằn", "phys", "tre"], ["Gấu Trúc Núi", "Rừng trúc gấu trúc", "phys", "tre"], ["Khỉ Đuôi Dài", "Tán rừng khỉ đuôi dài", "phys", "tan-cay"], ["Nai Sừng Hoa", "Đồng hoa nai sừng", "phys", "hoa"], ["Chồn Hương Rừng", "Bụi hương chồn rừng", "poison", "gai"], ["Cầy Mốc Đêm", "Hang cầy mốc", "phys", "hang"], ["Rắn Lục Tre", "Bụi tre rắn lục", "poison", "tre"], ["Ếch Suối Ngọc", "Suối ngọc ếch xanh", "poison", "song"], ["Cua Đồng Vàng", "Ruộng cua đồng", "phys", "bun"], ["Ốc Núi Đá", "Vách đá ốc núi", "phys", "vach-da"], ["Bướm Phượng Lam", "Vườn hoa bướm phượng", "poison", "hoa"], ["Ong Mật Rừng", "Rừng mật ong rừng", "poison", "tan-cay"], ["Dơi Quả Đêm", "Hang dơi quả", "poison", "hang"], ["Mèo Rừng Đốm", "Rừng đốm mèo rừng", "phys", "dom"], ["Lợn Lòi Bùn", "Đầm bùn lợn lòi", "phys", "bun"], ["Trâu Nước Bạc", "Bãi nước trâu bạc", "phys", "nuoc"]], [["Hải Âu Bão", "Đảo đá hải âu bão", "phys", "gio"], ["Rùa Biển Xanh", "Bãi cát rùa biển", "phys", "cat-den"], ["Cua Ẩn Sĩ", "Bãi vỏ ốc cua ẩn sĩ", "phys", "da-bien"], ["Sao Biển Đỏ", "Rạn sao biển đỏ", "poison", "nuoc"], ["Ốc Xà Cừ", "Rạn ốc xà cừ", "phys", "nuoc"], ["Bạch Tuộc Đá", "Hang đá bạch tuộc", "poison", "hang"], ["Cá Chuồn Bay", "Mặt biển cá chuồn", "phys", "song"], ["Hải Cẩu Đảo", "Bãi đá hải cẩu", "phys", "da-bien"], ["Dơi Đảo Dừa", "Rừng dừa dơi đảo", "poison", "tan-cay"], ["Khỉ Đảo Chuối", "Rừng chuối khỉ đảo", "phys", "tan-cay"], ["Heo Đảo Cát", "Đảo cát heo rừng", "phys", "con-cat"], ["Rắn Biển Vằn", "Rạn rắn biển vằn", "poison", "nuoc"], ["Sứa Phát Sáng", "Vịnh sứa phát sáng", "poison", "dom-dom"], ["Tôm Hùm Đá", "Khe đá tôm hùm", "phys", "da-bien"], ["Cá Ngựa Vàng", "Thảm cỏ biển cá ngựa", "phys", "nuoc"], ["Chim Nhiệt Đới", "Đảo chim nhiệt đới", "phys", "hoa"]], [["Hươu Đỏ Sương", "Đồng sương hươu đỏ", "phys", "suong"], ["Lửng Mật Ong", "Hang lửng mật ong", "phys", "hang"], ["Cáo Đỏ Đồng", "Đồng cỏ cáo đỏ", "phys", "hoa"], ["Thỏ Đồng Lúa Mạch", "Đồng lúa mạch thỏ", "phys", "hoa"], ["Sói Núi Alps", "Sườn núi sói Alps", "cold", "vach-da"], ["Gấu Nâu Rừng Thông", "Rừng thông gấu nâu", "phys", "thong"], ["Linh Miêu Châu Âu", "Rừng đá linh miêu", "phys", "da"], ["Hải Ly Sông", "Bờ sông hải ly", "phys", "song"], ["Nhím Gai Nâu", "Bụi gai nhím nâu", "phys", "gai"], ["Quạ Đen Lâu Đài", "Tháp đá quạ đen", "phys", "hem-da"], ["Cú Rừng Đêm", "Rừng đêm cú rừng", "phys", "la-den"], ["Dê Núi Đá Vôi", "Vách đá vôi dê núi", "phys", "vach-da"], ["Ngựa Hoang Thảo Nguyên", "Thảo nguyên ngựa hoang", "phys", "hoa"], ["Bò Rừng Bison", "Rừng bison châu Âu", "phys", "rung-kho"], ["Chuột Chũi Đất", "Đồng đất chuột chũi", "phys", "bun"], ["Ếch Ao Sen", "Ao sen ếch xanh", "poison", "sen"]], [["Hải Âu Xám", "Vách biển hải âu xám", "phys", "gio"], ["Bạch Tuộc Đại Tây", "Hang bạch tuộc Đại Tây", "poison", "hang"], ["Cua Nhện Biển", "Đáy đá cua nhện", "phys", "da-bien"], ["Hải Cẩu Xám", "Bãi đá hải cẩu xám", "phys", "da-bien"], ["Chim Puffin Mỏ Màu", "Vách puffin mỏ màu", "phys", "vach-da"], ["Rùa Da Biển", "Bãi cát rùa da", "phys", "cat-den"], ["Cá Mập Trắng", "Vịnh cá mập trắng", "phys", "nuoc"], ["Sứa Sư Tử", "Dòng biển sứa sư tử", "poison", "nuoc"], ["Ốc Biển Gai", "Rạn ốc biển gai", "phys", "da-bien"], ["Sao Biển Tím", "Bãi sao biển tím", "poison", "nuoc"], ["Tôm Hùm Đại Tây", "Khe tôm hùm Đại Tây", "phys", "da-bien"], ["Cá Tuyết Bạc", "Dòng lạnh cá tuyết", "cold", "song"], ["Dơi Biển Đêm", "Hang dơi biển", "poison", "hang"], ["Rắn Biển Xanh", "Rạn rắn biển xanh", "poison", "nuoc"], ["Hải Âu Lớn", "Đảo hải âu lớn", "phys", "gio"], ["Cá Chuồn Đại Tây", "Mặt biển cá chuồn Đại Tây", "phys", "song"]], [["Sư Tử Đồng Cỏ", "Đồng cỏ sư tử", "phys", "hoa"], ["Voi Xám Savan", "Savan voi xám", "phys", "rung-kho"], ["Tê Giác Trắng", "Đồng khô tê giác", "phys", "cat-gio"], ["Hà Mã Đầm Lầy", "Đầm hà mã", "phys", "bun"], ["Hươu Cao Cổ", "Rừng keo hươu cao cổ", "phys", "tan-cay"], ["Ngựa Vằn Đen", "Đồng ngựa vằn", "phys", "hoa"], ["Linh Dương Sừng Xoắn", "Đồng linh dương", "phys", "hoa"], ["Báo Gấm Rừng", "Rừng báo gấm", "phys", "dom"], ["Chó Hoang Châu Phi", "Savan chó hoang", "phys", "rung-kho"], ["Linh Cẩu Đốm", "Hang linh cẩu", "phys", "hang"], ["Khỉ Đầu Chó", "Đồi đá khỉ đầu chó", "phys", "da"], ["Đà Điểu Cát", "Cồn cát đà điểu", "phys", "con-cat"], ["Cá Sấu Sông Nil", "Bờ sông cá sấu Nil", "phys", "bun"], ["Rắn Mamba Xanh", "Rừng mamba xanh", "poison", "tan-cay"], ["Bọ Cạp Đen Sa Mạc", "Sa mạc bọ cạp đen", "poison", "con-cat"], ["Kiến Lửa Savan", "Đất kiến lửa savan", "fire", "nut-set"]], [["Hổ Bengal Đầm", "Đầm hổ Bengal", "phys", "lau-say"], ["Voi Ấn Độ", "Rừng voi Ấn Độ", "phys", "tan-cay"], ["Tê Giác Một Sừng", "Đồng cỏ tê giác một sừng", "phys", "hoa"], ["Cá Sấu Nước Mặn", "Cửa biển cá sấu", "phys", "bun"], ["Rùa Biển Ấn Độ", "Bãi rùa biển Ấn Độ", "phys", "cat-den"], ["Cá Mập Hổ", "Rạn cá mập hổ", "phys", "nuoc"], ["Bạch Tuộc Vòng Lam", "Rạn bạch tuộc vòng lam", "poison", "nuoc"], ["Cua Dừa Đảo", "Rừng dừa cua dừa", "phys", "tan-cay"], ["Khỉ Đảo Nhiệt Đới", "Đảo khỉ nhiệt đới", "phys", "tan-cay"], ["Dơi Ăn Quả", "Hang dơi ăn quả", "poison", "hang"], ["Chim Thiên Đường", "Rừng chim thiên đường", "phys", "hoa"], ["Rắn Hổ Mang Chúa", "Rừng hổ mang chúa", "poison", "la-den"], ["Ếch Cây Xanh", "Tán cây ếch xanh", "poison", "tan-cay"], ["Bướm Chúa Lam", "Vườn bướm chúa lam", "poison", "hoa"], ["Cá Ngựa Rạn San Hô", "Rạn san hô cá ngựa", "phys", "nuoc"], ["Sứa Hộp Độc", "Vịnh sứa hộp độc", "poison", "nuoc"]], [["Gấu Xám Grizzly", "Rừng núi gấu grizzly", "phys", "thong"], ["Sói Xám Bắc Mỹ", "Đồng tuyết sói Bắc Mỹ", "cold", "tuyet"], ["Nai Sừng Tấm", "Rừng nai sừng tấm", "phys", "thong"], ["Bò Bison Đồng Cỏ", "Đồng bison Bắc Mỹ", "phys", "hoa"], ["Báo Sư Tử Puma", "Hẻm núi báo puma", "phys", "hem-da"], ["Linh Miêu Canada", "Rừng lạnh linh miêu Canada", "cold", "thong-tuyet"], ["Hải Ly Canada", "Hồ hải ly Canada", "phys", "ho-bang"], ["Chồn Gulo Núi", "Núi đá chồn gulo", "phys", "da"], ["Cáo Đỏ Bắc Mỹ", "Đồng cáo đỏ Bắc Mỹ", "phys", "hoa"], ["Cú Sừng Lớn", "Rừng cú sừng lớn", "phys", "la-den"], ["Đại Bàng Đầu Trắng", "Vách đại bàng đầu trắng", "phys", "vach-da"], ["Rắn Chuông Sa Mạc", "Sa mạc rắn chuông", "poison", "con-cat"], ["Thỏ Tuyết Bắc Mỹ", "Đồng tuyết thỏ tuyết", "cold", "tuyet"], ["Nhím Bắc Mỹ", "Rừng nhím Bắc Mỹ", "phys", "gai"], ["Gấu Mèo Raccoon", "Bờ suối gấu mèo", "phys", "song"], ["Cá Hồi Sông Lạnh", "Sông lạnh cá hồi", "cold", "song"]], [["Gấu Bắc Cực", "Đồng băng gấu Bắc Cực", "cold", "tuyet"], ["Hải Mã Ngà Dài", "Bãi băng hải mã", "cold", "ho-bang"], ["Hải Cẩu Vòng", "Mặt băng hải cẩu vòng", "cold", "ho-bang"], ["Cá Voi Beluga", "Vịnh beluga băng", "cold", "nuoc"], ["Kỳ Lân Biển Narwhal", "Biển băng narwhal", "cold", "nuoc"], ["Cáo Bắc Cực Trắng", "Đồng tuyết cáo Bắc Cực", "cold", "tuyet"], ["Sói Bắc Cực", "Thảo nguyên tuyết sói Bắc Cực", "cold", "tuyet"], ["Cú Tuyết Bắc Cực", "Đồi tuyết cú tuyết", "cold", "tuyet-da"], ["Tuần Lộc Tuyết", "Đồng rêu tuần lộc", "cold", "tuyet"], ["Chim Puffin Băng", "Vách puffin băng", "cold", "vach-da"], ["Cua Tuyết Bắc Băng", "Đáy băng cua tuyết", "cold", "da-bien"], ["Cá Tuyết Bắc Cực", "Dòng băng cá tuyết", "cold", "song"], ["Sứa Băng Bắc Băng", "Vịnh sứa băng", "poison", "nuoc"], ["Bạch Tuộc Bắc Cực", "Hang băng bạch tuộc", "poison", "hang-bang"], ["Hải Âu Băng", "Đảo hải âu băng", "cold", "gio"], ["Chuột Lemming Tuyết", "Hang tuyết lemming", "cold", "hang-bang"]], [["Báo Đốm Jaguar", "Rừng mưa báo jaguar", "phys", "dom"], ["Lười Ba Ngón", "Tán rừng lười ba ngón", "phys", "tan-cay"], ["Khỉ Sóc Rừng Mưa", "Rừng mưa khỉ sóc", "phys", "tan-cay"], ["Vẹt Macaw Đỏ", "Tán vẹt macaw đỏ", "phys", "hoa"], ["Ếch Phi Tiêu Độc", "Thảm lá ếch phi tiêu", "poison", "la-kho"], ["Rắn Anaconda", "Đầm anaconda", "poison", "bun"], ["Cá Piranha Đỏ", "Sông piranha đỏ", "phys", "song"], ["Llama Andes", "Cao nguyên llama Andes", "phys", "da-cat"], ["Alpaca Lông Trắng", "Đồng alpaca lông trắng", "phys", "hoa"], ["Condor Andes", "Đỉnh condor Andes", "phys", "dinh-bang"], ["Tapir Rừng Mưa", "Đầm tapir rừng mưa", "phys", "bun"], ["Thú Ăn Kiến Lớn", "Đồng thú ăn kiến", "phys", "rung-kho"], ["Tatu Giáp Đá", "Đất tatu giáp đá", "phys", "da"], ["Cá Điện Amazon", "Sông điện Amazon", "phys", "song"], ["Bướm Morpho Lam", "Rừng bướm morpho lam", "poison", "hoa"], ["Khỉ Hú Rừng Mưa", "Tán khỉ hú rừng mưa", "phys", "tan-cay"]], [["Chim Cánh Cụt Hoàng Đế", "Đồng băng cánh cụt hoàng đế", "cold", "tuyet"], ["Hải Cẩu Báo", "Bãi băng hải cẩu báo", "cold", "ho-bang"], ["Hải Cẩu Weddell", "Mặt băng Weddell", "cold", "ho-bang"], ["Cá Voi Xanh Nam Cực", "Biển cá voi xanh", "cold", "nuoc"], ["Mực Khổng Lồ", "Vực mực khổng lồ", "poison", "nuoc"], ["Bạch Tuộc Nam Cực", "Hang bạch tuộc Nam Cực", "poison", "hang-bang"], ["Cua Hoàng Đế", "Đáy cua hoàng đế", "cold", "da-bien"], ["Sao Biển Nam Cực", "Bãi sao biển Nam Cực", "poison", "nuoc"], ["Sứa Khổng Lồ", "Dòng sứa khổng lồ", "poison", "nuoc"], ["Hải Âu Nam Cực", "Đảo hải âu Nam Cực", "cold", "gio"], ["Chim Petrel Tuyết", "Vách petrel tuyết", "cold", "vach-da"], ["Cá Băng Nam Cực", "Dòng cá băng Nam Cực", "cold", "song"], ["Rồng Biển Đen", "Bờ đá rồng biển đen", "fire", "da-bien"], ["Quỷ Băng Lam", "Đồng quỷ băng lam", "cold", "tuyet-da"], ["Sói Biển Tro", "Bãi tro sói biển", "fire", "cat-den"], ["Cú Biển Đêm", "Hang cú biển đêm", "poison", "hang"]]];

// Bãi giảm dần: cấp thấp nhiều bãi cho tân thủ chọn, càng cao bãi càng ít để cạnh tranh/tranh giành.
export const HABITAT_COUNTS = [50, 44, 38, 32, 27, 22, 17, 12, 8, 5]; // tổng 255 bãi, vành 11 = 0
const MORE_LOW_RINGS = [[["Sóc Đuôi Vàng", "Tán cây sóc đuôi vàng", "phys", "tan-cay"], ["Chuồn Chuồn Ngọc", "Bờ suối chuồn chuồn ngọc", "phys", "song"], ["Ếch Cây Lá", "Thảm lá ếch cây", "poison", "la-kho"], ["Rùa Suối Đá", "Suối đá rùa suối", "phys", "song"], ["Cá Chép Vàng", "Ao cá chép vàng", "phys", "nuoc"], ["Vịt Trời Đầm", "Đầm vịt trời", "phys", "nuoc"], ["Cò Trắng Đồng", "Đồng cò trắng", "phys", "hoa"], ["Diệc Xám Bờ Sông", "Bờ sông diệc xám", "phys", "song"], ["Chim Sẻ Đồng", "Đồng chim sẻ", "phys", "hoa"], ["Bọ Ngựa Xanh", "Bụi cỏ bọ ngựa", "phys", "gai"], ["Kiến Vàng Rừng", "Đất kiến vàng rừng", "poison", "nut-set"], ["Mối Chúa Đồi", "Đồi mối chúa", "phys", "da"], ["Giun Đất Lớn", "Đất ẩm giun đất lớn", "phys", "bun"], ["Ốc Sên Vườn", "Vườn ốc sên", "phys", "hoa"], ["Dế Mèn Đồng Cỏ", "Đồng cỏ dế mèn", "phys", "hoa"], ["Ve Sầu Rừng", "Rừng ve sầu", "phys", "tan-cay"]], [["Cá Ngừ Đại Dương", "Dòng biển cá ngừ", "phys", "song"], ["Cá Kiếm Biển", "Vịnh cá kiếm biển", "phys", "nuoc"], ["Mực Ống Đảo", "Vịnh mực ống đảo", "poison", "nuoc"], ["Tôm Sú Biển", "Bãi tôm sú biển", "phys", "da-bien"], ["Ghẹ Xanh Đảo", "Bãi ghẹ xanh đảo", "phys", "da-bien"], ["Sò Điệp Vàng", "Rạn sò điệp vàng", "phys", "nuoc"], ["Ngọc Trai Biển", "Rạn ngọc trai biển", "phys", "nuoc"], ["Hải Quỳ Đỏ", "Rạn hải quỳ đỏ", "poison", "nuoc"], ["Cá Hề Rạn", "Rạn cá hề", "phys", "nuoc"], ["Cá Bướm Rạn", "Rạn cá bướm", "phys", "nuoc"], ["Rắn Đảo Cát", "Đảo cát rắn đảo", "poison", "con-cat"], ["Chim Yến Đảo", "Vách chim yến đảo", "phys", "vach-da"]], [["Hươu Sao Đồng", "Đồng hươu sao", "phys", "hoa"], ["Thỏ Rừng Lá Khô", "Rừng lá khô thỏ rừng", "phys", "la-kho"], ["Sóc Đỏ Rừng Thông", "Rừng thông sóc đỏ", "phys", "thong"], ["Chuột Đồng Lúa", "Đồng lúa chuột đồng", "phys", "hoa"], ["Ếch Đồng Cỏ", "Đồng cỏ ếch đồng", "poison", "hoa"], ["Ong Vàng Đồng Hoa", "Đồng hoa ong vàng", "poison", "hoa"], ["Bướm Trắng Đồng", "Đồng bướm trắng", "poison", "hoa"], ["Dơi Chuồng Đá", "Chuồng đá dơi đêm", "poison", "hang"]], [["Cá Thu Đại Tây", "Dòng cá thu Đại Tây", "phys", "song"], ["Mực Đại Tây", "Vịnh mực Đại Tây", "poison", "nuoc"], ["Cua Biển Nâu", "Bãi cua biển nâu", "phys", "da-bien"], ["Hải Quỳ Đại Tây", "Rạn hải quỳ Đại Tây", "poison", "nuoc"]]];
// Thưởng theo vành: bãi vành cao ít nên XP/tiền/đồ rơi/boss giá trị cao hơn hẳn để tranh giành.
export function rewardForRing(r) {
  const k = Math.max(1, Math.min(MONSTER_RINGS, r | 0)) - 1;
  return { xp: 1 + k * .18, gold: 1 + k * .35, drop: .08 + k * .035,
    bossLuot: 1 + Math.floor(k / 3), bossRespawn: 60 + k * 30 };
}
function shiftHex(hex, dh, dl) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  h = ((h + dh) % 360 + 360) % 360; l = Math.max(.08, Math.min(.92, l + dl)); s = Math.min(.42, s * .72);
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = l - c / 2;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}
// Bảng loài -> sprite gốc (goc) theo họ thật; thứ tự = họ cụ thể trước họ chung.
// Đợt4 sửa sai họ: cá heo từng ra heo(11), cá voi ra voi(14), cá ngựa ra hươu(42),
// cá chuồn/cá bướm ra chim(24), sứa sư tử ra báo(3), "trắng" dính substring "rắn" ra rắn(21),
// mực/sứa/bạch tuộc/sao biển/hải quỳ ra nhện(45), ngọc trai/linh cẩu/rồng/quỷ ra linh miêu(34).
// Sprite gốc: 3 báo, 5 sói, 9 hồ ly, 11 heo, 12 nhím, 14 voi, 15 gấu, 17 trâu, 18 cá sấu (thú nước),
// 19 thằn lằn, 21 rắn, 24 chim điêu, 27 dơi, 33 hoán hùng (vỏ/chậm), 34 linh miêu (thú nhỏ),
// 36 khỉ, 40 tuyết quái, 41 cóc, 42 hươu, 45 nhện, 46 rết, 558 bọ cạp (chân khớp).
export function gocTheoTen(ten) {
  const t = ten.toLowerCase();
  const bang = [
    [/^cá |^cá$|hải cẩu|hải sư|hải mã|kỳ lân biển|rái cá|mực|sứa|bạch tuộc/, 18], // thú nước trước mọi họ trên cạn
    [/sao biển|hải quỳ|ngọc trai|(^| )ốc( |$)|(^| )sò( |$)|rùa|tatu|lười|tapir|thú ăn kiến/, 33],
    [/chuồn chuồn|bướm/, 24], [/chim|cú|quạ|hải âu|puffin|petrel|cánh cụt|vịt|cò|diệc|sẻ|yến|vẹt|condor|đại bàng|đà điểu|ngỗng|hạc/, 24],
    [/cua|tôm|ghẹ/, 45], [/bọ cạp/, 558], [/kiến|mối|ong|ve sầu|dế|bọ ngựa|^bọ /, 558], [/nhện/, 45], [/rết/, 46],
    [/ếch|cóc/, 41], [/(^| )rắn( |$)|lươn|giun/, 21], [/dơi/, 27], [/khỉ|vượn/, 36], [/gấu/, 15],
    [/(^| )hổ( |$)|báo|sư tử|puma|jaguar|linh miêu|mèo/, 3], [/sói|chó|linh cẩu/, 5], [/cáo/, 9],
    [/hươu|nai|linh dương|ngựa|llama|alpaca|lạc đà|tuần lộc|dê/, 42],
    [/lợn|heo/, 11], [/trâu|bò|bison/, 17], [/(^| )voi( |$)|tê giác|hà mã/, 14],
    [/thỏ|sóc|chuột|chồn|cầy|lửng|lemming|hải ly/, 34], [/nhím/, 12],
    [/rồng/, 19], [/quỷ/, 40],
  ];
  for (const [re, g] of bang) if (re.test(t)) return g;
  return 34;
}
{
  const TINTS = { phys: "saturate(1.25)", poison: "sepia(1) saturate(3) hue-rotate(65deg)",
    fire: "sepia(1) saturate(3.4) hue-rotate(-28deg)", cold: "sepia(1) saturate(2.6) hue-rotate(168deg) brightness(1.12)" };
  const SKILL = { phys: "Đòn", poison: "Độc", fire: "Hỏa", cold: "Băng" };
  const ARCH = [ // nhanh / trâu / mạnh / né
    { toc: 1.32, mau: .85, st: 1.05, ne: 1.35, tam: 30 }, { toc: .72, mau: 1.85, st: 1.15, ne: .85, tam: 0 },
    { toc: 1.0, mau: 1.25, st: 1.45, ne: 1.0, tam: 60 }, { toc: 1.22, mau: .95, st: 1.2, ne: 1.45, tam: 90 }];

// 11 hình châu/dương sắp theo diện tích thật giảm dần (triệu km², số liệu địa lý phổ thông):
// Thái Bình Dương 165,25 > Đại Tây Dương 106,46 > Ấn Độ Dương 70,56 > Châu Á 44,58 >
// Châu Phi 30,37 > Bắc Mỹ 24,71 > Nam Đại Dương 21,96 > Nam Mỹ 17,84 > Bắc Băng Dương 15,56 >
// Châu Âu 10,18 > Châu Đại Dương 8,53 (nhỏ nhất, vành 11 để sau).
// Chỉ lấy hình dạng (shape) + thứ tự kích thước; tên vành là tên võ hiệp riêng.
const RING_ORDER = [2, 4, 6, 1, 5, 7, 10, 9, 8, 3, 11]; // vành cũ -> vị trí mới
const RING_WUXIA = ["Vạn Kình Hải Vực", "Thương Lan Kiếm Vực", "Nam Minh Hỏa Vực", "Trung Nguyên Long Vực",
  "Xích Diệm Sư Vực", "Bắc Hoang Ưng Vực", "Nam Cực Băng Vực", "Thanh Mang Lâm Vực",
  "Bắc Minh Hàn Vực", "Thiết Kỵ Cổ Vực", "Bồng Lai Tiên Đảo"];
const RING_SHAPE = ["Thái Bình Dương", "Đại Tây Dương", "Ấn Độ Dương", "Châu Á", "Châu Phi",
  "Bắc Mỹ", "Nam Đại Dương", "Nam Mỹ", "Bắc Băng Dương", "Châu Âu", "Châu Đại Dương"];
const RING_AREA = [165.25, 106.46, 70.56, 44.58, 30.37, 24.71, 21.96, 17.84, 15.56, 10.18, 8.53];
{
  const oldR = RINGS.slice(), oldH = HABITATS.slice();
  RING_ORDER.forEach((old, i) => {
    const R = oldR[old - 1];
    RINGS[i] = R; HABITATS[i] = oldH[old - 1];
    R.ring = i + 1; R.region = RING_WUXIA[i]; R.hinhDang = RING_SHAPE[i]; R.dienTichThat = RING_AREA[i];
    if (i < MONSTER_RINGS) { R.lo = i * 100 + 1; R.hi = i === 9 ? 999 : (i + 1) * 100; R.empty = false;
      R.name = `Vành ${i + 1} · ${RING_WUXIA[i]}`; }
    else { R.lo = 0; R.hi = 0; R.empty = true; R.name = `Vành 11 · ${RING_WUXIA[i]} (sương bí ẩn)`; }
  });
}
const MORE2_NEW_RINGS = [[["Cá Mập Đầu Búa", "Vịnh cá mập đầu búa", "phys", "nuoc"], ["Rùa Đồi Mồi", "Bãi rùa đồi mồi", "phys", "cat-den"], ["Hải Sư Đảo", "Bãi đá hải sư đảo", "phys", "da-bien"], ["Chim Cánh Cụt Đảo", "Đảo chim cánh cụt", "cold", "da-bien"], ["Cá Ngừ Vây Vàng", "Dòng cá ngừ vây vàng", "phys", "song"], ["Mực Nang Biển", "Vịnh mực nang biển", "poison", "nuoc"], ["Tôm Hùm Gai", "Khe tôm hùm gai", "phys", "da-bien"], ["Cua Đá San Hô", "Rạn cua đá san hô", "phys", "da-bien"], ["Ốc Anh Vũ", "Rạn ốc anh vũ", "phys", "nuoc"], ["Sao Biển Xanh", "Bãi sao biển xanh", "poison", "nuoc"], ["Hải Quỳ Tím", "Rạn hải quỳ tím", "poison", "nuoc"], ["Cá Bò Hòm", "Rạn cá bò hòm", "poison", "nuoc"], ["Rắn Đảo San Hô", "Đảo san hô rắn đảo", "poison", "con-cat"], ["Dơi Đảo San Hô", "Hang dơi đảo san hô", "poison", "hang"]], [["Cá Voi Lưng Gù", "Vịnh cá voi lưng gù", "phys", "nuoc"], ["Cá Heo Đại Tây", "Dòng cá heo Đại Tây", "phys", "song"], ["Hải Sư Đại Tây", "Bãi hải sư Đại Tây", "phys", "da-bien"], ["Chim Hải Âu Cổ Rụt", "Vách hải âu cổ rụt", "phys", "vach-da"], ["Rùa Biển Đại Tây", "Bãi rùa biển Đại Tây", "phys", "cat-den"], ["Cá Mập Cát", "Vịnh cá mập cát", "phys", "nuoc"], ["Mực Ống Đại Tây", "Vịnh mực ống Đại Tây", "poison", "nuoc"], ["Tôm Hùm Đá Đại Tây", "Khe tôm hùm đá Đại Tây", "phys", "da-bien"], ["Cua Xanh Đại Tây", "Bãi cua xanh Đại Tây", "phys", "da-bien"], ["Sò Biển Đại Tây", "Rạn sò biển Đại Tây", "phys", "nuoc"], ["Ốc Biển Đại Tây", "Rạn ốc biển Đại Tây", "phys", "nuoc"], ["Sao Biển Đại Tây", "Bãi sao biển Đại Tây", "poison", "nuoc"], ["Hải Quỳ Xanh", "Rạn hải quỳ xanh", "poison", "nuoc"], ["Cá Tuyết Đại Tây", "Dòng cá tuyết Đại Tây", "cold", "song"], ["Sứa Đại Tây", "Dòng sứa Đại Tây", "poison", "nuoc"], ["Rắn Biển Đại Tây", "Rạn rắn biển Đại Tây", "poison", "nuoc"]], [["Cá Voi Xanh Ấn", "Vịnh cá voi xanh Ấn", "phys", "nuoc"], ["Cá Heo Ấn Độ", "Dòng cá heo Ấn Độ", "phys", "song"], ["Rùa Biển Ấn", "Bãi rùa biển Ấn", "phys", "cat-den"], ["Cá Mập Voi", "Vịnh cá mập voi", "phys", "nuoc"], ["Mực Nang Ấn", "Vịnh mực nang Ấn", "poison", "nuoc"], ["Tôm Hùm Ấn", "Khe tôm hùm Ấn", "phys", "da-bien"], ["Cua Biển Ấn", "Bãi cua biển Ấn", "phys", "da-bien"], ["Ốc Biển Ấn", "Rạn ốc biển Ấn", "phys", "nuoc"], ["Sao Biển Ấn", "Bãi sao biển Ấn", "poison", "nuoc"], ["Hải Quỳ Ấn", "Rạn hải quỳ Ấn", "poison", "nuoc"], ["Cá Hề Ấn", "Rạn cá hề Ấn", "phys", "nuoc"], ["Rắn Biển Ấn", "Rạn rắn biển Ấn", "poison", "nuoc"], ["Chim Biển Ấn", "Đảo chim biển Ấn", "phys", "gio"], ["Dơi Đảo Ấn", "Hang dơi đảo Ấn", "poison", "hang"]], [], [["Linh Dương Đầu Bò", "Đồng linh dương đầu bò", "phys", "hoa"], ["Hươu Sao Savan", "Savan hươu sao", "phys", "rung-kho"], ["Chim Thư Ký", "Đồng chim thư ký", "phys", "hoa"]]];
  let nextId = 9101;
  HABITAT_COUNTS.forEach((count, ri) => {
    const old = RING_ORDER[ri] - 1;
    const list = [...(EXTRA_SPECIES_240[old] || []), ...(MORE_LOW_RINGS[old] || []),
      ...(MORE2_NEW_RINGS[ri] || [])].slice(0, Math.max(0, count - 8));
    const R = RINGS[ri], base = HABITATS[ri].slice();
    if (count < 8) { // vành cao ít bãi: giữ 5 bãi gồm bãi thủ lĩnh
      const bossHab = base.find((h) => h.mon === R.boss), keep = base.slice(0, count - 1);
      if (bossHab && !keep.includes(bossHab)) keep.push(bossHab);
      HABITATS[ri].length = 0; HABITATS[ri].push(...keep.slice(0, count));
      R.mons = HABITATS[ri].map((h) => h.mon);
    }
    list.forEach(([ten, diaHinh, heSt, hoaVan], j) => {
      const b = base[j % base.length];
      const nm0 = NEW_MONS.find((m) => m.id === b.mon);
      const id = nextId++;
      // thú biển sâu (bạch tuộc/sứa) không mang họa tiết hang/sương cạn: nền nước khớp loài
      const hoaVan2 = /bạch tuộc|sứa/i.test(ten) ? "nuoc" : hoaVan;
      HABITATS[ri].push({ mon: id, ten, diaHinh, mau: shiftHex(R.color, ((j % 5) - 2) * 5, ((j % 3) - 1) * .03),
        mauPhu: shiftHex(b.mauPhu, ((j % 4) - 1.5) * 6, .02), hoaVan: hoaVan2 });
      R.mons.push(id);
      NEW_MONS.push({ id, ten, goc: gocTheoTen(ten),
        // dot35 chuan hoa theo ho (do .spr that): sprite goc nho/thua/toi, scale ngau nhien
        // lam ong/khi/chuon thanh vet; cua 2.2+brightness1.35, ong/kien 1.5, khi 1.5,
        // chuon/buom/chim nho 1.15, rua/oc/so 1.7, dy keo than bay/thap ve gan chan.
        tint: /cua|tôm|ghẹ/.test(ten.toLowerCase()) ? "sepia(1) saturate(1.9) hue-rotate(8deg) brightness(1.3)" // dot38 ha bet vang, anhLoc ve 2 luot day alpha
          : /ong|kiến|ve sầu|dế|bọ ngựa|mối/.test(ten.toLowerCase()) ? "sepia(1) saturate(2.4) hue-rotate(18deg) brightness(1.3)"
          : /khỉ/.test(ten.toLowerCase()) ? "saturate(1.35) brightness(1.25)"
          : /rùa|ốc|sò/.test(ten.toLowerCase()) ? "sepia(1) saturate(1.8) hue-rotate(70deg) brightness(1.05)"
          : TINTS[heSt] + ` hue-rotate(${Math.round(((j * 17 + ri * 29) % 70 - 35) / 12) * 12}deg)`, // dot35 luong tu hue 12deg: it bien the tint/atlas (FPS)
        scale: /cua|tôm|ghẹ/.test(ten.toLowerCase()) ? 1.7
          : /ong|kiến|ve sầu|dế|bọ ngựa|mối|khỉ/.test(ten.toLowerCase()) ? 1.5
          : /rùa|ốc|sò/.test(ten.toLowerCase()) ? 1.7
          : /chuồn|bướm/.test(ten.toLowerCase()) ? 1.15
          : /chim|cò|diệc/.test(ten.toLowerCase()) ? .95 + ((j * 37 + ri * 13) % 20) / 100
          : /hươu|nai|linh dương/.test(ten) ? .95 + ((j * 37 + ri * 13) % 20) / 100
          : .9 + ((j * 37 + ri * 13) % 40) / 100,
        dy: /chuồn|bướm/.test(ten.toLowerCase()) ? 55 : /rùa|ốc|sò/.test(ten.toLowerCase()) ? -10 : /cua|tôm|ghẹ/.test(ten.toLowerCase()) ? 14 : 0, // dot38 day than cua ve tam bong
        series: { phys: 0, poison: 1, cold: 2, fire: 3 }[heSt],
        chieu: `${SKILL[heSt]} ${diaHinh.split(" ").slice(-2).join(" ")}`, heSt,
        hanhVi: { ...ARCH[(j + ri) % 4] }, roi: `nguyên liệu ${diaHinh.toLowerCase()}` });
    });
  });
}
// Mau bai goc cung ha bao hoa nhu mau bai them: nen tu nhien, khong cau vong debug.
for (const list of HABITATS) for (const h of list) { h.mau = shiftHex(h.mau, 0, 0); h.mauPhu = shiftHex(h.mauPhu, 0, 0); }
// --- Hai hoa tung vanh (dot5, xem anh full tung vanh truoc khi sua) ---
// Bang mau sau/sang rieng tung vanh: bien sau teal, Dai Tay slate, An Do turquoise am,
// Chau A xanh ruong, Chau Phi savan vang, Bac My thong-tuyet, Nam Duong bang lam,
// Nam My rung mua, Bac Bang trang-lam, Chau Au dong on doi. Tron mau bai ve bang mau
// vanh de chuyen tiep mem, giu bien thien tung bai (khong phang mot mau, khong cau vong).
export const RING_PALETTE = [
  ["#1d5f7a", "#7fc7b8"], ["#274b73", "#8fb6c9"], ["#2a8a7f", "#cfe0a8"],
  ["#466f36", "#8fb45c"], ["#9a6b32", "#dcb96e"], ["#3d6b4f", "#bccfa2"],
  ["#5a7a9a", "#dfeaf2"], ["#2a6b3a", "#7cb468"], ["#7aa8c8", "#f4fafe"],
  ["#5a7a4a", "#ccd69c"], ["#6fae9c", "#f2f8ee"],
];
const _hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const _rgbHex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const _blendHex = (a, b, t) => { const A = _hexRgb(a), B = _hexRgb(b);
  return _rgbHex(A.map((v, i) => v + (B[i] - v) * t)); };
HABITATS.forEach((list, ri) => {
  const [deep, light] = RING_PALETTE[ri], ocean = RINGS[ri].kind === "duong";
  list.forEach((h, j) => {
    h.mau = _blendHex(h.mau, deep, .42 + (j % 4) * .05);
    h.mauPhu = _blendHex(h.mauPhu, light, .44 + (j % 3) * .05); // dot6 palette hài hòa: màu phụ kéo về tông vành mạnh hơn, hết mint/cyan phẳng lệch tông
    // hoa van dat lien giua dai duong lam nen sai sinh canh (anh vanh 1-3): doi ve song/nuoc/da bien
    if (ocean && ["hoa", "tan-cay", "gai", "tre", "la-kho", "rung-kho", "dom"].includes(h.hoaVan))
      h.hoaVan = ["nuoc", "song", "da-bien", "gio"][j % 4];
    if (!ocean && ri !== 3 && ["nuoc"].includes(h.hoaVan) && j % 2) h.hoaVan = "song";
  });
});
export const NEW_MON_BY_ID = Object.fromEntries(NEW_MONS.map((m) => [m.id, m]));
// Dải cấp riêng của loài thứ idx trong vành (chia đều dải vành, không chồng lấn)
export function speciesBand(ring, idx, count) {
  if (!Number.isFinite(ring) || ring < 1 || ring > MONSTER_RINGS) return null;
  const R = RINGS[ring - 1], n = count > 0 ? count : HABITATS[ring - 1].length, span = R.hi - R.lo + 1;
  idx = Math.max(0, Math.min(n - 1, idx | 0));
  const lo = R.lo + Math.floor(span * idx / n), hi = R.lo + Math.floor(span * (idx + 1) / n) - 1;
  return { lo, hi: Math.max(lo, hi) };
}
export function ringOfLevel(lvl) {
  const L = Math.max(1, Math.min(LEVEL_MAX, Number.isFinite(+lvl) ? (+lvl | 0) : 1));
  return RINGS.slice(0, MONSTER_RINGS).find((R) => L <= R.hi).ring;
}
// Vùng vô tận ngoài biên thuộc vành 11 sương bí ẩn: không sinh quái, không cấp quái.
// frontierLevel giữ để tương thích QA cũ nhưng luôn trả 0 (không có quái vô tận).
export function frontierDepth(nav, x, y) {
  const dx = Math.max(nav.ox - x, x - (nav.ox + nav.w), 0) / FRONTIER.w;
  const dy = Math.max(nav.oy - y, y - (nav.oy + nav.h), 0) / FRONTIER.h;
  return Math.hypot(dx, dy);
}
export function frontierLevel(depth, jitter = 0) {
  const d = Math.max(0, depth || 0);
  return 0; // vành 11 trống: không quái thường/boss ở vùng vô tận
}
// Ngoại suy chỉ số quái cấp >200 từ bảng gốc cấp 200 (đồng bộ client/server):
// máu tăng nhanh hơn sát thương, chính xác/né tăng tuyến tính chậm.
export function statScale(lvl) {
  const L = Math.max(1, Math.min(LEVEL_MAX, lvl | 0));
  if (L <= 200) return { hp: 1, dmg: 1, ar: 1, def: 1, exp: 1 };
  const t = L / 200;
  return { hp: Math.pow(t, 1.35), dmg: Math.pow(t, 1.15), ar: 1 + (t - 1) * 0.55, def: 1 + (t - 1) * 0.5, exp: Math.pow(t, 2.1) };
}
// XP cần lên cấp: bảng gốc tới 200; trên 200 kéo dài theo lũy thừa, không phẳng 2 tỷ.
export function needExp(lvl, table) {
  const L = Math.max(1, lvl | 0);
  if (L > LEVEL_MAX) return Infinity;
  if (L <= 200) return (table && table[L - 1]) || Infinity;
  return Math.round(2e9 * Math.pow(L / 200, 1.8));
}
// XP một con quái vành Biện Kinh theo cấp con quái: nhịp ~60 con/cấp đầu,
// ~2.400 con/cấp cuối (boss x20) — tính từ đường cong needExp, không phụ thuộc bảng bãi nguồn.
export function bk8Exp(lvl, boss, table) {
  const L = Math.max(1, Math.min(LEVEL_MAX, lvl | 0));
  const kills = Math.round(60 + 2340 * Math.pow((L - 1) / (LEVEL_MAX - 1), 1.5)); // 60 con/cấp đầu -> 2.400 con/cấp 999
  const rw = rewardForRing(ringOfLevel(L));
  return Math.max(1, Math.round(needExp(L, table) / kills * rw.xp * (boss ? 20 * rw.bossLuot : 1)));
}

export const HABITAT_COUNT = HABITATS.reduce((a, r) => a + r.length, 0);

// --- Mở rộng đất vật lý + vùng vô tận (Huy lệnh 22:12-22:15 14/12/2026) ---
// Thành/khu an toàn/NPC/cổng giữ nguyên tọa độ; đất mới bao quanh map gốc.
// Chuẩn tối thiểu: mỗi bãi loài >= diện tích thành (34.185 ô khu an toàn).
export const CITY_CELLS = 34185;
export const BK8_EXPAND = { mxW: 1447, mxE: 385, myN: 732, myS: 2236 }; // ô mở đất quanh map gốc; thành ở vị trí châu Á trên bản đồ thế giới
export const FRONTIER = { w: 768, h: 384 }; // chunk đất vô tận ngoài biên đất vật lý

export function hash2(x, y, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function valueNoise(x, y, scale, seed) {
  const gx = Math.floor(x / scale), gy = Math.floor(y / scale);
  let fx = x / scale - gx, fy = y / scale - gy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(gx, gy, seed), b = hash2(gx + 1, gy, seed), c = hash2(gx, gy + 1, seed), d = hash2(gx + 1, gy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const STRANGE = [ // dot6: cảnh lạ Bồng Lai cùng họ sương ngọc/trân châu/vàng nhạt, không mảng tro/tím phẳng
  { ten: "Sương trắng vô tận", mau: "#a8c8bc", mauPhu: "#f6fbf4", hoaVan: "suong" },
  { ten: "Đá bay lặng", mau: "#7d948c", mauPhu: "#d8e8dc", hoaVan: "da-sang" },
  { ten: "Hồ gương ngọc", mau: "#4a7a86", mauPhu: "#bfe4e2", hoaVan: "nuoc" },
  { ten: "Rừng phát sáng", mau: "#3d6b54", mauPhu: "#c4e8b4", hoaVan: "dom-dom" },
  { ten: "Đồng sương hồng", mau: "#8a7a6e", mauPhu: "#f0d8c0", hoaVan: "suong" },
  { ten: "Bãi cát hát", mau: "#a8905e", mauPhu: "#f2e2b0", hoaVan: "cat-gio" },
];
const _chunkCache = new Map();
export function frontierChunk(cx, cy) {
  const key = cx + "_" + cy;
  let c = _chunkCache.get(key);
  if (c) return c;
  const strange = STRANGE[Math.floor(hash2(cx, cy, 803) * STRANGE.length) % STRANGE.length];
  const blobs = [];
  for (let i = 0; i < 4; i++) blobs.push({
    x: (cx + .12 + hash2(cx, cy, 810 + i) * .76) * FRONTIER.w,
    y: (cy + .12 + hash2(cx, cy, 820 + i) * .76) * FRONTIER.h,
    r: 42 + hash2(cx, cy, 830 + i) * 82,
    kind: 1 + (Math.floor(hash2(cx, cy, 840 + i) * 3) % 3),
  });
  const poiTypes = ["viewpoint", "landmark", "secret"]; // vành 11: chỉ điểm sương khám phá, không đấu trường/rương quái
  const pt = poiTypes[Math.floor(hash2(cx, cy, 850) * poiTypes.length) % poiTypes.length];
  const px = (cx + .22 + hash2(cx, cy, 851) * .56) * FRONTIER.w;
  const py = (cy + .22 + hash2(cx, cy, 852) * .56) * FRONTIER.h;
  const poiTen = { secret: "Bí mật", chest: "Rương", viewpoint: "Điểm ngắm", landmark: "Điểm nhấn", arena: "Đấu trường" }[pt];
  c = { cx, cy, habitat: -1, mon: null, ten: "Bồng Lai Tiên Đảo", diaHinh: strange.ten,
    mau: strange.mau, mauPhu: strange.mauPhu, hoaVan: strange.hoaVan,
    strange: true, empty: true, blobs, poi: { type: pt, x: px, y: py, ten: `${poiTen} ${strange.ten} · Bồng Lai Tiên Đảo (vành 11)`, diaHinh: "Bồng Lai Tiên Đảo", habitat: -1, ring: 11, frontier: true, chunk: key } };
  if (_chunkCache.size > 900) { let d = 100; for (const k of _chunkCache.keys()) { _chunkCache.delete(k); if (--d <= 0) break; } }
  _chunkCache.set(key, c);
  return c;
}
export function frontierAt(x, y) { return frontierChunk(Math.floor(x / FRONTIER.w), Math.floor(y / FRONTIER.h)); }
// Khoảng cách tới đường mòn vô tận: lưới đường uốn sin LIÊN TỤC qua biên chunk
// (đợt4: công thức cũ lấy tâm chunk chứa điểm nên đường nhảy 768 ở ranh chunk = tường vô hình seam).
export function trailDistFrontier(x, y) {
  const sinT = Math.sin(y / FRONTIER.h * 1.7) * 90;
  const dx = Math.abs(x - (Math.round((x - sinT) / FRONTIER.w) * FRONTIER.w + sinT));
  const cosT = Math.cos(x / FRONTIER.w * 1.3) * 42;
  const dy = Math.abs((y - (Math.round((y - cosT) / FRONTIER.h) * FRONTIER.h + cosT)) * 2);
  return Math.min(dx, dy);
}
export function frontierWalkable(x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const c = frontierAt(x, y);
  if (trailDistFrontier(x, y) < 58) return true;
  if (Math.hypot(x - c.poi.x, (y - c.poi.y) * 2) < 110) return true;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
    for (const b of frontierChunk(c.cx + dx, c.cy + dy).blobs)
      if (((x - b.x) / b.r) ** 2 + (((y - b.y) * 2) / b.r) ** 2 < 1) return false;
  return true;
}

// Bake bãi sinh cảnh: cụm đất liên thông nguyên vẹn gán cho loài, cân diện tích + hướng góc.
// Đất mở rộng: sửa cân bằng tới khi bãi nhỏ nhất >= diện tích thành; mỗi bãi có POI + đường mòn thật.
export function bakeHabitats(nav) {
  const gw = nav.gw, gh = nav.gh, n = gw * gh, ox = nav.ox || 0, oy = nav.oy || 0;
  const habitat = new Int16Array(n).fill(-1);
  let sx = 0, sy = 0, sn = 0;
  for (let i = 0; i < n; i++) if (nav.walk[i] && nav.ring[i] === 0) { sx += i % gw; sy += (i / gw) | 0; sn++; }
  const cx = sn ? sx / sn : gw / 2, cy = sn ? sy / sn : gh / 2;
  const counts = [], centers = [], seeds = [], meta = [], cellsByHab = [];
  HABITATS.forEach((list, ri) => list.forEach((h, j) => { meta.push({ ...h, ring: ri + 1, idx: j, global: meta.length }); counts.push(0); centers.push([0, 0]); seeds.push(0); cellsByHab.push([]); }));
  const seenStamp = new Int32Array(n), queue = new Int32Array(n);
  let stamp = 0, base = 0;
  for (let r = 1; r <= MONSTER_RINGS; r++) {
    const k = HABITATS[r - 1].length, chunks = [];
    stamp++;
    for (const s0 of nav.cells[r]) {
      if (seenStamp[s0] === stamp) continue;
      let head = 0, tail = 0; queue[tail++] = s0; seenStamp[s0] = stamp;
      while (head < tail) {
        const i = queue[head++], x = i % gw;
        if (x > 0) { const j = i - 1; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
        if (x + 1 < gw) { const j = i + 1; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
        if (i >= gw) { const j = i - gw; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
        if (i + gw < n) { const j = i + gw; if (seenStamp[j] !== stamp && nav.walk[j] && nav.ring[j] === r) { seenStamp[j] = stamp; queue[tail++] = j; } }
      }
      const comp = queue.slice(0, tail);
      // Khoi khong gian 40x80 o (~960x960): bai la mien lien mach, khong cat BFS lam tron loai cuc bo.
      // Khoi huu co (dot5): luoi khoi xoay theo vanh + domain-warp noise -> ranh bai uon
      // tu nhien, het dai chu nhat thang hang trong anh full tung vanh.
      const khoi = new Map(), rotA = r * .37, cosA = Math.cos(rotA), sinA = Math.sin(rotA);
      for (const i of comp) { const x = i % gw, y = (i / gw) | 0;
        const wx = x + (valueNoise(x, y, 110, 310 + r) - .5) * 44;
        const wy = y + (valueNoise(x, y, 110, 410 + r) - .5) * 88;
        const rx = wx * cosA - wy * 2 * sinA, ry = (wx * sinA + wy * 2 * cosA) / 2;
        const key = Math.floor(rx / 34) + ":" + Math.floor(ry / 68);
        let a = khoi.get(key); if (!a) khoi.set(key, a = []); a.push(i); }
      for (const cells of khoi.values()) {
        if (!cells.length) continue;
        let mx = 0, my = 0;
        for (const i of cells) { mx += i % gw; my += (i / gw) | 0; }
        mx /= cells.length; my /= cells.length;
        chunks.push({ cells, size: cells.length, mx, my,
          angle: Math.atan2((my - cy) * 2, mx - cx), owner: -1 });
      }
    }
    const total = chunks.reduce((a, c) => a + c.size, 0), target = total / k;
    const area = new Float64Array(k);
    // Gan khoi ve hat giong xa nhau nhat (farthest-point) + can bang dien tich:
    // bai gon huu co quanh tam rieng, khong con dai nem theo goc keo dai het vanh.
    const seedsC = [];
    { let first = chunks[0], bd = Infinity;
      for (const c of chunks) { const d = Math.hypot(c.mx - cx, (c.my - cy) * 2); if (d < bd) { bd = d; first = c; } }
      seedsC.push(first);
      const minD = new Float64Array(chunks.length).fill(Infinity);
      while (seedsC.length < Math.min(k, chunks.length)) {
        const sc = seedsC[seedsC.length - 1]; let bi = -1, bv = -1;
        for (let i = 0; i < chunks.length; i++) { const c = chunks[i];
          const d = Math.hypot(c.mx - sc.mx, (c.my - sc.my) * 2);
          if (d < minD[i]) minD[i] = d;
          if (minD[i] > bv) { bv = minD[i]; bi = i; } }
        if (bi < 0) break; seedsC.push(chunks[bi]);
      } }
    const order = chunks.map((c, i) => { let md = Infinity;
      for (const sc of seedsC) md = Math.min(md, Math.hypot(c.mx - sc.mx, (c.my - sc.my) * 2));
      return [md, i]; }).sort((a, b) => a[0] - b[0]);
    for (const [, ci] of order) { const c = chunks[ci]; let bo = 0, bs = Infinity;
      for (let o = 0; o < seedsC.length; o++) { const sc = seedsC[o];
        const score = Math.hypot(c.mx - sc.mx, (c.my - sc.my) * 2) * (.62 + .76 * area[o] / target)
          + (valueNoise(c.mx, c.my, 160, 510 + r * 7 + o) - .5) * 90;
        if (score < bs) { bs = score; bo = o; } }
      c.owner = bo; area[bo] += c.size; }
    // bảo đảm chuẩn thành: chuyển cụm từ bãi lớn sang bãi dưới chuẩn (giữ bãi cho >= chuẩn)
    if (nav.expanded) for (let guard = 0; guard < 400; guard++) {
      let mn = 0, mx = 0;
      for (let j = 1; j < k; j++) { if (area[j] < area[mn]) mn = j; if (area[j] > area[mx]) mx = j; }
      if (area[mn] >= CITY_CELLS || mn === mx) break;
      const cand = chunks.filter((c) => c.owner === mx && area[mx] - c.size >= CITY_CELLS)
        .sort((a, b) => Math.abs(area[mn] + a.size - target) - Math.abs(area[mn] + b.size - target))[0];
      if (!cand) break;
      area[mx] -= cand.size; area[mn] += cand.size; cand.owner = mn;
    }
    for (const c of chunks) { const h = base + c.owner;
      for (const i of c.cells) { habitat[i] = h; cellsByHab[h].push(i);
        centers[h][0] += ox + ((i % gw) + .5) * nav.cw; centers[h][1] += oy + (((i / gw) | 0) + .5) * nav.ch; }
      counts[h] += c.size; if (!seeds[h] && c.cells.length) seeds[h] = c.cells[0]; }
    base += k;
  }
  const medoid = centers.map((c, h) => counts[h] ? [c[0] / counts[h], c[1] / counts[h], Infinity, 0, 0] : [0, 0, Infinity, 0, 0]);
  for (let h = 0; h < meta.length; h++) for (const i of cellsByHab[h]) {
    const x = ox + ((i % gw) + .5) * nav.cw, y = oy + (((i / gw) | 0) + .5) * nav.ch;
    const d = Math.hypot(x - medoid[h][0], (y - medoid[h][1]) * 2);
    if (d < medoid[h][2]) medoid[h] = [medoid[h][0], medoid[h][1], d, x, y]; }
  medoid.forEach((m, h) => { centers[h] = [m[3] || m[0], m[4] || m[1]]; meta[h].area = counts[h]; });
  // Dải cấp hẹp từng bãi (đợt4): bãi xếp hạng theo khoảng cách geodesic tâm bãi tới thành,
  // tâm dải tăng dần theo khoảng cách, pha dần từ cấp-theo-khoảng-cách (gần cổng thấp)
  // sang dải cấp của vùng (xa thành đúng vùng); bề rộng dải 6-16 cấp, trần dải <= boss - BOSS_GAP.
  for (let r = 1; r <= MONSTER_RINGS; r++) {
    const R = RINGS[r - 1], list = meta.filter((H) => H.ring === r);
    for (const H of list) { const c = centers[H.global]; H.capCenter = capCapGanThanh(nav, c[0], c[1]); }
    list.sort((a, b) => a.capCenter - b.capCenter || a.global - b.global);
    const hiEff = R.hi - BOSS_GAP, n = list.length;
    const W = Math.max(6, Math.min(16, Math.round((hiEff - R.lo) / Math.max(1, n - 1) * 1.8)));
    let prev = 1;
    list.forEach((H, k) => {
      H.distRank = k;
      const ringCenter = n > 1 ? R.lo + (hiEff - R.lo) * k / (n - 1) : hiEff;
      const t = Math.max(0, Math.min(1, (H.capCenter - 60) / 200)), w = t * t * (3 - 2 * t);
      let eff = H.capCenter + (ringCenter - H.capCenter) * w;
      eff = Math.max(prev, Math.min(hiEff, Math.max(1, eff))); prev = eff;
      H.levelCenter = Math.round(eff);
      H.levelHi = Math.min(hiEff, Math.max(1, Math.round(eff + W / 2)));
      H.levelLo = Math.max(1, Math.min(H.levelHi, H.levelHi - W));
    });
  }
  const boundary = [];
  for (let h = 0; h < meta.length; h++) for (const i of cellsByHab[h]) { const x = i % gw;
    if ((x + 1 < gw && habitat[i + 1] >= 0 && habitat[i + 1] !== h) || (i + gw < n && habitat[i + gw] >= 0 && habitat[i + gw] !== h)) boundary.push(i); }
  // POI khám phá từng bãi + đường mòn BFS trong đúng bãi
  const poi = [], poiGrid = new Map(), trailMask = new Uint8Array(n), parent = new Int32Array(n), pStamp = new Int32Array(n);
  let pGen = 0;
  const cellXY = (i) => [ox + ((i % gw) + .5) * nav.cw, oy + (((i / gw) | 0) + .5) * nav.ch];
  for (const H of meta) {
    const cells = cellsByHab[H.global];
    if (!cells.length) { H.poi = []; continue; }
    // mảnh liên thông lớn nhất của bãi
    pGen++; let bestComp = null;
    for (const s0 of cells) {
      if (pStamp[s0] === pGen) continue;
      let head = 0, tail = 0; queue[tail++] = s0; pStamp[s0] = pGen;
      while (head < tail) { const i = queue[head++], x = i % gw;
        if (x > 0 && pStamp[i - 1] !== pGen && habitat[i - 1] === H.global) { pStamp[i - 1] = pGen; queue[tail++] = i - 1; }
        if (x + 1 < gw && pStamp[i + 1] !== pGen && habitat[i + 1] === H.global) { pStamp[i + 1] = pGen; queue[tail++] = i + 1; }
        if (i >= gw && pStamp[i - gw] !== pGen && habitat[i - gw] === H.global) { pStamp[i - gw] = pGen; queue[tail++] = i - gw; }
        if (i + gw < n && pStamp[i + gw] !== pGen && habitat[i + gw] === H.global) { pStamp[i + gw] = pGen; queue[tail++] = i + gw; } }
      if (!bestComp || tail > bestComp.length) bestComp = queue.slice(0, tail);
    }
    const comp = bestComp && bestComp.length ? bestComp : Int32Array.from(cells); H.mainCells = comp;
    const stride = Math.max(1, Math.floor(comp.length / 1400)), cand = [];
    for (let s = 0; s < comp.length; s += stride) {
      const i = comp[s], x = i % gw, y = (i / gw) | 0; let same = 0, tot = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
        tot++; if (habitat[Y * gw + X] === H.global) same++;
      }
      const [px, py] = cellXY(i);
      cand.push({ i, x: px, y: py, density: same / tot });
    }
    const [mx, my] = centers[H.global];
    const dTo = (c, x, y) => Math.hypot(c.x - x, (c.y - y) * 2);
    const chosen = [];
    // POI phải nằm sâu trong đúng bãi (density = tỉ lệ ô cùng bãi quanh điểm): nhãn/cảnh khớp địa hình,
    // không đặt POI nước/savan ở ranh bãi khác. Chỉ hạ ngưỡng khi bãi quá hẹp không còn điểm đạt.
    const choose = (scoreFn, minSep, minDen = .68) => {
      for (const den of [minDen, .55, .42]) for (const sep of [minSep, minSep * .65, minSep * .4, 300]) {
        let best = null, bs = -Infinity;
        for (const c of cand) {
          if (c.density < den) continue;
          if (chosen.some((o) => dTo(c, o.x, o.y) < sep)) continue;
          let ganPoi = false;
          for (let gy = -1; gy <= 1 && !ganPoi; gy++) for (let gx = -1; gx <= 1; gx++)
            for (const o of poiGrid.get((Math.floor(c.x / 300) + gx) + ":" + (Math.floor(c.y / 150) + gy)) || [])
              if (Math.hypot(c.x - o.x, (c.y - o.y) * 2) < 300) { ganPoi = true; break; }
          if (ganPoi) continue;
          const s = scoreFn(c); if (s > bs) { bs = s; best = c; }
        }
        if (best) { chosen.push(best); return best; }
      }
      // maximin: xa mọi điểm đã chọn nhất, không bao giờ trùng điểm
      let best = cand[0], bd = -Infinity;
      for (const c of cand) { const d = chosen.length ? Math.min(...chosen.map((o) => dTo(c, o.x, o.y))) : c.density;
        if (d > bd) { bd = d; best = c; } }
      chosen.push(best); return best;
    };
    const arena = choose((c) => c.density * 2600 - dTo(c, mx, my) * .55, 0, .72);
    const landmark = choose((c) => dTo(c, arena.x, arena.y) + c.density * 900, 1500);
    const viewpoint = choose((c) => Math.min(dTo(c, arena.x, arena.y), dTo(c, landmark.x, landmark.y)) + c.density * 900, 1300);
    const chest = choose((c) => Math.min(...chosen.map((o) => dTo(c, o.x, o.y))) + c.density * 1100, 1100);
    const secret = choose((c) => Math.min(...chosen.map((o) => dTo(c, o.x, o.y))) + c.density * 1300, 1100);
    const defs = [
      ["arena", arena, `Đấu trường ${H.ten}`], ["landmark", landmark, `Điểm nhấn ${H.diaHinh}`],
      ["viewpoint", viewpoint, `Điểm ngắm ${H.diaHinh}`], ["chest", chest, `Rương ${H.diaHinh}`],
      ["secret", secret, `Bí mật ${H.diaHinh}`],
    ];
    H.poi = defs.map(([type, c, ten]) => ({ type, habitat: H.global, ring: H.ring, ten, diaHinh: H.diaHinh, x: c.x, y: c.y, cell: c.i, hidden: type === "secret" || type === "chest" }));
    poi.push(...H.poi);
    for (const q of H.poi) { const kk = Math.floor(q.x / 300) + ":" + Math.floor(q.y / 150);
      let a = poiGrid.get(kk); if (!a) poiGrid.set(kk, a = []); a.push(q); }
    // BFS từ đấu trường tới mọi POI, đánh dấu đường mòn
    pGen++; let head = 0, tail = 0; queue[tail++] = arena.i; pStamp[arena.i] = pGen; parent[arena.i] = -1;
    const targets = new Set(H.poi.map((p) => p.cell)); let found = 0;
    while (head < tail && found < targets.size) {
      const i = queue[head++]; if (targets.has(i)) found++;
      const x = i % gw;
      if (x > 0 && pStamp[i - 1] !== pGen && habitat[i - 1] === H.global) { pStamp[i - 1] = pGen; parent[i - 1] = i; queue[tail++] = i - 1; }
      if (x + 1 < gw && pStamp[i + 1] !== pGen && habitat[i + 1] === H.global) { pStamp[i + 1] = pGen; parent[i + 1] = i; queue[tail++] = i + 1; }
      if (i >= gw && pStamp[i - gw] !== pGen && habitat[i - gw] === H.global) { pStamp[i - gw] = pGen; parent[i - gw] = i; queue[tail++] = i - gw; }
      if (i + gw < n && pStamp[i + gw] !== pGen && habitat[i + gw] === H.global) { pStamp[i + gw] = pGen; parent[i + gw] = i; queue[tail++] = i + gw; }
    }
    for (const p of H.poi) {
      if (pStamp[p.cell] !== pGen) { p.trail = false; continue; }
      p.trail = true; let cur = p.cell, guard = 0;
      while (cur >= 0 && guard++ < n) { trailMask[cur] = 1; if (cur === arena.i) break; cur = parent[cur]; }
    }
  }
  const boundaryMask = new Uint8Array(n); for (const i of boundary) boundaryMask[i] = 1;
  // dot33 khong vat can: dia ly phu lan sang o chan (nuoc/tuong) de dung tren vat can van dung bai,
  // khong them o vao pool spawn cellsByHab.
  const habitatGeo = Int16Array.from(habitat); { const q = new Int32Array(n); let hd = 0, tl = 0;
    for (let i = 0; i < n; i++) if (habitatGeo[i] >= 0) q[tl++] = i;
    while (hd < tl) { const i = q[hd++], x = i % gw;
      for (const j of [x > 0 ? i - 1 : -1, x + 1 < gw ? i + 1 : -1, i >= gw ? i - gw : -1, i + gw < n ? i + gw : -1])
        if (j >= 0 && habitatGeo[j] < 0) { habitatGeo[j] = habitatGeo[i]; q[tl++] = j; } } }
  return { habitat, habitatGeo, seeds, counts, centers, boundary, boundaryMask, meta, cellsByHab, poi, trailMask,
    center: [ox + cx * nav.cw, oy + cy * nav.ch] };
}
export function habitatAt(nav, hab, x, y) {
  const i = cellOf(nav, x, y);
  if (i >= 0) return (hab.habitatGeo || hab.habitat)[i];
  return nav.frontier ? frontierAt(x, y).habitat : -1;
}

export const ldist = (ax, ay, bx, by) => Math.hypot(bx - ax, (by - ay) * 2);

export function decodeBits(b64, n) {
  const bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) out[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return out;
}

// Dựng lưới mở rộng: map gốc đặt nguyên tọa độ, đất mới sinh procedural quanh nó.
function expandGrid(jmo, objects = null) {
  const mx = BK8_EXPAND.mxW, my = BK8_EXPAND.myN;
  const gw = jmo.gw + BK8_EXPAND.mxW + BK8_EXPAND.mxE, gh = jmo.gh + BK8_EXPAND.myN + BK8_EXPAND.myS, n = gw * gh;
  const ox = -mx * jmo.cw, oy = -my * jmo.ch;
  const free = new Uint8Array(n), safe = new Uint8Array(n), trail = new Uint8Array(n);
  const newLand = new Uint8Array(n), obstacle = new Uint8Array(n); // 1 rừng, 2 đá, 3 nước
  const obs0 = decodeBits(jmo.obs, jmo.gw * jmo.gh), safe0 = jmo.an ? decodeBits(jmo.an, jmo.gw * jmo.gh) : new Uint8Array(jmo.gw * jmo.gh);
  for (let y = 0; y < jmo.gh; y++) for (let x = 0; x < jmo.gw; x++) {
    const i0 = y * jmo.gw + x, i = (y + my) * gw + x + mx;
    free[i] = obs0[i0] ? 0 : 1; safe[i] = safe0[i0];
    // ô chặn gốc ngoài khu an toàn phải có hình vật cản (đá) khớp va chạm, không vẽ thành rừng/trống
    if (obs0[i0] && !safe0[i0]) obstacle[i] = valueNoise(x, y, 26, 913) > .93 ? 2 : 1 // dot28: da xam chi vet nho, het mang chu nhat xam vung4; // dot6: ô chặn gốc ngoài thành là rừng/đá theo noise, không toàn đá xám tạo chữ nhật
  }
  const markTrail = (x, y, r = 54) => {
    const cx0 = Math.floor((x - r - ox) / jmo.cw), cx1 = Math.floor((x + r - ox) / jmo.cw);
    const cy0 = Math.floor((y - r / 2 - oy) / jmo.ch), cy1 = Math.floor((y + r / 2 - oy) / jmo.ch);
    for (let cy = Math.max(0, cy0); cy <= Math.min(gh - 1, cy1); cy++)
      for (let cx = Math.max(0, cx0); cx <= Math.min(gw - 1, cx1); cx++) {
        const px = ox + (cx + .5) * jmo.cw, py = oy + (cy + .5) * jmo.ch;
        if (Math.hypot(px - x, (py - y) * 2) <= r) trail[cy * gw + cx] = 1;
      }
  };
  const trailLine = (ax, ay, bx, by, wiggle = 0, phase = 0) => {
    const d = Math.hypot(bx - ax, (by - ay) * 2), steps = Math.max(2, Math.ceil(d / 42));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, w = wiggle ? Math.sin(t * Math.PI * 3 + phase) * wiggle * Math.sin(t * Math.PI) : 0;
      const dx = bx - ax, dy = (by - ay) * 2, L = Math.hypot(dx, dy) || 1;
      markTrail(ax + dx * t + (-dy / L) * w, ay + (by - ay) * t + (dx / L) * w / 2);
    }
  };
  // điểm nối từ mép map gốc ra đất mới: chọn chỗ lớp chặn mép mỏng nhất gần vị trí chia đều
  const connectors = [];
  const sides = [
    { name: "Bắc", len: jmo.gw, at: (s, d) => [s, d], out: (s) => [s * jmo.cw, oy] },
    { name: "Nam", len: jmo.gw, at: (s, d) => [s, jmo.gh - 1 - d], out: (s) => [s * jmo.cw, oy + gh * jmo.ch] },
    { name: "Tây", len: jmo.gh, at: (s, d) => [d, s], out: (s) => [ox, s * jmo.ch] },
    { name: "Đông", len: jmo.gh, at: (s, d) => [jmo.gw - 1 - d, s], out: (s) => [ox + gw * jmo.cw, s * jmo.ch] },
  ];
  const connectorMask = new Uint8Array(n);
  for (const side of sides) {
    // 2 connector hẹp nhất mỗi cạnh (quét toàn cạnh, depth<100): chỉ khoét hành lang ±1 ô,
    // không khoét blanket mái/tường/nước quanh mép map gốc (7.269 ô -> vài trăm ô)
    const cands = [];
    for (let s = 8; s < side.len - 8; s++) {
      let depth = 0;
      while (depth < 100) { const [x, y] = side.at(s, depth); if (!obs0[y * jmo.gw + x]) break; depth++; }
      if (depth < 100) cands.push({ s, depth });
    }
    cands.sort((a, b) => a.depth - b.depth);
    const chosenC = [];
    for (const c of cands) { if (chosenC.every((o) => Math.abs(o.s - c.s) > side.len / 4)) chosenC.push(c); if (chosenC.length >= 2) break; }
    if (!chosenC.length && cands.length) chosenC.push(cands[0]);
    for (const best of chosenC) {
      const [ex, ey] = side.at(best.s, 0), [fx, fy] = side.at(best.s, Math.min(best.depth + 8, 108));
      const edge = [ex * jmo.cw, ey * jmo.ch], inner = [fx * jmo.cw, fy * jmo.ch], outer = side.out(best.s);
      trailLine(outer[0], outer[1], edge[0], edge[1], 150, best.s);
      for (let d = 0; d <= best.depth + 2; d++) for (let w = -1; w <= 1; w++) {
        const horiz = side.name === "Bắc" || side.name === "Nam";
        const [gx, gy] = side.at(best.s + (horiz ? w : 0), d);
        const X = gx + mx + (horiz ? 0 : w), Y = gy + my;
        if (X >= 0 && Y >= 0 && X < gw && Y < gh) { connectorMask[Y * gw + X] = 1; trail[Y * gw + X] = 1; }
      }
      connectors.push({ side: side.name, x: edge[0], y: edge[1], depth: best.depth });
    }
  }
  // Đợt3 va chạm mái/tường/cổng: vật lớp che gốc (nhà/tường/cổng) chặn thật ngoài khu an toàn.
  // Lưới obs gốc cho đi trên mặt tường/dải mái; objects.json chân vật + đoạn tường là nguồn chặn bổ sung.
  // Trong safe giữ nguyên (NPC/nhà trong thành), chừa cổng + connector để không bít lối ra.
  if (objects && objects.length) {
    const congSeg = (jmo.cong || []).filter((c) => c.trong && c.ngoai);
    // dot26: capsule keo dai theo truc cong ra ngoai 720 (rad 84): truoc chi chua doan
    // trong->ngoai ~120 nen chanO tuong (rad130) bit kin hanh lang tiep can Bac/Nam,
    // di vao phai vong cong Dong (plen 23k). Keo dai mo dung hanh lang, tuong xa cong van chan.
    const ganCong = (x, y) => congSeg.some((c) => {
      const dx0 = c.ngoai[0] - c.trong[0], dy0 = (c.ngoai[1] - c.trong[1]) * 2;
      const L0 = Math.hypot(dx0, dy0) || 1, ux = dx0 / L0, uy = dy0 / L0;
      const ax = c.trong[0] - ux * 120, ay = (c.trong[1] - uy * 60) * 2;
      const bx = c.ngoai[0] + ux * 1200, by = (c.ngoai[1] + uy * 600) * 2, px = x, py = y * 2; // dot28 hanh lang tiep can dai hon
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
      return Math.hypot(px - (ax + dx * t), py - (ay + dy * t)) < 104; // dot28 hanh lang cong rong hon ban kinh chan tuong moi
    });
    const chanO = (wx, wy, rad = 30) => {
      if (ganCong(wx, wy)) return;
      const cx0 = Math.floor((wx - rad) / jmo.cw) + mx, cx1 = Math.floor((wx + rad) / jmo.cw) + mx;
      const cy0 = Math.floor((wy - rad / 2) / jmo.ch) + my, cy1 = Math.floor((wy + rad / 2) / jmo.ch) + my;
      for (let cy = Math.max(0, cy0); cy <= Math.min(gh - 1, cy1); cy++)
        for (let cx = Math.max(0, cx0); cx <= Math.min(gw - 1, cx1); cx++) {
          const i = cy * gw + cx;
          if ((safe[i] && rad < 100) || connectorMask[i]) continue; // dot22 (giu tu dot16): nha/tuong lon chan ca trong safe, het dung tren mai
          const px = (cx - mx + .5) * jmo.cw, py = (cy - my + .5) * jmo.ch;
          if (ganCong(px, py)) continue; // lòng cổng luôn thông, mặt tường sát cổng vẫn chặn
          if (Math.hypot(px - wx, (py - wy) * 2) <= rad) { free[i] = 0; obstacle[i] = 2; }
        }
    };
    for (const o of objects) {
      const ax = Array.isArray(o) ? o[3] : o.ax, ay = Array.isArray(o) ? o[4] : o.ay;
      const bx = Array.isArray(o) ? o[5] : o.bx, by = Array.isArray(o) ? o[6] : o.by;
      const w = Array.isArray(o) ? 0 : (o.w || 0), h = Array.isArray(o) ? 0 : (o.h || 0);
      if (!Number.isFinite(ax) || !Number.isFinite(ay)) continue;
      if (bx != null && by != null) { // đoạn tường/hàng rào/đá
        const d = Math.hypot(bx - ax, (by - ay) * 2), steps = Math.max(1, Math.ceil(d / 14));
        const rad = (w >= 100 && h >= 130) ? 64 : 36; // dot30 rad112 chan vo hinh ca duong trong dong/nam 220/203, tuong van chan theo doan
        for (let k = 0; k <= steps; k++) chanO(ax + (bx - ax) * k / steps, ay + (by - ay) * k / steps, rad);
      } else if (w >= 80 || h >= 80) chanO(ax, ay, Math.min(56, Math.max(40, w * .28))); // dot30 chan chan nha/cay, khong phinh va cham vo hinh
    }
  }
  // dot6: đường mòn vòng hữu cơ quanh thành (ellipse uốn noise, không vòng chữ nhật lưới)
  // + nan hoa cong ra biên; vẫn nối khám phá vòng quanh không phải quay lại thành.
  const ccx = jmo.w / 2, ccy = jmo.h / 2;
  for (const [ri, d] of [1500, 3300, 5300, 7600, 10200, 13200].entries()) {
    const rx = jmo.w / 2 + d, ry = jmo.h / 2 + d / 2, seg = 72; let prev = null, first = null;
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI * 2;
      const wob = 1 + (valueNoise(Math.cos(a) * 90 + ri * 37, Math.sin(a) * 90, 55, 1200 + ri) - .5) * .16
        + Math.sin(a * 3 + ri * 1.7) * .035;
      const pt = [ccx + Math.cos(a) * rx * wob, ccy + Math.sin(a) * ry * wob];
      if (prev) trailLine(prev[0], prev[1], pt[0], pt[1], 90, ri * 9 + s);
      else first = pt;
      prev = pt;
    }
  }
  for (const [sx, sy, ex, ey, ph] of [[0, 0, ox, oy, 7], [jmo.w, 0, ox + gw * jmo.cw, oy, 8],
      [jmo.w, jmo.h, ox + gw * jmo.cw, oy + gh * jmo.ch, 9], [0, jmo.h, ox, oy + gh * jmo.ch, 10],
      [ccx, 0, ccx + 2600, oy, 11], [ccx, jmo.h, ccx - 2600, oy + gh * jmo.ch, 12]]) {
    const mx2 = (sx + ex) / 2 + (valueNoise(ph * 31, 7, 40, 1300) - .5) * 5200;
    const my2 = (sy + ey) / 2 + (valueNoise(7, ph * 31, 40, 1400) - .5) * 2600;
    trailLine(sx, sy, mx2, my2, 260, ph); trailLine(mx2, my2, ex, ey, 260, ph + 20);
  }
  // sinh đất mới: rừng/đá/nước theo nhiễu nhiều lớp, khoảng trống + đường mòn luôn đi được
  // lưới lattice nướng sẵn: lấy mẫu nhiễu bằng tra mảng, không hash lại từng ô
  const lattice = (scale, seed) => {
    const lw = Math.ceil(gw / scale) + 2, lh = Math.ceil(gh / scale) + 2, a = new Float32Array(lw * lh);
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) a[y * lw + x] = hash2(x, y, seed);
    return { a, lw, scale };
  };
  const sample = (L, x, y) => {
    const gx = Math.floor(x / L.scale), gy = Math.floor(y / L.scale);
    let fx = x / L.scale - gx, fy = y / L.scale - gy;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const i = gy * L.lw + gx, a = L.a[i], b = L.a[i + 1], c = L.a[i + L.lw], d = L.a[i + L.lw + 1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const latL = lattice(72, 11), latM = lattice(26, 23), latS = lattice(8, 37), latW = lattice(40, 53);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x;
    if (x >= mx && x < mx + jmo.gw && y >= my && y < my + jmo.gh) {
      if (connectorMask[i] && !safe[i]) { free[i] = 1; obstacle[i] = 0; } // chỉ hành lang connector hẹp, không phá mái/tường/nước
      continue;
    }
    newLand[i] = 1;
    // dot6: domain-warp + kéo dài theo hướng: rừng/đá/nước thành dải địa hình uốn,
    // không blob oval tối rời rạc; loại vật cản theo ẩm (latW) để vùng đá/rừng liền mạch.
    const warpX = x + (sample(latM, x, y) - .5) * 52, warpY = y + (sample(latL, x, y) - .5) * 104;
    const nL = sample(latL, warpX * .82 + warpY * .18, warpY), nM = sample(latM, warpX, warpY * .86 + warpX * .07), nS = sample(latS, x, y);
    const water = sample(latW, warpX * .9, warpY), moist = sample(latW, x + 300, y + 150);
    let blocked = 0, kind = 0;
    if (water > .86 && nM > .48) { blocked = 1; kind = 3; }
    else if (nL > .80 || (nL > .74 && nM > .78)) { blocked = 1; kind = moist < .40 ? 2 : 1; }
    else if (nM > .88 && nS > .60) { blocked = 1; kind = moist < .34 ? 2 : 1; }
    if (x < 5 || y < 9 || x >= gw - 5 || y >= gh - 9) { blocked = nM > .90 ? 1 : 0; kind = blocked ? 1 : 0; } // mép mở ra vùng vô tận, ô chặn có hình rừng
    if (trail[i]) blocked = 0;
    free[i] = blocked ? 0 : 1; obstacle[i] = blocked ? kind : 0;
  }
  return { gw, gh, ox, oy, free, safe, trail, newLand, obstacle, connectors, connectorMask };
}

class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; k.push(key); v.push(val);
    let i = k.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
  }
  pop() {
    const k = this.k, v = this.v, top = v[0], lk = k.pop(), lv = v.pop();
    if (k.length) {
      k[0] = lk; v[0] = lv; let i = 0;
      for (;;) { let l = i * 2 + 1, r = l + 1, m = i; if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break; [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; }
    }
    return top;
  }
}


// --- Toàn cảnh bản đồ thế giới (Huy làm rõ 22:54 14/12/2026) ---
// Bố cục châu/đại dương như bản đồ thế giới thật; Biện Kinh là thành nhỏ ở vị trí châu Á.
// Vùng theo thứ tự diện tích thật giảm dần, số bãi 50→5, tên võ hiệp (hinhDang = hình gốc).
// Polygon đơn giản hoá theo vị trí địa lý; diện tích vùng trên lưới tỉ lệ số bãi để mỗi bãi >= thành.
export const WORLD_POLYGONS = [
  null, // 1 Vạn Kình Hải Vực (hình Thái Bình Dương): nền toàn map, các vùng khác vẽ đè
  [[.14,.02],[.46,.02],[.48,.30],[.50,.55],[.49,.94],[.20,.94],[.16,.60],[.14,.35]], // 2 Thương Lan Kiếm Vực (Đại Tây Dương)
  [[.47,.38],[.90,.38],[.94,.70],[.86,.94],[.51,.94],[.47,.68]], // 3 Nam Minh Hỏa Vực (Ấn Độ Dương)
  [[.40,.01],[.64,.005],[.92,.03],[.96,.18],[.90,.42],[.78,.55],[.64,.53],[.50,.46],[.42,.30],[.39,.13]], // 4 Trung Nguyên Long Vực (Châu Á)
  [[.35,.32],[.53,.30],[.62,.42],[.58,.66],[.52,.86],[.44,.79],[.35,.54]], // 5 Xích Diệm Sư Vực (Châu Phi)
  [[.02,.09],[.15,.05],[.26,.09],[.28,.22],[.23,.34],[.18,.41],[.13,.36],[.07,.29],[.02,.22]], // 6 Bắc Hoang Ưng Vực (Bắc Mỹ)
  [[0,.94],[1,.94],[1,1],[0,1]], // 7 Nam Cực Băng Vực (Nam Đại Dương): dải cực nam
  [[.15,.42],[.25,.41],[.29,.52],[.26,.68],[.22,.84],[.18,.72],[.14,.54]], // 8 Thanh Mang Lâm Vực (Nam Mỹ)
  [[0,0],[1,0],[1,.035],[0,.035]], // 9 Bắc Minh Hàn Vực (Bắc Băng Dương): dải cực bắc
  [[.43,.10],[.51,.07],[.56,.14],[.54,.25],[.49,.31],[.44,.26],[.42,.18]], // 10 Thiết Kỵ Cổ Vực (Châu Âu)
  [[.81,.58],[.88,.56],[.90,.65],[.86,.76],[.81,.73],[.80,.64]], // 11 Bồng Lai Tiên Đảo (Châu Đại Dương): nhỏ nhất, để sau
];
// Rasterize polygon theo scanline: điền nền vành 1 rồi vẽ đè 2..11
export function worldRegionGrid(gw, gh) {
  const grid = new Uint8Array(gw * gh).fill(1);
  for (const r of [2, 3, 7, 9, 4, 6, 8, 5, 10, 11]) { // đại dương trước, châu lục phóng to vẽ đè sau
    const poly = WORLD_POLYGONS[r - 1]; if (!poly) continue;
    const ys = poly.map((p) => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys) * gh)),
      y1 = Math.min(gh - 1, Math.ceil(Math.max(...ys) * gh));
    for (let y = y0; y <= y1; y++) {
      const v = (y + .5) / gh, xs = [];
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > v) !== (yj > v)) xs.push(xi + (v - yi) / (yj - yi) * (xj - xi));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.floor(xs[k] * gw)), xb = Math.min(gw - 1, Math.ceil(xs[k + 1] * gw));
        grid.fill(r, y * gw + xa, y * gw + xb + 1);
      }
    }
  }
  // Bo bien uon tu nhien (dot5): warp toa do lay mau bang noise tan thap, giam warp
  // quanh Bien Kinh (u~.70,v~.34) de cong/thanh khong doi vanh. Het canh thang polygon
  // va dai cuc thang cut trong anh full vanh 7/9/11.
  const out = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const u = x / gw, v = y / gh;
    const dc = Math.hypot(u - .70, (v - .34) * 2);
    const damp = Math.max(0, Math.min(1, (dc - .06) / .12));
    const wx = x + (valueNoise(x, y, 260, 811) - .5) * 52 * damp;
    const wy = y + (valueNoise(x, y, 260, 911) - .5) * 104 * damp;
    const X = Math.max(0, Math.min(gw - 1, Math.round(wx)));
    const Y = Math.max(0, Math.min(gh - 1, Math.round(wy)));
    out[y * gw + x] = grid[Y * gw + X];
  }
  return out;
}

// dot22: tra thanh ve nguyen goc dot15 (tuong/cong/hao/cau san giu nguyen vi tri,
// bo toan bo tuong bao/cong giua canh/duong quanh/hao/cau dot16-21).
// Chi giu phan khong dung thanh: 8 trang vien mo loi ra vao + nha/cay lap dat
// trong bang vat goc nhan ban. Khong ve them overlay nao.
export function cityExtras(objects = null) {
  const manors = [
    { ten: "Trang viên Đông", yard: [17468, 9050], street: [17500, 9680] },
    { ten: "Trang viên Ao Sen", yard: [15450, 8420], street: [14850, 8720] },
    { ten: "Trang viên Tây", yard: [12330, 9240], street: [12920, 9320] },
    { ten: "Trang viên Trung Nam", yard: [13578, 10002], street: [13578, 9580] },
    { ten: "Trang viên Trung", yard: [14138, 9306], street: [14650, 9050] },
    { ten: "Đền Bắc", yard: [17200, 7920], street: [17200, 8380] },
    { ten: "Tháp Tây Bắc", yard: [13200, 8800], street: [13860, 8920] },
    { ten: "Trang viên Đông Nam", yard: [18200, 9600], street: [17720, 9720] },
  ];
  const fillSpots = [[11600, 9120], [17550, 10020], [13650, 11150]]; // dot22: chi dat trong trong long thanh goc, bo 3 cum bac ngoai thanh (nha troi)
  const TREE_IDS = new Set([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,63,64,65,75,83,95,134,138,168,188,189]);
  const houseSrc = (objects || []).filter((o) => {
    const i = Array.isArray(o) ? o[0] : o.i, ax = Array.isArray(o) ? o[3] : o.ax, ay = Array.isArray(o) ? o[4] : o.ay;
    return !TREE_IDS.has(i) && Math.hypot(ax - 14600, (ay - 10950) * 2) < 340; });
  const fillObjs = [];
  for (const [fx, fy] of fillSpots) {
    const dx = fx - 14600, dy = fy - 10950;
    for (const o of houseSrc) {
      const i = Array.isArray(o) ? o[0] : o.i;
      fillObjs.push({ i, x: (Array.isArray(o) ? o[1] : o.x) + dx, y: (Array.isArray(o) ? o[2] : o.y) + dy,
        ax: (Array.isArray(o) ? o[3] : o.ax) + dx, ay: (Array.isArray(o) ? o[4] : o.ay) + dy,
        bx: (Array.isArray(o) ? o[5] : o.bx) != null ? (Array.isArray(o) ? o[5] : o.bx) + dx : null,
        by: (Array.isArray(o) ? o[6] : o.by) != null ? (Array.isArray(o) ? o[6] : o.by) + dy : null, house: true });
    }
    for (const [ti, tx, ty] of [[7, -330, 40], [0, 330, 30], [63, -210, 150], [64, 230, 150], [95, 0, 210]])
      fillObjs.push({ i: ti, x: fx + tx - 125, y: fy + ty - 260, ax: fx + tx, ay: fy + ty, bx: null, by: null, house: false });
  }
  return { manors, fillObjs, fillSpots };
}

// dot33: tuong bao khep kin khop truc tuong cu (WALL_LINES do tu o/79,o/121 dot17),
// chi lap ho bang sprite goc, chua ho dung 4 cong GOC (khong doi cong/hao/cau).
// Huy lenh bo va cham toan map: tuong chi la hinh, khong dong dau chan vao luoi.
const WALL_LINES = [
  [0.52321, -2434.3, 18091.5, 255, 1],
  [-0.50918, 19535.7, 14600.3, 237, -1],
  [0.50124, 5134.9, 12067.5, 255, 1],
  [-0.52022, 14793.1, 11436.8, 237, -1],
];
export function cityWall(city, gates = [], objects = null) {
  if (!city) return null;
  const inter = (a, b) => { const x = (b[1] - a[1]) / (a[0] - b[0]); return [x, a[0] * x + a[1]]; };
  const L = WALL_LINES;
  const V = [inter(L[3], L[0]), inter(L[0], L[1]), inter(L[1], L[2]), inter(L[2], L[3])];
  const cx = V.reduce((a, v) => a + v[0], 0) / 4, cy = V.reduce((a, v) => a + v[1], 0) / 4;
  const proj = (g) => { let best = null;
    for (let e = 0; e < 4; e++) { const a = V[e], b = V[(e + 1) % 4];
      const vx = b[0] - a[0], vy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((g[0] - a[0]) * vx + (g[1] - a[1]) * vy) / (vx * vx + vy * vy)));
      const q = [a[0] + vx * t, a[1] + vy * t], d = Math.hypot(g[0] - q[0], g[1] - q[1]);
      if (!best || d < best.d) best = { q, d, edge: e }; }
    return best; };
  const gaps = gates.map((g) => { const m = (g.trong && g.ngoai) ? [(g.trong[0] + g.ngoai[0]) / 2, (g.trong[1] + g.ngoai[1]) / 2] : g;
    const pr = proj(m); return { ten: g.ten || "Cổng", x: pr.q[0], y: pr.q[1], edge: pr.edge, d: pr.d }; });
  // dot39: tuong goc la chuoi MODULE lap lai, khong phai 1 sprite lap deu.
  // dir+1 (canh NE/SW): A=o/78+77 (217) -> B=o/79+84 (261) -> C=o/81+88+86 (212),
  //   start offset trong chu ky 680 la 0/217/463 (do tu vi tri goc tren truc).
  // dir-1 (canh SE/NW): D=o/119+174 (239) -> E=o/122+121 (243), start cach 238, chu ky 476.
  // dy = sprite.y - ay goc (ay nam tren truc tuong tai ax). Dot35-38 chi tinh o/79+121
  // la "da phu" nen doan lap chong len module A/C/D goc (tuong doi, lech bac, seam cot)
  // va rai deu n doan tren lo ho lam spacing lech step (khe/chong). Nay: da phu = MOI
  // sprite tuong/cong/goc tren truc, lap bang dung chuoi module, pha theo module goc
  // ke lo ho, spacing co dinh nhu goc. Cong/hao/cau goc giu nguyen, khong doi.
  const MODS = {
    "1": [ { mod: "A", off: 0, w: 217, stack: [["o/77.png", -162], ["o/78.png", -279]] },
           { mod: "B", off: 217, w: 261, stack: [["o/79.png", -391], ["o/84.png", -141]] },
           { mod: "C", off: 463, w: 212, stack: [["o/81.png", -470], ["o/86.png", -104], ["o/88.png", -329]] } ],
    // dot81 goc dut cum parapet ngoai bot31-41 + mau cut/vet la: tile E lap 138
    // (sprite 243 chong 105) + aux D2 thu ti le lam lan can ngoai dut cum, cap
    // o/170 lap thanh mau cut, mep cheo o/122 lap thanh vet la. Khoi phuc dung
    // chuoi module GOC dir-1 do tu vi tri goc (NW: D2 ax11036 -> D11198 ->
    // E11437, chu ky 449): D2=o/170+118 hang sau (ay lech truc -173), D=o/174+119,
    // E=o/121+122, butt nhu goc, khong thu ti le, khong feather (map.js).
    // Sim offline + harness: 2 hang lan can + mat di lien mach nhu doan goc bot33/34.
    "-1": [ { mod: "D2", off: 0, w: 162, stack: [["o/170.png", -217], ["o/118.png", -473]] },
            { mod: "D", off: 162, w: 239, stack: [["o/174.png", -300], ["o/119.png", -556]] },
            { mod: "E", off: 401, w: 243, stack: [["o/121.png", -301], ["o/122.png", -435]] } ],
  };
  const CYCLE = { "1": 680, "-1": 449 }; // dot81 chu ky goc dir-1 D2(162)+D(239)+E buoc 48 = 449
  const MOD_ID = { 77: "A", 79: "B", 81: "C", 118: "D2", 119: "D", 121: "E" }; // dot81 them 118=D2 neo pha chuoi goc // sprite nhan dien module goc
  const COVER_IDS = new Set([77,78,79,80,81,82,84,85,86,87,88,89,90,91,92,93,94,
    108,109,110,111,112,113,114,115,116,117,118,119,121,122,170,171,172,173,174,175,
    213,214,215,216,219,220,473,476,481,482,483,484,485,486,487,488,489,490,491,492,493]);
  const objs = (objects || []).map((o) => Array.isArray(o)
    ? { i: o[0], x: o[1], y: o[2], ax: o[3], ay: o[4], bx: o[5], by: o[6] }
    : { i: o.i, x: o.x, y: o.y, ax: o.ax, ay: o.ay, bx: o.bx, by: o.by });
  const segments = [], holes = [], coveredByEdge = []; // dot85 aux guard can cover goc theo canh
  for (let e = 0; e < 4; e++) { const [m, b, , , dir] = L[e];
    const x0 = Math.min(V[e][0], V[(e + 1) % 4][0]), x1 = Math.max(V[e][0], V[(e + 1) % 4][0]);
    const covered = [], origMods = [];
    for (const o of objs) {
      if (o.bx == null || !COVER_IDS.has(o.i)) continue;
      if ([77,78,79,84,473,476,485,486].includes(o.i) && o.ax > 15800 && o.ax < 16450) continue; // dot50 module lech thap le khong tinh cover, fill D/E lap kin
      const mx = (o.ax + o.bx) / 2, my = (o.ay + o.by) / 2;
      if (Math.abs(my - (m * mx + b)) / Math.hypot(m, 1) >= 70) continue; // chi vat tren truc canh nay
      const a = Math.min(o.ax, o.bx), bb = Math.max(o.ax, o.bx);
      if (bb < x0 - 320 || a > x1 + 320) continue;
      covered.push([a, bb]);
      if (MOD_ID[o.i]) origMods.push({ mod: MOD_ID[o.i], ax: o.ax });
    }
    covered.sort((a, bb) => a[0] - bb[0]); coveredByEdge[e] = covered;
    const merged = [];
    for (const iv of covered) { const last = merged[merged.length - 1];
      if (last && iv[0] <= last[1] + 2) last[1] = Math.max(last[1], iv[1]); else merged.push([...iv]); }
    const spans = []; let cur = x0;
    for (const [a, bb] of merged) { if (a > cur) spans.push([cur, a]); cur = Math.max(cur, bb); }
    if (cur < x1) spans.push([cur, x1]);
    const mods = MODS[String(dir)], cyc = CYCLE[String(dir)];
    const overlapCovered = (s, en) => merged.reduce((t, [a, bb]) =>
      t + Math.max(0, Math.min(en, bb) - Math.max(s, a)), 0);
    for (const [hs, he] of spans) { const hole = he - hs; holes.push({ edge: e, hs, he, hole });
      if (hole < 60) continue; // khe nho giua module goc: flank goc da phu
      // pha theo module goc ke lo ho (trai neu co, khong thi phai), di tiep chuoi A-B-C / D-E
      const left = origMods.filter((o) => o.ax < hs).sort((a, bb) => bb.ax - a.ax)[0];
      const right = origMods.filter((o) => o.ax >= he - 1).sort((a, bb) => a.ax - bb.ax)[0];
      const ref = left || right;
      if (!ref) continue;
      const refMod = mods.find((M) => M.mod === ref.mod);
      let phase = ref.ax - refMod.off; // start chu ky chua module tham chieu
      const collect = (ph) => { const out = [];
        const k0 = Math.floor((hs - 340 - ph) / cyc), k1 = Math.ceil((he - ph) / cyc);
        for (let k = k0; k <= k1; k++) for (const M of mods) {
          const ax = ph + k * cyc + M.off, bx = ax + M.w;
          if (ax >= he || bx <= hs - (M.mod === "D2" ? 220 : 0)) continue; // dot87 D2 hang sau ket thuc truoc mep lo 33px (12696-12858, lo 12891) bi loai = dut lan can sau/bac khop bot35/36; giu D2 noi pha goc, module khac nhu cu
          if (overlapCovered(ax, bx) > (M.mod === "D2" && e === 3 && hs > 12000 ? 200 : 34)) continue; // dot86 D2 hang sau khop NW bot35/36 chong E goc 195 nhu chuoi goc, bo D2 = khe nem/bac parapet; con lai butt <=34
          out.push({ M, ax, bx });
        }
        return out.sort((a, bb) => a.ax - bb.ax); };
      let picked = collect(phase);
      // dot86 bo dich pha butt dot85: D chong flank E 33 + D2 hang sau la khop goc, butt dung mep lam dut/bac bot35/36 live85.
      // Module dau lo bi loai vi chong vat flank (vd D sau o/120 cuoi NW) de khe >60:
      // doi pha cho module ke tiep bat dau sat mep lo, giu spacing chuoi module.
      if (picked.length && picked[0].ax - hs > 60) {
        const first = picked[0];
        phase += (hs - 10) - first.ax;
        picked = collect(phase);
      }
      // Module D dau lo vuot dinh goc >100 (goc Tay: stack cao 556 lo lung thanh stub):
      // bo module vuot, dich pha cho module ke bat dau sat dinh goc.
      // dot88 khop NW bot35/36: D2 hang sau ax12696 (<hs-100) + D12858 (<hs+90)
      // la chuoi dung pha goc, khong phai stub goc Tay; dich pha +43 cu loc mat
      // D2+D, clone bat dau D12901 = bac/gap tuong+loi di dut. Chi chong stub
      // khi module dau khong phai D2 hang sau.
      if (picked.length > 1 && picked[0].M.mod !== "D2" && picked[0].ax < hs - 100 && picked[1].ax - hs < 90) {
        phase += (hs + 10) - picked[1].ax;
        picked = collect(phase).filter((p) => p.ax >= hs - 20);
      }
      // Module vuot dinh goc qua xa trong khi module truoc da toi sat dinh: bo, het stub thua o goc.
      picked = picked.filter((p, i) => !(p.bx - he > 120 && i > 0 && picked[i - 1].bx >= he - 40));
      // dot81 bo noi tile 138 dot73: chuoi goc pha theo module goc ke lo, module
      // dau lo D12858/D16082 chong mep tuong goc 33px nhu butt goc, het seam bot36.
      for (const { M, ax, bx } of picked) {
        if (M.mod === "D2" && objs.some((o) => o.i === 118 && Math.abs(o.ax - ax) < 3)) continue; // dot81 D2 goc 11036 trung clone, bo trung
        const dy81 = M.mod === "D2" ? -173 : 0; // dot81 hang sau D2 lech truc nhu goc
        const ay = m * ax + b + dy81, by = m * bx + b + dy81;
        segments.push({ ax, ay, bx, by, edge: e, dir, mod: M.mod, stack: M.stack, gap: false, old: false });
      } } }
  // dot40 mat sau/hoi goc thieu o dot39: B2=o/80+85 tai B.bx, C2=o/82+87+89 tai C.bx,
  // D2=o/170+118 truoc D (ax-162, lech truc -170). Thieu chung top tuong nhay bac
  // 242-325px tai bien chu ky (khe doc canh Bac/goc Bac/Tay live39) du ax..bx kin.
  // Segment phu anchor/key rieng nhu goc, dedupe neu da co vat goc cung id trong 30px.
  const AUX = {
    B: (sg) => ({ ax: sg.bx, bx: sg.bx + 158, dyA: 0, dyB: -83, mod: "B2", stack: [["o/80.png", -522], ["o/85.png", -272]] }),
    C: (sg) => ({ ax: sg.bx, bx: sg.bx + 218, dyA: 0, dyB: -109, mod: "C2", stack: [["o/82.png", -579], ["o/87.png", -213], ["o/89.png", -437]] }),
    // dot81 D2 la module chinh trong chuoi goc, khong con aux D2 thu ti le.
  };
  const auxIds = { B2: [80, 85], C2: [82, 87, 89] };
  for (const sg of [...segments]) { const mk = AUX[sg.mod]; if (!mk) continue; // dot71 D2 MOI segment: cach 1 segment (276) span142 ho 134 mat sau = khac trong suot khop doan live70; sprite211 spacing138 chong73 kin
    const a = mk(sg), [m, b] = L[sg.edge];
    const ay = m * a.ax + b + a.dyA, by = m * a.bx + b + a.dyB;
    const dup = objs.some((o) => auxIds[a.mod].includes(o.i) && Math.abs(o.ax - a.ax) < 30 && Math.abs(o.ay - ay) < 60);
    if (dup) continue;
    // dot85 aux B2/C2 la mat sau chiu luc: bo aux chong cover goc lam dut tuong
    // bot04 (sentinel85), giu aux nhu goc; khe nem o khop clone-goc con ton, cho Huy chot.
    segments.push({ ax: a.ax, ay, bx: a.bx, by, edge: sg.edge, dir: sg.dir, mod: a.mod, stack: a.stack, gap: false, old: false, aux: true });
  }
  // dot50 (Huy 01:27 17/12: 4 goc phai co thap nhu khoanh do): thap goc goc o/473+476+485+486
  // (goc Nam da co san dung kit nay tai V2, khong dat trung). Dat cung kit tai Bac/Dong/Tay,
  // neo day thap tai dinh V nhu goc Nam (kit span x-179..x+289, y-558..y+33).
  // Cat segment/aux vuot dinh >30px (stub B2 goc Dong 145, E 71, B goc Tay 118, E goc Bac 94):
  // thap goc che khop, het mat cat phang tho qua goc.
  const kept50 = segments.filter((sg) => {
    const xa = Math.min(V[sg.edge][0], V[(sg.edge + 1) % 4][0]), xb = Math.max(V[sg.edge][0], V[(sg.edge + 1) % 4][0]);
    // dot54 ngoai le module cham dinh Dong: E cuoi canh 1 ax21108 bx21351 vuot dinh
    // 21281 co 70px, cat han thi dau tuong D bx21109 cach chan thap 172px = dut goc/
    // thap le bot9-11. Giu module vuot dinh <=90px khi ax sat dinh.
    // dot81 module D qua dinh goc (Tay D9402-9641, Bac D16450-16689) ve sau thap,
    // phan lo ra noi tuong vao than thap, het khe tach tuong bot30/41; D2 truoc
    // dinh Tay (ax9240) khong duoc chon nen het mau cut nho lo lung bot29.
    return (sg.ax >= xa - 30 && sg.bx <= xb + 30) || (sg.bx <= xb + 90 && sg.ax >= xb - 220)
      || (sg.mod === "D" && sg.ax < xb && sg.bx > xa); });
  segments.length = 0; segments.push(...kept50);
  // dot54 (khung that 45 bot): segment nam gan tron trong span thap goc (Tay: C/B2/E
  // 9583-9795 trong span thap 9346-9814) tao thap doi + ranh doc giua 2 thap bot29-31;
  // Bac A 16515-16732, Dong B 21007-21268 tuong tu. Bo segment >=65% span trong thap,
  // thap goc che khop, segment ke tiep noi vao thap.
  // dot55-C kit thap phoi canh: footprint kit la kim cuong 412x206 (do alpha: mui
  // truoc ax+216,ay+23; mui trai ax+9,ay-80; mui phai ax+421,ay-80; mui sau
  // ax+216,ay-183). Goc Nam goc neo mui truoc tai dinh V2+(37,23). Dot50-54 neo
  // mui truoc tai moi dinh nen thap Bac tro ra ngoai thanh + khac co trong goc,
  // thap Dong lech mat, thap Tay khe doc. Nay xoay footprint theo goc: Bac mui
  // sau tai V0+(-35,-23), Dong mui phai tai V1+(37,0), Tay mui trai tai
  // V3+(-37,0) -> mat ngoai thap phang voi 2 canh tuong ke, than thap nam trong
  // goc thanh. Khong lat kit: mat trai sang (lum67) la mat Tay-Nam, mat phai
  // toi (lum43) mat Dong-Nam; lat se dao sang/toi nguoc tuong ke va lo vom sang
  // mat sai shading. Lo vom mat trai (Tay-Nam) o Dong/Bac quay ve mat di canh
  // ke (Dong-Nam/Tay-Bac di toi goc), Tay quay ra ngoai nhu goc Nam.
  // dot61 khop goc thap khac: ay dot55 thap hon truc tuong 68px so thap Nam goc
  // (day thap Nam V2+56, Bac/Dong/Tay V+113..193) nen mat tren thap thap hon loi
  // di tren tuong, khop noi thanh bac khac doc. Keo ay len 68 cho day thap V+45..57
  // nhu goc Nam: mat tren thap ngang loi di, chan thap van sat hao/apron.
  const _thap55 = { 0: [-191, 159, [0, 3]], 1: [-414, 32, [0, 1]], 3: [-64, 12, [2, 3]] }; // dot86 ha thap goc 36px ngang san thap-loi tuong bot22/41 live85 // dot62 dich thap 60px doc canh vao phia khac noi loi di bot01/10/30 (test live61 lo tam giac hao/co) // ax-vx, ay-vy, canh ke
  const _thapSpan54 = [0, 1, 3].map((vi) => { const ax = V[vi][0] + _thap55[vi][0];
    return [ax, ax + 468, _thap55[vi][2]]; });
  // Chi bo segment nam TRON trong span thap tren canh ke (Dong B 21007-21268 +
  // E 21108-21351: ngon tuong/chan tuong doi sau thap); segment cham mep thap
  // (A Bac, D Tay-Bac 2 dau, D Dong-Nam) giu de noi tuong vao than thap, bo la
  // ho khe co 45-65px giua mep thap va segment ke.
  const kept54 = segments.filter((sg) => !(sg.aux && _thapSpan54.some(([a, b, es]) =>
      es.includes(sg.edge) && Math.min(sg.bx, b) - Math.max(sg.ax, a) > (sg.bx - sg.ax) * .45)) // dot87 aux C2/B2 chong >45% span thap (C2 20785-21003/thap Dong) tao bac mat sau khop bot10, thap che khop
    && !(["D", "E"].includes(sg.mod) && _thapSpan54.some(([a, b, es]) =>
      es.includes(sg.edge) && Math.min(sg.bx, b) - Math.max(sg.ax, a) > (sg.bx - sg.ax) * .85
      && V.some((v) => sg.ax < v[0] && sg.bx > v[0]))) // dot85 D16450-16689 nam tron trong span THAP0 + vuot dinh Bac = phien roi sau thap bot41, bo; D/E noi tuong-thap con lai giu
    && (["D2", "D", "A"].includes(sg.mod) // dot81 D2/D/A trong span thap ve sau thap noi tuong-thap (A Bac16515 het khe bot01, D Tay/Bac/Dong, D2 Tay9689), khong tao thap doi vi thap de len
    || !_thapSpan54.some(([a, b, es]) =>
    es.includes(sg.edge) && sg.ax >= a && sg.bx <= b)
    // Ngoai le C Tay-Nam ax9583: segment tuong toi sat than thap Tay, giu de bit
    // khac co giua mui truoc thap va dau tuong A9800 (dot54 bo vi thap lech tay).
    || (sg.edge === 2 && sg.mod === "C" && sg.ax < 9700))
    // dot55-B: span thap chi ap canh ke dinh (C da lam) nen E/D2/D canh1
    // ax16330-16586 khong con bi span thap Bac xoa oan -> het dau tuong
    // bot17/18 cut vao hao (khe 457px dot54).
    );
  // dot81 bo dich E canh1 -18 dot54: chuoi goc D|E butt dung pha, dich lech pha
  // lan can/mat di. Mep cheo E duoc D2 chu ky sau de nhu goc.
  // dot66 vet seam/buoc nhay noi module clone (bot13/31 + toan thanh ra 45 bot):
  // module clone butt nhau lo mep cat cheo sprite thanh vet doc + bac lan can.
  // Chong moi module clone len module truoc 14px doc truc (nhu E dot54, mo rong
  // ca 4 canh) de mep cat nam duoi sprite ke truoc; module goc khong dung.
  // dot67 goc seam: dich DEU -14 (dot66) khong doi khoang cach clone-clone
  // (A|B butt 0, C|A ho 5, D|E canh3 butt 1) + ho them truoc module goc.
  // Dich TUONG DOI theo loai module trong chu ky, reset moi chu ky khong troi pha:
  // A -19 (khep C|A), B/C/B2/C2 -14 (chong A|B), D/D2 0, E -14 (chong D|E canh3;
  // E|D chu ky sau con chong 5-14... E bx rut 14 thanh ho 9 duoc D2 che mat sau).
  const _shift67 = { A: 0, B: 0, C: 0, B2: 0, C2: 0, D: 0, D2: 0, E: 0, FLANK54: 0 }; // dot69 tra pha thiet ke goc A/B/C (shift dot67 lech pha lo chau mai/seam dir+1)
  for (const sg of segments) { const d67 = (sg.mod === "E" || sg.mod === "D") ? 0 : (_shift67[sg.mod] || 0); // dot68 tile chong san, khong dich // canh1 E -32 nhu dot54+66, -14 lo tuong do sau segment if (!d67) continue;
    const [m66] = L[sg.edge]; sg.ax += d67; sg.bx += d67; sg.ay += m66 * d67; sg.by += m66 * d67; }
  segments.length = 0; segments.push(...kept54);
  // dot81 bo filler E+D2 goc Dong/Tay dot68: chuoi goc tu toi thap (Dong
  // D2 20859+D21021, Tay D9402+E9641+D2 9689), filler cu chong lop thap/mau cut.
  // dot54 bit khe nho con lai giua cover goc va segment (do hinh hoc: Tay Bac
  // 11136-11198 = 62px bot33, Dong Bac 19384-19421 = 38px sat cong Bac): luat
  // hole<60 bo qua + module bi loai vi overlapCovered>34 de khe that. Chen flank
  // goc o/120 (96x140, dy-92 nhu vi tri goc) giua khe, khong chong module lon.
  for (let e = 0; e < 4; e++) { const [m, b] = L[e];
    const x0 = Math.min(V[e][0], V[(e + 1) % 4][0]), x1 = Math.max(V[e][0], V[(e + 1) % 4][0]);
    const iv = [];
    for (const o of objs) { if (o.bx == null || !COVER_IDS.has(o.i)) continue;
      if ([77,78,79,84,473,476,485,486].includes(o.i) && o.ax > 15800 && o.ax < 16450) continue;
      const mx = (o.ax + o.bx) / 2, my = (o.ay + o.by) / 2;
      if (Math.abs(my - (m * mx + b)) / Math.hypot(m, 1) >= 70) continue;
      iv.push([Math.min(o.ax, o.bx), Math.max(o.ax, o.bx)]); }
    for (const sg of segments) if (sg.edge === e && !sg.aux) iv.push([sg.ax, sg.bx]);
    for (const [a, bb, es] of _thapSpan54) if (es.includes(e)) iv.push([a, bb]); // dot55-C span thap chi tinh tren canh ke, tranh flank lac canh doi dien cung khoang x
    iv.sort((p, q) => p[0] - q[0]); let cur = x0;
    for (const [a, bb] of iv) { if (a > cur + 32 && a - cur < 110 && cur > x0 + 40 && a < x1 - 40 && !_thapSpan54.some(([ta, tb, es]) => es.includes(e) && (cur + a) / 2 > ta && (cur + a) / 2 < tb)) { // dot67 bo flank thua duoi thap
        const ax = (cur + a) / 2 - 48;
        segments.push({ ax, ay: m * ax + b, bx: ax + 96, by: m * (ax + 96) + b, edge: e, dir: L[e][4],
          mod: "FLANK54", stack: [["o/120.png", -92]], gap: false, old: false }); }
      cur = Math.max(cur, bb); } }
  for (const vi of [0, 1, 3]) { const [vx0, vy0] = V[vi];
    const ax = vx0 + _thap55[vi][0], ay = vy0 + _thap55[vi][1]; // dot55-C neo mui kim cuong dung dinh goc (xem _thap55 tren)
    segments.push({ ax, ay, bx: ax + 468, by: ay + 33, edge: 9, dir: 0, mod: "THAP" + vi, gap: false, old: false, tower50: true,
      stack: [["o/473.png", -558, 0], ["o/476.png", -558, 216], ["o/485.png", -267, 0], ["o/486.png", -267, 216]] }); }
  segments.sort((a, bb) => a.edge - bb.edge || a.ax - bb.ax);
  return { cx, cy, vertices: V, gaps, segments, holes, lines: L };
}
// Bake NavMesh: vùng liên thông lớn nhất + Dijkstra đa nguồn từ khu an toàn.
// Mở rộng: 10 vành quái x 24 bãi = 240 bãi, mỗi bãi >= diện tích thành;
// vành 11 Châu Đại Dương trống/sương bí ẩn, diện tích ngang một vành).
export function bakeRings(jmo, opts = {}) {
  const expanded = !!opts.expand;
  const ex = expanded ? expandGrid(jmo, opts.objects || null) : null;
  const gw = ex ? ex.gw : jmo.gw, gh = ex ? ex.gh : jmo.gh, cw = jmo.cw, ch = jmo.ch, n = gw * gh;
  const ox = ex ? ex.ox : 0, oy = ex ? ex.oy : 0;
  let free, safe;
  if (ex) { free = ex.free; safe = ex.safe; }
  else {
    const blocked = decodeBits(jmo.obs, n);
    safe = jmo.an ? decodeBits(jmo.an, n) : new Uint8Array(n);
    free = new Uint8Array(n);
    for (let i = 0; i < n; i++) free[i] = blocked[i] ? 0 : 1;
  }
  const comp = new Int32Array(n).fill(-1);
  const walk = free; // Dijkstra từ khu an toàn chỉ tới vùng liên thông chính; ô không tới được dist=-1
  // Dijkstra bucket nguyên (chi phí ô 24/24/34): nhanh hơn heap trên lưới ~4,9 triệu ô
  const dist = new Int32Array(n).fill(-1);
  const buckets = Array.from({ length: 256 }, () => []);
  let safeCells = 0, pending = 0, cur = 0;
  // dot15: khung thanh kin (safe chi la o di duoc ~28% bbox; nha/tuong/cong la o chan).
  // Moi art goc trong khung nay phai giu nguyen, nen vanh chi phu ngoai khung + feather.
  let cx0 = 1e9, cy0 = 1e9, cx1 = -1, cy1 = -1;
  for (let i = 0; i < n; i++) if (safe[i]) { const x = i % gw, y = (i / gw) | 0;
    if (x < cx0) cx0 = x; if (x > cx1) cx1 = x; if (y < cy0) cy0 = y; if (y > cy1) cy1 = y; }
  const city = cx1 >= 0 ? { x0: ox + cx0 * cw - 1100, y0: oy + cy0 * ch - 620,
    x1: ox + (cx1 + 1) * cw + 1100, y1: oy + (cy1 + 1) * ch + 620 } : null;
  // dot15: truong khoang cach toi safe quanh thanh (subgrid nho): nha/tuong/cong cach safe
  // toi ~650, void den ngoai thanh xa hon -> alpha nen vanh theo truong nay, khong theo rect.
  let cityDist = null;
  if (city) {
    const gx0 = Math.max(0, cx0 - 90), gy0 = Math.max(0, cy0 - 180);
    const gx1 = Math.min(gw - 1, cx1 + 90), gy1 = Math.min(gh - 1, cy1 + 180);
    const W = gx1 - gx0 + 1, H = gy1 - gy0 + 1, dd = new Uint16Array(W * H).fill(4000);
    const bk = Array.from({ length: 256 }, () => []); let pend = 0, cur2 = 0;
    for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) if (safe[y * gw + x]) {
      dd[(y - gy0) * W + x - gx0] = 0; bk[0].push((y - gy0) * W + x - gx0); pend++; }
    while (pend > 0) { const b = bk[cur2 & 255]; if (!b.length) { cur2++; continue; }
      const i = b.pop(); pend--; if (dd[i] !== cur2 || cur2 > 1600) continue;
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const nd = cur2 + (dx && dy ? 27 : dx ? 24 : 12), j = Y * W + X;
        if (nd < dd[j]) { dd[j] = nd; bk[nd & 255].push(j); pend++; } } }
    cityDist = { gx0, gy0, W, H, d: dd };
  }

  // dot22: loi vao 8 trang vien (khoet rao/vat chan) + chan chan nha moi lap dat trong.
  // Khong dung tuong/cong/hao/cau goc.
  const extras = cityExtras(opts.objects || null);
  {
    const carve = (x, y, r) => {
      const gx0 = Math.max(0, Math.floor((x - r - ox) / cw)), gx1 = Math.min(gw - 1, Math.ceil((x + r - ox) / cw));
      const gy0 = Math.max(0, Math.floor((y - r / 2 - oy) / ch)), gy1 = Math.min(gh - 1, Math.ceil((y + r / 2 - oy) / ch));
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
        const px = ox + (gx + .5) * cw, py = oy + (gy + .5) * ch, i = gy * gw + gx;
        if (Math.hypot(px - x, (py - y) * 2) <= r) {
          free[i] = 1; safe[i] = 1; if (ex) { ex.obstacle[i] = 0; ex.trail[i] = 1; } } } };
    for (const m of extras.manors) {
      const d = Math.hypot(m.street[0] - m.yard[0], (m.street[1] - m.yard[1]) * 2);
      const steps = Math.max(2, Math.ceil(d / 30));
      for (let k = 0; k <= steps; k++)
        carve(m.yard[0] + (m.street[0] - m.yard[0]) * k / steps,
              m.yard[1] + (m.street[1] - m.yard[1]) * k / steps, 68);
      carve(m.yard[0], m.yard[1], 170);
    }
    for (const [fx, fy] of extras.fillSpots) {
      const gx0 = Math.max(0, Math.floor((fx - 150 - ox) / cw)), gx1 = Math.min(gw - 1, Math.ceil((fx + 150 - ox) / cw));
      const gy0 = Math.max(0, Math.floor((fy - 90 - oy) / ch)), gy1 = Math.min(gh - 1, Math.ceil((fy + 90 - oy) / ch));
      for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
        const px = ox + (gx + .5) * cw, py = oy + (gy + .5) * ch, i = gy * gw + gx;
        if (Math.hypot(px - fx, (py - fy) * 2) <= 150) free[i] = 0; } }
  }
  for (let i = 0; i < n; i++) if (free[i] && safe[i]) { dist[i] = 0; buckets[0].push(i); safeCells++; pending++; }
  if (!safeCells) { const c = ((gh >> 1) * gw + (gw >> 1)); dist[c] = 0; buckets[0].push(c); pending++; }
  while (pending > 0) {
    const bucket = buckets[cur & 255];
    if (!bucket.length) { cur++; continue; }
    const i = bucket.pop(); pending--;
    if (dist[i] !== cur) continue;
    const x = i % gw, y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
      const j = Y * gw + X;
      if (!free[j]) continue;
      if (dx && dy && !(free[y * gw + X] && free[Y * gw + x])) continue;
      const nd = cur + (dx && dy ? 34 : 24);
      if (dist[j] < 0 || nd < dist[j]) { dist[j] = nd; buckets[nd & 255].push(j); pending++; }
    }
  }
  let mainCells = 0, outsideCount = 0, maxDist = 0;
  for (let i = 0; i < n; i++) { const ok = free[i] && dist[i] >= 0 ? 1 : 0; walk[i] = ok; comp[i] = ok ? 0 : -1; mainCells += ok;
    if (ok && !safe[i]) { outsideCount++; if (dist[i] > maxDist) maxDist = dist[i]; } }
  // ngưỡng vành bằng histogram khoảng cách (không sort 3,3 triệu ô)
  const hist = new Uint32Array(maxDist + 1);
  for (let i = 0; i < n; i++) if (walk[i] && !safe[i]) hist[dist[i]]++;
  const weights = RINGS.map((R) => R.empty ? 4 : HABITATS[R.ring - 1].length), wTotal = weights.reduce((a, b) => a + b, 0);
  const thresholds = []; let acc = 0, cum = 0, dcur = 0;
  for (let k = 0; k < TOTAL_RINGS - 1; k++) {
    acc += expanded ? weights[k] / wTotal : 1 / TOTAL_RINGS;
    const want = Math.floor(outsideCount * acc);
    while (dcur <= maxDist && cum + hist[dcur] <= want) { cum += hist[dcur]; dcur++; }
    thresholds.push(Math.min(dcur, maxDist));
  }
  const ring = new Uint8Array(n).fill(255), counts = Array(TOTAL_RINGS + 1).fill(0), cells = Array.from({ length: TOTAL_RINGS + 1 }, () => []);
  const worldGrid = expanded ? worldRegionGrid(gw, gh) : null; // toàn cảnh bản đồ thế giới
  for (let i = 0; i < n; i++) {
    if (!walk[i]) continue;
    let r = 0;
    if (!safe[i]) { r = worldGrid ? worldGrid[i] : 1;
      if (!worldGrid) while (r < TOTAL_RINGS && dist[i] > thresholds[r - 1]) r++; }
    ring[i] = r; counts[r]++; if (r) cells[r].push(i);
  }
  // dot33 khong vat can: vanh dia ly lan sang o chan, pool spawn cells giu nguyen.
  const ringGeo = Uint8Array.from(ring); { const q = new Int32Array(n); let hd = 0, tl = 0;
    for (let i = 0; i < n; i++) if (ringGeo[i] !== 255) q[tl++] = i;
    while (hd < tl) { const i = q[hd++], x = i % gw;
      for (const j of [x > 0 ? i - 1 : -1, x + 1 < gw ? i + 1 : -1, i >= gw ? i - gw : -1, i + gw < n ? i + gw : -1])
        if (j >= 0 && ringGeo[j] === 255) { ringGeo[j] = ringGeo[i]; q[tl++] = j; } } }
  const boundary = [];
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x; if (!walk[i] || ring[i] === 0) continue;
    let mask = 0;
    if (y > 0 && ring[i - gw] !== ring[i]) mask |= 1;
    if (x + 1 < gw && ring[i + 1] !== ring[i]) mask |= 2;
    if (y + 1 < gh && ring[i + gw] !== ring[i]) mask |= 4;
    if (x > 0 && ring[i - 1] !== ring[i]) mask |= 8;
    if (mask) boundary.push({ i, x: ox + (x + .5) * cw, y: oy + (y + .5) * ch, ring: ring[i], mask });
  }
  return { gw, gh, cw, ch, ox, oy, w: gw * cw, h: gh * ch, expanded, frontier: expanded,
    orig: { gw: jmo.gw, gh: jmo.gh, w: jmo.w, h: jmo.h, cong: jmo.cong || [] },
    walk, grid: walk, safe, city, cityDist, wall: cityWall(city, jmo.cong || [], opts.objects || null), manors: extras.manors, fillObjs: extras.fillObjs, fillSpots: extras.fillSpots, dist, ring, ringGeo, counts, thresholds, boundary, cells, comp,
    trail: ex ? ex.trail : new Uint8Array(n), connectorMask: ex ? ex.connectorMask : new Uint8Array(n), newLand: ex ? ex.newLand : new Uint8Array(n),
    obstacle: ex ? ex.obstacle : new Uint8Array(n), connectors: ex ? ex.connectors : [],
    safeCells, cityCells: safeCells, mainCells, maxDist: Math.max(1, maxDist) };
}

export function cellOf(nav, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return -1;
  const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch);
  return cx < 0 || cy < 0 || cx >= nav.gw || cy >= nav.gh ? -1 : cy * nav.gw + cx;
}
export function cellCenter(nav, i) {
  return [(nav.ox || 0) + ((i % nav.gw) + .5) * nav.cw, (nav.oy || 0) + (((i / nav.gw) | 0) + .5) * nav.ch];
}
export function walkable(nav, x, y) {
  return Number.isFinite(x) && Number.isFinite(y); // dot33 Huy: tat ca map khong vat can, di xuyen moi vat/tuong/nuoc
}
// Tran cap quai gan thanh: sat cong cap thap, xa thanh moi leo toi dai vung (test live: cong nam cap 300+).
export function capCapGanThanh(nav, x, y) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 12;
  const i = cellOf(nav, x, y);
  let frac;
  if (i >= 0 && nav.dist && nav.dist[i] >= 0) frac = nav.dist[i] / (nav.maxDist || 90420);
  else if (i >= 0 && nav.dist) { // ô chặn: ngoại suy từ ô biên gần nhất, không nhảy bậc Euclid
    let bd = -1;
    outer: for (let r = 1; r <= 24; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const X = (i % nav.gw) + dx, Y = ((i / nav.gw) | 0) + dy;
      if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh) continue;
      const j = Y * nav.gw + X; if (nav.dist[j] >= 0) { bd = nav.dist[j]; break outer; }
    }
    frac = bd >= 0 ? bd / (nav.maxDist || 90420) : Math.min(1, Math.hypot(x - 15661, (y - 9985) * 2) / 65000);
  } else frac = Math.min(1, Math.hypot(x - 15661, (y - 9985) * 2) / 65000);
  return Math.min(LEVEL_MAX, Math.round(10 + 989 * Math.pow(Math.max(0, frac), 1.6))); // đợt3: leo chậm gần thành, không nhảy 100+ sát cổng
}
// Cấp quái theo dải hẹp của bãi (meta.levelLo..levelHi nướng ở bakeHabitats, tăng dần theo
// khoảng cách tâm bãi): trong cùng bãi chênh tối đa bề rộng dải (6-16), quái thường luôn
// <= trần vùng - BOSS_GAP, thủ lĩnh đúng trần vùng. Không có meta thì theo khoảng cách điểm,
// vẫn kẹp trần vùng - BOSS_GAP. Vành 11 không quái -> cấp 0.
export function capQuaiTai(nav, x, y, idx = 0, count = 8, boss = false, meta = null) {
  const i = cellOf(nav, x, y), ring = i >= 0 && nav.ring ? (nav.ringGeo || nav.ring)[i] : 0;
  if (ring === TOTAL_RINGS) return 0;
  const R = ring >= 1 && ring <= MONSTER_RINGS ? RINGS[ring - 1] : null;
  if (boss && R) return R.hi; // thủ lĩnh đúng trần dải vùng (vùng 10 = 999, vùng 7 = 700)
  if (meta && meta.levelLo != null && meta.ring === ring) {
    const drift = (capCapGanThanh(nav, x, y) - (meta.capCenter || 0)) * .12; // trong bãi leo nhẹ theo khoảng cách
    return Math.max(meta.levelLo, Math.min(meta.levelHi, Math.round(meta.levelCenter + drift)));
  }
  const cap = capCapGanThanh(nav, x, y);
  return Math.max(1, Math.min(R ? R.hi - BOSS_GAP : LEVEL_MAX, cap));
}
export function speciesHomes(id) {
  const out = [];
  for (let r = 1; r <= MONSTER_RINGS; r++) { const idx = HABITATS[r - 1].findIndex((h) => h.mon === id); if (idx >= 0) out.push({ ring: r, idx, band: speciesBand(r, idx) }); }
  return out;
}
export function ringAt(nav, x, y) {
  const i = cellOf(nav, x, y);
  if (i >= 0) return (nav.ringGeo || nav.ring)[i]; // dot33 dung tren vat can van dung vanh
  return nav.frontier ? TOTAL_RINGS : -1; // ngoài biên đất vật lý = vành 11 sương bí ẩn/vô tận
}
export function snapWalkable(nav, x, y, maxCells = 80) {
  if (walkable(nav, x, y)) return { x, y, i: cellOf(nav, x, y) };
  const cx = Math.floor((x - (nav.ox || 0)) / nav.cw), cy = Math.floor((y - (nav.oy || 0)) / nav.ch);
  for (let r = 0; r <= maxCells; r++) {
    let best = null, bd = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const X = cx + dx, Y = cy + dy;
      if (X < 0 || Y < 0 || X >= nav.gw || Y >= nav.gh) continue;
      const i = Y * nav.gw + X; if (!nav.walk[i]) continue;
      const [px, py] = cellCenter(nav, i), d = ldist(x, y, px, py);
      if (d < bd) { bd = d; best = { x: px, y: py, i }; }
    }
    if (best) return best;
  }
  return null;
}
export function clearLine(nav, ax, ay, bx, by) { return true; } // dot33 khong vat can

// A* NavMesh + waypoint smoothing. Trần nút bảo vệ khung hình (tick budget).
export function findPath(nav, ax, ay, bx, by, maxNodes = 60000) {
  return [{ x: bx, y: by }]; // dot33 khong vat can: di thang
  const start = snapWalkable(nav, ax, ay), goal = snapWalkable(nav, bx, by);
  if (!start || !goal) return null;
  if (clearLine(nav, start.x, start.y, goal.x, goal.y)) return [{ x: goal.x, y: goal.y }];
  if (start.i < 0 || goal.i < 0) return null; // vùng vô tận: manager lập đường cục bộ riêng
  const gw = nav.gw, gh = nav.gh, n = gw * gh;
  const g = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n);
  const heap = new Heap(); g[start.i] = 0; heap.push(0, start.i);
  const gx = goal.i % gw, gy = (goal.i / gw) | 0;
  let seen = 0, found = false;
  while (heap.size && seen++ < maxNodes) {
    const i = heap.pop(); if (closed[i]) continue; closed[i] = 1;
    if (i === goal.i) { found = true; break; }
    const x = i % gw, y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
      const j = Y * gw + X; if (!nav.walk[j] || closed[j]) continue;
      if (dx && dy && !(nav.walk[y * gw + X] && nav.walk[Y * gw + x])) continue;
      const ng = g[i] + Math.hypot(dx * nav.cw, dy * nav.ch * 2);
      if (ng < g[j]) { g[j] = ng; from[j] = i; heap.push(ng + Math.hypot((X - gx) * nav.cw, (Y - gy) * nav.ch * 2), j); }
    }
  }
  if (!found && !closed[goal.i]) return null;
  const cells = []; let cur = goal.i;
  while (cur >= 0) { cells.push(cur); if (cur === start.i) break; cur = from[cur]; }
  cells.reverse();
  const pts = cells.map((i) => { const [x, y] = cellCenter(nav, i); return { x, y }; });
  const out = []; let anchor = { x: start.x, y: start.y };
  for (let i = 1; i < pts.length; i++) {
    if (!clearLine(nav, anchor.x, anchor.y, pts[i].x, pts[i].y)) { out.push(pts[i - 1]); anchor = pts[i - 1]; }
  }
  out.push({ x: goal.x, y: goal.y });
  return out;
}

export class SpatialHash {
  constructor(cell = 768) { this.cell = cell; this.map = new Map(); }
  clear() { this.map.clear(); }
  key(x, y) { return Math.floor(x / this.cell) + "_" + Math.floor(y / this.cell); }
  insert(o) { const k = this.key(o.x, o.y); let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(o); }
  query(x, y, w, h, out = []) {
    const x0 = Math.floor(x / this.cell), y0 = Math.floor(y / this.cell);
    const x1 = Math.floor((x + w) / this.cell), y1 = Math.floor((y + h) / this.cell);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const a = this.map.get(cx + "_" + cy); if (a) for (const o of a) out.push(o);
    }
    return out;
  }
}

export class Pool {
  constructor(make) { this.make = make; this.free = []; this.active = []; }
  spawn(init) { const o = this.free.pop() || this.make(); init(o); o._dead = false; this.active.push(o); return o; }
  update(fn) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const o = this.active[i]; fn(o);
      if (o._dead) { this.active.splice(i, 1); this.free.push(o); }
    }
  }
}

// LOD Unity-style: 0 đầy đủ, 1 giảm nhãn/hiệu ứng, 2 chỉ thân, 3 ngủ/interest xa.
export function lodLevel(distance, density = 0) {
  if (distance < 900 && density < 70) return 0;
  if (distance < 1600) return 1;
  if (distance < 2600) return 2;
  return 3;
}

// Tick chia lát: mỗi khung chỉ xử lý một lát, ngân sách mili-giây.
export class TickSlicer {
  constructor(items, budgetMs = 2) { this.items = items; this.i = 0; this.budgetMs = budgetMs; }
  run(fn, now = () => performance.now()) {
    const t0 = now(); let done = 0;
    while (this.items.length && done < this.items.length) {
      fn(this.items[this.i % this.items.length], this.i);
      this.i++; done++;
      if (now() - t0 >= this.budgetMs) break;
    }
    return done;
  }
}

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
