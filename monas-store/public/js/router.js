/**
 * موجّه بسيط يعتمد على History API.
 *
 * يدعم وضعين:
 *  - المسارات العادية (/shop) عند التشغيل خلف سيرفر المتجر — وهو الوضع الافتراضي.
 *  - التوجيه بالـ hash (#/shop) عند فتح الواجهة كملف ثابت بلا سيرفر (المعاينة)،
 *    ويُفعَّل بضبط window.MS_HASH_ROUTING = true قبل تحميل التطبيق.
 */

const routes = [];
let notFoundHandler = null;
let current = null;

const hashMode = () => window.MS_HASH_ROUTING === true;

/** الموقع الحالي (مسار + استعلام) حسب وضع التوجيه */
function currentLocation() {
  if (hashMode()) {
    const raw = location.hash.slice(1) || '/';
    const [path, search = ''] = raw.split('?');
    return { path: path.replace(/\/+$/, '') || '/', search: search ? `?${search}` : '' };
  }
  return { path: location.pathname.replace(/\/+$/, '') || '/', search: location.search };
}

/** تحويل رابط داخلي إلى العنوان الفعلي المناسب للوضع الحالي */
function toHref(url) {
  const target = new URL(url, location.origin);
  return hashMode() ? `#${target.pathname}${target.search}` : `${target.pathname}${target.search}`;
}

export function route(pattern, handler) {
  routes.push({ pattern, handler });
}
export function setNotFound(handler) { notFoundHandler = handler; }

export function navigate(url, { replace = false, scroll = true } = {}) {
  const target = new URL(url, location.origin);
  if (target.origin !== location.origin) { location.href = url; return; }

  const href = toHref(url);
  if (replace) history.replaceState({}, '', href);
  else history.pushState({}, '', href);
  render(scroll);
}

export async function render(scroll = true) {
  const { path, search } = currentLocation();
  const query = Object.fromEntries(new URLSearchParams(search));

  let matched = null;
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (m) { matched = { handler: r.handler, params: m.slice(1).map(decodeURIComponent) }; break; }
  }

  const main = document.getElementById('main');
  current = path + search;

  try {
    if (matched) await matched.handler(main, { params: matched.params, query });
    else if (notFoundHandler) await notFoundHandler(main, { params: [], query });
  } catch (err) {
    console.error(err);
    main.innerHTML = `<div class="container section"><div class="notice notice--error">${err.message || 'تعذر تحميل الصفحة'}</div></div>`;
  }

  if (current !== path + search) return; // تغيّر المسار أثناء التحميل
  if (scroll) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  syncActiveLinks(path, search);
}

function syncActiveLinks(path, search) {
  document.querySelectorAll('[data-link]').forEach((a) => {
    const url = new URL(a.getAttribute('href') || '/', location.origin);
    a.classList.toggle('is-active', url.pathname === path && url.search === search);
  });
}

export function startRouter() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-link]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (!href || href.startsWith('#') || link.target === '_blank' || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    navigate(href);
  });

  // في وضع الـ hash يكفي hashchange (الرجوع للخلف يطلقه) لتفادي رسم مزدوج
  if (hashMode()) window.addEventListener('hashchange', () => render());
  else window.addEventListener('popstate', () => render());

  render(false);
}
