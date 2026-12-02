// KarBaar AI — Public Judge Center & 10 Login-Free Routes
(function (root) {
  'use strict';

  const ROUTES = [
    { path: '/app', label: 'App Workspace', bn: 'অ্যাপ' },
    { path: '/demo-user', label: 'Demo User', bn: 'ডেমো মার্চেন্ট' },
    { path: '/demo-admin', label: 'Demo Admin', bn: 'ডেমো অ্যাডমিন' },
    { path: '/admin', label: 'Admin', bn: 'অ্যাডমিন' },
    { path: '/data', label: 'Data', bn: 'ডেটা' },
    { path: '/security', label: 'Security', bn: 'সিকিউরিটি' },
    { path: '/architecture', label: 'Architecture', bn: 'আর্কিটেকচার' },
    { path: '/presentation', label: 'Presentation', bn: 'প্রেজেন্টেশন' },
    { path: '/pitchdeck', label: 'Pitch Deck', bn: 'পিচ ডেক' },
    { path: '/audit', label: 'Audit', bn: 'অডিট' }
  ];

  const EVAL_CASES = [
    { input: 'রহিমকে ২ কেজি চাল বাকিতে দিলাম', intent: 'baki_sale', validation: 'PASS', hitl: 'CONFIRMED', outcome: 'Expected: Stock -2kg, Baki +৳140 (demo price)' },
    { input: '৫০০ গ্রাম চিনি নগদ বিক্রি', intent: 'cash_sale (unit: 500g -> 0.5kg)', validation: 'PASS', hitl: 'CONFIRMED', outcome: 'Expected: Stock -0.5kg, Cash +৳70 (demo price)' },
    { input: '২ কেজি সয়াবিন তেল বিক্রি', intent: 'unit_mismatch (L vs kg)', validation: 'CLARIFY', hitl: 'BLOCKED', outcome: '0 mutation (asks liter)' },
    { input: 'বাকি দিলাম ১০০ টাকা', intent: 'missing_customer', validation: 'CLARIFY', hitl: 'BLOCKED', outcome: '0 mutation (asks name)' },
    { input: 'ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো', intent: 'undo_last', validation: 'PASS', hitl: 'EXECUTED', outcome: 'Expected: LIFO reversal' }
  ];

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function getRoute() {
    const h = location.hash || '';
    if (h.startsWith('#/')) return h.slice(1).split('?')[0];
    const p = location.pathname.replace(/\/+$/, '') || '/';
    if (ROUTES.some(r => r.path === p)) return p;
    return null;
  }

  function runtimeState(){ return typeof window.getWorkspaceSearchState === "function" ? window.getWorkspaceSearchState() : null; }
  function runConsistencyCheck() {
    const S = runtimeState();
    if (!S) return { ok: false, checks: [] };
    const cash = S.cash;
    const openBakiSum = (S.bakiList || []).filter(b => !b.settled).reduce((a, b) => a + (b.amount || 0), 0);
    const checks = [
      { name: 'Cash Drawer == CashIn - CashOut', ok: Math.abs(cash.netCashDrawer - (cash.totalCashIn - cash.totalCashOut)) < 0.005, detail: `৳${cash.netCashDrawer}` },
      { name: 'Stats Baki == Sum(Open Baki)', ok: Math.abs(S.stats.baki-openBakiSum)<0.005, detail: `৳${S.stats.baki} vs ৳${openBakiSum}` },
      { name: 'No NaN/Infinity in Inventory', ok: (S.inventory || []).every(p => Number.isFinite(p.stock) && Number.isFinite(p.sell)), detail: `${(S.inventory || []).length} SKUs` },
      { name: 'Runtime state snapshot available', ok: true, detail: 'getWorkspaceSearchState()' }
    ];
    return { ok: checks.every(c => c.ok), checks };
  }

  function exportAnonymizedAudit() {
    const S = runtimeState();
    const consistency = runConsistencyCheck();
    const payload = {
      app: 'KarBaar AI',
      exportedAt: new Date().toISOString(),
      testStatus: {
        nodeFinancialSuite: 'V6.4 local Node PASS (24/24)',
        healthEndpointTest: 'PASS (1/1)',
        directRouteAndLayoutCdp: 'V6.1 Windows smoke reported PASS; V6.4 browser verification pending',
        fullE2eSuite: 'V6.1 reconciled browser suite: 70/70 recorded; V6.4 browser rerun pending'
      },
      limitations: [
        'Browser localStorage persistence in single-device sandbox mode',
        'Sequential pseudonymization (e.g. গ্রাহক-১) is not cryptographic masking',
        'Field pilot validation with 5-10 merchants: not yet validated in field',
        'V6.4 full browser regression and visual parity pending'
      ],
      metrics: S ? {
        totalSalesBDT: S.stats.sales,
        totalProfitBDT: S.stats.profit,
        openBakiBDT: S.stats.baki,
        skuCount: (S.inventory || []).length,
        txCount: (S.transactionsList || []).length,
        anonymizedBakiCount: (S.bakiList || []).filter(b => !b.settled).length
      } : {},
      runtimeContract: S ? 'LOADED: getWorkspaceSearchState()' : 'UNVERIFIED: getWorkspaceSearchState() was not loaded by the deployed entrypoint',
      evidenceLinks: ['docs/competition-readiness/V6_2_UI_ACCEPTANCE.md']
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'karbaar-anonymized-audit.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderJudgeNav(activePath) {
    const groups = [
      { id: 'product', label: 'Product', paths: ['/app', '/demo-user', '/presentation', '/pitchdeck'] },
      { id: 'trust', label: 'Trust & Architecture', paths: ['/architecture', '/data', '/security'] },
      { id: 'audit', label: 'Audit', paths: ['/audit', '/demo-admin', '/admin'] }
    ];
    const activeGroup = groups.find(g => g.paths.includes(activePath)) || groups[2];
    return `
      <div class="bg-slate-900 text-white px-4 sm:px-6 py-3 space-y-2">
        <div class="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex items-center gap-2.5 font-extrabold">
            <span class="px-2 py-0.5 rounded bg-brand-600">JUDGE CENTER</span>
            <span class="text-slate-400 hidden sm:inline">KarBaar AI · AIBC 2026</span>
            <a href="#/app" class="text-xs text-violet-200 underline">Back to workspace</a>
          </div>
          <div class="flex items-center gap-1.5">
            ${groups.map(g => `<a href="#${g.paths[0]}" class="px-3 py-1.5 rounded-xl font-bold transition ${g.id === activeGroup.id ? 'bg-brand-600 text-white' : 'text-slate-300 hover:bg-slate-800'}">${g.label}</a>`).join('')}
          </div>
        </div>
        <div class="max-w-5xl mx-auto flex flex-wrap items-center gap-1.5 text-[11px] border-t border-slate-800 pt-2">
          ${activeGroup.paths.map(p => `<a href="#${p}" class="px-2.5 py-1 rounded-lg font-semibold ${activePath === p ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}">${p}</a>`).join('')}
        </div>
      </div>`;
  }

  function renderRoutePage(path) {
    const hasRuntimeStore = Boolean(runtimeState());
    const S = runtimeState() || { stats: {}, inventory: [], bakiList: [], transactionsList: [], undoStack: [] };
    const consistency = runConsistencyCheck();
    const card = (title, body) => `<section class="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm"><h2 class="text-base font-extrabold text-slate-900 dark:text-white">${title}</h2>${body}</section>`;
    const runtimeWarning = !hasRuntimeStore ? card('Runtime Evidence Unavailable', '<p class="text-xs text-amber-800 dark:text-amber-200 leading-relaxed"><b>UNVERIFIED:</b> The deployed entrypoint has not loaded <code>getWorkspaceSearchState()</code>. The telemetry, cross-surface checks, and anonymized metrics below are not live product evidence in this session.</p>') : '';

    if (path === '/demo-admin' || path === '/admin') {
      const txs = (S.transactionsList || []).slice(0, 6);
      return `
        <div class="space-y-5">
          ${runtimeWarning}
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div><h1 class="text-2xl font-extrabold text-slate-900 dark:text-white">Governance & Admin Console</h1><p class="text-xs text-slate-500">Runtime telemetry, audit trail, model health, role permissions & data controls</p></div>
            <div class="flex gap-2">
              <button type="button" onclick="window.KarbaarJudge.exportAnonymizedAudit()" class="px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">Export Anonymized Audit</button>
              <a href="#/demo-user" class="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">Open Merchant App</a>
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            ${card('Model Status & Latency', `<p class="text-xs text-slate-600 dark:text-slate-300">Primary: <b>Netlify Serverless Gemini Proxy</b><br>Fallback: <b>Local Deterministic Rule Engine (while the app is loaded)</b><br>Rate Limit: <b>20 req/min/IP</b> (unified)</p>`)}
            ${card('Failed / Blocked Requests', `<p class="text-xs text-slate-600 dark:text-slate-300">Invalid/negative/NaN/over-stock mutations blocked at deterministic boundary: <b>0 silent commits</b>.<br>Undo stack depth: <b>${(S.undoStack || []).length}</b></p>`)}
            ${card('Demo Roles (not enforced access control)', `<ul class="text-xs space-y-1 text-slate-600 dark:text-slate-300"><li><b>Merchant:</b> Voice/manual entry + HITL confirm + Undo</li><li><b>Admin:</b> Audit view, anonymized export, reset</li><li><b>Auditor:</b> Read-only public routes</li></ul>`)}
          </div>
          ${card('Runtime Audit & Decision Log', `<div class="overflow-x-auto"><table class="w-full text-xs text-left"><thead><tr class="border-b border-slate-200 dark:border-slate-800 text-slate-400"><th class="py-2">Time</th><th>Type</th><th>Description</th><th>Amount</th></tr></thead><tbody>${txs.map(t => `<tr class="border-b border-slate-100 dark:border-slate-800/60"><td class="py-2">${esc(t.ts ? new Date(t.ts).toLocaleDateString('en-GB',{timeZone:'Asia/Dhaka'}) : 'Unknown')}</td><td>${esc(t.type)}</td><td>${esc('Local ledger entry')}</td><td class="font-bold">৳${esc(t.amount)}</td></tr>`).join('') || '<tr><td colspan="4" class="py-3 text-slate-400">No transactions yet.</td></tr>'}</tbody></table></div>`)}
        </div>`;
    }

    if (path === '/data') {
      return `
        <div class="space-y-5">
          <h1 class="text-2xl font-extrabold text-slate-900 dark:text-white">Data Governance & Sovereignty</h1>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${card('Storage & Lineage', `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">Current sandbox stores versioned state in browser <code>localStorage</code> (<code>karbaar_state_v1</code>; legacy keys mirrored for compatibility). Production roadmap: PostgreSQL + Row-Level Security (tenant isolation) + encrypted backups.</p>`)}
            ${card('PII & Pseudonymization Disclosure', `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">Advice context uses sequential customer aliases. This is pseudonymization, not encryption. User messages and chat history may contain personal data and be sent to Gemini. External assets require network access.</p>`)}
          </div>
        </div>`;
    }

    if (path === '/security') {
      return `
        <div class="space-y-5">
          <h1 class="text-2xl font-extrabold text-slate-900 dark:text-white">Security & Threat Model</h1>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${card('Auth & Sandbox Boundary', `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">The entry screen is explicitly a <b>Sandbox Demo Gate</b> for evaluation—not production authentication. Production requires server-side sessions, OAuth/OIDC, and tenant-scoped JWTs.</p>`)}
            ${card('API & Rate-Limit Controls', `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">Serverless proxy (<code>netlify/functions/karbaar-ai.js</code>) keeps <code>GEMINI_API_KEY</code> server-only, enforces instance-local <b>20 req/min/IP and 60 req/min total</b>, 50KB payload cap, and never exposes key length on health checks.</p>`)}
          </div>
        </div>`;
    }

    if (path === '/architecture') {
      const movedArchitecture=document.getElementById('judge-architecture-details')?.innerHTML||'';
      return `
        <div class="space-y-5">
          <h1 class="text-2xl font-extrabold text-slate-900 dark:text-white">7-Step AI-Native Architecture & Bengali Eval</h1>
          ${movedArchitecture}
          ${card('DemandIQ statistical methods', `<p class="text-xs text-slate-600 dark:text-slate-300">Candidates: last, mean7, mean28, seasonal7, trend. Sparse demand: mean28-intermittent. Complete days only; missing sales days are treated as zero. Sparse demand remains difficult; synthetic tests are not field validation.</p>`)}
          ${card('Deterministic Execution Boundary', `<p class="text-xs text-slate-600 dark:text-slate-300"><b>1. Raw Bengali Utterance</b> → <b>2. Typed Action Schema</b> → <b>3. Ambiguity & Unit Validation</b> → <b>4. Human-in-the-Loop (HITL) Confirm</b> → <b>5. Idempotent Ledger Commit</b> → <b>6. Stock/Cash/Baki Deltas</b> → <b>7. One-Tap LIFO Undo</b>.</p>`)}
          ${card('Bengali Utterance Examples (Expected Outcomes; Synthetic)', `<div class="overflow-x-auto"><table class="w-full text-xs text-left"><thead><tr class="border-b border-slate-200 dark:border-slate-800 text-slate-400"><th class="py-2">Utterance</th><th>Intent</th><th>Validation</th><th>HITL</th><th>Outcome</th></tr></thead><tbody>${EVAL_CASES.map(c => `<tr class="border-b border-slate-100 dark:border-slate-800/60"><td class="py-2 font-medium">${esc(c.input)}</td><td><code>${esc(c.intent)}</code></td><td><b>${c.validation}</b></td><td>${c.hitl}</td><td>${esc(c.outcome)}</td></tr>`).join('')}</tbody></table></div>`)}
        </div>`;
    }

    if (path === '/presentation' || path === '/pitchdeck') {
      const slides = [
        ['01 · Problem', 'Bangladeshi micro-merchants lose cash & credit visibility to manual khata errors; typing Bengali forms during rush hours is too slow.'],
        ['02 · Core Flow', 'বাংলায় বলা → Typed Actions → Unit/Ambiguity Validation → HITL Confirm → Ledger Delta → DemandIQ Forecast → 1-Tap Undo.'],
        ['03 · AI Boundary', 'LLM extracts intent only; deterministic accounting rules decide whether money or stock can mutate. Local fallback continues core bookkeeping while the app is loaded; full offline/app-shell uptime is not independently verified.'],
        ['04 · Validation & Honest Status', '24/24 Node financial tests + 1/1 health test: PASS. V6.1 reconciled Tier-1: 70/70 recorded. V6.4 local tests available; fresh browser and visual verification pending. Full 164-case production/field proof is not established. Field pilot (5-10 merchants): not yet validated.'],
        ['05 · Commercial & Scale', 'Freemium SaaS hypothesis for SMEs; migration path to multi-tenant PostgreSQL RLS + distributor/MFS reconciliation.']
      ];
      return `
        <div class="space-y-5">
          <h1 class="text-2xl font-extrabold text-slate-900 dark:text-white">${path === '/pitchdeck' ? 'Pitch Deck' : 'Product Presentation'}</h1>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">${slides.map(([h, b]) => card(h, `<p class="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">${b}</p>`)).join('')}</div>
        </div>`;
    }

    // /audit default
    return `
      <div class="space-y-5">
        ${runtimeWarning}
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div><h1 class="text-2xl font-extrabold text-slate-900 dark:text-white">System Audit & Consistency</h1><p class="text-xs text-slate-500">Runtime single-source-of-truth checks & anonymized export</p></div>
          <button type="button" onclick="window.KarbaarJudge.exportAnonymizedAudit()" class="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold">One-Click Anonymized Audit Export</button>
        </div>
        ${card('Runtime Cross-Surface Consistency Checks', `<div class="space-y-2">${consistency.checks.map(c => `<div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs"><span class="font-bold">${esc(c.name)}</span><span class="px-2 py-0.5 rounded font-bold ${c.ok ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${c.ok ? 'PASS' : 'FAIL'} · ${esc(c.detail)}</span></div>`).join('')}</div>`)}
        ${card('Honest Disclosure & Test Status', `<ul class="text-xs space-y-1.5 text-slate-600 dark:text-slate-300 list-disc pl-4"><li>Seeded data is synthetic demo data for evaluation. Illustrative analytics are separate from the financial ledger and forecast inputs.</li><li>Field merchant pilot (5-10 shops): <b>not yet validated</b>.</li><li>Node financial suite (24/24) &amp; health handler (1/1): <b>PASS</b>.</li><li>Direct-route &amp; 375px/1440px CDP smoke test: <b>NOT VERIFIED</b> for this release.</li><li>Tier-1 E2E: <b>V6.1 historical 70/70 recorded; V6.4 full suite not verified</b>.</li><li>Full 164-case production/field proof is <b>not established</b>.</li></ul>`)}
      </div>`;
  }

  function handleRoute() {
    const path = getRoute();
    const jc = document.getElementById('judge-center-view');
    const gate = document.getElementById('auth-gate');
    const ws = document.getElementById('app-workspace');

    if (!path || path === '/app') {
      if (jc) jc.classList.add('hidden');
      if(window.KarbaarAuth)window.KarbaarAuth.initAuthShell();
      return;
    }

    if (path === '/demo-user') {
      if (jc) jc.classList.add('hidden');
      try {
        localStorage.setItem('karbaar_auth_session', JSON.stringify({
          id: 'demo-merchant',
          name: 'রহমান মিয়া (Demo)',
          nameEn: 'Rahman Mia (Demo)',
          email: 'demo@karbaar.app',
          provider: 'demo',
          authVersion: 2,
          loggedInAt: new Date().toISOString()
        }));
      } catch (e) {}
      if (gate) { gate.classList.add('hidden'); gate.style.display = 'none'; }
      if (ws) { ws.classList.remove('hidden'); ws.style.display = 'flex'; }
      if (window.KarbaarUI && window.KarbaarUI.initUI) window.KarbaarUI.initUI();
      if (window.KarbaarAuth && window.KarbaarAuth.initAuthShell) window.KarbaarAuth.initAuthShell();
      return;
    }

    if (ROUTES.some(r => r.path === path)) {
      if (gate) {gate.classList.add('hidden');gate.style.display='none';}
      if (ws) {ws.classList.add('hidden');ws.style.display='none';}
      if (jc) {
        jc.classList.remove('hidden');
        jc.innerHTML = renderJudgeNav(path) + `<div class="max-w-5xl mx-auto p-4 sm:p-8">${renderRoutePage(path)}</div>`;
      }
    }
  }

  window.addEventListener('hashchange', handleRoute);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', handleRoute);
  } else {
    handleRoute();
  }

  root.KarbaarJudge = {
    ROUTES,
    runConsistencyCheck,
    exportAnonymizedAudit,
    handleRoute
  };
})(window);
