'use strict';

const express = require('express');
const config = require('../config');
const catalog = require('../catalog');
const shipping = require('../shipping');
const couponsModule = require('../coupons');
const pricing = require('../pricing');
const orders = require('../orders');
const { validateCustomer } = require('../validate');
const { getStripe } = require('../stripeClient');
const { rateLimit } = require('../rateLimit');

const router = express.Router();

/** حدود لحماية نقاط النهاية الحساسة من الإساءة */
const checkoutLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 20 });
const trackLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 40, message: 'محاولات كثيرة للتتبع — انتظري قليلاً.' });
const adminLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 60, message: 'محاولات كثيرة.' });

/* ------------------------------------------------------------------ */
/* إعدادات المتجر للواجهة                                              */
/* ------------------------------------------------------------------ */
router.get('/config', (req, res) => {
  res.json({
    store: config.store,
    currency: config.currency,
    stripeEnabled: config.stripeEnabled,
    publishableKey: config.stripe.publishableKey || null,
    governorates: shipping.governorates,
    zones: shipping.zones,
    freeShippingThreshold: shipping.FREE_SHIPPING_THRESHOLD,
    codFee: shipping.COD_FEE,
    categories: catalog.categories,
    coupons: couponsModule.coupons.map((c) => ({ code: c.code, label: c.label, minSubtotal: c.minSubtotal })),
  });
});

/* ------------------------------------------------------------------ */
/* المنتجات                                                            */
/* ------------------------------------------------------------------ */
router.get('/products', (req, res) => {
  const { category, q, sort, featured, limit } = req.query;
  let items = catalog.listProducts().slice();

  if (category && category !== 'all') items = items.filter((p) => p.category === category);
  if (featured === 'true') items = items.filter((p) => p.featured);

  if (q) {
    const needle = String(q).trim().toLowerCase();
    items = items.filter((p) =>
      [p.name, p.nameEn, p.short, p.categoryName].join(' ').toLowerCase().includes(needle)
    );
  }

  switch (sort) {
    case 'price-asc': items.sort((a, b) => a.price - b.price); break;
    case 'price-desc': items.sort((a, b) => b.price - a.price); break;
    case 'rating': items.sort((a, b) => b.rating - a.rating); break;
    case 'discount': items.sort((a, b) => b.discountPercent - a.discountPercent); break;
    default: items.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }

  const max = Math.min(Number(limit) || items.length, 100);
  res.json({ count: items.length, items: items.slice(0, max) });
});

router.get('/products/:slug', (req, res) => {
  const product = catalog.getProduct(req.params.slug);
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });

  const related = catalog
    .listProducts()
    .filter((p) => p.category === product.category && p.slug !== product.slug)
    .slice(0, 4);

  res.json({ product, related });
});

/* ------------------------------------------------------------------ */
/* حساب السلة (يُعاد حسابه على السيرفر دائماً)                          */
/* ------------------------------------------------------------------ */
router.post('/cart/quote', (req, res) => {
  const result = pricing.buildSummary(req.body || {});
  if (!result.ok) return res.status(400).json({ error: result.error });
  res.json(result.summary);
});

/* ------------------------------------------------------------------ */
/* إنشاء الطلب — Stripe Checkout أو الدفع عند الاستلام                  */
/* ------------------------------------------------------------------ */
router.post('/checkout', checkoutLimiter, async (req, res) => {
  try {
    const { items, coupon, paymentMethod } = req.body || {};

    const customerResult = validateCustomer(req.body && req.body.customer);
    if (!customerResult.ok) {
      return res.status(400).json({ error: 'راجعي البيانات المطلوبة', fields: customerResult.errors });
    }
    const customer = customerResult.customer;

    const method = paymentMethod === 'cod' ? 'cod' : 'card';
    const priced = pricing.buildSummary({
      items,
      governorate: customer.governorate,
      coupon,
      paymentMethod: method,
    });
    if (!priced.ok) return res.status(400).json({ error: priced.error });

    const summary = priced.summary;
    if (coupon && summary.couponError) {
      return res.status(400).json({ error: summary.couponError });
    }

    /* --- الدفع عند الاستلام --- */
    if (method === 'cod') {
      const order = orders.create({ customer, summary, paymentMethod: 'cod', status: 'confirmed' });
      return res.json({ mode: 'cod', code: order.code, orderId: order.id, order: orders.publicView(order) });
    }

    /* --- الدفع بالبطاقة عبر Stripe --- */
    const stripe = getStripe();
    if (!stripe) {
      return res.status(503).json({
        error: 'الدفع بالبطاقة غير مفعّل حالياً. اختاري الدفع عند الاستلام أو تواصلي معنا.',
      });
    }

    const order = orders.create({ customer, summary, paymentMethod: 'card', status: 'pending_payment' });

    const sessionParams = {
      mode: 'payment',
      line_items: pricing.toStripeLineItems(summary),
      shipping_options: pricing.toStripeShippingOptions(summary),
      customer_email: customer.email || undefined,
      client_reference_id: order.code,
      success_url: `${config.publicUrl}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${config.publicUrl}/checkout?canceled=1`,
      locale: 'auto',
      phone_number_collection: { enabled: false },
      metadata: {
        order_id: order.id,
        order_code: order.code,
        customer_name: customer.name,
        customer_phone: customer.phone,
        governorate: customer.governorateName,
        city: customer.city,
        address: customer.address,
        notes: customer.notes || '',
      },
      payment_intent_data: {
        description: `${config.store.name} — طلب ${order.code}`,
        metadata: { order_id: order.id, order_code: order.code, customer_phone: customer.phone },
      },
    };

    if (summary.discountMinor > 0) {
      // كوبون لمرة واحدة بنفس قيمة الخصم المحسوبة على السيرفر
      const stripeCoupon = await stripe.coupons.create({
        amount_off: summary.discountMinor,
        currency: summary.currency,
        duration: 'once',
        name: summary.coupon ? `${summary.coupon.code} — ${summary.coupon.label}` : 'خصم',
      });
      sessionParams.discounts = [{ coupon: stripeCoupon.id }];
    }

    const session = await stripe.checkout.sessions.create(sessionParams);
    orders.update(order.id, { stripeSessionId: session.id });

    res.json({ mode: 'stripe', url: session.url, sessionId: session.id, code: order.code });
  } catch (err) {
    console.error('[checkout]', err && err.message);
    res.status(500).json({ error: 'تعذر إتمام الطلب الآن، حاولي مرة أخرى.' });
  }
});

/* ------------------------------------------------------------------ */
/* تتبع الطلب                                                          */
/* ------------------------------------------------------------------ */
router.get('/orders/session/:sessionId', async (req, res) => {
  const order = orders.findBySessionId(req.params.sessionId);
  if (!order) return res.status(404).json({ error: 'لم نعثر على الطلب' });

  // احتياطي: لو لم يصل الـ webhook بعد، نسأل Stripe مباشرة عن حالة الدفع
  if (order.paymentStatus !== 'paid') {
    const stripe = getStripe();
    if (stripe) {
      try {
        const session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
        if (session && session.payment_status === 'paid') {
          markPaid(order, session);
        }
      } catch (err) {
        console.error('[session lookup]', err && err.message);
      }
    }
  }

  res.json(orders.publicView(orders.findById(order.id)));
});

router.post('/orders/track', trackLimiter, (req, res) => {
  const { code, phone } = req.body || {};
  const order = orders.findByCode(code);
  const normalized = String(phone || '').replace(/[^\d]/g, '').slice(-10);
  if (!order || !normalized || !order.customer.phone.endsWith(normalized)) {
    return res.status(404).json({ error: 'تأكدي من كود الطلب ورقم الموبايل' });
  }
  res.json(orders.publicView(order));
});

/* ------------------------------------------------------------------ */
/* لوحة الإدارة                                                        */
/* ------------------------------------------------------------------ */
function requireAdmin(req, res, next) {
  const token = req.get('x-admin-token') || req.query.token;
  if (!config.adminToken || token !== config.adminToken) {
    return res.status(401).json({ error: 'غير مصرح' });
  }
  next();
}

router.get('/admin/orders', adminLimiter, requireAdmin, (req, res) => {
  const list = orders.all();
  const revenue = list
    .filter((o) => o.paymentStatus === 'paid' || o.status === 'delivered')
    .reduce((sum, o) => sum + o.summary.total, 0);
  res.json({
    stats: {
      total: list.length,
      paid: list.filter((o) => o.paymentStatus === 'paid').length,
      pending: list.filter((o) => o.status === 'pending_payment').length,
      revenue,
    },
    orders: list,
    statuses: orders.STATUSES,
  });
});

router.post('/admin/orders/:id/status', adminLimiter, requireAdmin, (req, res) => {
  const { status, note } = req.body || {};
  if (!orders.STATUSES[status]) return res.status(400).json({ error: 'حالة غير معروفة' });
  const updated = orders.update(req.params.id, { status }, note);
  if (!updated) return res.status(404).json({ error: 'الطلب غير موجود' });
  res.json(updated);
});

/* ------------------------------------------------------------------ */
/* مساعد: تعليم الطلب كمدفوع                                           */
/* ------------------------------------------------------------------ */
function markPaid(order, session) {
  orders.update(
    order.id,
    {
      status: 'paid',
      paymentStatus: 'paid',
      stripePaymentIntentId: (session && (session.payment_intent && session.payment_intent.id || session.payment_intent)) || null,
      paidAt: new Date().toISOString(),
    },
    'تم تأكيد الدفع عبر Stripe'
  );
}

module.exports = { router, markPaid };
