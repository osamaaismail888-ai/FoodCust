#!/usr/bin/env node
'use strict';

/**
 * يبني نسخة معاينة من المتجر في ملف HTML واحد قائم بذاته:
 *   node demo/build.js  →  demo/dist/monas-store-preview.html
 *
 * تُستخدم لمشاركة التصميم والتجربة بلا سيرفر (الدفع بالبطاقة معطّل فيها).
 * النسخة الحقيقية هي `npm start` مع مفاتيح Stripe.
 */

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(__dirname, 'dist');
const OUT_FILE = path.join(OUT_DIR, 'monas-store-preview.html');

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

(async () => {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1) اللوجو كـ data URI (بحجم مناسب للصفحة الواحدة)
  const logo = fs.readFileSync(path.join(ROOT, 'public/img/logo.jpg'));
  const logoUri = `data:image/jpeg;base64,${logo.toString('base64')}`;
  const faviconUri = `data:image/svg+xml;base64,${Buffer.from(read('public/img/favicon.svg')).toString('base64')}`;

  // 2) تجميع كل السكربتات في ملف واحد
  const bundle = await esbuild.build({
    entryPoints: [path.join(__dirname, 'entry.js')],
    bundle: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
    minify: true,
    legalComments: 'none',
    loader: { '.svg': 'text' },
    define: { process: '{"env":{}}' },
  });
  let js = bundle.outputFiles[0].text;

  // 3) الأنماط + جسم الصفحة من index.html
  const css = read('public/css/styles.css');
  const html = read('public/index.html');
  let body = html.slice(html.indexOf('<body>') + 6, html.lastIndexOf('</body>'));
  body = body.replace(/<script type="module"[^>]*><\/script>/g, '');

  // 4) استبدال مسارات الملفات بمحتواها المضمّن
  const inline = (s) => s.split('/img/logo.jpg').join(logoUri).split('/img/favicon.svg').join(faviconUri);
  body = inline(body);
  js = inline(js);

  const banner = `
  <noscript>
    <div class="demo-banner demo-banner--warn">
      ⚠️ هذه الصفحة تحتاج تشغيل JavaScript.
      <span>لو فتحتِ الملف داخل تطبيق (واتساب / البريد)، اضغطي «فتح في المتصفح» أو احفظي الملف
      ثم افتحيه بـ Safari أو Chrome.</span>
    </div>
  </noscript>
  <div class="demo-banner">
    ✨ <b>نسخة معاينة</b> — الدفع بالبطاقة يعمل بعد النشر بمفاتيح Stripe.
    <span>جرّبي «الدفع عند الاستلام» • لوحة الإدارة بالتوكن <code>demo</code></span>
  </div>`;

  // charset و viewport ضروريان عند فتح الملف مباشرة من الجهاز (بلا سيرفر يرسل ترويسات)
  const page = `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Mona's Store</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;800&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&display=swap" rel="stylesheet">
<style>
${css}

/* شريط المعاينة */
.demo-banner {
  background: var(--gold-800); color: var(--gold-100); text-align: center;
  padding: .5rem 1rem; font-size: .82rem; line-height: 1.55;
}
@media (max-width: 560px) {
  .demo-banner { padding: .4rem .7rem; font-size: .74rem; line-height: 1.5; }
}
.demo-banner b { color: #fff; }
.demo-banner span { display: block; font-size: .78rem; opacity: .85; }
.demo-banner code {
  background: rgba(255,255,255,.15); padding: .05rem .4rem; border-radius: 5px; font-weight: 700;
}
.demo-banner--warn { background: #B4342C; color: #fff; }
</style>
<script>
  try {
    var saved = localStorage.getItem('ms-theme');
    var prefers = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = saved || prefers;
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
  } catch (e) {}
</script>
${banner}
${body}
<script>${js}</script>
`;

  fs.writeFileSync(OUT_FILE, page);
  const kb = (fs.statSync(OUT_FILE).size / 1024).toFixed(0);
  console.log(`✅ ${path.relative(ROOT, OUT_FILE)} — ${kb} KB`);
})();
