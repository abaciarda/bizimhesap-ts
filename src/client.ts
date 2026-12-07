import { BizimHesapError } from "./errors.js";
import { AddInvoiceInput, InvoiceDraft } from "./invoice.js";
import { ClientOptions, InventoryRow, Product, Warehouse } from "./types.js";

const BASE_URL = "https://uygulama.bizimhesap.com/api/b2b";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class BizimHesapClient {
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly apiKey: string;

  constructor(options: ClientOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.apiKey = options.apiKey?.trim() ?? "";
  }

  async listWarehouses(): Promise<Warehouse[]> {
    const rows = await this.getRows("/warehouses", "warehouses");

    return rows.map((row) => {
      if (!isRecord(row) || typeof row.id !== "string" || typeof row.title !== "string") {
        throw new BizimHesapError("invalid-response", "Depo satırı geçersiz.");
      }

      return { id: row.id, title: row.title };
    });
  }

  async listProducts(): Promise<Product[]> {
    const rows = await this.getRows("/products", "products");

    return rows.map((row) => {
      if (!isRecord(row) || typeof row.id !== "string" || typeof row.code !== "string") {
        throw new BizimHesapError("invalid-response", "Ürün kimliği veya kodu geçersiz.");
      }
      if (typeof row.title !== "string" || typeof row.price !== "number" || !Number.isFinite(row.price)) {
        throw new BizimHesapError("invalid-response", "Ürün adı veya fiyatı geçersiz.");
      }
      if (row.photo !== undefined && typeof row.photo !== "string") {
        throw new BizimHesapError("invalid-response", "Ürünün photo alanı geçersiz.");
      }
      if (row.barcode !== undefined && typeof row.barcode !== "string") {
        throw new BizimHesapError("invalid-response", "Ürünün barkodu geçersiz.");
      }
      return { id: row.id, code: row.code, title: row.title, price: row.price, barcode: row.barcode, photo: row.photo };
    });
  }

  async getInventory(wareHouseId: string): Promise<InventoryRow[]> {
    const id = wareHouseId.trim();

    if (id === "" || id === "." || id === "..") {
      throw new BizimHesapError("config", "Depo kimliği geçersiz.");
    }

    const rows = await this.getRows(`/inventory/${encodeURIComponent(id)}`, "inventory");

    return rows.map((row) => {
      if (!isRecord(row) || typeof row.id !== "string" || typeof row.title !== "string") {
        throw new BizimHesapError("invalid-response", "Stok satırı geçersiz.");
      }
      if (typeof row.barcode !== "string" || typeof row.qty !== "string") {
        throw new BizimHesapError("invalid-response", "Stok barkodu veya miktarı geçersiz.");
      }
      return { id: row.id, title: row.title, barcode: row.barcode, qty: row.qty };
    });
  }

  async addInvoice(invoice: AddInvoiceInput): Promise<InvoiceDraft> {
    if (!invoice.invoiceNo.trim() || !invoice.customer.address.trim() || invoice.details.length === 0) {
      throw new BizimHesapError("config", "Belge numarası, adres ve en az bir satır gerekli.");
    }
    if (invoice.details.some((line) => !line.warehouseId.trim() || !line.productId.trim())) {
      throw new BizimHesapError("config", "Her satırda depo kimliği ve ürün kodu gerekli.");
    }

    const payload = await this.postInvoice("/addinvoice", invoice);
    const { guid, url } = payload;

    if (typeof guid !== "string" || !guid.trim()) {
      throw new BizimHesapError("invalid-response", "Taslak kimliği alınamadı.");
    }
    const parsedUrl = typeof url === "string" ? URL.parse(url) : null;
    return { guid: guid.trim(), url: parsedUrl?.protocol === "https:" ? parsedUrl.href : null };
  }

  async cancelInvoice(guid: string): Promise<void> {
    const id = guid.trim();

    if (!id) {
      throw new BizimHesapError("config", "İptal için taslak kimliği gerekli.");
    }

    const { status } = await this.postInvoice("/cancelinvoice", { guid: id });

    if (typeof status !== "string") {
      throw new BizimHesapError("invalid-response", "İptal durumu geçersiz.");
    }

    if (status !== "0") {
      throw new BizimHesapError("api", "BizimHesap taslağı iptal etmedi.");
    }
  }

  private async postInvoice(path: string, body: object): Promise<Record<string, unknown>> {
    const payload = await this.requestJson(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, firmId: this.requireApiKey() }),
    });

    if (!isRecord(payload) || typeof payload.error !== "string") {
      throw new BizimHesapError("invalid-response", `Fatura yanıtı geçersiz (${path}).`);
    }

    if (payload.error.trim()) {
      throw new BizimHesapError("api", `BizimHesap isteği reddetti (${path}).`);
    }

    return payload;
  }

  private async getRows(path: string, key: string): Promise<unknown[]> {
    const payload = await this.requestJson(path, {
      method: "GET",
      headers: { token: this.requireApiKey() },
    });

    if (!isRecord(payload)) {
      throw new BizimHesapError("invalid-response", "Liste yanıtı geçersiz.");
    }

    const { resultCode, data } = payload;

    if (typeof resultCode !== "number" && typeof resultCode !== "string") {
      throw new BizimHesapError("invalid-response", "Yanıtta resultCode geçersiz.");
    }

    if (resultCode !== 1 && resultCode !== "1") {
      throw new BizimHesapError("api", `BizimHesap liste isteğini reddetti (${path}).`);
    }

    const rows: unknown = isRecord(data) ? data[key] : undefined;

    if (!Array.isArray(rows)) {
      throw new BizimHesapError("invalid-response", `data.${key} bir dizi olmalı.`);
    }

    return rows;
  }

  private requireApiKey(): string {
    if (!this.apiKey) {
      throw new BizimHesapError("config", "BIZIMHESAP_API_KEY eksik.");
    }

    return this.apiKey;
  }

  private async requestJson(path: string, init: RequestInit): Promise<unknown> {
    const signal = AbortSignal.timeout(this.timeoutMs);
    const headers = new Headers(init.headers);
    headers.set("accept", "application/json");

    let response: Response;

    try {
      response = await this.fetchImpl(BASE_URL + path, { ...init, headers, signal, redirect: "manual" });
    } catch {
      if (signal.aborted) {
        throw new BizimHesapError("timeout", `İstek zaman aşımına uğradı (${path}).`);
      }

      throw new BizimHesapError("network", `Bağlantı kurulamadı (${path}).`);
    }

    if (response.status !== 200) {
      throw new BizimHesapError("http", `HTTP ${response.status} (${path}).`, response.status);
    }

    try {
      const body: unknown = await response.json();

      return body;
    } catch {
      if (signal.aborted) {
        throw new BizimHesapError("timeout", `Yanıt zamanında okunamadı (${path}).`);
      }

      throw new BizimHesapError("invalid-response", `Yanıt geçerli JSON değil (${path}).`);
    }
  }
}
