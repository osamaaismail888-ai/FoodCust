/** صفحة تفاصيل المنتج */

import { api } from '../api.js';
import { addToCart, isWished } from '../store.js';
import { productCard, observeReveals, icon, art, esc, money, stars, toast } from '../ui.js';
import { openCart } from '../cart-ui.js';

/** درجات الخلفية المتاحة للعرض */
const TONES = ['tone-sand', 'tone-champagne', 'tone-honey', 'tone-cream', 'tone-bronze'];

export async function productPage(main, { params }) {
  const [slug] = params;
  main.innerHTML = `<section class="section container"><div class="pdp">
      <div class="skeleton" style="aspect-ratio:1;border-radius:var(--r-lg)"></div>
      <div><div class="skeleton" style="height:2rem;margin-bottom:1rem"></div>
      <div class="skeleton" style="height:8rem"></div></div>
    </div></section>`;

  let data;
  try {
    data = await api.product(slug);
  } catch {
    main.innerHTML = `<section class="section container">
      <div class="empty-state">${icon('box')}<h3>المنتج غير موجود</h3>
      <p>ربما تم حذفه أو تغيّر رابطه.</p>
      <div style="margin-top:1.2rem"><a href="/shop" class="btn btn--gold" data-link>تصفحي المنتجات</a></div></div>
    </section>`;
    return;
  }

  const { product: p, related } = data;
  const selected = {};
  p.options.forEach((o) => { selected[o.key] = o.values[0]; });
  let qty = 1;

  main.innerHTML = `
    <section class="section container">
      <nav aria-label="مسار التصفح" style="font-size:.85rem;color:var(--text-faint);margin-bottom:1.2rem">
        <a href="/" data-link>الرئيسية</a> ‹
        <a href="/shop?category=${esc(p.category)}" data-link>${esc(p.categoryName)}</a> ‹
        <span>${esc(p.name)}</span>
      </nav>

      <div class="pdp">
        <div>
          <div class="pdp-media ${esc(p.tone)}" id="pdpMedia">
            ${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
            ${art(p.art)}
          </div>
          <div class="pdp-thumbs" role="group" aria-label="درجات العرض">
            ${TONES.map((t, i) => `
              <button class="pdp-thumb ${t}" data-tone="${t}" aria-pressed="${t === p.tone}" aria-label="درجة ${i + 1}">
                ${art(p.art)}
              </button>`).join('')}
          </div>
        </div>

        <div class="pdp-info">
          <span class="product-cat">${esc(p.categoryName)}${p.handmade ? ' • هاند ميد' : ''}</span>
          <h1>${esc(p.name)}</h1>
          <div style="display:flex;gap:1rem;align-items:center">
            ${stars(p.rating)}
            <span style="font-size:.84rem;color:var(--text-faint)">(${p.reviews} تقييم)</span>
            <span style="font-size:.84rem;color:${p.inStock ? 'var(--success)' : 'var(--danger)'}">
              ${p.inStock ? `متاح — ${p.stock} قطعة` : 'نفد المخزون'}
            </span>
          </div>

          <div class="pdp-price">
            <span class="price">${money(p.price)}</span>
            ${p.compareAt ? `<span class="price-old">${money(p.compareAt)}</span>
              <span class="badge badge--sale" style="position:static">وفري ${p.discountPercent}%</span>` : ''}
          </div>

          <p style="color:var(--text-soft)">${esc(p.short)}</p>

          <div id="optionsHost">
            ${p.options.map((o) => `
              <div class="opt-group" data-opt="${esc(o.key)}">
                <span>${esc(o.label)}</span>
                <div class="opt-values">
                  ${o.values.map((v, i) => `
                    <button data-value="${esc(v)}" aria-pressed="${i === 0}">${esc(v)}</button>`).join('')}
                </div>
              </div>`).join('')}
          </div>

          <div class="pdp-actions">
            <span class="qty">
              <button id="qtyMinus" aria-label="إنقاص">−</button>
              <span id="qtyValue">1</span>
              <button id="qtyPlus" aria-label="زيادة">+</button>
            </span>
            <button class="btn btn--gold btn--lg" id="addBtn" ${p.inStock ? '' : 'disabled'} style="flex:1;min-width:180px">
              ${icon('cart')} ${p.inStock ? 'أضيفي للسلة' : 'غير متاح حالياً'}
            </button>
            <button class="icon-btn" id="wishBtn" aria-pressed="${isWished(p.slug)}" aria-label="المفضلة"
              style="border:1px solid var(--line-strong)">${icon('heart')}</button>
          </div>

          <div class="panel" style="padding:1rem 1.2rem;margin-bottom:1.2rem">
            <div style="display:flex;gap:1.2rem;flex-wrap:wrap;font-size:.86rem;color:var(--text-soft)">
              <span style="display:flex;gap:.4rem;align-items:center">${icon('truck')} شحن 1–5 أيام عمل</span>
              <span style="display:flex;gap:.4rem;align-items:center">${icon('return')} استبدال خلال 14 يوم</span>
              <span style="display:flex;gap:.4rem;align-items:center">${icon('shield')} دفع آمن</span>
            </div>
          </div>

          <h3 style="font-size:1.05rem">تفاصيل القطعة</h3>
          <ul class="detail-list">${p.details.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
        </div>
      </div>
    </section>

    ${related.length ? `
    <section class="section section--tight container">
      <div class="section-head"><div><span class="eyebrow">قد يعجبك أيضاً</span><h2>من نفس القسم</h2></div></div>
      <div class="grid grid-products">${related.map(productCard).join('')}</div>
    </section>` : ''}`;

  /* ---- التفاعل ---- */
  const qtyValue = main.querySelector('#qtyValue');
  main.querySelector('#qtyMinus').addEventListener('click', () => {
    qty = Math.max(1, qty - 1); qtyValue.textContent = qty;
  });
  main.querySelector('#qtyPlus').addEventListener('click', () => {
    qty = Math.min(Math.min(p.stock, 20), qty + 1); qtyValue.textContent = qty;
  });

  main.querySelector('#optionsHost').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-value]');
    if (!btn) return;
    const group = btn.closest('[data-opt]');
    group.querySelectorAll('[data-value]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    btn.setAttribute('aria-pressed', 'true');
    selected[group.dataset.opt] = btn.dataset.value;
  });

  // تبديل درجة الخلفية المعروضة
  const media = main.querySelector('#pdpMedia');
  main.querySelectorAll('[data-tone]').forEach((thumb) => {
    thumb.addEventListener('click', () => {
      main.querySelectorAll('[data-tone]').forEach((t) => t.setAttribute('aria-pressed', 'false'));
      thumb.setAttribute('aria-pressed', 'true');
      TONES.forEach((t) => media.classList.remove(t));
      media.classList.add(thumb.dataset.tone);
    });
  });

  main.querySelector('#addBtn').addEventListener('click', () => {
    addToCart(p, qty, selected);
    toast(`تمت إضافة ${p.name} للسلة`, 'success');
    openCart();
  });

  const wishBtn = main.querySelector('#wishBtn');
  wishBtn.dataset.wish = p.slug; // يتولى المعالج العام التبديل

  observeReveals(main);
  document.title = `${p.name} — Mona's Store`;
}
