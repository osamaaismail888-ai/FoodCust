'use strict';

/**
 * محدِّد بسيط لعدد الطلبات في الذاكرة — يكفي لمتجر على خادم واحد.
 * لتشغيل عدة نسخ استخدمي مخزناً مشتركاً (Redis) بدلاً منه.
 */
function rateLimit({ windowMs = 5 * 60 * 1000, max = 30, message = 'محاولات كثيرة، انتظري قليلاً ثم أعيدي المحاولة.' } = {}) {
  const hits = new Map();

  // تنظيف دوري للمفاتيح المنتهية
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs);
  if (timer.unref) timer.unref();

  return function limiter(req, res, next) {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    if (entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return res.status(429).json({ error: message });
    }
    next();
  };
}

module.exports = { rateLimit };
