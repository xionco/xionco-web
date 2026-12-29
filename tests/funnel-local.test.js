/* Integration — tools/funnel.js (mirror lokal /api/order untuk node tools/serve.js): kontrak sama dengan worker Tahap B.
   Memakai file sementara (XIONCO_FUNNEL_FILE) — data/private/funnel.json tidak disentuh.  Jalankan: node --test tests/ */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { EventEmitter } = require("events");

const FILE = path.join(
  fs.mkdtempSync(path.join(os.tmpdir(), "xc-funnel-")),
  "funnel.json",
);
process.env.XIONCO_FUNNEL_FILE = FILE;
process.env.XIONCO_FEATURES_FILE = path.join(
  path.dirname(FILE),
  "features.json",
);
fs.writeFileSync(
  process.env.XIONCO_FEATURES_FILE,
  '{"features":{"masterPrice":false}}',
);
const funnel = require("../tools/funnel.js");
const F = require("./helpers/order-fixtures.js");

function call(p, body, method) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method || "POST";
    req.destroy = () => {};
    const send = (res, status, obj) => resolve({ status, json: obj });
    funnel.handle(req, {}, p, send, () => true);
    process.nextTick(() => {
      req.emit(
        "data",
        Buffer.from(typeof body === "string" ? body : JSON.stringify(body)),
      );
      req.emit("end");
    });
  });
}
const db = () => JSON.parse(fs.readFileSync(FILE, "utf8"));
const order = (extra) =>
  F.orderOf(
    [{ id: "kyrios", v: 0, s: -1, q: 1 }],
    { zone: "jabodetabek", install: true },
    extra,
  );
const payload = (o) => ({
  order: o,
  vid: "VABCDEFGH12",
  ref: "W-ABC123",
  eid: "lea-1",
});

test("lokal: pesanan valid → pending, amplop client/server, shadow match; status browser diabaikan", async () => {
  const o = order({ status: "paid" });
  const r = await call("/api/order", payload(o));
  assert.deepEqual(r, {
    status: 200,
    json: { ok: true, id: o.id, ref: "W-ABC123" },
  });
  const x = db().orders.find((y) => y.id === o.id);
  assert.equal(x.status, "pending");
  assert.equal(x.total, o.total);
  assert.deepEqual(x.data.client, o);
  assert.equal(x.data.server.status, "pending");
  assert.equal(x.data.server.shadow.status, "match");
});

test("lokal: ID duplikat → 409, data lama utuh", async () => {
  const o = order();
  assert.equal((await call("/api/order", payload(o))).status, 200);
  const before = JSON.stringify(db().orders.find((y) => y.id === o.id));
  const r = await call(
    "/api/order",
    payload(Object.assign({}, o, { total: 1, status: "paid" })),
  );
  assert.deepEqual(r, {
    status: 409,
    json: { ok: false, error: "duplikat", id: o.id },
  });
  assert.equal(JSON.stringify(db().orders.find((y) => y.id === o.id)), before);
  assert.equal(db().orders.filter((y) => y.id === o.id).length, 1);
});

test("lokal: tidak sah → 400 tanpa menyimpan; /api/ref membaca kolom yang sama", async () => {
  const n = db().orders.length;
  for (const b of [
    payload(Object.assign(order(), { id: "x" })),
    { vid: "VABCDEFGH12", ref: "W-ABC123", order: null },
    "{rusak",
  ])
    assert.equal((await call("/api/order", b)).status, 400);
  assert.equal(db().orders.length, n);
  const r = await call("/api/ref/W-ABC123", "", "GET");
  assert.ok(r.json.orders.length >= 2);
  assert.ok(r.json.orders.every((x) => x.status === "pending"));
  assert.deepEqual(Object.keys(r.json.orders[0]).sort(), [
    "at",
    "first",
    "id",
    "last",
    "status",
    "total",
  ]);
});

/* Tahap C — payload ver 'c1' di server lokal (kontrak sama dengan worker) */
const c1 = (extra) =>
  F.orderC1(
    [
      { id: "kyrios", v: 6, s: -1, q: 1 },
      { id: "vazratrack", v: 0, s: -1, q: 1, kit: { rail: 50, eu: 1, usb: 0 } },
    ],
    { zone: "jatim", install: true },
    extra,
  );

test("lokal c1: harga sama → 200 verified + value + eid; tersimpan v4 + snapshot + versi katalog", async () => {
  const o = c1();
  const r = await call("/api/order", payload(o));
  assert.deepEqual(r, {
    status: 200,
    json: {
      ok: true,
      id: o.id,
      ref: "W-ABC123",
      verify: "verified",
      value: o.expect.total,
      eid: "lea-1",
    },
  });
  const x = db().orders.find((y) => y.id === o.id);
  assert.equal(x.data.v, 4);
  assert.equal(x.data.server.path, "c1");
  assert.equal(x.total, o.expect.total);
  const sn = x.data.server.snapshot;
  assert.equal(sn.verified, true);
  assert.equal(sn.total, o.expect.total);
  assert.equal(
    sn.catalog.sha256,
    require("crypto").createHash("sha256").update(F.DOC_BUF).digest("hex"),
  );
});

test("lokal c1: angka browser tidak cocok → 409 price_changed (tidak disimpan); disetujui → 200; kiriman ulang → 409 mine", async () => {
  const o = c1();
  o.items[0].price -= 100000;
  o.expect.items[0] -= 100000;
  o.expect.subtotal -= 100000;
  o.expect.total -= 100000;
  const n = db().orders.length;
  const r = await call("/api/order", payload(o));
  assert.equal(r.status, 409);
  assert.equal(r.json.error, "price_changed");
  assert.equal(r.json.next.items[0], o.items[0].price + 100000);
  assert.equal(db().orders.length, n);
  const a = JSON.parse(JSON.stringify(o));
  a.items.forEach((it, i) => {
    it.price = r.json.next.items[i];
  });
  Object.assign(a, {
    subtotal: r.json.next.subtotal,
    discount: r.json.next.discount,
    shipping: r.json.next.shipping,
    install: r.json.next.install,
    total: r.json.next.total,
  });
  a.expect = F.APP.orderExpect(a);
  const ok = await call("/api/order", payload(a));
  assert.equal(ok.status, 200);
  const dup = await call("/api/order", payload(a));
  assert.equal(dup.status, 409);
  assert.equal(dup.json.mine, true);
  assert.equal(dup.json.value, r.json.next.total);
});

test("lokal c1: payload tidak lengkap → 400 payload", async () => {
  const o = c1();
  delete o.items[1].sel;
  const r = await call("/api/order", payload(o));
  assert.equal(r.status, 400);
  assert.equal(r.json.error, "payload");
  assert.ok(r.json.detail.includes("items[1].sel"));
});

test("lokal: indeks hilang / rusak / basi → 503 verify_unavailable (c1); browser lama tetap diterima & ditandai legacy", async () => {
  const dir = path.dirname(FILE),
    good = fs.readFileSync(
      path.join(__dirname, "..", "data", "price-index.json"),
      "utf8",
    ),
    stale = JSON.parse(good);
  stale.src.sha256 = "0".repeat(64);
  const cases = [
    ["index_missing", null],
    ["index_corrupt", '{"v":'],
    ["index_stale", JSON.stringify(stale)],
  ];
  try {
    for (const [reason, text] of cases) {
      const ix = path.join(dir, "ix-" + reason + ".json");
      if (text != null) fs.writeFileSync(ix, text);
      process.env.XIONCO_PRICE_INDEX = ix;
      const n = db().orders.length;
      const r = await call("/api/order", payload(c1()));
      assert.deepEqual(
        [r.status, r.json.error, r.json.reason],
        [503, "verify_unavailable", reason],
      );
      assert.equal(db().orders.length, n);
      const o = order(),
        l = await call("/api/order", payload(o));
      assert.equal(l.status, 200, "browser lama tidak ditolak");
      const x = db().orders.find((y) => y.id === o.id);
      assert.deepEqual(
        [x.data.server.path, x.data.server.verified, x.data.server.catalog],
        ["legacy", false, { sha256: null, error: reason }],
      );
    }
  } finally {
    delete process.env.XIONCO_PRICE_INDEX;
  }
});

test("lokal c1: manipulasi jenis item → 400; produk hilang dari katalog → 409 item_unavailable", async () => {
  const o = c1();
  o.items[0].sel = { t: "custom" };
  assert.deepEqual([(await call("/api/order", payload(o))).status], [400]);
  const g = c1();
  g.items[0].sel.vk = "TIDAK-ADA";
  const r = await call("/api/order", payload(g));
  assert.deepEqual(
    [r.status, r.json.error, r.json.items[0].reason],
    [409, "item_unavailable", "sel"],
  );
});

test.after(() =>
  fs.rmSync(path.dirname(FILE), { recursive: true, force: true }),
);
