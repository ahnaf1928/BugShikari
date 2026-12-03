// KarBaar AI — Authentication Gate, Workspace Menubar, Search, Account Menu & i18n
(function (root) {
  'use strict';

  const AUTH_SESSION_KEY = 'karbaar_auth_session';
  const AUTH_USERS_KEY = 'karbaar_auth_users';
  const LANG_KEY = 'karbaar_lang';

  const DEFAULT_USERS = [
    {
      id: 'rahman',
      password: 'karbaar2026',
      name: 'রহমান মিয়া',
      nameEn: 'Rahman Mia',
      email: 'rahman@karbaar.app',
      store: 'রহমান জেনারেল স্টোর',
      storeEn: 'Rahman General Store',
      role: 'দোকান মালিক',
      roleEn: 'Store Owner'
    }
  ];

  const TAB_META = [
    { id: 'dashboard', bn: 'ড্যাশবোর্ড', en: 'Dashboard', icon: 'layout-grid', kw: 'dashboard home overview summary ড্যাশবোর্ড সারাংশ' },
    { id: 'inventory', bn: 'পণ্য ও মজুদ', en: 'Inventory & Stock', icon: 'box', kw: 'inventory stock product price পণ্য মজুদ স্টক' },
    { id: 'transactions', bn: 'বিক্রির হিসাব', en: 'Sales & Receipts', icon: 'shopping-bag', kw: 'sales receipt বিক্রি রশিদ লেনদেন' },
    { id: 'ledger', bn: 'আয়–ব্যয়', en: 'Income & Expenses', icon: 'receipt', kw: 'ledger expense purchase collection আয় ব্যয় ক্রয় খরচ' },
    { id: 'baki', bn: 'বাকি খাতা', en: 'Baki Ledger', icon: 'wallet', kw: 'baki due credit customer বাকি খাতা ক্রেতা' },
    { id: 'ai-advisor', bn: 'কারবার AI সহকারী', en: 'KarBaar AI', icon: 'sparkles', kw: 'ai assistant voice chat এআই ভয়েস সহকারী' },
    { id: 'advice', bn: 'ব্যবসার পরামর্শ', en: 'Business Insights', icon: 'trending-up', kw: 'advice insights forecast profit পরামর্শ লাভ' },
    { id: 'architecture', bn: 'সেটিংস', en: 'Settings', icon: 'settings', kw: 'settings security সেটিংস তথ্য' },
    { id: 'profile', bn: 'প্রোফাইল', en: 'Profile', icon: 'user', kw: 'profile owner store name প্রোফাইল নাম দোকান' },
    { id: 'about', bn: 'কারবার সম্পর্কে', en: 'About KarBaar', icon: 'info', kw: 'about architecture judge project কারবার সম্পর্কে' }
  ];

  const I18N = {
    bn: {
      authSubtitle: 'দোকানের বিক্রি, মজুদ ও বাকি খাতার নির্ভুল ডিজিটাল হিসাব',
      authTitle: 'আপনার দোকানে লগইন করুন',
      authIdLabel: 'ইউজার আইডি বা ইমেইল',
      authIdPh: 'যেমন: rahman',
      authPassLabel: 'পাসওয়ার্ড',
      authPassPh: 'আপনার পাসওয়ার্ড দিন',
      loginBtn: 'লগইন করুন',
      demoFill: 'ডেমো আইডি বসান',
      forgotBtn: 'পাসওয়ার্ড ভুলে গেছেন?',
      googleBtn: 'Google দিয়ে সাইন ইন করুন',
      forgotTitle: 'পাসওয়ার্ড রিসেট',
      forgotStep1Btn: 'যাচাই কোড পাঠান',
      forgotStep2Btn: 'কোড যাচাই করুন',
      forgotStep3Btn: 'নতুন পাসওয়ার্ড সেভ করুন',
      backToLogin: 'লগইনে ফিরে যান',
      searchPh: 'পণ্য, ক্রেতা বা মডিউল খুঁজুন...',
      noResults: 'কোনো ফলাফল পাওয়া যায়নি',
      signOut: 'সাইন আউট',
      accountSettings: 'অ্যাকাউন্ট সেটিংস',
      langToggle: 'EN',
      menuQuickSale: 'নতুন বিক্রি/খরচ',
      menuQuickBaki: 'বাকি লিখুন',
      menuUndo: 'আনডু',
      wsLabel: 'ওয়ার্কস্পেস',
      toolsLabel: 'টুলস ও সেটিংস',
      navDashboard: 'ড্যাশবোর্ড',
      navInventory: 'পণ্য ও স্টক',
      navTransactions: 'বিক্রির হিসাব',
      navBaki: 'বাকি খাতা',
      navLedger: 'আয়-ব্যয়',
      navAi: 'কারবার AI',
      navAdvice: 'ব্যবসার পরামর্শ',
      navSettings: 'সেটিংস ও তথ্য',
      exportBtn: 'ডেটা এক্সপোর্ট',
      txTitle: 'দৈনিক আয় ও ব্যয়ের খতিয়ান',
      txSub: 'দোকানের প্রতিটি বিক্রি ও ক্রয়ের নিখুঁত ডিজিটাল লেজার',
      bakiTitle: 'স্মার্ট বাকি খাতা ও কাস্টমার বকেয়া',
      bakiSub: 'ক্রেতা ভিত্তিক বকেয়ার নির্ভুল হিসাব ও তাগাদা',
      invTitle: 'ইনভেন্টরি ও "কখন কি পণ্য তুলতে হবে" গাইড',
      invSub: 'আপনার বিক্রি ও স্টক ডেটা থেকে হিসাব করা মালামাল তোলার দিকনির্দেশনা',
      addProductBtn: 'নতুন পণ্য যোগ করুন',
      addTxBtn: 'নতুন এন্ট্রি যোগ করুন',
      adviceTitle: 'ব্যবসার সার্বিক পরামর্শ ও গ্রোথ গাইড',
      adviceSub: 'দোকানের লাইভ লেজার ডেটা ও DemandIQ এআই অ্যানালাইসিসের সমন্বয়ে প্রস্তুত',
      aiTitle: 'Karbaar এআই সহকারী',
      archTitle: 'Karbaar: সিস্টেম আর্কিটেকচার ও স্কেলেবিলিটি',
      dashWelcome: 'স্বাগতম,',
      dashSub: 'আপনার দোকানের রেকর্ডকৃত বিক্রি, হিসাবকৃত লাভ ও বকেয়ার সারাংশ।',
      dashAddTx: 'বিক্রি/খরচ লিখুন',
      dashVoiceAi: 'ভয়েস এআই পরামর্শ',
      addBakiBtn: 'নতুন কাস্টমার বাকি লিখুন',
      modalTxTitle: 'নতুন বিক্রি বা খরচ যোগ করুন',
      prio1: 'অগ্রাধিকার ১',
      prio2: 'অগ্রাধিকার ২',
      prio3: 'অগ্রাধিকার ৩',
      newChatBtn: 'নতুন চ্যাট',
      speakerOn: 'ভয়েস স্পিকার অন',
      probeAiBtn: 'সংযোগ পরীক্ষা',
      resetDemoBtn: 'ডেমো ডেটা রিসেট করুন',
      storeProfileTitle: 'দোকান ও স্বত্বাধিকারীর প্রোফাইল'
    },
    en: {
      authSubtitle: 'Accurate digital ledger for daily sales, stock & customer credit',
      authTitle: 'Sign in to your store',
      authIdLabel: 'User ID or Email',
      authIdPh: 'e.g. rahman',
      authPassLabel: 'Password',
      authPassPh: 'Enter your password',
      loginBtn: 'Sign In',
      demoFill: 'Use Demo Account',
      forgotBtn: 'Forgot Password?',
      googleBtn: 'Sign in with Google',
      forgotTitle: 'Reset Password',
      forgotStep1Btn: 'Send Verification Code',
      forgotStep2Btn: 'Verify Code',
      forgotStep3Btn: 'Save New Password',
      backToLogin: 'Back to Sign In',
      searchPh: 'Search modules, products, baki...',
      noResults: 'No matching items found',
      signOut: 'Sign Out',
      accountSettings: 'Account Settings',
      langToggle: 'বাংলা',
      menuQuickSale: 'New Sale / Expense',
      menuQuickBaki: 'Add Baki',
      menuUndo: 'Undo',
      wsLabel: 'Workspace',
      toolsLabel: 'Tools & Settings',
      navDashboard: 'Dashboard',
      navInventory: 'Inventory',
      navTransactions: 'Sales',
      navBaki: 'Baki Ledger',
      navLedger: 'Cashbook',
      navAi: 'KarBaar AI',
      navAdvice: 'Insights',
      navSettings: 'Settings',
      exportBtn: 'Export JSON',
      txTitle: 'Daily Sales & Expense Ledger',
      txSub: 'Accurate digital register for every sale and purchase',
      bakiTitle: 'Smart Baki & Customer Credit',
      bakiSub: 'Track customer dues and send reminders',
      invTitle: 'Inventory & Restock Guide',
      invSub: 'Stock levels and restock guidance calculated from live sales',
      addProductBtn: 'Add Product',
      addTxBtn: 'Add Entry',
      adviceTitle: 'Business Insights & Growth Guide',
      adviceSub: 'Generated from live store ledger and DemandIQ analysis',
      aiTitle: 'KarBaar AI Assistant',
      archTitle: 'KarBaar: System Architecture & Settings',
      dashWelcome: 'Welcome,',
      dashSub: 'Real-time overview of today\'s sales, profit, and customer dues.',
      dashAddTx: 'Add Sale / Expense',
      dashVoiceAi: 'Voice AI Advice',
      addBakiBtn: 'Add Credit Entry',
      modalTxTitle: 'Add Sale or Expense',
      prio1: 'Priority 1',
      prio2: 'Priority 2',
      prio3: 'Priority 3',
      newChatBtn: 'New Chat',
      speakerOn: 'Voice Speaker On',
      probeAiBtn: 'Check Connection',
      resetDemoBtn: 'Reset Demo Data',
      storeProfileTitle: 'Store & Owner Profile'
    }
  };


  function getLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'en' ? 'en' : 'bn';
    } catch (e) {
      return 'bn';
    }
  }

  function setLang(lang) {
    const next = lang === 'en' ? 'en' : 'bn';
    try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
    document.documentElement.lang = next;
    applyTranslations();
  }

  function toggleWorkspaceLang() {
    setLang(getLang() === 'en' ? 'bn' : 'en');
  }

  function getUsers() { return DEFAULT_USERS.slice(); } // public sandbox credentials only

  function getSession() {
    try {
      const raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.authVersion === 2 && ['sandbox_credentials','demo'].includes(parsed.provider) && typeof parsed.id==='string' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(session) {
    try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session)); } catch (e) {}
  }

  function clearSession() {
    try { localStorage.removeItem(AUTH_SESSION_KEY); } catch (e) {}
  }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function showAuthError(elId, msg) {
    const el = document.getElementById(elId);
    if (!el) return;
    if (!msg) {
      el.classList.add('hidden');
      el.textContent = '';
    } else {
      el.textContent = msg;
      el.classList.remove('hidden');
    }
  }

  function updateAccountUI() {
    const session = getSession();
    if (!session) return;
    const lang = getLang();
    const displayName = (lang === 'en' && session.nameEn) ? session.nameEn : (session.name || session.id || 'User');
    const displayEmail = session.email || (session.id + '@karbaar.app');
    const initial = displayName.trim().charAt(0).toUpperCase() || 'K';

    const btnName = document.getElementById('account-btn-name');
    const btnRole = document.getElementById('account-btn-role');
    const btnAvatar = document.getElementById('account-btn-avatar');
    const ddName = document.getElementById('account-dd-name');
    const ddEmail = document.getElementById('account-dd-email');
    const ddProvider = document.getElementById('account-dd-provider');

    if (btnName) btnName.textContent = displayName;
    if (btnRole) btnRole.textContent = lang === 'en' ? 'Demo owner' : 'ডেমো মালিক';
    if (btnAvatar) btnAvatar.textContent = initial;
    if (ddName) ddName.textContent = displayName;
    if (ddEmail) ddEmail.textContent = displayEmail;
    if (ddProvider) ddProvider.textContent = lang === 'en' ? 'Sandbox account' : 'ডেমো অ্যাকাউন্ট';
  }

  function enterWorkspace(session) {
    setSession({ ...session, authVersion: 2 });
    const gate = document.getElementById('auth-gate');
    const ws = document.getElementById('app-workspace');
    if (gate) { gate.classList.add('hidden'); gate.style.display = 'none'; }
    if (ws) { ws.classList.remove('hidden'); ws.style.display = 'flex'; }

    if (window.KarbaarUI && typeof window.KarbaarUI.initUI === 'function') {
      window.KarbaarUI.initUI();
    }
    if (typeof window.updateChartTheme === 'function') {
      setTimeout(() => window.updateChartTheme(), 50);
    }
    updateAccountUI();
    applyTranslations();
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  function exitWorkspace() {
    clearSession();
    const dd = document.getElementById('account-dropdown');
    if (dd) dd.classList.add('hidden');
    const gate = document.getElementById('auth-gate');
    const ws = document.getElementById('app-workspace');
    if (ws) { ws.classList.add('hidden'); ws.style.display = 'none'; }
    if (gate) { gate.classList.remove('hidden'); gate.style.display = 'flex'; }
    showAuthError('login-error', '');
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }

  function applyTranslations() {
    const lang = getLang();
    const t = I18N[lang];
    document.documentElement.lang = lang;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (t[key]) el.textContent = t[key];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const key = el.getAttribute('data-i18n-ph');
      if (t[key]) el.setAttribute('placeholder', t[key]);
    });

    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) langBtn.textContent = t.langToggle;
    const authLangBtn = document.getElementById('auth-lang-toggle-btn');
    if (authLangBtn) authLangBtn.textContent = t.langToggle;

    // Update active header page title in current language
    const visibleTab = Array.from(document.querySelectorAll('.tab-content')).find(el => !el.classList.contains('hidden'));
    if (visibleTab) {
      const tabId = typeof activeWorkspaceTab==='string'?activeWorkspaceTab:visibleTab.id.replace('tab-', '');
      const meta = TAB_META.find(m => m.id === tabId);
      const titleEl = document.getElementById('header-page-title');
      if (meta && titleEl) titleEl.textContent = lang === 'en' ? meta.en : meta.bn;
    }

    updateAccountUI();
    applyWorkspaceUiTranslations(lang);
    if (typeof refreshAnalyticsPresentation === 'function') refreshAnalyticsPresentation();
    if (typeof renderTransactionsTable === 'function') renderTransactionsTable();
    if (typeof refreshKpiDetails === 'function') refreshKpiDetails();
    const kpiLabels = {sales:['মোট বিক্রির বিস্তারিত','Total sales details'],count:['বিক্রির সংখ্যার বিস্তারিত','Sales count details'],profit:['নিট লাভের বিস্তারিত','Net profit details'],baki:['বাকি খাতা দেখুন','View customer dues']};
    Object.entries(kpiLabels).forEach(([key,labels])=>document.getElementById('kpi-link-'+key)?.setAttribute('aria-label',labels[lang==='en'?1:0]));
  }

  const WS_ORIG_TEXT = new WeakMap();
  const WS_BN_EN = [
    ['স্বাগতম,', 'Welcome,'],
    ['দোকান ও মালিকের প্রোফাইল','Store & Owner Profile'],
    ['আপনার নাম','Your name'],
    ['দোকানের এলাকা / ঠিকানা','Store area / address'],
    ['দোকানের নাম','Store name'],
    ['পরিবর্তন সংরক্ষণ করুন','Save changes'],
    ['কারবার সম্পর্কে','About KarBaar'],
    ['সেটিংসে ফিরুন','Back to settings'],
    ['প্রোফাইল সম্পাদনা করুন','Edit profile'],
    ['JSON ব্যাকআপ','JSON backup'],
    ['নিরাপত্তা সম্পর্কে বিস্তারিত','Security details'],
    ['প্রজেক্টের প্রযুক্তিগত তথ্য','Project architecture'],
    ['পরীক্ষার প্রমাণ ও Judge Center','Test evidence & Judge Center'],
    ['নিরাপত্তা ও দায়িত্বশীল AI','Security & responsible AI'],
    ['সেটিংস','Settings'],
    ['বিক্রির হিসাব','Sales & receipts'],
    ['আয়–ব্যয়','Income & expenses'],
    ['ভাষা ও থিম','Language & theme'],
    ['AI সংযোগ','AI connection'],
    ['ডেটা ব্যাকআপ','Data backup'],
    ['গোপনীয়তা ও ডেটা','Privacy & data'],
    ['বর্তমান মূল্য', 'Current price'],
    ['স্টকের অবস্থা', 'Stock status'],
    ['বিক্রির টাকা', 'Sales value'],
    ['বিক্রির বিশ্লেষণ:', 'Sales breakdown:'],
    ['বিস্তারিত পরামর্শ নিন', 'View advice'],
    ['বিক্রির সংখ্যা', 'Sales count'],
    ['নিট লাভ', 'Net profit'],
    ['মোট অনাদায়ী বকেয়া', 'Outstanding balance'],
    ['ড্যাশবোর্ড', 'Dashboard'],
    ['স্টক ও পণ্য', 'Inventory'],
    ['ইনভেন্টরি ও', 'Inventory &'],
    ['দৈনিক আয়-ব্যয়', 'Transactions'],
    ['বাকি খাতা', 'Baki Khata'],
    ['Karbaar AI উপদেষ্টা', 'Karbaar AI Advisor'],
    ['ব্যবসার পরামর্শ', 'Business Advice'],
    ['আর্কিটেকচার ও সেটিংস', 'Architecture & Settings'],
    ['ডেটা এক্সপোর্ট', 'Export Data'],
    ['মোট বিক্রি', 'Total Sales'],
    ['মোট লাভ', 'Total Profit'],
    ['মোট বাকি', 'Total Baki'],
    ['ক্যাশ ড্রয়ার', 'Cash Drawer'],
    ['নতুন পণ্য যোগ করুন', 'Add Product'],
    ['নতুন এন্ট্রি যোগ করুন', 'Add Entry'],
    ['নতুন কাস্টমার বাকি লিখুন', 'Add Customer'],
    ['দৈনিক আয় ও ব্যয়ের খতিয়ান', 'Daily Transactions & Ledger'],
    ['স্মার্ট বাকি খাতা', 'Smart Baki Khata'],
    ['ব্যবসার সার্বিক পরামর্শ', 'Overall Business Advice'],
    ['অগ্রাধিকার ১', 'Priority 1'],
    ['ভয়েস স্পিকার', 'Voice Speaker'],
    ['সংযোগ পরীক্ষা', 'Connection Test'],
    ['নতুন চ্যাট', 'New Chat'],
    ['সিস্টেম আর্কিটেকচার', 'System Architecture'],
    ['ডেমো ডেটা রিসেট', 'Reset Demo Data'],
    ['দোকান ও স্বত্বাধিকারীর প্রোফাইল', 'Store Profile'],
    ['খালি অবস্থা থেকে শুরু', 'Start Fresh'],
    ['প্রোফাইল','Profile'],
    ['ডেটা রিসেট','Reset data'],
    ['থিম', 'Theme']
  ];
  function applyWorkspaceUiTranslations(lang) {
    const ws = document.getElementById('app-workspace');
    if (!ws) return;
    const walker = document.createTreeWalker(ws, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      if (!node.parentElement || ['SCRIPT', 'STYLE'].includes(node.parentElement.tagName)) continue;
      if (!WS_ORIG_TEXT.has(node)) WS_ORIG_TEXT.set(node, node.nodeValue);
      const orig = WS_ORIG_TEXT.get(node);
      if (lang === 'bn') {
        if (node.nodeValue !== orig) node.nodeValue = orig;
      } else {
        let out = orig;
        for (const [bn, en] of WS_BN_EN) {
          if (out.includes(bn)) out = out.split(bn).join(en);
        }
        if (node.nodeValue !== out) node.nodeValue = out;
      }
    }
  }

  // ----------------- Login, Forgot Password, Google Picker -----------------
  function handleLoginSubmit(e) {
    e.preventDefault();
    const idVal = (document.getElementById('login-id')?.value || '').trim().toLowerCase();
    const passVal = document.getElementById('login-password')?.value || '';
    const lang = getLang();

    if (!idVal || !passVal) {
      showAuthError('login-error', lang === 'en' ? 'Please enter both username/email and password.' : 'অনুগ্রহ করে ইউজার আইডি ও পাসওয়ার্ড দিন।');
      return;
    }

    const users = getUsers();
    const matched = users.find(u =>
      (u.id.toLowerCase() === idVal || (u.email && u.email.toLowerCase() === idVal)) &&
      u.password === passVal
    );
    if (!matched) {
      showAuthError('login-error', lang === 'en' ? 'Invalid sandbox ID or password.' : 'আইডি বা পাসওয়ার্ড সঠিক নয়।');
      return;
    }

    showAuthError('login-error', '');
    enterWorkspace({
      id: matched.id,
      name: matched.name,
      nameEn: matched.nameEn || matched.name,
      email: matched.email,
      store: matched.store,
      provider: 'sandbox_credentials',
      loggedInAt: new Date().toISOString()
    });
  }

  function startSimulatedVoiceDemo() {
    const phaseEl = document.getElementById('kb-sim-phase');
    const uttEl = document.getElementById('kb-sim-utterance');
    const txEl = document.getElementById('kb-sim-tx');
    const saleEl = document.getElementById('kb-sim-sale');
    const stockEl = document.getElementById('kb-sim-stock');
    const diqEl = document.getElementById('kb-sim-demandiq');
    if (!phaseEl || !uttEl || !txEl || !saleEl || !stockEl || !diqEl) return;

    const steps = [
      { phase: 'ভয়েস শুনছে…', utt: '“…”', tx: 'অপেক্ষমান', sale: '—', stock: '২০ লিটার', showDiq: false },
      { phase: 'ভয়েস কমান্ড গৃহীত', utt: '“দুই লিটার সয়াবিন তেল বিক্রি করলাম ৩৭০ টাকায়।”', tx: 'বিশ্লেষণ হচ্ছে…', sale: '—', stock: '২০ লিটার', showDiq: false },
      { phase: 'টাইপড অ্যাকশন প্রিভিউ', utt: '“দুই লিটার সয়াবিন তেল বিক্রি করলাম ৩৭০ টাকায়।”', tx: 'সয়াবিন তেল · ২ লিটার', sale: '৳৩৭০ (খসড়া)', stock: '২০ লিটার', showDiq: false },
      { phase: 'বিক্রি ও মজুদ আপডেট', utt: '“দুই লিটার সয়াবিন তেল বিক্রি করলাম ৩৭০ টাকায়।”', tx: 'সয়াবিন তেল · ২ লিটার', sale: '+ ৳৩৭০ (নিশ্চিত)', stock: '২০ → ১৮ লিটার', showDiq: true }
    ];

    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const s = steps[3];
      phaseEl.textContent = s.phase;
      uttEl.textContent = s.utt;
      txEl.textContent = s.tx;
      saleEl.textContent = s.sale;
      stockEl.textContent = s.stock;
      diqEl.classList.remove('hidden');
      return;
    }

    let idx = 0;
    setInterval(() => {
      idx = (idx + 1) % steps.length;
      const s = steps[idx];
      phaseEl.textContent = s.phase;
      uttEl.textContent = s.utt;
      txEl.textContent = s.tx;
      saleEl.textContent = s.sale;
      stockEl.textContent = s.stock;
      diqEl.classList.toggle('hidden', !s.showDiq);
    }, 3200);
  }

  function toggleLoginPassword() {
    const inp = document.getElementById('login-password');
    const icon = document.getElementById('toggle-login-password-icon');
    if (!inp) return;
    const isPass = inp.type === 'password';
    inp.type = isPass ? 'text' : 'password';
    if (icon) {
      icon.setAttribute('data-lucide', isPass ? 'eye-off' : 'eye');
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }
  }

  function fillDemoCredentials() {
    const idEl = document.getElementById('login-id');
    const pwEl = document.getElementById('login-password');
    if (idEl) idEl.value = 'rahman';
    if (pwEl) pwEl.value = 'karbaar2026';
    showAuthError('login-error', '');
  }

  // ----------------- Workspace Search -----------------
  let searchActiveIndex = -1;

  function runWorkspaceSearch(query) {
    const box = document.getElementById('workspace-search-results');
    if (!box) return;
    searchActiveIndex = -1;
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    const lang = getLang();
    const results = [];

    // 1. Quick Actions
    const quickActions = [
      { titleBn: 'নতুন পণ্য যোগ করুন', titleEn: 'Add Product', sub: 'Inventory', tab: 'inventory', action: 'openProductModal', kw: 'add product new item নতুন পণ্য যোগ' },
      { titleBn: 'নতুন বিক্রি বা খরচ লিখুন', titleEn: 'Add Sale / Expense', sub: 'Ledger', tab: 'ledger', action: 'openTransactionModal', kw: 'new sale expense বিক্রি খরচ যোগ' },
      { titleBn: 'নতুন বাকি লিখুন', titleEn: 'Add Baki Entry', sub: 'Baki', tab: 'baki', action: 'openBakiModal', kw: 'add baki due বাকি যোগ' }
    ];
    quickActions.forEach(qa => {
      if (qa.titleBn.toLowerCase().includes(q) || qa.titleEn.toLowerCase().includes(q) || qa.kw.includes(q)) {
        results.push({
          type: lang === 'en' ? 'Action' : 'অ্যাকশন',
          title: lang === 'en' ? qa.titleEn : qa.titleBn,
          sub: lang === 'en' ? qa.titleBn : qa.titleEn,
          tab: qa.tab,
          action: qa.action
        });
      }
    });

    // 2. Modules / Tabs
    TAB_META.forEach(m => {
      if (m.bn.toLowerCase().includes(q) || m.en.toLowerCase().includes(q) || m.kw.includes(q)) {
        results.push({
          type: lang === 'en' ? 'Module' : 'মডিউল',
          title: lang === 'en' ? m.en : m.bn,
          sub: lang === 'en' ? m.bn : m.en,
          tab: m.id
        });
      }
    });

    // 3. Inventory
    const Store = typeof window.getWorkspaceSearchState === "function" ? window.getWorkspaceSearchState() : null;
    let invList = (Store && Array.isArray(Store.inventory)) ? Store.inventory : null;
    if (!invList) {
      try { invList = JSON.parse(localStorage.getItem('karbaar_inventory') || '[]'); } catch (_) { invList = []; }
    }
    (Array.isArray(invList)?invList:[]).forEach(p => {
      if ((p.name && p.name.normalize('NFC').toLowerCase().includes(q.normalize('NFC'))) || (p.short && p.short.normalize('NFC').toLowerCase().includes(q.normalize('NFC')))) {
        results.push({
          type: lang === 'en' ? 'Product' : 'পণ্য',
          title: p.name,
          sub: `${p.stock} ${p.unit} · ৳${p.sell}`,
          tab: 'inventory'
        });
      }
    });

    // 4. Baki customers
    let bakiArr = (Store && Array.isArray(Store.bakiList)) ? Store.bakiList : null;
    if (!bakiArr) {
      try { bakiArr = JSON.parse(localStorage.getItem('karbaar_baki') || '[]'); } catch (_) { bakiArr = []; }
    }
    (Array.isArray(bakiArr)?bakiArr:[]).forEach(b => {
      if ((b.name && b.name.normalize('NFC').toLowerCase().includes(q.normalize('NFC'))) || (b.phone && b.phone.includes(q))) {
        results.push({
          type: lang === 'en' ? 'Baki' : 'বাকি',
          title: b.name,
          sub: `৳${b.amount}`,
          tab: 'baki'
        });
      }
    });

    if (results.length === 0) {
      box.innerHTML = `<div class="px-4 py-3 text-xs text-slate-400 text-center">${escapeHtml(I18N[lang].noResults)}</div>`;
    } else {
      box.innerHTML = results.slice(0, 8).map((r, idx) => `
        <button type="button" data-search-idx="${idx}" data-search-tab="${escapeHtml(r.tab)}" data-search-action="${escapeHtml(r.action || '')}" class="search-result-item w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 flex items-center justify-between gap-2 transition border-b last:border-0 border-slate-100 dark:border-slate-800/60">
          <div class="min-w-0">
            <p class="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">${escapeHtml(r.title)}</p>
            <p class="text-[11px] text-slate-400 truncate">${escapeHtml(r.sub)}</p>
          </div>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-md bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 shrink-0">${escapeHtml(r.type)}</span>
        </button>
      `).join('');
    }
    box.classList.remove('hidden');
  }

  function selectSearchItem(item) {
    if (!item) return;
    const tab = item.getAttribute('data-search-tab');
    const action = item.getAttribute('data-search-action');
    if (tab && typeof window.switchTab === 'function') window.switchTab(tab);
    if (action && typeof window[action] === 'function') window[action]();
    const box = document.getElementById('workspace-search-results');
    const input = document.getElementById('workspace-search-input');
    if (box) box.classList.add('hidden');
    if (input) input.value = '';
    searchActiveIndex = -1;
  }

  function toggleAccountDropdown() {
    const dd = document.getElementById('account-dropdown');
    if (!dd) return;
    dd.classList.toggle('hidden');
  }

  // ----------------- Init & Event Wiring -----------------
  let authShellInitialized=false;
  function initAuthShell() {
    if(authShellInitialized){const session=getSession();if(session)enterWorkspace(session);else exitWorkspace();return;}
    authShellInitialized=true;
    applyTranslations();
    startSimulatedVoiceDemo();

    // Wire auth form events
    document.getElementById('login-form')?.addEventListener('submit', handleLoginSubmit);
    document.getElementById('toggle-login-password')?.addEventListener('click', toggleLoginPassword);
    document.getElementById('demo-fill-btn')?.addEventListener('click', fillDemoCredentials);
    // Wire workspace controls
    document.getElementById('lang-toggle-btn')?.addEventListener('click', toggleWorkspaceLang);
    document.getElementById('auth-lang-toggle-btn')?.addEventListener('click', toggleWorkspaceLang);
    document.getElementById('account-menu-btn')?.addEventListener('click', toggleAccountDropdown);
    document.getElementById('btn-sign-out')?.addEventListener('click', exitWorkspace);
    document.getElementById('account-settings-btn')?.addEventListener('click', () => {
      document.getElementById('account-dropdown')?.classList.add('hidden');
      if (typeof window.switchTab === 'function') window.switchTab('architecture');
    });

    const searchInput = document.getElementById('workspace-search-input');
    const searchResults = document.getElementById('workspace-search-results');
    if (searchInput) {
      searchInput.addEventListener('input', e => runWorkspaceSearch(e.target.value));
      searchInput.addEventListener('focus', e => {
        if (e.target.value.trim()) runWorkspaceSearch(e.target.value);
      });
      searchInput.addEventListener('keydown', e => {
        if (!searchResults || searchResults.classList.contains('hidden')) return;
        const items = Array.from(searchResults.querySelectorAll('.search-result-item'));
        if (!items.length) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          searchActiveIndex = (searchActiveIndex + 1) % items.length;
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          searchActiveIndex = (searchActiveIndex - 1 + items.length) % items.length;
        } else if (e.key === 'Enter') {
          e.preventDefault();
          selectSearchItem(items[searchActiveIndex >= 0 ? searchActiveIndex : 0]);
          return;
        } else if (e.key === 'Escape') {
          searchResults.classList.add('hidden');
          searchActiveIndex = -1;
          return;
        }
        items.forEach((el, idx) => {
          el.classList.toggle('bg-brand-50', idx === searchActiveIndex);
          el.classList.toggle('dark:bg-slate-800', idx === searchActiveIndex);
        });
      });
    }
    if (searchResults) {
      searchResults.addEventListener('click', e => {
        const item = e.target.closest('[data-search-tab]');
        if (item) selectSearchItem(item);
      });
    }

    document.addEventListener('click', e => {
      const accBtn = document.getElementById('account-menu-btn');
      const accDd = document.getElementById('account-dropdown');
      if (accDd && !accDd.classList.contains('hidden')) {
        if (!accDd.contains(e.target) && (!accBtn || !accBtn.contains(e.target))) {
          accDd.classList.add('hidden');
        }
      }
      if (searchResults && !searchResults.classList.contains('hidden')) {
        if (!searchResults.contains(e.target) && (!searchInput || !searchInput.contains(e.target))) {
          searchResults.classList.add('hidden');
        }
      }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        document.getElementById('account-dropdown')?.classList.add('hidden');
        document.getElementById('workspace-search-results')?.classList.add('hidden');
      }
    });
    // Check existing session
    const session = getSession();
    if (session) {
      enterWorkspace(session);
    } else {
      exitWorkspace();
    }
  }

  // Hook switchTab so header title respects active language
  const origSwitchTab = window.switchTab;
  if (typeof origSwitchTab === 'function') {
    window.switchTab = function (tabName) {
      origSwitchTab(tabName);
      const lang = getLang();
      const normalized = tabName;
      const meta = TAB_META.find(m => m.id === normalized);
      const titleEl = document.getElementById('header-page-title');
      if (meta && titleEl) titleEl.textContent = lang === 'en' ? meta.en : meta.bn;
    };
  }

  root.KarbaarAuth = {
    initAuthShell,
    toggleWorkspaceLang,
    exitWorkspace,
    runWorkspaceSearch
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuthShell);
  } else {
    initAuthShell();
  }
})(window);
