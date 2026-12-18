
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

async function request(path: string, options?: RequestInit) {
  const response = await fetch(`${API_URL}${path}`, options);

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.detail || `Request failed: ${response.status}`);
  }

  return response.json();
}

export const getInvoices = () =>
  request("/api/invoices/");

export const getInvoice = (id: number) =>
  request(`/api/invoices/${id}`);

export const uploadInvoice = (file: File) => {
  const formData = new FormData();
  formData.append("file", file);

  return request("/api/invoices/upload", {
    method: "POST",
    body: formData
  });
};

export const verifyInvoice = (id: number) =>
  request(`/api/invoices/${id}/verify`, {
    method: "POST"
  });


export const createInvoice = (invoice: {
  vendor_name: string;
  invoice_number: string;
  invoice_date: string | null;
  due_date: string | null;
  subtotal: number | null;
  tax_amount: number | null;
  total_amount: number;
  currency: string;
}) =>
  request("/api/invoices/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...invoice, items: [] })
  });

export const approveInvoice = (
  id: number,
  payload: { reviewer_name: string; note?: string; acknowledge_risks: boolean }
) =>
  request(`/api/invoices/${id}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });


export const updateInvoice = (id: number, payload: {
  vendor_name: string;
  invoice_number: string;
  invoice_date: string | null;
  due_date: string | null;
  subtotal: number | null;
  tax_amount: number | null;
  total_amount: number | null;
  currency: string;
}) =>
  request(`/api/invoices/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });


export const reExtractInvoiceFields = (id: number) =>
  request(`/api/invoices/${id}/re-extract`, { method: "POST" });
