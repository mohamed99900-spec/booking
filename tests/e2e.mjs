/* اختبار التدفق الكامل في متصفح حقيقي (Chrome عبر CDP) */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8137/';
const SHOTS = process.env.SHOTS_DIR || '/downloads/shots';
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let passed = 0;
const fails = [];
async function step(name, fn) {
  try { await fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { fails.push(name + ': ' + e.message); console.log('  ✗ ' + name + '\n      ' + e.message); }
}

/* ---------- عميل CDP بسيط ---------- */
class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.sessionId = null; this.errors = []; }
  static async connect(port) {
    let info;
    for (let i = 0; i < 40; i++) {
      try { info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; }
      catch { await sleep(250); }
    }
    if (!info) throw new Error('Chrome did not start');
    const ws = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const c = new CDP(ws);
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { resolve, reject } = c.pending.get(msg.id);
        c.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.method + ' ' + JSON.stringify(msg.error)));
        else resolve(msg.result);
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        c.errors.push((d.exception && d.exception.description) || d.text);
      }
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        c.errors.push('console.error: ' + msg.params.args.map((a) => a.value || a.description || '').join(' '));
      }
    };
    return c;
  }
  send(method, params = {}, sessionId = this.sessionId) {
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    this.ws.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
}

/* ---------- الاختبار ---------- */
(async () => {
  mkdirSync(SHOTS, { recursive: true });
  const profile = '/tmp/chrome-e2e-' + Date.now();
  const chrome = spawn('google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu',
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
    '--remote-debugging-port=' + PORT, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: 'ignore' });

  const cdp = await CDP.connect(PORT);
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  cdp.sessionId = sessionId;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    const orig = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (arg) {
      if (arg && typeof arg === 'object') return orig.call(this, Object.assign({}, arg, { behavior: 'instant' }));
      return orig.call(this, arg);
    };
    const st = window.scrollTo;
    window.scrollTo = function (a, b) {
      if (a && typeof a === 'object') return st.call(window, Object.assign({}, a, { behavior: 'instant' }));
      return st.call(window, a, b);
    };
  })();` });

  const js = async (expr) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('JS: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
    return r.result.value;
  };
  const shot = async (name, opts = {}) => {
    if (opts.width) await cdp.send('Emulation.setDeviceMetricsOverride', { width: opts.width, height: opts.height, deviceScaleFactor: 1, mobile: !!opts.mobile });
    const r = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!opts.full });
    writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(r.data, 'base64'));
    if (opts.width) await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  };
  const goto = async (url) => {
    const wantAdmin = url.includes('#/admin');
    const sel = wantAdmin ? '.dash, .pin-screen' : '.topbar';
    await cdp.send('Page.navigate', { url });
    for (let i = 0; i < 60; i++) {
      await sleep(150);
      const ok = await js(`document.readyState === 'complete' && !!document.querySelector(${JSON.stringify(sel)}) && location.href === ${JSON.stringify(url)}`).catch(() => false);
      if (ok) return;
    }
    throw new Error('page did not load: ' + url);
  };
  const settle = async () => {
    let last = -1;
    for (let i = 0; i < 15; i++) {
      const y = await js('window.scrollY');
      if (y === last) return;
      last = y; await sleep(90);
    }
  };
  const rect = (sel) => js(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return null; el.scrollIntoView({block:'center',behavior:'instant'}); const r=el.getBoundingClientRect(); return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),w:r.width,h:r.height};})()`);
  const hit = (sel, r) => js(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); const t=document.elementFromPoint(${r.x},${r.y}); return !!(t && (t===el || el.contains(t) || t.contains(el)));})()`);
  const click = async (sel) => {
    await settle();
    for (let attempt = 0; attempt < 8; attempt++) {
      const r = await rect(sel);
      if (!r) throw new Error('العنصر غير موجود: ' + sel);
      await sleep(60);
      const r2 = await rect(sel);
      if (await hit(sel, r2)) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r2.x, y: r2.y });
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r2.x, y: r2.y, button: 'left', clickCount: 1 });
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r2.x, y: r2.y, button: 'left', clickCount: 1 });
        await sleep(140);
        return;
      }
      await sleep(120);
    }
    // احتياطي: نقرة برمجية إن كان العنصر مغطى
    const ok = await js(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return false; el.click(); return true;})()`);
    if (!ok) throw new Error('تعذر النقر على: ' + sel);
    await sleep(140);
  };
  const type = async (sel, text) => {
    await click(sel);
    const focused = await js(`(()=>{const a=document.activeElement; return !!(a && a.matches && a.matches(${JSON.stringify(sel)}));})()`);
    if (!focused) {
      const diag = await js(`(()=>{const el=document.querySelector(${JSON.stringify(sel)}); const r=el.getBoundingClientRect(); const t=document.elementFromPoint(r.x+r.width/2, r.y+r.height/2); return {rect:{x:r.x,y:r.y,w:r.width,h:r.height}, scrollY:window.scrollY, at: t? t.tagName+'.'+t.className+'#'+t.id : null, active: document.activeElement? document.activeElement.tagName+'#'+document.activeElement.id : null};})()`);
      await shot('debug-type-fail');
      throw new Error('لم يتم تفعيل الحقل: ' + sel + ' ' + JSON.stringify(diag));
    }
    await cdp.send('Input.insertText', { text });
    await sleep(60);
    const val = await js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); return e? e.value : null;})()`);
    if (val !== text) throw new Error('لم تُكتب القيمة في ' + sel + ': ' + JSON.stringify(val));
  };
  const text = (sel) => js(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); return e? e.textContent.trim() : null;})()`);
  const exists = (sel) => js(`!!document.querySelector(${JSON.stringify(sel)})`);
  const count = (sel) => js(`document.querySelectorAll(${JSON.stringify(sel)}).length`);

  console.log('\nصفحة العميل');
  await goto(BASE);
  await js('localStorage.clear(); sessionStorage.clear(); location.reload(); true').catch(() => {});
  await sleep(900);
  await goto(BASE);

  await step('تحميل الصفحة الرئيسية والخدمات', async () => {
    assert.ok(await exists('.topbar'), 'لا يوجد شريط علوي');
    assert.equal(await count('.service-card'), 5, 'عدد الخدمات');
    assert.ok((await text('.hero h1')).includes('احجز'), 'عنوان الهيرو');
    const bar = await text('.demo-bar');
    assert.ok(bar && bar.includes('نسخة تجريبية') && bar.includes('ليس حجزًا حقيقيًا'), 'شريط النسخة التجريبية: ' + bar);
  });
  await shot('01-client-hero');

  await step('اختيار الخدمة يعرض التقويم', async () => {
    await click('[data-service="s1"]');
    assert.ok(await exists('.cal-grid'), 'التقويم لم يظهر');
    assert.ok(await js(`document.querySelector('[data-service="s1"]').classList.contains('selected')`), 'الخدمة غير محددة');
  });

  const day = await js(`(()=>{const els=[...document.querySelectorAll('.cal-day[data-date]:not([disabled])')]; return els.length? els[els.length-1].dataset.date : null;})()`);
  assert.ok(day, 'لا يوجد يوم متاح');

  await step('اختيار اليوم يعرض الأوقات المتاحة', async () => {
    await click(`[data-date="${day}"]`);
    assert.ok(await count('[data-slot]') > 0, 'لا توجد أوقات');
    assert.ok((await text('.cal-title')).length > 3);
  });

  const firstSlot = await js(`document.querySelector('[data-slot]').dataset.slot`);
  await step('اختيار الوقت يحدّث الملخص', async () => {
    await click(`[data-slot="${firstSlot}"]`);
    assert.ok(await js(`document.querySelector('[data-slot="${firstSlot}"]').classList.contains('selected')`));
    const sum = await text('.summary');
    assert.ok(sum.includes('قص وتصفيف'), 'اسم الخدمة في الملخص');
    assert.ok(!(await js(`document.getElementById('go-submit').disabled`)), 'زر المتابعة معطّل');
  });
  await shot('02-client-selected');

  await step('تعبئة البيانات وإتمام الحجز', async () => {
    await type('#f-name', 'عميل تجريبي 21');
    await type('#f-phone', '01000000021');
    await type('#f-note', 'ملاحظة تجريبية');
    await click('#submit-booking');
    await sleep(300);
    assert.ok(await exists('.confirm-card'), 'شاشة التأكيد لم تظهر');
  });

  const code1 = await text('.code-box .code');
  await step('شاشة التأكيد تعرض رقم حجز وبيانات صحيحة', async () => {
    assert.match(code1, /^BK-[A-Z0-9]{5}$/, 'صيغة رقم الحجز: ' + code1);
    const receipt = await text('.receipt');
    assert.ok(receipt.includes('عميل تجريبي 21'), 'اسم العميل');
    assert.ok(receipt.includes('01000000021'), 'رقم الموبايل');
    assert.ok(receipt.includes('مؤكد'), 'حالة الحجز');
    const demoNote = await text('.demo-note');
    assert.ok(demoNote && demoNote.includes('نسخة تجريبية'), 'تنبيه التجربة بجانب رقم الحجز');
    const wa = await js(`document.querySelector('.btn-wa').href`);
    assert.ok(wa.startsWith('https://wa.me/') && decodeURIComponent(wa).includes(code1), 'رابط واتساب');
  });
  await shot('03-client-confirmation');

  await step('الوقت المحجوز يختفي من الأوقات المتاحة', async () => {
    await click('#new-booking');
    await click('[data-service="s1"]');
    await click(`[data-date="${day}"]`);
    const slots = await js(`[...document.querySelectorAll('[data-slot]')].map(e=>e.dataset.slot)`);
    assert.ok(!slots.includes(firstSlot), 'الوقت ' + firstSlot + ' ما زال معروضًا');
    assert.ok(slots.length > 0, 'بقية الأوقات موجودة');
  });

  await step('منع التعارض نهائيًا عند محاولة الحجز المباشر', async () => {
    const res = await js(`(()=>{const r=BK.Core.createAppointment(BK.state,{serviceId:'s1',date:'${day}',time:'${firstSlot}',name:'محاولة تكرار',phone:'01000000000'},new Date()); return {ok:r.ok,code:r.code,msg:r.message};})()`);
    assert.equal(res.ok, false);
    assert.equal(res.code, 'conflict');
    assert.ok(res.msg.includes('لم يعد متاحًا'), res.msg);
    assert.equal(await js(`BK.state.appointments.filter(a=>a.time==='${firstSlot}' && a.date==='${day}').length`), 1);
  });

  console.log('\nلوحة المالك');
  await goto(BASE + '#/admin');
  await step('شاشة رمز الدخول', async () => {
    assert.ok(await exists('.pin-screen'), 'شاشة الرمز');
    await type('#pin-input', '9999');
    await click('#pin-form button[type="submit"]');
    assert.ok((await text('#pin-err')).includes('غير صحيح'), 'رسالة خطأ للرمز');
    await type('#pin-input', '1234');
    await click('#pin-form button[type="submit"]');
    await sleep(200);
    assert.ok(await exists('.dash'), 'الدخول لم ينجح');
  });
  await shot('04-admin-overview');

  await step('الحجز الجديد يظهر في لوحة المالك', async () => {
    await goto(BASE + '#/admin/appointments');
    await click('[data-view="all"]');
    const body = await js('document.body.innerText');
    assert.ok(body.includes(code1), 'رقم الحجز غير ظاهر في اللوحة');
    assert.ok(body.includes('عميل تجريبي 21'));
  });
  await shot('05-admin-appointments');

  await step('إلغاء الموعد من اللوحة', async () => {
    const id = await js(`(()=>{const a=BK.state.appointments.find(x=>x.code==='${code1}'); return a? a.id : null;})()`);
    assert.ok(id, 'لم يتم العثور على الحجز في الحالة');
    await click(`[data-act="cancel"][data-id="${id}"]`);
    await sleep(200);
    assert.ok(await exists('.modal'), 'نافذة التأكيد');
    await click('.modal-actions [data-act="1"]');
    await sleep(300);
    const st = await js(`BK.state.appointments.find(x=>x.id==='${id}').status`);
    assert.equal(st, 'cancelled');
  });

  await step('الوقت يعود متاحًا بعد الإلغاء', async () => {
    await goto(BASE + '#/');
    await click('[data-service="s1"]');
    await click(`[data-date="${day}"]`);
    const slots = await js(`[...document.querySelectorAll('[data-slot]')].map(e=>e.dataset.slot)`);
    assert.ok(slots.includes(firstSlot), 'الوقت لم يعد متاحًا');
  });

  console.log('\nالطلبات المعلّقة والتأكيد');
  await goto(BASE + '#/admin/settings');
  await step('إيقاف التأكيد التلقائي من الإعدادات', async () => {
    await click('[data-sw="autoConfirm"]');
    await click('#settings-form button[type="submit"]');
    await sleep(200);
    assert.equal(await js('BK.state.settings.autoConfirm'), false);
  });

  const day2 = day;
  await goto(BASE + '#/');
  await step('حجز جديد يصل بحالة "بانتظار التأكيد"', async () => {
    await click('[data-service="s1"]');
    await click(`[data-date="${day2}"]`);
    await click(`[data-slot="${firstSlot}"]`);
    await type('#f-name', 'عميل تجريبي 22');
    await type('#f-phone', '01000000022');
    await click('#submit-booking');
    await sleep(300);
    const receipt = await text('.receipt');
    assert.ok(receipt.includes('بانتظار التأكيد'), receipt);
  });
  const code2 = await text('.code-box .code');
  await shot('06-client-pending');

  await step('تأكيد الموعد من اللوحة', async () => {
    await goto(BASE + '#/admin/appointments');
    await click('[data-view="all"]');
    const id = await js(`(()=>{const a=BK.state.appointments.find(x=>x.code==='${code2}'); return a? a.id : null;})()`);
    await click(`[data-act="confirm"][data-id="${id}"]`);
    await sleep(250);
    assert.equal(await js(`BK.state.appointments.find(x=>x.id==='${id}').status`), 'confirmed');
  });

  console.log('\nإعادة الجدولة');
  await step('نقل الموعد إلى وقت آخر من نافذة إعادة الجدولة', async () => {
    const id = await js(`(()=>{const a=BK.state.appointments.find(x=>x.code==='${code2}'); return a.id;})()`);
    await click(`[data-act="reschedule"][data-id="${id}"]`);
    await sleep(250);
    assert.ok(await exists('.modal [data-rs-slot]'), 'نافذة إعادة الجدولة');
    const other = await js(`(()=>{const els=[...document.querySelectorAll('.modal [data-rs-slot]')]; const t=els.filter(e=>e.dataset.rsSlot!=='${firstSlot}').pop(); return t? t.dataset.rsSlot : null;})()`);
    assert.ok(other, 'لا يوجد وقت بديل');
    await click(`.modal [data-rs-slot="${other}"]`);
    await click('.modal-actions [data-act="1"]');
    await sleep(350);
    const a = await js(`(()=>{const a=BK.state.appointments.find(x=>x.code==='${code2}'); return {time:a.time,date:a.date,status:a.status,history:a.history? a.history.length:0};})()`);
    assert.equal(a.time, other);
    assert.equal(a.status, 'confirmed');
    assert.equal(a.history, 1);
  });
  await shot('07-admin-after-reschedule');

  await step('الوقت القديم متاح والجديد محجوز', async () => {
    await goto(BASE + '#/');
    await click('[data-service="s1"]');
    await click(`[data-date="${day}"]`);
    const slots = await js(`[...document.querySelectorAll('[data-slot]')].map(e=>e.dataset.slot)`);
    assert.ok(slots.includes(firstSlot), 'الوقت القديم غير متاح');
  });

  console.log('\nساعات العمل والإجازات والخدمات');
  await step('إضافة إجازة تغلق اليوم في تقويم العميل', async () => {
    const target = await js(`(()=>{const els=[...document.querySelectorAll('.cal-day[data-date]:not([disabled])')]; return els[els.length-1].dataset.date;})()`);
    await goto(BASE + '#/admin/hours');
    await js(`(()=>{const f=document.getElementById('holiday-form'); f.date.value='${target}'; f.reason.value='اختبار إجازة'; f.dispatchEvent(new Event('submit',{cancelable:true})); return true;})()`);
    await sleep(300);
    assert.equal(await js(`BK.state.holidays.length`), 1);
    await goto(BASE + '#/');
    await click('[data-service="s1"]');
    const disabled = await js(`(()=>{const el=document.querySelector('[data-date="${target}"]'); return el? el.disabled : null;})()`);
    assert.equal(disabled, true, 'يوم الإجازة يجب أن يكون معطّلًا');
  });

  await step('إضافة خدمة جديدة تظهر للعميل', async () => {
    await goto(BASE + '#/admin/services');
    await click('#add-service');
    await sleep(200);
    await type('#svc-form [name="name"]', 'تنظيف بشرة عميق');
    await js(`(()=>{const f=document.getElementById('svc-form'); f.duration.value='75'; f.price.value='600'; return true;})()`);
    await click('.modal-actions [data-act="1"]');
    await sleep(300);
    assert.equal(await js(`BK.state.services.length`), 6);
    await goto(BASE + '#/');
    assert.equal(await count('.service-card'), 6);
    const t = await text('.services-grid');
    assert.ok(t.includes('تنظيف بشرة عميق'));
  });

  await step('إعادة ضبط البيانات ترجع الوضع الأصلي', async () => {
    await goto(BASE + '#/admin/settings');
    await click('#reset-data');
    await sleep(200);
    await click('.modal-actions [data-act="1"]');
    await sleep(300);
    assert.equal(await js('BK.state.services.length'), 5);
    assert.equal(await js('BK.state.appointments.length'), 9);
  });

  console.log('\nالإحصائيات والتصميم');
  await goto(BASE + '#/admin/stats');
  await step('صفحة الإحصائيات تعرض المؤشرات والرسم', async () => {
    assert.equal(await count('.kpi'), 4);
    assert.ok(await count('.chart .col') >= 14);
    const t = await text('.dash-main');
    assert.ok(t.includes('الأكثر طلبًا'));
    assert.ok(t.includes('توزيع الحالات'));
  });
  await shot('08-admin-stats');
  await shot('09-admin-mobile', { width: 390, height: 844, mobile: true });

  await goto(BASE + '#/admin/hours');
  await shot('10-admin-hours');
  await goto(BASE + '#/admin/services');
  await shot('11-admin-services');
  await goto(BASE + '#/admin/settings');
  await shot('12-admin-settings');

  await goto(BASE + '#/');
  await step('العرض على الجوال', async () => {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(300);
    const overflow = await js('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    assert.ok(overflow <= 1, 'تمرير أفقي غير مقصود: ' + overflow);
    await click('[data-service="s2"]');
    await sleep(200);
    await js('window.scrollTo(0, 0)');
    await sleep(150);
    await shot('13-client-mobile', { width: 390, height: 844, mobile: true });
    await js(`document.getElementById('step-when').scrollIntoView({block:'start',behavior:'instant'})`);
    await sleep(200);
    await shot('13b-client-mobile-when', { width: 390, height: 844, mobile: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  });

  console.log('\nالعمل بدون إنترنت (PWA)');
  await step('تسجيل Service Worker وتخزين الملفات', async () => {
    await goto(BASE);
    await js(`navigator.serviceWorker.ready.then(r=>!!r.active)`);
    const reg = await js(`navigator.serviceWorker.getRegistration().then(r=>!!r)`);
    assert.equal(reg, true, 'Service Worker غير مسجل');
    const cached = await js(`caches.keys().then(k=>k.length)`);
    assert.ok(cached > 0, 'لا يوجد كاش');
  });
  await step('إعادة التحميل بدون إنترنت', async () => {
    await cdp.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await cdp.send('Page.navigate', { url: BASE });
    await sleep(1500);
    const has = await js(`!!document.querySelector('.topbar') && document.querySelectorAll('.service-card').length === 5`).catch(() => false);
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    assert.equal(has, true, 'التطبيق لم يعمل بدون إنترنت');
  });
  await shot('14-client-offline');

  await step('لا أخطاء JavaScript في الصفحة', async () => {
    assert.deepEqual(cdp.errors, [], cdp.errors.join(' | '));
  });

  console.log('\n' + (fails.length ? '✗ فشل ' + fails.length + ' اختبارًا من ' + (passed + fails.length) : '✓ نجح ' + passed + ' اختبار تدفق كامل'));
  if (fails.length) console.log(fails.map((f) => '  - ' + f).join('\n'));

  cdp.ws.close();
  chrome.kill('SIGKILL');
  try { rmSync(profile, { recursive: true, force: true }); } catch {}
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('خطأ غير متوقع:', e); process.exit(2); });
