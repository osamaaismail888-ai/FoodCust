/** درج السلة: العرض والتفاعل */

import { state, cartPayload, setQty, removeLine, setCoupon, cartCount } from './store.js';
import { api } from './api.js';
import { money, esc, art, emptyState, toast } from './ui.js';

let quoteTimer = null;

export function openCart() {
  const drawer = document.getElementById('cartDrawer');
  drawer.dataset.open = 'true';
  document.body.classList.add('no-scroll');
  drawer.querySelector('[data-close-cart]').focus();
}
export function closeCart() {
  document.getElementById('cartDrawer').dataset.open = 'false';
  document.body.classList.remove('no-scroll');
}

/** يعيد رسم محتوى الدرج ثم يطلب حساب المجاميع من السيرفر */
export function renderCart() {
  const body = document.getElementById('cartBody');
  const foot = document.getElementById('cartFoot');
  if (!body) return;

  if (!state.cart.length) {
    body.innerHTML = emptyState('cart', 'سلتك فارغة', 'اكتشفي القطع الجديدة وأضيفي ما يعجبك.',
      '<a href="/shop" class="btn btn--gold" data-link data-close-cart>ابدئي التسوق</a>');
    foot.innerHTML = '';
    return;
  }

  body.innerHTML = state.cart.map((l) => `
    <div class="cart-line">
      <div class="cart-thumb ${esc(l.tone || 'tone-sand')}">${art(l.art)}</div>
      <div class="cart-info">
        <b>${esc(l.name)}</b>
        ${Object.keys(l.options || {}).length ? `<small>${esc(Object.values(l.options).join(' • '))}</small>` : ''}
        <div style="display:flex;align-items:center;gap:.6rem;margin-top:.4rem">
          <span class="qty">
            <button data-qty="${esc(l.key)}" data-delta="-1" aria-label="إنقاص">−</button>
            <span>${l.qty}</span>
            <button data-qty="${esc(l.key)}" data-delta="1" aria-label="زيادة">+</button>
          </span>
          <button class="link-danger" data-remove="${esc(l.key)}">حذف</button>
        </div>
      </div>
      <div class="price">${money(l.price * l.qty)}</div>
    </div>`).join('');

  foot.innerHTML = `
    <div id="cartTotals" class="totals"><div class="muted"><span>جارٍ الحساب…</span></div></div>
    <div class="coupon-row">
      <input class="input" id="couponInput" placeholder="كود الخصم" value="${esc(state.coupon)}" aria-label="كود الخصم">
      <button class="btn btn--ghost" id="applyCoupon">تفعيل</button>
    </div>
    <a href="/checkout" class="btn btn--gold btn--block btn--lg" data-link data-close-cart style="margin-top:.9rem">إتمام الطلب</a>
    <a href="/cart" class="btn btn--ghost btn--block" data-link data-close-cart style="margin-top:.5rem">عرض السلة كاملة</a>`;

  refreshQuote();
}

/** يطلب من السيرفر إعادة حساب المجاميع (السيرفر هو مصدر الحقيقة للأسعار) */
export function refreshQuote(governorate) {
  clearTimeout(quoteTimer);
  quoteTimer = setTimeout(async () => {
    if (!state.cart.length) return;
    try {
      const summary = await api.quote({
        items: cartPayload(),
        coupon: state.coupon,
        governorate,
      });
      paintTotals(summary);
    } catch (err) {
      const box = document.getElementById('cartTotals');
      if (box) box.innerHTML = `<div class="notice notice--error">${esc(err.message)}</div>`;
    }
  }, 120);
}

function paintTotals(s) {
  const box = document.getElementById('cartTotals');
  if (!box) return;
  const progress = Math.min(100, Math.round(((s.freeShippingThreshold - s.remainingForFreeShipping) / s.freeShippingThreshold) * 100));

  box.innerHTML = `
    ${s.remainingForFreeShipping > 0 ? `
      <div class="freeship-bar">
        <p>باقي <b>${money(s.remainingForFreeShipping)}</b> على الشحن المجاني 🚚</p>
        <div class="track"><div class="fill" style="width:${progress}%"></div></div>
      </div>` : `
      <div class="freeship-bar"><p style="color:var(--success)">🎉 مبروك — الشحن مجاني على طلبك</p></div>`}
    <div><span class="muted">المنتجات (${s.itemCount})</span><span>${money(s.subtotal)}</span></div>
    ${s.discount > 0 ? `<div><span class="muted">الخصم ${s.coupon ? `(${esc(s.coupon.code)})` : ''}</span><span class="save">− ${money(s.discount)}</span></div>` : ''}
    <div><span class="muted">الشحن</span><span>${s.shipping > 0 ? money(s.shipping) : 'مجاني'}</span></div>
    <div class="grand"><span>الإجمالي</span><span>${money(s.total)}</span></div>
    ${s.couponError ? `<div class="field-error">${esc(s.couponError)}</div>` : ''}`;
}

/** تفويض الأحداث داخل الدرج */
export function bindCartEvents() {
  document.addEventListener('click', (e) => {
    const qtyBtn = e.target.closest('[data-qty]');
    if (qtyBtn) {
      const line = state.cart.find((l) => l.key === qtyBtn.dataset.qty);
      if (line) setQty(line.key, line.qty + Number(qtyBtn.dataset.delta));
      return;
    }
    const rm = e.target.closest('[data-remove]');
    if (rm) { removeLine(rm.dataset.remove); toast('تم حذف المنتج من السلة'); return; }

    if (e.target.closest('#applyCoupon')) {
      const input = document.getElementById('couponInput');
      setCoupon(input.value);
      refreshQuote();
      return;
    }
    if (e.target.closest('[data-close-cart]')) closeCart();
    if (e.target.closest('#cartToggle')) { openCart(); }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCart();
  });
}

export function updateBadges() {
  const cartBadge = document.getElementById('cartCount');
  const wishBadge = document.getElementById('wishCount');
  const n = cartCount();
  cartBadge.textContent = n;
  cartBadge.hidden = n === 0;
  wishBadge.textContent = state.wishlist.length;
  wishBadge.hidden = state.wishlist.length === 0;
}
