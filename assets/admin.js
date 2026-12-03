/* ============================================================
   admin.js — لوحة المالك: الهيكل، النظرة العامة، المواعيد
   ============================================================ */
(function () {
  'use strict';
  var C = window.BookingCore, BK = window.BK;
  var A = BK.admin = BK.admin || { sections: {} };

  function ui() {
    if (!BK.ui.admin) BK.ui.admin = { tab: 'overview', day: C.dateKey(new Date()), view: 'day', filter: 'all' };
    return BK.ui.admin;
  }
  A.ui = ui;

  var TABS = [
    { id: 'overview', label: 'النظرة العامة', icon: 'home' },
    { id: 'appointments', label: 'المواعيد', icon: 'calendar' },
    { id: 'services', label: 'الخدمات', icon: 'scissors' },
    { id: 'hours', label: 'ساعات العمل', icon: 'clock' },
    { id: 'stats', label: 'الإحصائيات', icon: 'chart' },
    { id: 'settings', label: 'الإعدادات', icon: 'settings' }
  ];

  /* ---------------- شاشة الدخول ---------------- */
  function gateHTML() {
    var def = BK.state.settings.ownerPin === '1234';
    return '<div class="screen-dash"><div class="pin-screen"><div class="card pin-card">' +
      '<div class="lock">' + BK.icon('lock') + '</div>' +
      '<h2>لوحة المالك</h2>' +
      '<p>أدخل رمز الدخول لإدارة المواعيد</p>' +
      '<form id="pin-form"><input class="pin-input" id="pin-input" type="password" inputmode="numeric" maxlength="8" autocomplete="current-password" placeholder="••••" aria-label="رمز الدخول">' +
      '<div class="err" id="pin-err"></div>' +
      '<button class="btn btn-gold btn-block btn-lg" type="submit" style="margin-top:12px">دخول</button></form>' +
      (def ? '<div class="tiny muted" style="margin-top:12px">الرمز الافتراضي <b>1234</b> — يمكنك تغييره من الإعدادات</div>' : '') +
      '<a class="back" href="#/">← رجوع لصفحة الحجز</a>' +
    '</div></div></div>';
  }
  function bindGate() {
    var form = document.getElementById('pin-form');
    if (!form) return;
    var input = document.getElementById('pin-input');
    input.focus();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (input.value === String(BK.state.settings.ownerPin)) {
        BK.setOwner(true);
        A.render();
      } else {
        document.getElementById('pin-err').textContent = 'الرمز غير صحيح، حاول مرة أخرى';
        input.value = ''; input.focus();
      }
    });
  }

  /* ---------------- الهيكل ---------------- */
  function shellHTML(tab, inner) {
    var st = BK.state;
    var pending = st.appointments.filter(function (a) { return a.status === 'pending' && a.date >= C.dateKey(new Date()); }).length;
    return '<div class="screen-dash"><div class="dash">' +
      '<nav class="side">' +
        '<div class="side-brand"><span class="brand-mark">' + BK.esc((st.settings.businessName || 'ح').trim().charAt(0)) + '</span>' +
          '<span><span class="t">' + BK.esc(st.settings.businessName) + '</span><span class="s">لوحة المالك · تجريبي</span></span></div>' +
        TABS.map(function (t) {
          return '<a class="side-link' + (t.id === tab ? ' active' : '') + '" href="#/admin/' + t.id + '">' + BK.icon(t.icon) + t.label +
            (t.id === 'appointments' && pending ? '<span class="cnt">' + pending + '</span>' : '') + '</a>';
        }).join('') +
        '<div class="side-foot">' +
          '<a class="side-link" href="#/">' + BK.icon('arrowRight') + 'صفحة الحجز</a>' +
          '<button class="side-link" id="logout">' + BK.icon('logout') + 'خروج</button>' +
        '</div>' +
      '</nav>' +
      '<div class="dash-main">' + inner + '</div>' +
    '</div></div>';
  }

  /* ---------------- صف الموعد ---------------- */
  A.apptRow = function (a, opts) {
    opts = opts || {};
    var st = BK.state;
    var acts = [];
    if (a.status === 'pending') acts.push('<button class="icon-btn ok" data-act="confirm" data-id="' + a.id + '" title="تأكيد" aria-label="تأكيد">' + BK.icon('check') + '</button>');
    if (a.status === 'confirmed') acts.push('<button class="icon-btn ok" data-act="complete" data-id="' + a.id + '" title="تم الحضور" aria-label="تم الحضور">' + BK.icon('checkCircle') + '</button>');
    if (a.status !== 'cancelled' && a.status !== 'completed') acts.push('<button class="icon-btn" data-act="reschedule" data-id="' + a.id + '" title="إعادة جدولة" aria-label="إعادة جدولة">' + BK.icon('calendar') + '</button>');
    acts.push('<a class="icon-btn wa" href="' + BK.esc(C.whatsappUrl(st, a)) + '" target="_blank" rel="noopener" title="واتساب" aria-label="واتساب">' + BK.icon('whatsapp') + '</a>');
    acts.push('<a class="icon-btn" href="tel:' + BK.esc(a.phone) + '" title="اتصال" aria-label="اتصال">' + BK.icon('phone') + '</a>');
    if (a.status !== 'cancelled' && a.status !== 'completed') acts.push('<button class="icon-btn danger" data-act="cancel" data-id="' + a.id + '" title="إلغاء" aria-label="إلغاء">' + BK.icon('x') + '</button>');
    return '<article class="appt ' + a.status + '">' +
      '<div class="t">' + C.fmtTime(a.time) + '<small>' + a.duration + ' دقيقة</small></div>' +
      '<div class="who">' +
        '<div class="n">' + BK.esc(a.name) + '<span class="badge ' + a.status + '"><i></i>' + C.STATUS_AR[a.status] + '</span>' +
          (opts.showDate ? '<span class="tiny muted">' + C.fmtDateShort(a.date) + '</span>' : '') + '</div>' +
        '<div class="m"><span>' + BK.icon('sparkle') + BK.esc(a.serviceName) + '</span>' +
          '<span dir="ltr">' + BK.icon('phone') + BK.esc(a.phone) + '</span>' +
          '<span>' + BK.icon('list') + BK.esc(a.code) + '</span>' +
          (a.price ? '<span>' + BK.icon('star') + C.fmtMoney(a.price, st.settings.currency) + '</span>' : '') + '</div>' +
        (a.note ? '<div class="note">"' + BK.esc(a.note) + '"</div>' : '') +
      '</div>' +
      '<div class="acts">' + acts.join('') + '</div>' +
    '</article>';
  };

  A.bindApptActions = function (root) {
    (root || document).querySelectorAll('[data-act][data-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id'), act = btn.getAttribute('data-act');
        var a = C.findAppt(BK.state, id);
        if (!a) return;
        if (act === 'confirm') return A.changeStatus(id, 'confirmed', 'تم تأكيد الموعد');
        if (act === 'complete') return A.changeStatus(id, 'completed', 'تم تسجيل الحضور');
        if (act === 'cancel') {
          return BK.confirm({
            title: 'إلغاء الموعد؟', danger: true, okText: 'إلغاء الموعد', cancelText: 'تراجع',
            body: 'سيتم إلغاء موعد <b>' + BK.esc(a.name) + '</b> — ' + C.fmtDateLong(a.date) + ' الساعة ' + C.fmtTime(a.time) + '، وسيتاح الوقت للآخرين.'
          }).then(function (ok) { if (ok) A.changeStatus(id, 'cancelled', 'تم إلغاء الموعد'); });
        }
        if (act === 'reschedule') return A.openReschedule(id);
      });
    });
  };

  A.changeStatus = function (id, status, msg) {
    var r = C.setStatus(BK.state, id, status, new Date());
    if (!r.ok) return BK.toast(r.message, 'err');
    BK.save(); A.render();
    if (msg) BK.toast(msg, 'ok');
  };

  /* ---------------- إعادة الجدولة ---------------- */
  A.openReschedule = function (id) {
    var a = C.findAppt(BK.state, id);
    if (!a) return;
    var pick = { date: a.date, time: a.time, month: a.date.slice(0, 7) };
    var close = BK.modal({
      title: 'إعادة جدولة الموعد',
      sub: a.name + ' — ' + a.serviceName + ' (' + a.duration + ' دقيقة)',
      body: '<div id="rs-body"></div>',
      actions: [
        { label: 'رجوع', cls: 'btn-ghost' },
        { label: 'حفظ الموعد الجديد', cls: 'btn-gold', icon: 'check', onClick: function () { save(); return false; } }
      ]
    });
    function save() {
      var res = C.reschedule(BK.state, id, pick.date, pick.time, new Date());
      if (!res.ok) return BK.toast(res.message, 'err');
      BK.save(); BK.closeModal(); A.render(); BK.toast('تم نقل الموعد إلى ' + C.fmtDateShort(pick.date) + ' ' + C.fmtTime(pick.time), 'ok');
    }
    function paint() {
      var svc = { id: a.serviceId, duration: a.duration, name: a.serviceName };
      var r = C.slots(BK.state, pick.date, svc, { now: new Date(), excludeId: a.id });
      var host = document.getElementById('rs-body');
      if (!host) return;
      host.innerHTML =
        '<div class="row small muted" style="margin-bottom:10px;gap:6px">' + BK.icon('calendar') +
          'الحالي: ' + C.fmtDateLong(a.date) + ' · ' + C.fmtTime(a.time) + '</div>' +
        BK.calendarHTML({ serviceId: a.serviceId, month: pick.month, selected: pick.date, excludeId: a.id }) +
        '<div style="margin-top:14px">' +
          '<div class="section-title"><span class="bar"></span>الأوقات المتاحة في ' + C.fmtDateShort(pick.date) + '</div>' +
          (r.slots.length
            ? '<div class="slots">' + r.slots.map(function (t) {
                return '<button type="button" class="slot' + (t === pick.time ? ' selected' : '') + '" data-rs-slot="' + t + '">' + C.fmtTime(t) + '</button>';
              }).join('') + '</div>'
            : '<div class="empty-state" style="padding:16px">' + BK.icon('alert') + '<p>' +
              (r.reason === 'closed' ? 'النشاط مغلق في هذا اليوم' : r.reason === 'holiday' ? 'هذا اليوم إجازة' : 'لا توجد أوقات متاحة') + '</p></div>') +
        '</div>';
      host.querySelectorAll('[data-month]').forEach(function (el) {
        el.addEventListener('click', function () { pick.month = el.getAttribute('data-month'); paint(); });
      });
      host.querySelectorAll('[data-date]').forEach(function (el) {
        el.addEventListener('click', function () { pick.date = el.getAttribute('data-date'); pick.time = ''; paint(); });
      });
      host.querySelectorAll('[data-rs-slot]').forEach(function (el) {
        el.addEventListener('click', function () { pick.time = el.getAttribute('data-rs-slot'); paint(); });
      });
    }
    paint();
    return close;
  };

  /* ---------------- النظرة العامة ---------------- */
  A.sections.overview = function () {
    var st = BK.state, now = new Date(), today = C.dateKey(now);
    var s = C.stats(st, now);
    var todays = C.apptsForDay(st, today).filter(function (a) { return a.status !== 'cancelled'; });
    var pendingAll = st.appointments.filter(function (a) { return a.status === 'pending' && a.date >= today; }).length;
    var upcoming = st.appointments.filter(function (a) { return a.status !== 'cancelled' && a.date > today; })
      .sort(function (x, y) { return (x.date + x.time).localeCompare(y.date + y.time); }).slice(0, 4);
    var html =
      '<div class="dash-head"><div><h1>أهلًا بك 👋</h1><div class="sub">' + C.fmtDateLong(today) + ' — نظرة سريعة على يومك</div></div>' +
        '<div class="actions"><a class="btn btn-sm btn-gold" href="#/">' + BK.icon('plus') + 'حجز جديد</a></div></div>' +
      '<div class="kpis">' +
        kpi('مواعيد اليوم', todays.length, 'calendar', C.fmtDateShort(today)) +
        kpi('بانتظار التأكيد', pendingAll, 'clock', 'بحاجة لمراجعتك', pendingAll ? 'gold' : '') +
        kpi('إيراد الشهر', C.fmtMoney(s.month.revenue, st.settings.currency), 'trend', s.month.total + ' حجز هذا الشهر', 'gold') +
        kpi('نسبة الإشغال', s.occupancy + '%', 'chart', 'من بداية الشهر') +
      '</div>' +
      '<div class="grid-2" style="gap:16px;align-items:start">' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>مواعيد اليوم</span>' +
          '<a class="btn btn-sm btn-ghost" href="#/admin/appointments" style="margin-inline-start:auto">كل المواعيد</a></div>' +
          (todays.length ? '<div class="appt-list">' + todays.map(function (a) { return A.apptRow(a); }).join('') + '</div>'
            : '<div class="empty-state">' + BK.icon('calendar') + '<p>لا توجد مواعيد اليوم</p><div class="small">استمتع بيومك ✨</div></div>') +
        '</div>' +
        '<div style="display:grid;gap:16px">' +
          '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>القادم</span></div>' +
            (upcoming.length ? '<div class="appt-list">' + upcoming.map(function (a) { return A.apptRow(a, { showDate: true }); }).join('') + '</div>'
              : '<div class="empty-state" style="padding:16px"><p class="small">لا توجد مواعيد قادمة</p></div>') + '</div>' +
          '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>آخر 14 يومًا</span></div>' +
            chartHTML(s.last14) + '</div>' +
        '</div>' +
      '</div>';
    return html;
  };
  function kpi(label, val, icon, foot, cls) {
    return '<div class="kpi ' + (cls || '') + '"><div class="k-top">' + BK.icon(icon) + label + '</div>' +
      '<div class="k-val">' + val + '</div><div class="k-foot">' + BK.esc(foot || '') + '</div></div>';
  }
  function chartHTML(series) {
    var max = Math.max.apply(null, series.map(function (x) { return x.count; }).concat([1]));
    return '<div class="chart">' + series.map(function (d) {
      var h = Math.round(d.count / max * 100);
      var day = C.parseKey(d.date).getDate();
      return '<div class="col" title="' + C.fmtDateLong(d.date) + ': ' + d.count + '">' +
        '<span class="val">' + (d.count || '') + '</span>' +
        '<span class="bar' + (d.count ? '' : ' zero') + '" style="height:' + Math.max(3, h) + '%"></span>' +
        '<span class="lbl">' + day + '</span></div>';
    }).join('') + '</div>';
  }
  A.chartHTML = chartHTML;
  A.kpi = kpi;

  /* ---------------- المواعيد ---------------- */
  A.sections.appointments = function () {
    var st = BK.state, u = ui(), now = new Date();
    var filter = u.filter || 'all';
    var list = st.appointments.filter(function (a) { return filter === 'all' || a.status === filter; });
    var groups = {};
    if (u.view === 'day') {
      list = list.filter(function (a) { return a.date === u.day; });
      groups[u.day] = list;
    } else if (u.view === 'week') {
      var end = C.addDays(u.day, 6);
      list = list.filter(function (a) { return a.date >= u.day && a.date <= end; });
      list.forEach(function (a) { (groups[a.date] = groups[a.date] || []).push(a); });
    } else {
      list = list.filter(function (a) { return a.date >= C.addDays(C.dateKey(now), -30); })
        .sort(function (x, y) { return (y.date + y.time).localeCompare(x.date + x.time); });
      list.forEach(function (a) { (groups[a.date] = groups[a.date] || []).push(a); });
    }
    Object.keys(groups).forEach(function (k) {
      groups[k].sort(function (a, b) { return C.toMin(a.time) - C.toMin(b.time); });
    });
    var keys = Object.keys(groups).sort(function (a, b) { return u.view === 'all' ? b.localeCompare(a) : a.localeCompare(b); });
    var counts = { all: 0, pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
    st.appointments.forEach(function (a) { counts.all++; if (counts[a.status] != null) counts[a.status]++; });

    var html = '<div class="dash-head"><div><h1>المواعيد</h1><div class="sub">' + st.appointments.length + ' حجز إجمالي — إدارة كاملة لكل المواعيد</div></div>' +
      '<div class="actions"><a class="btn btn-sm btn-gold" href="#/">' + BK.icon('plus') + 'حجز جديد</a></div></div>' +
      '<div class="toolbar">' +
        '<div class="segmented">' +
          ['day:اليوم', 'week:الأسبوع', 'all:الكل'].map(function (x) {
            var p = x.split(':');
            return '<button data-view="' + p[0] + '"' + (u.view === p[0] ? ' class="active"' : '') + '>' + p[1] + '</button>';
          }).join('') + '</div>' +
        (u.view !== 'all' ? '<div class="date-nav">' +
          '<button class="icon-btn" data-day="-1" aria-label="السابق">' + BK.icon('chevronRight') + '</button>' +
          '<span class="label">' + (u.view === 'day' ? C.fmtDateLong(u.day) : C.fmtDateShort(u.day) + ' — ' + C.fmtDateShort(C.addDays(u.day, 6))) + '</span>' +
          '<button class="icon-btn" data-day="1" aria-label="التالي">' + BK.icon('chevronLeft') + '</button>' +
          '<button class="btn btn-sm btn-ghost" data-day="today">اليوم</button>' +
        '</div>' : '') +
      '</div>' +
      '<div class="toolbar"><div class="segmented">' +
        ['all:الكل', 'pending:بانتظار', 'confirmed:مؤكد', 'completed:مكتمل', 'cancelled:ملغي'].map(function (x) {
          var p = x.split(':');
          return '<button data-filter="' + p[0] + '"' + (filter === p[0] ? ' class="active"' : '') + '>' + p[1] +
            '<span class="tiny muted" style="margin-inline-start:5px">' + counts[p[0]] + '</span></button>';
        }).join('') + '</div></div>';

    if (!keys.length) {
      html += '<div class="card card-pad"><div class="empty-state">' + BK.icon('calendar') + '<p>لا توجد مواعيد في هذا النطاق</p><div class="small">جرّب تغيير الفترة أو الفلتر</div></div></div>';
    } else {
      html += keys.map(function (k) {
        var dayList = groups[k];
        var active = dayList.filter(function (a) { return a.status !== 'cancelled'; }).length;
        return '<div class="day-block"><div class="day-block-head"><span class="d">' + C.fmtDateLong(k) + '</span>' +
          '<span class="c">' + active + ' موعد</span></div>' +
          '<div class="appt-list">' + dayList.map(function (a) { return A.apptRow(a); }).join('') + '</div></div>';
      }).join('');
    }
    return html;
  };
  function bindAppointments() {
    var u = ui();
    document.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () { u.view = b.getAttribute('data-view'); A.render(); });
    });
    document.querySelectorAll('[data-filter]').forEach(function (b) {
      b.addEventListener('click', function () { u.filter = b.getAttribute('data-filter'); A.render(); });
    });
    document.querySelectorAll('[data-day]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = b.getAttribute('data-day');
        u.day = d === 'today' ? C.dateKey(new Date()) : C.addDays(u.day, Number(d));
        A.render();
      });
    });
  }

  /* ---------------- العرض ---------------- */
  A.render = function () {
    var app = document.getElementById('app');
    if (!BK.isOwner()) {
      app.innerHTML = BK.demoBarHTML() + gateHTML();
      bindGate();
      return;
    }
    var u = ui();
    var tab = u.tab;
    var fn = A.sections[tab] || A.sections.overview;
    app.innerHTML = BK.demoBarHTML() + shellHTML(tab, fn());
    var logout = document.getElementById('logout');
    if (logout) logout.addEventListener('click', function () { BK.setOwner(false); A.render(); });
    A.bindApptActions();
    if (tab === 'appointments') bindAppointments();
    if (A.bindTab) A.bindTab(tab);
    var app2 = document.getElementById('app');
    app2.setAttribute('data-tab', tab);
  };

  BK.views.admin = function (tab) {
    var u = ui();
    var allowed = TABS.map(function (t) { return t.id; });
    u.tab = allowed.indexOf(tab) > -1 ? tab : 'overview';
    A.render();
  };
  A.TABS = TABS;
})();
