'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { buildSummary, toStripeLineItems, toStripeShippingOptions } = require('../src/pricing');
const { validateCustomer, normalizePhone } = require('../src/validate');
const shipping = require('../src/shipping');
const { getProduct } = require('../src/catalog');

test('يرفض السلة الفارغة', () => {
  const r = buildSummary({ items: [] });
  assert.equal(r.ok, false);
});

test('يحسب الإجمالي من أسعار الكتالوج لا من أسعار المتصفح', () => {
  const r = buildSummary({
    items: [{ slug: 'evil-eye-bracelet', qty: 2, price: 1 }],
    governorate: 'cairo',
  });
  assert.ok(r.ok);
  const real = getProduct('evil-eye-bracelet').price;
  assert.equal(r.summary.subtotal, real * 2);
  assert.equal(r.summary.shipping, 50);
  assert.equal(r.summary.total, real * 2 + 50);
});

test('يرفض منتجاً غير موجود', () => {
  const r = buildSummary({ items: [{ slug: 'nope', qty: 1 }] });
  assert.equal(r.ok, false);
});

test('يطلب اختيار الخيارات الإلزامية ويرفض القيم غير المسموح بها', () => {
  const missing = buildSummary({ items: [{ slug: 'gold-hoops-classic', qty: 1 }] });
  assert.equal(missing.ok, false);

  const bad = buildSummary({ items: [{ slug: 'gold-hoops-classic', qty: 1, options: { size: 'ضخم' } }] });
  assert.equal(bad.ok, false);

  const good = buildSummary({ items: [{ slug: 'gold-hoops-classic', qty: 1, options: { size: 'وسط 30مم' } }] });
  assert.equal(good.ok, true);
  assert.equal(good.summary.lines[0].options.size, 'وسط 30مم');
});

test('يرفض الكميات غير الصحيحة أو التي تتجاوز المخزون', () => {
  assert.equal(buildSummary({ items: [{ slug: 'evil-eye-bracelet', qty: 0 }] }).ok, false);
  assert.equal(buildSummary({ items: [{ slug: 'evil-eye-bracelet', qty: -3 }] }).ok, false);
  assert.equal(buildSummary({ items: [{ slug: 'mona-gift-box', qty: 99 }] }).ok, false);
});

test('كود الخصم النسبي يُطبق على المنتجات فقط', () => {
  const r = buildSummary({ items: [{ slug: 'evil-eye-bracelet', qty: 4 }], governorate: 'cairo', coupon: 'mona10' });
  assert.ok(r.ok);
  const subtotal = getProduct('evil-eye-bracelet').price * 4;
  assert.equal(r.summary.subtotal, subtotal);
  assert.equal(r.summary.discount, Math.round(subtotal * 0.1 * 100) / 100);
  assert.equal(r.summary.total, subtotal - r.summary.discount + r.summary.shipping);
});

test('كود خصم غير صحيح يُبلَّغ عنه دون كسر الحساب', () => {
  const r = buildSummary({ items: [{ slug: 'evil-eye-bracelet', qty: 1 }], coupon: 'WRONG' });
  assert.ok(r.ok);
  assert.equal(r.summary.discount, 0);
  assert.ok(r.summary.couponError);
});

test('الكود يحترم الحد الأدنى للطلب', () => {
  const r = buildSummary({ items: [{ slug: 'macrame-keychain', qty: 1, options: { color: 'بيج' } }], coupon: 'MONA10' });
  assert.ok(r.summary.couponError);
  assert.equal(r.summary.discount, 0);
});

test('الشحن مجاني فوق الحد وحسب المنطقة تحته', () => {
  const cheap = buildSummary({ items: [{ slug: 'evil-eye-bracelet', qty: 1 }], governorate: 'aswan' });
  assert.equal(cheap.summary.shipping, 80);
  assert.equal(cheap.summary.shippingFree, false);

  const big = buildSummary({ items: [{ slug: 'bride-gift-set', qty: 1 }], governorate: 'aswan' });
  assert.equal(big.summary.shipping, 0);
  assert.equal(big.summary.shippingFree, true);
});

test('كود FREESHIP يلغي الشحن', () => {
  const r = buildSummary({ items: [{ slug: 'crochet-tote-bag', qty: 1, options: { color: 'بيج' } }], governorate: 'aswan', coupon: 'FREESHIP' });
  assert.equal(r.summary.shipping, 0);
  assert.equal(r.summary.total, r.summary.subtotal);
});

test('الدفع عند الاستلام يضيف رسومه', () => {
  const card = buildSummary({ items: [{ slug: 'evil-eye-bracelet', qty: 1 }], governorate: 'cairo', paymentMethod: 'card' });
  const cod = buildSummary({ items: [{ slug: 'evil-eye-bracelet', qty: 1 }], governorate: 'cairo', paymentMethod: 'cod' });
  assert.equal(cod.summary.total - card.summary.total, shipping.COD_FEE);
});

test('مجموع بنود Stripe مطابق للمجموع المحسوب', () => {
  const r = buildSummary({
    items: [
      { slug: 'gold-hoops-classic', qty: 3, options: { size: 'كبير 40مم' } },
      { slug: 'pearl-stud-earrings', qty: 1 },
    ],
    governorate: 'sohag',
    coupon: 'MONA10',
  });
  const s = r.summary;
  const lineItems = toStripeLineItems(s);
  const itemsTotal = lineItems.reduce((sum, li) => sum + li.price_data.unit_amount * li.quantity, 0);
  const shippingTotal = toStripeShippingOptions(s)[0].shipping_rate_data.fixed_amount.amount;

  // Stripe: مجموع البنود − الكوبون + الشحن
  assert.equal(itemsTotal - s.discountMinor + shippingTotal, s.totalMinor);
  assert.equal(itemsTotal, s.subtotalMinor);
});

test('توحيد رقم الموبايل المصري', () => {
  assert.equal(normalizePhone('+201012345678'), '01012345678');
  assert.equal(normalizePhone('00201012345678'), '01012345678');
  assert.equal(normalizePhone('0101 234 5678'), '01012345678');
});

test('التحقق من بيانات العميلة', () => {
  const bad = validateCustomer({ name: 'م', phone: '123', governorate: 'mars', city: '', address: 'x' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.name && bad.errors.phone && bad.errors.governorate && bad.errors.city && bad.errors.address);

  const good = validateCustomer({
    name: 'منى أحمد', phone: '+20 101 234 5678', email: 'a@b.com',
    governorate: 'giza', city: 'الدقي', address: 'شارع التحرير، عقار 10، الدور 3',
  });
  assert.ok(good.ok);
  assert.equal(good.customer.phone, '01012345678');
  assert.equal(good.customer.governorateName, 'الجيزة');
});

test('كل محافظة لها منطقة شحن معروفة', () => {
  for (const gov of shipping.governorates) {
    assert.ok(shipping.zones[gov.zone], `منطقة مفقودة: ${gov.zone}`);
  }
  assert.equal(shipping.governorates.length, 27);
});
