/** الصفحة الرئيسية */

import { api } from '../api.js';
import { state } from '../store.js';
import { productCard, skeletonGrid, observeReveals, icon, art, esc } from '../ui.js';

const reviews = [
  { name: 'سلمى ع.', city: 'القاهرة', text: 'الشغل نضيف جداً والتغليف أحلى من الصور. السلسلة وصلت في يومين وكانت هدية مثالية لأختي.' },
  { name: 'نورهان م.', city: 'الإسكندرية', text: 'اشتريت شنطة الكروشيه وبستخدمها كل يوم — الخامة قوية والشكل راقي فعلاً.' },
  { name: 'هبة ر.', city: 'المنصورة', text: 'أول مرة أطلب أونلاين وأرتاح كده. الدفع سهل والمتابعة كانت أول بأول لحد ما وصل.' },
];

export async function homePage(main) {
  const cfg = state.config || { categories: [], freeShippingThreshold: 1500 };

  main.innerHTML = `
    <!-- البطل -->
    <section class="hero">
      <div class="container hero-grid">
        <div>
          <span class="eyebrow">إكسسوارات &amp; هاند ميد</span>
          <h1>قطع <em>ذهبية</em> تُحكى<br>بلمسة يدوية</h1>
          <p class="hero-lead">
            سلاسل وحلق وأساور وقطع مشغولة يدوياً — مختارة بعناية وبتغليف يليق بالهدية.
            شحن لكل محافظات مصر ودفع آمن بالبطاقة أو عند الاستلام.
          </p>
          <div class="hero-cta">
            <a href="/shop" class="btn btn--gold btn--lg" data-link>تسوقي الآن</a>
            <a href="/shop?category=handmade" class="btn btn--ghost btn--lg" data-link>قسم الهاند ميد</a>
          </div>
          <div class="hero-stats">
            <div><b>+2,400</b><span>طلب تم تسليمه</span></div>
            <div><b>4.9/5</b><span>تقييم العميلات</span></div>
            <div><b>27</b><span>محافظة نشحن إليها</span></div>
          </div>
        </div>
        <div class="hero-art">
          <div class="hero-medallion"><img src="/img/logo.jpg" alt="شعار Mona's Store" width="420" height="420"></div>
          <span class="hero-chip hero-chip--1">${icon('truck')} شحن خلال 1–2 يوم</span>
          <span class="hero-chip hero-chip--2">${icon('hand')} شغل يدوي 100%</span>
        </div>
      </div>
    </section>

    <!-- شريط الثقة -->
    <div class="trust-bar">
      <div>${icon('truck')}<div><b>شحن لكل مصر</b><span>مجاني فوق ${cfg.freeShippingThreshold} جنيه</span></div></div>
      <div>${icon('shield')}<div><b>دفع آمن</b><span>بطاقة عبر Stripe أو عند الاستلام</span></div></div>
      <div>${icon('return')}<div><b>استبدال خلال 14 يوم</b><span>لو القطعة مش زي ما توقعتِ</span></div></div>
      <div>${icon('hand')}<div><b>شغل هاند ميد</b><span>قطع تُصنع خصيصاً لك</span></div></div>
    </div>

    <!-- الأقسام -->
    <section class="section container">
      <div class="section-head">
        <div>
          <span class="eyebrow">تصفحي</span>
          <h2>الأقسام</h2>
        </div>
        <a href="/shop" class="btn btn--ghost btn--sm" data-link>كل المنتجات</a>
      </div>
      <div class="cat-grid">
        ${cfg.categories.map((c) => `
          <a class="cat-card reveal" href="/shop?category=${c.slug}" data-link>
            ${art(c.art, '')}
            <b>${esc(c.name)}</b>
            <span>${esc(c.blurb)}</span>
          </a>`).join('')}
      </div>
    </section>

    <!-- المختارات -->
    <section class="section section--tight container">
      <div class="section-head">
        <div>
          <span class="eyebrow">مختارات منى</span>
          <h2>الأكثر طلباً هذا الشهر</h2>
          <p class="section-sub">القطع التي أحبتها عميلاتنا أكثر من غيرها.</p>
        </div>
        <a href="/shop" class="btn btn--ghost btn--sm" data-link>عرض الكل</a>
      </div>
      <div id="featuredGrid">${skeletonGrid(8)}</div>
    </section>

    <!-- القصة -->
    <section class="section container">
      <div class="story reveal">
        <div class="story-art tone-honey">${art('bag', '')}</div>
        <div>
          <span class="eyebrow">قصتنا</span>
          <h2>بدأت بخيط وإبرة… وحلم</h2>
          <p>
            Mona's Store بدأ من البيت بقطع كروشيه بسيطة كنا نهديها للصديقات، ولما الطلبات زادت
            قررنا نفتح متجر يجمع بين الإكسسوار الجاهز المختار بعناية والقطع المشغولة يدوياً.
          </p>
          <p>
            كل قطعة تمر علينا واحدة واحدة قبل ما تتغلف، وكل بوكس بيطلع بكارت مكتوب بخط اليد.
            هدفنا بسيط: إنك تفتحي الطلب وتبتسمي.
          </p>
          <a href="/about" class="btn btn--ink" data-link>اقرئي المزيد</a>
        </div>
      </div>
    </section>

    <!-- الجديد -->
    <section class="section section--tight container">
      <div class="section-head">
        <div>
          <span class="eyebrow">وصل حديثاً</span>
          <h2>قطع جديدة</h2>
        </div>
      </div>
      <div id="newGrid">${skeletonGrid(4)}</div>
    </section>

    <!-- آراء -->
    <section class="section container">
      <div class="section-head"><div><span class="eyebrow">آراء العميلات</span><h2>قالوا عنا</h2></div></div>
      <div class="reviews">
        ${reviews.map((r) => `
          <blockquote class="review reveal">
            <div class="rating">${icon('star')}${icon('star')}${icon('star')}${icon('star')}${icon('star')}</div>
            <p>"${esc(r.text)}"</p>
            <footer>
              <span class="avatar">${esc(r.name.charAt(0))}</span>
              <span><b>${esc(r.name)}</b><span>${esc(r.city)}</span></span>
            </footer>
          </blockquote>`).join('')}
      </div>
    </section>

    <!-- النشرة -->
    <section class="section--tight container" style="padding-bottom:clamp(3rem,6vw,5rem)">
      <div class="newsletter reveal">
        <h2>خصم 10% على أول طلب</h2>
        <p>اشتركي في النشرة ووصلك كل جديد وعروض خاصة قبل الجميع.</p>
        <form data-newsletter>
          <input class="input" type="email" placeholder="بريدك الإلكتروني" aria-label="بريدك الإلكتروني" required>
          <button class="btn btn--gold" type="submit">اشتراك</button>
        </form>
      </div>
    </section>`;

  observeReveals(main);

  // تحميل المنتجات بعد رسم الهيكل
  const fill = async (hostId, params) => {
    const host = document.getElementById(hostId);
    if (!host) return;
    try {
      const { items } = await api.products(params);
      if (!document.body.contains(host)) return; // تغيّرت الصفحة أثناء التحميل
      host.innerHTML = `<div class="grid grid-products">${items.map(productCard).join('')}</div>`;
      observeReveals(host);
    } catch {
      host.innerHTML = '<div class="notice notice--error">تعذر تحميل المنتجات — حدّثي الصفحة.</div>';
    }
  };

  await Promise.all([
    fill('featuredGrid', { featured: 'true', limit: 8 }),
    fill('newGrid', { sort: 'discount', limit: 4 }),
  ]);
}
