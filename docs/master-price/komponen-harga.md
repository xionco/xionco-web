# Usulan pemisahan Base Price + komponen tambahan

Dibuat `node tools/hig-components.js` · price1: master-price1-2026-12-16.json · katalog aktif `data/products.json`. **Usulan — katalog belum diubah.**

## Ringkasan simpul harga (188 produk aktif)

| Sumber harga sesudah pemisahan | Asli | Buatan situs | Final |
|---|---:|---:|---|
| `base` — Base = price1 | 297 | — | = Base |
| `option` — Base = price1 + tambahan opsi (terbukti) | 42 | — | Base + opsi |
| `derived` — Seperti foto / Elite dari simpul dasar | — | 443 | Final dasar + tambahan curate.js |
| `locked` — harga statis, master tidak dipakai | 191 | 629 | = harga sekarang |
| `none` — tanpa harga (penawaran) | 2 | 0 | — |
| **Total** | **532** | **1072** | |

**Validasi sebelum/sesudah:** 1604 simpul disimulasikan dua kali (price1 snapshot & API gagal). Beda dari harga sekarang: **0**.

## Komponen opsi (dipisah dari harga varian)

| Produk | Grup / opsi | higprodukID dasar | Base (price1) | Tambahan | Final = sekarang | Varian |
|---|---|---:|---:|---:|---:|---|
| KYRIOS `kyrios` | Faux leather | 69 | Rp3.978.000 | Rp690.000 | Rp4.668.000 | Black, Canyon, D. Grey, Peanut, Snow, Vl. Grey |
| GUISE Signature `guise` | Faux leather | 67 | Rp4.068.000 | Rp450.000 | Rp4.518.000 | Black, Canyon, D. Grey, Peanut, Snow, Vl. Grey |
| TESSE `tesse-kursi-puff-ottoman` | Luar 3 Layer | 133 | Rp520.650 | Rp30.000 | Rp550.650 | Graphite › Luar 3 Layer, Mid Grey › Luar 3 Layer, Black › Luar 3 Layer, Ivory › Luar 3 Layer, Custard › Luar 3 Layer, Kiwi › Luar 3 Layer, Blue › Luar 3 Layer, Red › Luar 3 Layer, Brown › Luar 3 Layer, Moss › Luar 3 Layer |
| KYRIOS `kyrios-1-seater` | Faux leather | 68 | Rp2.749.500 | Rp200.000 | Rp2.949.500 | Black, Canyon, D. Grey, Peanut, Snow, Vl. Grey |
| GUISE `guise-2-seater` | Faux leather | 66 | Rp2.950.000 | Rp300.000 | Rp3.250.000 | Black, Canyon, D. Grey, Peanut, Snow, Vl. Grey |
| GUISE `guise-1-seater` | Faux leather | 65 | Rp2.714.000 | Rp250.000 | Rp2.964.000 | Black, Canyon, D. Grey, Peanut, Snow, Vl. Grey |
| GLIZA `gliza-tv-cabinet-stand` | Packing Kayu | 62 | Rp2.976.750 | Rp300.000 | Rp3.276.750 | Packing Kayu |
| AETHER CLOUD `aether-cloud-ae8` | Bulb included | 797 | Rp342.347 | Rp30.000 | Rp372.347 | Bulb included |

## Varian buatan (Seperti foto / Elite)

| Produk | Jenis | Simpul dasar | Tambahan | Sumber sesudah | Jumlah simpul | Keterangan |
|---|---|---|---:|---|---:|---|
| KYRIOS `kyrios` | Elite | Black | Rp250.000 | derived | 10 |  |
| KYRIOS `kyrios` | Elite | Black | Rp325.000 | derived | 10 | dasar = opsi |
| GUISE Signature `guise` | Elite | Black | Rp250.000 | derived | 10 |  |
| GUISE Signature `guise` | Elite | Black | Rp325.000 | derived | 10 | dasar = opsi |
| CAMEO `cameo` | Seperti foto | — | Rp0 | locked | 2 | dasar terkunci (Black) |
| CAMEO `cameo` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (Black) |
| ASTRAL `astral` | Seperti foto | — | Rp0 | derived | 7 |  |
| ASTRAL `astral` | Elite | — | Rp100.000 | derived | 10 |  |
| CANIS `canis` | Elite | — | Rp340.000 | locked | 10 | dasar terkunci (Ivory) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (5 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (5 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (5 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (5 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (5 Seater 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (5 Seater 2 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (6 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (6 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (6 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (6 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (6 Seater 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (6 Seater 2 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type A Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type A Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type A 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type A 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type A 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type A 2 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type B Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type B Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type B 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type B 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type B 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type B 2 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type C Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type C Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type C 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type C 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type C 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type C 2 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type D Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type D Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type D 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type D 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (7 Seater Type D 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (7 Seater Type D 2 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (8 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (8 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (8 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (8 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (8 Seater 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (8 Seater 2 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (9 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (9 Seater Tanpa Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (9 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (9 Seater 1 Mesin) |
| EORDE Sectional `eorde` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (9 Seater 2 Mesin) |
| EORDE Sectional `eorde` | Elite | — | Rp430.000 | locked | 10 | dasar terkunci (9 Seater 2 Mesin) |
| URUZ SOFA BED `uruz-sofa-bed` | Seperti foto | — | Rp0 | derived | 7 |  |
| URUZ SOFA BED `uruz-sofa-bed` | Elite | — | Rp250.000 | derived | 10 |  |
| AZEDRA `azedra` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (—) |
| AZEDRA `azedra` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (—) |
| BARIONE `barione-1-seater` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (—) |
| BARIONE `barione-1-seater` | Elite | — | Rp100.000 | locked | 10 | dasar terkunci (—) |
| SF2S X58 `sf2s-x58` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF2S X58 `sf2s-x58` | Elite | — | Rp180.000 | derived | 10 |  |
| BARIONE `barione-3-seater` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (—) |
| BARIONE `barione-3-seater` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (—) |
| ASTRAL `astral-3-seater` | Seperti foto | — | Rp0 | derived | 7 |  |
| ASTRAL `astral-3-seater` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 024 `sf3s-024` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 024 `sf3s-024` | Elite | — | Rp250.000 | derived | 10 |  |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (Terang › Black) |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (Gelap › Black) |
| SF3S 101 `sf3s-101-3-seater` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 101 `sf3s-101-3-seater` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 142 `sf3s-142` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (—) |
| SF3S 142 `sf3s-142` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (—) |
| SF3S 048 `sf3s-048` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 048 `sf3s-048` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 124 `sf3s-124` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 124 `sf3s-124` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 042 `sf3s-042` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 042 `sf3s-042` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 027 `sf3s-027` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 027 `sf3s-027` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 074 `sf3s-074` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (—) |
| SF3S 074 `sf3s-074` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (—) |
| SF2S 084 `sf2s-084` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF2S 084 `sf2s-084` | Elite | — | Rp180.000 | derived | 10 |  |
| ASTRAL `astral-2-seater` | Seperti foto | — | Rp0 | derived | 7 |  |
| ASTRAL `astral-2-seater` | Elite | — | Rp180.000 | derived | 10 |  |
| SF3S X74 `sf3s-x74` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S X74 `sf3s-x74` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S X07 `sf3s-x07` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (—) |
| SF3S X07 `sf3s-x07` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (—) |
| KYRIOS `kyrios-1-seater` | Elite | Black | Rp100.000 | derived | 10 |  |
| KYRIOS `kyrios-1-seater` | Elite | Black | Rp150.000 | derived | 10 | dasar = opsi |
| GUISE `guise-2-seater` | Elite | Black | Rp180.000 | derived | 10 |  |
| GUISE `guise-2-seater` | Elite | Black | Rp250.000 | derived | 10 | dasar = opsi |
| GUISE `guise-1-seater` | Elite | Black | Rp100.000 | derived | 10 |  |
| GUISE `guise-1-seater` | Elite | Black | Rp150.000 | derived | 10 | dasar = opsi |
| SF2S 158 `sf2s-158` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF2S 158 `sf2s-158` | Elite | — | Rp180.000 | derived | 10 |  |
| SF3S X27 `sf3s-x27` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S X27 `sf3s-x27` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 101 `sf3s-101-1-seater` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 101 `sf3s-101-1-seater` | Elite | — | Rp100.000 | derived | 10 |  |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Elite | — | Rp180.000 | locked | 10 | dasar terkunci (Terang › Black) |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Elite | — | Rp180.000 | locked | 10 | dasar terkunci (Gelap › Black) |
| GUISE `guise-sofa-set-l-3-2` | Elite | Black | Rp430.000 | derived | 10 |  |
| EORDE `eorde-sofa-bed-futon-sleeper-minimalis` | Elite | Black | Rp0 | derived | 10 |  |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Elite | — | Rp100.000 | locked | 10 | dasar terkunci (Terang › Black) |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Elite | — | Rp100.000 | locked | 10 | dasar terkunci (Gelap › Black) |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Elite | — | Rp100.000 | locked | 10 | dasar terkunci (Terang › Black) |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Elite | — | Rp100.000 | locked | 10 | dasar terkunci (Gelap › Black) |
| SF3S X42 `sf3s-x42` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S X42 `sf3s-x42` | Elite | — | Rp250.000 | derived | 10 |  |
| SF3S 174 `sf3s-174` | Seperti foto | — | Rp0 | locked | 7 | dasar terkunci (—) |
| SF3S 174 `sf3s-174` | Elite | — | Rp250.000 | locked | 10 | dasar terkunci (—) |
| SF3S 101 `sf3s-101-2-seater` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S 101 `sf3s-101-2-seater` | Elite | — | Rp180.000 | derived | 10 |  |
| SF3S X24 `sf3s-x24` | Seperti foto | — | Rp0 | derived | 7 |  |
| SF3S X24 `sf3s-x24` | Elite | — | Rp250.000 | derived | 10 |  |

## Harga terkunci (statis, tidak ikut master)

| Produk | Varian | ID | Harga sekarang | price1 | Alasan |
|---|---|---:|---:|---:|---|
| CAMEO `cameo` | Pet Friendly | 17 | Rp5.700.000 | Rp5.280.800 | NEEDS REVIEW — Beberapa varian berbagi ID 17 dan tidak ada yang = master (beda dengan "Black": Rp1.108.000) |
| CAMEO `cameo` | Black | 17 | Rp4.592.000 | Rp5.280.800 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CANIS `canis` | Ivory | 18 | Rp7.150.000 | Rp8.222.500 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CANIS `canis` | Graphite | 18 | Rp7.150.000 | Rp8.222.500 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CANIS `canis` | Black | 18 | Rp7.150.000 | Rp8.222.500 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CANIS `canis` | Mid Grey | 18 | Rp7.150.000 | Rp8.222.500 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| EORDE Sectional `eorde` | 5 Seater Tanpa Mesin | 707 | Rp24.800.000 | Rp18.400.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 5 Seater 1 Mesin | 708 | Rp28.800.000 | Rp21.275.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 5 Seater 2 Mesin | 709 | Rp33.300.000 | Rp24.150.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 6 Seater Tanpa Mesin | 710 | Rp31.600.000 | Rp23.575.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 6 Seater 1 Mesin | 711 | Rp35.600.000 | Rp26.450.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 6 Seater 2 Mesin | 712 | Rp39.600.000 | Rp29.325.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type A Tanpa Mesin | 713 | Rp34.800.000 | Rp25.300.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type A 1 Mesin | 714 | Rp38.800.000 | Rp28.175.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type A 2 Mesin | 715 | Rp42.800.000 | Rp31.050.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type B Tanpa Mesin | 716 | Rp35.100.000 | Rp27.025.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type B 1 Mesin | 717 | Rp39.600.000 | Rp29.900.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type B 2 Mesin | 718 | Rp44.100.000 | Rp32.775.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type C Tanpa Mesin | 719 | Rp35.100.000 | Rp27.025.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type C 1 Mesin | 720 | Rp44.100.000 | Rp29.900.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type C 2 Mesin | 721 | Rp28.500.000 | Rp32.775.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| EORDE Sectional `eorde` | 7 Seater Type D Tanpa Mesin | 722 | Rp36.400.000 | Rp28.750.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type D 1 Mesin | 723 | Rp40.900.000 | Rp31.625.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 7 Seater Type D 2 Mesin | 724 | Rp45.400.000 | Rp34.500.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 8 Seater Tanpa Mesin | 725 | Rp39.600.000 | Rp29.900.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 8 Seater 1 Mesin | 726 | Rp44.100.000 | Rp32.775.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 8 Seater 2 Mesin | 727 | Rp48.600.000 | Rp35.650.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 9 Seater Tanpa Mesin | 728 | Rp44.100.000 | Rp33.350.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 9 Seater 1 Mesin | 729 | Rp48.600.000 | Rp36.225.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| EORDE Sectional `eorde` | 9 Seater 2 Mesin | 730 | Rp48.600.000 | Rp39.100.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| NORA `nora` | — | 88 | Rp957.000 | Rp1.759.200 | TERVERIFIKASI SALAH ID — Salah mapping ID — ID 88 = "NORA - Dining Table", sedangkan produk situs = NORA Dining chair |
| GEOM `geom` | Putih | 61 | Rp1.850.000 | Rp2.127.500 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GEOM `geom` | Hitam | 61 | Rp1.850.000 | Rp2.127.500 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GEOM `geom` | Abu-abu | 61 | Rp1.850.000 | Rp2.127.500 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX COFFEE TABLE `cubixct` | Terang | 40 | Rp1.120.000 | Rp1.288.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX COFFEE TABLE `cubixct` | Gelap | 41 | Rp1.120.000 | Rp897.000 | TERVERIFIKASI SALAH ID — Salah mapping ID — ID 41 = "CUBIX Meja Sudut - Gelap"; Coffee Table Gelap = ID 39 (Rp1.288.000) |
| SOMNO `somno` | Ivory | 124 | Rp20.240.000 | Rp2.040.000 | DIDUKUNG DATA (salah ketik) — Salah ketik harga situs (satu digit berlebih: 20240000 vs 2040000) |
| SOMNO `somno` | Ivory › 90cm | 124 | Rp20.240.000 | Rp2.040.000 | DIDUKUNG DATA (salah ketik) — Salah ketik harga situs (satu digit berlebih: 20240000 vs 2040000) |
| ASHARA 34 `ashara` | — | 9 | Rp24.999.200 | Rp28.749.080 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| SYME `syme` | Signature | 132 | Rp9.922.500 | Rp7.513.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| SYME `syme` | Prestige | 131 | Rp10.867.500 | Rp7.865.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| AZEDRA `azedra` | — | 777 | Rp7.900.000 | Rp6.500.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js |
| BARIONE `barione-1-seater` | — | 764 | Rp2.520.000 | Rp2.898.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Terang | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Terang › Black | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Terang › Blue | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Terang › Custard | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Terang › Graphite | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Terang › Ivory | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Terang › Mid Grey | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Gelap | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Gelap › Black | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Gelap › Blue | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Gelap › Custard | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Gelap › Graphite | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Gelap › Ivory | — | Rp892.500 | — | tanpa higprodukID |
| CUBIX OT `cubix-series-ottoman-kayu-terang` | Gelap › Mid Grey | — | Rp892.500 | — | tanpa higprodukID |
| BARIONE `barione-3-seater` | — | 763 | Rp3.874.500 | Rp4.455.675 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Black | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Blue | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Custard | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Graphite | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Ivory | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Terang › Mid Grey | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Black | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Blue | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Custard | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Graphite | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Ivory | — | Rp3.192.000 | — | tanpa higprodukID |
| CUBIX 3 SEATER `cubix-series-3-seaters-ac-al-ac-kayu-terang` | Gelap › Mid Grey | — | Rp3.192.000 | — | tanpa higprodukID |
| SF3S 142 `sf3s-142` | — | 824 | Rp5.260.000 | Rp4.860.000 | DIDUKUNG DATA (tertukar) — Harga tertukar dengan SF3S 174 (ID 825): harga situs ini = master ID 825 dan sebaliknya · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js |
| GUISE `guise-ottoman` | Black | 768 | Rp1.416.000 | Rp1.628.400 | NEEDS REVIEW — Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) |
| GUISE `guise-ottoman` | Blue | 768 | Rp1.416.000 | Rp1.628.400 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-ottoman` | Custard | 768 | Rp1.416.000 | Rp1.628.400 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-ottoman` | Graphite | 768 | Rp1.416.000 | Rp1.628.400 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-ottoman` | Ivory | 768 | Rp1.416.000 | Rp1.628.400 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-ottoman` | Mid Grey | 768 | Rp1.416.000 | Rp1.628.400 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-ottoman` | Black | 768 | Rp1.666.000 | Rp1.628.400 | NEEDS REVIEW — Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) |
| GUISE `guise-ottoman` | Canyon | 768 | Rp1.666.000 | Rp1.628.400 | NEEDS REVIEW — Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) |
| GUISE `guise-ottoman` | D. Grey | 768 | Rp1.666.000 | Rp1.628.400 | NEEDS REVIEW — Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) |
| GUISE `guise-ottoman` | Peanut | 768 | Rp1.666.000 | Rp1.628.400 | NEEDS REVIEW — Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) |
| GUISE `guise-ottoman` | Snow | 768 | Rp1.666.000 | Rp1.628.400 | NEEDS REVIEW — Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) |
| GUISE `guise-ottoman` | Vl. Grey | 768 | Rp1.666.000 | Rp1.628.400 | NEEDS REVIEW — Beberapa varian berbagi ID 768 dan tidak ada yang = master (beda dengan "Black": Rp250.000) |
| SF3S 074 `sf3s-074` | — | 821 | Rp4.600.000 | Rp3.550.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js |
| GUISE `guise-storage-bench` | Blue | 769 | Rp2.400.000 | Rp2.760.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-storage-bench` | Custard | 769 | Rp2.400.000 | Rp2.760.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-storage-bench` | Graphite | 769 | Rp2.400.000 | Rp2.760.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-storage-bench` | Ivory | 769 | Rp2.400.000 | Rp2.760.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-storage-bench` | Mid Grey | 769 | Rp2.400.000 | Rp2.760.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-storage-bench` | Black | 769 | Rp2.550.000 | Rp2.760.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| GUISE `guise-storage-bench` | Canyon | 769 | Rp2.550.000 | Rp2.760.000 | NEEDS REVIEW — Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) |
| GUISE `guise-storage-bench` | D. Grey | 769 | Rp2.550.000 | Rp2.760.000 | NEEDS REVIEW — Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) |
| GUISE `guise-storage-bench` | Peanut | 769 | Rp2.550.000 | Rp2.760.000 | NEEDS REVIEW — Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) |
| GUISE `guise-storage-bench` | Snow | 769 | Rp2.550.000 | Rp2.760.000 | NEEDS REVIEW — Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) |
| GUISE `guise-storage-bench` | Vl. Grey | 769 | Rp2.550.000 | Rp2.760.000 | NEEDS REVIEW — Beberapa varian berbagi ID 769 dan tidak ada yang = master (beda dengan "Blue": Rp150.000) |
| GUISE `guise-storage-bench` | Black | 769 | Rp2.400.000 | Rp2.760.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| SF3S X07 `sf3s-x07` | — | 831 | Rp8.420.000 | Rp6.240.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js |
| STAX MINIMALIS STACKABLE CHAIR `stax-minimalis-stackable-chair` | Set | 806 | Rp4.320.000 | Rp4.360.000 | NEEDS REVIEW — Belum terjelaskan (master lebih tinggi) |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Terang | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Black | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Blue | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Custard | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Graphite | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Ivory | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Terang › Mid Grey | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Black | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Blue | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Custard | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Graphite | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Ivory | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX 2 SEATER `cubix-series-2-seater-ac-ac-kayu-terang` | Gelap › Mid Grey | — | Rp2.194.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Terang | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Terang › Black | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Terang › Blue | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Terang › Custard | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Terang › Graphite | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Terang › Ivory | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Terang › Mid Grey | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Gelap | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Gelap › Black | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Gelap › Blue | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Gelap › Custard | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Gelap › Graphite | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Gelap › Ivory | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AL `cubix-series-1-seater-al-kayu-terang` | Gelap › Mid Grey | — | Rp997.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Terang | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Terang › Black | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Terang › Blue | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Terang › Custard | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Terang › Graphite | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Terang › Ivory | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Terang › Mid Grey | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Gelap | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Gelap › Black | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Gelap › Blue | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Gelap › Custard | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Gelap › Graphite | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Gelap › Ivory | — | Rp1.102.500 | — | tanpa higprodukID |
| CUBIX AC `cubix-series-1-seater-ac-kayu-terang` | Gelap › Mid Grey | — | Rp1.102.500 | — | tanpa higprodukID |
| DELUNE SERIES `delune-series-sw14` | — | 771 | Rp3.614.000 | Rp3.164.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| SF3S 174 `sf3s-174` | — | 825 | Rp4.860.000 | Rp5.260.000 | DIDUKUNG DATA (tertukar) — Harga tertukar dengan SF3S 142 (ID 824): harga situs ini = master ID 824 dan sebaliknya · harga tingkat produk (semua varian = buatan situs) — saat ini TIDAK diterapkan oleh shared/master-price.js |
| CUBIX SIDE TABLE `cubix-series-meja-sudut-side` | Terang | 42 | Rp780.000 | Rp897.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SIDE TABLE `cubix-series-meja-sudut-side` | Gelap | 41 | Rp780.000 | Rp897.000 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| HALVED `halved-dining-table` | — | 71 | Rp7.890.000 | Rp3.575.000 | NEEDS REVIEW — Kemungkinan beda ukuran — ID 71 = "HALVED 200" — situs tidak menyebut ukuran; cek apakah harga situs untuk ukuran lain |
| EORDE `eorde-coffee-table` | — | 55 | Rp4.899.000 | Rp5.633.850 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CRUISEO `cruiseo-dining-table` | — | 4 | Rp19.350.000 | Rp516.000 | TERVERIFIKASI SALAH ID — Salah mapping ID — ID 4 = "AETHER - CLOUD K100" (lampu), bukan meja makan CRUISEO |
| ASHARA 54 `ashara-54-nightstand` | — | 10 | Rp6.799.200 | Rp7.819.080 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| EORDE `eorde-curio-tv-cabinet` | — | 58 | Rp5.199.000 | Rp5.978.850 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| AETHER SERIES `aether-series-cloud-r7` | 100cm | 675 | Rp503.000 | Rp503.280 | NEEDS REVIEW — Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan |
| AETHER SERIES `aether-series-cloud-m1` | — | 677 | Rp818.000 | Rp546.240 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| VOID SKY VX1 `void-sky-vx1` | — | 678 | Rp819.000 | Rp401.600 | TERVERIFIKASI SALAH ID — Salah mapping ID — ID 678 = "VOID - Cloud G1", bukan VOID SKY VX1 |
| OZ `oz-floor-lamp-stand` | White | 695 | Rp936.000 | Rp788.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| OZ `oz-floor-lamp-stand` | Black | 694 | Rp936.000 | Rp788.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| AETHER SKY `aether-sky-r100` | — | 2 | Rp398.680 | Rp398.000 | NEEDS REVIEW — Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan |
| SOMNO BED PILLOW `somno-bed-pillow` | Standar | 128 | Rp99.000 | Rp159.000 | DIDUKUNG DATA (tertukar) — Harga tertukar dengan "Standar Lite" (ID 129): harga situs ini = master ID 129 dan sebaliknya |
| SOMNO BED PILLOW `somno-bed-pillow` | Standar Lite | 129 | Rp159.000 | Rp99.000 | DIDUKUNG DATA (tertukar) — Harga tertukar dengan "Standar" (ID 128): harga situs ini = master ID 128 dan sebaliknya |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Black | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Graphite | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Mid Grey | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Moss | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Red | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Blue | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Kiwi | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Brown | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Custard | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-b` | Ivory | 36 | Rp108.000 | Rp124.200 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| STORAGE TRAY `storage-tray-each` | S | 647 | Rp9.978 | Rp9.900 | NEEDS REVIEW — Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan |
| STORAGE TRAY `storage-tray-each` | M | 648 | Rp23.978 | Rp24.000 | NEEDS REVIEW — Selisih kecil (≤ Rp1.000) — kemungkinan pembulatan |
| STORAGE TRAY `storage-tray-each` | L | 649 | Rp19.798 | Rp29.000 | NEEDS REVIEW — Belum terjelaskan (master lebih tinggi) |
| DRINKING GLASS `drinking-glass-each` | — | 659 | Rp38.400 | Rp31.900 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Custard | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Black | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Graphite | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Mid Grey | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Red | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Blue | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Ivory | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Moss | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Kiwi | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| CUBIX SERIES `cubix-series-throw-pillow-set` | Brown | 38 | Rp173.000 | Rp198.950 | NEEDS REVIEW — Pola ×1,15: price1 = harga situs × 1,15 (pola yang sama di banyak produk) |
| MIERU `mieru-round-wall-mirror` | — | 845 | Rp689.000 | Rp649.000 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| CAPRA DELUXE OTTOMAN `capra-deluxe-ottoman` | — | — | Rp2.714.000 | — | tanpa higprodukID |
| ACRYLIC MIRROR `acrylic-mirror-emerald-jade-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 198 | Rp917.700 | Rp772.800 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| ACRYLIC MIRROR `acrylic-mirror-blessing-gold-122-x-244-cm-thickness-1-mm-akrilik-cermin` | 2 mm | 177 | Rp931.950 | Rp899.250 | NEEDS REVIEW — Belum terjelaskan (master lebih rendah) |
| ACRYLIC MIRROR `acrylic-mirror-bronze-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 197 | Rp772.800 | Rp780.500 | NEEDS REVIEW — Belum terjelaskan (master lebih tinggi) |
| ACRYLIC MIRROR `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | 1 mm | 178 | Rp559.512 | Rp588.960 | NEEDS REVIEW — Belum terjelaskan (master lebih tinggi) |
| ACRYLIC MIRROR `acrylic-mirror-silver-122-x-244-cm-thickness-1-or-2-mm-akrilik-cermin` | 2 mm | 179 | Rp931.950 | Rp981.000 | NEEDS REVIEW — Belum terjelaskan (master lebih tinggi) |
| ACRYLIC MIRROR `acrylic-mirror-black-122-x-244-cm-thickness-1-mm-akrilik-cermin` | — | 196 | Rp772.800 | Rp780.500 | NEEDS REVIEW — Belum terjelaskan (master lebih tinggi) |

