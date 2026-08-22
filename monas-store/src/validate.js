'use strict';

const { governorates } = require('./shipping');

const EG_PHONE = /^(?:\+?20|0)?1[0125]\d{8}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);

/** توحيد رقم الهاتف المصري إلى صيغة 01XXXXXXXXX */
function normalizePhone(raw) {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  const local = digits.replace(/^0020/, '').replace(/^20/, '');
  return local.startsWith('1') ? `0${local}` : local;
}

/**
 * التحقق من بيانات العميل.
 * @returns {{ok:true, customer:object} | {ok:false, errors:Record<string,string>}}
 */
function validateCustomer(raw = {}) {
  const errors = {};

  const name = clean(raw.name, 80);
  if (name.length < 3) errors.name = 'اكتبي الاسم بالكامل';

  const phone = normalizePhone(raw.phone);
  if (!EG_PHONE.test(phone)) errors.phone = 'رقم موبايل مصري غير صحيح (مثال: 01012345678)';

  const email = clean(raw.email, 120).toLowerCase();
  if (email && !EMAIL.test(email)) errors.email = 'البريد الإلكتروني غير صحيح';

  const gov = governorates.find((g) => g.code === clean(raw.governorate, 40));
  if (!gov) errors.governorate = 'اختاري المحافظة';

  const city = clean(raw.city, 80);
  if (city.length < 2) errors.city = 'اكتبي المدينة أو المنطقة';

  const address = clean(raw.address, 300);
  if (address.length < 8) errors.address = 'اكتبي العنوان بالتفصيل (الشارع ورقم العقار)';

  const notes = clean(raw.notes, 500);

  if (Object.keys(errors).length) return { ok: false, errors };

  return {
    ok: true,
    customer: {
      name,
      phone,
      email: email || null,
      governorate: gov.code,
      governorateName: gov.name,
      city,
      address,
      notes: notes || null,
    },
  };
}

module.exports = { validateCustomer, normalizePhone, EG_PHONE };
