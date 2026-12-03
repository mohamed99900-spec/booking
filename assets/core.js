/* ============================================================
   Booking Core — منطق المواعيد النقي (بدون DOM)
   يعمل في المتصفح (window.BookingCore) وفي Node (module.exports)
   ============================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BookingCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var BLOCKING = ['pending', 'confirmed', 'completed'];
  var STATUS_AR = {
    pending: 'بانتظار التأكيد',
    confirmed: 'مؤكد',
    completed: 'مكتمل',
    cancelled: 'ملغي',
    noshow: 'لم يحضر'
  };

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- التواريخ (كل التواريخ محلية بصيغة YYYY-MM-DD) ---------- */
  function dateKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(key) {
    var p = String(key).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 0, 0, 0, 0);
  }
  function addDays(key, n) {
    var d = parseKey(key);
    d.setDate(d.getDate() + n);
    return dateKey(d);
  }
  function weekday(key) { return parseKey(key).getDay(); }
  function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 86400000); }
  function fmtDateLong(key) {
    var d = parseKey(key);
    return DAYS_AR[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS_AR[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtDateShort(key) {
    var d = parseKey(key);
    return d.getDate() + ' ' + MONTHS_AR[d.getMonth()];
  }

  /* ---------- الأوقات ---------- */
  function toMin(hhmm) {
    if (hhmm == null || hhmm === '') return null;
    var p = String(hhmm).split(':');
    return Number(p[0]) * 60 + Number(p[1] || 0);
  }
  function toHHMM(min) {
    min = Math.round(min);
    var h = Math.floor(min / 60) % 24, m = min % 60;
    return pad(h) + ':' + pad(m);
  }
  function fmtTime(hhmm) {
    var m = toMin(hhmm);
    var h = Math.floor(m / 60), mi = m % 60;
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + pad(mi) + ' ' + suffix;
  }
  function fmtRange(from, duration) {
    return fmtTime(from) + ' — ' + fmtTime(toHHMM(toMin(from) + duration));
  }
  function overlaps(s1, e1, s2, e2) { return s1 < e2 && s2 < e1; }

  /* ---------- المال ---------- */
  function fmtMoney(n, cur) {
    n = Number(n) || 0;
    var s = (Math.round(n * 100) / 100).toString();
    if (s.indexOf('.') > -1) s = s.replace(/0+$/, '').replace(/\.$/, '');
    var parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.') + ' ' + (cur || 'ج.م');
  }

  /* ---------- ساعات العمل ---------- */
  function dayHours(state, key) {
    var wd = weekday(key);
    var w = (state.hours && state.hours[wd]) || { open: false, from: '10:00', to: '22:00' };
    if (!w.open) return null;
    var from = toMin(w.from), to = toMin(w.to);
    if (from == null || to == null || to <= from) return null;
    var bf = toMin(w.breakFrom), bt = toMin(w.breakTo);
    var hasBreak = bf != null && bt != null && bt > bf && bf > from && bt < to;
    return { from: from, to: to, breakFrom: hasBreak ? bf : null, breakTo: hasBreak ? bt : null };
  }
  function holidayFor(state, key) {
    var list = state.holidays || [];
    for (var i = 0; i < list.length; i++) if (list[i].date === key) return list[i];
    return null;
  }

  /* ---------- المواعيد ---------- */
  function blocks(status) { return BLOCKING.indexOf(status) > -1; }
  function apptEnd(a) { return toMin(a.time) + Number(a.duration || 0); }
  function busyList(state, key, excludeId) {
    return (state.appointments || []).filter(function (a) {
      return a.date === key && a.id !== excludeId && blocks(a.status);
    });
  }
  function apptsForDay(state, key) {
    return (state.appointments || [])
      .filter(function (a) { return a.date === key; })
      .sort(function (a, b) { return toMin(a.time) - toMin(b.time); });
  }

  /* ---------- حساب الأوقات المتاحة ---------- */
  function slots(state, key, service, opts) {
    opts = opts || {};
    var now = opts.now || new Date();
    var res = { slots: [], reason: '', day: null, total: 0 };
    var day = dayHours(state, key);
    if (!day) { res.reason = 'closed'; return res; }
    var hol = holidayFor(state, key);
    if (hol) { res.reason = 'holiday'; res.holiday = hol; return res; }
    if (!service) { res.reason = 'noservice'; return res; }

    var dur = Number(service.duration) || 30;
    var step = Number(state.settings.slotMinutes) || 30;
    var lead = Number(state.settings.minLeadMinutes) || 0;
    var maxAdv = Number(state.settings.maxAdvanceDays) || 60;
    var diff = daysBetween(dateKey(now), key);
    if (diff > maxAdv) { res.reason = 'far'; return res; }
    if (diff < 0) { res.reason = 'past'; return res; }

    var busy = busyList(state, key, opts.excludeId);
    var nowMin = now.getHours() * 60 + now.getMinutes();
    var isToday = key === dateKey(now);

    for (var t = day.from; t + dur <= day.to; t += step) {
      res.total++;
      var e = t + dur;
      if (day.breakFrom != null && overlaps(t, e, day.breakFrom, day.breakTo)) continue;
      var clash = false;
      for (var i = 0; i < busy.length; i++) {
        var b = busy[i];
        if (overlaps(t, e, toMin(b.time), apptEnd(b))) { clash = true; break; }
      }
      if (clash) continue;
      if (isToday && t < nowMin + lead) continue;
      res.slots.push(toHHMM(t));
    }
    res.day = day;
    if (!res.slots.length) res.reason = 'full';
    return res;
  }

  /* ---------- التحقق قبل الحفظ (منع التعارض نهائيًا) ---------- */
  function validate(state, payload, opts) {
    opts = opts || {};
    var now = opts.now || new Date();
    var svc = serviceById(state, payload.serviceId);
    if (!svc) return { ok: false, code: 'noservice', message: 'الخدمة غير متاحة' };
    var key = payload.date, time = payload.time;
    if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return { ok: false, code: 'date', message: 'التاريخ غير صحيح' };
    if (!time || !/^\d{2}:\d{2}$/.test(time)) return { ok: false, code: 'time', message: 'الوقت غير صحيح' };
    var r = slots(state, key, svc, { now: now, excludeId: opts.excludeId });
    if (r.reason === 'closed') return { ok: false, code: 'closed', message: 'النشاط مغلق في هذا اليوم' };
    if (r.reason === 'holiday') return { ok: false, code: 'holiday', message: 'هذا اليوم إجازة رسمية' };
    if (r.reason === 'past') return { ok: false, code: 'past', message: 'هذا التاريخ مضى' };
    if (r.reason === 'far') return { ok: false, code: 'far', message: 'الحجز متاح حتى ' + (state.settings.maxAdvanceDays || 60) + ' يومًا مقدمًا فقط' };
    if (r.slots.indexOf(time) === -1) {
      var day = r.day;
      var t = toMin(time), e = t + Number(svc.duration);
      if (!day || t < day.from || e > day.to) return { ok: false, code: 'outside', message: 'هذا الوقت خارج ساعات العمل' };
      if (day.breakFrom != null && overlaps(t, e, day.breakFrom, day.breakTo)) return { ok: false, code: 'break', message: 'هذا الوقت داخل فترة الراحة' };
      return { ok: false, code: 'conflict', message: 'هذا الوقت لم يعد متاحًا، اختر وقتًا آخر' };
    }
    return { ok: true, code: 'ok', service: svc, start: toMin(time), end: toMin(time) + Number(svc.duration) };
  }

  /* ---------- عمليات الحجز ---------- */
  function serviceById(state, id) {
    var list = state.services || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function uid(prefix) {
    return (prefix || '') + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
  }
  function nextCode(state) {
    var used = {};
    (state.appointments || []).forEach(function (a) { used[a.code] = 1; });
    var alphabet = 'ACDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (var attempt = 0; attempt < 500; attempt++) {
      var c = '';
      for (var i = 0; i < 5; i++) c += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
      var code = (state.settings.codePrefix || 'BK') + '-' + c;
      if (!used[code]) return code;
    }
    return (state.settings.codePrefix || 'BK') + '-' + Date.now().toString(36).toUpperCase().slice(-5);
  }
  function cleanPhone(p) {
    return String(p || '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  }
  function validPhone(p) {
    var c = cleanPhone(p).replace(/^\+/, '');
    return /^\d{8,15}$/.test(c);
  }

  function createAppointment(state, payload, now) {
    now = now || new Date();
    if (!payload.name || String(payload.name).trim().length < 3) return { ok: false, code: 'name', message: 'اكتب الاسم بالكامل (3 أحرف على الأقل)' };
    if (!validPhone(payload.phone)) return { ok: false, code: 'phone', message: 'رقم الموبايل غير صحيح' };
    var v = validate(state, payload, { now: now });
    if (!v.ok) return v;
    var auto = state.settings.autoConfirm !== false;
    var appt = {
      id: uid('a_'),
      code: nextCode(state),
      serviceId: v.service.id,
      serviceName: v.service.name,
      duration: Number(v.service.duration),
      price: Number(v.service.price),
      date: payload.date,
      time: payload.time,
      name: String(payload.name).trim(),
      phone: cleanPhone(payload.phone),
      note: String(payload.note || '').trim(),
      status: auto ? 'confirmed' : 'pending',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      source: payload.source || 'client'
    };
    state.appointments.push(appt);
    return { ok: true, appointment: appt };
  }

  function findAppt(state, id) {
    var list = state.appointments || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function reschedule(state, id, date, time, now) {
    now = now || new Date();
    var a = findAppt(state, id);
    if (!a) return { ok: false, code: 'notfound', message: 'الحجز غير موجود' };
    if (a.status === 'cancelled') return { ok: false, code: 'cancelled', message: 'لا يمكن تعديل حجز ملغي' };
    var svc = { id: a.serviceId, duration: a.duration, name: a.serviceName };
    var v = validate(state, { serviceId: a.serviceId, date: date, time: time }, { now: now, excludeId: a.id });
    if (!v.ok) return v;
    if (a.date === date && a.time === time) return { ok: false, code: 'same', message: 'هذا هو نفس الموعد الحالي' };
    a.history = a.history || [];
    a.history.push({ date: a.date, time: a.time, at: now.toISOString(), by: 'owner' });
    a.date = date; a.time = time;
    a.updatedAt = now.toISOString();
    return { ok: true, appointment: a, service: svc };
  }

  function setStatus(state, id, status, now) {
    var a = findAppt(state, id);
    if (!a) return { ok: false, message: 'الحجز غير موجود' };
    if (['pending', 'confirmed', 'completed', 'cancelled', 'noshow'].indexOf(status) === -1) return { ok: false, message: 'حالة غير معروفة' };
    a.status = status;
    a.updatedAt = (now || new Date()).toISOString();
    return { ok: true, appointment: a };
  }

  /* ---------- الإحصائيات ---------- */
  function stats(state, now) {
    now = now || new Date();
    var today = dateKey(now);
    var weekEnd = addDays(today, 6);
    var monthStart = today.slice(0, 8) + '01';
    var all = state.appointments || [];
    var out = {
      today: { total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0, revenue: 0 },
      week: { total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0, revenue: 0 },
      month: { total: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0, revenue: 0 },
      upcoming: 0, statuses: {}, topServices: [], last14: [], occupancy: 0, cancelRate: 0
    };
    function bump(bucket, a) {
      bucket.total++;
      if (bucket[a.status] != null) bucket[a.status]++;
      if (a.status === 'confirmed' || a.status === 'completed') bucket.revenue += Number(a.price) || 0;
    }
    all.forEach(function (a) {
      if (a.date === today) bump(out.today, a);
      if (a.date >= today && a.date <= weekEnd) bump(out.week, a);
      if (a.date >= monthStart && a.date <= today.slice(0, 8) + '31') bump(out.month, a);
      if (a.date >= today && blocks(a.status)) out.upcoming++;
      out.statuses[a.status] = (out.statuses[a.status] || 0) + 1;
    });
    var bySvc = {};
    all.forEach(function (a) {
      if (a.status === 'cancelled') return;
      var k = a.serviceId;
      bySvc[k] = bySvc[k] || { id: k, name: a.serviceName, count: 0, revenue: 0 };
      bySvc[k].count++;
      bySvc[k].revenue += Number(a.price) || 0;
    });
    out.topServices = Object.keys(bySvc).map(function (k) { return bySvc[k]; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 6);

    for (var i = 13; i >= 0; i--) {
      var k = addDays(today, -i);
      var n = all.filter(function (a) { return a.date === k && a.status !== 'cancelled'; }).length;
      out.last14.push({ date: k, count: n });
    }

    // الإشغال: الدقائق المحجوزة ÷ الدقائق المتاحة خلال الشهر حتى اليوم
    var bookedMin = 0, openMin = 0;
    var cursor = monthStart;
    while (cursor <= today) {
      var day = dayHours(state, cursor);
      if (day && !holidayFor(state, cursor)) {
        openMin += (day.to - day.from) - (day.breakFrom != null ? day.breakTo - day.breakFrom : 0);
        all.forEach(function (a) {
          if (a.date === cursor && blocks(a.status)) bookedMin += Number(a.duration) || 0;
        });
      }
      cursor = addDays(cursor, 1);
    }
    out.occupancy = openMin ? Math.min(100, Math.round(bookedMin / openMin * 100)) : 0;
    var monthTotal = out.month.total;
    out.cancelRate = monthTotal ? Math.round(out.month.cancelled / monthTotal * 100) : 0;
    return out;
  }

  /* ---------- البيانات الافتراضية ---------- */
  function hoursDefault() {
    var h = {};
    for (var i = 0; i < 7; i++) h[i] = { open: i !== 5, from: '10:00', to: '22:00', breakFrom: '', breakTo: '' };
    h[5] = { open: false, from: '14:00', to: '22:00', breakFrom: '', breakTo: '' };
    return h;
  }

  function seed(state, now) {
    now = now || new Date();
    var today = dateKey(now);
    var S = state.services;
    function mk(dayOffset, time, svcIdx, name, phone, status, note) {
      var s = S[svcIdx];
      var a = {
        id: uid('a_'), code: nextCode(state), serviceId: s.id, serviceName: s.name,
        duration: s.duration, price: s.price, date: addDays(today, dayOffset), time: time,
        name: name, phone: phone, note: note || '', status: status,
        createdAt: now.toISOString(), updatedAt: now.toISOString(), source: 'seed'
      };
      state.appointments.push(a);
    }
    mk(0, '11:00', 0, 'عميل تجريبي 1', '01000000001', 'confirmed', 'ملاحظة تجريبية');
    mk(0, '13:00', 2, 'عميل تجريبي 2', '01000000002', 'pending', '');
    mk(0, '17:30', 1, 'عميل تجريبي 3', '01000000003', 'confirmed', 'مثال لملاحظة');
    mk(1, '12:00', 3, 'عميل تجريبي 4', '01000000004', 'confirmed', '');
    mk(1, '15:00', 0, 'عميل تجريبي 5', '01000000005', 'pending', '');
    mk(2, '11:30', 4, 'عميل تجريبي 6', '01000000006', 'confirmed', '');
    mk(-1, '16:00', 2, 'عميل تجريبي 7', '01000000007', 'completed', '');
    mk(-2, '12:30', 1, 'عميل تجريبي 8', '01000000008', 'completed', '');
    mk(-3, '18:00', 0, 'عميل تجريبي 9', '01000000009', 'cancelled', 'طلب تجريبي');
    return state;
  }

  function defaultState(now) {
    var state = {
      version: 1,
      settings: {
        businessName: 'لمسة ذهبية',
        tagline: 'صالون عناية وتجميل',
        whatsapp: '201000000000',
        phone: '01000000000',
        address: 'عنوان تجريبي، القاهرة',
        slotMinutes: 30,
        currency: 'ج.م',
        codePrefix: 'BK',
        autoConfirm: true,
        minLeadMinutes: 60,
        maxAdvanceDays: 45,
        ownerPin: '1234',
        allowClientCancel: true
      },
      services: [
        { id: 's1', name: 'قص وتصفيف', duration: 45, price: 250, desc: 'قص وتصفيف احترافي مع غسيل وتجفيف', active: true, icon: 'scissors' },
        { id: 's2', name: 'صبغة شعر', duration: 120, price: 900, desc: 'صبغة كاملة بأجود الألوان العالمية', active: true, icon: 'palette' },
        { id: 's3', name: 'مكياج سهرة', duration: 90, price: 700, desc: 'مكياج احترافي يبرز ملامحك', active: true, icon: 'sparkle' },
        { id: 's4', name: 'عناية بالبشرة', duration: 60, price: 450, desc: 'تنظيف وترطيب وتوهج فوري', active: true, icon: 'leaf' },
        { id: 's5', name: 'مانيكير وبديكير', duration: 40, price: 200, desc: 'عناية كاملة بالأيدي والأظافر', active: true, icon: 'hand' }
      ],
      hours: hoursDefault(),
      holidays: [],
      appointments: []
    };
    return seed(state, now);
  }

  /* ---------- تصدير/استيراد ---------- */
  function normalize(raw) {
    var def = defaultState(new Date());
    if (!raw || typeof raw !== 'object') return def;
    var s = raw;
    s.version = 1;
    s.settings = Object.assign({}, def.settings, s.settings || {});
    s.settings.slotMinutes = Math.max(5, Number(s.settings.slotMinutes) || 30);
    s.services = Array.isArray(s.services) ? s.services : def.services;
    s.services.forEach(function (x) {
      x.duration = Math.max(5, Number(x.duration) || 30);
      x.price = Math.max(0, Number(x.price) || 0);
      x.active = x.active !== false;
    });
    s.hours = s.hours && typeof s.hours === 'object' ? s.hours : def.hours;
    for (var i = 0; i < 7; i++) if (!s.hours[i]) s.hours[i] = def.hours[i];
    s.holidays = Array.isArray(s.holidays) ? s.holidays : [];
    s.appointments = Array.isArray(s.appointments) ? s.appointments : [];
    s.appointments.forEach(function (a) {
      a.duration = Number(a.duration) || 30;
      a.price = Number(a.price) || 0;
      if (!STATUS_AR[a.status]) a.status = 'pending';
    });
    return s;
  }

  function whatsappMessage(state, appt) {
    var lines = [];
    lines.push('مرحبًا ' + state.settings.businessName + ' 👋');
    lines.push('أؤكد حجز موعدي:');
    lines.push('• رقم الحجز: ' + appt.code);
    lines.push('• الخدمة: ' + appt.serviceName);
    lines.push('• التاريخ: ' + fmtDateLong(appt.date));
    lines.push('• الوقت: ' + fmtTime(appt.time) + ' (' + appt.duration + ' دقيقة)');
    if (appt.price) lines.push('• السعر: ' + fmtMoney(appt.price, state.settings.currency));
    lines.push('• الاسم: ' + appt.name);
    return lines.join('\n');
  }
  function whatsappUrl(state, appt) {
    var num = String(state.settings.whatsapp || '').replace(/\D/g, '');
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(whatsappMessage(state, appt));
  }

  return {
    DAYS_AR: DAYS_AR, MONTHS_AR: MONTHS_AR, STATUS_AR: STATUS_AR, BLOCKING: BLOCKING,
    pad: pad, dateKey: dateKey, parseKey: parseKey, addDays: addDays, weekday: weekday,
    daysBetween: daysBetween, fmtDateLong: fmtDateLong, fmtDateShort: fmtDateShort,
    toMin: toMin, toHHMM: toHHMM, fmtTime: fmtTime, fmtRange: fmtRange, overlaps: overlaps,
    fmtMoney: fmtMoney, dayHours: dayHours, holidayFor: holidayFor, blocks: blocks,
    apptEnd: apptEnd, busyList: busyList, apptsForDay: apptsForDay, slots: slots,
    validate: validate, serviceById: serviceById, nextCode: nextCode, cleanPhone: cleanPhone,
    validPhone: validPhone, createAppointment: createAppointment, findAppt: findAppt,
    reschedule: reschedule, setStatus: setStatus, stats: stats, defaultState: defaultState,
    normalize: normalize, hoursDefault: hoursDefault, whatsappMessage: whatsappMessage,
    whatsappUrl: whatsappUrl, uid: uid
  };
});
