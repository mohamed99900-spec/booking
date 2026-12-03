/* ============================================================
   app.js — الحالة، الأدوات المشتركة، التنقل، النوافذ
   ============================================================ */
(function () {
  'use strict';
  var C = window.BookingCore;
  var STORAGE_KEY = 'booking.state.v1';
  var SESSION_KEY = 'booking.owner';

  var BK = window.BK = { Core: C, state: null, ui: {}, views: {} };

  /* ---------------- الحالة ---------------- */
  BK.load = function () {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (raw) {
      try { BK.state = C.normalize(JSON.parse(raw)); return; } catch (e) { /* بيانات تالفة */ }
    }
    BK.state = C.defaultState(new Date());
    BK.save();
  };
  BK.save = function () {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(BK.state)); } catch (e) {
      BK.toast('تعذر حفظ البيانات على هذا المتصفح', 'err');
    }
  };
  BK.resetData = function () {
    BK.state = C.defaultState(new Date());
    BK.save();
  };
  BK.isOwner = function () { try { return sessionStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; } };
  BK.setOwner = function (v) { try { sessionStorage.setItem(SESSION_KEY, v ? '1' : '0'); } catch (e) {} };

  /* ---------------- أدوات ---------------- */
  BK.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  BK.$ = function (sel, root) { return (root || document).querySelector(sel); };
  BK.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  BK.todayKey = function () { return C.dateKey(new Date()); };
  BK.debounce = function (fn, ms) {
    var t; return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); };
  };

  /* ---------------- الأيقونات ---------------- */
  var P = 'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"';
  var ICONS = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3" ' + P + '/><path d="M8 3v4M16 3v4M3 10h18" ' + P + '/>',
    clock: '<circle cx="12" cy="12" r="9" ' + P + '/><path d="M12 7.5V12l3 2" ' + P + '/>',
    check: '<path d="M20 6.5 9.5 17 4 11.5" ' + P + '/>',
    checkCircle: '<circle cx="12" cy="12" r="9" ' + P + '/><path d="m8 12.5 2.6 2.6L16 9.5" ' + P + '/>',
    x: '<path d="M6 6l12 12M18 6 6 18" ' + P + '/>',
    chevronRight: '<path d="m14 6-6 6 6 6" ' + P + '/>',
    chevronLeft: '<path d="m10 6 6 6-6 6" ' + P + '/>',
    user: '<circle cx="12" cy="8" r="3.6" ' + P + '/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4s6.3 1.8 7.5 5.4" ' + P + '/>',
    phone: '<path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16 16 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5Z" ' + P + '/>',
    whatsapp: '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.5-4.5a8.4 8.4 0 1 1 15.5-4.4Z" ' + P + '/><path d="M8.8 8.2c.3-.6.6-.6 1-.6h.5c.2 0 .4 0 .6.5l.7 1.6c.1.2 0 .4-.1.6l-.5.6c-.1.2-.2.3 0 .6a6 6 0 0 0 2.8 2.4c.3.1.5.1.6-.1l.6-.7c.2-.2.3-.2.5-.1l1.6.8c.2.1.3.2.3.4a2 2 0 0 1-1.4 1.7 3.7 3.7 0 0 1-2.3-.2 10 10 0 0 1-4.6-4.1c-.4-.7-.6-1.4-.5-2.1 0-.6.2-1.1.5-1.5Z" fill="currentColor" stroke="none"/>',
    note: '<path d="M5 4.5h9l5 5v10a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19.5v-13A1.5 1.5 0 0 1 5.5 5Z" ' + P + '/><path d="M13.5 4.5V10h5M8 14h7M8 17h4" ' + P + '/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2" ' + P + '/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2" ' + P + '/><rect x="13.5" y="3.5" width="7" height="7" rx="2" ' + P + '/><rect x="3.5" y="13.5" width="7" height="7" rx="2" ' + P + '/><rect x="13.5" y="13.5" width="7" height="7" rx="2" ' + P + '/>',
    settings: '<circle cx="12" cy="12" r="3" ' + P + '/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 5 8.9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9.5a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" ' + P + '/>',
    scissors: '<circle cx="6" cy="6" r="2.6" ' + P + '/><circle cx="6" cy="18" r="2.6" ' + P + '/><path d="M8.2 7.6 20 18M20 6 8.2 16.4" ' + P + '/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-1.8 0-1.5-1.5-1.7-1.5-2.9 0-1 .8-1.8 1.9-1.8H16a5 5 0 0 0 5-5c0-3.6-4-6.5-9-6.5Z" ' + P + '/><circle cx="7.5" cy="11" r="1.1" fill="currentColor"/><circle cx="10" cy="7.5" r="1.1" fill="currentColor"/><circle cx="14.5" cy="7.5" r="1.1" fill="currentColor"/>',
    sparkle: '<path d="M12 3.5l1.9 4.9 4.9 1.9-4.9 1.9L12 17.1l-1.9-4.9L5.2 10.3l4.9-1.9Z" ' + P + '/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z" ' + P + '/>',
    leaf: '<path d="M20 4C10 4 4 8 4 15a5 5 0 0 0 5 5c7 0 11-6 11-16Z" ' + P + '/><path d="M4.5 19.5C7 14 11 11 16 9" ' + P + '/>',
    hand: '<path d="M8 11V5.8a1.6 1.6 0 0 1 3.2 0V11m0-1.2a1.6 1.6 0 0 1 3.2 0V11m0-.6a1.6 1.6 0 0 1 3.2 0v5.4a6 6 0 0 1-6 6h-1a5 5 0 0 1-4.2-2.3L4.6 15a1.7 1.7 0 0 1 2.7-2l1.2 1.4" ' + P + '/>',
    logout: '<path d="M15 5V4a1.5 1.5 0 0 0-1.5-1.5h-8A1.5 1.5 0 0 0 4 4v16a1.5 1.5 0 0 0 1.5 1.5h8A1.5 1.5 0 0 0 15 20v-1" ' + P + '/><path d="M10 12h11m0 0-3.5-3.5M21 12l-3.5 3.5" ' + P + '/>',
    plus: '<path d="M12 5v14M5 12h14" ' + P + '/>',
    edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" ' + P + '/><path d="M14.5 6.5 17.5 9.5" ' + P + '/>',
    trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4L18 7" ' + P + '/>',
    download: '<path d="M12 4v11m0 0-4-4m4 4 4-4M4.5 19.5h15" ' + P + '/>',
    upload: '<path d="M12 20V9m0 0-4 4m4-4 4 4M4.5 4.5h15" ' + P + '/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5" ' + P + '/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" ' + P + '/>',
    lock: '<rect x="4.5" y="10" width="15" height="10.5" rx="2.5" ' + P + '/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" ' + P + '/>',
    arrowLeft: '<path d="M20 12H4m0 0 6-6m-6 6 6 6" ' + P + '/>',
    arrowRight: '<path d="M4 12h16m0 0-6-6m6 6-6 6" ' + P + '/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" ' + P + '/>',
    home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z" ' + P + '/>',
    star: '<path d="m12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8Z" ' + P + '/>',
    alert: '<path d="M12 8.5v5M12 17h.01" ' + P + '/><path d="M10.3 4.3 2.8 17.4A2 2 0 0 0 4.5 20.4h15a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z" ' + P + '/>',
    sun: '<circle cx="12" cy="12" r="4" ' + P + '/><path d="M12 2.5V4M12 20v1.5M4.2 4.2l1 1M18.8 18.8l1 1M2.5 12H4M20 12h1.5M4.2 19.8l1-1M18.8 5.2l1-1" ' + P + '/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z" ' + P + '/>',
    filter: '<path d="M4 5h16l-6 7.5V20l-4-2v-5.5Z" ' + P + '/>',
    users: '<circle cx="9" cy="8" r="3.2" ' + P + '/><path d="M3 19.5c.9-3.1 3.2-4.7 6-4.7s5.1 1.6 6 4.7" ' + P + '/><path d="M16 5.2a3.2 3.2 0 0 1 0 6.1M17.5 19.5c-.2-1.4-.6-2.6-1.3-3.6 2 .3 3.5 1.7 4.3 3.6" ' + P + '/>',
    trend: '<path d="M3 17l6-6 4 4 8-8" ' + P + '/><path d="M15 7h6v6" ' + P + '/>'
  };
  BK.icon = function (name, cls) {
    var svg = ICONS[name] || ICONS.check;
    return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') + '>' + svg + '</svg>';
  };

  /* ---------------- التنبيهات ---------------- */
  BK.toast = function (msg, type) {
    var host = document.getElementById('toasts');
    if (!host) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.innerHTML = (type === 'ok' ? BK.icon('checkCircle') : type === 'err' ? BK.icon('alert') : '') + '<span>' + BK.esc(msg) + '</span>';
    host.appendChild(el);
    setTimeout(function () {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0'; el.style.transform = 'translateY(8px)';
      setTimeout(function () { el.remove(); }, 320);
    }, type === 'err' ? 4200 : 2800);
  };

  /* ---------------- النوافذ ---------------- */
  BK.closeModal = function () {
    var root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    document.body.style.overflow = '';
  };
  BK.modal = function (opts) {
    var root = document.getElementById('modal-root');
    var acts = (opts.actions || []).map(function (a, i) {
      return '<button class="btn ' + (a.cls || 'btn-ghost') + '" data-act="' + i + '">' + (a.icon ? BK.icon(a.icon) : '') + BK.esc(a.label) + '</button>';
    }).join('');
    root.innerHTML =
      '<div class="modal-backdrop" data-backdrop>' +
        '<div class="modal" role="dialog" aria-modal="true">' +
          '<div class="modal-head">' +
            '<div><h3>' + BK.esc(opts.title || '') + '</h3>' + (opts.sub ? '<p>' + BK.esc(opts.sub) + '</p>' : '') + '</div>' +
            '<button class="icon-btn" data-close aria-label="إغلاق">' + BK.icon('x') + '</button>' +
          '</div>' +
          '<div class="modal-body">' + (opts.body || '') + '</div>' +
          (acts ? '<div class="modal-actions">' + acts + '</div>' : '') +
        '</div>' +
      '</div>';
    document.body.style.overflow = 'hidden';
    var close = function () { BK.closeModal(); };
    root.querySelector('[data-close]').addEventListener('click', close);
    root.querySelector('[data-backdrop]').addEventListener('mousedown', function (e) {
      if (e.target === e.currentTarget) close();
    });
    BK.$$('[data-act]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var a = opts.actions[Number(btn.getAttribute('data-act'))];
        var keepOpen = a.onClick ? a.onClick(close) : undefined;
        if (keepOpen === false) return; // الإجراء طلب بقاء النافذة مفتوحة
        close();
      });
    });
    if (opts.onMount) opts.onMount(root, close);
    return close;
  };
  BK.confirm = function (opts) {
    return new Promise(function (resolve) {
      var done = false;
      BK.modal({
        title: opts.title || 'تأكيد',
        sub: opts.sub || '',
        body: '<p class="small muted" style="line-height:1.8">' + (opts.body || '') + '</p>',
        actions: [
          { label: opts.cancelText || 'رجوع', cls: 'btn-ghost', onClick: function () { resolve(false); } },
          { label: opts.okText || 'تأكيد', cls: opts.danger ? 'btn-danger' : 'btn-gold', onClick: function () { done = true; resolve(true); } }
        ]
      });
      // إذا أُغلق بالنقر خارج النافذة
      var obs = new MutationObserver(function () {
        if (!document.getElementById('modal-root').innerHTML && !done) { done = true; resolve(false); obs.disconnect(); }
      });
      obs.observe(document.getElementById('modal-root'), { childList: true });
    });
  };

  /* ---------------- تقويم مشترك ---------------- */
  BK.calendarHTML = function (opts) {
    var st = BK.state, Cc = C;
    var now = opts.now || new Date();
    var month = opts.month; // 'YYYY-MM'
    var first = Cc.parseKey(month + '-01');
    var startDow = first.getDay();
    var daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    var todayKey = Cc.dateKey(now);
    var minDate = opts.minDate || todayKey;
    var maxDate = Cc.addDays(todayKey, Number(st.settings.maxAdvanceDays) || 45);
    var svc = Cc.serviceById(st, opts.serviceId);
    var html = '';
    var cells = [];
    for (var i = 0; i < startDow; i++) cells.push(null);
    for (var d = 1; d <= daysInMonth; d++) cells.push(month + '-' + Cc.pad(d));
    while (cells.length % 7 !== 0) cells.push(null);

    cells.forEach(function (key) {
      if (!key) { html += '<span class="cal-day other"></span>'; return; }
      var disabled = false, cls = '', dot = '';
      if (key < minDate || key > maxDate) disabled = true;
      var r = svc && !disabled ? Cc.slots(st, key, svc, { now: now, excludeId: opts.excludeId }) : null;
      if (!disabled && svc) {
        if (!r.slots.length) disabled = true;
        else if (r.slots.length <= 2) dot = '<i class="dot low"></i>';
        else dot = '<i class="dot"></i>';
      }
      if (key === todayKey) cls += ' today';
      if (key === opts.selected) cls += ' selected';
      html += '<button type="button" class="cal-day' + cls + '" data-date="' + key + '"' +
        (disabled ? ' disabled aria-disabled="true"' : '') +
        ' aria-label="' + Cc.fmtDateLong(key) + '"><span>' + Number(key.slice(8)) + '</span>' + dot + '</button>';
    });

    var head = '<div class="cal-head"><div class="cal-title">' + Cc.MONTHS_AR[first.getMonth()] + ' ' + first.getFullYear() + '</div>' +
      '<div class="cal-nav">' +
        '<button type="button" class="icon-btn" data-month="' + shiftMonth(month, -1) + '" aria-label="الشهر السابق">' + BK.icon('chevronRight') + '</button>' +
        '<button type="button" class="icon-btn" data-month="' + shiftMonth(month, 1) + '" aria-label="الشهر التالي">' + BK.icon('chevronLeft') + '</button>' +
      '</div></div>';
    var dow = '<div class="cal-dow">' + ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>';
    var legend = '<div class="cal-legend"><span><i style="background:var(--ok)"></i>متاح</span><span><i style="background:var(--warn)"></i>آخر الأماكن</span><span><i style="background:rgba(255,255,255,.25)"></i>مغلق</span></div>';
    return '<div class="cal">' + head + dow + '<div class="cal-grid">' + html + '</div>' + legend + '</div>';
  };
  function shiftMonth(month, n) {
    var p = month.split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1 + n, 1);
    return d.getFullYear() + "-" + C.pad(d.getMonth() + 1);
  }
  BK.shiftMonth = shiftMonth;

  /* ---------------- الشريط العلوي ---------------- */
  BK.demoBarHTML = function () {
    return '<div class="demo-bar" role="note"><div class="wrap">' +
      '<span class="demo-pill">DEMO</span>' +
      '<span>نسخة تجريبية (Demo) — البيانات وهمية ومحفوظة على جهازك فقط، والحجز هنا ليس حجزًا حقيقيًا.</span>' +
    '</div></div>';
  };
  BK.topbarHTML = function () {
    var s = BK.state.settings;
    return '<header class="topbar"><div class="wrap">' +
      '<a class="brand" href="#/">' +
        '<span class="brand-mark">' + BK.esc((s.businessName || 'ح').trim().charAt(0)) + '</span>' +
        '<span><span class="brand-name">' + BK.esc(s.businessName) + '</span><span class="brand-sub">' + BK.esc(s.tagline || '') + '</span></span>' +
      '</a>' +
      '<div class="topbar-actions">' +
        '<a class="btn btn-sm btn-ghost" href="tel:' + BK.esc(String(s.phone || '').replace(/\s/g, '')) + '">' + BK.icon('phone') + '<span class="btn-label">اتصل بنا</span></a>' +
        '<a class="btn btn-sm btn-ghost" href="#/admin" id="owner-entry">' + BK.icon('lock') + '<span class="btn-label">لوحة المالك</span></a>' +
      '</div>' +
    '</div></header>';
  };
  BK.footHTML = function () {
    var s = BK.state.settings;
    return '<footer class="foot"><div class="wrap">' +
      '<span>© ' + new Date().getFullYear() + ' ' + BK.esc(s.businessName) + ' — ' + BK.esc(s.address || '') + '</span>' +
      '<span class="row" style="gap:14px"><a href="#/">حجز موعد</a><a href="#/admin">لوحة المالك</a><span class="tiny">يعمل بدون إنترنت</span></span>' +
    '</div></footer>';
  };

  /* ---------------- التنقل ---------------- */
  BK.navigate = function (hash) {
    if (location.hash === hash) BK.render();
    else location.hash = hash;
  };
  BK.route = function () {
    BK.closeModal();
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    if (parts[0] === 'admin') {
      BK.lastRoute = 'admin';
      BK.views.admin(parts[1] || 'overview');
    } else {
      // العودة من اللوحة تفتح صفحة حجز جديدة بدل شاشة التأكيد القديمة
      if (BK.lastRoute === 'admin' && BK.ui.client) BK.ui.client.done = null;
      BK.lastRoute = 'client';
      BK.views.client();
    }
  };
  BK.render = function () {
    BK.route();
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  /* ---------------- التشغيل ---------------- */
  BK.start = function () {
    BK.load();
    BK.ui = {};
    window.addEventListener('hashchange', function () { BK.route(); });
    window.addEventListener('storage', function (e) {
      if (e.key !== STORAGE_KEY) return;
      BK.load();
      BK.route();
    });
    BK.route();
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  };

  document.addEventListener('DOMContentLoaded', BK.start);
})();
