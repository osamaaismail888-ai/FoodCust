'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// يمكن توجيه مكان التخزين عبر MS_DATA_DIR (تستخدمه الاختبارات)
const DATA_DIR = process.env.MS_DATA_DIR || path.join(__dirname, '..', 'data');
const FILE = path.join(DATA_DIR, 'orders.json');

/** حالات الطلب بالترتيب */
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

let cache = null;

function ensureLoaded() {
  if (cache) return cache;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    cache = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (!Array.isArray(cache)) cache = [];
  } catch {
    cache = [];
  }
  return cache;
}

function persist() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
  fs.renameSync(tmp, FILE); // كتابة ذرّية حتى لا يتلف الملف عند التوقف المفاجئ
}

/** كود طلب قصير يسهل قراءته على الهاتف: MS-7K2Q4D */
function generateCode() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  const bytes = crypto.randomBytes(6);
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `MS-${out}`;
}

/**
 * إنشاء طلب جديد.
 * @param {object} data
 */
function create(data) {
  const orders = ensureLoaded();
  const now = new Date().toISOString();
  const order = {
    id: crypto.randomUUID(),
    code: generateCode(),
    createdAt: now,
    updatedAt: now,
    status: data.status || 'pending_payment',
    paymentMethod: data.paymentMethod || 'card',
    paymentStatus: data.paymentMethod === 'cod' ? 'cod_pending' : 'unpaid',
    customer: data.customer,
    summary: data.summary,
    stripeSessionId: data.stripeSessionId || null,
    stripePaymentIntentId: null,
    timeline: [{ at: now, status: data.status || 'pending_payment', note: 'تم استلام الطلب' }],
  };
  orders.unshift(order);
  persist();
  return order;
}

function findById(id) {
  return ensureLoaded().find((o) => o.id === id) || null;
}

function findByCode(code) {
  const wanted = String(code || '').trim().toUpperCase();
  return ensureLoaded().find((o) => o.code === wanted) || null;
}

function findBySessionId(sessionId) {
  return ensureLoaded().find((o) => o.stripeSessionId === sessionId) || null;
}

/**
 * تحديث حالة الطلب مع تسجيلها في الـ timeline.
 */
function update(id, changes, note) {
  const order = findById(id);
  if (!order) return null;
  const now = new Date().toISOString();
  Object.assign(order, changes, { updatedAt: now });
  if (changes.status) {
    order.timeline.push({ at: now, status: changes.status, note: note || STATUSES[changes.status] || '' });
  }
  persist();
  return order;
}

function all() {
  return ensureLoaded();
}

/** نسخة آمنة للعرض العام (بدون بيانات تواصل كاملة) */
function publicView(order) {
  if (!order) return null;
  return {
    code: order.code,
    createdAt: order.createdAt,
    status: order.status,
    statusLabel: STATUSES[order.status] || order.status,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    customerName: order.customer ? order.customer.name : '',
    governorate: order.customer ? order.customer.governorateName : '',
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

module.exports = { create, findById, findByCode, findBySessionId, update, all, publicView, STATUSES, generateCode };
