// Angka "terjual" per produk untuk panel produk v5 — C137.4 (pemilik, 18 Nov 2026):
//   "sold vs total review itu jomplang, dan aneh. buat angka sold sereal mungkin dengan logika, dari bintang,
//    berapa orang review apabila bintang xx.xx, berapa normalnya barang yang review sedikit bisa mendapatkan pembelian banyak."
//
// Sumber (dari yang paling nyata):
//   1. NYATA  — pesanan HIG (admlistdata), semua kanal, status bukan Dibatalkan, sejak 19 Mar 2025
//               (data/private/hig-terjual.txt, diekspor lewat MCP mysql; file itu tidak pernah online).
//   2. PERKIRAAN untuk masa SEBELUM HIG (2019 – Mar 2025), hanya kanal yang meninggalkan bukti ulasan:
//        Tokopedia: ulasan "lebih dari 1 tahun lalu" ÷ tingkat ulasan lama − pesanan Tokopedia HIG sebelum 13 Nov 2025
//        Blibli:    ulasan bertanggal sebelum 19 Mar 2025 ÷ tingkat ulasan Blibli
//        Shopee:    ulasan bertanggal sebelum 19 Mar 2025 ÷ tingkat ulasan Shopee (C138: salinan Shopee lengkap, 2.432 ulasan sejak 2018)
//      Ulasan dibobot bintang: pembeli kecewa lebih sering menulis ulasan daripada pembeli puas,
//      jadi satu ulasan bintang 5 mewakili lebih banyak pembeli diam daripada satu ulasan bintang 1.
//      Pesanan → unit memakai unit per pesanan marketplace produk itu sendiri (HIG).
//   Penjualan langsung (situs, transfer, toko) sebelum 2025 TIDAK ditebak — tidak ada buktinya. Angka cenderung di bawah kenyataan.
//
// Jalankan: node tools/reviews/sold.mjs   (sesudah tools/reviews/build.mjs). Menulis "sold" ke data/reviews/index.json.
import fs from "node:fs";

const ROOT = new URL("../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1");
const OUT = ROOT + "data/reviews";

// ---------- tingkat ulasan per pesanan (kalibrasi dari data nyata 13 Nov 2025 – 18 Nov 2026) ----------
const RATE = {
  tNow: 248 / 1622,   // Tokopedia setahun terakhir: 15,3 % (sesudah aplikasi Tokopedia bergabung TikTok Shop, 2024)
  s: 889 / 2281,      // Shopee toko XIONCO, 19 Mar 2025 – 18 Nov 2026: 889 ulasan / 2.281 baris pesanan HIG (SHOPEE_XIONCO + nama kanal
                      // lama SHOPEE, SHOPEE_Platform; toko EACH & HARDWARE tidak ikut) = 39 % (koin untuk ulasan). C138: salinan Shopee lengkap.
  b: 12 / 41,         // Blibli sejak Mar 2025: 29 %
  tOld: 0.25,         // Tokopedia 2019–2025: dipakai 25 %, di antara Tokopedia kini (15 %) dan Shopee/Blibli (29 %).
                      // Sengaja lebih tinggi dari 15 % → perkiraan pesanan lama lebih kecil (tidak menggelembungkan angka).
};
// bobot bintang = seberapa lebih mungkin pembeli dengan pengalaman itu menulis ulasan dibanding pembeli puas (bintang 5)
const W = { 5: 1, 4: 1.25, 3: 1.5, 2: 2, 1: 2.5 };
const HIG_START = "2025-03-19";

// ---------- produk katalog ↔ nama barang di HIG ----------
const MAP = {
  kyrios: [/^GUISE KYRIOS 3 Seater$/], "kyrios-1-seater": [/^GUISE KYRIOS 1 Seater$/],
  guise: [/^GUISE 3 Seaters$/], "guise-2-seater": [/^GUISE 2 Seaters$/], "guise-1-seater": [/^GUISE 1 Seater$/],
  "guise-sofa-set-l-3-2": [/^GUISE SET$/], "guise-ottoman": [/^Guise - Ottoman$/], "guise-storage-bench": [/^GUISE - Storage Bench$/],
  cameo: [/^CAMEO$/], astral: [/^ASTRAL 1 Seater$/], "astral-2-seater": [/^ASTRAL 2 Seaters$/], "astral-3-seater": [/^ASTRAL 3 Seaters$/],
  "astral-ottoman": [/^ASTRAL - Ottoman$/], orycto: [/^ORYCTO/], canis: [/^CANIS$/],
  eorde: [/^EORDE - Sofa Sectional/], "eorde-sofa-bed-futon-sleeper-minimalis": [/^EORDE$/],
  "eorde-coffee-table": [/^EORDE - Coffee Table$/], "eorde-curio-tv-cabinet": [/^EORDE - TV Cabinet$/],
  nora: [/^NORA Dining Chair$/], "nora-bar-stool": [/^NORA Bar Stool$/], "nora-dining-table": [/^NORA - Dining Table$/],
  geom: [/^GEOM$/], verk: [/^VERK /], hout: [/^HOUT$/], "hout-portable-coffee-table": [/^HOUT \| Portable/],
  trapezo: [/^TRAPEZO$/], "rouled-nested-coffee-table": [/^ROULED /],
  cubixct: [/^CUBIX Coffee Table/], "cubix-series-meja-sudut-side": [/^CUBIX Meja Sudut/],
  "cubix-series-ottoman-kayu-terang": [/^CUBIX 1 Seater Ottoman/], "cubix-series-1-seater-al-kayu-terang": [/^CUBIX 1 Seater AL/],
  "cubix-series-1-seater-ac-kayu-terang": [/^CUBIX 1 Seater AC/], "cubix-series-2-seater-ac-ac-kayu-terang": [/^CUBIX 2 Seaters/],
  "cubix-series-3-seaters-ac-al-ac-kayu-terang": [/^CUBIX 3 Seaters/],
  "cubix-series-throw-pillow-b": [/^CUBIX Bantal Besar$/], "cubix-series-throw-pillow-set": [/^CUBIX Bantal Set$/],
  arze: [/^ARZE$/], l7: [/^L7$/], recta: [/^RECTA (Black|Gold|Silver)$/], pluq: [/^PLUQ$/], hexter: [/^HEXTER/],
  "recta-st62020": [/^RECTA ST62020$/], "recta-st62022": [/^RECTA ST62022$/],
  "recta-w-series-sb-62011-sideboard-buffet-lemari-cabinet-industrial-xionco": [/^RECTA W Series - Sideboard/],
  somno: [/^SOMNO \d+cm/], "somno-bed-pillow": [/^SOMNO BED PILLOW/], "somno-bed-pillow-king-size": [/^SOMNO BED PILLOW - King/],
  poel: [/^POEL \d+cm$/], "poel-platform-bed-no-headrest": [/^POEL no headrest/],
  "poel-modular-wardrobe": [/^POEL - Modular Wardrobe/], "poel-modular-cabinet": [/^POEL - Modular Cabinet/],
  syme: [/^SYME/], qaztac: [/^QAZTAC/], lucid: [/^LUCID$/], "gliza-tv-cabinet-stand": [/^GLIZA$/], "ietei-coffee-table": [/^IETEI$/],
  "shusio-5-shoe-storage-bench-minimalis": [/^SHUSIO 5/], "aobo-cabinet-and-wardrobe": [/^AOBO/],
  uruz: [/^URUZ II Steel/], "uruz-sofa-bed": [/^URUZ SOFA BED$/], kyoukai: [/^KYOUKAI/],
  vazra: [/^VAZRA - Switch Outlet/], vazratrack: [/^VAZRA - SOCKET/],
  "vazra-rechargeable-usb-type-c-aa-battery-baterai": [/^VAZRA - \d Rechargeable USB Type C AA$/],
  "vazra-rechargeable-usb-type-c-aaa-battery-baterai": [/^VAZRA - \d Rechargeable USB Type C AAA$/],
  "lophus-bar-stool": [/^LOPHUS - Bar Stool$/], "lophus-dining-chair": [/^LOPHUS - Dining Chair$/],
  azedra: [/^Azedra$/], "barione-1-seater": [/^Barione- 1 Seater$/], "barione-3-seater": [/^Barione- 3 Seater$/],
  "capra-deluxe-1s": [/^CAPRA DELUXE - 1 Seater/], "capra-deluxe-2s": [/^CAPRA DELUXE - 2 Seater/], "capra-deluxe-3s": [/^CAPRA DELUXE - 3 Seater/],
  "capra-deluxe-ottoman": [/^CAPRA DELUXE - Ottoman$/], "capra-signature-1s": [/^CAPRA SIGNATURE - 1 Seater$/],
  "capra-signature-2s": [/^CAPRA SIGNATURE - 2 Seater$/], "capra-signature-3s": [/^CAPRA SIGNATURE - 3 Seater$/],
  "tesse-kursi-puff-ottoman": [/^TESSE/], "rhombio-puff-ottoman": [/^RHOMBIO/], "aieru-wood-dining-stool": [/^AIERU/],
  "stax-minimalis-stackable-chair": [/^STAX/], "delune-series-sw04": [/^DE LUNE Series \| SW04/], "delune-series-sw14": [/^DE LUNE Series \| SW14/],
  "sf2s-x58": [/^SF2S X58$/], "sf2s-084": [/^SF2S 084$/], "sf3s-027": [/^SF3s 027$/], "sf3s-042": [/^SF3s 042$/], "sf3s-048": [/^SF3s 048$/],
  "sf3s-124": [/^SF3s 124$/], "sf3s-142": [/^SF3s 142$/], "sf3s-x07": [/^SF3S X07$/], "sf3s-x24": [/^sf3s x24$/i],
  aether: [/^AETHER - CLOUD K60$/], "aether-cloud-k100": [/^AETHER - CLOUD K100$/], "aether-k40": [/^AETHER - HILL K40$/],
  "aether-standing-side-floor-lamp": [/^AETHER - STANDING$/], "aether-series-sky-b83": [/^AETHER - Sky B83$/],
  "aether-series-cloud-r7": [/^AETHER - Cloud R7 /], "aether-series-cloud-rx7": [/^AETHER - Cloud RX7 /], "aether-series-cloud-m1": [/^AETHER - Cloud M1$/],
  "aether-series-magnetic-track-light": [/^AETHER - Track Light - (Floodlight|Folding|Grille|Spotlight)/],
  "aether-series-sky-z1": [/^AETHER - Sky Z1$/], "aether-sky-r150": [/^AETHER - SKY R150$/], "aether-sky-r100": [/^AETHER - SKY R100$/],
  "aether-sky-v3": [/^AETHER - Sky V3$/], "aether-series-sky-v2": [/^AETHER - Sky V2$/], "aether-sky-v1-ceiling-lamp": [/^AETHER - SKY V1/],
  "aether-cloud-ae2": [/^AETHER CLOUD - AE2$/], "aether-cloud-ae8": [/^AETHER CLOUD - AE8$/], "aether-cloud-b83": [/^AETHER CLOUD - B83$/],
  "aether-cloud-q1": [/^AETHER CLOUD - Q1$/], "aether-cloud-sq2": [/^AETHER CLOUD - SQ2$/],
  "aether-terra-x4": [/^AETHER TERRA - X4$/], "aether-terra-x3": [/^AETHER TERRA -X3$/],
  "void-terra-s88": [/^VOID TERRA - S88/], "void-sky-s7": [/^VOID SKY - S7$/], "void-sky-s8": [/^VOID SKY - S8$/], "void-sky-s9": [/^VOID SKY - S9$/],
  "void-sky-v4": [/^VOID SKY - V4$/], "void-sky-vg1": [/^VOID CLOUD - VG1$/], "void-cloud-gk-100": [/^VOID CLOUD - GK100$/],
  "void-cloud-bg7": [/^VOID CLOUD - BG7$/], "void-cloud-g8": [/^VOID CLOUD - G8$/], "void-cloud-sg1": [/^VOID CLOUD - SG1$/],
  "void-cloud-cl03": [/^VOID CLOUD - CLO3$/], "void-cloud-az8": [/^VOID CLOUD - AZ8$/], "void-cloud-g2": [/^VOID CLOUD - G2$/],
  "void-series-sky-b9": [/^VOID - Sky B9$/], "void-series-sky-b29": [/^VOID - Sky B29$/], "void-series-sky-b10": [/^VOID - Sky B10$/],
  "void-series-sky-w21": [/^VOID - Sky W21$/], "void-series-sky-b8": [/^VOID - Sky B8 /], "void-series-cloud-g1": [/^VOID - Cloud G1$/],
  "oz-floor-lamp-stand": [/^Lampu Stand OZ/], "mieru-round-wall-mirror": [/^MIERU/],
  "trash-bin-each": [/^EACH - TRASH BIN$/], "clothes-hanger-each": [/^EACH - CLOTHES HANGER$/], "powerbank-each": [/POWERBANK/],
  "ramen-bowl-each": [/^EACH - RAMEN BOWL/], "bed-pillow-each": [/^EACH - BED PILLOW$/], "bidet-spray-each": [/^EACH - BIDET SPRAY$/],
  "botol-minum-pintar-each": [/^EACH - Botol Minum/], "plate-each": [/^EACH - PLATE$/], "tissue-box-each": [/^EACH - TISSUE BOX/],
  "charger-each": [/^EACH - Fast Charging/], "folding-umbrella-each": [/^EACH - FOLDING UMBRELLA$/],
  "storage-tray-each": [/^(EACH - )?STORAGE TRAY/], "drinking-glass-each": [/^EACH - DRINKING GLASS$/], "earphone-each": [/^EACH - EARPHONE$/],
  "acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Emerald/],
  "acrylic-mirror-inferno-red-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Red/],
  "acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Gold/],
  "acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Bronze/],
  "acrylic-mirror-ocean-blue-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Blue/],
  "acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin": [/^SVALINN - Silver/],
  "acrylic-mirror-rose-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Rose Gold/],
  "acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Black/],
  "acrylic-mirror-natural-brown-122-x-244-cm-thickness-1-mm-akrilik-cermin": [/^SVALINN - Brown/],
};

// ---------- baca data ----------
const HIG = fs.readFileSync(ROOT + "data/private/hig-terjual.txt", "utf8").split("\n")
  .filter((l) => l && !l.startsWith("#"))
  .map((l) => { const a = l.split("|"); const k = a.length - 4; return { i: a.slice(0, k).join("|").trim(), q: +a[k], t1: +a[k + 1], mo: +a[k + 2], mq: +a[k + 3] }; });
const cat = fs.readFileSync(ROOT + "v5/js/catalog.js", "utf8").match(/XV\.PRODUCTS = (\[.*?\]);\n/s);
const PRODUCTS = JSON.parse(cat[1]);
const ixFile = OUT + "/index.json", IX = JSON.parse(fs.readFileSync(ixFile, "utf8"));

const used = new Set(), sold = {}, rows = [];
for (const p of PRODUCTS) {
  const re = MAP[p.id] || [], hits = HIG.filter((h) => re.some((r) => r.test(h.i)));
  hits.forEach((h) => used.add(h.i));
  const H = hits.reduce((a, h) => ({ q: a.q + h.q, t1: a.t1 + h.t1, mo: a.mo + h.mo, mq: a.mq + h.mq }), { q: 0, t1: 0, mo: 0, mq: 0 });
  let R = []; try { R = JSON.parse(fs.readFileSync(`${OUT}/${p.id}.json`, "utf8")); } catch {}
  const w = (r) => 1 / (W[r.r] || 1);
  const tOld = R.filter((r) => r.s === "t" && r.q === "<").reduce((a, r) => a + w(r), 0);
  const bOld = R.filter((r) => r.s === "b" && r.d < HIG_START).reduce((a, r) => a + w(r), 0);
  const sOld = R.filter((r) => r.s === "s" && r.d < HIG_START).reduce((a, r) => a + w(r), 0);   // C138: ulasan Shopee 2018 – Mar 2025
  // unit per pesanan marketplace (nyata). Untuk perkiraan masa lalu: hanya bila ≥ 20 pesanan (satu pesanan grosir tidak boleh
  // melipatgandakan masa lalu, mis. ASTRAL 1 Seater 62 unit / 10 pesanan) dan paling banyak 2 — kecuali barang kecil yang memang dijual per paket.
  const uq0 = H.mo ? H.mq / H.mo : 1, small = /-each$|throw-pillow|vazra-rechargeable/.test(p.id);
  const uq = H.mo >= 20 ? (small ? uq0 : Math.min(uq0, 2)) : 1;
  const preT = Math.max(0, tOld / RATE.tOld - H.t1);          // pesanan Tokopedia sebelum HIG
  const preB = bOld / RATE.b;
  const preS = sOld / RATE.s;                                  // pesanan Shopee sebelum HIG
  const est = Math.round((preT + preB + preS) * uq);
  const total = Math.max(H.q + est, R.length);                // setiap ulasan = minimal satu pembelian
  if (total > 0 && p.status !== "arsip") sold[p.id] = total;
  rows.push([p.id, R.length, IX.items[p.id] ? IX.items[p.id].avg : "", H.q, est, total, uq0.toFixed(2) + (uq !== uq0 ? "→" + uq.toFixed(2) : "")]);
}

// produk yang sama tampil dua kali di katalog → angka sama
const ALIAS = { rouled: "rouled-nested-coffee-table" };
for (const [a, b] of Object.entries(ALIAS)) if (sold[b]) sold[a] = sold[b];
IX.sold = sold;
IX.soldNote = "C137.4/C138: HIG nyata sejak 19 Mar 2025 + perkiraan sebelum itu dari ulasan Tokopedia/Shopee/Blibli lama (tools/reviews/sold.mjs)";
fs.writeFileSync(ixFile, JSON.stringify(IX));

if (process.argv.includes("--tabel")) {
  console.log("id | ulasan | bintang | HIG nyata | perkiraan lama | terjual | unit/pesanan");
  rows.filter((r) => r[1] || r[3]).sort((a, b) => b[5] - a[5]).forEach((r) => console.log(r.join(" | ")));
}
const unused = HIG.filter((h) => !used.has(h.i));
console.log(`terjual ditulis untuk ${Object.keys(sold).length} produk · barang HIG tak terpetakan: ${unused.map((h) => h.i + " (" + h.q + ")").join(", ") || "-"}`);
