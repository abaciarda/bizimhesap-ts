import assert from "node:assert/strict";
import { test } from "node:test";
import { BizimHesapClient } from "../src/client.js";
import { BizimHesapError } from "../src/errors.js";

test("depo listesini okur", async () => {
  const warehouse = { id: "WH-TEST", title: "Ana Depo" };
  const fetchImpl: typeof fetch = async (url, options) => {
    assert.equal(String(url), "https://uygulama.bizimhesap.com/api/b2b/warehouses");
    assert.equal(options?.method, "GET");
    assert.equal(new Headers(options?.headers).get("token"), "deneme-anahtari");
    return Response.json({ resultCode: 1, data: { warehouses: [warehouse] } });
  };
  const client = new BizimHesapClient({ apiKey: "deneme-anahtari", fetchImpl });
  assert.deepEqual(await client.listWarehouses(), [warehouse]);
});

test("liste yerine nesne gelirse reddeder", async () => {
  const client = new BizimHesapClient({
    apiKey: "deneme-anahtari",
    fetchImpl: async () => Response.json({ resultCode: 1, data: { warehouses: {} } }),
  });
  await assert.rejects(
    () => client.listWarehouses(),
    (error: unknown) => error instanceof BizimHesapError && error.kind === "invalid-response",
  );
});

test("ürünün fiyatını ve fotoğraf metnini korur", async () => {
  const product = { id: "P-1", code: "SKU-1", title: "Test", price: 33.33, barcode: "00123", photo: "[]" };
  const client = new BizimHesapClient({
    apiKey: "deneme-anahtari",
    fetchImpl: async () => Response.json({ resultCode: "1", data: { products: [product] } }),
  });
  assert.deepEqual(await client.listProducts(), [product]);
});

test("depo kimliğini kodlar ve miktarı metin döndürür", async () => {
  const item = { id: "P-1", title: "Test", barcode: "123", qty: "9" };
  const client = new BizimHesapClient({
    apiKey: "deneme-anahtari",
    fetchImpl: async (url) => {
      assert.equal(new URL(String(url)).pathname, "/api/b2b/inventory/DEPO%2F1");
      return Response.json({ resultCode: 1, data: { inventory: [item] } });
    },
  });
  assert.deepEqual(await client.getInventory("DEPO/1"), [item]);
});

test("satış taslağında anahtarı ve ürün kodunu JSON gövdesine koyar", async () => {
  const day = "2026-12-07T12:00:00+03:00";
  const client = new BizimHesapClient({
    apiKey: "deneme-anahtari",
    fetchImpl: async (url, options) => {
      assert.equal(new URL(String(url)).pathname, "/api/b2b/addinvoice");
      assert.equal(options?.method, "POST");
      assert.equal(new Headers(options.headers).get("token"), null);
      assert.equal(typeof options.body, "string");
      const body: unknown = JSON.parse(String(options.body));
      assert.partialDeepStrictEqual(body, { firmId: "deneme-anahtari", invoiceNo: "TEST-1" });
      assert.match(String(options.body), /"productId":"SKU-1"/u);
      return Response.json({ error: "", guid: "DRAFT-1", url: "https://example.com/draft" });
    },
  });
  const draft = await client.addInvoice({
    invoiceNo: "TEST-1",
    invoiceType: 3,
    dates: { invoiceDate: day, dueDate: day },
    customer: { customerId: "C-TEST", title: "Deneme Carisi", address: "Deneme Adresi" },
    details: [
      {
        productId: "SKU-1",
        productName: "Deneme Ürünü",
        barcode: "123",
        warehouseId: "WH-TEST",
        quantity: 3,
        taxRate: 20,
        unitPrice: 27.7767,
        grossPrice: 83.33,
        discount: 0,
        net: 83.33,
        tax: 16.66,
        total: 99.99,
      },
    ],
    amounts: { currency: "TL", gross: 83.33, discount: 0, net: 83.33, tax: 16.66, total: 99.99 },
  });
  assert.deepEqual(draft, { guid: "DRAFT-1", url: "https://example.com/draft" });
});

test("taslak iptalinde metin 0 başarıdır", async () => {
  const client = new BizimHesapClient({
    apiKey: "deneme-anahtari",
    fetchImpl: async (url, options) => {
      assert.equal(new URL(String(url)).pathname, "/api/b2b/cancelinvoice");
      assert.deepEqual(JSON.parse(String(options?.body)), { guid: "DRAFT-1", firmId: "deneme-anahtari" });
      return Response.json({ error: "", status: "0" });
    },
  });
  await client.cancelInvoice("DRAFT-1");
});

test("iptal reddini API hatası olarak bildirir", async () => {
  const client = new BizimHesapClient({
    apiKey: "deneme-anahtari",
    fetchImpl: async () => Response.json({ error: "Belgenin durumu hatalı", status: "-1" }),
  });
  await assert.rejects(
    () => client.cancelInvoice("DRAFT-1"),
    (error: unknown) => error instanceof BizimHesapError && error.kind === "api",
  );
});

test("yönlendirmeyi izlemez ve HTTP kodunu saklar", async () => {
  const client = new BizimHesapClient({
    apiKey: "deneme-anahtari",
    fetchImpl: async (_url, options) => {
      assert.equal(options?.redirect, "manual");
      return new Response(null, { status: 308 });
    },
  });
  await assert.rejects(
    () => client.listWarehouses(),
    (error: unknown) => error instanceof BizimHesapError && error.kind === "http" && error.status === 308,
  );
});
