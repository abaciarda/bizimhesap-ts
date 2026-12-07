export type InvoiceLine = {
  productId: string;
  productName: string;
  barcode: string;
  warehouseId: string;
  quantity: number;
  taxRate: number;
  unitPrice: number;
  grossPrice: number;
  discount: number;
  net: number;
  tax: number;
  total: number;
};

export type AddInvoiceInput = {
  invoiceNo: string;
  invoiceType: 3;
  note?: string;
  dates: {
    invoiceDate: string;
    dueDate: string;
    deliveryDate?: string;
  };
  customer: {
    customerId: string;
    title: string;
    address: string;
    taxOffice?: string;
    taxNo?: string;
    phone?: string;
    email?: string;
  };
  details: InvoiceLine[];
  amounts: {
    currency: "TL";
    gross: number;
    discount: number;
    net: number;
    tax: number;
    total: number;
  };
};

export type InvoiceDraft = {
  guid: string;
  url: string | null;
};
