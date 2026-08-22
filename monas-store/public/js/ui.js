/** أدوات مشتركة للواجهة: تنسيق، أيقونات، بطاقات، تنبيهات */

import { isWished } from './store.js';

/** تنسيق السعر بالجنيه المصري */
export function money(value) {
  const n = Number(value) || 0;
  // أرقام لاتينية — الأكثر استخداماً في المتاجر المصرية
  return `${n.toLocaleString('ar-EG-u-nu-latn', { maximumFractionDigits: 2 })} ج.م`;
}

/** حماية من حقن HTML عند طباعة نص قادم من البيانات */
export function esc(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

export const icon = (name, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

/** تاريخ/وقت بأرقام لاتينية */
export const dateAr = (iso, withTime = false) => new Date(iso).toLocaleString(
  'ar-EG-u-nu-latn',
  withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }
);
export const art = (name, cls = 'art') => `<svg class="${cls}" viewBox="0 0 200 200" aria-hidden="true"><use href="#art-${name || 'gift'}"></use></svg>`;

export function stars(rating) {
  return `<span class="rating">${icon('star')} <b>${Number(rating).toFixed(1)}</b></span>`;
}

/** تنبيه منبثق */
export function toast(message, type = 'info') {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  const ic = type === 'error' ? 'alert' : type === 'success' ? 'check' : 'info';
  el.innerHTML = `${icon(ic)}<span>${esc(message)}</span>`;
  host.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .3s, transform .3s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(-8px)';
    setTimeout(() => el.remove(), 320);
  }, 3200);
}

/** بطاقة منتج */
export function productCard(p) {
  const badgeClass = !p.inStock ? 'badge--out' : p.discountPercent ? 'badge--sale' : '';
  const badgeText = !p.inStock ? 'نفد المخزون' : p.discountPercent ? `خصم ${p.discountPercent}%` : p.badge;

  return `
  <article class="product-card reveal">
    <div class="product-media ${p.tone}">
      ${badgeText ? `<span class="badge ${badgeClass}">${esc(badgeText)}</span>` : ''}
      <button class="wish-btn" data-wish="${esc(p.slug)}" aria-pressed="${isWished(p.slug)}" aria-label="أضيفي للمفضلة">${icon('heart')}</button>
      <a href="/product/${esc(p.slug)}" data-link aria-label="${esc(p.name)}">${art(p.art)}</a>
    </div>
    <div class="product-body">
      <span class="product-cat">${esc(p.categoryName)}</span>
      <h3 class="product-title"><a href="/product/${esc(p.slug)}" data-link>${esc(p.name)}</a></h3>
      ${stars(p.rating)}
      <div class="price-row">
        <span class="price">${money(p.price)}</span>
        ${p.compareAt ? `<span class="price-old">${money(p.compareAt)}</span>` : ''}
      </div>
      <div class="card-actions">
        <button class="btn btn--ink btn--sm" data-add="${esc(p.slug)}" ${!p.inStock ? 'disabled' : ''}>
          ${p.inStock ? 'أضيفي للسلة' : 'غير متاح'}
        </button>
        <a class="btn btn--ghost btn--sm" href="/product/${esc(p.slug)}" data-link>التفاصيل</a>
      </div>
    </div>
  </article>`;
}

export function skeletonGrid(count = 8) {
  return `<div class="grid grid-products">${'<div class="skeleton skeleton-card"></div>'.repeat(count)}</div>`;
}

export function emptyState(iconName, title, text, action = '') {
  return `
  <div class="empty-state">
    ${icon(iconName)}
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${action ? `<div style="margin-top:1.2rem">${action}</div>` : ''}
  </div>`;
}

/** ظهور تدريجي للعناصر عند التمرير */
export function observeReveals(root = document) {
  const items = root.querySelectorAll('.reveal:not(.is-visible)');
  if (!items.length) return;
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('is-visible'), Math.min(i * 55, 300));
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .05 });
  items.forEach((el) => io.observe(el));
}
