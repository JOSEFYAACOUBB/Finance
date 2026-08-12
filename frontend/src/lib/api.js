// Centralised API fetcher functions.
// Every useQuery / useMutation in the app imports from here.

const API_BASE = `${import.meta.env.VITE_API_URL || 'http://localhost:5000'}/api`;

function getAuthHeaders() {
  const token = localStorage.getItem('token');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

// ─── Generic response parser ──────────────────────────────────────────────────
async function parseResponse(res) {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return await res.json();
  const text = await res.text();
  throw new Error(text || `Erreur serveur HTTP ${res.status}`);
}

async function safeFetch(url, options) {
  const res = await fetch(url, options);
  const data = await parseResponse(res);
  if (!res.ok) throw new Error(data.error || `Erreur ${res.status}`);
  return data;
}

// ─── Fetchers (used as queryFn) ───────────────────────────────────────────────
export async function fetchRevenus() {
  const d = await safeFetch(`${API_BASE}/revenus`);
  return d.revenus || [];
}

export async function fetchDepenses() {
  const d = await safeFetch(`${API_BASE}/depenses`);
  return d.depenses || [];
}

export async function fetchMembres(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const d = await safeFetch(`${API_BASE}/membres${qs ? `?${qs}` : ''}`);
  return d.membres || [];
}

export async function fetchStorage() {
  const d = await safeFetch(`${API_BASE}/storage`);
  return d.storage || [];
}

export async function fetchCotisations(params = {}) {
  const qs = new URLSearchParams(params).toString();
  const d = await safeFetch(`${API_BASE}/cotisations${qs ? `?${qs}` : ''}`);
  return d.cotisations || [];
}

// ─── Revenus mutations ─────────────────────────────────────────────────────────
export async function createRevenu(body) {
  return safeFetch(`${API_BASE}/revenus`, {
    method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function updateRevenu({ id, ...body }) {
  return safeFetch(`${API_BASE}/revenus/${id}`, {
    method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function deleteRevenu(id) {
  return safeFetch(`${API_BASE}/revenus/${id}`, {
    method: 'DELETE', headers: getAuthHeaders(),
  });
}

// ─── Depenses mutations ────────────────────────────────────────────────────────
export async function createDepense(body) {
  return safeFetch(`${API_BASE}/depenses`, {
    method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function updateDepense({ id, ...body }) {
  return safeFetch(`${API_BASE}/depenses/${id}`, {
    method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function deleteDepense(id) {
  return safeFetch(`${API_BASE}/depenses/${id}`, {
    method: 'DELETE', headers: getAuthHeaders(),
  });
}

export async function createItem({ depenseId, ...body }) {
  return safeFetch(`${API_BASE}/depenses/${depenseId}/items`, {
    method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function updateItem({ id, ...body }) {
  return safeFetch(`${API_BASE}/depenses/items/${id}`, {
    method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function deleteItem(id) {
  return safeFetch(`${API_BASE}/depenses/items/${id}`, {
    method: 'DELETE', headers: getAuthHeaders(),
  });
}

// ─── Storage mutations ────────────────────────────────────────────────────────
export async function createStorageItem(body) {
  return safeFetch(`${API_BASE}/storage`, {
    method: 'POST', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function updateStorageItem({ id, ...body }) {
  return safeFetch(`${API_BASE}/storage/${id}`, {
    method: 'PUT', headers: getAuthHeaders(), body: JSON.stringify(body),
  });
}

export async function deleteStorageItem(id) {
  return safeFetch(`${API_BASE}/storage/${id}`, {
    method: 'DELETE', headers: getAuthHeaders(),
  });
}

// ─── Cotisations mutations ────────────────────────────────────────────────────
export async function createCotisation(body) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/cotisations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await parseResponse(res);
  if (!res.ok) throw new Error(data.error || 'Erreur');
  return data;
}

export async function deleteCotisation(id) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/cotisations/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await parseResponse(res).catch(() => ({}));
    throw new Error(data.error || 'Erreur suppression');
  }
}

// ─── Membres mutations ────────────────────────────────────────────────────────
export async function createMembre(body) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/membres`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await parseResponse(res);
  if (!res.ok) throw new Error(data.error || 'Erreur');
  return data;
}

export async function updateMembre({ id, ...body }) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/membres/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await parseResponse(res);
  if (!res.ok) throw new Error(data.error || 'Erreur');
  return data;
}

export async function deleteMembre(id) {
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/membres/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await parseResponse(res).catch(() => ({}));
    throw new Error(data.error || 'Erreur suppression');
  }
}
