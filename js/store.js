// KarBaar AI — Core Store, Ledger, DemandIQ & Financial Integrity Engine
(function (root) {
  'use strict';

  function callGlobalFn(name) {
    const args = Array.prototype.slice.call(arguments, 1);
    const fn = (typeof globalThis !== 'undefined' && typeof globalThis[name] === 'function')
      ? globalThis[name]
      : (typeof window !== 'undefined' && typeof window[name] === 'function' ? window[name] : null);
    if (!fn) return undefined;
    return fn.apply(null, args);
  }
  const resetListeners = [];
  function onReset(fn) {
    if (typeof fn === 'function' && !resetListeners.includes(fn)) {
      resetListeners.push(fn);
    }
  }
  function notifyUI() {
    callGlobalFn('renderAll');
  }
  function notifyToast(msg, type) {
    callGlobalFn('showToast', msg, type);
  }
  function confirmAction(msg) {
    if (typeof confirm === 'function') return confirm(msg);
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') return window.confirm(msg);
    return true;
  }

  // ================= HELPERS (Bangla digits, Dhaka time, safe HTML) =================
  const BN_D = '০১২৩৪৫৬৭৮৯';
  const toBn = v => String(v).replace(/\d/g, d => BN_D[d]);
  const toEn = s => String(s == null ? '' : s).replace(/[০-৯]/g, d => String(BN_D.indexOf(d)));
  const escapeHtml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtBDT = n => '৳ ' + toBn(Number(n || 0).toLocaleString('en-IN'));
  const fmtNum = n => toBn(String(Math.round(Number(n) * 10) / 10));

  const DHAKA_TZ = 'Asia/Dhaka';
  const BN_WEEKDAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

  // Always computed in Asia/Dhaka, never in the device's own timezone
  function dhakaParts(date) {
    const f = new Intl.DateTimeFormat('en-US', {
      timeZone: DHAKA_TZ, year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', hourCycle: 'h23', weekday: 'short'
    });
    const o = {};
    f.formatToParts(date || new Date()).forEach(p => { o[p.type] = p.value; });
    return {
      y: +o.year, m: +o.month, d: +o.day, h: (+o.hour) % 24, min: +o.minute,
      wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday)
    };
  }
  // offset = 0 today, 1 tomorrow, -1 yesterday (Dhaka calendar days)
  function dhakaDayInfo(offset) {
    const p = dhakaParts();
    const dt = new Date(Date.UTC(p.y, p.m - 1, p.d) + (offset || 0) * 86400000);
    return { wd: dt.getUTCDay(), d: dt.getUTCDate(), m: dt.getUTCMonth(), y: dt.getUTCFullYear() };
  }
  function dayLabel(offset) {
    const x = dhakaDayInfo(offset);
    return BN_WEEKDAYS[x.wd] + ', ' + toBn(x.d) + ' ' + BN_MONTHS[x.m] + ' ' + toBn(x.y);
  }
  function dayName(offset) { return BN_WEEKDAYS[dhakaDayInfo(offset).wd]; }
  function dhakaDayNumber(ms) { // whole Dhaka day count for a timestamp
    const p = dhakaParts(new Date(ms));
    return Date.UTC(p.y, p.m - 1, p.d) / 86400000;
  }
  function daysUntilFriday() { return (5 - dhakaDayInfo(0).wd + 7) % 7; }
  function timeOfDayBn(h) { return h < 5 ? 'রাত' : h < 12 ? 'সকাল' : h < 16 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত'; }
  function clockLabel() {
    const p = dhakaParts();
    const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
    return timeOfDayBn(p.h) + ' ' + toBn(h12) + ':' + toBn(String(p.min).padStart(2, '0'));
  }

  // Seasonal calendar (Hijri dates are approximate and depend on moon sighting)
  const SEASON_EVENTS = [
    { key: 'ramadan', name: 'রমজান শুরু (আনুমানিক)', date: '2027-02-08' },
    { key: 'eidfitr', name: 'ঈদুল ফিতর (আনুমানিক)', date: '2027-03-10' },
    { key: 'boishakh', name: 'পহেলা বৈশাখ', date: '2027-04-14' },
    { key: 'eidadha', name: 'ঈদুল আজহা (আনুমানিক)', date: '2027-05-17' }
  ];
  function upcomingEvents(limitDays) {
    const p = dhakaParts();
    const today = Date.UTC(p.y, p.m - 1, p.d);
    return SEASON_EVENTS.map(ev => {
      const [y, m, d] = ev.date.split('-').map(Number);
      return { key: ev.key, name: ev.name, days: Math.round((Date.UTC(y, m - 1, d) - today) / 86400000) };
    }).filter(e => e.days >= 0 && e.days <= (limitDays || 200));
  }
  function isWinterSeason() { const m = dhakaParts().m; return m === 12 || m === 1 || m === 2; }

  // ----------------- LocalStorage State Engine -----------------
  const DATA_VER = 'karbaar_v3_nov2026_prices';
  const LS = { stats: 'karbaar_stats', tx: 'karbaar_transactions', baki: 'karbaar_baki', inv: 'karbaar_inventory', sales: 'karbaar_saleslog', mode: 'karbaar_mode', undo: 'karbaar_undo', idempotency: 'karbaar_idempotency' };

  function lsGet(key, fallback) {
    if (typeof localStorage === 'undefined') return fallback;
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { console.warn('LocalStorage load error:', key, e); return fallback; }
  }
  function lsSet(key, val) {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.setItem(key, val); } catch (e) {}
  }
  function lsRemove(key) {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.removeItem(key); } catch (e) {}
  }

  function getIdempotencyRegistry() {
    return lsGet(LS.idempotency, {});
  }
  function recordIdempotencyKey(key) {
    if (!key || typeof localStorage === 'undefined') return;
    try {
      const reg = getIdempotencyRegistry();
      reg[key] = Date.now();
      const cutoff = Date.now() - 7 * 86400000;
      for (const k in reg) {
        if (reg[k] < cutoff) delete reg[k];
      }
      localStorage.setItem(LS.idempotency, JSON.stringify(reg));
    } catch (e) { console.error('Idempotency save error:', e); }
  }
  function isIdempotencyKeyExecuted(key) {
    if (!key) return false;
    const reg = getIdempotencyRegistry();
    return !!reg[key];
  }

  const DEFAULT_STATS = { sales: 14500, footfall: 125, profit: 6300, baki: 5800, collectedBaki: 12400 };

  // timestamp (ms) of "N Dhaka days ago at hh:mm" (Dhaka is UTC+6, no DST)
  function tsAgo(days, hour, minute) {
    const p = dhakaParts();
    const dhakaMidnightUtc = Date.UTC(p.y, p.m - 1, p.d) - 6 * 3600000;
    return dhakaMidnightUtc - days * 86400000 + (hour * 60 + minute) * 60000;
  }
  function makeDefaultTransactions() {
    return [
      { ts: tsAgo(0, 13, 15), desc: 'কাউন্টার নগদ বিক্রি (দুপুর)', cat: 'মুদি সামগ্রী', type: 'income', amount: 5200 },
      { ts: tsAgo(0, 10, 30), desc: 'আড়ত থেকে চাল ও মসলা ক্রয়', cat: 'পণ্য ক্রয়', type: 'expense', amount: 6500 },
      { ts: tsAgo(0, 9, 0), desc: 'সকালবেলা কাউন্টার বিক্রি', cat: 'মুদি সামগ্রী', type: 'income', amount: 9300 },
      { ts: tsAgo(1, 20, 45), desc: 'দোকানের বিদ্যুৎ বিল পরিশোধ', cat: 'ইউটিলিটি বিল', type: 'expense', amount: 850 },
      { ts: tsAgo(1, 16, 20), desc: 'চিনি, চা পাতা ও বিস্কুট বিক্রি', cat: 'মুদি সামগ্রী', type: 'income', amount: 3100 }
    ];
  }
  function makeDefaultBaki() {
    return [
      { id: 'b1', name: 'রফিকুল ইসলাম (শিক্ষক)', phone: '01712345678', desc: 'চাল, তেল ও চিনি বাকি', amount: 2400, settled: false, createdAt: tsAgo(18, 12, 0) },
      { id: 'b2', name: 'আব্দুল মালেক ভাই', phone: '01823987654', desc: 'মসলা ও দুধের গুঁড়া', amount: 1600, settled: false, createdAt: tsAgo(7, 12, 0) },
      { id: 'b3', name: 'সালাম ভেন্ডার', phone: '01911223344', desc: 'ডিম ও সাবান ক্রয়', amount: 1800, settled: false, createdAt: tsAgo(16, 12, 0) }
    ];
  }
  const DEFAULT_INVENTORY = [
    { id: 'p1', name: 'তীর সয়াবিন তেল (১ লি.)', short: 'তেল', unit: 'বোতল', buy: 175, avgCost: 175, sell: 190, stock: 14, avgDaily: 3 },
    { id: 'p2', name: 'দেশি প্যাকেট চিনি (১ কেজি)', short: 'চিনি', unit: 'কেজি', buy: 132, avgCost: 132, sell: 145, stock: 7, avgDaily: 4 },
    { id: 'p3', name: 'মিনিকেট চাল (১ কেজি)', short: 'চাল', unit: 'কেজি', buy: 72, avgCost: 72, sell: 80, stock: 25, avgDaily: 5 },
    { id: 'p4', name: 'মিনিকেট চাল (৫০ কেজি বস্তা)', short: 'চাল বস্তা', unit: 'বস্তা', buy: 3600, avgCost: 3600, sell: 3850, stock: 12, avgDaily: 0.8 },
    { id: 'p5', name: 'দেশি মসুর ডাল (১ কেজি)', short: 'ডাল', unit: 'কেজি', buy: 130, avgCost: 130, sell: 145, stock: 18, avgDaily: 3 },
    { id: 'p6', name: 'তীর আটা (২ কেজি প্যাকেট)', short: 'আটা', unit: 'প্যাকেট', buy: 105, avgCost: 105, sell: 120, stock: 16, avgDaily: 2.5 }
  ];

  function makeDefaultSalesLog() {
    return [
      { ts: tsAgo(1, 11, 20), pid: 'p4', qty: 2 },
      { ts: tsAgo(3, 15, 0), pid: 'p4', qty: 1 },
      { ts: tsAgo(5, 10, 15), pid: 'p4', qty: 1 },
      { ts: tsAgo(0, 12, 10), pid: 'p1', qty: 4 },
      { ts: tsAgo(1, 17, 30), pid: 'p1', qty: 5 },
      { ts: tsAgo(2, 14, 45), pid: 'p1', qty: 6 },
      { ts: tsAgo(4, 9, 30), pid: 'p1', qty: 5 },
      { ts: tsAgo(0, 11, 0), pid: 'p2', qty: 6 },
      { ts: tsAgo(1, 16, 20), pid: 'p2', qty: 8 },
      { ts: tsAgo(2, 18, 0), pid: 'p2', qty: 7 },
      { ts: tsAgo(3, 10, 30), pid: 'p2', qty: 5 },
      { ts: tsAgo(0, 14, 0), pid: 'p3', qty: 10 },
      { ts: tsAgo(1, 12, 0), pid: 'p3', qty: 12 },
      { ts: tsAgo(2, 15, 30), pid: 'p3', qty: 8 },
      { ts: tsAgo(1, 10, 0), pid: 'p5', qty: 6 },
      { ts: tsAgo(2, 11, 30), pid: 'p5', qty: 5 },
      { ts: tsAgo(1, 14, 15), pid: 'p6', qty: 4 }
    ];
  }

  let stats = { ...DEFAULT_STATS };
  let transactionsList = makeDefaultTransactions();
  let bakiList = makeDefaultBaki();
  let inventory = DEFAULT_INVENTORY.map(p => ({ ...p }));
  let salesLog = []; // [{ ts, pid, qty }] — feeds the demand forecast
  let undoStack = []; // persistent undo journal

  // --- Store Identity (customizable, persisted in localStorage) ---
  const DEFAULT_STORE_PROFILE = { name: 'রহমান জেনারেল স্টোর', owner: 'রহমান ভাই', area: 'ঢাকা' };
  let storeProfile = { ...DEFAULT_STORE_PROFILE };
  function loadStoreProfile() {
    if (typeof localStorage === 'undefined') return;
    try { const v = localStorage.getItem('karbaar_store_profile'); if (v) storeProfile = { ...DEFAULT_STORE_PROFILE, ...JSON.parse(v) }; } catch (e) {}
  }
  function saveStoreProfile() {
    lsSet('karbaar_store_profile', JSON.stringify(storeProfile));
  }
  function getOwner() { return storeProfile.owner || 'ভাই'; }
  function getStoreName() { return storeProfile.name || 'আপনার দোকান'; }

  function loadInitialData() {
    let isUpgraded = false;
    try {
      isUpgraded = typeof localStorage !== 'undefined' && localStorage.getItem('karbaar_data_ver') === DATA_VER;
    } catch (e) {}

    stats = { ...DEFAULT_STATS, ...lsGet(LS.stats, {}) };
    transactionsList = lsGet(LS.tx, null) || makeDefaultTransactions();
    bakiList = lsGet(LS.baki, null) || makeDefaultBaki();

    if (!isUpgraded) {
      inventory = DEFAULT_INVENTORY.map(p => ({ ...p }));
      salesLog = makeDefaultSalesLog();
      lsSet('karbaar_data_ver', DATA_VER);
      saveToLocalStorage();
    } else {
      inventory = lsGet(LS.inv, null) || DEFAULT_INVENTORY.map(p => ({ ...p }));
      salesLog = lsGet(LS.sales, null) || makeDefaultSalesLog();
    }

    inventory.forEach(p => { if (p.avgCost === undefined) p.avgCost = p.buy; });
    undoStack = lsGet(LS.undo, []);
  }
  function saveToLocalStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(LS.stats, JSON.stringify(stats));
      localStorage.setItem(LS.tx, JSON.stringify(transactionsList));
      localStorage.setItem(LS.baki, JSON.stringify(bakiList));
      localStorage.setItem(LS.inv, JSON.stringify(inventory));
      localStorage.setItem(LS.sales, JSON.stringify(salesLog));
      localStorage.setItem(LS.undo, JSON.stringify(undoStack.slice(0, 50)));
    } catch (e) { console.error('LocalStorage save error:', e); }
  }
  function resetDemoData() {
    if (!confirmAction('আপনি কি সমস্ত ডেটা রিসেট করে কারবারের নমুনা (ডেমো) অবস্থায় ফিরে যেতে চান?')) return false;
    Object.values(LS).forEach(lsRemove);
    ['karbaar_data_ver', 'karbaar_store_profile', 'karbaar_chat_history'].forEach(lsRemove);
    storeProfile = { ...DEFAULT_STORE_PROFILE };
    const ran = new Set();
    resetListeners.forEach(fn => {
      ran.add(fn);
      try { fn(); } catch (e) {}
    });
    const globalClear = (typeof globalThis !== 'undefined' && typeof globalThis.clearChatHistory === 'function')
      ? globalThis.clearChatHistory
      : (typeof window !== 'undefined' && typeof window.clearChatHistory === 'function' ? window.clearChatHistory : null);
    if (globalClear && !ran.has(globalClear)) {
      try { globalClear(); } catch (e) {}
    }
    lsSet(LS.mode, 'demo');
    loadInitialData();
    callGlobalFn('applyStoreProfileToUI');
    notifyUI();
    notifyToast('নমুনা ডেটা আবার লোড হয়েছে।', 'success');
    return true;
  }
  function startFresh() {
    if (!confirmAction('নমুনা ডেটা মুছে আপনার নিজের দোকানের হিসাব খালি অবস্থা থেকে শুরু করবেন?')) return false;
    stats = { sales: 0, footfall: 0, profit: 0, baki: 0, collectedBaki: 0 };
    transactionsList = []; bakiList = []; inventory = []; salesLog = []; undoStack = [];
    lsSet(LS.mode, 'fresh');
    lsSet('karbaar_data_ver', DATA_VER);
    saveToLocalStorage();
    notifyUI();
    notifyToast('খালি অবস্থা থেকে শুরু করুন — প্রথমে "নতুন পণ্য যোগ করুন" চাপুন।', 'success');
    return true;
  }

  // Cash Drawer Reconciliation & Business Health Calculations
  function calcCashReconciliation() {
    let cashInSales = 0;
    let cashInBaki = 0;
    let cashOutPurchase = 0;
    let cashOutExpense = 0;

    transactionsList.forEach(t => {
      if (t.isCredit) return; // credit sales don't put physical cash in drawer yet
      if (t.type === 'income') {
        if (t.isBakiCollection || t.cat === 'বাকি আদায়') {
          cashInBaki += t.amount;
        } else {
          cashInSales += t.amount;
        }
      } else if (t.type === 'expense') {
        if (t.cat === 'পণ্য ক্রয়') {
          cashOutPurchase += t.amount;
        } else {
          cashOutExpense += t.amount;
        }
      }
    });

    const totalCashIn = cashInSales + cashInBaki;
    const totalCashOut = cashOutPurchase + cashOutExpense;
    const netCashDrawer = totalCashIn - totalCashOut;

    return {
      cashInSales,
      cashInBaki,
      cashOutPurchase,
      cashOutExpense,
      totalCashIn,
      totalCashOut,
      netCashDrawer
    };
  }

  function calcBusinessHealthScore() {
    const totalProds = inventory.length;
    let stockScore = 35;
    let stockMsg = '';
    if (totalProds > 0) {
      const sts = inventory.map(p => productStatus(p));
      const dangerCount = sts.filter(x => x.level === 'danger').length;
      const warnCount = sts.filter(x => x.level === 'warn').length;
      stockScore = Math.max(10, Math.round(35 - (dangerCount * 12 + warnCount * 5)));
      stockMsg = dangerCount > 0 ? toBn(dangerCount) + 'টি পণ্যের স্টক সংকট' : 'পণ্য মজুত সন্তোষজনক';
    } else {
      stockScore = 20;
      stockMsg = 'ইনভেন্টরিতে পণ্য নেই';
    }

    let bakiScore = 35;
    const sales = stats.sales || 0;
    const baki = stats.baki || 0;
    let bakiMsg = '';
    if (sales > 0) {
      const ratio = baki / sales;
      if (ratio <= 0.20) { bakiScore = 35; bakiMsg = 'বকেয়ার ঝুঁকি অতি কম'; }
      else if (ratio <= 0.40) { bakiScore = 25; bakiMsg = 'বকেয়া স্বাভাবিক মাত্রায়'; }
      else if (ratio <= 0.65) { bakiScore = 15; bakiMsg = 'বকেয়ার পরিমাণ বেশি'; }
      else { bakiScore = 8; bakiMsg = 'বকেয়ার ঝুঁকি অতিমাত্রায় বেশি'; }
    } else {
      bakiScore = baki > 0 ? 15 : 35;
      bakiMsg = baki > 0 ? 'বকেয়া আদায় জরুরি' : 'কোনো বকেয়া নেই';
    }

    let profitScore = 30;
    const profit = stats.profit || 0;
    let profitMsg = '';
    if (sales > 0) {
      const margin = profit / sales;
      if (margin >= 0.18) { profitScore = 30; profitMsg = 'মুনাফার মার্জিন চমৎকার (' + toBn(Math.round(margin * 100)) + '%)'; }
      else if (margin >= 0.10) { profitScore = 22; profitMsg = 'মুনাফা সন্তোষজনক (' + toBn(Math.round(margin * 100)) + '%)'; }
      else if (margin > 0) { profitScore = 14; profitMsg = 'মুনাফার মার্জিন কিছুটা কম'; }
      else { profitScore = 5; profitMsg = 'লোকসান ঝুঁকিতে'; }
    } else {
      profitScore = 20;
      profitMsg = 'বিক্রি শুরু হলে মার্জিন হিসাব হবে';
    }

    const score = Math.min(100, Math.max(0, stockScore + bakiScore + profitScore));
    const status = score >= 80 ? 'চমৎকার 🟢' : score >= 60 ? 'স্থিতিশীল 🟡' : score >= 40 ? 'সতর্কতা প্রয়োজন 🟠' : 'ঝুঁকিপূর্ণ 🔴';
    const summary = stockMsg + ', ' + bakiMsg + ' ও ' + profitMsg;
    return { score, status, summary, stockScore, bakiScore, profitScore };
  }

  function bakiAgeDays(item) {
    return item.createdAt ? Math.max(0, dhakaDayNumber(Date.now()) - dhakaDayNumber(item.createdAt)) : null;
  }

  function avgDailySales(p) {
    const since = Date.now() - 14 * 86400000;
    const entries = salesLog.filter(s => s.pid === p.id && s.ts >= since);
    if (entries.length) {
      const days = new Set(entries.map(s => dhakaDayNumber(s.ts))).size;
      if (days >= 3) {
        const first = Math.min.apply(null, entries.map(s => s.ts));
        const span = Math.max(1, Math.min(14, Math.ceil((Date.now() - first) / 86400000)));
        return { value: entries.reduce((a, s) => a + s.qty, 0) / span, source: 'learned' };
      }
    }
    return { value: Number(p.avgDaily) || 0, source: 'manual' };
  }
  function productStatus(p) {
    const a = avgDailySales(p);
    const daysLeft = a.value > 0 ? p.stock / a.value : Infinity;
    const level = (p.stock <= 0 || daysLeft <= 2) ? 'danger' : daysLeft <= 5 ? 'warn' : 'ok';
    const suggest = a.value > 0 ? Math.max(0, Math.ceil(a.value * 7 - p.stock)) : 0; // cover 7 days
    return { avg: a.value, source: a.source, daysLeft, level, suggest };
  }
  function daysLeftText(d) {
    if (!isFinite(d)) return 'বিক্রির ডেটা নেই';
    if (d < 1) return '১ দিনের কম';
    return 'প্রায় ' + toBn(Math.floor(d)) + ' দিন';
  }

  function plainCustomerName(n) { return String(n || '').replace(/\([^)]*\)/g, '').trim(); }

  function normalizeUnitStr(u) {
    if (!u) return '';
    u = String(u).toLowerCase().trim();
    if (['কেজি', 'কে.জি', 'কে.জি.', 'kg', 'কেজির'].includes(u)) return 'কেজি';
    if (['গ্রাম', 'গ্রাম.', 'gm', 'g', 'গ্রামের'].includes(u)) return 'গ্রাম';
    if (['পোয়া', 'পোয়া', 'পোয়ার', 'পোয়ার'].includes(u)) return 'পোয়া';
    if (['লিটার', 'লি.', 'ltr', 'লিটারের'].includes(u)) return 'লিটার';
    if (['মি.লি.', 'মি.লি', 'মিলি', 'ml'].includes(u)) return 'মিলি';
    if (['বোতল', 'বোতলের'].includes(u)) return 'বোতল';
    if (['বস্তা', 'বস্তার'].includes(u)) return 'বস্তা';
    if (['পিস', 'টা', 'টি'].includes(u)) return 'পিস';
    return u;
  }

  function collectBaki(index, partialAmount, note) {
    const b = bakiList[index];
    if (!b || b.settled) return { ok: false, error: 'বকেয়া রেকর্ডটি পাওয়া যায়নি বা ইতিমধ্যে পরিশোধিত।' };
    if (b.originalAmount === undefined) b.originalAmount = b.amount;
    if (!b.payments) b.payments = [];
    const requestedPay = parseFloat(toEn(String(partialAmount)));
    if (isNaN(requestedPay) || !isFinite(requestedPay) || requestedPay <= 0) return { ok: false, error: 'আদায়ের টাকার পরিমাণ ০-এর বেশি ও সীমিত সংখ্যা হতে হবে।' };
    if (requestedPay > b.amount) return { ok: false, error: 'আদায়ের পরিমাণ বর্তমান বকেয়ার (' + fmtBDT(b.amount) + ') চেয়ে বেশি হতে পারে না।' };

    const pay = Math.round(requestedPay * 100) / 100;
    const wasSettled = b.settled;
    b.amount = Math.round((b.amount - pay) * 100) / 100;
    b.payments.push({ ts: Date.now(), amount: pay, note: note || 'বকেয়া আদায়' });
    if (b.amount <= 0) {
      b.amount = 0;
      b.settled = true;
    }
    stats.baki = Math.max(0, Math.round((stats.baki - pay) * 100) / 100);
    stats.collectedBaki = Math.round(((stats.collectedBaki ?? 0) + pay) * 100) / 100;

    const now = Date.now();
    const txId = 'tx_' + now + '_' + Math.random().toString(36).slice(2, 8);
    const bakiTx = {
      id: txId,
      ts: now,
      desc: b.name + '-এর বাকি আদায়' + (b.settled ? ' (সম্পূর্ণ)' : ' (আংশিক)'),
      cat: 'বাকি আদায়',
      type: 'income',
      amount: pay,
      isBakiCollection: true
    };
    transactionsList.unshift(bakiTx);

    undoStack.push({
      type: 'baki_collect',
      bakiId: b.id,
      payAmount: pay,
      txId: bakiTx.id,
      txTs: bakiTx.ts,
      wasSettled
    });

    saveToLocalStorage();
    notifyUI();
    notifyToast(b.name + '-এর ' + fmtBDT(pay) + ' আদায় হিসেবে সংরক্ষিত হয়েছে!' + (b.settled ? ' (সম্পূর্ণ পরিশোধ)' : ' (অবশিষ্ট ' + fmtBDT(b.amount) + ')'), 'success');
    return { ok: true, pay, settled: b.settled, tx: bakiTx };
  }

  // single place that changes ledger + stock + stats (used by the form AND by confirmed AI entries)
  function commitTransaction({ desc, type, amount, cat, prod, qty, isBakiCollection, isCredit }) {
    if (typeof amount !== 'number' || isNaN(amount) || !isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'লেনদেনের টাকার পরিমাণ অবশ্যই ০-এর বেশি ও সীমিত সংখ্যা হতে হবে।' };
    }
    const now = Date.now();
    const txId = 'tx_' + now + '_' + Math.random().toString(36).slice(2, 8);
    if (transactionsList.some(t => t.id === txId)) {
      return { ok: false, error: 'ডুপ্লিকেট ট্রানজ্যাকশন আইডি শনাক্ত হয়েছে।' };
    }

    const tx = { id: txId, ts: now, desc, cat, type, amount };
    let cost = 0;
    let prevStock = null;
    let prevAvgCost = null;

    if (prod) {
      if (typeof qty !== 'number' || isNaN(qty) || !isFinite(qty) || qty <= 0) {
        return { ok: false, error: 'পণ্যের পরিমাণ অবশ্যই ০-এর বেশি ও সীমিত সংখ্যা হতে হবে।' };
      }
      prevStock = prod.stock;
      prevAvgCost = prod.avgCost !== undefined ? prod.avgCost : prod.buy;

      if (type === 'income') {
        if (qty > prod.stock) {
          return { ok: false, error: prod.name + '-এর স্টক মাত্র ' + fmtNum(prod.stock) + ' ' + prod.unit + ' — অপর্যাপ্ত স্টকের কারণে বিক্রি এন্ট্রি করা যাবে না।' };
        }
        prod.stock = Math.round((prod.stock - qty) * 100) / 100;
        salesLog.push({ ts: now, pid: prod.id, qty });
        cost = Math.round(prevAvgCost * qty);
      } else if (cat === 'পণ্য ক্রয়') {
        const purchaseUnitCost = amount / qty;
        const currentStock = Math.max(0, prod.stock);
        const newStock = Math.round((currentStock + qty) * 100) / 100;
        // Weighted Average Cost calculation:
        const newAvgCost = newStock > 0 ? Math.round(((currentStock * prevAvgCost) + (qty * purchaseUnitCost)) / newStock * 100) / 100 : purchaseUnitCost;
        prod.avgCost = newAvgCost;
        prod.stock = newStock;
        tx.prevAvgCost = prevAvgCost;
        tx.newAvgCost = newAvgCost;
      }
      Object.assign(tx, { pid: prod.id, pname: prod.short || prod.name, qty, unit: prod.unit });
    }

    if (isCredit) tx.isCredit = true;
    if (isBakiCollection) tx.isBakiCollection = true;
    transactionsList.unshift(tx);

    let calculatedProfit = null;
    if (type === 'income') {
      if (!isBakiCollection) {
        stats.sales += amount;
        stats.footfall = (stats.footfall || 0) + 1;
        // Real profit calculation: revenue minus historical weighted average cost.
        // For unknown products without cost basis, profit is reported as unknown (null, never fake 15%)
        if (prod && qty > 0) {
          calculatedProfit = amount - cost;
          stats.profit += calculatedProfit;
          tx.calculatedProfit = calculatedProfit;
          tx.profitUnknown = false;
        } else {
          calculatedProfit = null;
          tx.calculatedProfit = null;
          tx.profitUnknown = true;
        }
      }
    } else if (cat !== 'পণ্য ক্রয়') {
      stats.profit -= amount; // shop operating expenses reduce profit
    }

    undoStack.push({
      type: 'transaction',
      txId: tx.id,
      txTs: tx.ts,
      prodId: prod ? prod.id : null,
      prevStock,
      prevAvgCost,
      amount,
      txType: type,
      cat,
      calculatedProfit,
      profitUnknown: !!tx.profitUnknown,
      isBakiCollection: !!isBakiCollection,
      salesLogAdded: (type === 'income' && prod && qty > 0)
    });

    saveToLocalStorage();
    notifyUI();
    return { ok: true, tx };
  }

  function undoLastAction() {
    if (!undoStack.length) {
      notifyToast('বাতিল (Undo) করার মতো কোনো সাম্প্রতিক এন্ট্রি নেই।', 'info');
      return { ok: false, message: getOwner() + ', বাতিল (Undo) করার মতো কোনো সাম্প্রতিক এন্ট্রি নেই।' };
    }
    const item = undoStack.pop();

    if (item.type === 'transaction') {
      const idx = item.txId ? transactionsList.findIndex(t => t.id === item.txId) : transactionsList.findIndex(t => t.ts === item.txTs);
      if (idx !== -1) transactionsList.splice(idx, 1);

      if (item.prodId && item.prevStock !== null) {
        const prod = inventory.find(p => p.id === item.prodId);
        if (prod) {
          prod.stock = item.prevStock;
          if (item.prevAvgCost !== undefined && item.prevAvgCost !== null) {
            prod.avgCost = item.prevAvgCost;
          }
        }
      }

      if (item.salesLogAdded && (item.txTs || item.txId)) {
        const sIdx = salesLog.findIndex(s => (item.txTs && s.ts === item.txTs));
        if (sIdx !== -1) salesLog.splice(sIdx, 1);
      }

      if (item.txType === 'income' && !item.isBakiCollection) {
        stats.sales = Math.max(0, stats.sales - item.amount);
        stats.footfall = Math.max(0, (stats.footfall ?? 0) - 1);
        stats.profit -= (item.calculatedProfit || 0);
      } else if (item.cat !== 'পণ্য ক্রয়' && item.txType !== 'income') {
        stats.profit += item.amount;
      }
    } else if (item.type === 'credit_sale') {
      const idx = item.txId ? transactionsList.findIndex(t => t.id === item.txId) : transactionsList.findIndex(t => t.ts === item.txTs);
      if (idx !== -1) transactionsList.splice(idx, 1);

      if (item.prodId && item.prevStock !== null) {
        const prod = inventory.find(p => p.id === item.prodId);
        if (prod) prod.stock = item.prevStock;
      }
      if (item.txTs) {
        const sIdx = salesLog.findIndex(s => s.ts === item.txTs);
        if (sIdx !== -1) salesLog.splice(sIdx, 1);
      }
      stats.sales = Math.max(0, stats.sales - item.amount);
      stats.footfall = Math.max(0, (stats.footfall ?? 0) - 1);
      stats.profit -= (item.calculatedProfit || 0);
      stats.baki = Math.max(0, stats.baki - item.amount);

      const b = item.bakiId ? bakiList.find(x => x.id === item.bakiId) : bakiList.find(x => !x.settled && plainCustomerName(x.name) === plainCustomerName(item.customer));
      if (b) {
        if (item.isNewCustomer) {
          const bIdx = bakiList.indexOf(b);
          if (bIdx !== -1) bakiList.splice(bIdx, 1);
        } else {
          b.amount = Math.max(0, Math.round((b.amount - item.amount) * 100) / 100);
          if (typeof item.prevDesc === 'string') b.desc = item.prevDesc;
        }
      }
    } else if (item.type === 'baki_add') {
      const b = bakiList.find(x => x.id === item.bakiId);
      if (b) {
        if (item.isNew) {
          const bIdx = bakiList.indexOf(b);
          if (bIdx !== -1) bakiList.splice(bIdx, 1);
        } else {
          b.amount = Math.max(0, Math.round((b.amount - item.amountAdded) * 100) / 100);
          if (typeof item.prevDesc === 'string') b.desc = item.prevDesc;
        }
      }
      stats.baki = Math.max(0, Math.round((stats.baki - item.amountAdded) * 100) / 100);
    } else if (item.type === 'baki_collect') {
      const b = bakiList.find(x => x.id === item.bakiId);
      if (b) {
        b.amount = Math.round((b.amount + item.payAmount) * 100) / 100;
        b.settled = item.wasSettled;
        if (b.payments && b.payments.length > 0) b.payments.pop();
      }
      stats.baki += item.payAmount;
      stats.collectedBaki = Math.max(0, Math.round(((stats.collectedBaki ?? 0) - item.payAmount) * 100) / 100);
      const idx = item.txId ? transactionsList.findIndex(t => t.id === item.txId) : transactionsList.findIndex(t => t.ts === item.txTs);
      if (idx !== -1) transactionsList.splice(idx, 1);
    }

    saveToLocalStorage();
    notifyUI();
    notifyToast('সর্বশেষ এন্ট্রি সফলভাবে বাতিল (Undo) করা হয়েছে।', 'info');
    return {
      ok: true,
      message: 'ঠিক আছে ' + getOwner() + ' — আপনার অনুরোধে শেষ এন্ট্রিটি বাতিল (Undo) করা হয়েছে এবং হিসাব ও স্টক পূর্বের অবস্থায় ফিরিয়ে আনা হয়েছে।'
    };
  }

  function addBakiEntry(name, amount, desc) {
    if (typeof amount !== 'number' || isNaN(amount) || !isFinite(amount) || amount <= 0) {
      return { ok: false, error: 'বকেয়ার পরিমাণ অবশ্যই ০-এর বেশি ও সীমিত সংখ্যা হতে হবে।' };
    }
    const plain = plainCustomerName(name);
    const ex = bakiList.find(b => !b.settled && plainCustomerName(b.name) === plain);
    if (ex) {
      const prevAmount = ex.amount;
      const prevDesc = ex.desc;
      ex.amount = Math.round((ex.amount + amount) * 100) / 100;
      ex.desc = ((ex.desc ? ex.desc + '; ' : '') + desc).slice(0, 120);
      stats.baki = Math.round((stats.baki + amount) * 100) / 100;
      return { ok: true, entry: ex, isNew: false, prevAmount, prevDesc, amountAdded: amount };
    } else {
      const newEntry = {
        id: 'b_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        name,
        phone: '',
        desc,
        amount: Math.round(amount * 100) / 100,
        originalAmount: Math.round(amount * 100) / 100,
        payments: [],
        settled: false,
        createdAt: Date.now()
      };
      bakiList.unshift(newEntry);
      stats.baki = Math.round((stats.baki + amount) * 100) / 100;
      return { ok: true, entry: newEntry, isNew: true, prevAmount: 0, amountAdded: amount };
    }
  }

  function validateResolvedAction(r) {
    if (!r || typeof r !== 'object') return { ok: false, error: 'অকার্যকর এন্ট্রি ডেটা।' };
    if (!r.type) return { ok: false, error: 'এন্ট্রির ধরন নির্ধারিত নেই।' };

    if (r.type === 'sale') {
      if (r.prod && r.prod.id) {
        const prod = inventory.find(p => p.id === r.prod.id);
        if (!prod) return { ok: false, error: 'ইনভেন্টরিতে পণ্যটি খুঁজে পাওয়া যায়নি।' };
        if (typeof r.qty !== 'number' || !isFinite(r.qty) || isNaN(r.qty) || r.qty <= 0) return { ok: false, error: (prod.short || prod.name) + '-এর পরিমাণ শূন্য বা অকার্যকর।' };
        if (r.qty > prod.stock) return { ok: false, error: prod.name + '-এর পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ' + fmtNum(prod.stock) + ' ' + prod.unit + ')।' };
        if (typeof r.amount !== 'number' || !isFinite(r.amount) || isNaN(r.amount) || r.amount <= 0) return { ok: false, error: 'বিক্রয়ের টাকার পরিমাণ সঠিক নয়।' };

        // Unit compatibility validation
        if (r.unit) {
          const uIn = normalizeUnitStr(r.unit);
          const pUnit = normalizeUnitStr(prod.unit);
          if (pUnit === 'কেজি' && ['লিটার', 'মিলি', 'বোতল'].includes(uIn)) {
            return { ok: false, error: prod.name + ' কেজিতে হিসাব করা হয়, লিটারে নয় — সঠিক একক (কেজি) উল্লেখ করে বলুন।' };
          }
          if (pUnit === 'বোতল' && ['কেজি', 'গ্রাম', 'পোয়া'].includes(uIn)) {
            return { ok: false, error: prod.name + ' বোতলে হিসাব করা হয়, কেজিতে নয় — বোতল উল্লেখ করে বলুন।' };
          }
        }
      } else {
        if (r.prod !== null && r.prod !== undefined) return { ok: false, error: 'ইনভেন্টরিতে পণ্যটি খুঁজে পাওয়া যায়নি।' };
        if (typeof r.amount !== 'number' || !isFinite(r.amount) || isNaN(r.amount) || r.amount <= 0) return { ok: false, error: 'বিক্রয়ের টাকার পরিমাণ সঠিক নয়।' };
      }
    } else if (r.type === 'credit_sale') {
      if (!r.prod || !r.prod.id) return { ok: false, error: 'পণ্য নির্ধারিত করা হয়নি।' };
      const prod = inventory.find(p => p.id === r.prod.id);
      if (!prod) return { ok: false, error: 'ইনভেন্টরিতে পণ্যটি খুঁজে পাওয়া যায়নি।' };
      if (typeof r.qty !== 'number' || !isFinite(r.qty) || isNaN(r.qty) || r.qty <= 0) return { ok: false, error: (prod.short || prod.name) + '-এর পরিমাণ শূন্য বা অকার্যকর।' };
      if (r.qty > prod.stock) return { ok: false, error: prod.name + '-এর পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ' + fmtNum(prod.stock) + ' ' + prod.unit + ')।' };
      if (typeof r.amount !== 'number' || !isFinite(r.amount) || isNaN(r.amount) || r.amount <= 0) return { ok: false, error: 'বিক্রয়ের টাকার পরিমাণ সঠিক নয়।' };

      // Unit compatibility validation
      if (r.unit) {
        const uIn = normalizeUnitStr(r.unit);
        const pUnit = normalizeUnitStr(prod.unit);
        if (pUnit === 'কেজি' && ['লিটার', 'মিলি', 'বোতল'].includes(uIn)) {
          return { ok: false, error: prod.name + ' কেজিতে হিসাব করা হয়, লিটারে নয় — সঠিক একক (কেজি) উল্লেখ করে বলুন।' };
        }
        if (pUnit === 'বোতল' && ['কেজি', 'গ্রাম', 'পোয়া'].includes(uIn)) {
          return { ok: false, error: prod.name + ' বোতলে হিসাব করা হয়, কেজিতে নয় — বোতল উল্লেখ করে বলুন।' };
        }
      }
      if (!r.customer || !r.customer.trim()) return { ok: false, error: 'বাকি বিক্রির ক্ষেত্রে ক্রেতার নাম আবশ্যক।' };
    } else if (r.type === 'purchase') {
      if (!r.prod || !r.prod.id) return { ok: false, error: 'ক্রয়ের জন্য পণ্য নির্ধারিত নেই।' };
      const prod = inventory.find(p => p.id === r.prod.id);
      if (!prod) return { ok: false, error: 'ইনভেন্টরিতে পণ্যটি খুঁজে পাওয়া যায়নি।' };
      if (typeof r.qty !== 'number' || !isFinite(r.qty) || isNaN(r.qty) || r.qty <= 0) return { ok: false, error: (prod.short || prod.name) + '-এর ক্রয়ের পরিমাণ শূন্য বা অকার্যকর।' };
      if (typeof r.amount !== 'number' || !isFinite(r.amount) || isNaN(r.amount) || r.amount <= 0) return { ok: false, error: 'ক্রয়ের টাকার পরিমাণ সঠিক নয়।' };
    } else if (r.type === 'expense') {
      if (typeof r.amount !== 'number' || !isFinite(r.amount) || isNaN(r.amount) || r.amount <= 0) return { ok: false, error: 'খরচের টাকার পরিমাণ সঠিক নয়।' };
      if (!r.note || !r.note.trim()) return { ok: false, error: 'খরচের বিবরণ প্রয়োজন।' };
    } else if (r.type === 'baki_add') {
      if (!r.customer || !r.customer.trim()) return { ok: false, error: 'বাকি খাতার জন্য ক্রেতার নাম আবশ্যক।' };
      if (typeof r.amount !== 'number' || !isFinite(r.amount) || isNaN(r.amount) || r.amount <= 0) return { ok: false, error: 'বকেয়া টাকার পরিমাণ সঠিক নয়।' };
    } else if (r.type === 'baki_collect') {
      const b = bakiList.find(x => x.id === r.bakiId && !x.settled);
      if (!b) return { ok: false, error: 'পরিশোধের জন্য উক্ত বকেয়া রেকর্ডটি পাওয়া যায়নি।' };
      if (typeof r.amount !== 'number' || !isFinite(r.amount) || isNaN(r.amount) || r.amount <= 0) return { ok: false, error: 'আদায়ের টাকার পরিমাণ সঠিক নয়।' };
      if (r.amount > b.amount) return { ok: false, error: 'আদায়ের পরিমাণ বকেয়ার (' + fmtBDT(b.amount) + ') চেয়ে বেশি হতে পারে না।' };
    } else {
      return { ok: false, error: 'অজ্ঞাত এন্ট্রি ধরন: ' + r.type };
    }
    return { ok: true };
  }

  function validateBatchActions(actionsList) {
    if (!Array.isArray(actionsList) || !actionsList.length) {
      return { ok: false, error: 'কোনো লেনদেন এন্ট্রি পাওয়া যায়নি।' };
    }

    // 1. Validate individual fields for each action
    for (let i = 0; i < actionsList.length; i++) {
      const val = validateResolvedAction(actionsList[i]);
      if (!val.ok) return { ok: false, error: (actionsList.length > 1 ? 'এন্ট্রি #' + toBn(i + 1) + ': ' : '') + val.error, index: i };
    }

    // 2. Cumulative Stock Projection across the batch
    const projectedStock = {};
    inventory.forEach(p => { projectedStock[p.id] = Number(p.stock) || 0; });

    for (let i = 0; i < actionsList.length; i++) {
      const a = actionsList[i];
      if (a.prod && a.prod.id) {
        const pid = a.prod.id;
        const currentProj = projectedStock[pid] !== undefined ? projectedStock[pid] : 0;
        if (a.type === 'purchase') {
          // Restock increases projected stock for later sales in the same batch
          projectedStock[pid] = Math.round((currentProj + a.qty) * 100) / 100;
        } else if (a.type === 'sale' || a.type === 'credit_sale') {
          if (a.qty > currentProj) {
            const prodName = a.prod.short || a.prod.name;
            const unit = a.prod.unit || '';
            return {
              ok: false,
              error: prodName + '-এর পর্যাপ্ত স্টক নেই। ব্যাচের মোট চাহিদা ' + fmtNum(a.qty) + ' ' + unit + ', কিন্তু অবশিষ্ট প্রজেক্টেড স্টক মাত্র ' + fmtNum(Math.max(0, currentProj)) + ' ' + unit + '।',
              cumulativeShortage: true,
              productId: pid,
              index: i
            };
          }
          projectedStock[pid] = Math.round((currentProj - a.qty) * 100) / 100;
        }
      }
    }

    return { ok: true, projectedStock };
  }

  // returns { ok, error }
  function applyResolved(r) {
    if (r._failExecution) {
      return { ok: false, error: r._failExecutionMsg || 'সিস্টেম রানটাইম ত্রুটি (সিমুলেশন)' };
    }
    if (r.type === 'sale') {
      if (!r.prod) {
        return commitTransaction({ desc: (r.note ? r.note + ' ' : 'নগদ ') + 'বিক্রি (AI এন্ট্রি)', type: 'income', amount: r.amount, cat: 'মুদি পণ্য' });
      }
      return commitTransaction({ desc: (r.prod.short || r.prod.name) + ' বিক্রি (AI এন্ট্রি)', type: 'income', amount: r.amount, cat: 'মুদি পণ্য', prod: r.prod, qty: r.qty });
    }
    if (r.type === 'purchase') return commitTransaction({ desc: (r.prod.short || r.prod.name) + ' ক্রয় (AI এন্ট্রি)', type: 'expense', amount: r.amount, cat: 'পণ্য ক্রয়', prod: r.prod, qty: r.qty });
    if (r.type === 'expense') return commitTransaction({ desc: r.note + ' (AI এন্ট্রি)', type: 'expense', amount: r.amount, cat: r.cat || 'দোকান খরচ' });
    if (r.type === 'credit_sale') {
      const p = inventory.find(x => x.id === r.prod.id);
      if (!p) return { ok: false, error: 'পণ্যটি ইনভেন্টরিতে পাওয়া যায়নি।' };
      if (r.qty > p.stock) return { ok: false, error: p.name + '-এর স্টক মাত্র ' + fmtNum(p.stock) + ' ' + p.unit + ' — এর বেশি বাকি বিক্রি সম্ভব নয়।' };

      const prevStock = p.stock;
      p.stock = Math.round((p.stock - r.qty) * 100) / 100;
      const now = Date.now();
      salesLog.push({ ts: now, pid: p.id, qty: r.qty });

      const costBasis = p.avgCost !== undefined ? p.avgCost : p.buy;
      const calculatedProfit = r.amount - Math.round(costBasis * r.qty);
      const txId = 'tx_' + now + '_' + Math.random().toString(36).slice(2, 8);
      const tx = {
        id: txId,
        ts: now,
        desc: (p.short || p.name) + ' বাকি বিক্রি (' + r.customer + ')',
        cat: 'মুদি পণ্য',
        type: 'income',
        amount: r.amount,
        pid: p.id,
        pname: p.short || p.name,
        qty: r.qty,
        unit: p.unit,
        isCredit: true
      };
      transactionsList.unshift(tx);
      stats.sales += r.amount;
      stats.footfall = (stats.footfall || 0) + 1;
      stats.profit += calculatedProfit;

      const bakiRes = addBakiEntry(r.customer, r.amount, (p.short || p.name) + ' ' + fmtNum(r.qty) + ' ' + p.unit);

      undoStack.push({
        type: 'credit_sale',
        txId: tx.id,
        txTs: tx.ts,
        prodId: p.id,
        prevStock,
        amount: r.amount,
        customer: r.customer,
        calculatedProfit,
        isNewCustomer: bakiRes.isNew,
        bakiId: bakiRes.entry.id,
        prevDesc: bakiRes.prevDesc
      });

      saveToLocalStorage();
      notifyUI();
      return { ok: true, tx };
    }
    if (r.type === 'baki_add') {
      const bakiRes = addBakiEntry(r.customer, r.amount, 'AI এন্ট্রি');
      if (!bakiRes.ok) return bakiRes;
      undoStack.push({
        type: 'baki_add',
        bakiId: bakiRes.entry.id,
        amountAdded: r.amount,
        isNew: bakiRes.isNew,
        prevDesc: bakiRes.prevDesc
      });
      saveToLocalStorage();
      notifyUI();
      return { ok: true };
    }
    if (r.type === 'baki_collect') {
      const bIdx = bakiList.findIndex(x => x.id === r.bakiId && !x.settled);
      if (bIdx === -1) return { ok: false, error: 'বকেয়াটি আর খোলা নেই বা পরিশোধিত হয়ে গেছে।' };
      return collectBaki(bIdx, r.amount, 'AI ভয়েস আদায়');
    }
    return { ok: false, error: 'অজানা এন্ট্রি ধরন।' };
  }

  // ----------------- Export JSON -----------------
  function exportDataJSON() {
    const data = {
      store: getStoreName(),
      owner: getOwner(),
      team: 'BugShikari',
      app: 'Karbaar',
      exportedAt: new Date().toISOString(),
      summary: {
        total_sales: stats.sales ?? 0,
        net_profit: stats.profit ?? 0,
        total_due_baki: stats.baki ?? 0,
        total_collected_baki: stats.collectedBaki ?? 0
      },
      transactions: transactionsList,
      baki_records: bakiList,
      inventory: inventory,
      sales_log: salesLog
    };
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `karbaar_ledger_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    notifyToast('সম্পূর্ণ লেজার ও বাকি ডেটা JSON আকারে ডাউনলোড হয়েছে!', 'success');
    return data;
  }

  const KarbaarStore = {
    DATA_VER, LS, DEFAULT_STATS, DEFAULT_INVENTORY, BN_D, DHAKA_TZ, BN_WEEKDAYS, BN_MONTHS, SEASON_EVENTS,
    toBn, toEn, escapeHtml, fmtBDT, fmtNum,
    dhakaParts, dhakaDayInfo, dayLabel, dayName, dhakaDayNumber, daysUntilFriday, timeOfDayBn, clockLabel,
    upcomingEvents, isWinterSeason,
    tsAgo, makeDefaultTransactions, makeDefaultBaki, makeDefaultSalesLog, lsGet,
    loadInitialData, saveToLocalStorage, resetDemoData, onReset, startFresh, exportDataJSON,
    loadStoreProfile, saveStoreProfile, getOwner, getStoreName,
    getIdempotencyRegistry, recordIdempotencyKey, isIdempotencyKeyExecuted,
    calcCashReconciliation, calcBusinessHealthScore, bakiAgeDays,
    avgDailySales, productStatus, daysLeftText,
    plainCustomerName, normalizeUnitStr,
    commitTransaction, addBakiEntry, collectBaki, undoLastAction,
    validateResolvedAction, validateBatchActions, applyResolved
  };

  const mutableKeys = {
    stats: () => stats, set_stats: v => { stats = v; },
    transactionsList: () => transactionsList, set_transactionsList: v => { transactionsList = v; },
    bakiList: () => bakiList, set_bakiList: v => { bakiList = v; },
    inventory: () => inventory, set_inventory: v => { inventory = v; },
    salesLog: () => salesLog, set_salesLog: v => { salesLog = v; },
    undoStack: () => undoStack, set_undoStack: v => { undoStack = v; },
    storeProfile: () => storeProfile, set_storeProfile: v => { storeProfile = v; }
  };

  ['stats', 'transactionsList', 'bakiList', 'inventory', 'salesLog', 'undoStack', 'storeProfile'].forEach(k => {
    Object.defineProperty(KarbaarStore, k, {
      enumerable: true,
      configurable: true,
      get: mutableKeys[k],
      set: mutableKeys['set_' + k]
    });
  });

  if (typeof window !== 'undefined') {
    window.KarbaarStore = KarbaarStore;
    Object.assign(window, {
      DATA_VER, LS, DEFAULT_STATS, DEFAULT_INVENTORY, BN_D, DHAKA_TZ, BN_WEEKDAYS, BN_MONTHS, SEASON_EVENTS,
      toBn, toEn, escapeHtml, fmtBDT, fmtNum,
      dhakaParts, dhakaDayInfo, dayLabel, dayName, dhakaDayNumber, daysUntilFriday, timeOfDayBn, clockLabel,
      upcomingEvents, isWinterSeason,
      tsAgo, makeDefaultTransactions, makeDefaultBaki, makeDefaultSalesLog, lsGet,
      loadInitialData, saveToLocalStorage, resetDemoData, onReset, startFresh, exportDataJSON,
      loadStoreProfile, saveStoreProfile, getOwner, getStoreName,
      getIdempotencyRegistry, recordIdempotencyKey, isIdempotencyKeyExecuted,
      calcCashReconciliation, calcBusinessHealthScore, bakiAgeDays,
      avgDailySales, productStatus, daysLeftText,
      plainCustomerName, normalizeUnitStr,
      commitTransaction, addBakiEntry, collectBaki, undoLastAction,
      validateResolvedAction, validateBatchActions, applyResolved
    });
    ['stats', 'transactionsList', 'bakiList', 'inventory', 'salesLog', 'undoStack', 'storeProfile'].forEach(k => {
      Object.defineProperty(window, k, {
        configurable: true,
        get: () => KarbaarStore[k],
        set: v => { KarbaarStore[k] = v; }
      });
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = KarbaarStore;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
