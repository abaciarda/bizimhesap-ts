export type Warehouse = {
  id: string;
  title: string;
};

export type ClientOptions = {
  apiKey?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};
