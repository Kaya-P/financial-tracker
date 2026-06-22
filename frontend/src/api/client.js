const API_BASE = "http://localhost:8000/api";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || res.statusText);
  }
  return res.json();
}

export async function getTransactions(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") query.set(k, v);
  });
  return request(`/transactions?${query}`);
}

export async function updateTransactionCategory(id, category) {
  return request(`/transactions/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ category }),
  });
}

export async function bulkUpdateCategory(ids, category) {
  return request("/transactions/bulk/category", {
    method: "PATCH",
    body: JSON.stringify({ ids, category }),
  });
}

export async function getAccountSources() {
  return request("/import/account-sources");
}

export async function getTransactionSources() {
  return request("/transactions/sources");
}

export async function previewImport(file, accountSource) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("account_source", accountSource);
  const res = await fetch(`${API_BASE}/import/preview`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || res.statusText);
  }
  return res.json();
}

export async function commitImport(transactions) {
  return request("/import/commit", {
    method: "POST",
    body: JSON.stringify({ transactions }),
  });
}

export async function getCategories() {
  return request("/categories");
}

export async function createCategory(name) {
  return request("/categories", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

export async function getDashboardSummary() {
  return request("/analytics/dashboard-summary");
}

export async function getSpendingByCategory(dateFrom, dateTo) {
  return request(`/analytics/spending-by-category?date_from=${dateFrom}&date_to=${dateTo}`);
}

export async function getMonthlyByCategory(dateFrom, dateTo) {
  return request(`/analytics/monthly-by-category?date_from=${dateFrom}&date_to=${dateTo}`);
}

export async function getMonthlyByCard(dateFrom, dateTo) {
  return request(`/analytics/monthly-by-card?date_from=${dateFrom}&date_to=${dateTo}`);
}

export async function getCashFlow(dateFrom, dateTo) {
  return request(`/analytics/cash-flow?date_from=${dateFrom}&date_to=${dateTo}`);
}
