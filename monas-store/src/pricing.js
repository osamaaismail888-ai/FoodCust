'use strict';

const { getProduct } = require('./catalog');
const shipping = require('./shipping');
const coupons = require('./coupons');
const config = require('./config');

/** كل الحسابات تتم بوحدات العملة الصغرى (قرش) لتفادي أخطاء الأرقام العشرية */
const MINOR = 100;
const toMinor = (egp) => Math.round(egp * MINOR);
const toMajor = (minor) => Math.round(minor) / MINOR;

/**
 * يبني ملخص الطلب من سلة قادمة من المتصفح.
 * لا يثق أبداً في الأسعار المرسلة — يعيد قراءتها من الكتالوج.
 *
 * @param {object} input
 * @param {Array<{slug:string, qty:number, options?:object}>} input.items
 * @param {string} [input.governorate] كود المحافظة
 * @param {string} [input.coupon] كود الخصم
 * @param {'card'|'cod'} [input.paymentMethod]
 * @returns {{ok:true, summary:object} | {ok:false, error:string}}
 */
function buildSummary({ items, governorate, coupon, paymentMethod = 'card' } = {}) {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: 'السلة فارغة' };
  }
  if (items.length > config.limits.maxLines) {
    return { ok: false, error: 'عدد المنتجات في السلة كبير جداً' };
  }

  const lines = [];
  let subtotalMinor = 0;

  for (const raw of items) {
    const product = getProduct(String(raw && raw.slug));
    if (!product) return { ok: false, error: `منتج غير موجود: ${raw && raw.slug}` };

    const qty = Math.floor(Number(raw.qty));
    if (!Number.isFinite(qty) || qty < 1) {
      return { ok: false, error: `كمية غير صحيحة للمنتج ${product.name}` };
    }
    if (qty > config.limits.maxQtyPerItem) {
      return { ok: false, error: `الحد الأقصى ${config.limits.maxQtyPerItem} قطعة من ${product.name}` };
    }
    if (qty > product.stock) {
      return { ok: false, error: `المتاح فقط ${product.stock} قطعة من ${product.name}` };
    }

    // التحقق من الخيارات (المقاس/اللون/الحرف) مقابل القيم المسموح بها
    const chosen = {};
    for (const opt of product.options) {
      const value = raw.options ? raw.options[opt.key] : undefined;
      if (value === undefined || value === null || value === '') {
        return { ok: false, error: `اختاري ${opt.label} للمنتج ${product.name}` };
      }
      if (!opt.values.includes(String(value))) {
        return { ok: false, error: `${opt.label} غير متاح للمنتج ${product.name}` };
      }
      chosen[opt.key] = String(value);
    }

    const unitMinor = toMinor(product.price);
    const lineMinor = unitMinor * qty;
    subtotalMinor += lineMinor;

    lines.push({
      slug: product.slug,
      name: product.name,
      nameEn: product.nameEn,
      art: product.art,
      tone: product.tone,
      qty,
      options: chosen,
      optionsLabel: product.options
        .map((o) => `${o.label}: ${chosen[o.key]}`)
        .join(' • '),
      unitPrice: product.price,
      unitPriceMinor: unitMinor,
      linePrice: toMajor(lineMinor),
      linePriceMinor: lineMinor,
    });
  }

  const subtotal = toMajor(subtotalMinor);

  // الخصم
  let discountMinor = 0;
  let appliedCoupon = null;
  let couponError = null;
  let freeShippingCoupon = false;

  if (coupon) {
    const result = coupons.validate(coupon, subtotal);
    if (!result.ok) {
      couponError = result.reason;
    } else {
      appliedCoupon = { code: result.coupon.code, label: result.coupon.label, type: result.coupon.type };
      if (result.coupon.type === 'percent') {
        discountMinor = Math.round((subtotalMinor * result.coupon.value) / 100);
      } else if (result.coupon.type === 'fixed') {
        discountMinor = Math.min(toMinor(result.coupon.value), subtotalMinor);
      } else if (result.coupon.type === 'shipping') {
        freeShippingCoupon = true;
      }
    }
  }

  const afterDiscountMinor = subtotalMinor - discountMinor;

  // الشحن
  const ship = shipping.quote(governorate, toMajor(afterDiscountMinor));
  const shippingMinor = freeShippingCoupon ? 0 : toMinor(ship.fee);

  // رسوم الدفع عند الاستلام
  const method = paymentMethod === 'cod' ? 'cod' : 'card';
  const codMinor = method === 'cod' ? toMinor(shipping.COD_FEE) : 0;

  const totalMinor = afterDiscountMinor + shippingMinor + codMinor;

  return {
    ok: true,
    summary: {
      currency: config.currency,
      lines,
      itemCount: lines.reduce((n, l) => n + l.qty, 0),
      subtotal,
      subtotalMinor,
      discount: toMajor(discountMinor),
      discountMinor,
      coupon: appliedCoupon,
      couponError,
      shipping: toMajor(shippingMinor),
      shippingMinor,
      shippingFree: shippingMinor === 0,
      shippingZone: ship.zoneName,
      shippingDays: ship.days,
      freeShippingThreshold: shipping.FREE_SHIPPING_THRESHOLD,
      remainingForFreeShipping: Math.max(0, shipping.FREE_SHIPPING_THRESHOLD - toMajor(afterDiscountMinor)),
      paymentMethod: method,
      codFee: toMajor(codMinor),
      codFeeMinor: codMinor,
      total: toMajor(totalMinor),
      totalMinor,
    },
  };
}

/**
 * يحوّل أسطر الطلب إلى line_items بصيغة Stripe Checkout (بالسعر الكامل).
 * الخصم يُمرَّر لـ Stripe ككوبون amount_off منفصل، والشحن كـ shipping_option،
 * حتى يظل المجموع في صفحة الدفع مطابقاً تماماً للمجموع المحسوب هنا.
 */
function toStripeLineItems(summary) {
  return summary.lines.map((line) => ({
    quantity: line.qty,
    price_data: {
      currency: summary.currency,
      unit_amount: line.unitPriceMinor,
      product_data: {
        name: line.name,
        description: line.optionsLabel || line.nameEn,
        metadata: { slug: line.slug },
      },
    },
  }));
}

/** خيار الشحن بصيغة Stripe (يُرسل حتى لو كان الشحن مجانياً ليظهر للعميل) */
function toStripeShippingOptions(summary) {
  return [
    {
      shipping_rate_data: {
        type: 'fixed_amount',
        fixed_amount: { amount: summary.shippingMinor, currency: summary.currency },
        display_name: summary.shippingFree
          ? `شحن مجاني — ${summary.shippingZone}`
          : `شحن ${summary.shippingZone}`,
        delivery_estimate: {
          minimum: { unit: 'business_day', value: parseInt(summary.shippingDays, 10) || 1 },
          maximum: { unit: 'business_day', value: parseInt(String(summary.shippingDays).split('–').pop(), 10) || 5 },
        },
      },
    },
  ];
}

module.exports = { buildSummary, toStripeLineItems, toStripeShippingOptions, toMinor, toMajor };
