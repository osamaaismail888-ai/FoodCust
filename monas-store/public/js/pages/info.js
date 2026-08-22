/** تتبع الطلب + الصفحات التعريفية */

import { api } from '../api.js';
import { state } from '../store.js';
import { money, esc, art, icon, toast, observeReveals, dateAr } from '../ui.js';

/* ---------------- تتبع الطلب ---------------- */
export async function trackPage(main) {
  main.innerHTML = `
    <section class="section container" style="max-width:760px">
      <span class="eyebrow">خدمة العملاء</span>
      <h1>تتبع طلبك</h1>
      <p class="section-sub">أدخلي كود الطلب (يبدأ بـ MS-) ورقم الموبايل الذي سجّلتِ به.</p>

      <form class="panel" id="trackForm" style="margin-top:1.4rem">
        <div class="form-row">
          <div class="field">
            <label for="t-code">كود الطلب</label>
            <input class="input" id="t-code" name="code" placeholder="MS-XXXXXX" required style="letter-spacing:.1em">
          </div>
          <div class="field">
            <label for="t-phone">رقم الموبايل</label>
            <input class="input" id="t-phone" name="phone" inputmode="tel" placeholder="01012345678" required>
          </div>
        </div>
        <button class="btn btn--gold btn--block" type="submit" id="trackBtn">عرض حالة الطلب</button>
      </form>

      <div id="trackResult" style="margin-top:1.4rem"></div>
    </section>`;

  const form = main.querySelector('#trackForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('trackBtn');
    const host = document.getElementById('trackResult');
    btn.classList.add('is-loading');
    host.innerHTML = '';
    try {
      const order = await api.trackOrder({ code: form.code.value, phone: form.phone.value });
      host.innerHTML = renderOrderCard(order);
    } catch (err) {
      host.innerHTML = `<div class="notice notice--error">${esc(err.message)}</div>`;
    } finally {
      btn.classList.remove('is-loading');
    }
  });
}

function renderOrderCard(order) {
  const steps = ['confirmed', 'processing', 'shipped', 'delivered'];
  const doneSet = new Set(order.timeline.map((t) => t.status));
  if (order.paymentStatus === 'paid') doneSet.add('confirmed');

  return `
    <div class="panel">
      <div style="display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap;align-items:center">
        <div>
          <span class="product-cat">كود الطلب</span>
          <h3 style="margin:.2rem 0">${esc(order.code)}</h3>
          <span style="font-size:.84rem;color:var(--text-faint)">
            ${dateAr(order.createdAt)}
          </span>
        </div>
        <span class="pill ${order.paymentStatus === 'paid' ? 'pill--paid' : 'pill--pending'}">${esc(order.statusLabel)}</span>
      </div>

      <ul class="timeline" style="margin-top:1.4rem">
        ${steps.map((s) => {
          const done = doneSet.has(s);
          const label = { confirmed: 'تم تأكيد الطلب', processing: 'جارٍ التجهيز', shipped: 'في الطريق إليك', delivered: 'تم التسليم' }[s];
          const at = (order.timeline.find((t) => t.status === s) || {}).at;
          return `<li class="${done ? 'done' : ''}">
            <span class="dot">${done ? icon('check') : ''}</span>
            <span><b>${label}</b><span>${at ? dateAr(at, true) : '—'}</span></span>
          </li>`;
        }).join('')}
      </ul>

      <div style="border-top:1px solid var(--line);margin-top:.6rem;padding-top:1rem">
        ${order.summary.lines.map((l) => `
          <div style="display:flex;gap:.8rem;align-items:center;padding:.45rem 0">
            <div class="cart-thumb ${esc(l.tone || 'tone-sand')}" style="width:44px;height:44px">${art(l.art)}</div>
            <span style="flex:1;font-size:.9rem">${esc(l.name)} <span style="color:var(--text-faint)">× ${l.qty}</span></span>
            <b style="font-size:.9rem">${money(l.linePrice)}</b>
          </div>`).join('')}
        <div class="totals" style="margin-top:.8rem">
          <div class="grand"><span>الإجمالي</span><span>${money(order.summary.total)}</span></div>
        </div>
      </div>
    </div>`;
}

/* ---------------- من نحن ---------------- */
export async function aboutPage(main) {
  main.innerHTML = `
    <section class="section container">
      <div class="story reveal">
        <div>
          <span class="eyebrow">من نحن</span>
          <h1 style="font-size:clamp(1.8rem,1.4rem+1.6vw,2.6rem)">Mona's Store</h1>
          <p>
            متجر مصري صغير بدأ من البيت بشغل الكروشيه والمكرمية، وكبر بفضل عميلاتنا حتى صار
            يضم مئات القطع بين إكسسوارات مختارة وقطع تُصنع يدوياً حسب الطلب.
          </p>
          <p>
            نؤمن أن القطعة الجميلة لا يجب أن تكون غالية، وأن التغليف جزء من الهدية.
            لذلك كل طلب يخرج من عندنا في علبة بلون الهوية مع كارت مكتوب بخط اليد.
          </p>
          <div style="display:flex;gap:.6rem;flex-wrap:wrap;margin-top:1.2rem">
            <a href="/shop" class="btn btn--gold" data-link>تصفحي المنتجات</a>
            <a href="/contact" class="btn btn--ghost" data-link>تواصلي معنا</a>
          </div>
        </div>
        <div class="story-art tone-champagne">
          <img src="/img/logo.jpg" alt="شعار Mona's Store" style="width:72%;border-radius:50%;box-shadow:var(--shadow-lg)">
        </div>
      </div>

      <div class="stat-grid" style="margin-top:2.4rem">
        <div class="stat reveal"><b>2019</b><span>سنة التأسيس</span></div>
        <div class="stat reveal"><b>+2,400</b><span>طلب تم تسليمه</span></div>
        <div class="stat reveal"><b>27</b><span>محافظة</span></div>
        <div class="stat reveal"><b>4.9/5</b><span>متوسط التقييم</span></div>
      </div>

      <div class="section" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.2rem">
        <div class="panel reveal">${icon('hand')}<h3>شغل يدوي</h3>
          <p style="color:var(--text-soft);font-size:.94rem;margin:0">كل قطعة هاند ميد تُصنع بعد الطلب، وليست إنتاجاً بالجملة.</p></div>
        <div class="panel reveal">${icon('shield')}<h3>خامات آمنة</h3>
          <p style="color:var(--text-soft);font-size:.94rem;margin:0">ستانلس ستيل مطلي ذهب لا يتفاعل مع البشرة الحساسة ولا يتغير لونه.</p></div>
        <div class="panel reveal">${icon('truck')}<h3>شحن سريع</h3>
          <p style="color:var(--text-soft);font-size:.94rem;margin:0">من 1 إلى 5 أيام عمل حسب المحافظة، مع تتبع للطلب.</p></div>
      </div>
    </section>`;
  observeReveals(main);
}

/* ---------------- تواصل ---------------- */
export async function contactPage(main) {
  const cfg = state.config || { store: {} };
  const s = cfg.store;
  const wa = `https://wa.me/${s.whatsapp}`;

  main.innerHTML = `
    <section class="section container">
      <span class="eyebrow">خدمة العملاء</span>
      <h1>تواصلي معنا</h1>
      <p class="section-sub">فريقنا متاح يومياً من 10 صباحاً حتى 8 مساءً.</p>

      <div class="checkout-layout" style="margin-top:1.6rem">
        <form class="panel" id="contactForm">
          <h3>أرسلي رسالة</h3>
          <div class="form-row">
            <div class="field"><label for="c-name">الاسم</label><input class="input" id="c-name" required></div>
            <div class="field"><label for="c-phone">الموبايل</label><input class="input" id="c-phone" inputmode="tel" required></div>
          </div>
          <div class="field"><label for="c-msg">رسالتك</label><textarea class="textarea" id="c-msg" required></textarea></div>
          <button class="btn btn--gold btn--block" type="submit">إرسال عبر واتساب</button>
          <p style="font-size:.78rem;color:var(--text-faint);margin:.8rem 0 0">
            سيتم فتح واتساب برسالتك جاهزة للإرسال.
          </p>
        </form>

        <div class="panel">
          <h3>معلومات التواصل</h3>
          <ul style="display:grid;gap:1rem;margin-top:1rem">
            <li style="display:flex;gap:.8rem;align-items:flex-start">${icon('wa')}
              <span><b>واتساب</b><br><a href="${esc(wa)}" target="_blank" rel="noopener" style="color:var(--accent)">${esc(s.phone || '')}</a></span></li>
            <li style="display:flex;gap:.8rem;align-items:flex-start">${icon('phone')}
              <span><b>هاتف</b><br><a href="tel:${esc(s.phone || '')}" style="color:var(--accent)">${esc(s.phone || '')}</a></span></li>
            <li style="display:flex;gap:.8rem;align-items:flex-start">${icon('mail')}
              <span><b>بريد إلكتروني</b><br><a href="mailto:${esc(s.email || '')}" style="color:var(--accent)">${esc(s.email || '')}</a></span></li>
            <li style="display:flex;gap:.8rem;align-items:flex-start">${icon('instagram')}
              <span><b>إنستجرام</b><br><a href="${esc(s.instagram || '#')}" target="_blank" rel="noopener" style="color:var(--accent)">@monas.store</a></span></li>
          </ul>
        </div>
      </div>
    </section>`;

  main.querySelector('#contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('c-name').value.trim();
    const phone = document.getElementById('c-phone').value.trim();
    const msg = document.getElementById('c-msg').value.trim();
    const text = `مرحباً Mona's Store 👋\nالاسم: ${name}\nالموبايل: ${phone}\n\n${msg}`;
    window.open(`${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    toast('تم فتح واتساب برسالتك', 'success');
  });
}

/* ---------------- صفحات ثابتة ---------------- */
const PAGES = {
  shipping: {
    title: 'الشحن والتوصيل',
    blocks: [
      ['مناطق الشحن', 'نشحن لكل محافظات مصر الـ27 عبر شركات شحن معتمدة، ويمكن التوصيل داخل القاهرة الكبرى خلال يوم إلى يومين عمل.'],
      ['رسوم الشحن', 'القاهرة الكبرى 50 جنيه • الإسكندرية 60 جنيه • الدلتا والقناة 65 جنيه • الصعيد 80 جنيه • المناطق النائية 110 جنيه. الشحن مجاني للطلبات فوق 1500 جنيه.'],
      ['مواعيد التجهيز', 'الطلبات الجاهزة تُشحن خلال 24 ساعة. القطع الهاند ميد التي تُصنع حسب الطلب تحتاج من 2 إلى 5 أيام عمل قبل الشحن.'],
      ['تتبع الطلب', 'بعد شحن الطلب يصلك رقم البوليصة على واتساب، ويمكنك متابعة الحالة من صفحة تتبع الطلب بكود الطلب ورقم الموبايل.'],
    ],
  },
  returns: {
    title: 'الاستبدال والاسترجاع',
    blocks: [
      ['مدة الاستبدال', 'يمكنك استبدال أي قطعة خلال 14 يوماً من تاريخ الاستلام بشرط أن تكون بحالتها الأصلية وفي علبتها.'],
      ['حالات الاسترجاع', 'نسترجع القطعة كاملة القيمة في حال وصولها تالفة أو مختلفة عن الوصف، ونتحمل نحن مصاريف الشحن في هذه الحالة.'],
      ['استثناءات', 'القطع المصنوعة خصيصاً حسب الطلب (الحروف والنقش) لا تقبل الاسترجاع إلا في حالة وجود عيب في التصنيع.'],
      ['كيفية الطلب', 'تواصلي معنا عبر واتساب خلال المدة المحددة مع كود الطلب وصورة للقطعة، وسنرتب استلامها من عندك.'],
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية',
    blocks: [
      ['البيانات التي نجمعها', 'نجمع الاسم ورقم الموبايل والعنوان والبريد الإلكتروني (اختياري) لغرض تنفيذ الطلب وتوصيله فقط.'],
      ['بيانات الدفع', 'لا نستقبل ولا نخزّن بيانات بطاقتك على الإطلاق. عملية الدفع تتم بالكامل على صفحة Stripe المشفّرة، ونستلم منها فقط تأكيد نجاح الدفع.'],
      ['مشاركة البيانات', 'نشارك عنوانك ورقم موبايلك مع شركة الشحن فقط لتوصيل الطلب، ولا نبيع بياناتك لأي جهة.'],
      ['حقوقك', 'يمكنك طلب حذف بياناتك من سجلاتنا في أي وقت بمراسلتنا، ما لم تكن مطلوبة لإتمام طلب قائم.'],
    ],
  },
  terms: {
    title: 'الشروط والأحكام',
    blocks: [
      ['الأسعار', 'كل الأسعار المعروضة بالجنيه المصري وشاملة الضرائب المطبقة، وقد تتغير دون إشعار مسبق مع احترام سعر الطلبات المؤكدة.'],
      ['توافر المنتجات', 'في حال نفاد قطعة بعد تأكيد الطلب، نتواصل معك لاختيار بديل أو استرداد قيمتها كاملة.'],
      ['الطلبات', 'يعتبر الطلب مؤكداً بعد إتمام الدفع أو تأكيد الطلب هاتفياً في حالة الدفع عند الاستلام.'],
      ['الملكية الفكرية', 'كل التصميمات والصور والشعار ملك لـ Mona\'s Store ولا يجوز استخدامها دون إذن.'],
    ],
  },
};

export async function infoPage(main, { params }) {
  const key = params[0];
  const page = PAGES[key];
  if (!page) return notFoundPage(main);

  main.innerHTML = `
    <section class="section container" style="max-width:820px">
      <span class="eyebrow">Mona's Store</span>
      <h1>${esc(page.title)}</h1>
      ${page.blocks.map(([h, body]) => `
        <div class="panel reveal" style="margin-top:1rem">
          <h3>${esc(h)}</h3>
          <p style="color:var(--text-soft);margin:0">${esc(body)}</p>
        </div>`).join('')}
      <div style="margin-top:1.6rem"><a href="/contact" class="btn btn--ghost" data-link>عندك سؤال؟ تواصلي معنا</a></div>
    </section>`;
  observeReveals(main);
}

export async function notFoundPage(main) {
  main.innerHTML = `
    <section class="section container">
      <div class="empty-state">
        ${icon('search')}
        <h1 style="font-size:3rem;margin-bottom:0">404</h1>
        <h3>الصفحة غير موجودة</h3>
        <p>ربما تغيّر الرابط أو حُذفت الصفحة.</p>
        <div style="margin-top:1.2rem;display:flex;gap:.6rem;justify-content:center;flex-wrap:wrap">
          <a href="/" class="btn btn--gold" data-link>الصفحة الرئيسية</a>
          <a href="/shop" class="btn btn--ghost" data-link>تصفحي المنتجات</a>
        </div>
      </div>
    </section>`;
}
