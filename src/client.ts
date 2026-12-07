import { BizimHesapError } from "./errors.js";
import { ClientOptions, Warehouse } from "./types.js";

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
