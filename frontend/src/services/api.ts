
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
