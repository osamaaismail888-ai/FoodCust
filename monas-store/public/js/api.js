/** طبقة الاتصال بالـ API */

async function request(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data = null;
  try { data = await res.json(); } catch { /* استجابة بلا جسم */ }

  if (!res.ok) {
    const err = new Error((data && data.error) || 'حدث خطأ غير متوقع، حاولي مرة أخرى.');
    err.status = res.status;
    err.fields = data && data.fields;
    throw err;
  }
  if (data === null) throw new Error('تعذر قراءة استجابة الخادم');
  return data;
}

export const api = {
  config: () => request('/config'),
  products: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ''));
    return request(`/products?${qs}`);
  },
  product: (slug) => request(`/products/${encodeURIComponent(slug)}`),
  quote: (payload) => request('/cart/quote', { method: 'POST', body: payload }),
  checkout: (payload) => request('/checkout', { method: 'POST', body: payload }),
  orderBySession: (sessionId) => request(`/orders/session/${encodeURIComponent(sessionId)}`),
  trackOrder: (payload) => request('/orders/track', { method: 'POST', body: payload }),
  adminOrders: (token) => request('/admin/orders', { headers: { 'x-admin-token': token } }),
  adminSetStatus: (token, id, status, note) =>
    request(`/admin/orders/${id}/status`, { method: 'POST', headers: { 'x-admin-token': token }, body: { status, note } }),
};
