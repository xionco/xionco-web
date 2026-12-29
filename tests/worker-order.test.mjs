/* Integration — POST /api/order lewat worker/index.js (Tahap B): status dari server, tanpa menimpa, shadow terpisah, Meta CAPI.
   D1 tiruan = SQLite sungguhan (node:sqlite) dengan skema FUNNEL_SCHEMA asli; aset statis = file repo.  Jalankan: node --test tests/ */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/index.js";
import { _resetCatalog, EVENTS, FUNNEL_SCHEMA } from "../worker/funnel.js";

const require = createRequire(import.meta.url);
const F = require("./helpers/order-fixtures.js");
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://xionco.example";
const REF = "W-ABC123",
  VID = "VABCDEFGH12";

/** D1 tiruan di atas SQLite (prepare/bind/first/all/run/batch) */
function d1() {
  const db = new DatabaseSync(":memory:");
  FUNNEL_SCHEMA.forEach((q) => db.exec(q)); // skema asli (setup() index.js hanya jalan sekali per modul)
  const stmt = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => stmt(sql, a),
    first: async () => {
      const r = db.prepare(sql).get(...args);
      return r ? { ...r } : null;
    },
    all: async () => ({
      results: db
        .prepare(sql)
        .all(...args)
        .map((r) => ({ ...r })),
    }),
    run: async () => {
      const r = db.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(r.changes) } };
    },
  });
  return {
    raw: db,
    prepare: (sql) => stmt(sql),
    batch: async (list) => {
      const out = [];
      for (const s of list) out.push(await s.run());
      return out;
    },
  };
}
function assets(over = {}) {
  return {
    fetch: async (req) => {
      const p = new URL(req.url).pathname;
      if (over[p]) return over[p]();
      if (p === "/data/features.json")
        return new Response('{"features":{"masterPrice":false}}', {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      const f = path.join(ROOT, p);
      if (!fs.existsSync(f)) return new Response("tidak ada", { status: 404 });
      return new Response(fs.readFileSync(f), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    },
  };
}
function ctx() {
  const w = [];
  return { w, waitUntil: (p) => w.push(p), done: () => Promise.all(w) };
}
function capiSpy() {
  const calls = [];
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response("{}", { status: 200 });
  };
  return {
    calls,
    restore: () => {
      globalThis.fetch = orig;
    },
  };
}
const ENV = (extra = {}) => ({ DB: d1(), ASSETS: assets(), ...extra });
async function post(env, body, opt = {}) {
  const c = ctx();
  const res = await worker.fetch(
    new Request(ORIGIN + (opt.path || "/api/order"), {
      method: opt.method || "POST",
      headers: {
        "content-type": "application/json",
        origin: opt.origin || ORIGIN,
        "user-agent": "uji",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
    c,
  );
  await c.done();
  return { status: res.status, json: await res.json(), ctx: c };
}
const row = (env, id) => {
  const r = env.DB.raw
    .prepare("SELECT * FROM funnel_order WHERE id = ?")
    .get(id);
  return r ? { ...r, data: JSON.parse(r.data) } : null;
};
const count = (env) =>
  Number(env.DB.raw.prepare("SELECT COUNT(*) n FROM funnel_order").get().n);
const order = (extra, entries) =>
  F.orderOf(
    entries || [
      { id: "kyrios", v: 6, s: -1, q: 1 },
      { id: "cameo", v: 0, s: -1, q: 2 },
    ],
    { zone: "jatim", install: true, promo: "XIONCO10" },
    extra,
  );
const payload = (o, extra) => ({
  order: o,
  vid: VID,
  ref: REF,
  eid: "lea-uji123",
  url: ORIGIN + "/v5/#/bayar",
  fbp: "fb.1.1.1",
  fbc: "",
  ...extra,
});

test.beforeEach(() => _resetCatalog());

test("pesanan valid: 200, respons sama seperti sebelumnya, status pending, total kolom = angka browser, data terpisah client/server, shadow match", async () => {
  const env = ENV(),
    o = order();
  const r = await post(env, payload(o));
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { ok: true, id: o.id, ref: REF });
  const x = row(env, o.id);
  assert.equal(x.status, "pending");
  assert.equal(x.total, o.total);
  assert.equal(x.vid, VID);
  assert.equal(x.ref, REF);
  assert.deepEqual(JSON.parse(x.first), { utm_source: "uji", at: 1 });
  assert.equal(x.data.v, 2);
  assert.deepEqual(x.data.client, o, "pesanan browser tersimpan utuh");
  assert.equal(x.data.server.status, "pending");
  assert.equal(x.data.server.shadow.status, "match");
  assert.equal(x.data.server.shadow.sum.total.server, o.total);
  // Tahap D: jalur legacy ditandai, tidak pernah verified; versi katalog = sha256 products.json (indeks harga)
  const sha = JSON.parse(
    fs.readFileSync(path.join(ROOT, "data", "price-index.json"), "utf8"),
  ).src.sha256;
  assert.deepEqual(
    [x.data.server.path, x.data.server.verified, x.data.server.catalog],
    ["legacy", false, { sha256: sha }],
  );
  assert.equal(x.data.server.shadow.catalog, sha);
});

test("manipulasi status: paid / completed / status internal dari browser diabaikan → pending", async () => {
  for (const st of [
    "paid",
    "completed",
    "PAID",
    "refunded",
    "shipped",
    "x".repeat(500),
    1,
    null,
    { a: 1 },
  ]) {
    const env = ENV(),
      o = order({ status: st });
    const r = await post(env, payload(o));
    assert.equal(r.status, 200);
    const x = row(env, o.id);
    assert.equal(x.status, "pending", JSON.stringify(st));
    assert.equal(x.data.server.status, "pending");
    assert.deepEqual(
      x.data.client.status,
      st,
      "klaim browser tetap terlihat untuk audit",
    );
  }
  // status di level body juga tidak berpengaruh
  const env = ENV(),
    o = order();
  await post(env, payload(o, { status: "paid" }));
  assert.equal(row(env, o.id).status, "pending");
});

test("ID duplikat: 409, data lama utuh (status, total, data, shadow), tanpa event Lead kedua", async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ META_PIXEL_ID: "123", META_CAPI_TOKEN: "tok" }),
      o = order();
    assert.equal((await post(env, payload(o))).status, 200);
    const before = env.DB.raw
      .prepare("SELECT * FROM funnel_order WHERE id = ?")
      .get(o.id);
    const evil = Object.assign({}, o, {
      total: 1,
      status: "paid",
      items: [{ id: "cameo", name: "x", variant: "", qty: 1, price: 1 }],
      customer: { name: "Penyerang" },
    });
    const r = await post(
      env,
      payload(evil, { vid: "VZZZZZZZZZZ", ref: "W-ZZZZZZ" }),
    );
    assert.equal(r.status, 409);
    assert.deepEqual(r.json, { ok: false, error: "duplikat", id: o.id });
    assert.deepEqual(
      {
        ...env.DB.raw
          .prepare("SELECT * FROM funnel_order WHERE id = ?")
          .get(o.id),
      },
      { ...before },
    );
    assert.equal(count(env), 1);
    assert.equal(
      spy.calls.filter((c) => c.body.data[0].event_name === "Lead").length,
      1,
      "Lead hanya untuk insert pertama",
    );
    // POST ulang identik (retry jaringan) → juga 409, tetap satu baris
    assert.equal((await post(env, payload(o))).status, 409);
    assert.equal(count(env), 1);
  } finally {
    spy.restore();
  }
});

test("ID duplikat bersamaan (dua POST paralel) → tepat satu 200 & satu 409", async () => {
  const env = ENV(),
    o = order();
  const [a, b] = await Promise.all([
    post(env, payload(o)),
    post(env, payload(Object.assign({}, o, { total: 5 }))),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  assert.equal(count(env), 1);
});

test("pesanan tidak sah → 400/403/413 tanpa menyimpan & tanpa CAPI", async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ META_PIXEL_ID: "123", META_CAPI_TOKEN: "tok" }),
      o = order();
    const bad = [
      [payload(o, { ref: "W-abc" }), 400],
      [payload(o, { vid: "x" }), 400],
      [payload(Object.assign({}, o, { id: "XC-abc" })), 400],
      [payload(Object.assign({}, o, { id: "ZZ-ABCDEF" })), 400],
      [payload(null), 400],
      [payload([o]), 400],
      [{ vid: VID, ref: REF }, 400],
      ["{bukan json", 400],
      [payload(Object.assign({}, o, { pad: "x".repeat(41000) })), 413],
    ];
    for (const [b, st] of bad)
      assert.equal(
        (await post(env, b)).status,
        st,
        JSON.stringify(b).slice(0, 80),
      );
    assert.equal(
      (await post(env, payload(o), { origin: "https://jahat.example" })).status,
      403,
    );
    assert.equal(count(env), 0);
    assert.equal(spy.calls.length, 0);
  } finally {
    spy.restore();
  }
});

test("items rusak (bukan array / berisi null) tidak membuat 500 setelah pesanan tersimpan", async () => {
  for (const items of ["abc", [null, 5], { a: 1 }]) {
    const env = ENV({ META_PIXEL_ID: "123", META_CAPI_TOKEN: "tok" }),
      o = order({ items });
    const spy = capiSpy();
    try {
      const r = await post(env, payload(o));
      assert.equal(r.status, 200, JSON.stringify(items));
      assert.equal(row(env, o.id).data.server.shadow.status, "invalid");
      assert.equal(spy.calls.length, 1);
    } finally {
      spy.restore();
    }
  }
});

test("pesanan dengan harga dimanipulasi tetap diterima seperti sekarang (bukan enforcement) — selisih tercatat di shadow", async () => {
  const env = ENV(),
    o = order();
  const real = o.items[0].price;
  o.items[0].price = 1000;
  o.subtotal -= real - 1000;
  o.total = 1;
  const r = await post(env, payload(o));
  assert.equal(r.status, 200);
  const x = row(env, o.id);
  assert.equal(
    x.total,
    1,
    "kolom total = angka browser (tidak diubah di Tahap B)",
  );
  const sh = x.data.server.shadow;
  assert.equal(sh.status, "mismatch");
  assert.equal(sh.items[0].diff, 1000 - real);
  assert.equal(sh.clientArith, false);
  assert.equal(sh.sum.total.client, 1);
  assert.notEqual(sh.sum.total.server, 1);
});

test("shadow gagal (katalog tidak terbaca) tidak menggagalkan pesanan → shadow.status error", async () => {
  const env = ENV({
      ASSETS: assets({
        "/data/products.json": () => new Response("x", { status: 500 }),
      }),
    }),
    o = order();
  const r = await post(env, payload(o));
  assert.equal(r.status, 200);
  const x = row(env, o.id);
  assert.equal(x.status, "pending");
  assert.equal(x.data.server.shadow.status, "error");
  assert.match(x.data.server.shadow.error, /products\.json 500/);
  // katalog pulih → pesanan berikutnya dihitung (cache gagal tidak disimpan)
  env.ASSETS = assets();
  const o2 = order();
  await post(env, payload(o2));
  assert.equal(row(env, o2.id).data.server.shadow.status, "match");
});

test("shadow hanya memperbarui baris yang masih queued — tidak menimpa data yang sudah dihitung", async () => {
  const { shadowOrder } = await import("../worker/funnel.js");
  const env = ENV(),
    o = order();
  await post(env, payload(o));
  const before = env.DB.raw
    .prepare("SELECT data FROM funnel_order WHERE id = ?")
    .get(o.id).data;
  await shadowOrder(env, ORIGIN, Object.assign({}, o, { total: 9 }), {
    status: "paid",
    at: "x",
    shadow: { status: "queued" },
  });
  assert.equal(
    env.DB.raw.prepare("SELECT data FROM funnel_order WHERE id = ?").get(o.id)
      .data,
    before,
  );
});

test("pesanan besar disimpan utuh (JSON tidak terpotong)", async () => {
  const env = ENV(),
    o = order({ note: "n".repeat(32000) });
  assert.equal((await post(env, payload(o))).status, 200);
  assert.equal(row(env, o.id).data.client.note.length, 32000);
});

test("Meta CAPI Lead: nilai, mata uang, event_id & isi sama seperti sebelumnya (angka browser, bukan shadow); satu kali per pesanan", async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ META_PIXEL_ID: "123", META_CAPI_TOKEN: "tok" }),
      o = order();
    o.total += 777; // nilai browser berbeda dari server → CAPI tetap memakai angka browser (Tahap B tidak mengubah nilai)
    await post(env, payload(o));
    assert.equal(spy.calls.length, 1);
    const ev = spy.calls[0].body.data[0];
    assert.match(
      spy.calls[0].url,
      /graph\.facebook\.com\/v21\.0\/123\/events\?access_token=tok/,
    );
    assert.equal(ev.event_name, "Lead");
    assert.equal(ev.event_id, "lea-uji123");
    assert.deepEqual(ev.custom_data, {
      currency: "IDR",
      value: o.total,
      content_ids: o.items.map((i) => i.id),
      content_type: "product",
    });
    assert.equal(ev.action_source, "website");
    assert.equal(ev.user_data.ph.length, 1);
    assert.equal(ev.user_data.em.length, 1);
    assert.equal(ev.user_data.ph[0].length, 64);
    assert.notEqual(
      ev.custom_data.value,
      row(env, o.id).data.server.shadow.sum.total.server,
      "shadow tidak dikirim ke Meta",
    );
    assert.ok(!JSON.stringify(spy.calls[0].body).includes("shadow"));
  } finally {
    spy.restore();
  }
});

test("Meta CAPI tanpa kunci (dummy) → tidak ada request ke Meta", async () => {
  const spy = capiSpy();
  try {
    await post(ENV(), payload(order()));
    assert.equal(spy.calls.length, 0);
  } finally {
    spy.restore();
  }
});

test("Purchase: tidak ada jalur server yang mengirim Purchase dari /api/order; /api/t masih meneruskan event browser apa adanya (temuan M1, belum diubah)", async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ META_PIXEL_ID: "123", META_CAPI_TOKEN: "tok" });
    await post(env, payload(order({ status: "paid" })));
    assert.ok(!spy.calls.some((c) => c.body.data[0].event_name === "Purchase"));
    assert.ok(EVENTS.includes("Purchase"));
    const r = await post(
      env,
      { vid: VID, ref: REF, ev: "Purchase", eid: "pur-x", d: { value: 5 } },
      { path: "/api/t" },
    );
    assert.equal(r.status, 200);
    const pur = spy.calls.filter(
      (c) => c.body.data[0].event_name === "Purchase",
    );
    assert.equal(pur.length, 1);
    assert.equal(
      pur[0].body.data[0].custom_data.value,
      5,
      "perilaku lama terdokumentasi — perlu persetujuan untuk ditutup",
    );
  } finally {
    spy.restore();
  }
});

test("callback pembayaran: tidak ada route yang bisa mengubah status (PUT/PATCH/route lain) — status tetap pending", async () => {
  const env = ENV(),
    o = order();
  await post(env, payload(o));
  for (const [m, p] of [
    ["PUT", "/api/order"],
    ["PATCH", "/api/order"],
    ["DELETE", "/api/order"],
    ["POST", "/api/order/paid"],
    ["POST", "/api/order/" + o.id],
    ["POST", "/api/payment/callback"],
    ["POST", "/api/pay/notify"],
    ["GET", "/api/order"],
  ]) {
    const c = ctx();
    let res;
    try {
      res = await worker.fetch(
        new Request(ORIGIN + p, {
          method: m,
          headers: { origin: ORIGIN, "content-type": "application/json" },
          body:
            m === "GET"
              ? undefined
              : JSON.stringify({ id: o.id, status: "paid" }),
        }),
        env,
        c,
      );
    } catch (e) {
      res = null;
    }
    assert.ok(
      !res ||
        res.status === 404 ||
        res.status >= 400 ||
        (await res.clone().text()) === "tidak ada",
      `${m} ${p}`,
    );
  }
  assert.equal(row(env, o.id).status, "pending");
  assert.equal(row(env, o.id).data.server.status, "pending");
});

test("regresi alur order: 40 pesanan buatan browser berturut-turut (berbagai produk, zona, promo) → semua tersimpan pending, match, CAPI satu per pesanan", async () => {
  const spy = capiSpy();
  try {
    const env = ENV({ META_PIXEL_ID: "123", META_CAPI_TOKEN: "tok" }),
      zones = [
        "jabodetabek",
        "jabar",
        "jateng",
        "jatim",
        "bali",
        "sumatera",
        "kalsul",
        "timur",
      ];
    const ids = F.CAT.list.map((p) => p.id).filter((id) => id !== "vazratrack");
    for (let i = 0; i < 40; i++) {
      const p = F.CAT.byId[ids[(i * 7) % ids.length]],
        nd = F.nodesOf(p),
        s = nd[i % nd.length];
      const o = F.orderOf(
        [
          { id: p.id, v: s.v, s: s.s, q: 1 + (i % 3) },
          {
            id: "vazratrack",
            v: 0,
            s: -1,
            q: 1,
            kit: { rail: 50, eu: i % 3, usb: 1 },
          },
        ],
        {
          zone: zones[i % 8],
          install: i % 2 === 0,
          promo: i % 4 === 0 ? "XIONCO10" : "",
        },
      );
      const r = await post(env, payload(o, { eid: "lea-" + i }));
      assert.equal(r.status, 200);
      const x = row(env, o.id);
      assert.equal(x.status, "pending");
      assert.equal(x.total, o.total);
      assert.equal(
        x.data.server.shadow.status,
        "match",
        JSON.stringify(x.data.server.shadow.items),
      );
    }
    assert.equal(count(env), 40);
    assert.equal(spy.calls.length, 40);
    assert.deepEqual(
      spy.calls.map((c) => c.body.data[0].event_id),
      Array.from({ length: 40 }, (_, i) => "lea-" + i),
    );
  } finally {
    spy.restore();
  }
});

test("/api/ref masih membaca kolom yang sama (id, at, total, status, first, last)", async () => {
  const env = ENV({ ADMIN_KEY: "k" }),
    o = order({ status: "paid" });
  await post(env, payload(o));
  const res = await worker.fetch(
    new Request(ORIGIN + "/api/ref/" + REF, {
      headers: { "x-admin-key": "k" },
    }),
    env,
    ctx(),
  );
  const j = await res.json();
  assert.equal(j.orders.length, 1);
  assert.deepEqual(Object.keys(j.orders[0]).sort(), [
    "at",
    "first",
    "id",
    "last",
    "status",
    "total",
  ]);
  assert.equal(j.orders[0].status, "pending");
});
