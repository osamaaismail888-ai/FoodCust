'use strict';

/**
 * الشحن داخل مصر — الأسعار بالجنيه المصري ومدة التوصيل بأيام العمل.
 * الشحن مجاني تلقائياً فوق FREE_SHIPPING_THRESHOLD.
 */

const FREE_SHIPPING_THRESHOLD = 1500;

/** المحافظات مقسّمة إلى مناطق شحن */
const zones = {
  cairo: { name: 'القاهرة الكبرى', fee: 50, days: '1 – 2' },
  delta: { name: 'الدلتا والقناة', fee: 65, days: '2 – 3' },
  alex: { name: 'الإسكندرية والساحل', fee: 60, days: '2 – 3' },
  upper: { name: 'الصعيد', fee: 80, days: '3 – 5' },
  remote: { name: 'المناطق النائية', fee: 110, days: '4 – 7' },
};

const governorates = [
  { code: 'cairo', name: 'القاهرة', zone: 'cairo' },
  { code: 'giza', name: 'الجيزة', zone: 'cairo' },
  { code: 'qalyubia', name: 'القليوبية', zone: 'cairo' },
  { code: 'alexandria', name: 'الإسكندرية', zone: 'alex' },
  { code: 'matrouh', name: 'مطروح', zone: 'remote' },
  { code: 'beheira', name: 'البحيرة', zone: 'delta' },
  { code: 'kafr-elsheikh', name: 'كفر الشيخ', zone: 'delta' },
  { code: 'gharbia', name: 'الغربية', zone: 'delta' },
  { code: 'monufia', name: 'المنوفية', zone: 'delta' },
  { code: 'dakahlia', name: 'الدقهلية', zone: 'delta' },
  { code: 'damietta', name: 'دمياط', zone: 'delta' },
  { code: 'sharqia', name: 'الشرقية', zone: 'delta' },
  { code: 'ismailia', name: 'الإسماعيلية', zone: 'delta' },
  { code: 'port-said', name: 'بورسعيد', zone: 'delta' },
  { code: 'suez', name: 'السويس', zone: 'delta' },
  { code: 'fayoum', name: 'الفيوم', zone: 'upper' },
  { code: 'beni-suef', name: 'بني سويف', zone: 'upper' },
  { code: 'minya', name: 'المنيا', zone: 'upper' },
  { code: 'assiut', name: 'أسيوط', zone: 'upper' },
  { code: 'sohag', name: 'سوهاج', zone: 'upper' },
  { code: 'qena', name: 'قنا', zone: 'upper' },
  { code: 'luxor', name: 'الأقصر', zone: 'upper' },
  { code: 'aswan', name: 'أسوان', zone: 'upper' },
  { code: 'red-sea', name: 'البحر الأحمر', zone: 'remote' },
  { code: 'new-valley', name: 'الوادي الجديد', zone: 'remote' },
  { code: 'north-sinai', name: 'شمال سيناء', zone: 'remote' },
  { code: 'south-sinai', name: 'جنوب سيناء', zone: 'remote' },
];

/**
 * رسوم الشحن لمحافظة معينة.
 * @param {string} governorateCode
 * @param {number} subtotal إجمالي المنتجات بعد الخصم (جنيه)
 * @returns {{fee:number, zone:string, zoneName:string, days:string, free:boolean, baseFee:number}}
 */
function quote(governorateCode, subtotal = 0) {
  const gov = governorates.find((g) => g.code === governorateCode);
  const zoneKey = gov ? gov.zone : 'cairo';
  const zone = zones[zoneKey];
  const free = subtotal >= FREE_SHIPPING_THRESHOLD;
  return {
    zone: zoneKey,
    zoneName: zone.name,
    days: zone.days,
    baseFee: zone.fee,
    fee: free ? 0 : zone.fee,
    free,
  };
}

/** رسوم إضافية للدفع عند الاستلام */
const COD_FEE = 20;

module.exports = { zones, governorates, quote, FREE_SHIPPING_THRESHOLD, COD_FEE };
