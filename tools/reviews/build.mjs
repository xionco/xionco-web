// Ulasan marketplace → data situs (Ledger Draft 11 K2, K6; C132).
// Baca salinan mentah data/source/ulasan/<mp>/raw/*.json, cocokkan produk marketplace ke id katalog (data/products.json),
// buang duplikat, lalu tulis:
//   data/reviews/index.json        ringkasan per produk (jumlah, rata-rata, bintang, foto, sumber)
//   data/reviews/<id>.json         semua ulasan produk itu, terbaru dulu
//   data/source/ulasan/peta.json   peta nama marketplace → id katalog (yang tidak cocok: null)
//   data/source/ulasan/media-jobs.json  daftar foto/video yang perlu dibuat WebP (tools/reviews/media.py)
// node tools/reviews/build.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "../..");
const SRC = ROOT + "/data/source/ulasan";
const OUT = ROOT + "/data/reviews";
const products = JSON.parse(fs.readFileSync(ROOT + "/data/products.json", "utf8")).items;
const ids = new Set(products.map((p) => p.id));
const bliName = JSON.parse(fs.readFileSync(SRC + "/blibli/nama-sku.json", "utf8"));

// ---------- 1. peta nama marketplace → id katalog (urutan penting: yang khusus dulu) ----------
const R = [
  [/x\s*-\s*coin/, "x-coin"],
  [/kyrios.*(1 seater|1 dudukan)/, "kyrios-1-seater"],
  [/kyrios/, "kyrios"],
  [/guise.*(set l|l set|letter l|sofa l\b)/, "guise-sofa-set-l-3-2"],
  [/guise.*storage bench/, "guise-storage-bench"],
  [/guise.*ottoman/, "guise-ottoman"],
  [/guise.*(2 seater|2 dudukan)/, "guise-2-seater"],
  [/guise.*(single|1 dudukan|1 seater)/, "guise-1-seater"],
  [/guise/, "guise"],
  [/astral.*ottoman/, "astral-ottoman"],
  [/astral.*(2 seat|dua dudukan|2 dudukan)/, "astral-2-seater"],
  [/astral.*(single|satu dudukan|1 dudukan|1 seater)/, "astral"],
  [/astral/, "astral-3-seater"],
  [/capra/, "@capra"],
  [/cubix.*(side table|meja sudut)/, "cubix-series-meja-sudut-side"],
  [/cubix.*(meja tamu|coffee table)/, "cubixct"],
  [/cubix.*(pillow set|bantal throw pillow set)/, "cubix-series-throw-pillow-set"],
  [/cubix.*(pillow|bantal)/, "cubix-series-throw-pillow-b"],
  [/cubix.*ottoman/, "cubix-series-ottoman-kayu-terang"],
  [/cubix.*(3 seater|3 seaters|ac al ac|3 dudukan)/, "cubix-series-3-seaters-ac-al-ac-kayu-terang"],
  [/cubix.*(ac,\s*ac|ac ac|2 seater|2 dudukan)/, "cubix-series-2-seater-ac-ac-kayu-terang"],
  [/cubix.*(\(al\)|armless)/, "cubix-series-1-seater-al-kayu-terang"],
  [/cubix.*(\(ac\)|armchair)/, "cubix-series-1-seater-ac-kayu-terang"],
  [/orycto/, "orycto"], [/canis/, "canis"], [/cameo/, "cameo"],
  [/eorde.*sofa ?bed/, "eorde-sofa-bed-futon-sleeper-minimalis"],
  [/barione.*3 seater/, "barione-3-seater"], [/barione/, "barione-1-seater"],
  [/tesse/, "tesse-kursi-puff-ottoman"], [/rhombio/, "rhombio-puff-ottoman"],
  [/rouled/, "rouled-nested-coffee-table"], [/recta/, "recta"], [/\bhout\b/, "hout"], [/pluq/, "pluq"],
  [/\barze\b/, "arze"], [/\bl7\b/, "l7"], [/\bverk\b/, "verk"], [/\bgeom\b/, "geom"], [/hexter/, "hexter"], [/ietei/, "ietei-coffee-table"],
  [/nora.*bar stool/, "nora-bar-stool"], [/nora.*dining table/, "nora-dining-table"], [/\bnora\b/, "nora"],
  [/lophus.*dining chair/, "lophus-dining-chair"],
  [/gliza/, "gliza-tv-cabinet-stand"], [/qaztac/, "qaztac"], [/\bsyme\b/, "syme"], [/\blucid\b/, "lucid"],
  [/poel.*wardrobe/, "poel-modular-wardrobe"], [/\bpoel\b/, "poel"],
  [/somno.*pillow/, "somno-bed-pillow"], [/somno/, "somno"],
  [/uruz/, "uruz"], [/kyoukai/, "kyoukai"], [/regale/, "regale"],
  [/vazra.*\baaa\b/, "vazra-rechargeable-usb-type-c-aaa-battery-baterai"],
  [/vazra.*\baa\b/, "vazra-rechargeable-usb-type-c-aa-battery-baterai"],
  [/vazra.*power track/, "vazratrack"], [/vazra/, "vazra"],
  [/aether.*standing side floor/, "aether-standing-side-floor-lamp"],
  [/terra.*x4/, "aether-terra-x4"], [/k100/, "aether-cloud-k100"], [/k60/, "aether"], [/k40/, "aether-k40"],
  [/sky v1/, "aether-sky-v1-ceiling-lamp"], [/r150/, "aether-sky-r150"], [/r100/, "aether-sky-r100"],
  [/cloud\s*-?\s*q1/, "aether-cloud-q1"], [/sky z1/, "aether-series-sky-z1"], [/sky v2/, "aether-series-sky-v2"],
  [/rx7/, "aether-series-cloud-rx7"], [/cloud r7/, "aether-series-cloud-r7"],
  [/aether.*sky b83/, "aether-series-sky-b83"], [/cloud\s*-?\s*b83/, "aether-cloud-b83"],
  [/magnetic track/, "aether-series-magnetic-track-light"], [/cloud m1/, "aether-series-cloud-m1"],
  [/\bae8\b/, "aether-cloud-ae8"], [/\bae2\b/, "aether-cloud-ae2"], [/\bsq2\b/, "aether-cloud-sq2"],
  [/w21/, "void-series-sky-w21"], [/cloud g1/, "void-series-cloud-g1"], [/\bvg1\b/, "void-sky-vg1"], [/cl03/, "void-cloud-cl03"],
  [/\bsg1\b/, "void-cloud-sg1"], [/sky\s*-\s*v4/, "void-sky-v4"], [/sky\s*-\s*s8/, "void-sky-s8"], [/void.*sky b8\b/, "void-series-sky-b8"],
  [/\bbg7\b/, "void-cloud-bg7"], [/\bb29\b/, "void-series-sky-b29"],
  [/\boz\b/, "oz-floor-lamp-stand"],
  [/clothes hanger/, "clothes-hanger-each"], [/trash bin/, "trash-bin-each"], [/bed pillow/, "bed-pillow-each"],
  [/earphone/, "earphone-each"], [/folding umbrella/, "folding-umbrella-each"], [/botol minum/, "botol-minum-pintar-each"],
  [/tissue box/, "tissue-box-each"], [/charger/, "charger-each"], [/powerbank/, "powerbank-each"], [/^plate\b/, "plate-each"],
  [/ramen bowl/, "ramen-bowl-each"],   // C138: ramen bowl hanya punya ulasan Shopee
  [/drinking glass/, "drinking-glass-each"], [/bidet/, "bidet-spray-each"], [/storage tray/, "storage-tray-each"],
];
function capra(v) {
  const s = String(v || "").toLowerCase(), dl = /deluxe/.test(s);
  if (/ottoman/.test(s)) return "capra-deluxe-ottoman";
  const n = (s.match(/([123])\s*seat/) || [])[1] || "3";
  return (dl ? "capra-deluxe-" : "capra-signature-") + n + "s";
}
function mapId(name, varian) {
  const n = String(name || "").toLowerCase().replace(/\s+/g, " ");
  if (!n.trim()) return null;
  for (const [re, id] of R) if (re.test(n)) {
    const out = id === "@capra" ? capra((/deluxe/.test(n) && !/sign/i.test(varian || "") ? "deluxe " : "") + (varian || "")) : id;
    if (!ids.has(out)) throw new Error("id tidak ada di katalog: " + out);
    return out;
  }
  return null;
}

// ---------- 2. baca & buang duplikat ----------
const MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const files = {
  tokopedia: (f) => /-5\d{3}-5\d{3}\.json$/.test(f),   // salinan API; file uji DOM lama diabaikan
  blibli: () => true,
  shopee: () => true,
};
const seen = new Set(), all = [], peta = {};
for (const mp of Object.keys(files)) {
  const dir = `${SRC}/${mp}/raw`;
  const list = fs.readdirSync(dir).filter(files[mp]).sort((a, b) => parseInt(a.split("-")[2]) - parseInt(b.split("-")[2]));
  let ord = 0;
  for (const f of list) for (const r of JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"))) {
    const k = mp + ":" + r.id;
    if (seen.has(k)) continue;
    seen.add(k); ord++;
    const name = mp === "blibli" ? r.product || bliName[r.productID] : r.product;
    const pid = mapId(name, r.varian);
    peta[mp + " | " + name] = pid;
    all.push({ mp, ord, pid, r });
  }
}

// ---------- 3. tanggal: Shopee & Blibli pasti; Tokopedia relatif dari hari salin ----------
function dateOf(mp, r) {
  if (mp !== "tokopedia") { const d = String(r.time).slice(0, 10); return { d, q: "" }; }
  const base = new Date(new Date(r.readAt || "2026-11-17").toISOString().slice(0, 10) + "T00:00:00Z"), t = String(r.time), n = +(t.match(/\d+/) || [1])[0];
  const d = new Date(base);
  if (/minggu/.test(t)) d.setUTCDate(d.getUTCDate() - 7 * n);
  else if (/hari/.test(t)) d.setUTCDate(d.getUTCDate() - n);
  else if (/bulan/.test(t)) d.setUTCMonth(d.getUTCMonth() - n);
  else if (/tahun/.test(t)) d.setUTCFullYear(d.getUTCFullYear() - n);
  return { d: d.toISOString().slice(0, 10), q: /lebih dari/i.test(t) ? "<" : /bulan|tahun/.test(t) ? "m" : "" };
}
const SRCK = { tokopedia: "t", shopee: "s", blibli: "b" };
const by = {}, jobs = [];
for (const { mp, ord, pid, r } of all) {
  if (!pid) continue;
  const { d, q } = dateOf(mp, r);
  const media = (r.media || []).map((f) => {
    const vid = /\.mp4$/.test(f), base = f.replace(/\.\w+$/, "");
    jobs.push({ src: `${mp}/media/${f}`, pid, base, vid });
    return vid ? { v: base + ".mp4" } : { i: base };
  });
  (by[pid] = by[pid] || []).push({
    s: SRCK[mp], r: +r.rating || 0, d, q, o: ord,
    n: String(r.name || "").trim() || "Pembeli", a: !!r.anon,
    v: String(r.varian || "").trim(), t: String(r.text || "").trim(),
    re: String(r.reply || "").trim(),
    m: media,
  });
}

// ---------- 4. tulis ----------
fs.mkdirSync(OUT, { recursive: true });
// angka "terjual" (tools/reviews/sold.mjs, C137.4) disimpan ulang; jalankan sold.mjs lagi sesudah build agar ikut ulasan baru
const keep = (() => { try { const o = JSON.parse(fs.readFileSync(`${OUT}/index.json`, "utf8")); return { sold: o.sold, soldNote: o.soldNote }; } catch { return {}; } })();
for (const f of fs.readdirSync(OUT)) if (f.endsWith(".json")) fs.unlinkSync(`${OUT}/${f}`);
const index = {};
for (const pid of Object.keys(by).sort()) {
  // urutan: ada foto/video dulu (pemilik C121.2: foto paling penting), lalu ada teks, lalu sisanya; masing-masing terbaru dulu
  const rank = (x) => (x.m.length ? 0 : x.t ? 1 : 2);
  const L = by[pid].sort((a, b) => rank(a) - rank(b) || (b.d > a.d ? 1 : b.d < a.d ? -1 : a.o - b.o));
  const st = [0, 0, 0, 0, 0], src = {};
  let sum = 0, ph = 0, wm = 0;
  for (const x of L) { if (x.r) { st[5 - x.r]++; sum += x.r; } src[x.s] = (src[x.s] || 0) + 1; ph += x.m.filter((m) => m.i).length; if (x.m.length) wm++; }
  const rated = st.reduce((a, b) => a + b, 0);
  index[pid] = { n: L.length, avg: rated ? Math.round((sum / rated) * 10) / 10 : 0, st, ph, wm, src };
  fs.writeFileSync(`${OUT}/${pid}.json`, JSON.stringify(L.map(({ o, ...x }) => x)));
}
fs.writeFileSync(`${OUT}/index.json`, JSON.stringify({ updated: new Date().toISOString().slice(0, 10), items: index, ...keep }));
fs.writeFileSync(`${SRC}/peta.json`, JSON.stringify(peta, null, 1));
fs.writeFileSync(`${SRC}/media-jobs.json`, JSON.stringify(jobs));
const miss = Object.entries(peta).filter(([, v]) => !v);
const total = all.length, used = all.filter((x) => x.pid).length;
console.log(`ulasan ${total} · masuk produk ${used} · produk ${Object.keys(index).length} · foto/video ${jobs.length}`);
console.log("tidak cocok (" + miss.length + "):", miss.map(([k]) => k.slice(0, 70)).join(" ## "));
