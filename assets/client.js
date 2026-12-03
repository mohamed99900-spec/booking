/* ============================================================
   client.js — صفحة العميل: الخدمة ← التقويم ← البيانات ← التأكيد
   ============================================================ */
(function () {
  'use strict';
  var C = window.BookingCore, BK = window.BK;

  function ui() {
    if (!BK.ui.client) {
      BK.ui.client = {
        serviceId: '', date: '', time: '', month: C.dateKey(new Date()).slice(0, 7),
        form: { name: '', phone: '', note: '' }, errors: {}, done: null
      };
    }
    return BK.ui.client;
  }
  BK.ui = BK.ui || {};

  var PERIODS = [
    { key: 'morning', label: 'صباحًا', icon: 'sun', from: 0, to: 720 },
    { key: 'afternoon', label: 'ظهرًا', icon: 'sun', from: 720, to: 1020 },
    { key: 'evening', label: 'مساءً', icon: 'moon', from: 1020, to: 1440 }
  ];

  function activeServices() {
    return BK.state.services.filter(function (s) { return s.active !== false; });
  }
  function currentService() {
    var u = ui();
    return C.serviceById(BK.state, u.serviceId) || null;
  }
  function nearestSlot() {
    var st = BK.state, now = new Date();
    var svc = currentService() || activeServices()[0];
    if (!svc) return null;
    for (var i = 0; i < 8; i++) {
      var key = C.addDays(C.dateKey(now), i);
      var r = C.slots(st, key, svc, { now: now });
      if (r.slots.length) return { date: key, time: r.slots[0], service: svc };
    }
    return null;
  }

  /* ---------------- الهيرو ---------------- */
  function heroHTML() {
    var st = BK.state, s = st.settings, now = new Date();
    var today = C.dateKey(now);
    var day = C.dayHours(st, today);
    var hol = C.holidayFor(st, today);
    var near = nearestSlot();
    var todayOpen = day && !hol;
    var status = hol ? 'إجازة اليوم' : (todayOpen ? 'مفتوح الآن' : 'مغلق اليوم');
    return '<section class="hero"><div class="wrap"><div class="hero-grid">' +
      '<div>' +
        '<span class="eyebrow"><span class="dot"></span>نسخة تجريبية للعرض</span>' +
        '<h1>احجز موعدك في <span class="gold-text">ثوانٍ</span>،<br>بدون انتظار وبدون مكالمات.</h1>' +
        '<p class="lead">جرّب تجربة الحجز كاملة: اختر الخدمة والوقت المناسب، وشاهد رقم الحجز ورسالة التأكيد. في هذه النسخة التجريبية البيانات وهمية ومحفوظة على جهازك فقط، والأوقات محسوبة من ساعات العمل ومدة كل خدمة.</p>' +
        '<div class="hero-chips">' +
          '<span class="chip-soft">' + BK.icon('checkCircle') + 'رقم حجز يظهر فورًا (تجريبي)</span>' +
          '<span class="chip-soft">' + BK.icon('whatsapp') + 'رسالة واتساب جاهزة (تجريبي)</span>' +
          '<span class="chip-soft">' + BK.icon('clock') + 'منع التعارض داخل الجهاز (تجريبي)</span>' +
        '</div>' +
      '</div>' +
      '<aside class="hero-card">' +
        '<div class="hc-label">' + C.fmtDateLong(today) + '</div>' +
        '<div class="hc-title">' + BK.esc(s.businessName) + '</div>' +
        '<div class="hc-row"><span>الحالة</span><span style="color:' + (todayOpen ? 'var(--ok)' : 'var(--muted)') + '">' + status + '</span></div>' +
        '<div class="hc-row"><span>ساعات العمل</span><span>' + (day ? C.fmtTime(C.toHHMM(day.from)) + ' — ' + C.fmtTime(C.toHHMM(day.to)) : 'مغلق') + '</span></div>' +
        '<div class="hc-row"><span>أقرب موعد متاح</span><span>' + (near ? C.fmtDateShort(near.date) + ' · ' + C.fmtTime(near.time) : 'قريبًا') + '</span></div>' +
        '<div class="hc-row"><span>العنوان</span><span>' + BK.esc(s.address || '—') + '</span></div>' +
      '</aside>' +
    '</div></div></section>';
  }

  /* ---------------- الخطوات ---------------- */
  function stepsHTML() {
    var u = ui();
    var step = u.done ? 3 : (u.time && u.date ? 3 : (u.serviceId ? 2 : 1));
    function cls(n) { return n < step ? 'step done' : (n === step ? 'step active' : 'step'); }
    return '<div class="steps">' +
      '<div class="' + cls(1) + '"><span class="num">' + (step > 1 ? '✓' : '1') + '</span>الخدمة</div>' +
      '<span class="step-line"></span>' +
      '<div class="' + cls(2) + '"><span class="num">' + (step > 2 ? '✓' : '2') + '</span>الموعد</div>' +
      '<span class="step-line"></span>' +
      '<div class="' + cls(3) + '"><span class="num">3</span>بياناتك</div>' +
    '</div>';
  }

  /* ---------------- الخدمات ---------------- */
  function servicesHTML() {
    var u = ui(), st = BK.state;
    var list = activeServices();
    if (!list.length) {
      return '<div class="card card-pad"><div class="empty-state">' + BK.icon('alert') +
        '<p>لا توجد خدمات متاحة حاليًا</p><div class="small">يرجى التواصل معنا هاتفيًا</div></div></div>';
    }
    return '<div class="card card-pad" id="step-service">' +
      '<div class="card-head"><span class="section-title"><span class="bar"></span>اختر الخدمة</span><span class="hint" style="margin-inline-start:auto">' + list.length + ' خدمات</span></div>' +
      '<div class="services-grid">' + list.map(function (s) {
        var on = s.id === u.serviceId;
        return '<button type="button" class="service-card' + (on ? ' selected' : '') + '" data-service="' + BK.esc(s.id) + '" aria-pressed="' + on + '">' +
          '<span class="sc-check">' + BK.icon('check') + '</span>' +
          '<span class="sc-top"><span class="sc-icon">' + BK.icon(s.icon || 'sparkle') + '</span><span class="sc-name">' + BK.esc(s.name) + '</span></span>' +
          '<span class="sc-desc">' + BK.esc(s.desc || '') + '</span>' +
          '<span class="sc-meta"><span class="sc-price">' + C.fmtMoney(s.price, st.settings.currency) + '</span>' +
          '<span class="sc-dur">' + BK.icon('clock') + s.duration + ' دقيقة</span></span>' +
        '</button>';
      }).join('') + '</div></div>';
  }

  /* ---------------- الموعد ---------------- */
  function whenHTML() {
    var u = ui(), st = BK.state, now = new Date();
    var svc = currentService();
    var cal = BK.calendarHTML({ serviceId: u.serviceId, month: u.month, selected: u.date, now: now });
    var slotsBox;
    if (!svc) {
      slotsBox = '<div class="empty-state">' + BK.icon('calendar') + '<p>اختر الخدمة أولًا لعرض الأوقات المتاحة</p></div>';
    } else if (!u.date) {
      slotsBox = '<div class="empty-state">' + BK.icon('calendar') + '<p>اختر يومًا من التقويم</p><div class="small">الأوقات تُحسب حسب مدة الخدمة (' + svc.duration + ' دقيقة)</div></div>';
    } else {
      var r = C.slots(st, u.date, svc, { now: now });
      var hol = C.holidayFor(st, u.date);
      if (!r.slots.length) {
        var msg = r.reason === 'closed' ? 'النشاط مغلق في هذا اليوم' :
          r.reason === 'holiday' ? 'إجازة: ' + (hol ? hol.reason || 'إجازة رسمية' : 'إجازة رسمية') :
          r.reason === 'past' ? 'هذا اليوم مضى' : 'كل الأوقات محجوزة في هذا اليوم';
        slotsBox = '<div class="empty-state">' + BK.icon('alert') + '<p>' + BK.esc(msg) + '</p><div class="small">جرّب يومًا آخر من التقويم</div></div>';
      } else {
        slotsBox = PERIODS.map(function (p) {
          var list = r.slots.filter(function (t) { return C.toMin(t) >= p.from && C.toMin(t) < p.to; });
          if (!list.length) return '';
          return '<div class="slot-period"><h4>' + BK.icon(p.icon) + p.label + '</h4><div class="slots">' +
            list.map(function (t) {
              return '<button type="button" class="slot' + (t === u.time ? ' selected' : '') + '" data-slot="' + t + '" aria-pressed="' + (t === u.time) + '">' + C.fmtTime(t) + '</button>';
            }).join('') + '</div></div>';
        }).join('');
      }
    }
    var dayInfo = '';
    if (u.date) {
      var dh = C.dayHours(st, u.date);
      dayInfo = '<div class="row small muted" style="margin-bottom:10px;gap:8px;flex-wrap:wrap">' +
        '<span class="row" style="gap:5px">' + BK.icon('calendar') + C.fmtDateLong(u.date) + '</span>' +
        (dh ? '<span class="row" style="gap:5px">' + BK.icon('clock') + 'من ' + C.fmtTime(C.toHHMM(dh.from)) + ' إلى ' + C.fmtTime(C.toHHMM(dh.to)) + '</span>' : '') +
      '</div>';
    }
    return '<div class="card card-pad" id="step-when" style="margin-top:16px">' +
      '<div class="card-head"><span class="section-title"><span class="bar"></span>اختر الموعد</span></div>' +
      '<div class="when-grid">' +
        '<div>' + cal + '</div>' +
        '<div class="slots-wrap">' + dayInfo + slotsBox + '</div>' +
      '</div></div>';
  }

  /* ---------------- البيانات ---------------- */
  function detailsHTML() {
    var u = ui(), f = u.form, e = u.errors || {};
    function invalid(k) { return e[k] ? ' invalid' : ''; }
    return '<div class="card card-pad" id="step-details" style="margin-top:16px">' +
      '<div class="card-head"><span class="section-title"><span class="bar"></span>بياناتك</span><span class="hint" style="margin-inline-start:auto">لن تُستخدم إلا لتأكيد الموعد</span></div>' +
      '<form id="booking-form" novalidate>' +
        '<div class="grid-2">' +
          '<div class="field' + invalid('name') + '"><label for="f-name">الاسم بالكامل <span class="req">*</span></label>' +
            '<input class="input" id="f-name" name="name" autocomplete="name" placeholder="اكتب اسمك بالكامل" value="' + BK.esc(f.name) + '" required>' +
            '<div class="err">' + BK.esc(e.name || '') + '</div></div>' +
          '<div class="field' + invalid('phone') + '"><label for="f-phone">رقم الموبايل <span class="req">*</span></label>' +
            '<input class="input" id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" value="' + BK.esc(f.phone) + '" required>' +
            '<div class="err">' + BK.esc(e.phone || '') + '</div></div>' +
        '</div>' +
        '<div class="field' + invalid('note') + '"><label for="f-note">ملاحظة (اختياري)</label>' +
          '<textarea class="textarea" id="f-note" name="note" placeholder="أي تفاصيل تحب أن نعرفها قبل موعدك">' + BK.esc(f.note) + '</textarea>' +
          '<div class="err">' + BK.esc(e.note || '') + '</div></div>' +
        '<div class="row between" style="gap:12px;flex-wrap:wrap">' +
          '<span class="tiny muted">' + BK.icon('lock') + ' بياناتك محفوظة على جهازك فقط</span>' +
          '<button type="submit" class="btn btn-gold btn-lg" id="submit-booking">تأكيد الحجز ' + BK.icon('arrowLeft') + '</button>' +
        '</div>' +
      '</form></div>';
  }

  /* ---------------- الملخص ---------------- */
  function summaryHTML() {
    var u = ui(), st = BK.state, svc = currentService();
    var ready = svc && u.date && u.time;
    var end = ready ? C.toHHMM(C.toMin(u.time) + svc.duration) : '';
    return '<aside class="summary"><div class="card summary-inner">' +
      '<div class="section-title"><span class="bar"></span>ملخص الحجز</div>' +
      '<div class="sum-line"><span class="k">الخدمة</span><span class="v">' + (svc ? BK.esc(svc.name) : '<span class="muted">لم تُحدد</span>') + '</span></div>' +
      '<div class="sum-line"><span class="k">المدة</span><span class="v">' + (svc ? svc.duration + ' دقيقة' : '—') + '</span></div>' +
      '<div class="sum-line"><span class="k">التاريخ</span><span class="v">' + (u.date ? C.fmtDateLong(u.date) : '<span class="muted">لم يُحدد</span>') + '</span></div>' +
      '<div class="sum-line"><span class="k">الوقت</span><span class="v">' + (u.time ? C.fmtTime(u.time) + (end ? ' — ' + C.fmtTime(end) : '') : '<span class="muted">لم يُحدد</span>') + '</span></div>' +
      '<div class="sum-total"><span class="k">الإجمالي</span><span class="v">' + (svc ? C.fmtMoney(svc.price, st.settings.currency) : '—') + '</span></div>' +
      '<button class="btn btn-gold btn-block btn-lg" id="go-submit"' + (ready ? '' : ' disabled') + '>' + (ready ? 'متابعة الحجز' : 'أكمل اختياراتك') + '</button>' +
      '<div class="sum-note">نسخة تجريبية: الحجز يُحفظ على جهازك ويظهر في لوحة المالك على نفس الجهاز فقط.<br>لا يوجد موعد حقيقي.</div>' +
    '</div></aside>';
  }

  /* ---------------- شاشة التأكيد ---------------- */
  function doneHTML() {
    var u = ui(), st = BK.state, a = u.done;
    var cancelled = a.status === 'cancelled';
    return '<div class="wrap"><div class="confirm-wrap">' +
      '<div class="card confirm-card">' +
        (cancelled
          ? '<div class="success-mark" style="background:rgba(231,114,108,.12);border-color:rgba(231,114,108,.35)"><span style="color:var(--danger)">' + BK.icon('x') + '</span></div>' +
            '<h2>تم إلغاء الحجز</h2><p class="sub">يمكنك حجز موعد جديد في أي وقت.</p>'
          : '<div class="success-mark">' + BK.icon('checkCircle') + '</div>' +
            '<h2>' + (a.status === 'pending' ? 'تم استلام طلب حجزك' : 'تم إنشاء الحجز التجريبي') + '</h2>' +
            '<p class="sub">' + (a.status === 'pending' ? 'نسخة تجريبية: الطلب وهمي ومحفوظ على جهازك فقط.' : 'نسخة تجريبية: هذا رقم حجز وهمي ولا يوجد موعد حقيقي.') + '</p>') +
        '<div class="code-box"><span class="code">' + BK.esc(a.code) + '</span>' +
          '<button type="button" id="copy-code" aria-label="نسخ رقم الحجز">' + BK.icon('copy') + '</button></div>' +
        '<div class="demo-note">' + BK.icon('alert') + '<span><b>نسخة تجريبية (Demo):</b> رقم الحجز ده وهمي، والبيانات محفوظة على جهازك فقط. الحجز هنا ليس حجزًا حقيقيًا ولا يصل لأي مكان.</span></div>' +
        '<div class="receipt">' +
          '<div class="sum-line"><span class="k">الخدمة</span><span class="v">' + BK.esc(a.serviceName) + '</span></div>' +
          '<div class="sum-line"><span class="k">التاريخ</span><span class="v">' + C.fmtDateLong(a.date) + '</span></div>' +
          '<div class="sum-line"><span class="k">الوقت</span><span class="v">' + C.fmtTime(a.time) + ' — ' + C.fmtTime(C.toHHMM(C.toMin(a.time) + a.duration)) + '</span></div>' +
          '<div class="sum-line"><span class="k">الاسم</span><span class="v">' + BK.esc(a.name) + '</span></div>' +
          '<div class="sum-line"><span class="k">الموبايل</span><span class="v" dir="ltr">' + BK.esc(a.phone) + '</span></div>' +
          '<div class="sum-line"><span class="k">السعر</span><span class="v" style="color:var(--gold-2)">' + C.fmtMoney(a.price, st.settings.currency) + '</span></div>' +
          '<div class="sum-line"><span class="k">الحالة</span><span class="v"><span class="badge ' + a.status + '"><i></i>' + C.STATUS_AR[a.status] + '</span></span></div>' +
        '</div>' +
        '<div class="confirm-actions">' +
          (cancelled ? '' :
            '<a class="btn btn-wa btn-lg btn-block" href="' + BK.esc(C.whatsappUrl(st, a)) + '" target="_blank" rel="noopener">' + BK.icon('whatsapp') + 'إرسال التأكيد على واتساب</a>' +
            '<a class="btn btn-ghost" href="tel:' + BK.esc(String(st.settings.phone || '').replace(/\s/g, '')) + '">' + BK.icon('phone') + 'اتصل بنا</a>') +
          '<button class="btn btn-gold btn-block" id="new-booking">حجز موعد آخر</button>' +
          (cancelled || st.settings.allowClientCancel === false ? '' : '<button class="btn btn-ghost btn-sm" id="client-cancel" style="color:var(--muted)">إلغاء هذا الحجز</button>') +
        '</div>' +
      '</div>' +
      '<p class="tiny muted center" style="margin-top:14px">احتفظ برقم الحجز <b>' + BK.esc(a.code) + '</b> للرجوع إليه عند الحاجة.</p>' +
    '</div></div>';
  }

  /* ---------------- الأحداث ---------------- */
  function bind() {
    var u = ui();
    BK.$$('[data-service]').forEach(function (el) {
      el.addEventListener('click', function () {
        var id = el.getAttribute('data-service');
        u.serviceId = id;
        u.errors = {};
        if (u.date && u.time) {
          var svc = C.serviceById(BK.state, id);
          var r = C.slots(BK.state, u.date, svc, { now: new Date() });
          if (r.slots.indexOf(u.time) === -1) u.time = '';
        }
        render();
        var t = document.getElementById('step-when');
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    BK.$$('[data-month]').forEach(function (el) {
      el.addEventListener('click', function () { u.month = el.getAttribute('data-month'); render(); });
    });
    BK.$$('[data-date]').forEach(function (el) {
      el.addEventListener('click', function () {
        u.date = el.getAttribute('data-date');
        u.time = '';
        render();
        var t = document.querySelector('.slots-wrap');
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
    BK.$$('[data-slot]').forEach(function (el) {
      el.addEventListener('click', function () { u.time = el.getAttribute('data-slot'); render(); });
    });
    var form = document.getElementById('booking-form');
    if (form) {
      form.addEventListener('input', function (e) {
        var n = e.target.name;
        if (n) { u.form[n] = e.target.value; if (u.errors[n]) { u.errors[n] = ''; e.target.closest('.field').classList.remove('invalid'); } }
      });
      form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    }
    var go = document.getElementById('go-submit');
    if (go) go.addEventListener('click', function () {
      if (!u.serviceId) return scrollToEl('step-service');
      if (!u.date || !u.time) return scrollToEl('step-when');
      var f = document.getElementById('booking-form');
      if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(submit, 250);
    });
    var copy = document.getElementById('copy-code');
    if (copy) copy.addEventListener('click', function () {
      copyText(u.done.code).then(function () { BK.toast('تم نسخ رقم الحجز', 'ok'); });
    });
    var nb = document.getElementById('new-booking');
    if (nb) nb.addEventListener('click', function () {
      BK.ui.client = null; ui(); render();
      window.scrollTo({ top: 0 });
    });
    var cc = document.getElementById('client-cancel');
    if (cc) cc.addEventListener('click', function () {
      BK.confirm({
        title: 'إلغاء الحجز؟', danger: true, okText: 'نعم، ألغِ الحجز', cancelText: 'تراجع',
        body: 'سيتم إلغاء الموعد <b>' + C.fmtDateLong(u.done.date) + '</b> الساعة <b>' + C.fmtTime(u.done.time) + '</b> وإتاحته للآخرين.'
      }).then(function (ok) {
        if (!ok) return;
        var r = C.setStatus(BK.state, u.done.id, 'cancelled');
        if (r.ok) { BK.save(); u.done = r.appointment; render(); BK.toast('تم إلغاء الحجز', 'ok'); }
      });
    });
  }
  function scrollToEl(id) {
    var el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(function () { fallbackCopy(t); });
    fallbackCopy(t); return Promise.resolve();
  }
  function fallbackCopy(t) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }

  /* ---------------- الإرسال ---------------- */
  function submit() {
    var u = ui(), f = u.form;
    var payload = {
      serviceId: u.serviceId, date: u.date, time: u.time,
      name: f.name, phone: f.phone, note: f.note, source: 'client'
    };
    u.errors = {};
    var res = C.createAppointment(BK.state, payload, new Date());
    if (!res.ok) {
      u.errors[res.code === 'phone' ? 'phone' : res.code === 'name' ? 'name' : 'note'] = res.message;
      BK.toast(res.message, 'err');
      if (res.code === 'conflict' || res.code === 'closed' || res.code === 'past' || res.code === 'outside' || res.code === 'break' || res.code === 'far') u.time = '';
      render();
      if (res.code === 'conflict') scrollToEl('step-when');
      return;
    }
    BK.save();
    u.done = res.appointment;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    BK.toast('تم إنشاء حجز تجريبي — ' + res.appointment.code, 'ok');
  }

  /* ---------------- العرض ---------------- */
  function render() {
    var app = document.getElementById('app');
    var u = ui();
    if (u.done) {
      app.innerHTML = BK.demoBarHTML() + BK.topbarHTML() + '<main>' + doneHTML() + '</main>' + BK.footHTML();
      bind();
      return;
    }
    app.innerHTML = BK.demoBarHTML() + BK.topbarHTML() +
      '<main>' + heroHTML() + '<div class="wrap">' + stepsHTML() +
        '<div class="booking-grid"><div>' + servicesHTML() + whenHTML() + detailsHTML() + '</div>' + summaryHTML() + '</div>' +
      '</div></main>' + BK.footHTML();
    bind();
  }

  BK.views.client = function () { render(); };
  BK.ui = BK.ui || {};
})();
