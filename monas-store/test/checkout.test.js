'use strict';

/**
 * اختبارات مسار الطلب كاملاً — مع Stripe وهمي للتحقق من المبالغ المرسلة.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// بيئة معزولة قبل تحميل أي وحدة
process.env.MS_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'monas-test-'));
process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_fake';
process.env.ADMIN_TOKEN = 'test-admin-token';
process.env.PUBLIC_URL = 'http://localhost:9999';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';

// استبدال عميل Stripe بنسخة وهمية تسجّل ما يُرسل إليها
const stripeClientPath = require.resolve('../src/stripeClient');
const calls = { sessions: [], coupons: [] };
const fakeStripe = {
  // تحقق مبسّط من التوقيع: 'good' فقط هو التوقيع الصالح
  webhooks: {
    constructEvent: (rawBody, signature) => {
      if (signature !== 'good') throw new Error('No signatures found matching the expected signature');
      return JSON.parse(rawBody.toString('utf8'));
    },
  },
  coupons: {
    create: async (params) => { calls.coupons.push(params); return { id: `coupon_${calls.coupons.length}` }; },
  },
  checkout: {
    sessions: {
      create: async (params) => {
        calls.sessions.push(params);
        return { id: `cs_test_${calls.sessions.length}`, url: 'https://checkout.stripe.com/c/pay/cs_test_1' };
      },
      retrieve: async (id) => ({ id, payment_status: 'paid', payment_intent: 'pi_test_1' }),
    },
  },
};
require.cache[stripeClientPath] = {
  id: stripeClientPath, filename: stripeClientPath, loaded: true, exports: { getStripe: () => fakeStripe },
};

const app = require('../server');

let base;
let server;

test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => {
  server.close();
  fs.rmSync(process.env.MS_DATA_DIR, { recursive: true, force: true });
});

const post = (p, body, headers = {}) =>
  fetch(`${base}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

const customer = {
  name: 'منى أحمد',
  phone: '01012345678',
  email: 'mona@example.com',
  governorate: 'cairo',
  city: 'مدينة نصر',
  address: 'شارع عباس العقاد، عقار 10، الدور 3',
};

test('GET /api/config يعرض المفتاح المنشور فقط', async () => {
  const res = await fetch(`${base}/api/config`);
  const cfg = await res.json();
  assert.equal(res.status, 200);
  assert.equal(cfg.publishableKey, 'pk_test_fake');
  assert.equal(cfg.stripeEnabled, true);
  assert.equal(JSON.stringify(cfg).includes('sk_test_fake'), false, 'يجب ألا يتسرب المفتاح السري');
});

test('GET /api/products يدعم البحث والتصفية', async () => {
  const all = await (await fetch(`${base}/api/products`)).json();
  assert.ok(all.count >= 20);

  const cat = await (await fetch(`${base}/api/products?category=handmade`)).json();
  assert.ok(cat.items.every((p) => p.category === 'handmade'));

  const search = await (await fetch(`${base}/api/products?q=${encodeURIComponent('كروشيه')}`)).json();
  assert.ok(search.count > 0);

  const sorted = await (await fetch(`${base}/api/products?sort=price-asc`)).json();
  const prices = sorted.items.map((p) => p.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
});

test('GET /api/products/:slug يعيد 404 لمنتج غير موجود', async () => {
  assert.equal((await fetch(`${base}/api/products/ghost`)).status, 404);
});

test('POST /api/checkout يرفض بيانات العميلة الناقصة', async () => {
  const res = await post('/api/checkout', {
    items: [{ slug: 'evil-eye-bracelet', qty: 1 }],
    customer: { name: 'م', phone: '111' },
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.ok(body.fields.name && body.fields.phone && body.fields.governorate);
});

test('POST /api/checkout ينشئ جلسة Stripe بمبالغ مطابقة للحساب', async () => {
  const items = [
    { slug: 'gold-hoops-classic', qty: 2, options: { size: 'وسط 30مم' } },
    { slug: 'evil-eye-bracelet', qty: 1 },
  ];
  const quote = await (await post('/api/cart/quote', { items, governorate: 'cairo', coupon: 'MONA10' })).json();

  const res = await post('/api/checkout', { items, customer, coupon: 'MONA10', paymentMethod: 'card' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.mode, 'stripe');
  assert.match(body.url, /^https:\/\/checkout\.stripe\.com\//);
  assert.match(body.code, /^MS-[A-Z0-9]{6}$/);

  const session = calls.sessions.at(-1);
  const itemsTotal = session.line_items.reduce((s, li) => s + li.price_data.unit_amount * li.quantity, 0);
  const shippingAmount = session.shipping_options[0].shipping_rate_data.fixed_amount.amount;
  const couponOff = calls.coupons.at(-1).amount_off;

  assert.equal(itemsTotal, quote.subtotalMinor);
  assert.equal(couponOff, quote.discountMinor);
  assert.equal(itemsTotal - couponOff + shippingAmount, quote.totalMinor);
  assert.equal(session.metadata.order_code, body.code);
  assert.equal(session.metadata.customer_phone, '01012345678');
  assert.ok(session.success_url.includes('{CHECKOUT_SESSION_ID}'));
  assert.equal(session.line_items[0].price_data.currency, 'egp');
});

test('POST /api/checkout يتجاهل الأسعار القادمة من المتصفح', async () => {
  const res = await post('/api/checkout', {
    items: [{ slug: 'evil-eye-bracelet', qty: 1, price: 1, unit_amount: 1 }],
    customer,
    paymentMethod: 'card',
  });
  assert.equal(res.status, 200);
  const session = calls.sessions.at(-1);
  assert.equal(session.line_items[0].price_data.unit_amount, 29000); // 290 جنيه
});

test('الدفع عند الاستلام ينشئ طلباً مؤكداً بلا جلسة Stripe', async () => {
  const before = calls.sessions.length;
  const res = await post('/api/checkout', {
    items: [{ slug: 'macrame-keychain', qty: 2, options: { color: 'بيج' } }],
    customer,
    paymentMethod: 'cod',
  });
  const body = await res.json();
  assert.equal(body.mode, 'cod');
  assert.equal(calls.sessions.length, before, 'لا يجب إنشاء جلسة دفع');
  assert.equal(body.order.status, 'confirmed');
  assert.equal(body.order.summary.codFee, 20);
});

test('تتبع الطلب يحتاج الكود ورقم الموبايل معاً', async () => {
  const created = await (await post('/api/checkout', {
    items: [{ slug: 'evil-eye-bracelet', qty: 1 }], customer, paymentMethod: 'cod',
  })).json();

  const wrong = await post('/api/orders/track', { code: created.code, phone: '01099999999' });
  assert.equal(wrong.status, 404);

  const right = await post('/api/orders/track', { code: created.code, phone: '01012345678' });
  assert.equal(right.status, 200);
  const order = await right.json();
  assert.equal(order.code, created.code);
  assert.equal(order.customer, undefined, 'لا تُكشف بيانات العميلة كاملة');
});

test('صفحة النجاح تؤكد الدفع من Stripe إن لم يصل الـ webhook', async () => {
  const created = await (await post('/api/checkout', {
    items: [{ slug: 'evil-eye-bracelet', qty: 1 }], customer, paymentMethod: 'card',
  })).json();

  const res = await fetch(`${base}/api/orders/session/${created.sessionId}`);
  assert.equal(res.status, 200);
  const order = await res.json();
  assert.equal(order.paymentStatus, 'paid');
  assert.equal(order.status, 'paid');
});

test('لوحة الإدارة محمية بالتوكن', async () => {
  assert.equal((await fetch(`${base}/api/admin/orders`)).status, 401);
  assert.equal((await fetch(`${base}/api/admin/orders`, { headers: { 'x-admin-token': 'wrong' } })).status, 401);

  const res = await fetch(`${base}/api/admin/orders`, { headers: { 'x-admin-token': 'test-admin-token' } });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.orders.length >= 3);
  assert.ok(data.stats.total >= 3);

  const id = data.orders[0].id;
  const upd = await post(`/api/admin/orders/${id}/status`, { status: 'shipped' }, { 'x-admin-token': 'test-admin-token' });
  assert.equal(upd.status, 200);
  const updated = await upd.json();
  assert.equal(updated.status, 'shipped');
  assert.ok(updated.timeline.some((t) => t.status === 'shipped'));

  const bad = await post(`/api/admin/orders/${id}/status`, { status: 'teleported' }, { 'x-admin-token': 'test-admin-token' });
  assert.equal(bad.status, 400);
});

const sendWebhook = (event, signature = 'good') =>
  fetch(`${base}/api/stripe/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'stripe-signature': signature },
    body: JSON.stringify(event),
  });

test('الـ webhook يرفض التوقيع غير الصالح', async () => {
  const res = await sendWebhook({ type: 'checkout.session.completed' }, 'bad');
  assert.equal(res.status, 400);
});

test('الـ webhook يعلّم الطلب كمدفوع', async () => {
  const created = await (await post('/api/checkout', {
    items: [{ slug: 'pearl-stud-earrings', qty: 1 }], customer, paymentMethod: 'card',
  })).json();

  const res = await sendWebhook({
    type: 'checkout.session.completed',
    data: { object: { id: created.sessionId, payment_status: 'paid', payment_intent: 'pi_hook_1' } },
  });
  assert.equal(res.status, 200);

  const admin = await (await fetch(`${base}/api/admin/orders`, { headers: { 'x-admin-token': 'test-admin-token' } })).json();
  const order = admin.orders.find((o) => o.code === created.code);
  assert.equal(order.paymentStatus, 'paid');
  assert.equal(order.stripePaymentIntentId, 'pi_hook_1');
  assert.ok(order.paidAt);
});

test('انتهاء صلاحية الجلسة يلغي الطلب غير المدفوع', async () => {
  const created = await (await post('/api/checkout', {
    items: [{ slug: 'pearl-stud-earrings', qty: 1 }], customer, paymentMethod: 'card',
  })).json();

  await sendWebhook({ type: 'checkout.session.expired', data: { object: { id: created.sessionId } } });

  const admin = await (await fetch(`${base}/api/admin/orders`, { headers: { 'x-admin-token': 'test-admin-token' } })).json();
  const order = admin.orders.find((o) => o.code === created.code);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.paymentStatus, 'expired');
});

test('فشل الدفع يُسجَّل على الطلب', async () => {
  const created = await (await post('/api/checkout', {
    items: [{ slug: 'pearl-stud-earrings', qty: 1 }], customer, paymentMethod: 'card',
  })).json();

  const admin1 = await (await fetch(`${base}/api/admin/orders`, { headers: { 'x-admin-token': 'test-admin-token' } })).json();
  const orderId = admin1.orders.find((o) => o.code === created.code).id;

  await sendWebhook({
    type: 'payment_intent.payment_failed',
    data: { object: { id: 'pi_fail', metadata: { order_id: orderId } } },
  });

  const admin2 = await (await fetch(`${base}/api/admin/orders`, { headers: { 'x-admin-token': 'test-admin-token' } })).json();
  const order = admin2.orders.find((o) => o.id === orderId);
  assert.equal(order.status, 'payment_failed');
  assert.equal(order.paymentStatus, 'failed');
});

test('المسارات غير المعروفة تعيد صفحة التطبيق', async () => {
  const res = await fetch(`${base}/any/spa/route`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
});

test('حد المحاولات يوقف الطلبات المتكررة على /api/checkout', async () => {
  let limited = false;
  for (let i = 0; i < 25; i++) {
    const res = await post('/api/checkout', {
      items: [{ slug: 'evil-eye-bracelet', qty: 1 }], customer, paymentMethod: 'cod',
    });
    if (res.status === 429) { limited = true; break; }
  }
  assert.ok(limited, 'كان يجب تفعيل حد المحاولات');
});
