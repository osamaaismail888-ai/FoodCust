'use strict';

require('dotenv').config();

const path = require('path');
const express = require('express');

const config = require('./src/config');
const orders = require('./src/orders');
const { getStripe } = require('./src/stripeClient');
const { router: apiRouter, markPaid } = require('./src/routes/api');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // خلف Nginx / منصات الاستضافة

/* ------------------------------------------------------------------ */
/* Stripe Webhook — يجب أن يستقبل الجسم الخام قبل express.json()        */
/* ------------------------------------------------------------------ */
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const stripe = getStripe();
  const signature = req.get('stripe-signature');

  if (!stripe || !config.stripe.webhookSecret) {
    return res.status(503).send('webhook not configured');
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, config.stripe.webhookSecret);
  } catch (err) {
    console.error('[webhook] توقيع غير صالح:', err && err.message);
    return res.status(400).send(`Webhook Error: ${err && err.message}`);
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object;
        const order =
          orders.findBySessionId(session.id) ||
          (session.metadata && orders.findById(session.metadata.order_id));
        if (order && session.payment_status === 'paid') {
          markPaid(order, session);
          console.log(`✅ تم دفع الطلب ${order.code}`);
        }
        break;
      }
      case 'checkout.session.expired': {
        const session = event.data.object;
        const order = orders.findBySessionId(session.id);
        if (order && order.status === 'pending_payment') {
          orders.update(order.id, { status: 'cancelled', paymentStatus: 'expired' }, 'انتهت صلاحية جلسة الدفع');
        }
        break;
      }
      case 'payment_intent.payment_failed': {
        const intent = event.data.object;
        const orderId = intent.metadata && intent.metadata.order_id;
        const order = orderId && orders.findById(orderId);
        if (order) orders.update(order.id, { status: 'payment_failed', paymentStatus: 'failed' }, 'فشلت عملية الدفع');
        break;
      }
      default:
        break;
    }
  } catch (err) {
    console.error('[webhook handler]', err && err.message);
  }

  res.json({ received: true });
});

/* ------------------------------------------------------------------ */
/* Middleware عام                                                      */
/* ------------------------------------------------------------------ */
app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: false, limit: '200kb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

/* ------------------------------------------------------------------ */
/* API + الملفات الثابتة                                               */
/* ------------------------------------------------------------------ */
app.use('/api', apiRouter);

app.use(
  express.static(path.join(__dirname, 'public'), {
    extensions: ['html'],
    maxAge: process.env.NODE_ENV === 'production' ? '7d' : 0,
  })
);

// كل المسارات الأخرى تعود لتطبيق الصفحة الواحدة (توجيه من جانب المتصفح)
// الملفات ذات الامتداد (صور/سكربتات مفقودة) تسقط إلى 404 بدل صفحة HTML
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/') || path.extname(req.path)) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((req, res) => res.status(404).json({ error: 'غير موجود' }));

/* ------------------------------------------------------------------ */
if (require.main === module) {
  app.listen(config.port, () => {
    console.log(`\n  🛍️  ${config.store.name} — ${config.store.tagline}`);
    console.log(`  ▶  ${config.publicUrl}`);
    console.log(`  💳 Stripe: ${config.stripeEnabled ? 'مفعّل' : 'غير مفعّل (الدفع عند الاستلام فقط)'}`);
    console.log(`  🔐 لوحة الإدارة: ${config.adminToken ? `${config.publicUrl}/admin` : 'اضبطي ADMIN_TOKEN لتفعيلها'}\n`);
  });
}

module.exports = app;
