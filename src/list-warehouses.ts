import { BizimHesapClient } from "./client.js";
import { BizimHesapError } from "./errors.js";

const client = new BizimHesapClient({ apiKey: process.env.BIZIMHESAP_API_KEY });

try {
  const warehouses = await client.listWarehouses();

  console.table(warehouses);
} catch (error) {
  console.error(error instanceof BizimHesapError ? error.message : "Beklenmeyen bir hata oluştu.");
  process.exitCode = 1;
}
