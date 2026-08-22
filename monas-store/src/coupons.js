'use strict';

/**
 * أكواد الخصم. النوع إما نسبة مئوية (percent) أو مبلغ ثابت (fixed) أو شحن مجاني (shipping).
 */
const coupons = [
  { code: 'MONA10', type: 'percent', value: 10, minSubtotal: 500, label: 'خصم 10%' },
  { code: 'WELCOME50', type: 'fixed', value: 50, minSubtotal: 300, label: 'خصم 50 جنيه' },
  { code: 'FREESHIP', type: 'shipping', value: 0, minSubtotal: 800, label: 'شحن مجاني' },
];

/**
 * التحقق من كود الخصم.
 * @param {string} raw
 * @param {number} subtotal
 * @returns {{ok:true, coupon:object} | {ok:false, reason:string}}
 */
function validate(raw, subtotal) {
  const code = String(raw || '').trim().toUpperCase();
  if (!code) return { ok: false, reason: 'أدخلي كود الخصم' };
  const coupon = coupons.find((c) => c.code === code);
  if (!coupon) return { ok: false, reason: 'كود الخصم غير صحيح' };
  if (subtotal < coupon.minSubtotal) {
    return { ok: false, reason: `الكود يعمل على طلبات ${coupon.minSubtotal} جنيه فأكثر` };
  }
  return { ok: true, coupon };
}

module.exports = { coupons, validate };
