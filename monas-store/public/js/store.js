/** حالة التطبيق: السلة والمفضلة وكود الخصم — محفوظة في المتصفح */

const CART_KEY = 'ms-cart-v1';
const WISH_KEY = 'ms-wishlist-v1';
const COUPON_KEY = 'ms-coupon-v1';
const CUSTOMER_KEY = 'ms-customer-v1';

const listeners = new Set();

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* وضع التصفح الخاص */ }
}

export const state = {
  cart: read(CART_KEY, []),
  wishlist: read(WISH_KEY, []),
  coupon: read(COUPON_KEY, ''),
  config: null,
};

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach((fn) => fn(state)); }

/** مفتاح فريد للسطر = المنتج + الخيارات المختارة */
function lineKey(slug, options = {}) {
  const parts = Object.keys(options).sort().map((k) => `${k}:${options[k]}`);
  return [slug, ...parts].join('|');
}

export function addToCart(product, qty = 1, options = {}) {
  const key = lineKey(product.slug, options);
  const existing = state.cart.find((l) => l.key === key);
  const max = Math.min(product.stock || 99, 20);

  if (existing) {
    existing.qty = Math.min(existing.qty + qty, max);
  } else {
    state.cart.push({
      key,
      slug: product.slug,
      name: product.name,
      price: product.price,
      art: product.art,
      tone: product.tone,
      options,
      qty: Math.min(qty, max),
    });
  }
  write(CART_KEY, state.cart);
  emit();
}

export function setQty(key, qty) {
  const line = state.cart.find((l) => l.key === key);
  if (!line) return;
  line.qty = Math.max(1, Math.min(qty, 20));
  write(CART_KEY, state.cart);
  emit();
}

export function removeLine(key) {
  state.cart = state.cart.filter((l) => l.key !== key);
  write(CART_KEY, state.cart);
  emit();
}

export function clearCart() {
  state.cart = [];
  state.coupon = '';
  write(CART_KEY, state.cart);
  write(COUPON_KEY, '');
  emit();
}

export function setCoupon(code) {
  state.coupon = String(code || '').trim().toUpperCase();
  write(COUPON_KEY, state.coupon);
  emit();
}

export function cartCount() {
  return state.cart.reduce((n, l) => n + l.qty, 0);
}

/** الأسطر بالشكل الذي يقبله السيرفر */
export function cartPayload() {
  return state.cart.map((l) => ({ slug: l.slug, qty: l.qty, options: l.options }));
}

export function toggleWish(slug) {
  const i = state.wishlist.indexOf(slug);
  if (i >= 0) state.wishlist.splice(i, 1);
  else state.wishlist.push(slug);
  write(WISH_KEY, state.wishlist);
  emit();
  return i < 0;
}

export function isWished(slug) { return state.wishlist.includes(slug); }

export function saveCustomer(data) { write(CUSTOMER_KEY, data); }
export function loadCustomer() { return read(CUSTOMER_KEY, {}); }
