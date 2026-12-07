export type Warehouse = {
  id: string;
  title: string;
};

export type ClientOptions = {
  apiKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type Product = {
  id: string;
  code: string;
  title: string;
  price: number;
  barcode?: string;
  photo?: string;
};

export type InventoryRow = {
  id: string;
  title: string;
  barcode: string;
  qty: string;
};
