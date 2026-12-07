export type ErrorKind = "config" | "timeout" | "network" | "http" | "invalid-response" | "api";

export class BizimHesapError extends Error {
  constructor(
    public readonly kind: ErrorKind,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "BizimHesapError";
  }
}
