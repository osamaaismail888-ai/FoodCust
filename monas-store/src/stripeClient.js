'use strict';

const config = require('./config');

let client = null;

/**
 * عميل Stripe — يُنشأ مرة واحدة فقط عند وجود مفتاح سري صالح.
 * إن لم يكن مضبوطاً يعود بـ null ويعمل المتجر بالدفع عند الاستلام فقط.
 */
function getStripe() {
  if (!config.stripeEnabled) return null;
  if (!client) {
    const Stripe = require('stripe');
    client = new Stripe(config.stripe.secretKey, { apiVersion: '2024-12-18.acacia' });
  }
  return client;
}

module.exports = { getStripe };
