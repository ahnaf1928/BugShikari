// KarBaar AI — UI Views, Charts, Modals, Tables & App Lifecycle
(function (root) {
  'use strict';

  const Store = window.KarbaarStore;
  const AI = window.KarbaarAI;

  if (!Store || !AI) {
    throw new Error('KarbaarUI requires KarbaarStore and KarbaarAI to be loaded first.');
  }

  const {
    LS, toBn, toEn, escapeHtml, fmtBDT, fmtNum,
    dhakaParts, dayLabel, dhakaDayNumber, bakiAgeDays,
    productStatus, daysLeftText, calcCashReconciliation, calcBusinessHealthScore,
    loadInitialData, saveToLocalStorage, loadStoreProfile, saveStoreProfile, getOwner, getStoreName,
    commitTransaction, addBakiEntry, collectBaki
  } = Store;

  const {
    primeSpeech, speakBangla,
    loadChatHistory, saveChatHistory, setEngineStatus, probeAiBackend,
    renderActionCard, karbaarAnswer
  } = AI;

  // ----------------- Dark / Light Theme Toggle -----------------
  function toggleTheme() {
    const html = document.documentElement;
    if (html.classList.contains('dark')) {
      html.classList.remove('dark');
      html.classList.add('light');
      try { localStorage.setItem('karbaar-theme', 'light'); } catch (e) {}
    } else {
      html.classList.remove('light');
      html.classList.add('dark');
      try { localStorage.setItem('karbaar-theme', 'dark'); } catch (e) {}
    }
    updateChartTheme();
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  // ----------------- Tab Navigation -----------------
  function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));

    // Desktop nav button reset
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.remove('bg-brand-50', 'dark:bg-brand-950/70', 'text-brand-700', 'dark:text-brand-300', 'border', 'border-brand-200/60', 'dark:border-brand-800/60', 'font-bold', 'shadow-sm');
      btn.classList.add('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-50', 'dark:hover:bg-slate-800/60', 'hover:text-slate-900', 'dark:hover:text-white', 'font-medium');
    });

    // Mobile drawer nav button reset
    document.querySelectorAll('.mnav-btn').forEach(btn => {
      btn.classList.remove('bg-brand-50', 'dark:bg-brand-950/70', 'text-brand-700', 'dark:text-brand-300', 'border', 'border-brand-200/60', 'dark:border-brand-800/60', 'font-bold');
      btn.classList.add('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-50', 'dark:hover:bg-slate-800/60', 'font-medium');
    });

    // Mobile bottom dock nav button reset
    document.querySelectorAll('.bnav-btn').forEach(btn => {
      btn.classList.remove('text-brand-600', 'dark:text-brand-400', 'font-bold');
      btn.classList.add('text-slate-400', 'dark:text-slate-400', 'font-medium');
    });

    let targetTabId = 'tab-' + tabName;
    if (tabName === 'ledger') targetTabId = 'tab-transactions';

    const selectedTab = document.getElementById(targetTabId);
    const selectedNav = document.getElementById('nav-' + tabName);
    const selectedMNav = document.getElementById('mnav-' + tabName);
    const selectedBNav = document.getElementById('bnav-' + tabName);

    if (selectedTab) selectedTab.classList.remove('hidden');

    const titles = {
      dashboard: 'ড্যাশবোর্ড',
      transactions: 'লেনদেন ও হিসাব',
      ledger: 'লেনদেন ও হিসাব',
      baki: 'বাকি খাতা',
      inventory: 'পণ্য ও মজুদ',
      advice: 'ব্যবসার পরামর্শ',
      'ai-advisor': 'Karbaar AI সহকারী',
      architecture: 'সিস্টেম সেটিংস ও আর্কিটেকচার'
    };
    const titleEl = document.getElementById('header-page-title');
    if (titleEl && titles[tabName]) titleEl.textContent = titles[tabName];

    if (selectedNav) {
      selectedNav.classList.remove('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-50', 'dark:hover:bg-slate-800/60', 'hover:text-slate-900', 'dark:hover:text-white', 'font-medium');
      selectedNav.classList.add('bg-brand-50', 'dark:bg-brand-950/70', 'text-brand-700', 'dark:text-brand-300', 'border', 'border-brand-200/60', 'dark:border-brand-800/60', 'font-bold', 'shadow-sm');
    }

    if (selectedMNav) {
      selectedMNav.classList.remove('text-slate-600', 'dark:text-slate-400', 'hover:bg-slate-50', 'dark:hover:bg-slate-800/60', 'font-medium');
      selectedMNav.classList.add('bg-brand-50', 'dark:bg-brand-950/70', 'text-brand-700', 'dark:text-brand-300', 'border', 'border-brand-200/60', 'dark:border-brand-800/60', 'font-bold');
    }

    if (selectedBNav) {
      selectedBNav.classList.remove('text-slate-400', 'font-medium');
      selectedBNav.classList.add('text-brand-600', 'dark:text-brand-400', 'font-bold');
    }

    // Automatically close mobile drawer if open
    if (window.innerWidth < 1024) {
      const sidebar = document.getElementById('mobile-sidebar');
      const backdrop = document.getElementById('mobile-sidebar-backdrop');
      if (sidebar && !sidebar.classList.contains('-translate-x-full')) {
        sidebar.classList.add('-translate-x-full', 'hidden');
        if (backdrop) backdrop.classList.add('hidden');
        document.body.style.overflow = '';
      }
    }
  }

  function toggleMobileSidebar() {
    const sidebar = document.getElementById('mobile-sidebar');
    const backdrop = document.getElementById('mobile-sidebar-backdrop');
    if (!sidebar) return;
    if (sidebar.classList.contains('-translate-x-full')) {
      sidebar.classList.remove('hidden', '-translate-x-full');
      if (backdrop) backdrop.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    } else {
      sidebar.classList.add('-translate-x-full', 'hidden');
      if (backdrop) backdrop.classList.add('hidden');
      document.body.style.overflow = '';
    }
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  // ----------------- Modals -----------------
  function openTransactionModal() { const m = document.getElementById('modal-transaction'); if (m) m.classList.remove('hidden'); }
  function closeTransactionModal() { const m = document.getElementById('modal-transaction'); if (m) m.classList.add('hidden'); }
  function openBakiModal() { const m = document.getElementById('modal-baki'); if (m) m.classList.remove('hidden'); }
  function closeBakiModal() { const m = document.getElementById('modal-baki'); if (m) m.classList.add('hidden'); }

  // ----------------- Toast Notification -----------------
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const bgClass = type === 'success'
      ? 'bg-emerald-600 text-white shadow-emerald-500/30'
      : (type === 'error' ? 'bg-rose-600 text-white shadow-rose-500/30' : 'bg-slate-900 text-white dark:bg-slate-800 dark:text-white shadow-slate-900/40');

    const iconName = type === 'success' ? 'check-circle' : (type === 'error' ? 'alert-circle' : 'info');
    toast.className = `${bgClass} px-4 py-3 rounded-2xl shadow-xl text-xs sm:text-sm font-bold flex items-center gap-2.5 transform transition-all duration-300 translate-y-[-12px] opacity-0 pointer-events-auto border border-white/20`;
    toast.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4 shrink-0"></i><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    if (typeof lucide !== 'undefined') lucide.createIcons();
    setTimeout(() => {
      toast.classList.remove('translate-y-[-12px]', 'opacity-0');
      toast.classList.add('translate-y-0', 'opacity-100');
    }, 20);
    setTimeout(() => {
      toast.classList.remove('translate-y-0', 'opacity-100');
      toast.classList.add('translate-y-[-12px]', 'opacity-0');
      setTimeout(() => toast.remove(), 350);
    }, 3500);
  }

  function renderAll() {
    renderTransactionsTable();
    renderBakiTable();
    renderInventory();
    renderAdvice();
    updateStatsUI();
  }

  function updateDemoBanner() {
    const el = document.getElementById('demo-banner');
    if (!el) return;
    let mode = 'demo';
    try { mode = localStorage.getItem(LS.mode) || 'demo'; } catch (e) {}
    el.classList.toggle('hidden', mode === 'fresh');
  }

  function updateBakiBadges() {
    const unsettled = Store.bakiList.filter(b => !b.settled).length;
    const countStr = unsettled > 0 ? toBn(unsettled) : '';
    ['baki-badge-sidebar', 'baki-badge-mobile'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.textContent = countStr; el.style.display = unsettled > 0 ? 'flex' : 'none'; }
    });
  }

  function updateStatsUI() {
    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
    set('stat-sales', fmtBDT(Store.stats.sales));
    set('stat-profit', fmtBDT(Store.stats.profit));
    set('stat-baki', fmtBDT(Store.stats.baki));
    const dueCustomers = (Store.bakiList || []).filter(b => b.amount > 0).length;
    set('stat-baki-customers', toBn(dueCustomers) + ' কাস্টমার');
    set('stat-footfall', toBn(Store.stats.footfall || 0) + ' জন');
    set('baki-total-card', fmtBDT(Store.stats.baki));
    set('baki-collected-card', fmtBDT(Store.stats.collectedBaki || 0));
    set('dash-collected', fmtBDT(Store.stats.collectedBaki || 0) + ' আদায়');
    const cb = document.getElementById('dash-collected-bar');
    if (cb) { const tot = (Store.stats.collectedBaki || 0) + (Store.stats.baki || 0); cb.style.width = (tot > 0 ? Math.round((Store.stats.collectedBaki || 0) / tot * 100) : 0) + '%'; }

    const cash = calcCashReconciliation();
    set('stat-cash-drawer', fmtBDT(cash.netCashDrawer));
    const cashBreak = document.getElementById('cash-drawer-breakdown');
    if (cashBreak) cashBreak.textContent = 'নগদ জমা ' + fmtBDT(cash.totalCashIn) + ' | মোট খরচ ' + fmtBDT(cash.totalCashOut);

    const health = calcBusinessHealthScore();
    set('stat-health-badge', health.status);
    const hBar = document.getElementById('stat-health-bar');
    if (hBar) {
      hBar.style.width = health.score + '%';
      hBar.className = 'h-full rounded-full transition-all duration-500 ' + (health.score >= 80 ? 'bg-emerald-500' : health.score >= 60 ? 'bg-brand-600' : health.score >= 40 ? 'bg-amber-500' : 'bg-rose-500');
    }
    set('stat-health-summary', 'স্কোর ' + toBn(health.score) + '/১০০ — ' + health.summary);

    updateBakiBadges();
    updateDemoBanner();
  }

  // ----------------- Transactions table + digital cash memo -----------------
  function txTimeLabel(it) {
    if (!it.ts) return it.time || '';
    const diff = dhakaDayNumber(Date.now()) - dhakaDayNumber(it.ts);
    const p = dhakaParts(new Date(it.ts));
    const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
    const clock = toBn(String(h12).padStart(2, '0')) + ':' + toBn(String(p.min).padStart(2, '0')) + ' ' + (p.h < 12 ? 'AM' : 'PM');
    const day = diff === 0 ? 'আজ' : diff === 1 ? 'গতকাল' : toBn(p.d) + ' ' + Store.BN_MONTHS[p.m - 1];
    return day + ', ' + clock;
  }

  function renderTransactionsTable() {
    const tbody = document.getElementById('transaction-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!Store.transactionsList.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="p-6 text-center text-sm text-slate-400">এখনো কোনো লেনদেন নেই। "নতুন এন্ট্রি যোগ করুন" চাপুন।</td></tr>';
      return;
    }
    Store.transactionsList.forEach((item, idx) => {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition';
      const isIncome = item.type === 'income';
      const extra = item.pname && item.qty ? ' <span class="text-[11px] text-slate-400">(' + escapeHtml(item.pname) + ' × ' + fmtNum(item.qty) + ')</span>' : '';
      tr.innerHTML =
        '<td class="p-3 text-slate-400 text-xs">' + escapeHtml(txTimeLabel(item)) + '</td>' +
        '<td class="p-3 font-bold text-slate-900 dark:text-white">' + escapeHtml(item.desc) + extra + '</td>' +
        '<td class="p-3"><span class="px-2.5 py-1 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-brand-600 dark:text-brand-400 text-xs font-semibold">' + escapeHtml(item.cat) + '</span></td>' +
        '<td class="p-3"><span class="' + (isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400') + ' font-bold text-xs flex items-center gap-1">' + (isIncome ? '↑ আয় (বিক্রি)' : '↓ খরচ') + '</span></td>' +
        '<td class="p-3 text-right font-black ' + (isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400') + '">' + (isIncome ? '+' : '-') + fmtBDT(item.amount) + '</td>' +
        '<td class="p-3 text-right">' + (isIncome ? '<button onclick="showReceipt(' + idx + ')" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold transition">রশিদ দেখুন</button>' : '') + '</td>';
      tbody.appendChild(tr);
    });
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  function showReceipt(idx) {
    const it = Store.transactionsList[idx];
    const box = document.getElementById('receipt-body');
    if (!it || !box) return;
    const memoNo = Store.transactionsList.length - idx;
    const qtyCell = it.qty ? fmtNum(it.qty) + (it.unit ? ' ' + escapeHtml(it.unit) : '') : '১';
    box.innerHTML =
      '<div class="text-center mb-3">' +
        '<img src="assets/karbaar-icon-192.png" alt="" class="w-10 h-10 mx-auto mb-1 rounded-lg">' +
        '<div class="text-xl font-black">' + escapeHtml(getStoreName()) + '</div>' +
        '<div class="text-xs text-slate-500">' + escapeHtml(Store.storeProfile.area || 'বাংলাদেশ') + ' · ক্যাশ মেমো</div>' +
      '</div>' +
      '<div class="flex justify-between text-xs text-slate-600 mb-3"><span>মেমো নং: ' + toBn(memoNo) + '</span><span>' + escapeHtml(txTimeLabel(it)) + '</span></div>' +
      '<table class="w-full text-sm border-t border-b border-slate-300">' +
        '<thead><tr class="text-xs text-slate-500"><th class="text-left py-2">বিবরণ</th><th class="text-center py-2">পরিমাণ</th><th class="text-right py-2">টাকা</th></tr></thead>' +
        '<tbody><tr><td class="py-2">' + escapeHtml(it.desc) + '</td><td class="text-center py-2">' + qtyCell + '</td><td class="text-right py-2">' + fmtBDT(it.amount) + '</td></tr></tbody>' +
      '</table>' +
      '<div class="flex justify-between font-black text-base mt-3"><span>সর্বমোট</span><span>' + fmtBDT(it.amount) + '</span></div>' +
      '<div class="mt-8 flex justify-between text-xs text-slate-500"><span>ক্রেতার স্বাক্ষর ______</span><span>বিক্রেতার স্বাক্ষর ______</span></div>' +
      '<div class="text-center text-xs text-slate-500 mt-4">ধন্যবাদ, আবার আসবেন।</div>';
    document.getElementById('modal-receipt').classList.remove('hidden');
  }
  function closeReceipt() { document.getElementById('modal-receipt').classList.add('hidden'); }
  function printReceipt() { window.print(); }

  // ----------------- Baki Khata (credit book) -----------------
  function renderBakiTable() {
    const tbody = document.getElementById('baki-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!Store.bakiList.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-sm text-slate-400">বাকি খাতা খালি। "নতুন কাস্টমার বাকি লিখুন" চাপুন।</td></tr>';
      return;
    }
    Store.bakiList.forEach((item, index) => {
      const tr = document.createElement('tr');
      tr.className = 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition';
      if (item.settled) tr.style.opacity = '0.45';
      const age = bakiAgeDays(item);
      const ageChip = age === null ? '' : ' <span class="ml-1 px-2 py-0.5 rounded-full text-[10px] font-bold ' + (age > 15 ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400') + '">' + toBn(age) + ' দিন</span>';
      tr.innerHTML =
        '<td class="p-3 font-bold text-slate-900 dark:text-white">' + escapeHtml(item.name) + '</td>' +
        '<td class="p-3 text-slate-400 font-mono text-xs">' + escapeHtml(toBn(item.phone || '')) + '</td>' +
        '<td class="p-3 text-slate-600 dark:text-slate-300 text-xs">' + escapeHtml(item.desc) + ageChip + '</td>' +
        '<td class="p-3 font-black text-rose-600 dark:text-rose-400">' + fmtBDT(item.amount) + '</td>' +
        '<td class="p-3 text-right"><div class="flex items-center justify-end gap-2">' +
          (!item.settled
            ? '<button onclick="sendReminderByIndex(' + index + ')" title="হোয়াটসঅ্যাপে তাগাদা পাঠান" class="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-bold transition flex items-center gap-1.5 border border-emerald-200/80 dark:border-emerald-800/80 shadow-sm"><i data-lucide="message-circle" class="w-3.5 h-3.5"></i><span class="hidden sm:inline">তাগাদা বার্তা</span></button>' +
              '<button onclick="openCollectBakiModal(' + index + ')" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold transition shadow-sm flex items-center gap-1"><i data-lucide="hand-coins" class="w-3.5 h-3.5"></i> আদায় হলো</button>'
            : '<span class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs font-bold">আদায় সম্পন্ন ✓</span>') +
        '</div></td>';
      tbody.appendChild(tr);
    });
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  function sendReminderByIndex(i) {
    const b = Store.bakiList[i];
    if (b) sendWhatsAppReminder(b.name, b.phone, b.amount, b.desc);
  }

  function sendWhatsAppReminder(name, phone, amount, desc) {
    let cleanPhone = toEn(phone || '').replace(/[^\d]/g, '');
    if (cleanPhone.startsWith('01')) cleanPhone = '88' + cleanPhone;
    else if (!cleanPhone.startsWith('880') && cleanPhone.length === 10) cleanPhone = '880' + cleanPhone;

    const plainName = String(name || '').replace(/\([^)]*\)/g, '').trim();
    const hasHonorific = /(ভাই|ভাইয়া|আপু|আপা|সাহেব|ম্যাডাম|ভেন্ডার)$/.test(plainName);
    const callName = plainName + (hasHonorific ? '' : ' ভাই');
    const reminderMsg = 'আসসালামু আলাইকুম ' + callName + ', ' + getStoreName() + ' থেকে বিনয়ের সাথে জানাচ্ছি যে আপনার পূর্বের বকেয়া ' + fmtBDT(amount) + (desc ? ' (' + desc + ')' : '') + ' পাওনা রয়েছে। সুবিধাজনক সময়ে পরিশোধ করলে দোকানের চলতি মূলধনে বিশেষ উপকার হয়। ধন্যবাদ!';

    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(reminderMsg).catch(() => {});
    if (cleanPhone.length < 11) { showToast('ফোন নম্বর সঠিক নয় — বার্তাটি কপি করা হয়েছে, নিজে পাঠিয়ে দিন।', 'error'); return; }
    showToast(plainName + '-এর তাগাদা বার্তা তৈরি ও কপি হয়েছে!', 'success');
    window.open('https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(reminderMsg), '_blank');
  }

  function openCollectBakiModal(index) {
    const b = Store.bakiList[index];
    if (!b || b.settled) return;
    document.getElementById('collect-baki-index').value = index;
    document.getElementById('collect-baki-cust-name').textContent = b.name;
    document.getElementById('collect-baki-cust-due').textContent = fmtBDT(b.amount);
    const payInput = document.getElementById('collect-baki-pay-amount');
    payInput.value = b.amount;
    payInput.max = b.amount;
    document.getElementById('collect-baki-note').value = '';
    document.getElementById('modal-collect-baki').classList.remove('hidden');
  }
  function closeCollectBakiModal() {
    document.getElementById('modal-collect-baki').classList.add('hidden');
  }

  function handleCollectBakiSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const idx = parseInt(document.getElementById('collect-baki-index').value, 10);
    const pay = parseFloat(toEn(document.getElementById('collect-baki-pay-amount').value));
    const note = document.getElementById('collect-baki-note').value.trim();
    if (isNaN(idx) || isNaN(pay) || !isFinite(pay) || pay <= 0) {
      showToast('আদায়ের টাকার পরিমাণ ০-এর বেশি হতে হবে।', 'error');
      return;
    }
    const res = collectBaki(idx, pay, note);
    if (!res || !res.ok) {
      showToast((res && res.error) || 'বাকি আদায় করা যায়নি।', 'error');
      return;
    }
    closeCollectBakiModal();
  }

  function handleBakiSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const name = document.getElementById('baki-name').value.trim();
    const phone = toEn(document.getElementById('baki-phone').value.trim());
    const amount = parseFloat(toEn(document.getElementById('baki-amount').value));
    const desc = document.getElementById('baki-desc').value.trim();
    if (!name || !desc || isNaN(amount) || !isFinite(amount) || amount <= 0) {
      showToast('অনুগ্রহ করে কাস্টমারের নাম, মালের বিবরণ ও ০-এর বেশি টাকার পরিমাণ লিখুন।', 'error');
      return;
    }
    const res = addBakiEntry(name, amount, desc);
    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }
    if (phone && res.entry) res.entry.phone = phone;

    Store.undoStack.push({
      type: 'baki_add',
      bakiId: res.entry.id,
      amountAdded: amount,
      isNew: res.isNew,
      prevDesc: res.prevDesc
    });

    saveToLocalStorage();
    renderBakiTable();
    renderAdvice();
    updateStatsUI();
    closeBakiModal();
    ['baki-name', 'baki-phone', 'baki-amount', 'baki-desc'].forEach(id => { document.getElementById(id).value = ''; });
    showToast('বাকি খাতায় নতুন এন্ট্রি সংরক্ষিত হয়েছে!', 'success');
  }

  // ----------------- Transaction submit (links sales to stock => forecast data) -----------------
  function handleTransactionSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const desc = document.getElementById('tx-desc').value.trim();
    const type = document.getElementById('tx-type').value;
    const amount = parseFloat(toEn(document.getElementById('tx-amount').value));
    const cat = document.getElementById('tx-category').value;
    const pid = (document.getElementById('tx-product') || {}).value || '';
    const qtyRaw = toEn((document.getElementById('tx-qty') || {}).value);
    const qty = qtyRaw ? parseFloat(qtyRaw) : 0;
    if (!desc || isNaN(amount) || !isFinite(amount) || amount <= 0) {
      showToast('অনুগ্রহ করে সঠিক বিবরণ ও ০-এর বেশি টাকার পরিমাণ লিখুন।', 'error');
      return;
    }

    const prod = pid ? Store.inventory.find(p => p.id === pid) : null;
    const res = commitTransaction({ desc, type, amount, cat, prod, qty });
    if (!res.ok) { showToast(res.error, 'error'); return; }
    closeTransactionModal();
    ['tx-desc', 'tx-amount', 'tx-qty'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    const sel = document.getElementById('tx-product'); if (sel) sel.value = '';
    showToast('নতুন লেনদেন সফলভাবে যোগ ও সেভ হয়েছে!', 'success');
  }

  // ----------------- Inventory + DemandIQ UI -----------------
  const LEVEL_UI = {
    danger: { border: 'border-2 border-rose-300/80 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/20', badge: 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300', text: 'জরুরি রিস্টক', bar: 'bg-rose-500', tx: 'text-rose-600', foot: 'border-rose-200 dark:border-rose-900/40' },
    warn: { border: 'border-2 border-amber-300/80 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/20', badge: 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300', text: 'শীঘ্রই কমবে', bar: 'bg-amber-500', tx: 'text-amber-600', foot: 'border-amber-200 dark:border-amber-900/40' },
    ok: { border: 'border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40', badge: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300', text: 'নিরাপদ স্টক', bar: 'bg-emerald-500', tx: 'text-emerald-600', foot: 'border-slate-200 dark:border-slate-800' }
  };

  function renderInventory() {
    const grid = document.getElementById('inventory-grid');
    if (grid) {
      grid.innerHTML = '';
      if (!Store.inventory.length) {
        grid.innerHTML = '<div class="md:col-span-3 p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-400">এখনো কোনো পণ্য নেই। উপরের "নতুন পণ্য যোগ করুন" বাটনে চাপুন।</div>';
      }
      Store.inventory.forEach(p => {
        const st = productStatus(p);
        const ui = LEVEL_UI[st.level];
        const costBasis = p.avgCost ?? p.buy;
        const width = isFinite(st.daysLeft) ? Math.min(100, Math.max(5, (st.daysLeft / 14) * 100)) : 100;
        const card = document.createElement('div');
        card.className = 'p-5 rounded-2xl flex flex-col justify-between ' + ui.border;
        card.innerHTML =
          '<div>' +
            '<div class="flex justify-between items-start mb-2 gap-2"><h4 class="font-bold text-slate-900 dark:text-white">' + escapeHtml(p.name) + '</h4>' +
            '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ' + ui.badge + '">' + ui.text + '</span></div>' +
            '<p class="text-xs text-slate-400 mb-3">কেনা: ' + fmtBDT(costBasis) + ' | বিক্রি: ' + fmtBDT(p.sell) + ' | লাভ: ' + fmtBDT(p.sell - costBasis) + '/' + escapeHtml(p.unit) + '</p>' +
            '<div class="flex justify-between text-xs font-bold mb-1"><span class="text-slate-500">বর্তমান স্টক:</span><span class="' + ui.tx + '">' + fmtNum(p.stock) + ' ' + escapeHtml(p.unit) + '</span></div>' +
            '<div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"><div class="h-full rounded-full ' + ui.bar + '" style="width:' + width + '%"></div></div>' +
            '<p class="text-[11px] text-slate-500 dark:text-slate-400 mt-2">গড় বিক্রি: ' + fmtNum(st.avg) + ' ' + escapeHtml(p.unit) + '/দিন (' + (st.source === 'learned' ? 'আপনার বিক্রি থেকে হিসাব' : 'আনুমানিক — বিক্রি এন্ট্রি দিলে নিজে শিখবে') + ')' +
            (st.suggest > 0 ? ' · ৭ দিনের জন্য অর্ডার: <b>' + fmtNum(st.suggest) + ' ' + escapeHtml(p.unit) + '</b>' : '') + '</p>' +
          '</div>' +
          '<div class="pt-4 mt-4 border-t ' + ui.foot + ' flex items-center justify-between text-xs">' +
            '<span class="' + ui.tx + ' font-bold">' + (st.level === 'ok' ? '' : '⚠️ ') + daysLeftText(st.daysLeft) + ' চলবে</span>' +
            '<div class="flex items-center gap-3">' +
              '<button onclick="openProductModal(\'' + p.id + '\')" class="text-slate-500 dark:text-slate-300 font-bold hover:underline">স্টক আপডেট</button>' +
              '<button onclick="askAIAbout(\'' + p.id + '\')" class="text-brand-600 dark:text-brand-400 font-bold hover:underline">এআই পরামর্শ →</button>' +
            '</div>' +
          '</div>';
        grid.appendChild(card);
      });
    }
    refreshProductSelect();
    renderDashboardFromInventory();
    renderAdvice();
    renderForecastKpi();
  }

  function refreshProductSelect() {
    const sel = document.getElementById('tx-product');
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '<option value="">— নির্বাচন করুন —</option>' + Store.inventory.map(p => '<option value="' + p.id + '">' + escapeHtml(p.name) + ' — বিক্রয় ' + fmtBDT(p.sell) + ' (স্টক ' + fmtNum(p.stock) + ' ' + escapeHtml(p.unit) + ')</option>').join('');
    sel.value = cur;
  }

  function renderDashboardFromInventory() {
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const sts = Store.inventory.map(p => ({ p, st: productStatus(p) }));
    const total = sts.length || 1;
    const okCount = sts.filter(x => x.st.level === 'ok').length;
    const urgent = sts.filter(x => x.st.level === 'danger').length;
    set('dash-safe-count', toBn(okCount) + 'টি পণ্য নিরাপদ');
    set('dash-urgent-count', toBn(urgent) + 'টি জরুরি পণ্য' + (urgent ? ' ⚠️' : ''));
    const safeBar = document.getElementById('dash-safe-bar'); if (safeBar) safeBar.style.width = Math.round(okCount / total * 100) + '%';
    const urgBar = document.getElementById('dash-urgent-bar'); if (urgBar) urgBar.style.width = Math.round(urgent / total * 100) + '%';

    const worst = sts.filter(x => x.st.level !== 'ok').sort((a, b) => a.st.daysLeft - b.st.daysLeft)[0];
    set('dash-cta-text', worst
      ? escapeHtml(worst.p.name) + '-এর স্টক ' + fmtNum(worst.p.stock) + ' ' + escapeHtml(worst.p.unit) + ' — ' + daysLeftText(worst.st.daysLeft) + ' চলবে।' + (worst.st.suggest ? ' আজ ' + fmtNum(worst.st.suggest) + ' ' + escapeHtml(worst.p.unit) + ' অর্ডার করবেন?' : '')
      : 'সব পণ্যের স্টক এখন নিরাপদ আছে।');

    const tbody = document.getElementById('top-products-body');
    if (!tbody) return;
    const since = Date.now() - 30 * 86400000;
    const rows = Store.inventory.map(p => {
      const sold = Store.salesLog.filter(s => s.pid === p.id && s.ts >= since).reduce((a, s) => a + s.qty, 0);
      return { p, sold, revenue: sold * p.sell, st: productStatus(p) };
    }).sort((a, b) => b.revenue - a.revenue || (b.p.sell - (b.p.avgCost ?? b.p.buy)) - (a.p.sell - (a.p.avgCost ?? a.p.buy)));
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-sm text-slate-400">কোনো পণ্য নেই।</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => {
      const ui = LEVEL_UI[r.st.level];
      const label = r.st.level === 'ok' ? 'পর্যাপ্ত' : r.st.level === 'warn' ? 'শীঘ্রই কমবে' : 'স্টক কম';
      const unitMargin = r.p.sell - (r.p.avgCost ?? r.p.buy);
      return '<tr class="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">' +
        '<td class="py-3.5 flex items-center gap-3"><div class="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/40 text-brand-600 dark:text-brand-300 flex items-center justify-center font-bold text-[10px] shrink-0">' + escapeHtml((r.p.short || r.p.name).slice(0, 4)) + '</div>' +
        '<div><p class="font-bold text-slate-900 dark:text-white leading-tight">' + escapeHtml(r.p.name) + '</p><p class="text-[11px] text-slate-400">লাভ ' + fmtBDT(unitMargin) + '/' + escapeHtml(r.p.unit) + '</p></div></td>' +
        '<td class="py-3.5 text-slate-600 dark:text-slate-300">' + fmtBDT(r.p.sell) + '</td>' +
        '<td class="py-3.5"><span class="text-[11px] font-bold px-2 py-0.5 rounded-full ' + ui.badge + '">' + label + ' (' + fmtNum(r.p.stock) + ' ' + escapeHtml(r.p.unit) + ')</span></td>' +
        '<td class="py-3.5 text-slate-600 dark:text-slate-300">' + (r.sold ? fmtNum(r.sold) + ' ' + escapeHtml(r.p.unit) : '—') + '</td>' +
        '<td class="py-3.5 text-right font-bold text-brand-600 dark:text-brand-400">' + (r.sold ? fmtBDT(r.revenue) : '—') + '</td></tr>';
    }).join('');
  }

  function renderAdvice() {
    const set = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    const sts = Store.inventory.map(p => ({ p, st: productStatus(p) })).sort((a, b) => a.st.daysLeft - b.st.daysLeft);
    const okCount = sts.filter(x => x.st.level === 'ok').length;
    set('adv-health', 'স্টক নিরাপদ: ' + toBn(okCount) + '/' + toBn(sts.length) + ' পণ্য');
    [0, 1].forEach(i => {
      const x = sts[i];
      const btn = document.getElementById('adv' + (i + 1) + '-btn');
      if (!x) {
        set('adv' + (i + 1) + '-title', 'আরও পণ্য যোগ করুন');
        set('adv' + (i + 1) + '-text', 'ইনভেন্টরিতে পণ্য যোগ করলে এখানে রিস্টক পরামর্শ আসবে।');
        if (btn) btn.classList.add('hidden');
        return;
      }
      set('adv' + (i + 1) + '-title', escapeHtml(x.p.name) + (x.st.level === 'ok' ? ' — স্টক নিরাপদ' : ' রিস্টক করুন'));
      set('adv' + (i + 1) + '-text', 'বর্তমান স্টক ' + fmtNum(x.p.stock) + ' ' + escapeHtml(x.p.unit) + ', গড় বিক্রি ' + fmtNum(x.st.avg) + ' ' + escapeHtml(x.p.unit) + '/দিন — ' + daysLeftText(x.st.daysLeft) + ' চলবে।' + (x.st.suggest ? ' ৭ দিনের জন্য ' + fmtNum(x.st.suggest) + ' ' + escapeHtml(x.p.unit) + ' অর্ডার করুন।' : ''));
      if (btn) {
        btn.classList.remove('hidden');
        const pName = x.p.short || x.p.name;
        btn.textContent = pName + ' নিয়ে এআই পরামর্শ নিন →';
        btn.onclick = () => askAIVoice(pName);
      }
    });
    const open = Store.bakiList.filter(b => !b.settled);
    const total = open.reduce((a, b) => a + b.amount, 0);
    set('adv3-title', open.length ? 'বকেয়া রিকভারি — ' + fmtBDT(total) : 'কোনো বকেয়া নেই');
    set('adv3-text', open.length
      ? open.slice(0, 3).map(b => escapeHtml(b.name.replace(/\([^)]*\)/g, '').trim()) + ' (' + fmtBDT(b.amount) + (bakiAgeDays(b) !== null ? ', ' + toBn(bakiAgeDays(b)) + ' দিন' : '') + ')').join(', ') + ' — মুখে চাপ না দিয়ে "তাগাদা বার্তা" বাটনে বিনয়ী হোয়াটসঅ্যাপ বার্তা পাঠান।'
      : 'সব বকেয়া আদায় হয়েছে।');
  }

  // Honest accuracy check: our 7-day moving-average vs a naive "same as yesterday" baseline (WAPE)
  function renderForecastKpi() {
    const el = document.getElementById('forecast-kpi');
    if (!el) return;
    let errModel = 0, errNaive = 0, actualSum = 0, points = 0;
    const today = dhakaDayNumber(Date.now());
    Store.inventory.forEach(p => {
      const logs = Store.salesLog.filter(s => s.pid === p.id);
      if (!logs.length) return;
      const first = Math.min.apply(null, logs.map(s => dhakaDayNumber(s.ts)));
      const n = today - first + 1;
      if (n < 10) return;
      const series = new Array(n).fill(0);
      logs.forEach(s => { series[dhakaDayNumber(s.ts) - first] += s.qty; });
      for (let t = 7; t < n; t++) {
        const pred = series.slice(t - 7, t).reduce((a, b) => a + b, 0) / 7;
        errModel += Math.abs(series[t] - pred);
        errNaive += Math.abs(series[t] - series[t - 1]);
        actualSum += series[t];
        points++;
      }
    });
    if (points >= 5 && actualSum > 0) {
      const m = Math.round(errModel / actualSum * 100), b = Math.round(errNaive / actualSum * 100);
      el.innerHTML = '<b>ফোরকাস্ট নির্ভুলতা (আপনার নিজের বিক্রির ডেটায়):</b> আমাদের ত্রুটি ' + toBn(m) + '% বনাম "গতকালের মতোই" পদ্ধতির ত্রুটি ' + toBn(b) + '% — ' + (m < b ? 'আমাদের পূর্বাভাস ' + toBn(b - m) + ' শতাংশ-পয়েন্ট ভালো।' : 'এখনো সরল পদ্ধতির চেয়ে ভালো নয়; আরও ডেটা জমলে বদলাতে পারে।');
    } else {
      el.innerHTML = '<b>ফোরকাস্ট নির্ভুলতা:</b> ডেটা জমছে — নির্ভুলতা মাপতে লেনদেনে পণ্য নির্বাচন করে কমপক্ষে ১০ দিনের বিক্রি এন্ট্রি দরকার।';
    }
  }

  // ----------------- Product add / update modal -----------------
  function openProductModal(id) {
    const p = id ? Store.inventory.find(x => x.id === id) : null;
    const v = (i, val) => { document.getElementById(i).value = val; };
    v('prod-id', p ? p.id : '');
    v('prod-name', p ? p.name : '');
    v('prod-unit', p ? p.unit : '');
    v('prod-buy', p ? p.buy : '');
    v('prod-sell', p ? p.sell : '');
    v('prod-stock', p ? p.stock : '');
    v('prod-avg', p ? p.avgDaily : '');
    document.getElementById('prod-modal-title').textContent = p ? 'পণ্য ও স্টক আপডেট' : 'নতুন পণ্য যোগ করুন';
    document.getElementById('prod-delete-btn').classList.toggle('hidden', !p);
    document.getElementById('modal-product').classList.remove('hidden');
  }
  function closeProductModal() { document.getElementById('modal-product').classList.add('hidden'); }
  function handleProductSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    const g = id => document.getElementById(id).value.trim();
    const optNum = id => {
      const raw = toEn(g(id));
      if (!raw) return 0;
      const n = parseFloat(raw);
      return (isNaN(n) || !isFinite(n)) ? NaN : n;
    };
    const num = id => parseFloat(toEn(g(id)));
    const name = g('prod-name'), unit = g('prod-unit');
    const buy = optNum('prod-buy'), sell = num('prod-sell'), stock = num('prod-stock'), avg = optNum('prod-avg');
    if (!name || !unit || isNaN(sell) || !isFinite(sell) || !(sell > 0) || isNaN(stock) || !isFinite(stock) || !(stock >= 0) || isNaN(buy) || buy < 0 || isNaN(avg) || avg < 0) {
      showToast('নাম, একক, কেনা/বিক্রয়মূল্য, স্টক ও গড় বিক্রি সঠিকভাবে দিন।', 'error');
      return;
    }
    const id = g('prod-id');
    if (id) {
      const p = Store.inventory.find(x => x.id === id);
      if (p) {
        Object.assign(p, { name, unit, buy, sell, stock, avgDaily: avg });
        if (p.avgCost === undefined) p.avgCost = buy;
      }
    } else {
      Store.inventory.push({ id: 'p_' + Date.now(), name, short: name.split(/[\s(]/)[0], unit, buy, avgCost: buy, sell, stock, avgDaily: avg });
    }
    saveToLocalStorage();
    renderInventory();
    closeProductModal();
    showToast('পণ্য সংরক্ষিত হয়েছে।', 'success');
  }
  function deleteProduct() {
    const id = document.getElementById('prod-id').value;
    if (!id || !confirm('এই পণ্যটি মুছে ফেলবেন?')) return;
    Store.inventory = Store.inventory.filter(p => p.id !== id);
    saveToLocalStorage();
    renderInventory();
    closeProductModal();
  }

  // ----------------- Chart.js (Sales Analytics - Purple Smooth Curve) -----------------
  let salesChart = null;

  function trimChartToCurrentMonth() {
    if (!salesChart) return;
    const cm = dhakaParts().m;
    salesChart.data.labels = salesChart.data.labels.slice(0, cm);
    salesChart.data.datasets[0].data = salesChart.data.datasets[0].data.slice(0, cm);
    salesChart.data.datasets[0].label = 'বিক্রি (৳)';
    salesChart.update();
    const peak = Math.max.apply(null, salesChart.data.datasets[0].data);
    const el = document.getElementById('chart-peak');
    if (el) el.textContent = 'Peak: ' + fmtBDT(peak) + ' · নমুনা ডেটা';
  }

  function initSalesChart() {
    const canvas = document.getElementById('salesAnalyticsChart');
    if (!canvas || typeof Chart === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const gradient = ctx.createLinearGradient(0, 0, 0, 280);
    gradient.addColorStop(0, 'rgba(124, 58, 237, 0.25)');
    gradient.addColorStop(1, 'rgba(124, 58, 237, 0.0)');

    salesChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
        datasets: [{
          label: 'বিক্রি (৳k)',
          data: [11000, 14200, 12800, 16500, 19200, 18500, 22250, 19800, 21400, 20100, 22500, 24000],
          borderColor: '#7c3aed',
          borderWidth: 3,
          backgroundColor: gradient,
          fill: true,
          tension: 0.45,
          pointBackgroundColor: '#7c3aed',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 4,
          pointHoverRadius: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1e1b4b',
            titleColor: '#ffffff',
            bodyColor: '#ddd6fe',
            padding: 12,
            cornerRadius: 12,
            callbacks: {
              label: function (context) {
                return 'বিক্রি: ৳ ' + toBn(context.parsed.y.toLocaleString('en-IN'));
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { family: '"Plus Jakarta Sans", "Tiro Bangla", sans-serif', size: 10 } }
          },
          y: {
            grid: { color: 'rgba(226, 232, 240, 0.5)' },
            ticks: {
              color: '#94a3b8',
              font: { family: '"Plus Jakarta Sans", "Tiro Bangla", sans-serif', size: 11 },
              callback: function (value) { return '৳' + toBn(value / 1000) + 'k'; }
            }
          }
        }
      }
    });

    trimChartToCurrentMonth();
  }

  function updateChartTheme() {
    if (!salesChart) return;
    const isDark = document.documentElement.classList.contains('dark');
    salesChart.options.scales.y.grid.color = isDark ? 'rgba(51, 65, 85, 0.4)' : 'rgba(226, 232, 240, 0.5)';
    salesChart.update();
  }

  // ----------------- Demand Traffic (Week / Month) Interactive Controller -----------------
  let currentDemandPeriod = 'week';

  function setDemandPeriod(period) {
    currentDemandPeriod = period;
    const btnWeek = document.getElementById('demand-btn-week');
    const btnMonth = document.getElementById('demand-btn-month');
    const subtitle = document.getElementById('demand-period-subtitle');
    const insight = document.getElementById('demand-insight-text');

    const badgeOil = document.getElementById('demand-badge-oil');
    const barOil = document.getElementById('demand-bar-oil');

    const badgeRice = document.getElementById('demand-badge-rice');
    const barRice = document.getElementById('demand-bar-rice');

    const badgeSpice = document.getElementById('demand-badge-spice');
    const barSpice = document.getElementById('demand-bar-spice');

    const badgeTea = document.getElementById('demand-badge-tea');
    const barTea = document.getElementById('demand-bar-tea');

    const activeClasses = ['bg-white', 'dark:bg-slate-700', 'text-slate-900', 'dark:text-white', 'shadow-sm'];
    const inactiveClasses = ['text-slate-400', 'hover:text-slate-600', 'dark:hover:text-slate-200'];

    if (period === 'month') {
      if (btnWeek) {
        btnWeek.classList.remove(...activeClasses);
        btnWeek.classList.add(...inactiveClasses);
      }
      if (btnMonth) {
        btnMonth.classList.remove(...inactiveClasses);
        btnMonth.classList.add(...activeClasses);
      }
      if (subtitle) subtitle.textContent = 'দোকানের শীর্ষ ক্যাটাগরির মাসিক সামগ্রিক বিক্রি হার (নমুনা ডেটা)';
      if (insight) insight.innerHTML = 'মাসে চাল ও তেলের বিক্রি শীর্ষে ↑';

      if (badgeOil) badgeOil.textContent = '68%';
      if (barOil) barOil.style.height = '68%';

      if (badgeRice) badgeRice.textContent = '55%';
      if (barRice) barRice.style.height = '55%';

      if (badgeSpice) badgeSpice.textContent = '42%';
      if (barSpice) barSpice.style.height = '42%';

      if (badgeTea) badgeTea.textContent = '30%';
      if (barTea) barTea.style.height = '30%';

      showToast('মাসিক ডিম্যান্ড ট্রাফিক ডেটা লোড হয়েছে', 'info');
    } else {
      if (btnMonth) {
        btnMonth.classList.remove(...activeClasses);
        btnMonth.classList.add(...inactiveClasses);
      }
      if (btnWeek) {
        btnWeek.classList.remove(...inactiveClasses);
        btnWeek.classList.add(...activeClasses);
      }
      if (subtitle) subtitle.textContent = 'দোকানের শীর্ষ ক্যাটাগরির বর্তমান সাপ্তাহিক বিক্রি হার (নমুনা ডেটা)';
      if (insight) insight.innerHTML = 'তেলের চাহিদা শীর্ষে ↑';

      if (badgeOil) badgeOil.textContent = '50%';
      if (barOil) barOil.style.height = '50%';

      if (badgeRice) badgeRice.textContent = '40%';
      if (barRice) barRice.style.height = '40%';

      if (badgeSpice) badgeSpice.textContent = '35%';
      if (barSpice) barSpice.style.height = '35%';

      if (badgeTea) badgeTea.textContent = '25%';
      if (barTea) barTea.style.height = '25%';

      showToast('সাপ্তাহিক ডিম্যান্ড ট্রাফিক ভিউ সক্রিয়', 'info');
    }
  }

  // ----------------- Store Profile UI -----------------
  function applyStoreProfileToUI() {
    document.querySelectorAll('.store-name-display').forEach(el => { el.textContent = getStoreName(); });
    document.querySelectorAll('.store-owner-display').forEach(el => { el.textContent = getOwner(); });
    document.querySelectorAll('.store-area-display').forEach(el => { el.textContent = Store.storeProfile.area || 'ঢাকা'; });
    const initial = (Store.storeProfile.name || 'র').trim()[0] || 'র';
    document.querySelectorAll('.store-initial').forEach(el => { el.textContent = initial; });
    const snInput = document.getElementById('settings-store-name');
    const soInput = document.getElementById('settings-owner-name');
    const saInput = document.getElementById('settings-store-area');
    if (snInput) snInput.value = Store.storeProfile.name || '';
    if (soInput) soInput.value = Store.storeProfile.owner || '';
    if (saInput) saInput.value = Store.storeProfile.area || '';
    const welcomeText = document.getElementById('ai-welcome-text');
    if (welcomeText) {
      welcomeText.innerHTML = 'আসসালামু আলাইকুম <strong>' + escapeHtml(getOwner()) + '</strong>! আমি <strong>Karbaar AI</strong>। আপনার <strong>' + escapeHtml(getStoreName()) + '</strong>-এর দৈনিক বিক্রয়, খরচ, বাকি খাতা ও স্টক অ্যানালাইসিস করে আমি যেকোনো ব্যবসায়িক সিদ্ধান্ত দিতে পারি এবং মুখের কথায় এন্ট্রি নিতে পারি।<br><br>নিচের মাইক্রোফোনে চাপ দিয়ে মুখে বলুন, অথবা নিচের কুইক বাটনে চাপুন।';
    }
  }
  function saveStoreProfileFromSettings() {
    const name = (document.getElementById('settings-store-name').value || '').trim();
    const owner = (document.getElementById('settings-owner-name').value || '').trim();
    const area = (document.getElementById('settings-store-area').value || '').trim();
    if (name) Store.storeProfile.name = name;
    if (owner) Store.storeProfile.owner = owner;
    if (area) Store.storeProfile.area = area;
    saveStoreProfile();
    applyStoreProfileToUI();
    showToast('দোকানের প্রোফাইল সফলভাবে সংরক্ষিত হয়েছে!', 'success');
  }

  // ----------------- Chat UI -----------------
  function askAIVoice(topic) {
    switchTab('ai-advisor');
    if (topic === 'পরামর্শ') sendQuickPrompt('আজ দোকানের জন্য সবচেয়ে জরুরি কাজ কী?');
    else if (topic === 'বাকি') sendQuickPrompt('বাকি আদায়ের উপায় কী?');
    else sendQuickPrompt(topic + ' নিয়ে আমার কী করা উচিত?');
  }
  function askAIAbout(id) {
    const p = Store.inventory.find(x => x.id === id);
    switchTab('ai-advisor');
    sendQuickPrompt((p ? p.name : 'এই পণ্য') + '-এর স্টক ও রিস্টক পরামর্শ কী?');
  }
  function sendQuickPrompt(text) {
    const inp = document.getElementById('chat-input');
    if (inp) inp.value = text;
    handleChatSubmit(null);
  }

  let chatBusy = false;
  function setChatBusy(b) {
    chatBusy = b;
    const btn = document.querySelector('#tab-ai-advisor form button[type="submit"]');
    if (btn) { btn.disabled = b; btn.classList.toggle('opacity-60', b); }
  }
  function typewriterEffect(el, text, speed) {
    if (!el) return;
    el.textContent = '';
    let i = 0;
    const s = speed || 14;
    function tick() {
      if (i < text.length) {
        el.textContent += text.charAt(i);
        i++;
        const box = document.getElementById('chat-box');
        if (box) box.scrollTop = box.scrollHeight;
        setTimeout(tick, s);
      }
    }
    tick();
  }
  async function handleChatSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (chatBusy) return;
    const input = document.getElementById('chat-input');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    const chatBox = document.getElementById('chat-box');
    setChatBusy(true);
    primeSpeech();

    const userDiv = document.createElement('div');
    userDiv.className = 'flex justify-end my-1.5';
    userDiv.innerHTML = '<div class="px-4 py-2.5 rounded-2xl rounded-tr-sm bg-brand-600 text-white max-w-[80%] sm:max-w-[70%] text-sm leading-relaxed font-medium shadow-sm break-words">' + escapeHtml(text) + '</div>';
    chatBox.appendChild(userDiv);
    input.value = '';
    chatBox.scrollTop = chatBox.scrollHeight;

    const thinking = document.createElement('div');
    thinking.className = 'flex items-start gap-3 my-2 max-w-[85%]';
    thinking.innerHTML = '<div class="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm mt-0.5">AI</div>' +
      '<div class="p-3.5 rounded-2xl rounded-tl-sm bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 shadow-sm"><span class="animate-spin inline-block w-3.5 h-3.5 border-2 border-brand-600 border-t-transparent rounded-full"></span><span>Karbaar AI হিসাব ও ইনভেন্টরি বিশ্লেষণ করছে...</span></div>';
    chatBox.appendChild(thinking);
    chatBox.scrollTop = chatBox.scrollHeight;

    let result;
    try { result = await karbaarAnswer(text); }
    catch (err) { console.error(err); result = { text: 'দুঃখিত ' + getOwner() + ', এই মুহূর্তে উত্তর তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।', source: 'Karbaar AI' }; }
    thinking.remove();

    AI.chatHistory.push({ role: 'user', text }, { role: 'model', text: result.text });
    if (AI.chatHistory.length > 24) AI.chatHistory.splice(0, AI.chatHistory.length - 24);
    saveChatHistory();

    const botDiv = document.createElement('div');
    botDiv.className = 'flex items-start gap-3 max-w-[92%] sm:max-w-[85%] my-2';
    botDiv.innerHTML = '<div class="w-8 h-8 rounded-xl bg-brand-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm mt-0.5">AI</div>' +
      '<div class="p-4 rounded-3xl rounded-tl-sm bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-sm leading-relaxed text-slate-800 dark:text-slate-100 shadow-sm w-full">' +
        '<div class="leading-relaxed whitespace-pre-wrap bot-text"></div>' +
        '<div class="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-400">' +
          '<span class="font-bold text-brand-600 dark:text-brand-400 flex items-center gap-1"><i data-lucide="sparkles" class="w-3.5 h-3.5"></i><span class="bot-source"></span></span>' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<button type="button" class="why-btn text-slate-500 dark:text-slate-400 font-bold hover:underline flex items-center gap-1"><i data-lucide="search-check" class="w-3.5 h-3.5"></i><span>কোন ডেটা থেকে?</span></button>' +
            '<button type="button" class="speak-btn text-brand-600 dark:text-brand-400 font-bold hover:underline flex items-center gap-1"><i data-lucide="volume-2" class="w-3.5 h-3.5"></i><span>শুনুন</span></button>' +
            '<div class="flex items-center gap-1 ml-1">' +
              '<button type="button" class="like-btn px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-emerald-600 transition" title="উপকারী">👍</button>' +
              '<button type="button" class="dislike-btn px-1.5 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-rose-500 transition" title="অপ্রাসঙ্গিক">👎</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="evidence hidden mt-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-wrap"></div></div>';
    const botTextEl = botDiv.querySelector('.bot-text');
    botDiv.querySelector('.bot-source').textContent = result.source || 'Karbaar AI';
    botDiv.querySelector('.speak-btn').addEventListener('click', () => { primeSpeech(); speakBangla(result.text); });
    botDiv.querySelector('.like-btn').addEventListener('click', function () { this.textContent = '👍✓'; this.disabled = true; botDiv.querySelector('.dislike-btn').disabled = true; showToast('ধন্যবাদ! আপনার মতামত সংরক্ষিত হয়েছে।', 'success'); });
    botDiv.querySelector('.dislike-btn').addEventListener('click', function () { this.textContent = '👎✓'; this.disabled = true; botDiv.querySelector('.like-btn').disabled = true; showToast('ধন্যবাদ! আমরা উত্তর আরও নির্ভুল করার চেষ্টা করছি।', 'info'); });
    const evEl = botDiv.querySelector('.evidence'), whyBtn = botDiv.querySelector('.why-btn');
    if (result.evidence) { evEl.textContent = result.evidence; whyBtn.addEventListener('click', () => evEl.classList.toggle('hidden')); } else whyBtn.remove();
    if (result.actions && result.actions.length) renderActionCard(botDiv.querySelector('.bot-text').parentElement, result.actions);
    chatBox.appendChild(botDiv);
    if (typeof lucide !== 'undefined') lucide.createIcons();
    chatBox.scrollTop = chatBox.scrollHeight;
    typewriterEffect(botTextEl, result.text, 14);
    setTimeout(() => speakBangla(result.text), 350);
    setChatBusy(false);
  }

  function startNewChat() {
    AI.clearChatHistory();
    const chatBox = document.getElementById('chat-box');
    if (!chatBox) return;
    const toRemove = chatBox.querySelectorAll(':scope > div:not(#ai-welcome-msg):not(.pl-11)');
    toRemove.forEach(el => el.remove());
    const welcomeText = document.getElementById('ai-welcome-text');
    if (welcomeText) {
      welcomeText.innerHTML = 'আসসালামু আলাইকুম <strong>' + escapeHtml(getOwner()) + '</strong>! আমি <strong>Karbaar AI</strong>। আপনার <strong>' + escapeHtml(getStoreName()) + '</strong>-এর দৈনিক বিক্রয়, খরচ, বাকি খাতা ও স্টক অ্যানালাইসিস করে আমি যেকোনো ব্যবসায়িক সিদ্ধান্ত দিতে পারি এবং মুখের কথায় এন্ট্রি নিতে পারি।<br><br>নিচের মাইক্রোফোনে চাপ দিয়ে মুখে বলুন, অথবা নিচের কুইক বাটনে চাপুন।';
    }
    showToast('নতুন কথোপকথন শুরু হয়েছে।', 'success');
  }

  // ===== Live date (Asia/Dhaka) =====
  function updateLiveDate() {
    const d = dayLabel(0);
    ['live-date', 'chart-date'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = d; });
  }

  // ----------------- Notification Modal Controller -----------------
  function toggleNotificationModal() {
    const dd = document.getElementById('notif-dropdown');
    if (!dd) return;
    const isHidden = dd.classList.contains('hidden');
    dd.classList.toggle('hidden');
    if (isHidden && typeof lucide !== 'undefined') {
      lucide.createIcons();
    }
  }
  function markAllNotificationsRead() {
    const badge = document.getElementById('notif-badge');
    if (badge) badge.classList.add('hidden');
    const count = document.getElementById('notif-count-pill');
    if (count) {
      count.textContent = 'পঠিত';
      count.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400';
    }
    showToast('সব নোটিফিকেশন পঠিত হিসেবে চিহ্নিত করা হয়েছে।', 'success');
  }

  // Auto-calculate transaction amount when selecting a product or typing quantity
  function onTxProductChange() {
    const sel = document.getElementById('tx-product');
    const qtyEl = document.getElementById('tx-qty');
    const amountEl = document.getElementById('tx-amount');
    const typeEl = document.getElementById('tx-type');
    if (!sel || !qtyEl || !amountEl) return;
    const pid = sel.value;
    if (!pid) return;
    const prod = Store.inventory.find(p => p.id === pid);
    if (!prod) return;

    let qty = parseFloat(toEn(qtyEl.value));
    if (isNaN(qty) || qty <= 0) {
      qty = 1;
      qtyEl.value = 1;
    }
    const isExpense = typeEl && typeEl.value === 'expense';
    const unitPrice = isExpense ? (prod.avgCost ?? prod.buy) : prod.sell;
    amountEl.value = Math.round(qty * unitPrice);
  }

  // ----------------- App Startup -----------------
  let uiInitialized = false;
  function initUI() {
    if (uiInitialized) return;
    uiInitialized = true;

    // Load saved theme
    try {
      if (localStorage.getItem('karbaar-theme') === 'dark') {
        document.documentElement.classList.add('dark');
        document.documentElement.classList.remove('light');
      }
    } catch (e) {}

    // Lightweight Netlify badge cleanup
    const purge = () => { document.querySelectorAll('#netlify-badge, .netlify-badge, [data-netlify-badge]').forEach(el => el.remove()); };
    purge();
    window.addEventListener('load', purge);

    if (typeof lucide !== 'undefined') lucide.createIcons();
    window.addEventListener('load', function () { if (typeof lucide !== 'undefined') lucide.createIcons(); });

    updateLiveDate();
    setInterval(updateLiveDate, 60000);

    loadInitialData();
    loadStoreProfile();
    loadChatHistory();
    initSalesChart();
    renderAll();
    applyStoreProfileToUI();
    updateChartTheme();
    setEngineStatus('local');
    probeAiBackend();

    document.addEventListener('click', function (e) {
      const dd = document.getElementById('notif-dropdown');
      const btn = document.getElementById('notif-btn');
      if (dd && !dd.classList.contains('hidden')) {
        if (!dd.contains(e.target) && (!btn || !btn.contains(e.target))) {
          dd.classList.add('hidden');
        }
      }
    });
  }

  const KarbaarUI = {
    initUI,
    toggleTheme, switchTab, toggleMobileSidebar,
    openTransactionModal, closeTransactionModal, openBakiModal, closeBakiModal,
    showToast, renderAll, updateDemoBanner, updateBakiBadges, updateStatsUI,
    txTimeLabel, renderTransactionsTable, showReceipt, closeReceipt, printReceipt,
    renderBakiTable, sendReminderByIndex, sendWhatsAppReminder,
    openCollectBakiModal, closeCollectBakiModal, handleCollectBakiSubmit,
    handleBakiSubmit, handleTransactionSubmit,
    renderInventory, refreshProductSelect, renderDashboardFromInventory, renderAdvice, renderForecastKpi,
    openProductModal, closeProductModal, handleProductSubmit, deleteProduct,
    initSalesChart, trimChartToCurrentMonth, updateChartTheme, setDemandPeriod,
    applyStoreProfileToUI, saveStoreProfileFromSettings,
    askAIVoice, askAIAbout, sendQuickPrompt, setChatBusy, typewriterEffect, handleChatSubmit, startNewChat,
    updateLiveDate, toggleNotificationModal, markAllNotificationsRead, onTxProductChange
  };

  window.KarbaarUI = KarbaarUI;
  Object.assign(window, KarbaarUI);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    initUI();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
