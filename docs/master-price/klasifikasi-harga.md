# Klasifikasi Base Price (HIG) vs harga situs

Dibuat `node tools/hig-classify.js` · snapshot price1: master-price1-2026-12-16.json · katalog: data/products.json (aktif). Hanya laporan — tidak ada harga yang diubah.

## Ringkasan

| Kategori | Arti | Produk |
|---|---|---:|
| A | Tanpa opsi berharga: harga = Base Price HIG per varian | 108 |
| B | Ada opsi berharga (Base HIG + tambahan tetap situs/toko) | 4 |
| C | Harga khusus situs (Elite, Seperti foto, CUBIX, item lokal) | 26 |
| D | Bermasalah (tanpa mapping / salah ID / tertukar / salah ketik / belum terjelaskan) | 50 |
| | **Total aktif** | **188** |

Status 162 selisih:

| Status | Jumlah |
|---|---:|
| DIDUKUNG DATA (opsi) | 42 |
| DIDUKUNG DATA (salah ketik) | 2 |
| DIDUKUNG DATA (tertukar) | 4 |
| NEEDS REVIEW | 110 |
| TERVERIFIKASI SALAH ID | 4 |
| **Total** | **162** |

Catatan: semua produk aktif juga bisa "Sesuaikan ukuran" (harga varian × rasio lebar × rasio dalam × faktor finishing, `pcPrice` di v5/js/app.js) — itu penyesuaian di atas harga varian, tidak masuk kolom di sini.

Kategori dipilih berurutan D > C > B > A; produk C bisa juga punya opsi (B) — lihat kolom penanda.

## 1. Klasifikasi produk aktif

| Kat | Produk | Tipe | Harga simpul | Terpetakan | Sama | Beda | Varian buatan | Penanda | Keterangan |
|---|---|---|---:|---:|---:|---:|---:|---|---|
| A | ACRYLIC MIRROR `acrylic-mirror-inferno-red-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Inferno Red · 122 x 244 cm | 1 | 1 | 1 | 0 | 0 |  |  |
| A | ACRYLIC MIRROR `acrylic-mirror-natural-brown-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Natural Brown · 122 x 244 cm | 1 | 1 | 1 | 0 | 0 |  |  |
| A | ACRYLIC MIRROR `acrylic-mirror-ocean-blue-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Ocean Blue · 122 x 244 cm | 1 | 1 | 1 | 0 | 0 |  |  |
| A | ACRYLIC MIRROR `acrylic-mirror-rose-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Rose Gold · 122 x 244 cm | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER CLOUD `aether` | K60 · Wall light | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER CLOUD `aether-cloud-ae2` | AE2 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER CLOUD `aether-cloud-b83` | B83 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER CLOUD `aether-cloud-k100` | K100 · Wall light | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER CLOUD `aether-cloud-q1` | Q1 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER CLOUD `aether-cloud-sq2` | SQ2 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER SERIES `aether-series-cloud-rx7` | Cloud RX7 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER SERIES `aether-series-magnetic-track-light` | Magnetic Track Light | 15 | 15 | 15 | 0 | 0 |  |  |
| A | AETHER SERIES `aether-series-sky-b83` | Sky B83 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER SERIES `aether-series-sky-v2` | Sky V2 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER SERIES `aether-series-sky-z1` | Sky Z1 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER SKY `aether-sky-r150` | R150 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER SKY V1 `aether-sky-v1-ceiling-lamp` | Ceiling Lamp | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER SKY `aether-sky-v3` | V3 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER `aether-standing-side-floor-lamp` | Standing Side Floor Lamp | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER TERRA `aether-terra-x3` | X3 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AETHER TERRA `aether-terra-x4` | X4 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | AIERU `aieru-wood-dining-stool` | Wood Dining Stool | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | AOBO `aobo-cabinet-and-wardrobe` | Cabinet & Wardrobe | 5 | 5 | 5 | 0 | 0 | tombol Customize |  |
| A | ARZE `arze` | Personal workstation | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | ASTRAL `astral-ottoman` | Ottoman | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | BED PILLOW `bed-pillow-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | BIDET SPRAY `bidet-spray-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | BOTOL MINUM PINTAR `botol-minum-pintar-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | CAPRA DELUXE 1S `capra-deluxe-1s` | Sofa · 1 seat | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | CAPRA DELUXE 2S `capra-deluxe-2s` | Sofa · 2 seat | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | CAPRA DELUXE 3S `capra-deluxe-3s` | Sofa · 3 seat | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | CAPRA SIGNATURE 1S `capra-signature-1s` | Sofa · 1 seat | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | CAPRA SIGNATURE 2S `capra-signature-2s` | Sofa · 2 seat | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | CAPRA SIGNATURE 3S `capra-signature-3s` | Sofa · 3 seat | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | CHARGER `charger-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | CLOTHES HANGER `clothes-hanger-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | CT62024 `ct62024-coffee-table` | Coffee Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | DELUNE SERIES `delune-series-sw04` | SW04 | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | EARPHONE `earphone-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | FOLDING UMBRELLA `folding-umbrella-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | GUISE SIDE CHAIR `guise-side-chair` | Chair | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | HEXTER `hexter` | Modular side table | 3 | 3 | 3 | 0 | 0 | tombol Customize |  |
| A | HOUT `hout` | Scandustrial coffee table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | HOUT `hout-portable-coffee-table` | Portable Coffee Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | IETEI `ietei-coffee-table` | Coffee Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | KYOUKAI `kyoukai` | Wall slat panel | 3 | 3 | 3 | 0 | 0 |  |  |
| A | L7 `l7` | Personal workstation | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | LOPHUS `lophus-bar-stool` | Bar Stool | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | LOPHUS `lophus-dining-chair` | Dining Chair | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | LUCID `lucid` | Open shelf | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | NORA `nora-bar-stool` | Bar Stool | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | NORA BLUDOT `nora-bludot` | Chair | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | NORA `nora-dining-table` | Dining Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | ORYCTO `orycto` | Sofa · 3 seater | 6 | 6 | 6 | 0 | 0 | tombol Customize |  |
| A | OXIMA `oxima-side-chair` | Side Chair | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | PLATE `plate-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | PLUQ `pluq` | Coffee table | 3 | 3 | 3 | 0 | 0 | tombol Customize |  |
| A | POEL `poel` | Platform bed · divan | 5 | 5 | 5 | 0 | 0 | tombol Customize |  |
| A | POEL `poel-modular-cabinet` | Modular Cabinet | 3 | 3 | 3 | 0 | 0 | tombol Customize |  |
| A | POEL `poel-modular-wardrobe` | Modular Wardrobe | 3 | 3 | 3 | 0 | 0 | tombol Customize |  |
| A | POEL `poel-platform-bed-no-headrest` | Platform Bed (No Headrest) | 5 | 5 | 5 | 0 | 0 | tombol Customize |  |
| A | POWERBANK `powerbank-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | QAZTAC `qaztac` | Industrial nightstand | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RAMEN BOWL `ramen-bowl-each` | Lifestyle | 2 | 2 | 2 | 0 | 0 |  |  |
| A | RECTA `recta` | Coffee table | 3 | 3 | 3 | 0 | 0 | tombol Customize |  |
| A | RECTA CB62018 `recta-cb62018` | Cabinet | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RECTA CT62021 `recta-ct62021` | Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RECTA ST62019 `recta-st62019` | Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RECTA ST62020 `recta-st62020` | Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RECTA ST62022 `recta-st62022` | Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RECTA W SERIES `recta-w-series-ct-62012-console-table-rak-cabinet-industrial-xionco` | CT- 62012 · Console Table / Rak Cabinet… | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RECTA W SERIES `recta-w-series-sb-62011-sideboard-buffet-lemari-cabinet-industrial-xionco` | SB- 62011 · Sideboard Buffet / Lemari… | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | RHOMBIO `rhombio-puff-ottoman` | Puff Ottoman | 16 | 16 | 16 | 0 | 0 | tombol Customize |  |
| A | ROULED `rouled-nested-coffee-table` | Nested Coffee Table | 3 | 3 | 3 | 0 | 0 | tombol Customize |  |
| A | SCANDUS `scandus-dining-table` | Dining Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | SHUSIO 5 `shusio-5-shoe-storage-bench-minimalis` | Shoe Storage Bench Minimalis | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | SHUSIO W3 `shusio-w3-console-table` | Console Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | SOMNO BED PILLOW `somno-bed-pillow-king-size` | King Size | 3 | 3 | 3 | 0 | 0 |  |  |
| A | TISSUE BOX `tissue-box-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | TRAPEZO `trapezo` | Collaborative desk | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | TRASH BIN `trash-bin-each` | Lifestyle | 1 | 1 | 1 | 0 | 0 |  |  |
| A | UAS 45 `uas-45-dining-table` | Dining Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | UPSLOPE SIDE CHAIR `upslope-side-chair` | Chair | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | URUZ II `uruz` | Steel towel rack | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VAVA `vava-dining-table` | Dining Table | 1 | 1 | 1 | 0 | 0 | tombol Customize |  |
| A | VAZRA `vazra` | Power switch & outlet | 4 | 4 | 4 | 0 | 0 |  |  |
| A | VAZRA -RECHARGEABLE USB TYPE C AA BATTERY / BATERAI `vazra-rechargeable-usb-type-c-aa-battery-baterai` | Smart | 2 | 2 | 2 | 0 | 0 |  |  |
| A | VAZRA `vazra-rechargeable-usb-type-c-aaa-battery-baterai` | Rechargeable Usb Type C Aaa Battery / Baterai | 2 | 2 | 2 | 0 | 0 |  |  |
| A | VERK `verk` | Integrated desk | 2 | 2 | 2 | 0 | 0 | tombol Customize |  |
| A | VOID CLOUD `void-cloud-az8` | AZ8 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID CLOUD `void-cloud-bg7` | BG7 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID CLOUD `void-cloud-cl03` | CL03 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID CLOUD `void-cloud-g2` | G2 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID CLOUD `void-cloud-g8` | G8 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID CLOUD `void-cloud-gk-100` | Gk 100 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID CLOUD `void-cloud-sg1` | SG1 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SERIES `void-series-cloud-g1` | Cloud G1 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SERIES `void-series-sky-b10` | Sky B10 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SERIES `void-series-sky-b29` | Sky B29 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SERIES `void-series-sky-b8` | Sky B8 | 2 | 2 | 2 | 0 | 0 |  |  |
| A | VOID SERIES `void-series-sky-b9` | Sky B9 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SERIES `void-series-sky-w21` | Sky W21 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SKY `void-sky-s7` | S7 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SKY `void-sky-s8` | S8 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SKY `void-sky-s9` | S9 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SKY `void-sky-v4` | V4 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID SKY `void-sky-vg1` | VG1 | 1 | 1 | 1 | 0 | 0 |  |  |
| A | VOID TERRA `void-terra-s88` | S88 | 2 | 2 | 2 | 0 | 0 |  |  |
| B | AETHER CLOUD `aether-cloud-ae8` | AE8 | 2 | 2 | 1 | 1 | 0 |  |  |
| B | GLIZA `gliza-tv-cabinet-stand` | Tv Cabinet Stand | 2 | 2 | 1 | 1 | 0 | tombol Customize |  |
| B | TESSE `tesse-kursi-puff-ottoman` | Kursi Puff Ottoman | 30 | 30 | 20 | 10 | 0 | tombol Customize |  |
| B | VAZRA Power Track `vazratrack` | Socket track | 4 | 4 | 4 | 0 | 0 | kit rel |  |
| C | ASTRAL `astral` | 1 Seater | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | ASTRAL `astral-2-seater` | 2 Seater | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | ASTRAL `astral-3-seater` | 3 Seater | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | EORDE `eorde-sofa-bed-futon-sleeper-minimalis` | Sofa Bed / Futon Sleeper Minimalis | 2 | 2 | 2 | 0 | 10 | Elite, tombol Customize |  |
| C | GUISE Signature `guise` | Sofa · 3 seater | 12 | 12 | 6 | 6 | 20 | Elite, tombol Customize |  |
| C | GUISE `guise-1-seater` | 1 Seater | 12 | 12 | 6 | 6 | 20 | Elite, tombol Customize |  |
| C | GUISE `guise-2-seater` | 2 Seater | 12 | 12 | 6 | 6 | 20 | Elite, tombol Customize |  |
| C | GUISE `guise-sofa-set-l-3-2` | Sofa Set L 3+2 | 3 | 3 | 3 | 0 | 10 | Elite, tombol Customize |  |
| C | KYRIOS `kyrios` | Sofa · 3 seater | 12 | 12 | 6 | 6 | 20 | Elite, tombol Customize |  |
| C | KYRIOS `kyrios-1-seater` | 1 Seater | 12 | 12 | 6 | 6 | 20 | Elite, tombol Customize |  |
| C | SF2S 084 `sf2s-084` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF2S 158 `sf2s-158` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF2S X58 `sf2s-x58` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 024 `sf3s-024` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 027 `sf3s-027` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 042 `sf3s-042` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 048 `sf3s-048` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 101 `sf3s-101-1-seater` | 1 Seater | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 101 `sf3s-101-2-seater` | 2 Seater | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 101 `sf3s-101-3-seater` | 3 Seater | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S 124 `sf3s-124` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S X24 `sf3s-x24` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S X27 `sf3s-x27` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S X42 `sf3s-x42` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | SF3S X74 `sf3s-x74` | Sofa | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| C | URUZ SOFA BED `uruz-sofa-bed` | Sofa Bed | 1 | 1 | 1 | 0 | 17 | Elite, Seperti foto, tombol Customize |  |
| D | ACRYLIC MIRROR `acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Black · 122 x 244 cm | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |
| D | ACRYLIC MIRROR `acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Blessing Gold · 122 x 244 cm | 2 | 2 | 1 | 1 | 0 |  | 1 selisih bermasalah |
| D | ACRYLIC MIRROR `acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Bronze · 122 x 244 cm | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |
| D | ACRYLIC MIRROR `acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin` | Emerald Jade · 122 x 244 cm | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |
| D | ACRYLIC MIRROR `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | Silver · 122 x 244 cm | 2 | 2 | 0 | 2 | 0 |  | 2 selisih bermasalah |
| D | AETHER `aether-k40` | K40 | 1 | 0 | 0 | 0 | 0 | item lokal | tanpa mapping — kandidat: 6 ("AETHER - HILL K40", Rp356.400) — situs: melalui penawaran |
| D | AETHER SERIES `aether-series-cloud-m1` | Cloud M1 | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |
| D | AETHER SERIES `aether-series-cloud-r7` | Cloud R7 | 2 | 2 | 1 | 1 | 0 |  | 1 selisih bermasalah |
| D | AETHER SKY `aether-sky` | Pendant | 1 | 0 | 0 | 0 | 0 | item lokal | tanpa mapping — kandidat: belum jelas: AETHER SKY punya beberapa ID (2, 3, 171, 673, 676, 800) — situs: melalui penawaran |
| D | AETHER SKY `aether-sky-r100` | R100 | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |
| D | ASHARA 34 `ashara` | Adjustable bed · electrical | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | ASHARA 54 `ashara-54-nightstand` | Nightstand | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | AZEDRA `azedra` | Sofa | 1 | 1 | 0 | 1 | 17 | Elite, Seperti foto, tombol Customize | 1 selisih bermasalah |
| D | BARIONE `barione-1-seater` | 1 Seater | 1 | 1 | 0 | 1 | 17 | Elite, Seperti foto, tombol Customize | 1 selisih bermasalah |
| D | BARIONE `barione-3-seater` | 3 Seater | 1 | 1 | 0 | 1 | 17 | Elite, Seperti foto, tombol Customize | 1 selisih bermasalah |
| D | CAMEO `cameo` | Sofa Bed | 2 | 2 | 0 | 2 | 12 | Elite, Seperti foto, tombol Customize | 2 selisih bermasalah |
| D | CANIS `canis` | Grand Zen Luxury Sofa | 4 | 4 | 0 | 4 | 10 | Elite, tombol Customize | 4 selisih bermasalah |
| D | CAPRA DELUXE OTTOMAN `capra-deluxe-ottoman` | Ottoman | 1 | 0 | 0 | 0 | 0 | item lokal, tombol Customize | tanpa mapping — kandidat: 22 ("CAPRA DELUXE - Ottoman", Rp2.714.000 = harga situs) |
| D | CRUISEO `cruiseo-dining-table` | Dining Table | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Armchair · 1 seat | 14 | 0 | 0 | 0 | 20 | Elite, CUBIX, tombol Customize | tanpa mapping — kandidat: Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC", Rp1.267.875) |
| D | CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Armless · 1 seat | 14 | 0 | 0 | 0 | 20 | Elite, CUBIX, tombol Customize | tanpa mapping — kandidat: Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL", Rp1.147.125) |
| D | CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Sofa · AC-AC | 14 | 0 | 0 | 0 | 20 | Elite, CUBIX, tombol Customize | tanpa mapping — kandidat: Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC", Rp2.523.675) |
| D | CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Sofa · AC-AL-AC | 14 | 0 | 0 | 0 | 20 | Elite, CUBIX, tombol Customize | tanpa mapping — kandidat: Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC", Rp3.670.800) |
| D | CUBIX SIDE TABLE `cubix-series-meja-sudut-side` | Side table · kaca | 2 | 2 | 0 | 2 | 0 | CUBIX, tombol Customize | 2 selisih bermasalah |
| D | CUBIX OT `cubix-series-ottoman-kayu-terang` | Ottoman | 14 | 0 | 0 | 0 | 0 | CUBIX, tombol Customize | tanpa mapping — kandidat: Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman - Terang/Gelap", Rp1.026.375) |
| D | CUBIX SERIES `cubix-series-throw-pillow-b` | Throw Pillow (B) | 10 | 10 | 0 | 10 | 0 | CUBIX | 10 selisih bermasalah |
| D | CUBIX SERIES `cubix-series-throw-pillow-set` | Throw Pillow Set | 10 | 10 | 0 | 10 | 0 | CUBIX | 10 selisih bermasalah |
| D | CUBIX COFFEE TABLE `cubixct` | Coffee table · kaca | 2 | 2 | 0 | 2 | 0 | CUBIX, tombol Customize | 2 selisih bermasalah |
| D | DELUNE SERIES `delune-series-sw14` | SW14 | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | DRINKING GLASS `drinking-glass-each` | Lifestyle | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |
| D | EORDE Sectional `eorde` | Sofa · 5 seater · 2 electrical | 24 | 24 | 0 | 24 | 408 | Elite, Seperti foto, tombol Customize | 24 selisih bermasalah |
| D | EORDE `eorde-coffee-table` | Coffee Table | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | EORDE `eorde-curio-tv-cabinet` | Curio Tv Cabinet | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | GEOM `geom` | Dining table | 3 | 3 | 0 | 3 | 0 | tombol Customize | 3 selisih bermasalah |
| D | GUISE `guise-ottoman` | Ottoman | 12 | 12 | 0 | 12 | 0 | tombol Customize | 12 selisih bermasalah |
| D | GUISE `guise-storage-bench` | Storage Bench | 12 | 12 | 0 | 12 | 0 | tombol Customize | 12 selisih bermasalah |
| D | HALVED `halved-dining-table` | Dining Table | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | MIERU `mieru-round-wall-mirror` | Round Wall Mirror | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |
| D | NORA `nora` | Dining chair | 1 | 1 | 0 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | OZ `oz-floor-lamp-stand` | Floor Lamp Stand | 2 | 2 | 0 | 2 | 0 |  | 2 selisih bermasalah |
| D | SF3S 074 `sf3s-074` | Sofa | 1 | 1 | 0 | 1 | 17 | Elite, Seperti foto, tombol Customize | 1 selisih bermasalah |
| D | SF3S 142 `sf3s-142` | Sofa | 1 | 1 | 0 | 1 | 17 | Elite, Seperti foto, tombol Customize | 1 selisih bermasalah |
| D | SF3S 174 `sf3s-174` | Sofa | 1 | 1 | 0 | 1 | 17 | Elite, Seperti foto, tombol Customize | 1 selisih bermasalah |
| D | SF3S X07 `sf3s-x07` | Sofa | 1 | 1 | 0 | 1 | 17 | Elite, Seperti foto, tombol Customize | 1 selisih bermasalah |
| D | SOMNO `somno` | Platform bed | 36 | 36 | 34 | 2 | 0 | tombol Customize | 2 selisih bermasalah |
| D | SOMNO BED PILLOW `somno-bed-pillow` | Accent | 3 | 3 | 1 | 2 | 0 |  | 2 selisih bermasalah |
| D | STAX MINIMALIS STACKABLE CHAIR `stax-minimalis-stackable-chair` | Chair | 2 | 2 | 1 | 1 | 0 | tombol Customize | 1 selisih bermasalah |
| D | STORAGE TRAY `storage-tray-each` | Lifestyle | 3 | 3 | 0 | 3 | 0 |  | 3 selisih bermasalah |
| D | SYME `syme` | Wardrobe | 2 | 2 | 0 | 2 | 0 | tombol Customize | 2 selisih bermasalah |
| D | VOID SKY VX1 `void-sky-vx1` | Lightings | 1 | 1 | 0 | 1 | 0 |  | 1 selisih bermasalah |

## 2. Klasifikasi setiap selisih harga (162)

Selisih = harga situs − Base Price HIG; % terhadap Base Price HIG.

| Produk | Varian | higprodukID (nama master) | Base Price HIG | Harga situs | Selisih | % | Kemungkinan penyebab | Customize | Rekomendasi | Status |
|---|---|---|---:|---:|---:|---:|---|---|---|---|
| KYRIOS `kyrios` | Black | 69 (GUISE KYRIOS 3 Seater) | Rp3.978.000 | Rp4.668.000 | Rp690.000 | +17.3% | Opsi berharga: Faux leather = harga dasar ID 69 + Rp690.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 69; tambahan Rp690.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios` | Canyon | 69 (GUISE KYRIOS 3 Seater) | Rp3.978.000 | Rp4.668.000 | Rp690.000 | +17.3% | Opsi berharga: Faux leather = harga dasar ID 69 + Rp690.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 69; tambahan Rp690.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios` | D. Grey | 69 (GUISE KYRIOS 3 Seater) | Rp3.978.000 | Rp4.668.000 | Rp690.000 | +17.3% | Opsi berharga: Faux leather = harga dasar ID 69 + Rp690.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 69; tambahan Rp690.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios` | Peanut | 69 (GUISE KYRIOS 3 Seater) | Rp3.978.000 | Rp4.668.000 | Rp690.000 | +17.3% | Opsi berharga: Faux leather = harga dasar ID 69 + Rp690.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 69; tambahan Rp690.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios` | Snow | 69 (GUISE KYRIOS 3 Seater) | Rp3.978.000 | Rp4.668.000 | Rp690.000 | +17.3% | Opsi berharga: Faux leather = harga dasar ID 69 + Rp690.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 69; tambahan Rp690.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios` | Vl. Grey | 69 (GUISE KYRIOS 3 Seater) | Rp3.978.000 | Rp4.668.000 | Rp690.000 | +17.3% | Opsi berharga: Faux leather = harga dasar ID 69 + Rp690.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 69; tambahan Rp690.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE Signature `guise` | Black | 67 (GUISE 3 Seaters) | Rp4.068.000 | Rp4.518.000 | Rp450.000 | +11.1% | Opsi berharga: Faux leather = harga dasar ID 67 + Rp450.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 67; tambahan Rp450.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE Signature `guise` | Canyon | 67 (GUISE 3 Seaters) | Rp4.068.000 | Rp4.518.000 | Rp450.000 | +11.1% | Opsi berharga: Faux leather = harga dasar ID 67 + Rp450.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 67; tambahan Rp450.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE Signature `guise` | D. Grey | 67 (GUISE 3 Seaters) | Rp4.068.000 | Rp4.518.000 | Rp450.000 | +11.1% | Opsi berharga: Faux leather = harga dasar ID 67 + Rp450.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 67; tambahan Rp450.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE Signature `guise` | Peanut | 67 (GUISE 3 Seaters) | Rp4.068.000 | Rp4.518.000 | Rp450.000 | +11.1% | Opsi berharga: Faux leather = harga dasar ID 67 + Rp450.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 67; tambahan Rp450.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE Signature `guise` | Snow | 67 (GUISE 3 Seaters) | Rp4.068.000 | Rp4.518.000 | Rp450.000 | +11.1% | Opsi berharga: Faux leather = harga dasar ID 67 + Rp450.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 67; tambahan Rp450.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE Signature `guise` | Vl. Grey | 67 (GUISE 3 Seaters) | Rp4.068.000 | Rp4.518.000 | Rp450.000 | +11.1% | Opsi berharga: Faux leather = harga dasar ID 67 + Rp450.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 67; tambahan Rp450.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| CAMEO `cameo` | Pet Friendly | 17 (CAMEO) | Rp5.280.800 | Rp5.700.000 | Rp419.200 | +7.9% | Beberapa varian berbagi ID 17 dan tidak ada yang = master (beda dengan "Black": Rp1.108.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| CAMEO `cameo` | Black | 17 (CAMEO) | Rp5.280.800 | Rp4.592.000 | −Rp688.800 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CANIS `canis` | Ivory | 18 (CANIS) | Rp8.222.500 | Rp7.150.000 | −Rp1.072.500 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CANIS `canis` | Graphite | 18 (CANIS) | Rp8.222.500 | Rp7.150.000 | −Rp1.072.500 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CANIS `canis` | Black | 18 (CANIS) | Rp8.222.500 | Rp7.150.000 | −Rp1.072.500 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CANIS `canis` | Mid Grey | 18 (CANIS) | Rp8.222.500 | Rp7.150.000 | −Rp1.072.500 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| EORDE Sectional `eorde` | 5 Seater Tanpa Mesin | 707 (EORDE - Sofa Sectional -5 Seater Tanpa Mesin) | Rp18.400.000 | Rp24.800.000 | Rp6.400.000 | +34.8% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 5 Seater 1 Mesin | 708 (EORDE - Sofa Sectional -5 Seater 1 Mesin) | Rp21.275.000 | Rp28.800.000 | Rp7.525.000 | +35.4% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 5 Seater 2 Mesin | 709 (EORDE - Sofa Sectional -5 Seater 2 Mesin) | Rp24.150.000 | Rp33.300.000 | Rp9.150.000 | +37.9% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 6 Seater Tanpa Mesin | 710 (EORDE - Sofa Sectional -6 Seater Tanpa Mesin) | Rp23.575.000 | Rp31.600.000 | Rp8.025.000 | +34.0% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 6 Seater 1 Mesin | 711 (EORDE - Sofa Sectional -6 Seater 1 Mesin) | Rp26.450.000 | Rp35.600.000 | Rp9.150.000 | +34.6% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 6 Seater 2 Mesin | 712 (EORDE - Sofa Sectional -6 Seater 2 Mesin) | Rp29.325.000 | Rp39.600.000 | Rp10.275.000 | +35.0% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type A Tanpa Mesin | 713 (EORDE - Sofa Sectional -7 Seater Type A Tanpa Mesin) | Rp25.300.000 | Rp34.800.000 | Rp9.500.000 | +37.5% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type A 1 Mesin | 714 (EORDE - Sofa Sectional -7 Seater Type A 1 Mesin) | Rp28.175.000 | Rp38.800.000 | Rp10.625.000 | +37.7% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type A 2 Mesin | 715 (EORDE - Sofa Sectional -7 Seater Type A 2 Mesin) | Rp31.050.000 | Rp42.800.000 | Rp11.750.000 | +37.8% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type B Tanpa Mesin | 716 (EORDE - Sofa Sectional -7 Seater Type B Tanpa Mesin) | Rp27.025.000 | Rp35.100.000 | Rp8.075.000 | +29.9% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type B 1 Mesin | 717 (EORDE - Sofa Sectional -7 Seater Type B 1 Mesin) | Rp29.900.000 | Rp39.600.000 | Rp9.700.000 | +32.4% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type B 2 Mesin | 718 (EORDE - Sofa Sectional -7 Seater Type B 2 Mesin) | Rp32.775.000 | Rp44.100.000 | Rp11.325.000 | +34.6% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type C Tanpa Mesin | 719 (EORDE - Sofa Sectional -7 Seater Type C Tanpa Mesin) | Rp27.025.000 | Rp35.100.000 | Rp8.075.000 | +29.9% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type C 1 Mesin | 720 (EORDE - Sofa Sectional -7 Seater Type C 1 Mesin) | Rp29.900.000 | Rp44.100.000 | Rp14.200.000 | +47.5% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type C 2 Mesin | 721 (EORDE - Sofa Sectional -7 Seater Type C 2 Mesin) | Rp32.775.000 | Rp28.500.000 | −Rp4.275.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type D Tanpa Mesin | 722 (EORDE - Sofa Sectional -7 Seater Type D Tanpa Mesin) | Rp28.750.000 | Rp36.400.000 | Rp7.650.000 | +26.6% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type D 1 Mesin | 723 (EORDE - Sofa Sectional -7 Seater Type D 1 Mesin) | Rp31.625.000 | Rp40.900.000 | Rp9.275.000 | +29.3% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 7 Seater Type D 2 Mesin | 724 (EORDE - Sofa Sectional -7 Seater Type D 2 Mesin) | Rp34.500.000 | Rp45.400.000 | Rp10.900.000 | +31.6% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 8 Seater Tanpa Mesin | 725 (EORDE - Sofa Sectional -8 Seater Tanpa Mesin) | Rp29.900.000 | Rp39.600.000 | Rp9.700.000 | +32.4% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 8 Seater 1 Mesin | 726 (EORDE - Sofa Sectional -8 Seater 1 Mesin) | Rp32.775.000 | Rp44.100.000 | Rp11.325.000 | +34.6% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 8 Seater 2 Mesin | 727 (EORDE - Sofa Sectional -8 Seater 2 Mesin) | Rp35.650.000 | Rp48.600.000 | Rp12.950.000 | +36.3% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 9 Seater Tanpa Mesin | 728 (EORDE - Sofa Sectional -9 Seater Tanpa Mesin) | Rp33.350.000 | Rp44.100.000 | Rp10.750.000 | +32.2% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 9 Seater 1 Mesin | 729 (EORDE - Sofa Sectional -9 Seater 1 Mesin) | Rp36.225.000 | Rp48.600.000 | Rp12.375.000 | +34.2% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| EORDE Sectional `eorde` | 9 Seater 2 Mesin | 730 (EORDE - Sofa Sectional -9 Seater 2 Mesin) | Rp39.100.000 | Rp48.600.000 | Rp9.500.000 | +24.3% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| NORA `nora` | — | 88 (NORA - Dining Table) | Rp1.759.200 | Rp957.000 | −Rp802.200 | -45.6% | Salah mapping ID — ID 88 = "NORA - Dining Table", sedangkan produk situs = NORA Dining chair | Tidak | Perbaiki higprodukID di databaseallitem_web (xionco.shop); harga situs dipertahankan sampai ID benar | TERVERIFIKASI SALAH ID |
| GEOM `geom` | Putih | 61 (GEOM) | Rp2.127.500 | Rp1.850.000 | −Rp277.500 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GEOM `geom` | Hitam | 61 (GEOM) | Rp2.127.500 | Rp1.850.000 | −Rp277.500 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GEOM `geom` | Abu-abu | 61 (GEOM) | Rp2.127.500 | Rp1.850.000 | −Rp277.500 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX COFFEE TABLE `cubixct` | Terang | 40 (CUBIX Coffee Table - Terang) | Rp1.288.000 | Rp1.120.000 | −Rp168.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX COFFEE TABLE `cubixct` | Gelap | 41 (CUBIX Meja Sudut - Gelap) | Rp897.000 | Rp1.120.000 | Rp223.000 | +24.9% | Salah mapping ID — ID 41 = "CUBIX Meja Sudut - Gelap"; Coffee Table Gelap = ID 39 (Rp1.288.000) | Tidak | Perbaiki higprodukID di databaseallitem_web (xionco.shop); harga situs dipertahankan sampai ID benar | TERVERIFIKASI SALAH ID |
| SOMNO `somno` | Ivory | 124 (SOMNO 90cm - VIENNA) | Rp2.040.000 | Rp20.240.000 | Rp18.200.000 | +892.2% | Salah ketik harga situs (satu digit berlebih: 20240000 vs 2040000) | Tidak | Perbaiki harga di xionco.shop; jangan pakai harga situs ini sebagai fallback | DIDUKUNG DATA (salah ketik) |
| SOMNO `somno` | Ivory › 90cm | 124 (SOMNO 90cm - VIENNA) | Rp2.040.000 | Rp20.240.000 | Rp18.200.000 | +892.2% | Salah ketik harga situs (satu digit berlebih: 20240000 vs 2040000) | Tidak | Perbaiki harga di xionco.shop; jangan pakai harga situs ini sebagai fallback | DIDUKUNG DATA (salah ketik) |
| ASHARA 34 `ashara` | — | 9 (ASHARA 34 - Adjustable Bed) | Rp28.749.080 | Rp24.999.200 | −Rp3.749.880 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| SYME `syme` | Signature | 132 (SYME Signature) | Rp7.513.000 | Rp9.922.500 | Rp2.409.500 | +32.1% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| SYME `syme` | Prestige | 131 (SYME Prestige) | Rp7.865.000 | Rp10.867.500 | Rp3.002.500 | +38.2% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| AZEDRA `azedra` | — | 777 (AZEDRA) | Rp6.500.000 | Rp7.900.000 | Rp1.400.000 | +21.5% | Belum terjelaskan (master lebih rendah) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| BARIONE `barione-1-seater` | — | 764 (Barione- 1 Seater) | Rp2.898.000 | Rp2.520.000 | −Rp378.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| BARIONE `barione-3-seater` | — | 763 (Barione- 3 Seater) | Rp4.455.675 | Rp3.874.500 | −Rp581.175 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| SF3S 142 `sf3s-142` | — | 824 (SF3s 142) | Rp4.860.000 | Rp5.260.000 | Rp400.000 | +8.2% | Harga tertukar dengan SF3S 174 (ID 825): harga situs ini = master ID 825 dan sebaliknya · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js | Tidak | Tukar kembali harga di sumber yang salah — cek dulu mana yang benar (situs atau HIG) | DIDUKUNG DATA (tertukar) |
| TESSE `tesse-kursi-puff-ottoman` | Graphite › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Mid Grey › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Black › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Ivory › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Custard › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Kiwi › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Blue › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Red › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Brown › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| TESSE `tesse-kursi-puff-ottoman` | Moss › Luar 3 Layer | 133 (TESSE) | Rp520.650 | Rp550.650 | Rp30.000 | +5.8% | Opsi berharga: Fabric = harga dasar ID 133 + Rp30.000 (varian "Graphite" = master) | Ya (opsi) | Base = price1 ID 133; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-ottoman` | Black | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.416.000 | −Rp212.400 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-ottoman` | Blue | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.416.000 | −Rp212.400 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-ottoman` | Custard | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.416.000 | −Rp212.400 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-ottoman` | Graphite | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.416.000 | −Rp212.400 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-ottoman` | Ivory | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.416.000 | −Rp212.400 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-ottoman` | Mid Grey | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.416.000 | −Rp212.400 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-ottoman` | Black | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.666.000 | Rp37.600 | +2.3% | Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-ottoman` | Canyon | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.666.000 | Rp37.600 | +2.3% | Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-ottoman` | D. Grey | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.666.000 | Rp37.600 | +2.3% | Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-ottoman` | Peanut | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.666.000 | Rp37.600 | +2.3% | Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-ottoman` | Snow | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.666.000 | Rp37.600 | +2.3% | Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-ottoman` | Vl. Grey | 768 (Guise - Ottoman) | Rp1.628.400 | Rp1.666.000 | Rp37.600 | +2.3% | Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| SF3S 074 `sf3s-074` | — | 821 (SF3s 074) | Rp3.550.000 | Rp4.600.000 | Rp1.050.000 | +29.6% | Belum terjelaskan (master lebih rendah) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Blue | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.400.000 | −Rp360.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Custard | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.400.000 | −Rp360.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Graphite | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.400.000 | −Rp360.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Ivory | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.400.000 | −Rp360.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Mid Grey | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.400.000 | −Rp360.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Black | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.550.000 | −Rp210.000 | -7.6% | Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Canyon | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.550.000 | −Rp210.000 | -7.6% | Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-storage-bench` | D. Grey | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.550.000 | −Rp210.000 | -7.6% | Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Peanut | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.550.000 | −Rp210.000 | -7.6% | Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Snow | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.550.000 | −Rp210.000 | -7.6% | Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Vl. Grey | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.550.000 | −Rp210.000 | -7.6% | Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) | Mungkin (opsi) | Tentukan varian dasar & tambahan opsi; cek harga dasar terhadap price1 | NEEDS REVIEW |
| GUISE `guise-storage-bench` | Black | 769 (GUISE - Storage Bench) | Rp2.760.000 | Rp2.400.000 | −Rp360.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| SF3S X07 `sf3s-x07` | — | 831 (SF3S X07) | Rp6.240.000 | Rp8.420.000 | Rp2.180.000 | +34.9% | Belum terjelaskan (master lebih rendah) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| STAX MINIMALIS STACKABLE CHAIR `stax-minimalis-stackable-chair` | Set | 806 (STAX Minimalis Stackable Chair SET 6) | Rp4.360.000 | Rp4.320.000 | −Rp40.000 | -0.9% | Belum terjelaskan (master lebih tinggi) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| KYRIOS `kyrios-1-seater` | Black | 68 (GUISE KYRIOS 1 Seater) | Rp2.749.500 | Rp2.949.500 | Rp200.000 | +7.3% | Opsi berharga: Faux leather = harga dasar ID 68 + Rp200.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 68; tambahan Rp200.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios-1-seater` | Canyon | 68 (GUISE KYRIOS 1 Seater) | Rp2.749.500 | Rp2.949.500 | Rp200.000 | +7.3% | Opsi berharga: Faux leather = harga dasar ID 68 + Rp200.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 68; tambahan Rp200.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios-1-seater` | D. Grey | 68 (GUISE KYRIOS 1 Seater) | Rp2.749.500 | Rp2.949.500 | Rp200.000 | +7.3% | Opsi berharga: Faux leather = harga dasar ID 68 + Rp200.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 68; tambahan Rp200.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios-1-seater` | Peanut | 68 (GUISE KYRIOS 1 Seater) | Rp2.749.500 | Rp2.949.500 | Rp200.000 | +7.3% | Opsi berharga: Faux leather = harga dasar ID 68 + Rp200.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 68; tambahan Rp200.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios-1-seater` | Snow | 68 (GUISE KYRIOS 1 Seater) | Rp2.749.500 | Rp2.949.500 | Rp200.000 | +7.3% | Opsi berharga: Faux leather = harga dasar ID 68 + Rp200.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 68; tambahan Rp200.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| KYRIOS `kyrios-1-seater` | Vl. Grey | 68 (GUISE KYRIOS 1 Seater) | Rp2.749.500 | Rp2.949.500 | Rp200.000 | +7.3% | Opsi berharga: Faux leather = harga dasar ID 68 + Rp200.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 68; tambahan Rp200.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-2-seater` | Black | 66 (GUISE 2 Seaters) | Rp2.950.000 | Rp3.250.000 | Rp300.000 | +10.2% | Opsi berharga: Faux leather = harga dasar ID 66 + Rp300.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 66; tambahan Rp300.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-2-seater` | Canyon | 66 (GUISE 2 Seaters) | Rp2.950.000 | Rp3.250.000 | Rp300.000 | +10.2% | Opsi berharga: Faux leather = harga dasar ID 66 + Rp300.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 66; tambahan Rp300.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-2-seater` | D. Grey | 66 (GUISE 2 Seaters) | Rp2.950.000 | Rp3.250.000 | Rp300.000 | +10.2% | Opsi berharga: Faux leather = harga dasar ID 66 + Rp300.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 66; tambahan Rp300.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-2-seater` | Peanut | 66 (GUISE 2 Seaters) | Rp2.950.000 | Rp3.250.000 | Rp300.000 | +10.2% | Opsi berharga: Faux leather = harga dasar ID 66 + Rp300.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 66; tambahan Rp300.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-2-seater` | Snow | 66 (GUISE 2 Seaters) | Rp2.950.000 | Rp3.250.000 | Rp300.000 | +10.2% | Opsi berharga: Faux leather = harga dasar ID 66 + Rp300.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 66; tambahan Rp300.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-2-seater` | Vl. Grey | 66 (GUISE 2 Seaters) | Rp2.950.000 | Rp3.250.000 | Rp300.000 | +10.2% | Opsi berharga: Faux leather = harga dasar ID 66 + Rp300.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 66; tambahan Rp300.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-1-seater` | Black | 65 (GUISE 1 Seater) | Rp2.714.000 | Rp2.964.000 | Rp250.000 | +9.2% | Opsi berharga: Faux leather = harga dasar ID 65 + Rp250.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 65; tambahan Rp250.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-1-seater` | Canyon | 65 (GUISE 1 Seater) | Rp2.714.000 | Rp2.964.000 | Rp250.000 | +9.2% | Opsi berharga: Faux leather = harga dasar ID 65 + Rp250.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 65; tambahan Rp250.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-1-seater` | D. Grey | 65 (GUISE 1 Seater) | Rp2.714.000 | Rp2.964.000 | Rp250.000 | +9.2% | Opsi berharga: Faux leather = harga dasar ID 65 + Rp250.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 65; tambahan Rp250.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-1-seater` | Peanut | 65 (GUISE 1 Seater) | Rp2.714.000 | Rp2.964.000 | Rp250.000 | +9.2% | Opsi berharga: Faux leather = harga dasar ID 65 + Rp250.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 65; tambahan Rp250.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-1-seater` | Snow | 65 (GUISE 1 Seater) | Rp2.714.000 | Rp2.964.000 | Rp250.000 | +9.2% | Opsi berharga: Faux leather = harga dasar ID 65 + Rp250.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 65; tambahan Rp250.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| GUISE `guise-1-seater` | Vl. Grey | 65 (GUISE 1 Seater) | Rp2.714.000 | Rp2.964.000 | Rp250.000 | +9.2% | Opsi berharga: Faux leather = harga dasar ID 65 + Rp250.000 (varian "Black" = master) | Ya (opsi) | Base = price1 ID 65; tambahan Rp250.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| DELUNE SERIES `delune-series-sw14` | — | 771 (DE LUNE Series | SW14 | Sofa Single Modern Minimalis Premium) | Rp3.164.000 | Rp3.614.000 | Rp450.000 | +14.2% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| SF3S 174 `sf3s-174` | — | 825 (SF3s 174) | Rp5.260.000 | Rp4.860.000 | −Rp400.000 | -7.6% | Harga tertukar dengan SF3S 142 (ID 824): harga situs ini = master ID 824 dan sebaliknya · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js | Tidak | Tukar kembali harga di sumber yang salah — cek dulu mana yang benar (situs atau HIG) | DIDUKUNG DATA (tertukar) |
| CUBIX SIDE TABLE `cubix-series-meja-sudut-side` | Terang | 42 (CUBIX Meja Sudut - Terang) | Rp897.000 | Rp780.000 | −Rp117.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SIDE TABLE `cubix-series-meja-sudut-side` | Gelap | 41 (CUBIX Meja Sudut - Gelap) | Rp897.000 | Rp780.000 | −Rp117.000 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| HALVED `halved-dining-table` | — | 71 (HALVED 200) | Rp3.575.000 | Rp7.890.000 | Rp4.315.000 | +120.7% | Kemungkinan beda ukuran — ID 71 = "HALVED 200" — situs tidak menyebut ukuran; cek apakah harga situs untuk ukuran lain | Tidak | Konfirmasi ukuran yang dijual; petakan ke ID ukuran yang benar | NEEDS REVIEW |
| EORDE `eorde-coffee-table` | — | 55 (EORDE - Coffee Table) | Rp5.633.850 | Rp4.899.000 | −Rp734.850 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CRUISEO `cruiseo-dining-table` | — | 4 (AETHER - CLOUD K100) | Rp516.000 | Rp19.350.000 | Rp18.834.000 | +3650.0% | Salah mapping ID — ID 4 = "AETHER - CLOUD K100" (lampu), bukan meja makan CRUISEO | Tidak | Perbaiki higprodukID di databaseallitem_web (xionco.shop); harga situs dipertahankan sampai ID benar | TERVERIFIKASI SALAH ID |
| ASHARA 54 `ashara-54-nightstand` | — | 10 (ASHARA 54 - Nightstand) | Rp7.819.080 | Rp6.799.200 | −Rp1.019.880 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| EORDE `eorde-curio-tv-cabinet` | — | 58 (EORDE - TV Cabinet) | Rp5.978.850 | Rp5.199.000 | −Rp779.850 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| GLIZA `gliza-tv-cabinet-stand` | Packing Kayu | 62 (GLIZA) | Rp2.976.750 | Rp3.276.750 | Rp300.000 | +10.1% | Opsi berharga: Packing Kayu = harga dasar ID 62 + Rp300.000 (varian "Packing Plastik" = master) | Ya (opsi) | Base = price1 ID 62; tambahan Rp300.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| AETHER SERIES `aether-series-cloud-r7` | 100cm | 675 (AETHER - Cloud R7 100) | Rp503.280 | Rp503.000 | −Rp280 | -0.1% | Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan | Tidak | Kemungkinan aman ikut price1; konfirmasi | NEEDS REVIEW |
| AETHER SERIES `aether-series-cloud-m1` | — | 677 (AETHER - Cloud M1) | Rp546.240 | Rp818.000 | Rp271.760 | +49.8% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| AETHER CLOUD `aether-cloud-ae8` | Bulb included | 797 (AETHER CLOUD - AE8) | Rp342.347 | Rp372.347 | Rp30.000 | +8.8% | Opsi berharga: Bulb included = harga dasar ID 797 + Rp30.000 (varian "Bulb not included" = master) | Ya (opsi) | Base = price1 ID 797; tambahan Rp30.000 dipindah ke aturan opsi situs (bukan harga absolut) | DIDUKUNG DATA (opsi) |
| VOID SKY VX1 `void-sky-vx1` | — | 678 (VOID - Cloud G1) | Rp401.600 | Rp819.000 | Rp417.400 | +103.9% | Salah mapping ID — ID 678 = "VOID - Cloud G1", bukan VOID SKY VX1 | Tidak | Perbaiki higprodukID di databaseallitem_web (xionco.shop); harga situs dipertahankan sampai ID benar | TERVERIFIKASI SALAH ID |
| OZ `oz-floor-lamp-stand` | White | 695 (Lampu Stand OZ kap putih) | Rp788.000 | Rp936.000 | Rp148.000 | +18.8% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| OZ `oz-floor-lamp-stand` | Black | 694 (Lampu Stand OZ kap hitam) | Rp788.000 | Rp936.000 | Rp148.000 | +18.8% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| AETHER SKY `aether-sky-r100` | — | 2 (AETHER - SKY R100) | Rp398.000 | Rp398.680 | Rp680 | +0.2% | Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan | Tidak | Kemungkinan aman ikut price1; konfirmasi | NEEDS REVIEW |
| SOMNO BED PILLOW `somno-bed-pillow` | Standar | 128 (SOMNO BED PILLOW - Standar) | Rp159.000 | Rp99.000 | −Rp60.000 | -37.7% | Harga tertukar dengan "Standar Lite" (ID 129): harga situs ini = master ID 129 dan sebaliknya | Tidak | Tukar kembali harga di sumber yang salah — cek dulu mana yang benar (situs atau HIG) | DIDUKUNG DATA (tertukar) |
| SOMNO BED PILLOW `somno-bed-pillow` | Standar Lite | 129 (SOMNO BED PILLOW - Standar Lite) | Rp99.000 | Rp159.000 | Rp60.000 | +60.6% | Harga tertukar dengan "Standar" (ID 128): harga situs ini = master ID 128 dan sebaliknya | Tidak | Tukar kembali harga di sumber yang salah — cek dulu mana yang benar (situs atau HIG) | DIDUKUNG DATA (tertukar) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Black | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Graphite | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Mid Grey | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Moss | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Red | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Blue | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Kiwi | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Brown | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Custard | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Ivory | 36 (CUBIX Bantal Besar) | Rp124.200 | Rp108.000 | −Rp16.200 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| STORAGE TRAY `storage-tray-each` | S | 647 (EACH - STORAGE TRAY - S) | Rp9.900 | Rp9.978 | Rp78 | +0.8% | Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan | Tidak | Kemungkinan aman ikut price1; konfirmasi | NEEDS REVIEW |
| STORAGE TRAY `storage-tray-each` | M | 648 (EACH - STORAGE TRAY - M) | Rp24.000 | Rp23.978 | −Rp22 | -0.1% | Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan | Tidak | Kemungkinan aman ikut price1; konfirmasi | NEEDS REVIEW |
| STORAGE TRAY `storage-tray-each` | L | 649 (EACH - STORAGE TRAY - L) | Rp29.000 | Rp19.798 | −Rp9.202 | -31.7% | Belum terjelaskan (master lebih tinggi) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| DRINKING GLASS `drinking-glass-each` | — | 659 (EACH - DRINKING GLASS) | Rp31.900 | Rp38.400 | Rp6.500 | +20.4% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Custard | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Black | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Graphite | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Mid Grey | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Red | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Blue | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Ivory | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Moss | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Kiwi | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Brown | 38 (CUBIX Bantal Set) | Rp198.950 | Rp173.000 | −Rp25.950 | -13.0% | Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) | Tidak | Konfirmasi: kenaikan 15% di HIG belum dipasang di toko, atau toko memberi potongan ±13% | NEEDS REVIEW |
| MIERU `mieru-round-wall-mirror` | — | 845 (MIERU - Round Wall Mirror) | Rp649.000 | Rp689.000 | Rp40.000 | +6.2% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| ACRYLIC MIRROR `acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 198 (SVALINN - Emerald 1mm) | Rp772.800 | Rp917.700 | Rp144.900 | +18.8% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| ACRYLIC MIRROR `acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` | 2 mm | 177 (SVALINN - Gold 2 mm) | Rp899.250 | Rp931.950 | Rp32.700 | +3.6% | Belum terjelaskan (master lebih rendah) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| ACRYLIC MIRROR `acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 197 (SVALINN - Bronze 1mm) | Rp780.500 | Rp772.800 | −Rp7.700 | -1.0% | Belum terjelaskan (master lebih tinggi) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| ACRYLIC MIRROR `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | 1 mm | 178 (SVALINN - Silver 1 mm) | Rp588.960 | Rp559.512 | −Rp29.448 | -5.0% | Belum terjelaskan (master lebih tinggi) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| ACRYLIC MIRROR `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | 2 mm | 179 (SVALINN - Silver 2 mm) | Rp981.000 | Rp931.950 | −Rp49.050 | -5.0% | Belum terjelaskan (master lebih tinggi) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |
| ACRYLIC MIRROR `acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 196 (SVALINN - Black 1mm) | Rp780.500 | Rp772.800 | −Rp7.700 | -1.0% | Belum terjelaskan (master lebih tinggi) | Tidak | Butuh bukti harga (daftar harga resmi / keputusan pemilik) | NEEDS REVIEW |

## 3. Produk aktif tanpa mapping

| Produk | Harga situs | Kandidat ID master (usulan, belum diterapkan) |
|---|---:|---|
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Rp892.500 | Terang → 31, Gelap → 30 ("CUBIX 1 Seater Ottoman - Terang/Gelap", Rp1.026.375) |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Rp3.192.000 | Terang → 35, Gelap → 34 ("CUBIX 3 Seaters AC AL AC", Rp3.670.800) |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Rp2.194.500 | Terang → 33, Gelap → 32 ("CUBIX 2 Seaters AC AC", Rp2.523.675) |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Rp997.500 | Terang → 29, Gelap → 28 ("CUBIX 1 Seater AL", Rp1.147.125) |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Rp1.102.500 | Terang → 27, Gelap → 26 ("CUBIX 1 Seater AC", Rp1.267.875) |
| CAPRA DELUXE OTTOMAN `capra-deluxe-ottoman` | Rp2.714.000 | 22 ("CAPRA DELUXE - Ottoman", Rp2.714.000 = harga situs) |
| AETHER `aether-k40` | — | 6 ("AETHER - HILL K40", Rp356.400) — situs: melalui penawaran |
| AETHER SKY `aether-sky` | — | belum jelas: AETHER SKY punya beberapa ID (2, 3, 171, 673, 676, 800) — situs: melalui penawaran |

