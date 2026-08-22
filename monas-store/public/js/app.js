/** نقطة البداية: التهيئة، الهيدر، الموجّه */

import { api } from './api.js';
import { state, onChange, toggleWish, addToCart } from './store.js';
import { toast, icon, esc } from './ui.js';
import { route, setNotFound, startRouter, navigate } from './router.js';
import { renderCart, bindCartEvents, updateBadges, openCart } from './cart-ui.js';

import { homePage } from './pages/home.js';
import { shopPage, wishlistPage } from './pages/shop.js';
import { productPage } from './pages/product.js';
import { cartPage, checkoutPage, successPage } from './pages/checkout.js';
import { trackPage, aboutPage, contactPage, infoPage, notFoundPage } from './pages/info.js';
import { adminPage } from './pages/admin.js';

/* ------------------------------------------------------------------ */
/* حقن رسومات المنتجات (SVG sprite)                                    */
/* ------------------------------------------------------------------ */
async function injectSprite() {
  try {
    const res = await fetch('/img/art-sprite.svg');
    document.getElementById('art-sprite-host').innerHTML = await res.text();
  } catch { /* الرسومات اختيارية */ }
}

/* ------------------------------------------------------------------ */
/* الوضع الليلي                                                        */
/* ------------------------------------------------------------------ */
function initTheme() {
  const btn = document.getElementById('themeToggle');
  const sync = () => {
    const dark = document.documentElement.dataset.theme === 'dark';
    document.getElementById('themeIcon').setAttribute('href', dark ? '#i-sun' : '#i-moon');
    btn.setAttribute('aria-label', dark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي');
  };
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('ms-theme', next); } catch {}
    sync();
  });
  sync();
}

/* ------------------------------------------------------------------ */
/* قائمة الموبايل + الهيدر                                             */
/* ------------------------------------------------------------------ */
function initNav() {
  const nav = document.getElementById('mobileNav');
  const toggle = document.getElementById('navToggle');
  const open = (v) => {
    nav.dataset.open = String(v);
    toggle.setAttribute('aria-expanded', String(v));
    document.body.classList.toggle('no-scroll', v);
  };
  toggle.addEventListener('click', () => open(nav.dataset.open !== 'true'));
  nav.addEventListener('click', (e) => {
    if (e.target.closest('[data-close-nav]') || e.target.closest('a[data-link]')) open(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });

  const header = document.getElementById('siteHeader');
  const onScroll = () => header.classList.toggle('is-stuck', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  document.getElementById('searchToggle').addEventListener('click', () => {
    navigate('/shop#search');
    setTimeout(() => {
      const input = document.getElementById('shopSearch');
      if (input) { input.focus(); input.scrollIntoView({ block: 'center' }); }
    }, 180);
  });
}

/* ------------------------------------------------------------------ */
/* بيانات المتجر في الفوتر                                             */
/* ------------------------------------------------------------------ */
function paintStoreInfo(cfg) {
  document.getElementById('year').textContent = new Date().getFullYear();

  const wa = document.getElementById('waFloat');
  wa.href = `https://wa.me/${cfg.store.whatsapp}?text=${encodeURIComponent('مرحباً، عندي استفسار عن منتجات Mona\'s Store')}`;

  document.getElementById('socialLinks').innerHTML = `
    <a href="${esc(cfg.store.instagram)}" target="_blank" rel="noopener" aria-label="إنستجرام">${icon('instagram')}</a>
    <a href="${esc(cfg.store.facebook)}" target="_blank" rel="noopener" aria-label="فيسبوك">${icon('facebook')}</a>
    <a href="${wa.href}" target="_blank" rel="noopener" aria-label="واتساب">${icon('wa')}</a>
    <a href="mailto:${esc(cfg.store.email)}" aria-label="بريد">${icon('mail')}</a>`;

  document.getElementById('footerCats').innerHTML = cfg.categories
    .map((c) => `<li><a href="/shop?category=${c.slug}" data-link>${esc(c.name)}</a></li>`).join('');

  const phone = document.getElementById('footerPhone');
  phone.textContent = cfg.store.phone;
  phone.href = `tel:${cfg.store.phone}`;
}

/* ------------------------------------------------------------------ */
/* الأحداث العامة (إضافة للسلة / المفضلة)                              */
/* ------------------------------------------------------------------ */
function bindGlobalEvents() {
  document.addEventListener('click', async (e) => {
    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      addBtn.classList.add('is-loading');
      try {
        const { product } = await api.product(addBtn.dataset.add);
        if (product.options.length) {
          navigate(`/product/${product.slug}`);
          toast('اختاري المقاس أو اللون أولاً');
        } else {
          addToCart(product, 1, {});
          toast(`تمت إضافة ${product.name} للسلة`, 'success');
          openCart();
        }
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        addBtn.classList.remove('is-loading');
      }
      return;
    }

    const wishBtn = e.target.closest('[data-wish]');
    if (wishBtn) {
      const added = toggleWish(wishBtn.dataset.wish);
      wishBtn.setAttribute('aria-pressed', String(added));
      toast(added ? 'أضيف إلى المفضلة ♥' : 'أُزيل من المفضلة');
    }
  });

  // نموذج النشرة البريدية (تجريبي — يُحفظ محلياً)
  document.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-newsletter]');
    if (!form) return;
    e.preventDefault();
    const email = form.querySelector('input').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return toast('اكتبي بريداً إلكترونياً صحيحاً', 'error');
    try { localStorage.setItem('ms-newsletter', email); } catch {}
    form.reset();
    toast('تم الاشتراك — سنوافيك بكل جديد ✨', 'success');
  });
}

/* ------------------------------------------------------------------ */
/* المسارات                                                            */
/* ------------------------------------------------------------------ */
function registerRoutes() {
  route(/^\/$/, homePage);
  route(/^\/shop$/, shopPage);
  route(/^\/wishlist$/, wishlistPage);
  route(/^\/product\/([^/]+)$/, productPage);
  route(/^\/cart$/, cartPage);
  route(/^\/checkout$/, checkoutPage);
  route(/^\/success$/, successPage);
  route(/^\/track$/, trackPage);
  route(/^\/about$/, aboutPage);
  route(/^\/contact$/, contactPage);
  route(/^\/(shipping|returns|privacy|terms)$/, infoPage);
  route(/^\/admin$/, adminPage);
  setNotFound(notFoundPage);
}

/* ------------------------------------------------------------------ */
async function boot() {
  injectSprite();
  initTheme();
  initNav();
  bindCartEvents();
  bindGlobalEvents();

  try {
    state.config = await api.config();
    paintStoreInfo(state.config);
  } catch {
    toast('تعذر تحميل إعدادات المتجر', 'error');
  }

  onChange(() => { updateBadges(); renderCart(); });
  updateBadges();
  renderCart();

  registerRoutes();
  startRouter();
}

boot();
