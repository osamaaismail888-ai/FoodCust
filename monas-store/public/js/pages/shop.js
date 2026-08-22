/** صفحة المتجر: فلترة وبحث وترتيب + صفحة المفضلة */

import { api } from '../api.js';
import { state } from '../store.js';
import { productCard, skeletonGrid, observeReveals, icon, esc, emptyState } from '../ui.js';
import { navigate } from '../router.js';

const SORTS = [
  ['featured', 'المميزة أولاً'],
  ['price-asc', 'السعر: من الأقل'],
  ['price-desc', 'السعر: من الأعلى'],
  ['rating', 'الأعلى تقييماً'],
  ['discount', 'أكبر خصم'],
];

export async function shopPage(main, { query }) {
  const cfg = state.config || { categories: [] };
  const active = query.category || 'all';
  const sort = query.sort || 'featured';
  const q = query.q || '';

  const catTitle = active === 'all'
    ? 'كل المنتجات'
    : (cfg.categories.find((c) => c.slug === active) || {}).name || 'المنتجات';

  main.innerHTML = `
    <section class="section--tight container" style="padding-top:2rem">
      <nav aria-label="مسار التصفح" style="font-size:.85rem;color:var(--text-faint);margin-bottom:.6rem">
        <a href="/" data-link>الرئيسية</a> ‹ <span>${esc(catTitle)}</span>
      </nav>
      <h1 style="margin-bottom:.2rem">${esc(catTitle)}</h1>
      <p class="section-sub">${esc((cfg.categories.find((c) => c.slug === active) || {}).blurb || 'كل ما تحتاجينه من إكسسوارات وقطع هاند ميد في مكان واحد.')}</p>
    </section>

    <section class="container" style="padding-bottom:clamp(3rem,6vw,5rem)">
      <div class="shop-layout">
        <aside class="filters">
          <div class="filter-group">
            <h4>الأقسام</h4>
            <ul class="filter-list" id="catFilter">
              <li><button data-cat="all" aria-pressed="${active === 'all'}">كل المنتجات</button></li>
              ${cfg.categories.map((c) => `
                <li><button data-cat="${c.slug}" aria-pressed="${active === c.slug}">${esc(c.name)}</button></li>`).join('')}
            </ul>
          </div>
          <div class="filter-group">
            <h4>الترتيب</h4>
            <ul class="filter-list" id="sortFilter">
              ${SORTS.map(([k, label]) => `
                <li><button data-sort="${k}" aria-pressed="${sort === k}">${esc(label)}</button></li>`).join('')}
            </ul>
          </div>
          <div class="filter-group">
            <h4>مميزات</h4>
            <p style="font-size:.85rem;color:var(--text-soft);margin:0">
              ${icon('truck')} شحن مجاني فوق ${state.config ? state.config.freeShippingThreshold : 1500} جنيه<br>
              ${icon('shield')} دفع آمن بالبطاقة أو عند الاستلام
            </p>
          </div>
        </aside>

        <div>
          <div class="shop-toolbar">
            <label class="search-box">
              ${icon('search')}
              <input class="input" id="shopSearch" type="search" placeholder="ابحثي عن قطعة…" value="${esc(q)}" aria-label="بحث في المنتجات">
            </label>
            <span class="result-count" id="resultCount"></span>
          </div>
          <div id="shopGrid">${skeletonGrid(9)}</div>
        </div>
      </div>
    </section>`;

  const applyQuery = (patch) => {
    const next = new URLSearchParams(location.search);
    Object.entries(patch).forEach(([k, v]) => {
      if (v == null || v === '' || v === 'all' || (k === 'sort' && v === 'featured')) next.delete(k);
      else next.set(k, v);
    });
    const qs = next.toString();
    navigate(`/shop${qs ? `?${qs}` : ''}`, { scroll: false });
  };

  main.querySelector('#catFilter').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (btn) applyQuery({ category: btn.dataset.cat });
  });
  main.querySelector('#sortFilter').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sort]');
    if (btn) applyQuery({ sort: btn.dataset.sort });
  });

  const search = main.querySelector('#shopSearch');
  let timer = null;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => applyQuery({ q: search.value.trim() }), 380);
  });

  const { items, count } = await api.products({ category: active, sort, q });
  const grid = document.getElementById('shopGrid');
  if (!grid) return;

  document.getElementById('resultCount').textContent = count ? `${count} منتج` : '';

  grid.innerHTML = items.length
    ? `<div class="grid grid-products">${items.map(productCard).join('')}</div>`
    : emptyState('search', 'لا توجد نتائج', 'جربي كلمة بحث أخرى أو تصفحي قسماً مختلفاً.',
        '<a href="/shop" class="btn btn--gold" data-link>عرض كل المنتجات</a>');

  observeReveals(main);
}

export async function wishlistPage(main) {
  main.innerHTML = `
    <section class="section container">
      <h1>المفضلة</h1>
      <div id="wishGrid">${skeletonGrid(4)}</div>
    </section>`;

  const host = document.getElementById('wishGrid');
  if (!state.wishlist.length) {
    host.innerHTML = emptyState('heart', 'قائمتك فارغة', 'اضغطي على القلب في أي منتج ليظهر هنا.',
      '<a href="/shop" class="btn btn--gold" data-link>تصفحي المنتجات</a>');
    return;
  }

  const results = await Promise.all(
    state.wishlist.map((slug) => api.product(slug).then((r) => r.product).catch(() => null))
  );
  const items = results.filter(Boolean);

  host.innerHTML = items.length
    ? `<div class="grid grid-products">${items.map(productCard).join('')}</div>`
    : emptyState('heart', 'قائمتك فارغة', 'المنتجات المحفوظة لم تعد متاحة.');
  observeReveals(main);
}
