/** السلة الكاملة + صفحة الدفع + صفحة نجاح الطلب */

import { api } from '../api.js';
import { state, cartPayload, clearCart, setCoupon, saveCustomer, loadCustomer } from '../store.js';
import { money, esc, art, icon, emptyState, toast, dateAr } from '../ui.js';
import { navigate } from '../router.js';

/* ================================================================== */
/* صفحة السلة                                                          */
/* ================================================================== */
export async function cartPage(main) {
  if (!state.cart.length) {
    main.innerHTML = `<section class="section container">
      ${emptyState('cart', 'سلتك فارغة', 'أضيفي بعض القطع ثم عودي لإتمام الطلب.',
        '<a href="/shop" class="btn btn--gold" data-link>ابدئي التسوق</a>')}
    </section>`;
    return;
  }

  main.innerHTML = `
    <section class="section container">
      <h1>سلة التسوق</h1>
      <div class="checkout-layout">
        <div class="panel">
          ${state.cart.map((l) => `
            <div class="cart-line">
              <div class="cart-thumb ${esc(l.tone || 'tone-sand')}">${art(l.art)}</div>
              <div class="cart-info">
                <b>${esc(l.name)}</b>
                ${Object.keys(l.options || {}).length ? `<small>${esc(Object.values(l.options).join(' • '))}</small>` : ''}
                <div style="display:flex;align-items:center;gap:.6rem;margin-top:.5rem">
                  <span class="qty">
                    <button data-qty="${esc(l.key)}" data-delta="-1" aria-label="إنقاص">−</button>
                    <span>${l.qty}</span>
                    <button data-qty="${esc(l.key)}" data-delta="1" aria-label="زيادة">+</button>
                  </span>
                  <button class="link-danger" data-remove="${esc(l.key)}">${icon('trash')} حذف</button>
                </div>
              </div>
              <div class="price">${money(l.price * l.qty)}</div>
            </div>`).join('')}
        </div>

        <div class="summary-sticky">
          <div class="panel">
            <h3>ملخص الطلب</h3>
            <div id="pageTotals" class="totals"><span class="muted">جارٍ الحساب…</span></div>
            <div class="coupon-row">
              <input class="input" id="pageCoupon" placeholder="كود الخصم" value="${esc(state.coupon)}">
              <button class="btn btn--ghost" id="pageApplyCoupon">تفعيل</button>
            </div>
            <a href="/checkout" class="btn btn--gold btn--block btn--lg" data-link style="margin-top:1rem">
              متابعة الدفع
            </a>
            <a href="/shop" class="btn btn--ghost btn--block" data-link style="margin-top:.5rem">متابعة التسوق</a>
          </div>
        </div>
      </div>
    </section>`;

  const paint = async () => {
    const host = document.getElementById('pageTotals');
    if (!host) return;
    try {
      const s = await api.quote({ items: cartPayload(), coupon: state.coupon });
      host.innerHTML = `
        <div><span class="muted">المنتجات (${s.itemCount})</span><span>${money(s.subtotal)}</span></div>
        ${s.discount ? `<div><span class="muted">الخصم</span><span class="save">− ${money(s.discount)}</span></div>` : ''}
        <div><span class="muted">الشحن (تقديري)</span><span>${s.shipping ? money(s.shipping) : 'مجاني'}</span></div>
        <div class="grand"><span>الإجمالي</span><span>${money(s.total)}</span></div>
        ${s.couponError ? `<div class="field-error">${esc(s.couponError)}</div>` : ''}`;
    } catch (err) {
      host.innerHTML = `<div class="notice notice--error">${esc(err.message)}</div>`;
    }
  };

  main.querySelector('#pageApplyCoupon').addEventListener('click', () => {
    setCoupon(document.getElementById('pageCoupon').value);
    paint();
  });
  paint();
}

/* ================================================================== */
/* صفحة الدفع                                                          */
/* ================================================================== */
export async function checkoutPage(main, { query }) {
  const cfg = state.config || { governorates: [], stripeEnabled: false, codFee: 20 };

  if (!state.cart.length) {
    main.innerHTML = `<section class="section container">
      ${emptyState('cart', 'لا يوجد ما يمكن دفعه', 'سلتك فارغة — أضيفي بعض القطع أولاً.',
        '<a href="/shop" class="btn btn--gold" data-link>ابدئي التسوق</a>')}
    </section>`;
    return;
  }

  const saved = loadCustomer();

  main.innerHTML = `
    <section class="section container">
      <h1>إتمام الطلب</h1>
      ${query.canceled ? '<div class="notice notice--warn">تم إلغاء عملية الدفع — سلتك محفوظة كما هي، يمكنك المحاولة مرة أخرى.</div>' : ''}
      ${!cfg.stripeEnabled ? '<div class="notice notice--warn">الدفع بالبطاقة غير مفعّل على هذه النسخة — يمكنك إتمام الطلب بالدفع عند الاستلام.</div>' : ''}

      <form id="checkoutForm" novalidate>
        <div class="checkout-layout">
          <div>
            <div class="panel">
              <h3><span class="step">1</span> بيانات التواصل</h3>
              <div class="form-row">
                <div class="field">
                  <label for="f-name">الاسم بالكامل <span class="req">*</span></label>
                  <input class="input" id="f-name" name="name" value="${esc(saved.name || '')}" autocomplete="name" required>
                  <span class="field-error" data-error="name"></span>
                </div>
                <div class="field">
                  <label for="f-phone">رقم الموبايل <span class="req">*</span></label>
                  <input class="input" id="f-phone" name="phone" inputmode="tel" placeholder="01012345678"
                    value="${esc(saved.phone || '')}" autocomplete="tel" required>
                  <span class="field-error" data-error="phone"></span>
                </div>
              </div>
              <div class="field">
                <label for="f-email">البريد الإلكتروني (اختياري — لإرسال إيصال الدفع)</label>
                <input class="input" id="f-email" name="email" type="email" value="${esc(saved.email || '')}" autocomplete="email">
                <span class="field-error" data-error="email"></span>
              </div>
            </div>

            <div class="panel">
              <h3><span class="step">2</span> عنوان التوصيل</h3>
              <div class="form-row">
                <div class="field">
                  <label for="f-gov">المحافظة <span class="req">*</span></label>
                  <select class="select" id="f-gov" name="governorate" required>
                    <option value="">اختاري المحافظة…</option>
                    ${cfg.governorates.map((g) => `
                      <option value="${g.code}" ${saved.governorate === g.code ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
                  </select>
                  <span class="field-error" data-error="governorate"></span>
                </div>
                <div class="field">
                  <label for="f-city">المدينة / المنطقة <span class="req">*</span></label>
                  <input class="input" id="f-city" name="city" value="${esc(saved.city || '')}" autocomplete="address-level2" required>
                  <span class="field-error" data-error="city"></span>
                </div>
              </div>
              <div class="field">
                <label for="f-address">العنوان بالتفصيل <span class="req">*</span></label>
                <textarea class="textarea" id="f-address" name="address" placeholder="الشارع، رقم العقار، الدور، الشقة، علامة مميزة"
                  autocomplete="street-address" required>${esc(saved.address || '')}</textarea>
                <span class="field-error" data-error="address"></span>
              </div>
              <div class="field">
                <label for="f-notes">ملاحظات للطلب (اختياري)</label>
                <textarea class="textarea" id="f-notes" name="notes" placeholder="مثال: اتصلي قبل التوصيل، أو تغليف هدية"></textarea>
              </div>
            </div>

            <div class="panel">
              <h3><span class="step">3</span> طريقة الدفع</h3>
              <div class="choice-list">
                <label class="choice">
                  <input type="radio" name="paymentMethod" value="card" ${cfg.stripeEnabled ? 'checked' : 'disabled'}>
                  <span>
                    <b>${icon('card')} الدفع بالبطاقة — Stripe</b>
                    <span>فيزا / ماستركارد / ميزة. تحويل آمن لصفحة الدفع المشفرة، ولا نحفظ بيانات بطاقتك أبداً.</span>
                  </span>
                </label>
                <label class="choice">
                  <input type="radio" name="paymentMethod" value="cod" ${cfg.stripeEnabled ? '' : 'checked'}>
                  <span>
                    <b>${icon('cash')} الدفع عند الاستلام</b>
                    <span>تدفعين للمندوب عند وصول الطلب — رسوم إضافية ${cfg.codFee} جنيه.</span>
                  </span>
                </label>
              </div>
            </div>
          </div>

          <div class="summary-sticky">
            <div class="panel">
              <h3>ملخص الطلب</h3>
              <div style="max-height:260px;overflow:auto;margin-bottom:.8rem">
                ${state.cart.map((l) => `
                  <div style="display:flex;gap:.7rem;align-items:center;padding:.5rem 0;border-bottom:1px solid var(--line)">
                    <div class="cart-thumb ${esc(l.tone || 'tone-sand')}" style="width:48px;height:48px">${art(l.art)}</div>
                    <div style="flex:1;font-size:.88rem">
                      <b>${esc(l.name)}</b>
                      <div style="color:var(--text-faint);font-size:.78rem">${l.qty} × ${money(l.price)}</div>
                    </div>
                    <span style="font-weight:700;font-size:.9rem">${money(l.price * l.qty)}</span>
                  </div>`).join('')}
              </div>
              <div id="checkoutTotals" class="totals"><span class="muted">اختاري المحافظة لحساب الشحن…</span></div>
              <button class="btn btn--gold btn--block btn--lg" type="submit" id="payBtn" style="margin-top:1rem">
                تأكيد الطلب
              </button>
              <p style="font-size:.78rem;color:var(--text-faint);text-align:center;margin:.8rem 0 0">
                ${icon('shield')} بياناتك محمية — الدفع يتم عبر Stripe مباشرة
              </p>
            </div>
          </div>
        </div>
      </form>
    </section>`;

  const form = main.querySelector('#checkoutForm');
  const totalsHost = main.querySelector('#checkoutTotals');

  const recalc = async () => {
    const gov = form.governorate.value;
    const method = form.paymentMethod.value;
    try {
      const s = await api.quote({ items: cartPayload(), coupon: state.coupon, governorate: gov, paymentMethod: method });
      totalsHost.innerHTML = `
        <div><span class="muted">المنتجات (${s.itemCount})</span><span>${money(s.subtotal)}</span></div>
        ${s.discount ? `<div><span class="muted">الخصم ${s.coupon ? `(${esc(s.coupon.code)})` : ''}</span><span class="save">− ${money(s.discount)}</span></div>` : ''}
        <div><span class="muted">الشحن${gov ? ` — ${esc(s.shippingZone)}` : ' (تقديري)'}</span><span>${s.shipping ? money(s.shipping) : 'مجاني'}</span></div>
        ${s.codFee ? `<div><span class="muted">رسوم الدفع عند الاستلام</span><span>${money(s.codFee)}</span></div>` : ''}
        <div class="grand"><span>الإجمالي</span><span>${money(s.total)}</span></div>
        ${gov ? `<div style="font-size:.8rem;color:var(--text-faint)">التوصيل خلال ${esc(s.shippingDays)} أيام عمل</div>` : ''}`;
    } catch (err) {
      totalsHost.innerHTML = `<div class="notice notice--error">${esc(err.message)}</div>`;
    }
  };

  form.addEventListener('change', (e) => {
    if (['governorate', 'paymentMethod'].includes(e.target.name)) recalc();
  });
  recalc();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    form.querySelectorAll('[data-error]').forEach((el) => { el.textContent = ''; });
    form.querySelectorAll('.has-error').forEach((el) => el.classList.remove('has-error'));

    const payBtn = document.getElementById('payBtn');
    payBtn.classList.add('is-loading');

    const customer = {
      name: form.name.value, phone: form.phone.value, email: form.email.value,
      governorate: form.governorate.value, city: form.city.value,
      address: form.address.value, notes: form.notes.value,
    };
    saveCustomer(customer);

    try {
      const result = await api.checkout({
        items: cartPayload(),
        customer,
        coupon: state.coupon,
        paymentMethod: form.paymentMethod.value,
      });

      if (result.mode === 'stripe') {
        // السلة تُفرغ بعد تأكيد الدفع في صفحة النجاح
        sessionStorage.setItem('ms-pending-order', result.code);
        location.href = result.url;
        return;
      }

      sessionStorage.setItem('ms-cod-order', JSON.stringify(result.order));
      clearCart();
      navigate(`/success?code=${encodeURIComponent(result.code)}`);
    } catch (err) {
      payBtn.classList.remove('is-loading');
      if (err.fields) {
        Object.entries(err.fields).forEach(([key, msg]) => {
          const slot = form.querySelector(`[data-error="${key}"]`);
          const input = form.querySelector(`[name="${key}"]`);
          if (slot) slot.textContent = msg;
          if (input) input.classList.add('has-error');
        });
        const first = form.querySelector('.has-error');
        if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      toast(err.message, 'error');
    }
  });
}

/* ================================================================== */
/* صفحة نجاح الطلب                                                     */
/* ================================================================== */
export async function successPage(main, { query }) {
  main.innerHTML = `<section class="section container"><div class="skeleton" style="height:320px"></div></section>`;

  let order = null;
  let error = null;

  if (query.session_id) {
    try {
      order = await api.orderBySession(query.session_id);
      clearCart();
      sessionStorage.removeItem('ms-pending-order');
    } catch (err) { error = err.message; }
  } else if (query.code) {
    try {
      const raw = sessionStorage.getItem('ms-cod-order');
      if (raw) order = JSON.parse(raw);
    } catch { /* تجاهل */ }
  }

  if (!order) {
    main.innerHTML = `<section class="section container">
      ${emptyState('box', 'لم نعثر على تفاصيل الطلب', error || 'يمكنك تتبع طلبك بكود الطلب ورقم الموبايل.',
        '<a href="/track" class="btn btn--gold" data-link>تتبع الطلب</a>')}
    </section>`;
    return;
  }

  const paid = order.paymentStatus === 'paid';

  main.innerHTML = `
    <section class="container success-hero">
      <div class="success-mark">${icon('check')}</div>
      <h1>شكراً ${esc(order.customerName || '')} 🤍</h1>
      <p class="section-sub" style="margin-inline:auto">
        ${paid ? 'تم استلام طلبك ودفعك بنجاح.' : 'تم استلام طلبك — سنتواصل معك لتأكيد الموعد.'}
        احتفظي بكود الطلب لمتابعته لاحقاً.
      </p>
      <div class="order-code">${esc(order.code)}</div>
      <div style="display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap">
        <a href="/track" class="btn btn--ghost" data-link>تتبع الطلب</a>
        <a href="/shop" class="btn btn--gold" data-link>مواصلة التسوق</a>
      </div>
    </section>

    <section class="section--tight container" style="padding-bottom:4rem">
      <div class="checkout-layout">
        <div class="panel">
          <h3>تفاصيل الطلب</h3>
          ${order.summary.lines.map((l) => `
            <div style="display:flex;gap:.8rem;align-items:center;padding:.6rem 0;border-bottom:1px solid var(--line)">
              <div class="cart-thumb ${esc(l.tone || 'tone-sand')}" style="width:56px;height:56px">${art(l.art)}</div>
              <div style="flex:1"><b style="font-size:.92rem">${esc(l.name)}</b>
                ${l.optionsLabel ? `<div style="font-size:.78rem;color:var(--text-faint)">${esc(l.optionsLabel)}</div>` : ''}
                <div style="font-size:.8rem;color:var(--text-faint)">الكمية: ${l.qty}</div>
              </div>
              <span style="font-weight:700">${money(l.linePrice)}</span>
            </div>`).join('')}
          <div class="totals" style="margin-top:1rem">
            <div><span class="muted">المنتجات</span><span>${money(order.summary.subtotal)}</span></div>
            ${order.summary.discount ? `<div><span class="muted">الخصم</span><span class="save">− ${money(order.summary.discount)}</span></div>` : ''}
            <div><span class="muted">الشحن</span><span>${order.summary.shipping ? money(order.summary.shipping) : 'مجاني'}</span></div>
            ${order.summary.codFee ? `<div><span class="muted">رسوم الدفع عند الاستلام</span><span>${money(order.summary.codFee)}</span></div>` : ''}
            <div class="grand"><span>الإجمالي</span><span>${money(order.summary.total)}</span></div>
          </div>
        </div>

        <div class="panel">
          <h3>حالة الطلب</h3>
          <p style="font-size:.9rem;color:var(--text-soft)">
            طريقة الدفع: <b>${order.paymentMethod === 'cod' ? 'عند الاستلام' : 'بطاقة عبر Stripe'}</b><br>
            المحافظة: <b>${esc(order.governorate || '')}</b>
          </p>
          <ul class="timeline">
            ${order.timeline.map((t) => `
              <li class="done">
                <span class="dot">${icon('check')}</span>
                <span><b>${esc(t.label)}</b><span>${dateAr(t.at, true)}</span></span>
              </li>`).join('')}
          </ul>
        </div>
      </div>
    </section>`;
}
