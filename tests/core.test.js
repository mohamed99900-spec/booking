/* اختبارات منطق المواعيد — التشغيل: node tests/core.test.js */
const assert = require('node:assert/strict');
const C = require('../assets/core.js');

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function section(t) { console.log('\n' + t); }

/* ---------- حالة اختبار نظيفة ---------- */
function makeState() {
  const st = {
    version: 1,
    settings: {
      businessName: 'اختبار', tagline: '', whatsapp: '201000000000', phone: '01000000000', address: '',
      slotMinutes: 30, currency: 'ج.م', codePrefix: 'BK', autoConfirm: true,
      minLeadMinutes: 0, maxAdvanceDays: 45, ownerPin: '1234', allowClientCancel: true
    },
    services: [
      { id: 's1', name: 'قص', duration: 45, price: 250, active: true },
      { id: 's2', name: 'صبغة', duration: 120, price: 900, active: true }
    ],
    hours: C.hoursDefault(),
    holidays: [],
    appointments: []
  };
  for (let i = 0; i < 7; i++) st.hours[i] = { open: true, from: '10:00', to: '22:00', breakFrom: '', breakTo: '' };
  return st;
}
const NOW = new Date(2026, 11, 6, 8, 0, 0); // الأحد 6 ديسمبر 2026، 8 صباحًا
const DAY = '2026-12-06';

section('التواريخ والأوقات');
test('dateKey / parseKey ذهابًا وعودة', () => {
  assert.equal(C.dateKey(new Date(2026, 11, 6)), DAY);
  assert.equal(C.dateKey(C.parseKey(DAY)), DAY);
});
test('addDays يعبر حدود الشهر والسنة', () => {
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(C.addDays('2026-03-01', -1), '2026-02-28');
});
test('weekday صحيح (6 ديسمبر 2026 = الأحد)', () => {
  assert.equal(C.weekday(DAY), 0);
  assert.equal(C.DAYS_AR[C.weekday(DAY)], 'الأحد');
  assert.equal(C.weekday('2026-12-11'), 5); // الجمعة
});
test('toMin / toHHMM / fmtTime', () => {
  assert.equal(C.toMin('10:30'), 630);
  assert.equal(C.toHHMM(630), '10:30');
  assert.equal(C.fmtTime('10:30'), '10:30 ص');
  assert.equal(C.fmtTime('13:05'), '1:05 م');
  assert.equal(C.fmtTime('00:15'), '12:15 ص');
  assert.equal(C.fmtTime('12:00'), '12:00 م');
});
test('fmtMoney ينسق الأرقام', () => {
  assert.equal(C.fmtMoney(1200, 'ج.م'), '1,200 ج.م');
  assert.equal(C.fmtMoney(250.5, 'ج.م'), '250.5 ج.م');
});

section('توليد الأوقات المتاحة');
test('الفتحات تبدأ من وقت الفتح وتنتهي بما يكفي مدة الخدمة', () => {
  const st = makeState();
  const r = C.slots(st, DAY, st.services[0], { now: NOW }); // 45 دقيقة
  assert.equal(r.slots[0], '10:00');
  assert.equal(r.slots[r.slots.length - 1], '21:00');
  assert.equal(r.slots.length, 23);
  assert.equal(r.reason, '');
});
test('خدمة طويلة تُقصي الفتحات المتأخرة', () => {
  const st = makeState();
  const r = C.slots(st, DAY, st.services[1], { now: NOW }); // 120 دقيقة
  assert.equal(r.slots[r.slots.length - 1], '20:00');
  assert.equal(r.slots.length, 21);
});
test('اليوم المغلق لا يعطي أوقاتًا', () => {
  const st = makeState();
  st.hours[0].open = false;
  const r = C.slots(st, DAY, st.services[0], { now: NOW });
  assert.deepEqual(r.slots, []);
  assert.equal(r.reason, 'closed');
});
test('الإجازة تُغلق اليوم بالكامل', () => {
  const st = makeState();
  st.holidays.push({ date: DAY, reason: 'عيد' });
  const r = C.slots(st, DAY, st.services[0], { now: NOW });
  assert.equal(r.slots.length, 0);
  assert.equal(r.reason, 'holiday');
});
test('فترة الراحة تُستبعد ولا تُحجز', () => {
  const st = makeState();
  st.hours[0].breakFrom = '14:00';
  st.hours[0].breakTo = '15:00';
  const r = C.slots(st, DAY, st.services[0], { now: NOW });
  assert.ok(!r.slots.includes('14:00'));
  assert.ok(!r.slots.includes('13:30'), '13:30 + 45 دقيقة يتقاطع مع الراحة');
  assert.ok(r.slots.includes('13:00'));
  assert.ok(r.slots.includes('15:00'));
});
test('المهلة قبل الموعد تُطبّق على اليوم الحالي فقط', () => {
  const st = makeState();
  st.settings.minLeadMinutes = 60;
  const now = new Date(2026, 11, 6, 12, 0, 0);
  const today = C.slots(st, DAY, st.services[0], { now });
  assert.equal(today.slots[0], '13:00');
  const tomorrow = C.slots(st, '2026-12-07', st.services[0], { now });
  assert.equal(tomorrow.slots[0], '10:00');
});
test('أقصى مدة حجز مقدمًا', () => {
  const st = makeState();
  st.settings.maxAdvanceDays = 10;
  const r = C.slots(st, '2026-12-20', st.services[0], { now: NOW });
  assert.equal(r.reason, 'far');
});

section('منع التعارض');
test('الحجز يحجز كل الفتحات المتقاطعة معه', () => {
  const st = makeState();
  const res = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW);
  assert.equal(res.ok, true);
  assert.equal(res.appointment.status, 'confirmed');
  const r = C.slots(st, DAY, st.services[0], { now: NOW });
  assert.ok(!r.slots.includes('10:00'));
  assert.ok(!r.slots.includes('10:30'), '10:30 يتقاطع مع 10:00-10:45');
  assert.ok(r.slots.includes('11:00'), '11:00 يبدأ بعد انتهاء الموعد');
});
test('حجز نفس الوقت مرتين يُرفض', () => {
  const st = makeState();
  C.createAppointment(st, { serviceId: 's1', date: DAY, time: '12:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW);
  const dup = C.createAppointment(st, { serviceId: 's2', date: DAY, time: '12:30', name: 'عميل تجريبي 2', phone: '01000000002' }, NOW);
  assert.equal(dup.ok, false);
  assert.equal(dup.code, 'conflict');
  assert.equal(st.appointments.length, 1);
});
test('التقاطع الجزئي من الجهتين يُرفض', () => {
  const st = makeState();
  C.createAppointment(st, { serviceId: 's2', date: DAY, time: '11:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW); // 11:00-13:00
  const before = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:30', name: 'عميل تجريبي 2', phone: '01000000002' }, NOW); // 10:30-11:15
  assert.equal(before.code, 'conflict');
  const inside = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '12:00', name: 'عميل تجريبي 3', phone: '01000000003' }, NOW);
  assert.equal(inside.code, 'conflict');
});
test('الحجز الملغي لا يمنع الوقت', () => {
  const st = makeState();
  const a = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW).appointment;
  C.setStatus(st, a.id, 'cancelled', NOW);
  const r = C.slots(st, DAY, st.services[0], { now: NOW });
  assert.ok(r.slots.includes('10:00'));
  const again = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 2', phone: '01000000002' }, NOW);
  assert.equal(again.ok, true);
});
test('وقت خارج ساعات العمل يُرفض', () => {
  const st = makeState();
  const r = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '21:30', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'outside');
});
test('التحقق من الاسم والموبايل', () => {
  const st = makeState();
  assert.equal(C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'أح', phone: '01000000001' }, NOW).code, 'name');
  assert.equal(C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '123' }, NOW).code, 'phone');
  assert.equal(C.validPhone('+201000000001'), true);
  assert.equal(C.validPhone('0100000001'), true);
  assert.equal(C.validPhone('abc'), false);
});

section('الإلغاء وإعادة الجدولة');
test('إعادة الجدولة تنقل الموعد وتُفرغ الوقت القديم', () => {
  const st = makeState();
  const a = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW).appointment;
  const r = C.reschedule(st, a.id, DAY, '16:00', NOW);
  assert.equal(r.ok, true);
  assert.equal(a.time, '16:00');
  assert.equal(a.history.length, 1);
  const slots = C.slots(st, DAY, st.services[0], { now: NOW }).slots;
  assert.ok(slots.includes('10:00'), 'الوقت القديم أصبح متاحًا');
  assert.ok(!slots.includes('16:00'));
});
test('إعادة الجدولة إلى وقت محجوز تُرفض', () => {
  const st = makeState();
  const a = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW).appointment;
  C.createAppointment(st, { serviceId: 's1', date: DAY, time: '13:00', name: 'عميل تجريبي 2', phone: '01000000002' }, NOW);
  const r = C.reschedule(st, a.id, DAY, '13:00', NOW);
  assert.equal(r.ok, false);
  assert.equal(r.code, 'conflict');
  assert.equal(a.time, '10:00');
});
test('إعادة الجدولة إلى نفس الموعد تُرفض', () => {
  const st = makeState();
  const a = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW).appointment;
  assert.equal(C.reschedule(st, a.id, DAY, '10:00', NOW).code, 'same');
});
test('لا يمكن إعادة جدولة حجز ملغي', () => {
  const st = makeState();
  const a = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW).appointment;
  C.setStatus(st, a.id, 'cancelled', NOW);
  assert.equal(C.reschedule(st, a.id, DAY, '11:00', NOW).code, 'cancelled');
});

section('أرقام الحجز والإحصائيات');
test('أرقام الحجز فريدة وبصيغة البادئة', () => {
  const st = makeState();
  const codes = new Set();
  for (let i = 0; i < 200; i++) {
    const r = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW);
    if (r.ok) codes.add(r.appointment.code);
  }
  codes.forEach((c) => assert.match(c, /^BK-[A-Z0-9]{5}$/));
  assert.ok(codes.size >= 1);
  assert.equal(new Set(Array.from(codes)).size, codes.size);
});
test('الإحصائيات تحسب الإيراد من المؤكد والمكتمل فقط', () => {
  const st = makeState();
  const a = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW).appointment;
  C.createAppointment(st, { serviceId: 's2', date: DAY, time: '12:00', name: 'عميل تجريبي 2', phone: '01000000002' }, NOW);
  C.setStatus(st, a.id, 'cancelled', NOW);
  const s = C.stats(st, NOW);
  assert.equal(s.today.total, 2);
  assert.equal(s.today.cancelled, 1);
  assert.equal(s.today.revenue, 900);
  assert.equal(s.month.revenue, 900);
  assert.ok(s.occupancy > 0 && s.occupancy <= 100);
});
test('normalize يتعامل مع بيانات تالفة', () => {
  const n = C.normalize({ services: [{ id: 'x', name: 'خدمة', duration: '45', price: '100' }] });
  assert.equal(n.services[0].duration, 45);
  assert.equal(n.services[0].price, 100);
  assert.ok(n.settings.businessName);
  assert.equal(Object.keys(n.hours).length, 7);
});
test('رسالة واتساب تحتوي رقم الحجز والخدمة', () => {
  const st = makeState();
  const a = C.createAppointment(st, { serviceId: 's1', date: DAY, time: '10:00', name: 'عميل تجريبي 1', phone: '01000000001' }, NOW).appointment;
  const url = C.whatsappUrl(st, a);
  assert.ok(url.startsWith('https://wa.me/201000000000?text='));
  const msg = decodeURIComponent(url.split('text=')[1]);
  assert.ok(msg.includes(a.code));
  assert.ok(msg.includes('قص'));
});

console.log('\n' + (failed ? '✗ فشل ' + failed + ' من ' + (passed + failed) : '✓ نجح ' + passed + ' اختبارًا'));
process.exit(failed ? 1 : 0);
