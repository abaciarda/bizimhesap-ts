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
