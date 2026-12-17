/* Daftar opsi tambahan (Customize) yang TERBUKTI — satu-satunya sumber priceAdd untuk varian asli.
   Dipakai tools/hig-components.js --apply. Opsi baru hanya boleh ditambahkan dengan bukti yang sama:
     1. varian lain di produk yang sama memakai higprodukID yang sama dan harganya = price1 (harga dasar);
     2. varian opsi = price1 + tambahan, dan tambahan itu seragam di semua varian opsi produk tersebut;
     3. bukan pola ×1,15 (selisih harga toko vs HIG yang belum terjelaskan — bukan Customize).
   Bukti: snapshot price1 16 Des 2026 (docs/master-price/data/master-price1-2026-12-16.json) + data xionco.shop
   (data/source/xionco-shop*.json, listvariant[].price) yang identik dengan data/products.json.
   Rumus semua opsi: Final = price1(higprodukID) + add. Saat API gagal: Final = price (cadangan, sudah termasuk add). */
'use strict';

const OPTIONS = [
  { product: 'kyrios', group: 'Faux leather', k: 'material.fauxleather', baseId: 69, add: 690000,
    name: 'Faux leather (Cherokee) — KYRIOS 3 Seater', evidence: 'Fabric (ID 69) = Rp3.978.000 = price1 69; Faux leather (ID 69) = Rp4.668.000' },
  { product: 'kyrios-1-seater', group: 'Faux leather', k: 'material.fauxleather', baseId: 68, add: 200000,
    name: 'Faux leather (Cherokee) — KYRIOS 1 Seater', evidence: 'Fabric (ID 68) = Rp2.749.500 = price1 68; Faux leather = Rp2.949.500' },
  { product: 'guise', group: 'Faux leather', k: 'material.fauxleather', baseId: 67, add: 450000,
    name: 'Faux leather (Cherokee) — GUISE Signature 3 Seater', evidence: 'Fabric (ID 67) = Rp4.068.000 = price1 67; Faux leather = Rp4.518.000' },
  { product: 'guise-2-seater', group: 'Faux leather', k: 'material.fauxleather', baseId: 66, add: 300000,
    name: 'Faux leather (Cherokee) — GUISE 2 Seater', evidence: 'Fabric (ID 66) = Rp2.950.000 = price1 66; Faux leather = Rp3.250.000' },
  { product: 'guise-1-seater', group: 'Faux leather', k: 'material.fauxleather', baseId: 65, add: 250000,
    name: 'Faux leather (Cherokee) — GUISE 1 Seater', evidence: 'Fabric (ID 65) = Rp2.714.000 = price1 65; Faux leather = Rp2.964.000' },
  { product: 'tesse-kursi-puff-ottoman', group: 'Luar 3 Layer', k: 'packing.luar3layer', baseId: 133, add: 30000,
    name: 'Packing 3 lapis (luar Jabodetabek) — TESSE', evidence: 'sub "Jabodetabek" (ID 133) = Rp520.650 = price1 133; sub "Luar 3 Layer" = Rp550.650' },
  { product: 'gliza-tv-cabinet-stand', group: 'Packing Kayu', k: 'packing.kayu', baseId: 62, add: 300000,
    name: 'Packing kayu — GLIZA', evidence: '"Packing Plastik" (ID 62) = Rp2.976.750 = price1 62; "Packing Kayu" = Rp3.276.750' },
  { product: 'aether-cloud-ae8', group: 'Bulb included', k: 'lamp.bulb', baseId: 797, add: 30000,
    name: 'Bohlam disertakan — AETHER CLOUD AE8', evidence: '"Bulb not included" (ID 797) = Rp342.347 = price1 797; "Bulb included" = Rp372.347' },
];

/** Opsi terbukti untuk (produk, grup/label, ID dasar, tambahan) — null bila tidak ada di daftar. */
function approved(product, group, baseId, add) {
  return OPTIONS.find((o) => o.product === product && o.group === group && o.baseId === baseId && o.add === add) || null;
}

module.exports = { OPTIONS, approved };
