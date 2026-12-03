/* ============================================================
   admin-more.js — الخدمات، ساعات العمل، الإحصائيات، الإعدادات
   ============================================================ */
(function () {
  'use strict';
  var C = window.BookingCore, BK = window.BK, A = BK.admin;

  var ICON_CHOICES = [
    { v: 'scissors', t: 'مقص' }, { v: 'palette', t: 'ألوان' }, { v: 'sparkle', t: 'بريق' },
    { v: 'leaf', t: 'عناية' }, { v: 'hand', t: 'يد' }, { v: 'star', t: 'نجمة' }, { v: 'clock', t: 'وقت' }
  ];

  /* ================= الخدمات ================= */
  A.sections.services = function () {
    var st = BK.state;
    var counts = {};
    st.appointments.forEach(function (a) { if (a.status !== 'cancelled') counts[a.serviceId] = (counts[a.serviceId] || 0) + 1; });
    return '<div class="dash-head"><div><h1>الخدمات</h1><div class="sub">' + st.services.length + ' خدمات — المدة والسعر يحددان الأوقات المتاحة</div></div>' +
      '<div class="actions"><button class="btn btn-sm btn-gold" id="add-service">' + BK.icon('plus') + 'خدمة جديدة</button></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>الخدمة</th><th>المدة</th><th>السعر</th><th>الحجوزات</th><th>الحالة</th><th style="text-align:end">إجراءات</th>' +
      '</tr></thead><tbody>' +
      st.services.map(function (s) {
        return '<tr><td><div class="row" style="gap:9px"><span class="sc-icon" style="width:32px;height:32px;border-radius:9px">' + BK.icon(s.icon || 'sparkle') + '</span>' +
          '<span><b>' + BK.esc(s.name) + '</b>' + (s.desc ? '<div class="tiny muted">' + BK.esc(s.desc) + '</div>' : '') + '</span></div></td>' +
          '<td>' + s.duration + ' دقيقة</td>' +
          '<td>' + C.fmtMoney(s.price, st.settings.currency) + '</td>' +
          '<td>' + (counts[s.id] || 0) + '</td>' +
          '<td>' + (s.active !== false ? '<span class="badge confirmed"><i></i>مفعّلة</span>' : '<span class="badge noshow"><i></i>موقوفة</span>') + '</td>' +
          '<td><div class="tbl-actions">' +
            '<button class="icon-btn" data-edit-service="' + s.id + '" title="تعديل" aria-label="تعديل">' + BK.icon('edit') + '</button>' +
            '<button class="icon-btn" data-toggle-service="' + s.id + '" title="' + (s.active !== false ? 'إيقاف' : 'تفعيل') + '">' + BK.icon(s.active !== false ? 'x' : 'check') + '</button>' +
            '<button class="icon-btn danger" data-del-service="' + s.id + '" title="حذف" aria-label="حذف">' + BK.icon('trash') + '</button>' +
          '</div></td></tr>';
      }).join('') +
      '</tbody></table></div>' +
      '<p class="settings-note">حذف خدمة لها حجوزات غير مسموح — أوقفها بدلًا من ذلك للحفاظ على سجل المواعيد.</p>';
  };

  function serviceModal(id) {
    var st = BK.state;
    var s = id ? C.serviceById(st, id) : { name: '', duration: 30, price: 0, desc: '', icon: 'sparkle', active: true };
    BK.modal({
      title: id ? 'تعديل الخدمة' : 'خدمة جديدة',
      sub: id ? s.name : 'أضف خدمة جديدة لعملائك',
      body: '<form id="svc-form">' +
        '<div class="field"><label>اسم الخدمة</label><input class="input" name="name" value="' + BK.esc(s.name) + '" placeholder="مثال: قص وتصفيف" required></div>' +
        '<div class="grid-2">' +
          '<div class="field"><label>المدة (دقيقة)</label><input class="input" name="duration" type="number" min="5" step="5" value="' + s.duration + '"></div>' +
          '<div class="field"><label>السعر (' + BK.esc(st.settings.currency) + ')</label><input class="input" name="price" type="number" min="0" step="10" value="' + s.price + '"></div>' +
        '</div>' +
        '<div class="field"><label>وصف مختصر</label><input class="input" name="desc" value="' + BK.esc(s.desc || '') + '" placeholder="سطر يوضح مزايا الخدمة"></div>' +
        '<div class="field"><label>الأيقونة</label><select class="select" name="icon">' +
          ICON_CHOICES.map(function (i) { return '<option value="' + i.v + '"' + ((s.icon || 'sparkle') === i.v ? ' selected' : '') + '>' + i.t + '</option>'; }).join('') +
        '</select></div>' +
        '<label class="row" style="gap:10px;cursor:pointer"><span class="switch ' + (s.active !== false ? 'on' : '') + '" id="svc-active"></span><span class="small">الخدمة متاحة للحجز</span></label>' +
      '</form>',
      actions: [
        { label: 'إلغاء', cls: 'btn-ghost' },
        { label: 'حفظ', cls: 'btn-gold', icon: 'check', onClick: function () {
            var f = document.getElementById('svc-form');
            var name = f.name.value.trim();
            if (name.length < 2) { BK.toast('اكتب اسم الخدمة', 'err'); return false; }
            var dur = Math.max(5, Number(f.duration.value) || 30);
            var price = Math.max(0, Number(f.price.value) || 0);
            var active = document.getElementById('svc-active').classList.contains('on');
            if (id) {
              var t = C.serviceById(st, id);
              t.name = name; t.duration = dur; t.price = price; t.desc = f.desc.value.trim(); t.icon = f.icon.value; t.active = active;
            } else {
              st.services.push({ id: C.uid('s_'), name: name, duration: dur, price: price, desc: f.desc.value.trim(), icon: f.icon.value, active: active });
            }
            BK.save(); A.render(); BK.toast(id ? 'تم تحديث الخدمة' : 'تمت إضافة الخدمة', 'ok');
            return true;
          } }
      ],
      onMount: function (root) {
        var sw = document.getElementById('svc-active');
        sw.addEventListener('click', function () { sw.classList.toggle('on'); });
      }
    });
  }

  function bindServices() {
    var add = document.getElementById('add-service');
    if (add) add.addEventListener('click', function () { serviceModal(null); });
    document.querySelectorAll('[data-edit-service]').forEach(function (b) {
      b.addEventListener('click', function () { serviceModal(b.getAttribute('data-edit-service')); });
    });
    document.querySelectorAll('[data-toggle-service]').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = C.serviceById(BK.state, b.getAttribute('data-toggle-service'));
        s.active = s.active === false;
        BK.save(); A.render(); BK.toast(s.active ? 'تم تفعيل الخدمة' : 'تم إيقاف الخدمة', 'ok');
      });
    });
    document.querySelectorAll('[data-del-service]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del-service');
        var s = C.serviceById(BK.state, id);
        var used = BK.state.appointments.some(function (a) { return a.serviceId === id; });
        if (used) { BK.toast('لا يمكن حذف خدمة لها حجوزات — أوقفها بدلًا من ذلك', 'err'); return; }
        BK.confirm({ title: 'حذف الخدمة؟', danger: true, okText: 'حذف', body: 'سيتم حذف <b>' + BK.esc(s.name) + '</b> نهائيًا.' }).then(function (ok) {
          if (!ok) return;
          BK.state.services = BK.state.services.filter(function (x) { return x.id !== id; });
          BK.save(); A.render(); BK.toast('تم حذف الخدمة', 'ok');
        });
      });
    });
  }

  /* ================= ساعات العمل ================= */
  A.sections.hours = function () {
    var st = BK.state;
    return '<div class="dash-head"><div><h1>ساعات العمل والإجازات</h1><div class="sub">الأوقات المتاحة للعملاء تُحسب تلقائيًا من هذه الساعات</div></div></div>' +
      '<div class="card card-pad" style="margin-bottom:16px"><div class="card-head"><span class="section-title"><span class="bar"></span>ساعات الأسبوع</span></div>' +
        '<div class="hours-list">' + [0, 1, 2, 3, 4, 5, 6].map(function (wd) {
          var h = st.hours[wd];
          return '<div class="hours-row' + (h.open ? '' : ' closed') + '" data-wd="' + wd + '">' +
            '<div class="dayname">' + C.DAYS_AR[wd] + '</div>' +
            '<button class="switch ' + (h.open ? 'on' : '') + '" data-toggle-day="' + wd + '" aria-label="فتح/غلق ' + C.DAYS_AR[wd] + '"></button>' +
            '<div class="hours-times">' +
              '<input class="time-input" type="time" value="' + h.from + '" data-time="from" data-wd="' + wd + '"' + (h.open ? '' : ' disabled') + '>' +
              '<span class="sep">إلى</span>' +
              '<input class="time-input" type="time" value="' + h.to + '" data-time="to" data-wd="' + wd + '"' + (h.open ? '' : ' disabled') + '>' +
              '<span class="break-tag" style="margin-inline-start:10px">راحة</span>' +
              '<input class="time-input" type="time" value="' + (h.breakFrom || '') + '" data-time="breakFrom" data-wd="' + wd + '"' + (h.open ? '' : ' disabled') + '>' +
              '<span class="sep">—</span>' +
              '<input class="time-input" type="time" value="' + (h.breakTo || '') + '" data-time="breakTo" data-wd="' + wd + '"' + (h.open ? '' : ' disabled') + '>' +
            '</div></div>';
        }).join('') + '</div></div>' +
      '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>الإجازات</span><span class="hint" style="margin-inline-start:auto">' + st.holidays.length + ' يوم</span></div>' +
        '<form class="row" id="holiday-form" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
          '<input class="input" type="date" name="date" style="max-width:180px" required>' +
          '<input class="input" name="reason" placeholder="السبب (اختياري)" style="flex:1;min-width:160px">' +
          '<button class="btn btn-gold" type="submit">' + BK.icon('plus') + 'إضافة إجازة</button>' +
        '</form>' +
        (st.holidays.length
          ? '<div class="appt-list">' + st.holidays.slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).map(function (h) {
              return '<div class="appt" style="grid-template-columns:1fr auto;border-inline-start:3px solid var(--info)">' +
                '<div class="who"><div class="n">' + C.fmtDateLong(h.date) + '</div>' +
                '<div class="m"><span>' + BK.esc(h.reason || 'إجازة رسمية') + '</span></div></div>' +
                '<div class="acts"><button class="icon-btn danger" data-del-holiday="' + h.date + '" aria-label="حذف">' + BK.icon('trash') + '</button></div></div>';
            }).join('') + '</div>'
          : '<div class="empty-state" style="padding:16px"><p class="small">لا توجد إجازات مسجلة</p></div>') +
      '</div>';
  };

  function bindHours() {
    document.querySelectorAll('[data-toggle-day]').forEach(function (b) {
      b.addEventListener('click', function () {
        var wd = b.getAttribute('data-toggle-day');
        BK.state.hours[wd].open = !BK.state.hours[wd].open;
        BK.save(); A.render();
      });
    });
    document.querySelectorAll('[data-time]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var wd = inp.getAttribute('data-wd'), key = inp.getAttribute('data-time');
        var h = BK.state.hours[wd];
        if (key === 'breakFrom' || key === 'breakTo') {
          if (inp.value) h[key] = inp.value; else delete h[key];
        } else {
          if (!inp.value) { inp.value = h[key]; return; }
          h[key] = inp.value;
        }
        if (h.open && C.toMin(h.from) >= C.toMin(h.to)) {
          BK.toast('وقت البداية يجب أن يكون قبل النهاية', 'err');
          inp.value = h[key === 'from' ? 'to' : 'from'];
          return;
        }
        BK.save(); BK.toast('تم تحديث ساعات العمل', 'ok');
      });
    });
    var form = document.getElementById('holiday-form');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = form.date.value;
      if (!d) return;
      if (BK.state.holidays.some(function (h) { return h.date === d; })) { BK.toast('هذا اليوم مسجل بالفعل', 'err'); return; }
      BK.state.holidays.push({ date: d, reason: form.reason.value.trim() });
      BK.save(); A.render(); BK.toast('تمت إضافة الإجازة', 'ok');
    });
    document.querySelectorAll('[data-del-holiday]').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = b.getAttribute('data-del-holiday');
        BK.state.holidays = BK.state.holidays.filter(function (h) { return h.date !== d; });
        BK.save(); A.render(); BK.toast('تم حذف الإجازة', 'ok');
      });
    });
  }

  /* ================= الإحصائيات ================= */
  A.sections.stats = function () {
    var st = BK.state, now = new Date(), s = C.stats(st, now);
    var total = st.appointments.length;
    var maxSvc = Math.max.apply(null, s.topServices.map(function (x) { return x.count; }).concat([1]));
    var statusColors = { pending: 'var(--warn)', confirmed: 'var(--ok)', completed: 'var(--info)', cancelled: 'var(--danger)', noshow: 'var(--muted)' };
    return '<div class="dash-head"><div><h1>الإحصائيات</h1><div class="sub">أداء النشاط منذ بداية الشهر</div></div></div>' +
      '<div class="kpis">' +
        A.kpi('إجمالي الحجوزات', total, 'list', s.upcoming + ' موعد قادم') +
        A.kpi('إيراد الشهر', C.fmtMoney(s.month.revenue, st.settings.currency), 'trend', s.month.total + ' حجز', 'gold') +
        A.kpi('نسبة الإشغال', s.occupancy + '%', 'chart', 'حتى اليوم') +
        A.kpi('نسبة الإلغاء', s.cancelRate + '%', 'alert', s.month.cancelled + ' إلغاء هذا الشهر') +
      '</div>' +
      '<div class="grid-2" style="gap:16px;align-items:start">' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>الحجوزات — آخر 14 يومًا</span></div>' +
          A.chartHTML(s.last14) + '</div>' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>الأكثر طلبًا</span></div>' +
          (s.topServices.length ? '<div class="hbars">' + s.topServices.map(function (x) {
            return '<div class="hbar"><div class="hb-top"><span class="n">' + BK.esc(x.name) + '</span><span class="v">' + x.count + ' حجز · ' + C.fmtMoney(x.revenue, st.settings.currency) + '</span></div>' +
              '<div class="track"><div class="fill" style="width:' + Math.round(x.count / maxSvc * 100) + '%"></div></div></div>';
          }).join('') + '</div>' : '<div class="empty-state" style="padding:16px"><p class="small">لا توجد بيانات بعد</p></div>') +
        '</div>' +
      '</div>' +
      '<div class="grid-2" style="gap:16px;align-items:start;margin-top:16px">' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>توزيع الحالات</span></div>' +
          '<div class="donut-legend">' + ['pending', 'confirmed', 'completed', 'cancelled', 'noshow'].map(function (k) {
            var v = s.statuses[k] || 0;
            var pct = total ? Math.round(v / total * 100) : 0;
            return '<div class="dl"><i style="background:' + statusColors[k] + '"></i>' + C.STATUS_AR[k] +
              '<span class="c">' + v + ' (' + pct + '%)</span></div>';
          }).join('') + '</div></div>' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>ملخص الشهر</span></div>' +
          '<div class="sum-line"><span class="k">حجوزات الشهر</span><span class="v">' + s.month.total + '</span></div>' +
          '<div class="sum-line"><span class="k">مؤكدة</span><span class="v">' + s.month.confirmed + '</span></div>' +
          '<div class="sum-line"><span class="k">مكتملة</span><span class="v">' + s.month.completed + '</span></div>' +
          '<div class="sum-line"><span class="k">ملغية</span><span class="v">' + s.month.cancelled + '</span></div>' +
          '<div class="sum-line"><span class="k">الإيراد المتوقع</span><span class="v" style="color:var(--gold-2)">' + C.fmtMoney(s.month.revenue, st.settings.currency) + '</span></div>' +
        '</div>' +
      '</div>';
  };

  /* ================= الإعدادات ================= */
  A.sections.settings = function () {
    var st = BK.state, s = st.settings;
    return '<div class="dash-head"><div><h1>الإعدادات</h1><div class="sub">بيانات النشاط وقواعد الحجز</div></div></div>' +
      '<form id="settings-form">' +
      '<div class="settings-grid">' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>بيانات النشاط</span></div>' +
          '<div class="field"><label>اسم النشاط</label><input class="input" name="businessName" value="' + BK.esc(s.businessName) + '"></div>' +
          '<div class="field"><label>الوصف المختصر</label><input class="input" name="tagline" value="' + BK.esc(s.tagline || '') + '"></div>' +
          '<div class="field"><label>رقم واتساب (بصيغة دولية)</label><input class="input" name="whatsapp" value="' + BK.esc(s.whatsapp) + '" dir="ltr" placeholder="201012345678">' +
            '<div class="field-hint">مثال: 201012345678 — بدون + أو مسافات</div></div>' +
          '<div class="field"><label>رقم الهاتف</label><input class="input" name="phone" value="' + BK.esc(s.phone) + '" dir="ltr"></div>' +
          '<div class="field"><label>العنوان</label><input class="input" name="address" value="' + BK.esc(s.address || '') + '"></div>' +
        '</div>' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>قواعد الحجز</span></div>' +
          '<div class="grid-2">' +
            '<div class="field"><label>مدة الفتحة (دقيقة)</label><input class="input" name="slotMinutes" type="number" min="5" step="5" value="' + s.slotMinutes + '">' +
              '<div class="field-hint">كل كم دقيقة يظهر موعد جديد</div></div>' +
            '<div class="field"><label>العملة</label><input class="input" name="currency" value="' + BK.esc(s.currency) + '"></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="field"><label>أقل مهلة قبل الموعد (دقيقة)</label><input class="input" name="minLeadMinutes" type="number" min="0" step="15" value="' + s.minLeadMinutes + '"></div>' +
            '<div class="field"><label>أقصى حجز مقدمًا (يوم)</label><input class="input" name="maxAdvanceDays" type="number" min="1" max="365" value="' + s.maxAdvanceDays + '"></div>' +
          '</div>' +
          '<div class="field"><label>بادئة رقم الحجز</label><input class="input" name="codePrefix" value="' + BK.esc(s.codePrefix) + '" maxlength="4" dir="ltr"></div>' +
          '<label class="row" style="gap:10px;cursor:pointer;margin-top:6px"><span class="switch ' + (s.autoConfirm !== false ? 'on' : '') + '" data-sw="autoConfirm"></span><span class="small">تأكيد الحجز تلقائيًا</span></label>' +
          '<label class="row" style="gap:10px;cursor:pointer;margin-top:10px"><span class="switch ' + (s.allowClientCancel !== false ? 'on' : '') + '" data-sw="allowClientCancel"></span><span class="small">السماح للعميل بإلغاء حجزه</span></label>' +
        '</div>' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>الأمان</span></div>' +
          '<div class="field"><label>رمز دخول لوحة المالك</label><input class="input" name="ownerPin" value="' + BK.esc(s.ownerPin) + '" inputmode="numeric" maxlength="8" dir="ltr">' +
            '<div class="field-hint">4 إلى 8 أرقام. احتفظ به في مكان آمن.</div></div>' +
          '<div class="field-hint" style="margin-top:10px">هذه نسخة محلية: البيانات والرمز محفوظان على هذا الجهاز فقط، والحماية هنا لمنع العبث العابر وليست تشفيرًا.</div>' +
        '</div>' +
        '<div class="card card-pad"><div class="card-head"><span class="section-title"><span class="bar"></span>البيانات</span></div>' +
          '<p class="small muted" style="line-height:1.8">كل البيانات محفوظة داخل المتصفح (localStorage). خذ نسخة احتياطية قبل تغيير الجهاز أو مسح بيانات المتصفح.</p>' +
          '<div style="display:grid;gap:8px;margin-top:12px">' +
            '<button type="button" class="btn" id="export-data">' + BK.icon('download') + 'تصدير نسخة احتياطية (JSON)</button>' +
            '<label class="btn" style="cursor:pointer">' + BK.icon('upload') + 'استيراد نسخة احتياطية<input type="file" id="import-data" accept="application/json,.json" style="display:none"></label>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="row" style="margin-top:16px;gap:10px;flex-wrap:wrap"><button class="btn btn-gold btn-lg" type="submit">' + BK.icon('check') + 'حفظ الإعدادات</button>' +
        '<span class="tiny muted">التغييرات تُطبق فورًا على صفحة الحجز</span></div>' +
      '</form>' +
      '<div class="card card-pad danger-zone" style="margin-top:20px"><div class="card-head"><span class="section-title"><span class="bar" style="background:var(--danger)"></span>منطقة الخطر</span></div>' +
        '<p class="small muted">إعادة ضبط التطبيق تحذف كل الحجوزات والخدمات وتعيد البيانات التجريبية.</p>' +
        '<button class="btn btn-danger" id="reset-data" style="margin-top:10px">' + BK.icon('trash') + 'إعادة ضبط البيانات</button></div>';
  };

  function bindSettings() {
    var st = BK.state;
    document.querySelectorAll('[data-sw]').forEach(function (sw) {
      sw.addEventListener('click', function () {
        var k = sw.getAttribute('data-sw');
        st.settings[k] = st.settings[k] === false;
        sw.classList.toggle('on', st.settings[k] !== false);
      });
    });
    var form = document.getElementById('settings-form');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form;
      var name = f.businessName.value.trim();
      if (name.length < 2) return BK.toast('اسم النشاط مطلوب', 'err');
      var wa = f.whatsapp.value.replace(/\D/g, '');
      if (wa.length < 8) return BK.toast('رقم واتساب غير صحيح (بصيغة دولية)', 'err');
      var pin = f.ownerPin.value.trim();
      if (!/^\d{4,8}$/.test(pin)) return BK.toast('رمز الدخول 4 إلى 8 أرقام', 'err');
      st.settings.businessName = name;
      st.settings.tagline = f.tagline.value.trim();
      st.settings.whatsapp = wa;
      st.settings.phone = f.phone.value.trim();
      st.settings.address = f.address.value.trim();
      st.settings.slotMinutes = Math.max(5, Number(f.slotMinutes.value) || 30);
      st.settings.currency = f.currency.value.trim() || 'ج.م';
      st.settings.minLeadMinutes = Math.max(0, Number(f.minLeadMinutes.value) || 0);
      st.settings.maxAdvanceDays = Math.max(1, Math.min(365, Number(f.maxAdvanceDays.value) || 45));
      st.settings.codePrefix = (f.codePrefix.value.trim().toUpperCase() || 'BK').slice(0, 4);
      st.settings.ownerPin = pin;
      BK.save(); A.render(); BK.toast('تم حفظ الإعدادات', 'ok');
    });
    var exp = document.getElementById('export-data');
    if (exp) exp.addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(BK.state, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'booking-backup-' + C.dateKey(new Date()) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      BK.toast('تم تصدير النسخة الاحتياطية', 'ok');
    });
    var imp = document.getElementById('import-data');
    if (imp) imp.addEventListener('change', function () {
      var file = imp.files && imp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(String(reader.result));
          if (!data || !Array.isArray(data.services)) throw new Error('bad');
          BK.confirm({ title: 'استيراد النسخة؟', okText: 'استيراد', body: 'سيتم استبدال كل البيانات الحالية بمحتوى الملف.' }).then(function (ok) {
            if (!ok) return;
            BK.state = C.normalize(data);
            BK.save(); A.render(); BK.toast('تم استيراد البيانات', 'ok');
          });
        } catch (err) { BK.toast('الملف غير صالح', 'err'); }
      };
      reader.readAsText(file);
    });
    var reset = document.getElementById('reset-data');
    if (reset) reset.addEventListener('click', function () {
      BK.confirm({ title: 'إعادة ضبط كل البيانات؟', danger: true, okText: 'نعم، اضبط', body: 'سيتم حذف كل الحجوزات والخدمات والإعدادات واستعادة البيانات التجريبية.' }).then(function (ok) {
        if (!ok) return;
        BK.resetData(); A.render(); BK.toast('تمت إعادة الضبط', 'ok');
      });
    });
  }

  A.bindTab = function (tab) {
    if (tab === 'services') bindServices();
    if (tab === 'hours') bindHours();
    if (tab === 'settings') bindSettings();
  };
})();
