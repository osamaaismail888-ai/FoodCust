'use strict';

/**
 * إعدادات المتجر — تُقرأ من متغيرات البيئة مع قيم افتراضية آمنة للتطوير.
 */
const config = {
  port: Number(process.env.PORT) || 4242,
  publicUrl: (process.env.PUBLIC_URL || `http://localhost:${Number(process.env.PORT) || 4242}`).replace(/\/+$/, ''),

  currency: (process.env.CURRENCY || 'egp').toLowerCase(),

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
  },

  adminToken: process.env.ADMIN_TOKEN || '',

  store: {
    name: "Mona's Store",
    nameAr: 'متجر منى',
    tagline: 'إكسسوارات وهاند ميد',
    phone: process.env.STORE_PHONE || '+201000988862',
    whatsapp: process.env.STORE_WHATSAPP || '201000988862',
    email: process.env.STORE_EMAIL || 'hello@monasstore.com',
    instagram: process.env.STORE_INSTAGRAM || 'https://instagram.com/monas.store',
    facebook: process.env.STORE_FACEBOOK || 'https://facebook.com/monas.store',
  },

  /** الحد الأدنى/الأقصى للكمية المسموح بها في الطلب الواحد */
  limits: {
    maxQtyPerItem: 20,
    maxLines: 30,
  },
};

/** هل تم ضبط مفاتيح Stripe فعلياً؟ */
config.stripeEnabled = Boolean(config.stripe.secretKey && config.stripe.secretKey.startsWith('sk_'));

module.exports = config;
