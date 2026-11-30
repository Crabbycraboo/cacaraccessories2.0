async function request(path, { method = 'GET', body, form } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-Requested-With': 'fetch',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }

  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('auth:expired'));
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const auth = {
  check: () =>
    fetch('/api/auth', { credentials: 'same-origin' })
      .then((r) => r.json())
      .catch(() => ({ authenticated: false })),
  async login(password) {
    const res = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Could not sign in.');
  },
  logout: () => fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' }),
};

export const api = {
  bootstrap: () => request('bootstrap'),

  saveSupplier: (supplier) => request('suppliers', { method: 'POST', body: supplier }),
  deleteSupplier: (id) => request(`suppliers?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),

  saveProduct(product, imageFile) {
    const form = new FormData();
    form.append('data', JSON.stringify(product));
    if (imageFile) form.append('image', imageFile);
    return request('products', { method: 'POST', form });
  },
  deleteProduct: (id) => request(`products?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),

  adjustStock: (variantId, delta) => request(`variants?id=${encodeURIComponent(variantId)}&action=stock`, { method: 'POST', body: { delta } }),

  logOrder: (order) => request('orders', { method: 'POST', body: order }),
  updateOrder: (id, payment_status) => request(`orders?id=${encodeURIComponent(id)}`, { method: 'PATCH', body: { payment_status } }),
  cancelOrder: (id) => request(`orders?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
