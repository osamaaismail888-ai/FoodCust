/**
 * طبقة معاينة: تعترض نداءات fetch وتردّ عليها محلياً داخل المتصفح،
 * حتى يمكن تصفح المتجر كملف HTML واحد بلا سيرفر.
 *
 * تستخدم نفس منطق التسعير والشحن والتحقق الموجود في السيرفر (src/*)
 * حتى تكون المعاينة مطابقة للسلوك الحقيقي.
 * الفرق الوحيد: الدفع بالبطاقة معطّل (يحتاج مفاتيح Stripe على سيرفر حقيقي)،
 * والطلبات تُحفظ في متصفحك أنت فقط.
 */

import catalog from '../src/catalog.js';
import shipping from '../src/shipping.js';
import couponsModule from '../src/coupons.js';
import pricing from '../src/pricing.js';
import { validateCustomer } from '../src/validate.js';
import artSprite from '../public/img/art-sprite.svg';

const STORE = {
  name: "Mona's Store",
  nameAr: 'متجر منى',
  tagline: 'إكسسوارات وهاند ميد',
  phone: '+201000988862',
  whatsapp: '201000988862',
  email: 'hello@monasstore.com',
  instagram: 'https://instagram.com/monas.store',
  facebook: 'https://facebook.com/monas.store',
};

const ORDERS_KEY = 'ms-demo-orders';
const STATUSES = {
  pending_payment: 'في انتظار الدفع',
  paid: 'تم الدفع',
  confirmed: 'تم التأكيد',
  processing: 'جارٍ التجهيز',
  shipped: 'تم الشحن',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
  payment_failed: 'فشل الدفع',
};

const readOrders = () => {
  try { return JSON.parse(localStorage.getItem(ORDERS_KEY)) || []; } catch { return []; }
};
const writeOrders = (list) => {
  try { localStorage.setItem(ORDERS_KEY, JSON.stringify(list)); } catch { /* تصفح خاص */ }
};

function orderCode() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `MS-${out}`;
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/* ------------------------------------------------------------------ */
/* المعالِجات                                                          */
/* ------------------------------------------------------------------ */
function handleConfig() {
  return json({
    store: STORE,
    currency: 'egp',
    demo: true,
    stripeEnabled: false,
    publishableKey: null,
    governorates: shipping.governorates,
    zones: shipping.zones,
    freeShippingThreshold: shipping.FREE_SHIPPING_THRESHOLD,
    codFee: shipping.COD_FEE,
    categories: catalog.categories,
    coupons: couponsModule.coupons.map((c) => ({ code: c.code, label: c.label, minSubtotal: c.minSubtotal })),
  });
}

function handleProducts(params) {
  let items = catalog.listProducts().slice();
  const category = params.get('category');
  const q = params.get('q');
  const sort = params.get('sort');

  if (category && category !== 'all') items = items.filter((p) => p.category === category);
  if (params.get('featured') === 'true') items = items.filter((p) => p.featured);
  if (q) {
    const needle = q.trim().toLowerCase();
    items = items.filter((p) => [p.name, p.nameEn, p.short, p.categoryName].join(' ').toLowerCase().includes(needle));
  }

  switch (sort) {
    case 'price-asc': items.sort((a, b) => a.price - b.price); break;
    case 'price-desc': items.sort((a, b) => b.price - a.price); break;
    case 'rating': items.sort((a, b) => b.rating - a.rating); break;
    case 'discount': items.sort((a, b) => b.discountPercent - a.discountPercent); break;
    default: items.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  const limit = Math.min(Number(params.get('limit')) || items.length, 100);
  return json({ count: items.length, items: items.slice(0, limit) });
}

function handleProduct(slug) {
  const product = catalog.getProduct(slug);
  if (!product) return json({ error: 'المنتج غير موجود' }, 404);
  const related = catalog.listProducts().filter((p) => p.category === product.category && p.slug !== product.slug).slice(0, 4);
  return json({ product, related });
}

function publicView(order) {
  return {
    code: order.code,
    createdAt: order.createdAt,
    status: order.status,
    statusLabel: STATUSES[order.status] || order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    customerName: order.customer.name,
    governorate: order.customer.governorateName,
    summary: {
      lines: order.summary.lines.map((l) => ({
        name: l.name, qty: l.qty, linePrice: l.linePrice, optionsLabel: l.optionsLabel, art: l.art, tone: l.tone,
      })),
      subtotal: order.summary.subtotal,
      discount: order.summary.discount,
      shipping: order.summary.shipping,
      codFee: order.summary.codFee,
      total: order.summary.total,
      currency: order.summary.currency,
    },
    timeline: order.timeline.map((t) => ({ ...t, label: STATUSES[t.status] || t.status })),
  };
}

function handleCheckout(body) {
  const check = validateCustomer(body.customer);
  if (!check.ok) return json({ error: 'راجعي البيانات المطلوبة', fields: check.errors }, 400);

  const method = body.paymentMethod === 'cod' ? 'cod' : 'card';
  const priced = pricing.buildSummary({
    items: body.items,
    governorate: check.customer.governorate,
    coupon: body.coupon,
    paymentMethod: method,
  });
  if (!priced.ok) return json({ error: priced.error }, 400);
  if (body.coupon && priced.summary.couponError) return json({ error: priced.summary.couponError }, 400);

  if (method === 'card') {
    return json({
      error: 'الدفع بالبطاقة يعمل على النسخة المنشورة على سيرفرك بعد إضافة مفاتيح Stripe. '
        + 'جرّبي «الدفع عند الاستلام» لمتابعة تجربة الطلب كاملة.',
    }, 503);
  }

  const now = new Date().toISOString();
  const order = {
    id: `demo-${Date.now()}`,
    code: orderCode(),
    createdAt: now,
    updatedAt: now,
    status: 'confirmed',
    paymentMethod: 'cod',
    paymentStatus: 'cod_pending',
    customer: check.customer,
    summary: priced.summary,
    timeline: [
      { at: now, status: 'pending_payment', note: 'تم استلام الطلب' },
      { at: now, status: 'confirmed', note: 'تم تأكيد الطلب' },
    ],
  };

  const orders = readOrders();
  orders.unshift(order);
  writeOrders(orders);

  return json({ mode: 'cod', code: order.code, orderId: order.id, order: publicView(order) });
}

function handleTrack(body) {
  const code = String(body.code || '').trim().toUpperCase();
  const phone = String(body.phone || '').replace(/[^\d]/g, '').slice(-10);
  const order = readOrders().find((o) => o.code === code);
  if (!order || !phone || !order.customer.phone.endsWith(phone)) {
    return json({ error: 'تأكدي من كود الطلب ورقم الموبايل' }, 404);
  }
  return json(publicView(order));
}

function handleAdmin(token) {
  if (token !== 'demo') {
    return json({ error: 'في المعاينة استخدمي التوكن: demo' }, 401);
  }
  const orders = readOrders();
  return json({
    stats: {
      total: orders.length,
      paid: orders.filter((o) => o.paymentStatus === 'paid').length,
      pending: orders.filter((o) => o.status === 'pending_payment').length,
      revenue: orders.filter((o) => o.paymentStatus === 'paid').reduce((s, o) => s + o.summary.total, 0),
    },
    orders,
    statuses: STATUSES,
  });
}

function handleAdminStatus(id, body) {
  const orders = readOrders();
  const order = orders.find((o) => o.id === id);
  if (!order) return json({ error: 'الطلب غير موجود' }, 404);
  if (!STATUSES[body.status]) return json({ error: 'حالة غير معروفة' }, 400);
  order.status = body.status;
  order.updatedAt = new Date().toISOString();
  order.timeline.push({ at: order.updatedAt, status: body.status, note: STATUSES[body.status] });
  writeOrders(orders);
  return json(order);
}

/* ------------------------------------------------------------------ */
/* اعتراض fetch                                                        */
/* ------------------------------------------------------------------ */
const realFetch = window.fetch.bind(window);

window.fetch = async function demoFetch(input, init = {}) {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  const p = url.pathname;
  const method = (init.method || 'GET').toUpperCase();
  const body = init.body ? JSON.parse(init.body) : {};

  // رسومات المنتجات مضمّنة في الملف
  if (p.endsWith('/img/art-sprite.svg')) {
    return new Response(artSprite, { headers: { 'Content-Type': 'image/svg+xml' } });
  }

  if (!p.includes('/api/')) return realFetch(input, init);

  await new Promise((r) => setTimeout(r, 120)); // تأخير بسيط يحاكي الشبكة

  const api = p.slice(p.indexOf('/api/') + 4);

  if (api === '/config') return handleConfig();
  if (api === '/products') return handleProducts(url.searchParams);
  if (api.startsWith('/products/')) return handleProduct(decodeURIComponent(api.slice('/products/'.length)));
  if (api === '/cart/quote') {
    const result = pricing.buildSummary(body);
    return result.ok ? json(result.summary) : json({ error: result.error }, 400);
  }
  if (api === '/checkout' && method === 'POST') return handleCheckout(body);
  if (api === '/orders/track' && method === 'POST') return handleTrack(body);
  if (api.startsWith('/orders/session/')) return json({ error: 'متاح على النسخة المنشورة فقط' }, 404);
  if (api === '/admin/orders') return handleAdmin((init.headers || {})['x-admin-token']);
  if (api.startsWith('/admin/orders/')) return handleAdminStatus(api.split('/')[3], body);

  return json({ error: 'غير موجود' }, 404);
};
