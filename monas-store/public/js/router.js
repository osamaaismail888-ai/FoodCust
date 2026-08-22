/** موجّه بسيط يعتمد على History API */

const routes = [];
let notFoundHandler = null;
let current = null;

export function route(pattern, handler) {
  routes.push({ pattern, handler });
}
export function setNotFound(handler) { notFoundHandler = handler; }

export function navigate(url, { replace = false, scroll = true } = {}) {
  const target = new URL(url, location.origin);
  if (target.origin !== location.origin) { location.href = url; return; }
  if (replace) history.replaceState({}, '', target);
  else history.pushState({}, '', target);
  render(scroll);
}

export async function render(scroll = true) {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const query = Object.fromEntries(new URLSearchParams(location.search));

  let matched = null;
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (m) { matched = { handler: r.handler, params: m.slice(1).map(decodeURIComponent) }; break; }
  }

  const main = document.getElementById('main');
  current = path;

  try {
    if (matched) await matched.handler(main, { params: matched.params, query });
    else if (notFoundHandler) await notFoundHandler(main, { params: [], query });
  } catch (err) {
    console.error(err);
    main.innerHTML = `<div class="container section"><div class="notice notice--error">${err.message || 'تعذر تحميل الصفحة'}</div></div>`;
  }

  if (current !== path) return; // تغيّر المسار أثناء التحميل
  if (scroll) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  syncActiveLinks(path);
}

function syncActiveLinks(path) {
  document.querySelectorAll('[data-link]').forEach((a) => {
    const url = new URL(a.getAttribute('href') || '/', location.origin);
    a.classList.toggle('is-active', url.pathname === path && url.search === location.search);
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
  window.addEventListener('popstate', () => render());
  render(false);
}
