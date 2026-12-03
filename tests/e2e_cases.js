'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SCRATCH_ROOT = path.resolve(__dirname, '..', '..');
const DEFAULT_KARBAAR_DIR = path.join(SCRATCH_ROOT, 'karbaar');
const DEFAULT_FINAL_REVIEW_DIR = path.join(SCRATCH_ROOT, 'FINAL REVIEW');

const REFERENCE_MANIFEST = {
  karbaar: {
    'DEMO_SCRIPT_BN.md': { sha256: '1818F405256B364BE25BB2F72678778A5CFD4D7692C264F7BD67B3690CA099FE', size: 6961 },
    'FINAL_AUDIT.md': { sha256: '33EE9944A16F162CF69542BD1DCC1C53BDBB4C38C271F0DB6A6E52687FAC5459', size: 11181 },
    'index.html': { sha256: 'C1E5FA18C23A26C53F34D40A6A2FBD761D47DC94C13EBE6E43362B7B076E34A3', size: 293626 },
    'JUDGE_QA_BN.md': { sha256: 'AC44673B47146609397A86740738E2D12DAE7FE84434D875DC3BE561FECD926E', size: 11629 },
    'karbaar_60s_intro_master.mp4': { sha256: '36E97F1413E5258D04883D948EFCE3ECAED2D5601BEEEBC3AEF4114879417CAE', size: 18649274 },
    'README.md': { sha256: '3F07F58CF59B9AE49EC60432371508A9A8C12FFBE1804F44A66BFE0F9FEC9108', size: 13792 },
  },
  'FINAL REVIEW': {
    'CHANGELOG.md': { sha256: '16F50F9120C6F635BD68FAF89D3CA700B60B28BDF5F0B2A8BF402ED73C1B33CB', size: 4282 },
    'DEMO_SCRIPT_BN.md': { sha256: '1818F405256B364BE25BB2F72678778A5CFD4D7692C264F7BD67B3690CA099FE', size: 6961 },
    'DEPLOYMENT_GUIDE_BN.md': { sha256: 'FBCE70E7487B9EF56D321D8CA6ABCD2D383DFAA30919D013E255998F62ABADBA', size: 3370 },
    'FEATURE_STATUS.md': { sha256: '3D7D5A7F7C132FBFE298E951FFC7B4D8CF18E262B77B356BF692E2E1DACBA96F', size: 5176 },
    'FINAL_AUDIT.md': { sha256: '33EE9944A16F162CF69542BD1DCC1C53BDBB4C38C271F0DB6A6E52687FAC5459', size: 11181 },
    'JUDGE_QA_BN.md': { sha256: 'AC44673B47146609397A86740738E2D12DAE7FE84434D875DC3BE561FECD926E', size: 11629 },
    'karbaar-final-deploy.zip': { sha256: '7E62C124AD0882F2381DE8AC44DABB0B36CC3737A26397931B74348899AE4F9D', size: 1435781 },
    'TEST_RESULTS.md': { sha256: 'C3E413960018D8E50F55236FF722750EBE09ABB8C0E9A796EE0196E25F2C31EC', size: 11680 },
  },
};

function assert(cond, message) {
  if (!cond) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'Expected equality'}: expected=${JSON.stringify(expected)}, actual=${JSON.stringify(actual)}`);
  }
}

function assertIncludes(haystack, needle, message) {
  const h = String(haystack == null ? '' : haystack);
  if (!h.includes(needle)) {
    throw new Error(`${message || 'Expected substring'}: missing ${JSON.stringify(needle)} in ${JSON.stringify(h.slice(0, 300))}`);
  }
}

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
function bnToEn(str) {
  return String(str == null ? '' : str).replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

function parseBDT(str) {
  const clean = bnToEn(str).replace(/[৳,\s]/g, '');
  const m = clean.match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : NaN;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertNoRuntimeErrors(cdp, opts = {}) {
  const tel = cdp.getTelemetry();
  assertEqual(tel.pageErrors.length, 0, `Uncaught page errors: ${tel.pageErrors.join(' | ')}`);
  assertEqual(tel.consoleErrors.length, 0, `Console errors: ${tel.consoleErrors.join(' | ')}`);
  if (!opts.allowLucideWarnings) {
    assertEqual(tel.lucideWarnings.length, 0, `Lucide warnings: ${tel.lucideWarnings.join(' | ')}`);
  }
  const failed = tel.failedResponses.filter((r) => {
    if (opts.allowAi404 && r.url.includes('/.netlify/functions/karbaar-ai')) return false;
    return true;
  });
  assertEqual(failed.length, 0, `Failed HTTP responses: ${JSON.stringify(failed)}`);
  assertEqual(tel.loadingFailed.length, 0, `Network loadingFailed: ${JSON.stringify(tel.loadingFailed)}`);
}

async function clickAny(cdp, selectors) {
  for (const sel of selectors) {
    const ok = await cdp.evalFn((s) => {
      function isVis(el) {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const st = getComputedStyle(cur);
          if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
          cur = cur.parentElement;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !el.disabled;
      }
      const vis = Array.from(document.querySelectorAll(s)).find(isVis);
      if (!vis) return false;
      vis.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      vis.click();
      return true;
    }, sel);
    if (ok) {
      await sleep(50);
      return true;
    }
  }
  throw new Error(`None of selectors visible/clickable: ${selectors.join(', ')}`);
}

async function clickButtonMatching(cdp, containerSelector, regexOrStrings) {
  const patterns = Array.isArray(regexOrStrings) ? regexOrStrings : [regexOrStrings];
  const serialized = patterns.map((p) => (p instanceof RegExp ? { type: 're', source: p.source, flags: p.flags } : { type: 'str', val: String(p) }));
  const ok = await cdp.evalFn((containerSel, pats) => {
    function isVis(el) {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const st = getComputedStyle(cur);
        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
        cur = cur.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && !el.disabled;
    }
    const root = containerSel ? document.querySelector(containerSel) : document;
    if (!root) return false;
    const btns = Array.from(root.querySelectorAll('button, [role="button"], a'));
    for (const btn of btns) {
      if (!isVis(btn)) continue;
      const txt = (btn.textContent || '').trim();
      const aria = (btn.getAttribute('aria-label') || '') + ' ' + (btn.getAttribute('title') || '');
      const hay = `${txt} ${aria}`;
      const matched = pats.some((p) =>
        p.type === 're' ? new RegExp(p.source, p.flags).test(hay) : hay.includes(p.val)
      );
      if (matched) {
        btn.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        btn.click();
        return true;
      }
    }
    return false;
  }, containerSelector, serialized);
  if (!ok) {
    throw new Error(`No matching visible button in ${containerSelector || 'document'} for ${JSON.stringify(patterns.map(String))}`);
  }
  await sleep(60);
}

async function loginWithCredentials(cdp, id = 'rahman', password = 'karbaar2026') {
  await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 6000 });
  await cdp.waitForSelector('#login-id', { visible: true, timeout: 4000 });
  await cdp.type('#login-id', id);
  await cdp.type('#login-password', password);
  await cdp.click('#login-submit');
  await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 6000 });
  await sleep(100);
}

async function ensureAuthenticated(cdp, baseUrl, opts = {}) {
  if (opts.reset !== false) {
    await cdp.resetSession(baseUrl);
  }
  const hasGate = await cdp.exists('#auth-gate');
  if (hasGate) {
    const gateVisible = await cdp.isVisible('#auth-gate');
    if (gateVisible) {
      await loginWithCredentials(cdp, opts.id || 'rahman', opts.password || 'karbaar2026');
    }
  }
  await cdp.waitForSelector('#tab-dashboard', { visible: false, timeout: 5000 });
  await cdp.eval(`(() => { if (typeof saveToLocalStorage === 'function' && !localStorage.getItem('karbaar_inventory')) { saveToLocalStorage(); } return true; })()`);
  await sleep(80);
}

async function switchTab(cdp, tabId) {
  const targetSection = tabId === 'ledger' ? 'transactions' : tabId;
  const desktopBtn = `#nav-${tabId}`;
  const menubarBtn = `#workspace-menubar [data-tab="${tabId}"], #workspace-menubar button[onclick*="'${tabId}'"], #workspace-menubar a[data-tab="${tabId}"]`;
  const bottomBtn = `#bnav-${tabId}`;

  if (await cdp.isVisible(desktopBtn)) {
    await cdp.click(desktopBtn);
  } else if (await cdp.isVisible(menubarBtn)) {
    await cdp.click(menubarBtn);
  } else if (await cdp.isVisible(bottomBtn)) {
    await cdp.click(bottomBtn);
  } else {
    // Mobile drawer fallback
    await clickAny(cdp, ['button[onclick*="toggleMobileSidebar"]', '#mobile-menu-btn']);
    await sleep(120);
    await cdp.click(`#mnav-${tabId}`);
  }
  await cdp.waitForSelector(`#tab-${targetSection}`, { visible: true, timeout: 5000 });
  await sleep(80);
}

async function openForgotPanel(cdp) {
  await cdp.waitForSelector('#forgot-password-btn', { visible: true, timeout: 4000 });
  await cdp.click('#forgot-password-btn');
  await cdp.waitForSelector('#forgot-password-panel', { visible: true, timeout: 4000 });
}

async function forgotStep1Lookup(cdp, id = 'rahman') {
  const inputSel = await cdp.evalFn(() => {
    const p = document.querySelector('#forgot-password-panel');
    if (!p) return null;
    const inp = p.querySelector('#forgot-id, input[name="id"], input[name="username"], input[type="text"]');
    return inp ? (inp.id ? '#' + inp.id : '#forgot-password-panel input[type="text"]') : null;
  });
  assert(inputSel, 'Forgot password Step 1 lookup input not found');
  await cdp.type(inputSel, id);
  await clickAny(cdp, [
    '#forgot-step1-submit',
    '#forgot-password-panel form button[type="submit"]',
    '#forgot-password-panel button[type="submit"]',
  ]).catch(async () => {
    await clickButtonMatching(cdp, '#forgot-password-panel', [/OTP/i, /ওটিপি/, /খুঁজ/, /পাঠান/, /Continue/i, /Next/i, /পরবর্তী/, /Lookup/i, /যাচাই/]);
  });
  await sleep(120);
}

async function extractDemoOtp(cdp) {
  return cdp.evalFn(() => {
    const panel = document.querySelector('#forgot-password-panel');
    if (!panel) return null;
    const explicit = panel.querySelector('[data-demo-otp], #forgot-demo-otp');
    const raw = explicit ? explicit.textContent : panel.textContent;
    const bn = '০১২৩৪৫৬৭৮৯';
    const norm = String(raw || '').replace(/[০-৯]/g, (d) => String(bn.indexOf(d)));
    const m =
      norm.match(/(?:OTP|Code|কোড|ওটিপি)[^0-9]{0,25}(\d{4,6})/i) ||
      norm.match(/\b(\d{6})\b/) ||
      norm.match(/\b(\d{4,5})\b/);
    return m ? m[1] : null;
  });
}

async function forgotStep2VerifyOtp(cdp, otp) {
  const otpSel = '#forgot-otp, #forgot-password-panel input[name="otp"], #forgot-password-panel input[placeholder*="OTP" i], #forgot-password-panel input[placeholder*="ওটিপি"], #forgot-password-panel input[type="text"], #forgot-password-panel input[type="number"]';
  const actualSel = await cdp.evalFn((sel) => {
    const els = Array.from(document.querySelectorAll(sel));
    const vis = els.find((el) => {
      const st = getComputedStyle(el);
      return st.display !== 'none' && st.visibility !== 'hidden' && !el.closest('.hidden') && el.getBoundingClientRect().width > 0;
    });
    if (!vis) return null;
    if (!vis.id) vis.setAttribute('data-e2e-otp', '1');
    return vis.id ? '#' + vis.id : '[data-e2e-otp="1"]';
  }, otpSel);
  assert(actualSel, 'Forgot password Step 2 OTP input not found');
  await cdp.type(actualSel, otp);
  await clickAny(cdp, [
    '#forgot-step2-submit',
    '#forgot-password-panel form button[type="submit"]',
    '#forgot-password-panel button[type="submit"]',
  ]).catch(async () => {
    await clickButtonMatching(cdp, '#forgot-password-panel', [/Verify/i, /যাচাই/, /Confirm/i, /নিশ্চিত/, /পরবর্তী/, /Next/i]);
  });
  await sleep(120);
}

async function forgotStep3SetPassword(cdp, newPass, confirmPass) {
  const passSelectors = await cdp.evalFn(() => {
    const panel = document.querySelector('#forgot-password-panel');
    if (!panel) return [];
    const inputs = Array.from(panel.querySelectorAll('input[type="password"]')).filter((el) => {
      const st = getComputedStyle(el);
      return st.display !== 'none' && !el.closest('.hidden') && el.getBoundingClientRect().width > 0;
    });
    return inputs.map((el, i) => {
      if (!el.id) el.setAttribute('data-e2e-fp', String(i));
      return el.id ? '#' + el.id : `[data-e2e-fp="${i}"]`;
    });
  });
  assert(passSelectors.length >= 1, 'Forgot password Step 3 password input(s) not found');
  await cdp.type(passSelectors[0], newPass);
  if (passSelectors.length >= 2) {
    await cdp.type(passSelectors[1], confirmPass !== undefined ? confirmPass : newPass);
  }
  await clickAny(cdp, [
    '#forgot-step3-submit',
    '#forgot-password-panel form button[type="submit"]',
    '#forgot-password-panel button[type="submit"]',
  ]).catch(async () => {
    await clickButtonMatching(cdp, '#forgot-password-panel', [/Reset/i, /Save/i, /Update/i, /রিসেট/, /পরিবর্তন/, /সংরক্ষণ/, /নতুন পাসওয়ার্ড/]);
  });
  await sleep(150);
}

async function openGooglePicker(cdp) {
  await cdp.waitForSelector('#google-signin-btn', { visible: true, timeout: 4000 });
  await cdp.click('#google-signin-btn');
  await cdp.waitForSelector('#google-picker-modal', { visible: true, timeout: 4000 });
}

async function openTxModal(cdp) {
  await clickAny(cdp, [
    'button[onclick*="openTransactionModal"]',
    '#btn-open-transaction',
  ]);
  await cdp.waitForSelector('#modal-transaction', { visible: true, timeout: 4000 });
}

async function openBakiModal(cdp) {
  await switchTab(cdp, 'baki');
  await clickAny(cdp, [
    'button[onclick*="openBakiModal"]',
    '#btn-open-baki',
  ]);
  await cdp.waitForSelector('#modal-baki', { visible: true, timeout: 4000 });
}

async function openProductModal(cdp, idx) {
  await switchTab(cdp, 'inventory');
  if (idx === undefined) {
    await clickAny(cdp, ['button[onclick="openProductModal()"]', 'button[onclick*="openProductModal()"]']);
  } else {
    await cdp.evalFn((i) => {
      const btns = Array.from(document.querySelectorAll('#inventory-grid button[onclick*="openProductModal("]'));
      if (!btns[i]) throw new Error('Product edit button not found at index ' + i);
      btns[i].click();
    }, idx);
  }
  await cdp.waitForSelector('#modal-product', { visible: true, timeout: 4000 });
}

async function waitForAiReply(cdp, prevDivCount = 0, timeout = 8000) {
  await cdp.waitForCondition(
    `(() => {
      const btn = document.querySelector('#tab-ai-advisor form button[type="submit"]');
      const box = document.querySelector('#chat-box');
      if (!btn || !box) return false;
      if (btn.disabled) return false;
      if (box.querySelector('.animate-spin')) return false;
      return box.children.length >= ${prevDivCount + 2};
    })()`,
    { timeout, interval: 60 }
  );
  // Wait for typewriterEffect on the latest .bot-text to finish typing
  let lastLen = -1;
  for (let i = 0; i < 20; i++) {
    const curLen = await cdp.eval(`(() => {
      const els = document.querySelectorAll('#chat-box .bot-text');
      const last = els[els.length - 1];
      return last ? last.textContent.length : 0;
    })()`);
    if (curLen > 0 && curLen === lastLen) break;
    lastLen = curLen;
    await sleep(140);
  }
}

async function submitChat(cdp, promptText) {
  if (!(await cdp.isVisible('#tab-ai-advisor'))) {
    await switchTab(cdp, 'ai-advisor');
  }
  await cdp.waitForSelector('#chat-input', { visible: true, timeout: 4000 });
  const prevCount = await cdp.eval(`document.querySelector('#chat-box').children.length`);
  await cdp.type('#chat-input', promptText);
  await cdp.click('#tab-ai-advisor form button[type="submit"]');
  await waitForAiReply(cdp, prevCount);
}

async function clickLastHitlButton(cdp, kind) {
  const patterns = kind === 'confirm' ? ['নিশ্চিত', 'Confirm', '✅'] : ['বাতিল', 'Cancel', '✖'];
  const clicked = await cdp.evalFn((pats) => {
    const box = document.querySelector('#chat-box');
    if (!box) return false;
    const btns = Array.from(box.querySelectorAll('button')).filter((b) => {
      const txt = (b.textContent || '').trim();
      return !b.disabled && pats.some((p) => txt.includes(p));
    });
    if (!btns.length) return false;
    const target = btns[btns.length - 1];
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    target.click();
    return true;
  }, patterns);
  assert(clicked, `HITL ${kind} button not found or disabled in #chat-box`);
  await sleep(160);
}

async function clickThemeToggle(cdp) {
  await clickAny(cdp, [
    'header button[onclick*="toggleTheme"]',
    '#theme-toggle-btn',
    '#mobile-theme-toggle-btn',
    'button[onclick*="toggleTheme"]',
  ]);
  await sleep(120);
}

async function handleConfirmModalIfPresent(cdp) {
  await sleep(80);
  const customBtn = await cdp.evalFn(() => {
    const sel = '[data-confirm-ok], #confirm-modal-ok, .confirm-modal button[data-action="confirm"]';
    const b = document.querySelector(sel);
    if (b && getComputedStyle(b).display !== 'none' && !b.closest('.hidden')) {
      b.click();
      return true;
    }
    return false;
  });
  return customBtn;
}

async function triggerStartFresh(cdp) {
  cdp.setDialogBehavior({ accept: true });
  await clickAny(cdp, ['#demo-banner button[onclick*="startFresh"]', 'button[onclick*="startFresh"]']);
  await handleConfirmModalIfPresent(cdp);
  await sleep(150);
}

async function triggerResetDemoData(cdp) {
  cdp.setDialogBehavior({ accept: true });
  await switchTab(cdp, 'architecture');
  await clickAny(cdp, ['button[onclick*="resetDemoData"]', '#btn-reset-demo']);
  await handleConfirmModalIfPresent(cdp);
  await sleep(150);
}

async function getActiveLang(cdp) {
  return cdp.evalFn(() => document.documentElement.lang || localStorage.getItem('karbaar_lang') || 'bn');
}

async function toggleWorkspaceLang(cdp) {
  await cdp.waitForSelector('#lang-toggle-btn', { visible: true, timeout: 4000 });
  await cdp.click('#lang-toggle-btn');
  await sleep(120);
}

// =====================================================================
// TIER 1 — FEATURE COVERAGE (70 TESTS: 5 x 14 FEATURE AREAS)
// =====================================================================
const TIER_1_TESTS = [
  // ---------- F01: Login Gate & ID/Password Auth ----------
  {
    id: 'T1-F01-01', tier: 1, feature: 'F01', viewport: 'both',
    name: 'Initial unauthenticated load gates workspace (security-equivalent: no fake OAuth/OTP)',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      assert(await cdp.isVisible('#auth-gate'), '#auth-gate must be visible on initial unauthenticated load');
      assert(!(await cdp.isVisible('#app-workspace')), '#app-workspace must remain hidden when unauthenticated');
      assert(await cdp.isVisible('#login-form'), '#login-form must be visible');
      assert(await cdp.isVisible('#login-id'), '#login-id must be visible');
      assert(await cdp.isVisible('#login-password'), '#login-password must be visible');
      assert(await cdp.isVisible('#login-submit'), '#login-submit must be visible');
      assert(!(await cdp.isVisible('#forgot-password-btn')), 'Fake client-side #forgot-password-btn must remain hidden');
      assert(!(await cdp.exists('#google-signin-btn')), 'Fake client-side #google-signin-btn must remain absent');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F01-02', tier: 1, feature: 'F01', viewport: 'both',
    name: 'Seeded demo credentials login succeeds',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assert(!(await cdp.isVisible('#auth-gate')), '#auth-gate must hide after login');
      assert(await cdp.isVisible('#app-workspace'), '#app-workspace must be visible after login');
      assert(await cdp.isVisible('#tab-dashboard'), '#tab-dashboard must be visible after login');
      const sessionRaw = await cdp.eval(`localStorage.getItem('karbaar_auth_session')`);
      assert(sessionRaw, 'karbaar_auth_session must be stored');
      const session = JSON.parse(sessionRaw);
      assertEqual(session.provider, 'sandbox_credentials', 'Session provider should be sandbox_credentials');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F01-03', tier: 1, feature: 'F01', viewport: 'both',
    name: 'Password show/hide visibility toggle',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.type('#login-password', 'karbaar2026');
      assertEqual(await cdp.getAttr('#login-password', 'type'), 'password', 'Initial type should be password');
      await clickAny(cdp, [
        '#login-form [data-toggle-password]',
        '#toggle-login-password',
        '#login-form button[aria-label*="password" i]',
        '#login-form button[type="button"]',
      ]);
      assertEqual(await cdp.getAttr('#login-password', 'type'), 'text', 'Type should toggle to text');
      assertEqual(await cdp.getValue('#login-password'), 'karbaar2026', 'Input value must be preserved');
      await clickAny(cdp, [
        '#login-form [data-toggle-password]',
        '#toggle-login-password',
        '#login-form button[aria-label*="password" i]',
        '#login-form button[type="button"]',
      ]);
      assertEqual(await cdp.getAttr('#login-password', 'type'), 'password', 'Type should toggle back to password');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F01-04', tier: 1, feature: 'F01', viewport: 'both',
    name: 'Session persists across page reload',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      await cdp.reload();
      assert(!(await cdp.isVisible('#auth-gate')), '#auth-gate must stay hidden after reload');
      assert(await cdp.isVisible('#app-workspace'), '#app-workspace must stay visible after reload');
      assert(await cdp.isVisible('#btn-sign-out'), '#btn-sign-out must be visible after reload');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F01-05', tier: 1, feature: 'F01', viewport: 'both',
    name: 'Demo quick-fill or whitespace-trimmed login succeeds',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      const hasDemoBtn = await cdp.isVisible('[data-demo-fill], #demo-fill-btn');
      if (hasDemoBtn) {
        await cdp.click('[data-demo-fill], #demo-fill-btn');
        await cdp.click('#login-submit');
      } else {
        await cdp.type('#login-id', '  rahman  ');
        await cdp.type('#login-password', 'karbaar2026');
        await cdp.click('#login-submit');
      }
      await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 6000 });
      assert(await cdp.isVisible('#app-workspace'), 'Workspace must open for trimmed/demo credentials');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F02: Security-Equivalent Sandbox Boundary (Superseded Fake OTP) ----------
  {
    id: 'T1-F02-01', tier: 1, feature: 'F02', viewport: 'both',
    name: 'Security-equivalent: fake browser password-recovery panel is absent',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      assert(!(await cdp.isVisible('#forgot-password-panel')), 'Fake #forgot-password-panel must not be visible');
      assert(!(await cdp.isVisible('#forgot-password-btn')), 'Fake #forgot-password-btn must not be visible');
      assert(await cdp.isVisible('#login-form'), '#login-form must remain accessible');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F02-02', tier: 1, feature: 'F02', viewport: 'both',
    name: 'Security-equivalent: no client-side OTP generator is exposed in auth gate',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      const gateText = await cdp.getText('#auth-gate');
      assert(!/demoOtp|OTP:/i.test(gateText), 'Auth gate must not expose browser-generated OTP');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F02-03', tier: 1, feature: 'F02', viewport: 'both',
    name: 'Security-equivalent: invalid credentials remain rejected at auth gate',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.type('#login-id', 'rahman');
      await cdp.type('#login-password', 'wrongpass999');
      await cdp.click('#login-submit');
      await sleep(150);
      assert(await cdp.isVisible('#auth-gate'), 'Invalid password must keep #auth-gate visible');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must stay hidden on invalid password');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F02-04', tier: 1, feature: 'F02', viewport: 'both',
    name: 'Security-equivalent: sandbox credentials do not persist plaintext passwords',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      const sess = await cdp.eval(`localStorage.getItem('karbaar_auth_session')`);
      assert(sess && !sess.includes('karbaar2026'), 'Session must not store plaintext password');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F02-05', tier: 1, feature: 'F02', viewport: 'both',
    name: 'Security-equivalent: seeded demo credentials login opens workspace cleanly',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assert(await cdp.isVisible('#app-workspace'), 'Workspace must open with seeded demo credentials');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F03: Security-Equivalent Demo Access & Sign-Out (Superseded Fake Google OAuth) ----------
  {
    id: 'T1-F03-01', tier: 1, feature: 'F03', viewport: 'both',
    name: 'Security-equivalent: simulated Google OAuth picker modal is absent',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      assert(!(await cdp.exists('#google-signin-btn')), 'Fake #google-signin-btn must be absent');
      assert(!(await cdp.exists('#google-picker-modal')), 'Fake #google-picker-modal must be absent');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F03-02', tier: 1, feature: 'F03', viewport: 'both',
    name: 'Security-equivalent: sandbox session never claims google provider',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      const session = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_auth_session')`));
      assert(session.provider !== 'google', 'Sandbox session must not masquerade as google OAuth');
      assertEqual(session.provider, 'sandbox_credentials', 'Provider must be sandbox_credentials');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F03-03', tier: 1, feature: 'F03', viewport: 'both',
    name: 'Security-equivalent: passwordless /demo-user route sets sandbox session',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.navigate(`${ctx.baseUrl.replace(/\/index\.html$/, '')}/demo-user`);
      await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 6000 });
      const session = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_auth_session')`));
      assert(session && session.provider !== 'google', 'Demo route must not claim google OAuth');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F03-04', tier: 1, feature: 'F03', viewport: 'both',
    name: 'Security-equivalent: sandbox session persists across reload without OAuth',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      await cdp.reload();
      assert(await cdp.isVisible('#app-workspace'), 'Workspace must stay visible on reload');
      const session = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_auth_session')`));
      assertEqual(session.provider, 'sandbox_credentials', 'sandbox_credentials session must persist');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F03-05', tier: 1, feature: 'F03', viewport: 'both',
    name: 'Security-equivalent: Sign-Out from sandbox session returns to Login Gate',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      await cdp.waitForSelector('#btn-sign-out', { visible: true, timeout: 3000 });
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must hide after Sign-Out');
      const sess = await cdp.eval(`localStorage.getItem('karbaar_auth_session')`);
      assert(!sess, 'karbaar_auth_session must be cleared on Sign-Out');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F04: Workspace Sidebar, Drawer, Dock & Menubar ----------
  {
    id: 'T1-F04-01', tier: 1, feature: 'F04', viewport: 'desktop',
    name: 'Desktop sidebar switches all 7 tabs and updates header title',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const tabs = ['dashboard', 'inventory', 'transactions', 'baki', 'ai-advisor', 'advice', 'architecture'];
      const seenTitles = new Set();
      for (const tab of tabs) {
        await cdp.click(`#nav-${tab}`);
        await sleep(60);
        const visibleTabs = await cdp.evalFn(() =>
          Array.from(document.querySelectorAll('.tab-content')).filter((el) => !el.classList.contains('hidden')).map((el) => el.id)
        );
        assertEqual(visibleTabs.length, 1, `Expected exactly 1 visible tab when switching to ${tab}`);
        assertEqual(visibleTabs[0], `tab-${tab}`, `Expected #tab-${tab} visible`);
        const title = await cdp.getText('#header-page-title');
        assert(title && title !== 'undefined', `Invalid header title for ${tab}: ${title}`);
        seenTitles.add(title);
      }
      assert(seenTitles.size >= 6, `Expected distinct header titles across tabs (including advice), got ${seenTitles.size}`);
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F04-02', tier: 1, feature: 'F04', viewport: 'desktop',
    name: 'Desktop ledger alias or menubar transactions routes cleanly',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      if (await cdp.isVisible('#nav-ledger')) {
        await cdp.click('#nav-ledger');
      } else {
        await clickAny(cdp, ['#workspace-menubar [data-tab="transactions"]', '#workspace-menubar button[onclick*="transactions"]']);
      }
      assert(await cdp.isVisible('#tab-transactions'), '#tab-transactions must become visible');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F04-03', tier: 1, feature: 'F04', viewport: 'desktop',
    name: 'Workspace menubar switches modules cleanly',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      for (const tab of ['inventory', 'baki', 'advice', 'ai-advisor']) {
        await clickAny(cdp, [
          `#nav-${tab}`,
          `button.nav-btn[data-tab="${tab}"]`,
        ]);
        await cdp.waitForSelector(`#tab-${tab}`, { visible: true, timeout: 3000 });
        assert(await cdp.isVisible(`#tab-${tab}`), `Menubar click should activate #tab-${tab}`);
      }
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F04-04', tier: 1, feature: 'F04', viewport: 'mobile',
    name: 'Mobile slide-out drawer opens, navigates, and auto-closes',
    async run(cdp, ctx) {
      await cdp.setViewport(375, 812, true);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await clickAny(cdp, ['button[onclick*="toggleMobileSidebar"]', '#mobile-menu-btn']);
      await sleep(160);
      const openRect = await cdp.getBoundingRect('#mobile-sidebar');
      assert(openRect && openRect.right > 50, 'Mobile drawer must slide on-screen when opened');
      await cdp.click('#mnav-baki');
      await sleep(200);
      assert(await cdp.isVisible('#tab-baki'), '#tab-baki must become visible');
      const closedHasTranslate = await cdp.eval(`document.getElementById('mobile-sidebar').classList.contains('-translate-x-full')`);
      assert(closedHasTranslate, 'Mobile drawer must auto-close after navigation');
      assert(!(await cdp.isVisible('#mobile-sidebar-backdrop')), 'Backdrop must hide when drawer closes');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F04-05', tier: 1, feature: 'F04', viewport: 'mobile',
    name: 'Mobile bottom dock switches core views',
    async run(cdp, ctx) {
      await cdp.setViewport(375, 812, true);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      for (const tab of ['inventory', 'ai-advisor', 'baki', 'dashboard']) {
        await cdp.click(`#bnav-${tab}`);
        await cdp.waitForSelector(`#tab-${tab}`, { visible: true, timeout: 3000 });
        assert(await cdp.isVisible(`#tab-${tab}`), `Bottom dock #bnav-${tab} must show #tab-${tab}`);
      }
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F05: Header Sign-Out & Sandbox Identity ----------
  {
    id: 'T1-F05-01', tier: 1, feature: 'F05', viewport: 'both',
    name: 'Security-equivalent: #btn-sign-out is visible and #account-menu-btn is absent',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      assert(await cdp.isVisible('#btn-sign-out'), '#btn-sign-out must be visible');
      assert(!(await cdp.exists('#account-menu-btn')), 'Legacy #account-menu-btn must remain absent');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F05-02', tier: 1, feature: 'F05', viewport: 'both',
    name: 'Security-equivalent: sandbox session metadata is stored under karbaar_auth_session',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const sess = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_auth_session')`));
      assert(sess && sess.provider === 'sandbox_credentials', 'Session must use sandbox_credentials');
      assert(await cdp.isVisible('#btn-sign-out'), '#btn-sign-out must be visible');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F05-03', tier: 1, feature: 'F05', viewport: 'both',
    name: 'Security-equivalent: #account-dropdown is absent and no fake OAuth metadata shown',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      assert(!(await cdp.exists('#account-dropdown')), 'Legacy #account-dropdown must remain absent');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F05-04', tier: 1, feature: 'F05', viewport: 'both',
    name: 'Security-equivalent: architecture/settings tab remains accessible via sidebar nav',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'architecture');
      await cdp.waitForSelector('#tab-architecture', { visible: true, timeout: 3000 });
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F05-05', tier: 1, feature: 'F05', viewport: 'both',
    name: 'Sign-Out clears auth session while preserving ledger mutations',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openBakiModal(cdp);
      await cdp.type('#baki-name', 'টেস্ট সংরক্ষণ');
      await cdp.type('#baki-phone', '01711223344');
      await cdp.type('#baki-amount', '500');
      await cdp.type('#baki-desc', 'চাল');
      await cdp.click('#modal-baki form button[type="submit"]');
      await sleep(100);
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      await switchTab(cdp, 'baki');
      const tableText = await cdp.getText('#baki-table-body');
      assertIncludes(tableText, 'টেস্ট সংরক্ষণ', 'Ledger mutation must survive Sign-Out and re-login');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F06: Bilingual Language Switcher (BN <-> EN) ----------
  {
    id: 'T1-F06-01', tier: 1, feature: 'F06', viewport: 'both',
    name: 'Default language is Bangla (bn) on initial load',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      assertEqual(await getActiveLang(cdp), 'bn', 'Default html lang must be bn');
      const gateText = await cdp.getText('#auth-gate');
      assert(/[\u0980-\u09FF]/.test(gateText), 'Auth gate should display Bangla copy by default');
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      const title = await cdp.getText('#header-page-title');
      assert(/[\u0980-\u09FF]/.test(title), 'Header title should display Bangla copy by default');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F06-02', tier: 1, feature: 'F06', viewport: 'desktop',
    name: 'Switching BN -> EN translates header, nav, menubar, dashboard',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await toggleWorkspaceLang(cdp);
      assertEqual(await cdp.eval(`localStorage.getItem('karbaar_lang')`), 'en', 'karbaar_lang must be en');
      assertEqual(await cdp.eval(`document.documentElement.lang`), 'en', 'html[lang] must be en');
      const title = await cdp.getText('#header-page-title');
      assert(/Dashboard/i.test(title), `Header title should be English Dashboard, got: ${title}`);
      const dashText = await cdp.getText('#tab-dashboard');
      assert(!/\bundefined\b/i.test(dashText), 'No raw undefined string allowed in English dashboard');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F06-03', tier: 1, feature: 'F06', viewport: 'desktop',
    name: 'Switching BN -> EN translates all secondary tabs',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await toggleWorkspaceLang(cdp);
      const tabExpectations = {
        inventory: {
          enPattern: /Inventory|Stock|Add Product|Restock|Forecast/i,
          forbiddenBn: ['ইনভেন্টরি ও', 'নতুন পণ্য যোগ করুন'],
        },
        transactions: {
          enPattern: /Transactions|Income|Expense|Ledger|Add Entry|Undo/i,
          forbiddenBn: ['দৈনিক আয় ও ব্যয়ের খতিয়ান', 'নতুন এন্ট্রি যোগ করুন'],
        },
        baki: {
          enPattern: /Baki|Credit|Due|Collection|Add Customer/i,
          forbiddenBn: ['স্মার্ট বাকি খাতা', 'নতুন কাস্টমার বাকি লিখুন'],
        },
        advice: {
          enPattern: /Business Advice|Advice|Priority|Growth|Health/i,
          forbiddenBn: ['ব্যবসার সার্বিক পরামর্শ', 'অগ্রাধিকার ১'],
        },
        'ai-advisor': {
          enPattern: /AI Advisor|Assistant|Voice|New Chat|Connection|Send/i,
          forbiddenBn: ['ভয়েস স্পিকার', 'সংযোগ পরীক্ষা', 'নতুন চ্যাট'],
        },
        architecture: {
          enPattern: /Architecture|Settings|Store Profile|Start Fresh|Reset Demo|Theme/i,
          forbiddenBn: ['সিস্টেম আর্কিটেকচার', 'ডেমো ডেটা রিসেট', 'দোকান ও স্বত্বাধিকারীর প্রোফাইল'],
        },
      };
      for (const [tab, spec] of Object.entries(tabExpectations)) {
        await switchTab(cdp, tab);
        const txt = await cdp.getText(`#tab-${tab}`);
        assert(spec.enPattern.test(txt), `Tab #tab-${tab} should render genuine English UI labels, got: ${txt.slice(0, 200)}`);
        for (const bnHeading of spec.forbiddenBn) {
          assert(!txt.includes(bnHeading), `Tab #tab-${tab} still contains untranslated Bangla heading: ${bnHeading}`);
        }
        assert(!/\bundefined\b/i.test(txt), `Tab #tab-${tab} must not render undefined`);
      }
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F06-04', tier: 1, feature: 'F06', viewport: 'both',
    name: 'Switching EN -> BN restores Bangla UI cleanly',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await toggleWorkspaceLang(cdp);
      assertEqual(await getActiveLang(cdp), 'en', 'Lang should be en');
      await toggleWorkspaceLang(cdp);
      assertEqual(await getActiveLang(cdp), 'bn', 'Lang should restore to bn');
      const title = await cdp.getText('#header-page-title');
      assert(/[\u0980-\u09FF]/.test(title), 'Header title must return to Bangla');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F06-05', tier: 1, feature: 'F06', viewport: 'both',
    name: 'Login Gate language toggle translates auth UI and carries into workspace',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.waitForSelector('#auth-lang-toggle-btn', { visible: true, timeout: 4000 });
      await cdp.click('#auth-lang-toggle-btn');
      await sleep(100);
      assertEqual(await getActiveLang(cdp), 'en', 'Auth lang toggle should switch to en');
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assertEqual(await getActiveLang(cdp), 'en', 'Workspace must inherit English from login gate');
      const title = await cdp.getText('#header-page-title');
      assert(/Dashboard/i.test(title), `Workspace title should open in English: ${title}`);
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F07: Dynamic Global Search Bar ----------
  {
    id: 'T1-F07-01', tier: 1, feature: 'F07', viewport: 'both',
    name: 'Searching a module name navigates to that tab',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.waitForSelector('#workspace-search-input', { visible: true, timeout: 4000 });
      await cdp.type('#workspace-search-input', 'বাকি');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await clickAny(cdp, ['#workspace-search-results [data-tab="baki"]'])
        .catch(() => clickButtonMatching(cdp, '#workspace-search-results', [/বাকি/, /Baki/i]));
      await cdp.waitForSelector('#tab-baki', { visible: true, timeout: 3000 });
      assert(!(await cdp.isVisible('#workspace-search-results')), 'Search dropdown should close after selection');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F07-02', tier: 1, feature: 'F07', viewport: 'both',
    name: 'Searching a live inventory product finds and opens Inventory',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', 'সয়াবিন');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      const resText = await cdp.getText('#workspace-search-results');
      assertIncludes(resText, 'সয়াবিন', 'Search results should show matching inventory product');
      await clickButtonMatching(cdp, '#workspace-search-results', [/সয়াবিন/]);
      await cdp.waitForSelector('#tab-inventory', { visible: true, timeout: 3000 });
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F07-03', tier: 1, feature: 'F07', viewport: 'both',
    name: 'Searching a live baki customer finds and opens Baki Khata',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', 'রফিকুল');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      const resText = await cdp.getText('#workspace-search-results');
      assertIncludes(resText, 'রফিকুল', 'Search results should show matching baki customer');
      await clickButtonMatching(cdp, '#workspace-search-results', [/রফিকুল/]);
      await cdp.waitForSelector('#tab-baki', { visible: true, timeout: 3000 });
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F07-04', tier: 1, feature: 'F07', viewport: 'both',
    name: 'Searching a quick action opens modal or target module',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', 'নতুন পণ্য');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await clickButtonMatching(cdp, '#workspace-search-results', [/নতুন পণ্য/, /Add Product/i, /পণ্য/]);
      await sleep(120);
      const modalOrInv = (await cdp.isVisible('#modal-product')) || (await cdp.isVisible('#tab-inventory'));
      assert(modalOrInv, 'Quick action search should open product modal or inventory tab');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F07-05', tier: 1, feature: 'F07', viewport: 'desktop',
    name: 'Keyboard ArrowDown and Enter selects search result',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', 'স্টক');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await cdp.pressKey('ArrowDown');
      await cdp.pressKey('Enter');
      await sleep(150);
      const activeTab = await cdp.evalFn(() => {
        const el = Array.from(document.querySelectorAll('.tab-content')).find((t) => !t.classList.contains('hidden'));
        return el ? el.id : null;
      });
      assertEqual(activeTab, 'tab-inventory', 'ArrowDown + Enter on স্টক should navigate to #tab-inventory');
      assertNoRuntimeErrors(cdp);
    },
  },
];

TIER_1_TESTS.push(
  // ---------- F08: Dashboard KPIs, Charts & Notifications ----------
  {
    id: 'T1-F08-01', tier: 1, feature: 'F08', viewport: 'both',
    name: 'Dashboard renders live KPIs, Cash Drawer & Health Score dynamically',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const sales = parseBDT(await cdp.getText('#stat-sales'));
      const baki = parseBDT(await cdp.getText('#stat-baki'));
      const profit = parseBDT(await cdp.getText('#stat-profit'));
      const cashDrawer = parseBDT(await cdp.getText('#stat-cash-drawer'));
      assert(sales > 0 && !Number.isNaN(sales), `Expected positive demo sales, got: ${sales}`);
      assert(baki > 0 && !Number.isNaN(baki), `Expected positive demo baki, got: ${baki}`);
      assert(!Number.isNaN(profit), 'Profit must be numeric');
      assert(!Number.isNaN(cashDrawer), 'Cash drawer must be numeric');
      const healthBadge = await cdp.getText('#stat-health-badge');
      assert(healthBadge && healthBadge.length > 0, 'Health badge must be populated');
      const dashText = await cdp.getText('#app-workspace');
      assert(!dashText.includes('৪ কাস্টমার'), 'Hardcoded stale "৪ কাস্টমার" delta must be replaced with live customer count');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F08-02', tier: 1, feature: 'F08', viewport: 'both',
    name: 'Sales Analytics Chart.js canvas renders with valid non-zero dimensions',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const rect = await cdp.getBoundingRect('#salesAnalyticsChart');
      assert(rect && rect.width > 200 && rect.height > 120, `Invalid chart canvas rect: ${JSON.stringify(rect)}`);
      const peak = await cdp.getText('#chart-peak');
      assert(peak && peak.trim().length > 0, '#chart-peak must display non-empty text');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F08-03', tier: 1, feature: 'F08', viewport: 'both',
    name: 'Demand Traffic Week / Month toggle updates bars and badges',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const weekBadge = await cdp.getText('#demand-badge-oil');
      assert(weekBadge !== null && weekBadge.trim().length > 0, '#demand-badge-oil must exist in week mode');
      await cdp.click('#demand-btn-month');
      await sleep(120);
      const monthBadge = await cdp.getText('#demand-badge-oil');
      assert(monthBadge !== null && monthBadge.trim().length > 0, '#demand-badge-oil must exist in month mode');
      const monthSub = await cdp.getText('#demand-period-subtitle');
      assert(monthBadge !== weekBadge || /মাস|Month/i.test(monthSub), 'Month toggle should update Demand Traffic UI');
      await cdp.click('#demand-btn-week');
      await sleep(120);
      const restoredBadge = await cdp.getText('#demand-badge-oil');
      assertEqual(restoredBadge, weekBadge, 'Week toggle should restore weekly badge');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F08-04', tier: 1, feature: 'F08', viewport: 'both',
    name: 'Top Selling Products and Product Sales Status reflect live inventory',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const rowCount = await cdp.eval(`document.querySelectorAll('#top-products-body tr').length`);
      assertEqual(rowCount, 4, 'Demo Top Selling Products table should render 4 rows');
      const safeTxt = await cdp.getText('#dash-safe-count');
      const urgentTxt = await cdp.getText('#dash-urgent-count');
      const collectedTxt = await cdp.getText('#dash-collected');
      assert(safeTxt && !safeTxt.includes('…'), '#dash-safe-count must be populated');
      assert(urgentTxt && !urgentTxt.includes('…'), '#dash-urgent-count must be populated');
      assert(collectedTxt && !collectedTxt.includes('…'), '#dash-collected must be populated');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F08-05', tier: 1, feature: 'F08', viewport: 'both',
    name: 'Notification bell opens dynamic dropdown and marks all read',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#notif-btn');
      await cdp.waitForSelector('#notif-dropdown', { visible: true, timeout: 3000 });
      const ddText = await cdp.getText('#notif-dropdown');
      assert(ddText.length > 20, 'Notification dropdown must contain items');
      const layout = await cdp.checkLayoutIntegrity();
      assertEqual(layout.unrenderedLucide.length, 0, `Unrendered Lucide icons in notifications: ${layout.unrenderedLucide}`);
      await clickButtonMatching(cdp, '#notif-dropdown', [/পঠিত/, /Read/i]);
      await sleep(80);
      assert(!(await cdp.isVisible('#notif-badge')), '#notif-badge must hide after marking all read');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F09: Transactions, WAC Costing & Digital Cash Memo ----------
  {
    id: 'T1-F09-01', tier: 1, feature: 'F09', viewport: 'both',
    name: 'Product cash sale auto-calculates amount, deducts stock, updates KPIs',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      const profitBefore = parseBDT(await cdp.getText('#stat-profit'));
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      await cdp.select('#tx-type', 'income');
      await cdp.select('#tx-product', 'p1');
      await cdp.type('#tx-qty', '2');
      await cdp.type('#tx-amount', '370');
      await sleep(60);
      const enteredAmt = Number(bnToEn(await cdp.getValue('#tx-amount')));
      assertEqual(enteredAmt, 370, 'Entered amount for 2x p1 oil (185) must be 370');
      await cdp.type('#tx-desc', 'তেল বিক্রি');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(120);
      assert(!(await cdp.isVisible('#modal-transaction')), 'Transaction modal must close');
      const firstRowText = await cdp.getText('#transaction-table-body tr:first-child');
      assertIncludes(bnToEn(firstRowText), '370', 'First ledger row should show 370');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore + 370, 'Sales KPI must increase by 370');
      assertEqual(parseBDT(await cdp.getText('#stat-profit')), profitBefore + 30, 'Profit KPI must increase by (185-170)*2 = 30');
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 2, 'p1 stock must drop from 4 to 2');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F09-02', tier: 1, feature: 'F09', viewport: 'both',
    name: 'Purchase restock updates stock and WAC avgCost without inflating profit',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const profitBefore = parseBDT(await cdp.getText('#stat-profit'));
      const cashBefore = parseBDT(await cdp.getText('#stat-cash-drawer'));
      await switchTab(cdp, 'ledger');
      await openTxModal(cdp);
      await cdp.select('#tx-type', 'expense');
      await cdp.select('#tx-category', 'পণ্য ক্রয়');
      await cdp.select('#tx-product', 'p3');
      await cdp.type('#tx-qty', '5');
      await cdp.type('#tx-amount', '420');
      await cdp.type('#tx-desc', 'চাল ক্রয়');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(120);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      const p3 = inv.find((p) => p.id === 'p3');
      assertEqual(p3.stock, 15, 'p3 stock must become 15');
      assert(Math.abs(p3.avgCost - 68) < 0.05, `Expected WAC avgCost 68, got ${p3.avgCost}`);
      assertEqual(parseBDT(await cdp.getText('#stat-profit')), profitBefore, 'Purchase restock must NOT change net profit');
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), cashBefore - 420, 'Cash drawer must drop by 420');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F09-03', tier: 1, feature: 'F09', viewport: 'both',
    name: 'Operating expense reduces profit and cash drawer without receipt button',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const profitBefore = parseBDT(await cdp.getText('#stat-profit'));
      const cashBefore = parseBDT(await cdp.getText('#stat-cash-drawer'));
      await switchTab(cdp, 'ledger');
      await openTxModal(cdp);
      await cdp.select('#tx-type', 'expense');
      await cdp.select('#tx-category', 'দোকান খরচ');
      await cdp.type('#tx-amount', '500');
      await cdp.type('#tx-desc', 'দোকান ভাড়া');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(120);
      assertEqual(parseBDT(await cdp.getText('#stat-profit')), profitBefore - 500, 'Profit must decrease by 500');
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), cashBefore - 500, 'Cash drawer must decrease by 500');
      const hasReceiptBtn = await cdp.eval(`Boolean(document.querySelector('#transaction-table-body tr:first-child button[onclick*="showReceipt"]'))`);
      assert(!hasReceiptBtn, 'Expense row must NOT render a cash memo receipt button');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F09-04', tier: 1, feature: 'F09', viewport: 'both',
    name: 'Digital Cash Memo opens for income row and renders store details',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'transactions');
      await cdp.click('#transaction-table-body button[onclick*="showReceipt"]');
      await cdp.waitForSelector('#modal-receipt', { visible: true, timeout: 3000 });
      const body = await cdp.getText('#receipt-body');
      assertIncludes(body, 'রহমান জেনারেল স্টোর', 'Receipt must show store name');
      assertIncludes(body, '৳', 'Receipt must display currency');
      await cdp.click('#modal-receipt button[onclick*="closeReceipt"]');
      assert(!(await cdp.isVisible('#modal-receipt')), 'Receipt modal must close');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F09-05', tier: 1, feature: 'F09', viewport: 'both',
    name: 'Persistent LIFO Undo reverts last transaction across reload',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      await cdp.select('#tx-type', 'income');
      await cdp.select('#tx-product', 'p1');
      await cdp.type('#tx-qty', '2');
      await cdp.type('#tx-amount', '370');
      await cdp.type('#tx-desc', 'Undo test sale');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      await cdp.reload();
      await ensureAuthenticated(cdp, ctx.baseUrl, { reset: false });
      await switchTab(cdp, 'transactions');
      await cdp.click('#btn-undo-action');
      await sleep(120);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 4, 'p1 stock must revert to 4 after reload + undo');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must revert after undo');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F10: Baki Khata, Collection & WhatsApp Dunning ----------
  {
    id: 'T1-F10-01', tier: 1, feature: 'F10', viewport: 'both',
    name: 'Add new customer baki updates table, KPIs and sidebar badge',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const bakiBefore = parseBDT(await cdp.getText('#stat-baki'));
      await openBakiModal(cdp);
      await cdp.type('#baki-name', 'করিম মিয়া');
      await cdp.type('#baki-phone', '01711000111');
      await cdp.type('#baki-amount', '600');
      await cdp.type('#baki-desc', 'চাল ও ডাল');
      await cdp.click('#modal-baki form button[type="submit"]');
      await sleep(120);
      assertIncludes(await cdp.getText('#baki-table-body'), 'করিম মিয়া', 'New customer must appear in baki table');
      assertEqual(parseBDT(await cdp.getText('#stat-baki')), bakiBefore + 600, 'stat-baki must increase by 600');
      assertEqual(parseBDT(await cdp.getText('#baki-total-card')), bakiBefore + 600, 'baki-total-card must increase by 600');
      const badgeVal = Number(bnToEn(await cdp.getText('#baki-badge-sidebar').catch(() => null) || await cdp.getText('#baki-badge-mobile')));
      assertEqual(badgeVal, 4, 'Active baki badge must increment from 3 to 4');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F10-02', tier: 1, feature: 'F10', viewport: 'both',
    name: 'Partial baki collection reduces due and updates cash drawer without double-counting sales',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      const cashBefore = parseBDT(await cdp.getText('#stat-cash-drawer'));
      await switchTab(cdp, 'baki');
      const collectedBefore = parseBDT(await cdp.getText('#baki-collected-card'));
      await cdp.click('#baki-table-body tr:first-child button[onclick*="openCollectBakiModal"]');
      await cdp.waitForSelector('#modal-collect-baki', { visible: true, timeout: 3000 });
      await cdp.type('#collect-baki-pay-amount', '1000');
      await cdp.type('#collect-baki-note', 'আংশিক পরিশোধ');
      await cdp.click('#modal-collect-baki form button[type="submit"]');
      await sleep(120);
      const rowText = await cdp.getText('#baki-table-body tr:first-child');
      assertIncludes(bnToEn(rowText), '1,400', 'Remaining due for Rafiqul must be 1,400');
      assertEqual(parseBDT(await cdp.getText('#baki-collected-card')), collectedBefore + 1000, 'Collected card must increase by 1000');
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), cashBefore + 1000, 'Cash drawer must increase by 1000');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must NOT double-count baki collection');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F10-03', tier: 1, feature: 'F10', viewport: 'both',
    name: 'Full baki collection marks customer settled and decrements badge',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'baki');
      await cdp.click('#baki-table-body tr:nth-child(2) button[onclick*="openCollectBakiModal"]');
      await cdp.waitForSelector('#modal-collect-baki', { visible: true, timeout: 3000 });
      await cdp.click('#modal-collect-baki form button[type="submit"]');
      await sleep(120);
      const rowText = await cdp.getText('#baki-table-body tr:nth-child(2)');
      assert(/আদায় সম্পন্ন|Settled/i.test(rowText), `Row 2 must show settled status, got: ${rowText}`);
      const bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      assertEqual(bakiList.filter((b) => b.amount > 0).length, 2, 'Active baki count must drop from 3 to 2');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F10-04', tier: 1, feature: 'F10', viewport: 'both',
    name: 'Age badge differentiates overdue (>15 days) vs recent baki',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'baki');
      const row0BadgeClass = await cdp.eval(`(document.querySelector('#baki-table-body tr:nth-child(1) td:nth-child(3) span') || {}).className || ''`);
      const row1BadgeClass = await cdp.eval(`(document.querySelector('#baki-table-body tr:nth-child(2) td:nth-child(3) span') || {}).className || ''`);
      assert(row0BadgeClass.includes('rose'), `18-day overdue baki age badge must carry rose alert styling, got: ${row0BadgeClass}`);
      assert(!row1BadgeClass.includes('rose'), `7-day recent baki age badge must not carry overdue rose styling, got: ${row1BadgeClass}`);
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F10-05', tier: 1, feature: 'F10', viewport: 'both',
    name: 'WhatsApp dunning reminder formats message, copies and opens wa.me',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'baki');
      await cdp.clearSpies();
      await cdp.click('#baki-table-body tr:first-child button[onclick*="sendReminderByIndex"]');
      await sleep(120);
      const spies = await cdp.getSpies();
      assert(spies.openCalls.length >= 1, 'window.open must be called for WhatsApp reminder');
      assertIncludes(spies.openCalls[0].url, 'https://wa.me/8801712345678?text=', 'Must open properly formatted wa.me URL');
      assert(spies.clipboardWrites.length >= 1, 'Reminder text must also be copied to clipboard');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F11: Inventory CRUD & DemandIQ Forecast ----------
  {
    id: 'T1-F11-01', tier: 1, feature: 'F11', viewport: 'both',
    name: 'Inventory grid renders 6 seeded products with DemandIQ status and suggestion',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'inventory');
      const cardCount = await cdp.eval(`document.querySelectorAll('#inventory-grid > div').length`);
      assertEqual(cardCount, 4, 'Inventory grid should render 4 seeded products');
      const gridText = await cdp.getText('#inventory-grid');
      assert(/জরুরি রিস্টক|Urgent Restock/i.test(gridText), 'Low stock product should show urgent restock badge');
      assert(/নিরাপদ স্টক|Safe Stock/i.test(gridText), 'Safe stock product should show safe badge');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F11-02', tier: 1, feature: 'F11', viewport: 'both',
    name: 'Add new product updates grid, transaction dropdown, and persists',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'দুধ (১ লি.)');
      await cdp.type('#prod-unit', 'প্যাকেট');
      await cdp.type('#prod-stock', '10');
      await cdp.type('#prod-buy', '80');
      await cdp.type('#prod-sell', '95');
      await cdp.type('#prod-avg', '2');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(120);
      const cardCount = await cdp.eval(`document.querySelectorAll('#inventory-grid > div').length`);
      assertEqual(cardCount, 5, 'Inventory grid should now have 5 cards');
      const hasOption = await cdp.eval(`Array.from(document.querySelectorAll('#tx-product option')).some(o => o.textContent.includes('দুধ'))`);
      assert(hasOption, '#tx-product select must include newly added product');
      await cdp.reload();
      await ensureAuthenticated(cdp, ctx.baseUrl, { reset: false });
      await switchTab(cdp, 'inventory');
      assertIncludes(await cdp.getText('#inventory-grid'), 'দুধ (১ লি.)', 'Added product must persist across reload');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F11-03', tier: 1, feature: 'F11', viewport: 'both',
    name: 'Edit existing product updates stock and re-evaluates DemandIQ status',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp, 1); // p2 sugar
      await cdp.type('#prod-stock', '50');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(120);
      const cardText = await cdp.getText('#inventory-grid > div:nth-child(2)');
      assertIncludes(bnToEn(cardText), '50', 'Edited sugar card must reflect 50 stock');
      assert(/নিরাপদ|Safe/i.test(cardText), 'Edited sugar card must transition to Safe status');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F11-04', tier: 1, feature: 'F11', viewport: 'both',
    name: 'Delete existing product removes card and updates dashboard',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      cdp.setDialogBehavior({ accept: true });
      await openProductModal(cdp, 3); // 4th product
      await cdp.click('#prod-delete-btn');
      await handleConfirmModalIfPresent(cdp);
      await sleep(150);
      const cardCount = await cdp.eval(`document.querySelectorAll('#inventory-grid > div').length`);
      assertEqual(cardCount, 3, 'Card count must drop from 4 to 3 after deletion');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F11-05', tier: 1, feature: 'F11', viewport: 'both',
    name: 'Forecast KPI displays WAPE accuracy or 10-day data gathering notice',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'inventory');
      const kpi = await cdp.getText('#forecast-kpi');
      assert(kpi && kpi.length > 15, '#forecast-kpi must render forecast notice or WAPE');
      assert(/WAPE|পর্যাপ্ত সম্পূর্ণ দিনের বিক্রির রেকর্ড নেই|10\s*(?:দিন|day)|14[\s-]*(?:দিন|day)/i.test(bnToEn(kpi)), `Unexpected #forecast-kpi text: ${kpi}`);
      // Also verify sufficient history (>= 8 completed days) computes walk-forward WAPE
      await cdp.evalFn(() => {
        const now = Date.now();
        for (let d = 1; d <= 14; d++) {
          salesLog.push({ ts: now - d * 86400000, pid: 'p1', qty: 3 + (d % 2), txId: 't_eval_' + d });
        }
        if (typeof renderForecastKpi === 'function') renderForecastKpi();
      });
      await sleep(80);
      const kpiSufficient = await cdp.getText('#forecast-kpi');
      assert(/WAPE|%/i.test(bnToEn(kpiSufficient)), `Expected WAPE when >= 8 completed days exist, got: ${kpiSufficient}`);
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F12: Business Advice & Seasonal Matrix ----------
  {
    id: 'T1-F12-01', tier: 1, feature: 'F12', viewport: 'both',
    name: 'Advice view displays live stock health ratio and 3 priority cards',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'advice');
      const health = await cdp.getText('#adv-health');
      assert(/\d+\/\d+/.test(bnToEn(health)), `Expected x/y health ratio, got: ${health}`);
      assert((await cdp.getText('#adv1-title')).length > 1, '#adv1-title must be populated');
      assert((await cdp.getText('#adv2-title')).length > 1, '#adv2-title must be populated');
      assert((await cdp.getText('#adv3-title')).length > 1, '#adv3-title must be populated');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F12-02', tier: 1, feature: 'F12', viewport: 'both',
    name: 'Clicking Priority 1 CTA opens AI Advisor and submits product query',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'advice');
      const prevCount = await cdp.eval(`document.querySelector('#chat-box').children.length`);
      await cdp.click('#adv1-btn');
      await cdp.waitForSelector('#tab-ai-advisor', { visible: true, timeout: 3000 });
      await waitForAiReply(cdp, prevCount);
      const chatText = await cdp.getText('#chat-box');
      assert(chatText.length > 120, 'AI Advisor should contain user query and bot reply');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F12-03', tier: 1, feature: 'F12', viewport: 'both',
    name: 'Clicking Priority 3 Baki CTA opens AI Advisor with recovery advice',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'advice');
      const prevCount = await cdp.eval(`document.querySelector('#chat-box').children.length`);
      await clickButtonMatching(cdp, '#tab-advice', [/বাকি আদায়ের কৌশল/, /Baki Recovery/i, /recovery/i]);
      await cdp.waitForSelector('#tab-ai-advisor', { visible: true, timeout: 3000 });
      await waitForAiReply(cdp, prevCount);
      const chatText = await cdp.getText('#chat-box');
      assert(/রফিকুল|বাকি|baki|due/i.test(chatText), 'AI Advisor reply should address live baki records');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F12-04', tier: 1, feature: 'F12', viewport: 'both',
    name: 'Clicking Voice Readout header button queries AI Advisor',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'advice');
      const prevCount = await cdp.eval(`document.querySelector('#chat-box').children.length`);
      await clickButtonMatching(cdp, '#tab-advice', [/মুখে শুনুন/, /Listen/i, /Voice/i]);
      await cdp.waitForSelector('#tab-ai-advisor', { visible: true, timeout: 3000 });
      await waitForAiReply(cdp, prevCount);
      const bubbles = await cdp.eval(`document.querySelectorAll('#chat-box > div').length`);
      assert(bubbles >= 3, 'Clicking Voice Readout should submit an AI prompt in #chat-box');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F12-05', tier: 1, feature: 'F12', viewport: 'both',
    name: 'Seasonal DemandIQ matrix cards render Ramadan and Winter insights cleanly',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'advice');
      const txt = await cdp.getText('#tab-advice');
      assert(/রমজান|Ramadan/i.test(txt), 'Seasonal matrix must include Ramadan card');
      assert(/শীতকাল|Winter/i.test(txt), 'Seasonal matrix must include Winter card');
      const layout = await cdp.checkLayoutIntegrity();
      assert(layout.ok, `Layout issue in #tab-advice: ${JSON.stringify(layout)}`);
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F13: AI Operator, HITL Card, Provenance & Undo ----------
  {
    id: 'T1-F13-01', tier: 1, feature: 'F13', viewport: 'both',
    name: 'Quick briefing chip returns live briefing and provenance toggle',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'ai-advisor');
      const prevCount = await cdp.eval(`document.querySelector('#chat-box').children.length`);
      await clickButtonMatching(cdp, '#chat-box', [/আজকের ব্রিফিং/, /Briefing/i]);
      await waitForAiReply(cdp, prevCount);
      await cdp.waitForSelector('#chat-box .why-btn', { visible: true, timeout: 3000 });
      await cdp.click('#chat-box .why-btn');
      await sleep(80);
      assert(await cdp.isVisible('#chat-box .evidence'), 'Clicking provenance button must reveal .evidence snapshot');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F13-02', tier: 1, feature: 'F13', viewport: 'both',
    name: 'HITL Credit Sale flow and Confirm mutates stock, sales, and baki',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await submitChat(cdp, 'রহিমকে ২ কেজি চাল বাকিতে দিলাম');
      const chatText = await cdp.getText('#chat-box');
      assertIncludes(bnToEn(chatText), '140', 'HITL preview must display 140 total before confirming');
      // Verify stock has NOT mutated prior to confirmation
      let inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p3').stock, 10, 'Stock must NOT mutate before HITL confirmation');
      await clickLastHitlButton(cdp, 'confirm');
      inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p3').stock, 8, 'p3 stock must drop from 10 to 8 after confirmation');
      const bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      const rahim = bakiList.find((b) => b.name.includes('রহিম'));
      assert(rahim && rahim.amount === 140, 'রহিম must be added to baki with 140');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore + 140, 'Sales must increase by 140');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F13-03', tier: 1, feature: 'F13', viewport: 'both',
    name: 'HITL Cancel aborts without mutating store',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await submitChat(cdp, 'আজ ২ বোতল তেল বিক্রি করলাম');
      await clickLastHitlButton(cdp, 'cancel');
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 4, 'p1 stock must remain 4 after cancel');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must remain unchanged after cancel');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F13-04', tier: 1, feature: 'F13', viewport: 'both',
    name: 'Voice/Chat Undo command reverts last confirmed AI entry',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await submitChat(cdp, 'রহিমকে ২ কেজি চাল বাকিতে দিলাম');
      await clickLastHitlButton(cdp, 'confirm');
      await submitChat(cdp, 'ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো');
      await sleep(160);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p3').stock, 10, 'p3 stock must revert to 10');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must revert');
      const bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      assert(!bakiList.some((b) => b.name.includes('রহিম') && b.amount > 0), 'রহিম baki must be removed on undo');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F13-05', tier: 1, feature: 'F13', viewport: 'both',
    name: 'New Chat, Speaker toggle and Like feedback work cleanly',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'আজকের ব্রিফিং দিন');
      await cdp.click('#chat-box .like-btn');
      const likeTxt = await cdp.getText('#chat-box .like-btn');
      assertIncludes(likeTxt, '✓', 'Like button should show active checkmark');
      const spBefore = await cdp.getText('#speaker-status-text');
      await cdp.click('#toggle-voice-speaker');
      const spAfter = await cdp.getText('#speaker-status-text');
      assert(spBefore !== spAfter, 'Speaker toggle text must update');
      await clickAny(cdp, ['button[onclick*="startNewChat"]']);
      await sleep(100);
      const chatRaw = await cdp.eval(`localStorage.getItem('karbaar_chat_history')`);
      assert(!chatRaw || JSON.parse(chatRaw).length === 0, 'New Chat must clear chat history');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F14: Settings, Theme, Fresh/Demo Mode & Export ----------
  {
    id: 'T1-F14-01', tier: 1, feature: 'F14', viewport: 'both',
    name: 'Dark / Light theme toggle updates html class and persists across reload',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await clickThemeToggle(cdp);
      assert(await cdp.eval(`document.documentElement.classList.contains('dark')`), 'html must gain dark class');
      assertEqual(await cdp.eval(`localStorage.getItem('karbaar-theme')`), 'dark', 'Theme must persist in localStorage');
      await cdp.reload();
      await ensureAuthenticated(cdp, ctx.baseUrl, { reset: false });
      assert(await cdp.eval(`document.documentElement.classList.contains('dark')`), 'Dark theme must survive reload');
      await clickThemeToggle(cdp);
      assert(!(await cdp.eval(`document.documentElement.classList.contains('dark')`)), 'Theme must toggle back to light');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F14-02', tier: 1, feature: 'F14', viewport: 'both',
    name: 'Store Profile customization updates UI and persists across reload',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#nav-profile');
      await cdp.waitForSelector('#tab-profile', { visible: true, timeout: 5000 });
      await cdp.type('#settings-store-name', 'মদিনা স্টোর');
      await cdp.type('#settings-owner-name', 'করিম সাহেব');
      await cdp.type('#settings-store-area', 'মিরপুর, ঢাকা');
      await cdp.click('button[onclick*="saveStoreProfileFromSettings"]');
      await sleep(100);
      assertIncludes(await cdp.getText('.store-name-display'), 'মদিনা স্টোর', 'Store name display must update');
      assertIncludes(await cdp.getText('#ai-welcome-text'), 'করিম সাহেব', 'AI welcome text must reflect owner');
      await cdp.reload();
      await ensureAuthenticated(cdp, ctx.baseUrl, { reset: false });
      assertIncludes(await cdp.getText('.store-name-display'), 'মদিনা স্টোর', 'Store name must persist across reload');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F14-03', tier: 1, feature: 'F14', viewport: 'both',
    name: 'Start Fresh clears demo data and hides demo banner',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      assert(!(await cdp.isVisible('#demo-banner')), '#demo-banner must hide in Fresh mode');
      assertEqual(await cdp.eval(`localStorage.getItem('karbaar_mode')`), 'fresh', 'Mode must be fresh');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), 0, 'Sales must be 0 in Fresh mode');
      assertEqual(parseBDT(await cdp.getText('#stat-baki')), 0, 'Baki must be 0 in Fresh mode');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F14-04', tier: 1, feature: 'F14', viewport: 'both',
    name: 'Reset Demo Data restores full seeded demo state',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await triggerResetDemoData(cdp);
      assertEqual(await cdp.eval(`localStorage.getItem('karbaar_mode')`), 'demo', 'Mode must restore to demo');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), 17600, 'Reconciled demo sales 17,600 must restore');
      const cardCount = await cdp.eval(`document.querySelectorAll('#inventory-grid > div').length`);
      assertEqual(cardCount, 4, '4 demo products must restore');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T1-F14-05', tier: 1, feature: 'F14', viewport: 'both',
    name: 'JSON Backup Export generates valid downloadable JSON schema',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.clearSpies();
      await clickAny(cdp, ['header button[onclick*="exportDataJSON"]', 'button[onclick*="exportDataJSON"]']);
      await sleep(120);
      const spies = await cdp.getSpies();
      assert(spies.downloads.length >= 1, 'Expected JSON download triggered');
      const parsed = JSON.parse(spies.downloads[0].content);
      assert(parsed.store && parsed.exportedAt && parsed.summary, 'Exported JSON missing required top-level keys');
      assert(Array.isArray(parsed.transactions) && Array.isArray(parsed.baki_records) && Array.isArray(parsed.inventory), 'Exported JSON missing ledger arrays');
      assertNoRuntimeErrors(cdp);
    },
  }
);

// =====================================================================
// TIER 2 — BOUNDARY & CORNER CASES (70 TESTS: 5 x 14 FEATURE AREAS)
// =====================================================================
const TIER_2_TESTS = [
  // ---------- F01 Boundaries ----------
  {
    id: 'T2-F01-01', tier: 2, feature: 'F01', viewport: 'both',
    name: 'Empty ID and empty password submission rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.click('#login-submit');
      await sleep(100);
      assert(await cdp.isVisible('#auth-gate'), 'Must stay on #auth-gate');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must stay hidden');
      assert(!await cdp.eval(`localStorage.getItem('karbaar_auth_session')`), 'No session may be created');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F01-02', tier: 2, feature: 'F01', viewport: 'both',
    name: 'Valid ID with wrong password rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.type('#login-id', 'rahman');
      await cdp.type('#login-password', 'wrongpass999');
      await cdp.click('#login-submit');
      await sleep(100);
      assert(await cdp.isVisible('#auth-gate'), 'Must remain on #auth-gate');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must remain hidden');
      assert(!await cdp.eval(`localStorage.getItem('karbaar_auth_session')`), 'No session written');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F01-03', tier: 2, feature: 'F01', viewport: 'both',
    name: 'Non-existent ID with valid demo password rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.type('#login-id', 'unknown_user_404');
      await cdp.type('#login-password', 'karbaar2026');
      await cdp.click('#login-submit');
      await sleep(100);
      assert(await cdp.isVisible('#auth-gate'), 'Non-existent user must be rejected');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must remain hidden');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F01-04', tier: 2, feature: 'F01', viewport: 'both',
    name: 'Whitespace-only credentials rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.type('#login-id', '   ');
      await cdp.type('#login-password', '   ');
      await cdp.click('#login-submit');
      await sleep(100);
      assert(await cdp.isVisible('#auth-gate'), 'Whitespace credentials must be rejected');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must stay hidden');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F01-05', tier: 2, feature: 'F01', viewport: 'both',
    name: 'Corrupted karbaar_auth_session JSON falls back safely to Login Gate',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.eval(`localStorage.setItem('karbaar_auth_session', '{bad-json');`);
      await cdp.reload();
      assert(await cdp.isVisible('#auth-gate'), 'Corrupted session must fall back to #auth-gate');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must stay hidden on corrupted session');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F02 Boundaries ----------
  {
    id: 'T2-F02-01', tier: 2, feature: 'F02', viewport: 'both',
    name: 'Unknown merchant ID in Step 1 lookup rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openForgotPanel(cdp);
      await forgotStep1Lookup(cdp, 'ghost_merchant_999');
      const otp = await extractDemoOtp(cdp);
      assert(!otp, `Unknown merchant must NOT reveal an OTP, got: ${otp}`);
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F02-02', tier: 2, feature: 'F02', viewport: 'both',
    name: 'Wrong OTP in Step 2 rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openForgotPanel(cdp);
      await forgotStep1Lookup(cdp, 'rahman');
      const realOtp = await extractDemoOtp(cdp);
      const badOtp = realOtp === '000000' ? '999999' : '000000';
      await forgotStep2VerifyOtp(cdp, badOtp);
      const passVisible = await cdp.evalFn(() => {
        const p = document.querySelector('#forgot-password-panel');
        return p ? Array.from(p.querySelectorAll('input[type="password"]')).some((el) => getComputedStyle(el).display !== 'none' && !el.closest('.hidden')) : false;
      });
      assert(!passVisible, 'Wrong OTP must NOT advance to Step 3 password fields');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F02-03', tier: 2, feature: 'F02', viewport: 'both',
    name: 'Empty OTP submission rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openForgotPanel(cdp);
      await forgotStep1Lookup(cdp, 'rahman');
      await forgotStep2VerifyOtp(cdp, '');
      const passVisible = await cdp.evalFn(() => {
        const p = document.querySelector('#forgot-password-panel');
        return p ? Array.from(p.querySelectorAll('input[type="password"]')).some((el) => getComputedStyle(el).display !== 'none' && !el.closest('.hidden')) : false;
      });
      assert(!passVisible, 'Empty OTP must NOT advance to Step 3');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F02-04', tier: 2, feature: 'F02', viewport: 'both',
    name: 'Mismatched new password and confirm password rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openForgotPanel(cdp);
      await forgotStep1Lookup(cdp, 'rahman');
      const otp = await extractDemoOtp(cdp);
      await forgotStep2VerifyOtp(cdp, otp);
      await forgotStep3SetPassword(cdp, 'pass1234', 'pass5678');
      assert(await cdp.isVisible('#forgot-password-panel'), 'Mismatched passwords must keep reset panel open with error');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F02-05', tier: 2, feature: 'F02', viewport: 'both',
    name: 'Too-short password rejected in Step 3',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openForgotPanel(cdp);
      await forgotStep1Lookup(cdp, 'rahman');
      const otp = await extractDemoOtp(cdp);
      await forgotStep2VerifyOtp(cdp, otp);
      await forgotStep3SetPassword(cdp, '12', '12');
      assert(await cdp.isVisible('#forgot-password-panel'), 'Too-short password must be rejected and remain on panel');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F03 Boundaries ----------
  {
    id: 'T2-F03-01', tier: 2, feature: 'F03', viewport: 'both',
    name: 'Cancelling Google account picker returns cleanly to auth gate',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openGooglePicker(cdp);
      await clickButtonMatching(cdp, '#google-picker-modal', [/Cancel/i, /Close/i, /বাতিল/, /বন্ধ/, /✕/, /×/]);
      await sleep(80);
      assert(!(await cdp.isVisible('#google-picker-modal')), 'Google picker must close');
      assert(await cdp.isVisible('#auth-gate'), 'Auth gate must remain visible');
      assert(!await cdp.eval(`localStorage.getItem('karbaar_auth_session')`), 'No session may be created on cancel');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F03-02', tier: 2, feature: 'F03', viewport: 'both',
    name: 'Empty custom Google email rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openGooglePicker(cdp);
      const emailSel = '#google-custom-email, #google-picker-modal input[type="email"], #google-picker-modal input[placeholder*="email" i]';
      await cdp.type(emailSel, '');
      await clickAny(cdp, ['#google-custom-submit', '#google-picker-modal form button[type="submit"]', '#google-picker-modal button[type="submit"]'])
        .catch(() => clickButtonMatching(cdp, '#google-picker-modal', [/Continue/i, /Sign in/i, /চালিয়ে/, /সাইন ইন/]));
      await sleep(80);
      assert(await cdp.isVisible('#google-picker-modal'), 'Picker modal must remain open on blank email');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must stay hidden');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F03-03', tier: 2, feature: 'F03', viewport: 'both',
    name: 'Invalid custom email format rejected',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openGooglePicker(cdp);
      const emailSel = '#google-custom-email, #google-picker-modal input[type="email"], #google-picker-modal input[placeholder*="email" i]';
      await cdp.type(emailSel, 'invalid_email_no_at');
      await clickAny(cdp, ['#google-custom-submit', '#google-picker-modal form button[type="submit"]', '#google-picker-modal button[type="submit"]'])
        .catch(() => clickButtonMatching(cdp, '#google-picker-modal', [/Continue/i, /Sign in/i, /চালিয়ে/, /সাইন ইন/]));
      await sleep(80);
      assert(await cdp.isVisible('#auth-gate'), 'Invalid email must not enter workspace');
      assert(!await cdp.eval(`localStorage.getItem('karbaar_auth_session')`), 'No session created');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F03-04', tier: 2, feature: 'F03', viewport: 'both',
    name: 'Escape or backdrop closes Google picker modal safely',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openGooglePicker(cdp);
      await cdp.pressKey('Escape');
      await sleep(80);
      if (await cdp.isVisible('#google-picker-modal')) {
        await cdp.eval(`document.getElementById('google-picker-modal').click()`);
        await sleep(80);
      }
      if (await cdp.isVisible('#google-picker-modal')) {
        await clickButtonMatching(cdp, '#google-picker-modal', [/Cancel/i, /Close/i, /বাতিল/, /বন্ধ/, /✕/, /×/]);
      }
      assert(!(await cdp.isVisible('#google-picker-modal')), 'Picker should close cleanly');
      assert(await cdp.isVisible('#auth-gate'), '#auth-gate must remain usable');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F03-05', tier: 2, feature: 'F03', viewport: 'both',
    name: 'Provider switching Credentials -> Google -> Credentials preserves clean state',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      await openGooglePicker(cdp);
      await clickAny(cdp, ['#google-picker-modal [data-google-account]', '#google-picker-modal [data-email]'])
        .catch(() => clickButtonMatching(cdp, '#google-picker-modal', [/@/]));
      await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 6000 });
      assertEqual(JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_auth_session')`)).provider, 'google');
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assertEqual(JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_auth_session')`)).provider, 'credentials');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F04 Boundaries ----------
  {
    id: 'T2-F04-01', tier: 2, feature: 'F04', viewport: 'desktop',
    name: 'Rapid sequential tab switching across all 7 tabs leaves 1 visible tab',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      for (const tab of ['inventory', 'transactions', 'baki', 'ai-advisor', 'advice', 'architecture', 'dashboard']) {
        await cdp.click(`#nav-${tab}`);
      }
      await sleep(80);
      const visible = await cdp.evalFn(() =>
        Array.from(document.querySelectorAll('.tab-content')).filter((el) => !el.classList.contains('hidden')).map((el) => el.id)
      );
      assertEqual(visible.length, 1, 'Exactly one tab must remain visible after rapid clicks');
      assertEqual(visible[0], 'tab-dashboard', 'Last clicked tab must be visible');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F04-02', tier: 2, feature: 'F04', viewport: 'mobile',
    name: 'Clicking mobile drawer backdrop dismisses drawer without changing tab',
    async run(cdp, ctx) {
      await cdp.setViewport(375, 812, true);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'baki');
      await clickAny(cdp, ['button[onclick*="toggleMobileSidebar"]', '#mobile-menu-btn']);
      await sleep(160);
      await cdp.click('#mobile-sidebar-backdrop');
      await sleep(160);
      assert(await cdp.eval(`document.getElementById('mobile-sidebar').classList.contains('-translate-x-full')`), 'Drawer must close on backdrop click');
      assert(await cdp.isVisible('#tab-baki'), 'Active tab must remain baki');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F04-03', tier: 2, feature: 'F04', viewport: 'both',
    name: 'Resizing viewport Desktop <-> Mobile maintains clean layout visibility',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      assert(await cdp.isVisible('#desktop-sidebar'), 'Desktop sidebar visible at 1440px');
      await cdp.setViewport(375, 812, true);
      await sleep(120);
      assert(!(await cdp.isVisible('#desktop-sidebar')), 'Desktop sidebar hidden at 375px');
      const mLayout = await cdp.checkLayoutIntegrity();
      assert(!mLayout.overflowX, `Horizontal overflow at 375px: ${mLayout.scrollWidth}`);
      await cdp.setViewport(1440, 900, false);
      await sleep(120);
      assert(await cdp.isVisible('#desktop-sidebar'), 'Desktop sidebar reappears at 1440px');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F04-04', tier: 2, feature: 'F04', viewport: 'desktop',
    name: 'Clicking currently active tab button repeatedly is idempotent',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#nav-dashboard');
      await cdp.click('#nav-dashboard');
      await cdp.click('#nav-dashboard');
      assert(await cdp.isVisible('#tab-dashboard'), 'Dashboard must stay visible');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F04-05', tier: 2, feature: 'F04', viewport: 'both',
    name: 'Invalid tab switch fails gracefully without hiding workspace',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.eval(`if (window.KarbaarNav && KarbaarNav.switchTab) KarbaarNav.switchTab('nonexistent'); else if (typeof switchTab === 'function') switchTab('nonexistent');`);
      await sleep(60);
      assert(await cdp.isVisible('#app-workspace'), 'Workspace must remain visible');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F05 Boundaries ----------
  {
    id: 'T2-F05-01', tier: 2, feature: 'F05', viewport: 'both',
    name: 'Clicking outside account dropdown closes it',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#account-menu-btn');
      await cdp.waitForSelector('#account-dropdown', { visible: true, timeout: 3000 });
      await cdp.click('#header-page-title');
      await sleep(80);
      assert(!(await cdp.isVisible('#account-dropdown')), 'Clicking outside must close #account-dropdown');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F05-02', tier: 2, feature: 'F05', viewport: 'both',
    name: 'Pressing Escape closes account dropdown',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#account-menu-btn');
      await cdp.waitForSelector('#account-dropdown', { visible: true, timeout: 3000 });
      await cdp.pressKey('Escape');
      await sleep(80);
      assert(!(await cdp.isVisible('#account-dropdown')), 'Escape must close #account-dropdown');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F05-03', tier: 2, feature: 'F05', viewport: 'both',
    name: 'Double-clicking account menu button toggles cleanly',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#account-menu-btn');
      assert(await cdp.isVisible('#account-dropdown'), '1st click opens dropdown');
      await cdp.click('#account-menu-btn');
      await sleep(60);
      assert(!(await cdp.isVisible('#account-dropdown')), '2nd click closes dropdown');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F05-04', tier: 2, feature: 'F05', viewport: 'both',
    name: 'Re-authenticating with different account updates top-right pill immediately',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#btn-sign-out');
      await openGooglePicker(cdp);
      const emailSel = '#google-custom-email, #google-picker-modal input[type="email"], #google-picker-modal input[placeholder*="email" i]';
      await cdp.type(emailSel, 'karim.store@gmail.com');
      await clickAny(cdp, ['#google-custom-submit', '#google-picker-modal form button[type="submit"]', '#google-picker-modal button[type="submit"]'])
        .catch(() => clickButtonMatching(cdp, '#google-picker-modal', [/Continue/i, /Sign in/i, /চালিয়ে/, /সাইন ইন/]));
      await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 6000 });
      await cdp.click('#account-menu-btn');
      const dd = await cdp.getText('#account-dropdown');
      assertIncludes(dd, 'karim.store@gmail.com', 'Account dropdown must reflect newly signed-in account');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F05-05', tier: 2, feature: 'F05', viewport: 'both',
    name: 'After Sign-Out, page reload does not bypass Login Gate',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      await cdp.reload();
      assert(await cdp.isVisible('#auth-gate'), 'Auth gate must remain enforced on reload after Sign-Out');
      assert(!(await cdp.isVisible('#app-workspace')), 'Workspace must stay hidden');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F06 Boundaries ----------
  {
    id: 'T2-F06-01', tier: 2, feature: 'F06', viewport: 'desktop',
    name: 'Mid-modal BN <-> EN switch translates open modal without closing it',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openTxModal(cdp);
      await cdp.eval(`document.getElementById('lang-toggle-btn').click()`);
      await sleep(120);
      assert(await cdp.isVisible('#modal-transaction'), 'Open modal must stay open after language switch');
      const modalTxtEn = await cdp.getText('#modal-transaction');
      assert(/[A-Za-z]{4,}/.test(modalTxtEn), `Modal text should translate to English: ${modalTxtEn}`);
      await cdp.eval(`document.getElementById('lang-toggle-btn').click()`);
      await sleep(120);
      const modalTxtBn = await cdp.getText('#modal-transaction');
      assert(/[\u0980-\u09FF]{3,}/.test(modalTxtBn), 'Modal text should translate back to Bangla');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F06-02', tier: 2, feature: 'F06', viewport: 'both',
    name: 'Rapid double-toggle BN -> EN -> BN leaves zero mixed strings',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      // Verify BN -> EN updates sidebar, menubar, and active tab cleanly
      await cdp.click('#lang-toggle-btn');
      await sleep(120);
      assertEqual(await getActiveLang(cdp), 'en', 'First toggle must switch to en');
      const titleEn = await cdp.getText('#header-page-title');
      assert(/Dashboard/i.test(titleEn), `Header title must switch to English Dashboard, got: ${titleEn}`);
      if (await cdp.isVisible('#desktop-sidebar')) {
        const sbEn = await cdp.getText('#desktop-sidebar');
        assert(/Inventory|Stock|Transactions|Baki|Credit/i.test(sbEn), 'Sidebar labels must translate to English');
        assert(!sbEn.includes('পণ্য ও স্টক') && !sbEn.includes('বাকি খাতা'), `Sidebar has untranslated Bangla nav labels: ${sbEn.slice(0, 200)}`);
      }
      if (await cdp.isVisible('#workspace-menubar')) {
        const mbEn = await cdp.getText('#workspace-menubar');
        assert(/Dashboard|Inventory|Stock|Transactions|Baki|Credit|Advice/i.test(mbEn), 'Menubar labels must translate to English');
        assert(!mbEn.includes('পণ্য ও স্টক') && !mbEn.includes('বাকি খাতা'), `Menubar has untranslated Bangla labels: ${mbEn.slice(0, 200)}`);
      }
      const dashEn = await cdp.getText('#tab-dashboard');
      assert(/Total Sales|Revenue|Net Profit|Total Baki|Today/i.test(dashEn), 'Active dashboard tab must translate to English');

      // Rapid double-toggle EN -> BN -> EN -> BN back to BN cleanly
      await cdp.click('#lang-toggle-btn');
      await cdp.click('#lang-toggle-btn');
      await cdp.click('#lang-toggle-btn');
      await sleep(120);
      assertEqual(await getActiveLang(cdp), 'bn', 'Rapid toggle must restore bn');
      const title = await cdp.getText('#header-page-title');
      assert(/[\u0980-\u09FF]/.test(title), `Title should be Bangla, got: ${title}`);
      if (await cdp.isVisible('#desktop-sidebar')) {
        const sbBn = await cdp.getText('#desktop-sidebar');
        assert(sbBn.includes('ড্যাশবোর্ড') && sbBn.includes('বাকি খাতা'), 'Sidebar labels must restore to Bangla');
        assert(!/\b(Dashboard|Inventory|Transactions|Business Advice)\b/.test(sbBn), `Sidebar has leftover English nav labels: ${sbBn.slice(0, 200)}`);
      }
      if (await cdp.isVisible('#workspace-menubar')) {
        const mbBn = await cdp.getText('#workspace-menubar');
        assert(/[\u0980-\u09FF]/.test(mbBn), 'Menubar labels must restore to Bangla');
        assert(!/\b(Dashboard|Inventory|Transactions|Business Advice)\b/.test(mbBn), `Menubar has leftover English labels: ${mbBn.slice(0, 200)}`);
      }
      const dashBn = await cdp.getText('#tab-dashboard');
      assert(dashBn.includes('মোট বিক্রি') && dashBn.includes('মোট বাকি'), 'Active dashboard tab must restore Bangla KPI labels');
      assert(!/\bundefined\b/i.test(dashBn), 'Dashboard must not contain undefined after rapid toggle');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F06-03', tier: 2, feature: 'F06', viewport: 'both',
    name: 'Language preference persists across Sign-Out and Reload',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await toggleWorkspaceLang(cdp);
      await cdp.click('#btn-sign-out');
      await cdp.reload();
      assertEqual(await getActiveLang(cdp), 'en', 'Language preference must stay en on auth gate after reload');
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assertEqual(await getActiveLang(cdp), 'en', 'Language preference must stay en post-login');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F06-04', tier: 2, feature: 'F06', viewport: 'mobile',
    name: 'Long English labels cause zero horizontal overflow on Mobile (375x812)',
    async run(cdp, ctx) {
      await cdp.setViewport(375, 812, true);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await toggleWorkspaceLang(cdp);
      for (const tab of ['dashboard', 'inventory', 'transactions', 'baki', 'advice', 'ai-advisor', 'architecture']) {
        await switchTab(cdp, tab);
        const layout = await cdp.checkLayoutIntegrity();
        assert(!layout.overflowX, `Horizontal overflow in EN mode on tab ${tab} (${layout.scrollWidth} > 375)`);
      }
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F06-05', tier: 2, feature: 'F06', viewport: 'both',
    name: 'Corrupted karbaar_lang falls back safely to default bn',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await cdp.eval(`localStorage.setItem('karbaar_lang', 'fr');`);
      await cdp.reload();
      const lang = await getActiveLang(cdp);
      assert(lang === 'bn' || lang === 'en', `Unexpected fallback lang: ${lang}`);
      const txt = await cdp.getText('#auth-gate');
      assert(!/\bundefined\b/.test(txt), 'Fallback UI must not show undefined');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F07 Boundaries ----------
  {
    id: 'T2-F07-01', tier: 2, feature: 'F07', viewport: 'both',
    name: 'Empty / whitespace query does not open bogus results',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', '   ');
      await sleep(80);
      assert(!(await cdp.isVisible('#workspace-search-results')), 'Whitespace search must keep dropdown hidden');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F07-02', tier: 2, feature: 'F07', viewport: 'both',
    name: 'No-match query displays graceful empty state',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', 'xyz_nonexistent_999');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      const resTxt = await cdp.getText('#workspace-search-results');
      assert(resTxt && resTxt.length > 3, 'No-match query must render localized empty-state message');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F07-03', tier: 2, feature: 'F07', viewport: 'both',
    name: 'Pressing Escape closes search results dropdown',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', 'তেল');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await cdp.pressKey('Escape');
      await sleep(80);
      assert(!(await cdp.isVisible('#workspace-search-results')), 'Escape must close #workspace-search-results');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F07-04', tier: 2, feature: 'F07', viewport: 'both',
    name: 'Regex special characters in search do not throw',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.type('#workspace-search-input', '[তেল]($100)*?\\');
      await sleep(100);
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F07-05', tier: 2, feature: 'F07', viewport: 'both',
    name: 'Search reflects newly added live inventory product immediately',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'নারিকেল তেল');
      await cdp.type('#prod-unit', 'বোতল');
      await cdp.type('#prod-stock', '12');
      await cdp.type('#prod-buy', '150');
      await cdp.type('#prod-sell', '180');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      await cdp.type('#workspace-search-input', 'নারিকেল');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      assertIncludes(await cdp.getText('#workspace-search-results'), 'নারিকেল তেল', 'Search must immediately index newly added product');
      assertNoRuntimeErrors(cdp);
    },
  },
];


TIER_2_TESTS.push(
  // ---------- F08 Boundaries ----------
  {
    id: 'T2-F08-01', tier: 2, feature: 'F08', viewport: 'both',
    name: 'Fresh mode (0 everything) displays 0 and zero stale demo badges',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), 0, 'Fresh sales must be 0');
      assertEqual(parseBDT(await cdp.getText('#stat-profit')), 0, 'Fresh profit must be 0');
      assertEqual(parseBDT(await cdp.getText('#stat-baki')), 0, 'Fresh baki must be 0');
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), 0, 'Fresh cash drawer must be 0');
      const bodyTxt = await cdp.getText('#tab-dashboard');
      assert(!/\bNaN\b/.test(bodyTxt), 'Fresh dashboard must not render NaN');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F08-02', tier: 2, feature: 'F08', viewport: 'both',
    name: 'Negative net profit renders negative BDT cleanly',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      await cdp.select('#tx-type', 'expense');
      await cdp.select('#tx-category', 'দোকান খরচ');
      await cdp.type('#tx-amount', '500');
      await cdp.type('#tx-desc', 'ভাড়া');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      await switchTab(cdp, 'dashboard');
      assertEqual(parseBDT(await cdp.getText('#stat-profit')), -500, 'Net profit must be -500');
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), -500, 'Cash drawer must be -500');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F08-03', tier: 2, feature: 'F08', viewport: 'both',
    name: 'Clicking outside notification dropdown closes popover',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#notif-btn');
      await cdp.waitForSelector('#notif-dropdown', { visible: true, timeout: 3000 });
      await cdp.click('#header-page-title');
      await sleep(80);
      assert(!(await cdp.isVisible('#notif-dropdown')), '#notif-dropdown must close on outside click');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F08-04', tier: 2, feature: 'F08', viewport: 'both',
    name: 'All inventory safe and zero baki shows clean notification state',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'নিরাপদ পণ্য');
      await cdp.type('#prod-unit', 'পিস');
      await cdp.type('#prod-stock', '100');
      await cdp.type('#prod-buy', '50');
      await cdp.type('#prod-sell', '60');
      await cdp.type('#prod-avg', '1');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      await cdp.click('#notif-btn');
      await cdp.waitForSelector('#notif-dropdown', { visible: true, timeout: 3000 });
      const layout = await cdp.checkLayoutIntegrity();
      assertEqual(layout.unrenderedLucide.length, 0, 'No unrendered Lucide icons in notifications');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F08-05', tier: 2, feature: 'F08', viewport: 'both',
    name: 'Rapid Week/Month Demand Traffic toggle stays consistent',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#demand-btn-month');
      await cdp.click('#demand-btn-week');
      await cdp.click('#demand-btn-month');
      await sleep(120);
      const cls = await cdp.getAttr('#demand-btn-month', 'class');
      assert(cls && (cls.includes('bg-white') || cls.includes('shadow')), 'Month button should hold active state');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F09 Boundaries ----------
  {
    id: 'T2-F09-01', tier: 2, feature: 'F09', viewport: 'both',
    name: 'Zero amount transaction rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await switchTab(cdp, 'transactions');
      const rowsBefore = await cdp.eval(`document.querySelectorAll('#transaction-table-body tr').length`);
      await openTxModal(cdp);
      await cdp.type('#tx-desc', 'টেস্ট');
      await cdp.type('#tx-amount', '0');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      assertEqual(await cdp.eval(`document.querySelectorAll('#transaction-table-body tr').length`), rowsBefore, 'Zero amount must not add row');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must remain unchanged');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F09-02', tier: 2, feature: 'F09', viewport: 'both',
    name: 'Negative amount transaction rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await switchTab(cdp, 'transactions');
      const rowsBefore = await cdp.eval(`document.querySelectorAll('#transaction-table-body tr').length`);
      await openTxModal(cdp);
      await cdp.type('#tx-desc', 'টেস্ট');
      await cdp.type('#tx-amount', '-50');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      assertEqual(await cdp.eval(`document.querySelectorAll('#transaction-table-body tr').length`), rowsBefore, 'Negative amount must not add row');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must remain unchanged');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F09-03', tier: 2, feature: 'F09', viewport: 'both',
    name: 'Non-numeric / NaN amount transaction rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await switchTab(cdp, 'transactions');
      const rowsBefore = await cdp.eval(`document.querySelectorAll('#transaction-table-body tr').length`);
      await openTxModal(cdp);
      await cdp.type('#tx-desc', 'টেস্ট');
      await cdp.eval(`document.getElementById('tx-amount').value = 'abc';`);
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      assertEqual(await cdp.eval(`document.querySelectorAll('#transaction-table-body tr').length`), rowsBefore, 'NaN amount must not add row');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must remain unchanged');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F09-04', tier: 2, feature: 'F09', viewport: 'both',
    name: 'Over-stock product sale rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      await cdp.select('#tx-type', 'income');
      await cdp.select('#tx-product', 'p1');
      await cdp.type('#tx-qty', '999');
      await cdp.type('#tx-desc', 'Overstock test');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(120);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 14, 'p1 stock must remain 14');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must remain unchanged');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F09-05', tier: 2, feature: 'F09', viewport: 'both',
    name: 'Clicking Undo on empty undoStack shows safe info toast',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await switchTab(cdp, 'transactions');
      await cdp.click('#btn-undo-action');
      await sleep(100);
      const toast = await cdp.getText('#toast-container');
      assert(toast && toast.length > 0, 'Empty undo should show an informational toast');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), 0, 'Stats must remain 0');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F10 Boundaries ----------
  {
    id: 'T2-F10-01', tier: 2, feature: 'F10', viewport: 'both',
    name: 'Over-payment (> due) rejected in Collect Baki modal',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'baki');
      const collectedBefore = parseBDT(await cdp.getText('#baki-collected-card'));
      await cdp.click('#baki-table-body tr:first-child button[onclick*="openCollectBakiModal"]');
      await cdp.waitForSelector('#modal-collect-baki', { visible: true, timeout: 3000 });
      await cdp.type('#collect-baki-pay-amount', '3000');
      await cdp.click('#modal-collect-baki form button[type="submit"]');
      await sleep(100);
      assertEqual(parseBDT(await cdp.getText('#baki-collected-card')), collectedBefore, 'Over-payment must be rejected');
      const bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      assertEqual(bakiList[0].amount, 2400, 'Rafiqul due must remain 2400');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F10-02', tier: 2, feature: 'F10', viewport: 'both',
    name: 'Zero or negative baki payment rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'baki');
      await cdp.click('#baki-table-body tr:first-child button[onclick*="openCollectBakiModal"]');
      await cdp.waitForSelector('#modal-collect-baki', { visible: true, timeout: 3000 });
      await cdp.type('#collect-baki-pay-amount', '0');
      await cdp.click('#modal-collect-baki form button[type="submit"]');
      await sleep(80);
      await cdp.type('#collect-baki-pay-amount', '-100');
      await cdp.click('#modal-collect-baki form button[type="submit"]');
      await sleep(80);
      const bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      assertEqual(bakiList[0].amount, 2400, 'Zero/negative payment must leave due at 2400');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F10-03', tier: 2, feature: 'F10', viewport: 'both',
    name: 'Zero / negative new baki entry rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openBakiModal(cdp);
      const rowsBefore = await cdp.eval(`document.querySelectorAll('#baki-table-body tr').length`);
      await cdp.type('#baki-name', 'টেস্ট');
      await cdp.type('#baki-phone', '01711111111');
      await cdp.type('#baki-amount', '0');
      await cdp.type('#baki-desc', 'টেস্ট');
      await cdp.click('#modal-baki form button[type="submit"]');
      await sleep(80);
      await cdp.type('#baki-amount', '-200');
      await cdp.click('#modal-baki form button[type="submit"]');
      await sleep(80);
      assertEqual(await cdp.eval(`document.querySelectorAll('#baki-table-body tr').length`), rowsBefore, 'Zero/negative baki must not add row');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F10-04', tier: 2, feature: 'F10', viewport: 'both',
    name: 'Invalid short phone on WhatsApp dunning falls back to clipboard and toast',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openBakiModal(cdp);
      await cdp.type('#baki-name', 'শর্ট ফোন');
      await cdp.type('#baki-phone', '12345');
      await cdp.type('#baki-amount', '300');
      await cdp.type('#baki-desc', 'বিস্কুট');
      await cdp.click('#modal-baki form button[type="submit"]');
      await sleep(100);
      await cdp.clearSpies();
      await cdp.click('#baki-table-body tr:first-child button[onclick*="sendReminderByIndex"]');
      await sleep(120);
      const spies = await cdp.getSpies();
      assertEqual(spies.openCalls.length, 0, 'window.open must NOT be called for invalid <11-digit phone');
      assert(spies.clipboardWrites.length >= 1, 'Reminder message should still be copied to clipboard');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F10-05', tier: 2, feature: 'F10', viewport: 'both',
    name: 'Merging baki for existing unsettled customer and undoing preserves original debt',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openBakiModal(cdp);
      await cdp.type('#baki-name', 'রফিকুল ইসলাম');
      await cdp.type('#baki-phone', '01712345678');
      await cdp.type('#baki-amount', '1000');
      await cdp.type('#baki-desc', 'চাল');
      await cdp.click('#modal-baki form button[type="submit"]');
      await sleep(120);
      let bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      const rafiq = bakiList.find((b) => b.name.includes('রফিকুল ইসলাম'));
      assert(rafiq, 'Rafiqul baki entry must exist after merge');
      assertEqual(rafiq.amount, 3400, 'Merged due should become 3400');
      await switchTab(cdp, 'transactions');
      await cdp.click('#btn-undo-action');
      await sleep(120);
      bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      const rafiqAfter = bakiList.find((b) => b.name.includes('রফিকুল ইসলাম'));
      assert(rafiqAfter && rafiqAfter.amount === 2400, 'Undo must restore original 2400 debt without deleting Rafiqul');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F11 Boundaries ----------
  {
    id: 'T2-F11-01', tier: 2, feature: 'F11', viewport: 'both',
    name: 'Negative stock (-5) rejected in Product Modal',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'টেস্ট');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.type('#prod-stock', '-5');
      await cdp.type('#prod-sell', '100');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.length, 6, 'Negative stock product must not be saved');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F11-02', tier: 2, feature: 'F11', viewport: 'both',
    name: 'Zero selling price rejected in Product Modal',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'টেস্ট');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.type('#prod-stock', '10');
      await cdp.type('#prod-sell', '0');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.length, 6, 'Zero sell price product must not be saved');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F11-03', tier: 2, feature: 'F11', viewport: 'both',
    name: 'Zero stock (0) allowed and classified as urgent danger',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'শূন্য স্টক পণ্য');
      await cdp.type('#prod-unit', 'পিস');
      await cdp.type('#prod-stock', '0');
      await cdp.type('#prod-buy', '40');
      await cdp.type('#prod-sell', '50');
      await cdp.type('#prod-avg', '2');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(120);
      const grid = await cdp.getText('#inventory-grid');
      assertIncludes(grid, 'শূন্য স্টক পণ্য', 'Zero-stock product must save');
      const lastCard = await cdp.getText('#inventory-grid > div:last-child');
      assert(/জরুরি রিস্টক|Urgent/i.test(lastCard), 'Zero-stock product must be marked urgent restock');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F11-04', tier: 2, feature: 'F11', viewport: 'both',
    name: 'avgDaily 0 and no sales log shows graceful no-sales notice without NaN/Infinity',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'নতুন আইটেম');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.type('#prod-stock', '10');
      await cdp.type('#prod-buy', '80');
      await cdp.type('#prod-sell', '100');
      await cdp.type('#prod-avg', '0');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(120);
      const grid = await cdp.getText('#inventory-grid');
      assert(!/NaN|Infinity/i.test(grid), 'Inventory grid must not render NaN or Infinity');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F11-05', tier: 2, feature: 'F11', viewport: 'both',
    name: 'Bengali digits in product form parsed accurately',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'টেস্ট ডাল');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.eval(`
        ['prod-stock','prod-buy','prod-sell'].forEach(id => { document.getElementById(id).type = 'text'; });
      `);
      await cdp.type('#prod-stock', '১৫');
      await cdp.type('#prod-buy', '৯০');
      await cdp.type('#prod-sell', '১২০');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(120);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      const added = inv.find((p) => p.name === 'টেস্ট ডাল');
      assert(added && added.stock === 15 && added.buy === 90 && added.sell === 120, `Bengali digits not parsed properly: ${JSON.stringify(added)}`);
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F12 Boundaries ----------
  {
    id: 'T2-F12-01', tier: 2, feature: 'F12', viewport: 'both',
    name: 'Fresh mode (0 products, 0 baki) Advice view shows safe empty state',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await switchTab(cdp, 'advice');
      assertIncludes(bnToEn(await cdp.getText('#adv-health')), '0/0', 'Fresh health ratio must be 0/0');
      assert(!(await cdp.isVisible('#adv1-btn')), '#adv1-btn should hide when no products');
      assert(!(await cdp.isVisible('#adv2-btn')), '#adv2-btn should hide when no products');
      assert(/কোনো বকেয়া নেই|No.*due|No.*baki/i.test(await cdp.getText('#adv3-title')), 'Priority 3 should show no due baki');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F12-02', tier: 2, feature: 'F12', viewport: 'both',
    name: 'Single product inventory leaves Priority 2 gracefully empty',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'একক পণ্য');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.type('#prod-stock', '2');
      await cdp.type('#prod-buy', '50');
      await cdp.type('#prod-sell', '70');
      await cdp.type('#prod-avg', '3');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      await switchTab(cdp, 'advice');
      assertIncludes(await cdp.getText('#adv1-title'), 'একক পণ্য', 'Priority 1 should show the single product');
      assert(await cdp.isVisible('#adv1-btn'), '#adv1-btn should be visible');
      assert(!(await cdp.isVisible('#adv2-btn')), '#adv2-btn should stay hidden with only 1 product');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F12-03', tier: 2, feature: 'F12', viewport: 'both',
    name: 'All products in safe stock updates health pill to N/N',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      for (let i = 0; i < 6; i++) {
        await openProductModal(cdp, i);
        await cdp.type('#prod-stock', '200');
        await cdp.click('#modal-product form button[type="submit"]');
        await sleep(60);
      }
      await switchTab(cdp, 'advice');
      assertIncludes(bnToEn(await cdp.getText('#adv-health')), '6/6', 'All 6 safe products must show 6/6');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F12-04', tier: 2, feature: 'F12', viewport: 'both',
    name: 'Settling all baki updates Priority 3 card to zero open baki',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'baki');
      for (let i = 0; i < 3; i++) {
        await cdp.click(`#baki-table-body tr:nth-child(${i + 1}) button[onclick*="openCollectBakiModal"]`);
        await cdp.waitForSelector('#modal-collect-baki', { visible: true, timeout: 3000 });
        await cdp.click('#modal-collect-baki form button[type="submit"]');
        await sleep(80);
      }
      await switchTab(cdp, 'advice');
      const adv3 = await cdp.getText('#adv3-title');
      assert(/কোনো বকেয়া নেই|No.*due|No.*baki|0/i.test(bnToEn(adv3)), `Expected zero open baki in Priority 3, got: ${adv3}`);
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F12-05', tier: 2, feature: 'F12', viewport: 'both',
    name: 'Advice view refreshes immediately after mutation without reload',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await switchTab(cdp, 'advice');
      const adv3Before = await cdp.getText('#adv3-title');
      await openBakiModal(cdp);
      await cdp.type('#baki-name', 'নতুন বাকি');
      await cdp.type('#baki-phone', '01722334455');
      await cdp.type('#baki-amount', '2000');
      await cdp.type('#baki-desc', 'তেল');
      await cdp.click('#modal-baki form button[type="submit"]');
      await sleep(100);
      await switchTab(cdp, 'advice');
      const adv3After = await cdp.getText('#adv3-title');
      assert(adv3After !== adv3Before, 'Priority 3 card must refresh live without reload');
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F13 Boundaries ----------
  {
    id: 'T2-F13-01', tier: 2, feature: 'F13', viewport: 'both',
    name: 'Gram-to-kg conversion (500g sugar) calculates 0.5 kg accurately',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'আজ ৫০০ গ্রাম চিনি বিক্রি করলাম');
      const chatTxt = bnToEn(await cdp.getText('#chat-box'));
      assertIncludes(chatTxt, '0.5', '500g must convert to 0.5 kg');
      await clickLastHitlButton(cdp, 'confirm');
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p2').stock, 6.5, 'Sugar stock must decrease by 0.5 to 6.5');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F13-02', tier: 2, feature: 'F13', viewport: 'both',
    name: 'Unit mismatch: solid kg product in liters rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'রহিমকে ১ লিটার চাল বিক্রি করলাম');
      const chatTxt = await cdp.getText('#chat-box');
      assert(/কেজিতে হিসাব|লিটারে নয়|unit/i.test(chatTxt), `Expected unit mismatch message, got: ${chatTxt}`);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p3').stock, 25, 'Rice stock must remain unchanged');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F13-03', tier: 2, feature: 'F13', viewport: 'both',
    name: 'Unit mismatch: bottled oil in kg rejected',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'আজ ২ কেজি তেল বিক্রি করলাম');
      const chatTxt = await cdp.getText('#chat-box');
      assert(/বোতল|unit/i.test(chatTxt), `Expected bottle unit guidance, got: ${chatTxt}`);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 14, 'Oil stock must remain 14');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F13-04', tier: 2, feature: 'F13', viewport: 'both',
    name: 'Over-stock AI command rejected safely',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'রহিমকে ৫০ কেজি চাল বিক্রি করলাম');
      const chatTxt = await cdp.getText('#chat-box');
      assert(/স্টক|stock|পর্যাপ্ত|নেই|কম/i.test(chatTxt), `Expected over-stock rejection, got: ${chatTxt}`);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p3').stock, 25, 'Rice stock must remain 25');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F13-05', tier: 2, feature: 'F13', viewport: 'both',
    name: 'Idempotency blocks double-confirm and missing customer prompts clarification',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'আজ ২ বোতল তেল বিক্রি করলাম');
      await cdp.evalFn(() => {
        const btns = Array.from(document.querySelectorAll('#chat-box button')).filter((b) =>
          (b.textContent || '').includes('নিশ্চিত') || (b.textContent || '').includes('Confirm')
        );
        const btn = btns[btns.length - 1];
        if (btn) { btn.click(); btn.click(); }
      });
      await sleep(160);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 12, 'Double click must only deduct 2 once (14 -> 12)');
      await submitChat(cdp, '২ কেজি চাল বাকিতে দিলাম');
      const chatTxt = await cdp.getText('#chat-box');
      assert(/কার নামে|কাস্টমার|customer/i.test(chatTxt), `Missing customer should ask for customer name: ${chatTxt}`);
      assertNoRuntimeErrors(cdp);
    },
  },

  // ---------- F14 Boundaries ----------
  {
    id: 'T2-F14-01', tier: 2, feature: 'F14', viewport: 'both',
    name: 'Fresh mode sets all 5 stats and collectedBaki strictly to 0',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      const stats = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_stats')`));
      assertEqual(stats.sales, 0, 'stats.sales must be 0');
      assertEqual(stats.profit, 0, 'stats.profit must be 0');
      assertEqual(stats.baki, 0, 'stats.baki must be 0');
      assertEqual(stats.collectedBaki, 0, 'stats.collectedBaki must be 0');
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), 0, 'Cash drawer must be 0');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F14-02', tier: 2, feature: 'F14', viewport: 'both',
    name: 'Fresh mode JSON export outputs total_collected_baki 0 (not 12400)',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await cdp.clearSpies();
      await clickAny(cdp, ['header button[onclick*="exportDataJSON"]', 'button[onclick*="exportDataJSON"]']);
      await sleep(120);
      const spies = await cdp.getSpies();
      assert(spies.downloads.length >= 1, 'JSON export download must be triggered');
      const data = JSON.parse(spies.downloads[0].content);
      assertEqual(data.summary.total_collected_baki, 0, 'Fresh mode total_collected_baki MUST be 0 (not 12400)');
      assertEqual(data.summary.total_sales, 0, 'Fresh mode total_sales must be 0');
      assertEqual(data.inventory.length, 0, 'Fresh inventory must be empty');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F14-03', tier: 2, feature: 'F14', viewport: 'both',
    name: 'resetDemoData clears stale karbaar_mode, undo, and idempotency',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'ডিলিট হবে');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.type('#prod-stock', '5');
      await cdp.type('#prod-buy', '40');
      await cdp.type('#prod-sell', '50');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(80);
      await triggerResetDemoData(cdp);
      await cdp.reload();
      await ensureAuthenticated(cdp, ctx.baseUrl, { reset: false });
      assertEqual(await cdp.eval(`localStorage.getItem('karbaar_mode')`), 'demo', 'Mode must reset to demo');
      const undo = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_undo') || '[]'`));
      assertEqual(undo.length, 0, 'Undo stack must be cleared on resetDemoData');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F14-04', tier: 2, feature: 'F14', viewport: 'both',
    name: 'Saving Store Profile with blank fields preserves existing values',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await cdp.click('#nav-profile');
      await cdp.waitForSelector('#tab-profile', { visible: true, timeout: 5000 });
      await cdp.type('#settings-store-name', '');
      await cdp.click('button[onclick*="saveStoreProfileFromSettings"]');
      await sleep(100);
      const display = await cdp.getText('.store-name-display');
      assert(display && display.trim().length > 0, 'Blank store name submit must not wipe existing store name');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T2-F14-05', tier: 2, feature: 'F14', viewport: 'both',
    name: 'Static server startup triggers zero failing 404 on /.netlify/functions/karbaar-ai',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      const tel = cdp.getTelemetry();
      const ai404 = tel.failedResponses.filter((r) => r.url.includes('/.netlify/functions/karbaar-ai'));
      assertEqual(ai404.length, 0, `Static load must not trigger 404 on karbaar-ai: ${JSON.stringify(ai404)}`);
      assertNoRuntimeErrors(cdp);
    },
  }
);

// =====================================================================
// TIER 3 — CROSS-FEATURE PAIRWISE COMBINATIONS (16 TESTS)
// =====================================================================
const TIER_3_TESTS = [
  {
    id: 'T3-01', tier: 3, feature: 'F01xF06', viewport: 'desktop',
    name: 'Login Gate EN switch carries into Workspace and Inventory',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await cdp.resetSession(ctx.baseUrl);
      await cdp.click('#auth-lang-toggle-btn');
      await sleep(80);
      assertEqual(await getActiveLang(cdp), 'en');
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assertEqual(await getActiveLang(cdp), 'en');
      await switchTab(cdp, 'inventory');
      assert(/[A-Za-z]{4,}/.test(await cdp.getText('#tab-inventory')));
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-02', tier: 3, feature: 'F02xF01xF05', viewport: 'both',
    name: 'Forgot Password -> Reset -> Login -> Account Dropdown metadata',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openForgotPanel(cdp);
      await forgotStep1Lookup(cdp, 'rahman');
      const otp = await extractDemoOtp(cdp);
      await forgotStep2VerifyOtp(cdp, otp);
      await forgotStep3SetPassword(cdp, 'demo9876', 'demo9876');
      if (await cdp.isVisible('#forgot-password-panel')) {
        await clickButtonMatching(cdp, '#forgot-password-panel', [/Login/i, /Sign in/i, /ফিরে/, /লগইন/, /বন্ধ/]).catch(() => {});
      }
      await loginWithCredentials(cdp, 'rahman', 'demo9876');
      await cdp.click('#account-menu-btn');
      const dd = await cdp.getText('#account-dropdown');
      assert(/rahman|রহমান/i.test(dd), 'Account dropdown must reflect credentials session');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-03', tier: 3, feature: 'F03xF14xF05', viewport: 'both',
    name: 'Google Sign-In -> Store Profile edit -> Sign-Out -> Credentials Sign-In',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openGooglePicker(cdp);
      await clickAny(cdp, ['#google-picker-modal [data-google-account]', '#google-picker-modal [data-email]'])
        .catch(() => clickButtonMatching(cdp, '#google-picker-modal', [/@/]));
      await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 6000 });
      await cdp.click('#nav-profile');
      await cdp.waitForSelector('#tab-profile', { visible: true, timeout: 5000 });
      await cdp.type('#settings-store-name', 'আল-মদিনা স্টোর');
      await cdp.click('button[onclick*="saveStoreProfileFromSettings"]');
      await sleep(80);
      await cdp.click('#btn-sign-out');
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assertIncludes(await cdp.getText('.store-name-display'), 'আল-মদিনা স্টোর', 'Store profile must survive provider switch');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-04', tier: 3, feature: 'F07xF11xF09', viewport: 'both',
    name: 'Add Product -> Global Search -> Auto-Calc Sale Transaction',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'গুড় (১ কেজি)');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.type('#prod-stock', '20');
      await cdp.type('#prod-buy', '120');
      await cdp.type('#prod-sell', '160');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      await cdp.type('#workspace-search-input', 'গুড়');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await clickButtonMatching(cdp, '#workspace-search-results', [/গুড়/]);
      await cdp.waitForSelector('#tab-inventory', { visible: true, timeout: 3000 });
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      const pid = await cdp.eval(`Array.from(document.querySelectorAll('#tx-product option')).find(o => o.textContent.includes('গুড়')).value`);
      await cdp.select('#tx-product', pid);
      await cdp.type('#tx-qty', '2');
      await sleep(60);
      assertEqual(Number(bnToEn(await cdp.getValue('#tx-amount'))), 320, 'Auto-calc amount for 2kg গুড় must be 320');
      await cdp.type('#tx-desc', 'গুড় বিক্রি');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === pid).stock, 18, 'Stock must drop from 20 to 18');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-05', tier: 3, feature: 'F07xF10xF08', viewport: 'both',
    name: 'Global Search customer -> Partial Baki Collect -> Cash Drawer sync',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      const bakiBefore = parseBDT(await cdp.getText('#stat-baki'));
      const cashBefore = parseBDT(await cdp.getText('#stat-cash-drawer'));
      await cdp.type('#workspace-search-input', 'রফিকুল');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await clickButtonMatching(cdp, '#workspace-search-results', [/রফিকুল/]);
      await cdp.waitForSelector('#tab-baki', { visible: true, timeout: 3000 });
      await cdp.click('#baki-table-body tr:first-child button[onclick*="openCollectBakiModal"]');
      await cdp.waitForSelector('#modal-collect-baki', { visible: true, timeout: 3000 });
      await cdp.type('#collect-baki-pay-amount', '500');
      await cdp.click('#modal-collect-baki form button[type="submit"]');
      await sleep(120);
      await switchTab(cdp, 'dashboard');
      assertEqual(parseBDT(await cdp.getText('#stat-baki')), bakiBefore - 500);
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), cashBefore + 500);
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales must not double-count');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-06', tier: 3, feature: 'F13xF10xF08', viewport: 'both',
    name: 'AI Credit Sale -> Baki Khata -> Cash Drawer unchanged',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      const bakiBefore = parseBDT(await cdp.getText('#stat-baki'));
      const cashBefore = parseBDT(await cdp.getText('#stat-cash-drawer'));
      await submitChat(cdp, 'করিম ভাইকে ৩ কেজি চাল বাকিতে দিলাম');
      await clickLastHitlButton(cdp, 'confirm');
      await switchTab(cdp, 'dashboard');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore + 240);
      assertEqual(parseBDT(await cdp.getText('#stat-baki')), bakiBefore + 240);
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), cashBefore, 'Credit sale puts 0 cash in drawer');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-07', tier: 3, feature: 'F13xF09', viewport: 'both',
    name: 'AI Cash Sale -> Cash Memo Receipt -> Ledger Undo',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'আজ ২ বোতল তেল বিক্রি করলাম');
      await clickLastHitlButton(cdp, 'confirm');
      await switchTab(cdp, 'transactions');
      await cdp.click('#transaction-table-body tr:first-child button[onclick*="showReceipt"]');
      await cdp.waitForSelector('#modal-receipt', { visible: true, timeout: 3000 });
      assertIncludes(bnToEn(await cdp.getText('#receipt-body')), '380', 'Cash memo must display 380');
      await cdp.click('#modal-receipt button[onclick*="closeReceipt"]');
      await cdp.click('#btn-undo-action');
      await sleep(120);
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 14, 'Undo must restore p1 stock to 14');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-08', tier: 3, feature: 'F13xF09_WAC', viewport: 'both',
    name: 'AI Purchase WAC -> Profit unchanged -> AI Undo',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const profitBefore = parseBDT(await cdp.getText('#stat-profit'));
      await submitChat(cdp, 'আজ ১০ বোতল তেল ১৮৫০ টাকায় কিনলাম');
      await clickLastHitlButton(cdp, 'confirm');
      let inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      const p1 = inv.find((p) => p.id === 'p1');
      assertEqual(p1.stock, 24, 'Stock must increase to 24');
      assert(Math.abs(p1.avgCost - 179.17) < 0.1, `Expected WAC ~179.17, got ${p1.avgCost}`);
      assertEqual(parseBDT(await cdp.getText('#stat-profit')), profitBefore, 'Purchase must not alter net profit');
      await submitChat(cdp, 'ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো');
      await sleep(150);
      inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p1').stock, 14, 'AI Undo must restore p1 stock to 14');
      assertEqual(inv.find((p) => p.id === 'p1').avgCost, 175, 'AI Undo must restore avgCost to 175');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-09', tier: 3, feature: 'F14xF08xF06', viewport: 'desktop',
    name: 'Dark Theme x Chart.js x Language Switch',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await clickThemeToggle(cdp);
      await toggleWorkspaceLang(cdp);
      assert(await cdp.eval(`document.documentElement.classList.contains('dark')`), 'Dark mode must be active');
      assertEqual(await getActiveLang(cdp), 'en', 'Language must be en');
      const rect = await cdp.getBoundingRect('#salesAnalyticsChart');
      assert(rect && rect.width > 200 && rect.height > 120, 'Chart.js must remain rendered after dark + en switch');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-10', tier: 3, feature: 'F11xF12xF13', viewport: 'both',
    name: 'Inventory Edit critical stock -> Advice Priority 1 -> AI CTA',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await openProductModal(cdp, 1); // p2 sugar
      await cdp.type('#prod-stock', '1');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      await switchTab(cdp, 'advice');
      assertIncludes(await cdp.getText('#adv1-title'), 'চিনি', 'Critical sugar must promote to Advice Priority 1');
      const prevCount = await cdp.eval(`document.querySelector('#chat-box').children.length`);
      await cdp.click('#adv1-btn');
      await cdp.waitForSelector('#tab-ai-advisor', { visible: true, timeout: 3000 });
      await waitForAiReply(cdp, prevCount);
      assertIncludes(bnToEn(await cdp.getText('#chat-box')), '1', 'AI reply should cite live 1 kg stock');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-11', tier: 3, feature: 'F04xF07xF14', viewport: 'mobile',
    name: 'Mobile Drawer x Global Search x Dark Mode',
    async run(cdp, ctx) {
      await cdp.setViewport(375, 812, true);
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await clickThemeToggle(cdp);
      assert(await cdp.eval(`document.documentElement.classList.contains('dark')`), 'Mobile dark mode toggle must work');
      await clickAny(cdp, ['button[onclick*="toggleMobileSidebar"]', '#mobile-menu-btn']);
      await sleep(150);
      await cdp.click('#mnav-baki');
      await sleep(150);
      assert(await cdp.isVisible('#tab-baki'), 'Mobile drawer navigation to baki');
      await cdp.type('#workspace-search-input', 'স্টক');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await clickButtonMatching(cdp, '#workspace-search-results', [/স্টক/, /Inventory/i, /পণ্য/]);
      await cdp.waitForSelector('#tab-inventory', { visible: true, timeout: 3000 });
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-12', tier: 3, feature: 'F10xF09xF08', viewport: 'both',
    name: 'Full Baki Collect -> Badge decrement -> Reload + Persistent Undo',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await switchTab(cdp, 'baki');
      await cdp.click('#baki-table-body tr:nth-child(2) button[onclick*="openCollectBakiModal"]');
      await cdp.waitForSelector('#modal-collect-baki', { visible: true, timeout: 3000 });
      await cdp.click('#modal-collect-baki form button[type="submit"]');
      await sleep(100);
      await cdp.reload();
      await ensureAuthenticated(cdp, ctx.baseUrl, { reset: false });
      await switchTab(cdp, 'transactions');
      await cdp.click('#btn-undo-action');
      await sleep(120);
      const bakiList = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      assertEqual(bakiList[1].amount, 1600, 'Persistent Undo must restore Abdul Malek due to 1600');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore, 'Sales unchanged');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-13', tier: 3, feature: 'F13_Batch', viewport: 'both',
    name: 'AI Multi-Action Batch -> Ledger -> Provenance snapshot',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await submitChat(cdp, 'আজ ২ কেজি চিনি বিক্রি করলাম এবং ১ কেজি চাল বিক্রি করলাম');
      await clickLastHitlButton(cdp, 'confirm');
      const inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p2').stock, 5, 'Sugar must drop from 7 to 5');
      assertEqual(inv.find((p) => p.id === 'p3').stock, 24, 'Rice must drop from 25 to 24');
      await submitChat(cdp, 'আজকের ব্রিফিং দিন');
      const whyBtns = await cdp.eval(`document.querySelectorAll('#chat-box .why-btn').length`);
      assert(whyBtns >= 1, 'Provenance button must appear');
      await cdp.eval(`const b = document.querySelectorAll('#chat-box .why-btn'); b[b.length-1].click();`);
      await sleep(80);
      const ev = await cdp.eval(`const e = document.querySelectorAll('#chat-box .evidence'); e[e.length-1].textContent;`);
      assertIncludes(bnToEn(ev), '5', 'Provenance snapshot must reflect updated stock 5');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-14', tier: 3, feature: 'F14xF11xF08', viewport: 'both',
    name: 'Start Fresh -> Add Product -> Cash Sale -> Top Selling & KPIs',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'ডিম (১ হালি)');
      await cdp.type('#prod-unit', 'হালি');
      await cdp.type('#prod-stock', '12');
      await cdp.type('#prod-buy', '40');
      await cdp.type('#prod-sell', '50');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      const pid = await cdp.eval(`document.querySelector('#tx-product option:last-child').value`);
      await cdp.select('#tx-product', pid);
      await cdp.type('#tx-qty', '2');
      await cdp.type('#tx-desc', 'ডিম বিক্রি');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      await switchTab(cdp, 'dashboard');
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), 100);
      assertEqual(parseBDT(await cdp.getText('#stat-profit')), 20);
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), 100);
      assertIncludes(await cdp.getText('#top-products-body'), 'ডিম', 'Top products must list newly sold product');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-15', tier: 3, feature: 'F06xF10xF09', viewport: 'both',
    name: 'English Language x Digital Cash Memo x WhatsApp Dunning',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await toggleWorkspaceLang(cdp);
      await switchTab(cdp, 'transactions');
      await cdp.click('#transaction-table-body button[onclick*="showReceipt"]');
      await cdp.waitForSelector('#modal-receipt', { visible: true, timeout: 3000 });
      await cdp.click('#modal-receipt button[onclick*="closeReceipt"]');
      await switchTab(cdp, 'baki');
      await cdp.clearSpies();
      await cdp.click('#baki-table-body tr:first-child button[onclick*="sendReminderByIndex"]');
      await sleep(100);
      const spies = await cdp.getSpies();
      assert(spies.openCalls.length >= 1, 'WhatsApp reminder must work in EN mode');
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T3-16', tier: 3, feature: 'F05xF01xF14', viewport: 'both',
    name: 'Sign-Out -> Re-Login preserves Theme, Language, and Ledger data',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await clickThemeToggle(cdp);
      await toggleWorkspaceLang(cdp);
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      await cdp.select('#tx-type', 'expense');
      await cdp.select('#tx-category', 'দোকান খরচ');
      await cdp.type('#tx-amount', '200');
      await cdp.type('#tx-desc', 'চা নাস্তা');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      assert(await cdp.eval(`document.documentElement.classList.contains('dark')`), 'Dark mode persists on auth gate');
      assertEqual(await getActiveLang(cdp), 'en', 'EN persists on auth gate');
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      assert(await cdp.eval(`document.documentElement.classList.contains('dark')`), 'Dark mode persists post re-login');
      assertEqual(await getActiveLang(cdp), 'en', 'EN persists post re-login');
      await switchTab(cdp, 'ledger');
      assertIncludes(await cdp.getText('#transaction-table-body'), 'চা নাস্তা', 'Expense persists post re-login');
      assertNoRuntimeErrors(cdp);
    },
  },
];

// =====================================================================
// TIER 4 — REAL-WORLD SCENARIOS & VISUAL/LAYOUT FORENSICS (8 TESTS)
// =====================================================================
const TIER_4_TESTS = [
  {
    id: 'T4-01', tier: 4, feature: 'All_DemoScript', viewport: 'desktop',
    name: 'AIBC 2026 Full Merchant Day-in-Life (DEMO_SCRIPT_BN E2E)',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      await toggleWorkspaceLang(cdp);
      assertEqual(await getActiveLang(cdp), 'en');
      await toggleWorkspaceLang(cdp);
      assertEqual(await getActiveLang(cdp), 'bn');

      // Search AI Advisor
      await cdp.type('#workspace-search-input', 'কারবার');
      await cdp.waitForSelector('#workspace-search-results', { visible: true, timeout: 3000 });
      await clickButtonMatching(cdp, '#workspace-search-results', [/কারবার/, /AI/i]);
      await cdp.waitForSelector('#tab-ai-advisor', { visible: true, timeout: 3000 });

      // Credit sale -> confirm
      const salesBefore = parseBDT(await cdp.getText('#stat-sales'));
      await submitChat(cdp, 'রহিমকে ২ কেজি চাল বাকিতে দিলাম');
      await clickLastHitlButton(cdp, 'confirm');
      let inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p3').stock, 23);
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore + 160);

      // Partial collect -> zero double-counting
      const cashBefore = parseBDT(await cdp.getText('#stat-cash-drawer'));
      await submitChat(cdp, 'রহিম ১০০ টাকা বাকি পরিশোধ করেছে');
      await clickLastHitlButton(cdp, 'confirm');
      let baki = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      assertEqual(baki.find((b) => b.name.includes('রহিম')).amount, 60);
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), salesBefore + 160, 'Sales must not double-count');
      assertEqual(parseBDT(await cdp.getText('#stat-cash-drawer')), cashBefore + 100);

      // Compound query + provenance
      await submitChat(cdp, 'আমার চালের স্টক কত আছে, রহিমের কত টাকা বাকি, আর এই বিক্রিতে কত লাভ হয়েছে?');
      const chatTxt = bnToEn(await cdp.getText('#chat-box'));
      assertIncludes(chatTxt, '23', 'Compound query should cite 23 kg rice');
      assertIncludes(chatTxt, '60', 'Compound query should cite 60 BDT Rahim baki');

      // Undo via voice/chat
      await submitChat(cdp, 'ভুল হয়েছে, শেষ এন্ট্রি বাতিল করো');
      await sleep(140);
      baki = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_baki')`));
      assertEqual(baki.find((b) => b.name.includes('রহিম')).amount, 160, 'Undo should restore Rahim due to 160');

      // Over-stock rejection
      await submitChat(cdp, 'রহিমকে ৫০ কেজি চাল বিক্রি করলাম');
      inv = JSON.parse(await cdp.eval(`localStorage.getItem('karbaar_inventory')`));
      assertEqual(inv.find((p) => p.id === 'p3').stock, 23, 'Over-stock sale must be rejected');

      // Sign-out
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T4-02', tier: 4, feature: 'Onboarding', viewport: 'both',
    name: 'Recovery & Google Sign-In Merchant Onboarding',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await openForgotPanel(cdp);
      await forgotStep1Lookup(cdp, 'rahman');
      const otp = await extractDemoOtp(cdp);
      await forgotStep2VerifyOtp(cdp, otp);
      await forgotStep3SetPassword(cdp, 'aibc2026', 'aibc2026');
      if (await cdp.isVisible('#forgot-password-panel')) {
        await clickButtonMatching(cdp, '#forgot-password-panel', [/Login/i, /Sign in/i, /ফিরে/, /লগইন/, /বন্ধ/]).catch(() => {});
      }
      await loginWithCredentials(cdp, 'rahman', 'aibc2026');
      await cdp.click('#account-menu-btn');
      assert(/rahman|রহমান/i.test(await cdp.getText('#account-dropdown')));
      await cdp.click('#btn-sign-out');
      await openGooglePicker(cdp);
      await clickAny(cdp, ['#google-picker-modal [data-google-account]', '#google-picker-modal [data-email]'])
        .catch(() => clickButtonMatching(cdp, '#google-picker-modal', [/@/]));
      await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 6000 });
      await cdp.click('#nav-profile');
      await cdp.waitForSelector('#tab-profile', { visible: true, timeout: 5000 });
      await cdp.type('#settings-store-name', 'এআইবিসি স্টোর');
      await cdp.click('button[onclick*="saveStoreProfileFromSettings"]');
      await cdp.reload();
      await ensureAuthenticated(cdp, ctx.baseUrl, { reset: false });
      assertIncludes(await cdp.getText('.store-name-display'), 'এআইবিসি স্টোর');
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T4-03', tier: 4, feature: 'FreshLifecycle', viewport: 'both',
    name: 'Fresh Store Setup, Cash Memo & Export Integrity',
    async run(cdp, ctx) {
      await ensureAuthenticated(cdp, ctx.baseUrl);
      await triggerStartFresh(cdp);
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), 0);
      await openProductModal(cdp);
      await cdp.type('#prod-name', 'মসুর ডাল');
      await cdp.type('#prod-unit', 'কেজি');
      await cdp.type('#prod-stock', '10');
      await cdp.type('#prod-buy', '130');
      await cdp.type('#prod-sell', '150');
      await cdp.click('#modal-product form button[type="submit"]');
      await sleep(100);
      await switchTab(cdp, 'transactions');
      await openTxModal(cdp);
      const pid = await cdp.eval(`document.querySelector('#tx-product option:last-child').value`);
      await cdp.select('#tx-product', pid);
      await cdp.type('#tx-qty', '2');
      await cdp.type('#tx-desc', 'ডাল বিক্রি');
      await cdp.click('#modal-transaction form button[type="submit"]');
      await sleep(100);
      await cdp.click('#transaction-table-body tr:first-child button[onclick*="showReceipt"]');
      await cdp.waitForSelector('#modal-receipt', { visible: true, timeout: 3000 });
      assertIncludes(bnToEn(await cdp.getText('#receipt-body')), '300');
      await cdp.click('#modal-receipt button[onclick*="closeReceipt"]');
      await cdp.clearSpies();
      await clickAny(cdp, ['header button[onclick*="exportDataJSON"]', 'button[onclick*="exportDataJSON"]']);
      await sleep(120);
      const spies = await cdp.getSpies();
      const exported = JSON.parse(spies.downloads[0].content);
      assertEqual(exported.summary.total_collected_baki, 0, 'total_collected_baki must be 0 in fresh store');
      assertEqual(exported.summary.total_sales, 300, 'total_sales must be 300');
      await triggerResetDemoData(cdp);
      assertEqual(parseBDT(await cdp.getText('#stat-sales')), 17600);
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T4-04', tier: 4, feature: 'VisualDesktop', viewport: 'desktop',
    name: 'Desktop (1440x900) Light & Dark, BN & EN Visual/Layout Forensics',
    async run(cdp, ctx) {
      await cdp.setViewport(1440, 900, false);
      await cdp.resetSession(ctx.baseUrl);
      // Auth gate BN + EN check
      let layout = await cdp.checkLayoutIntegrity();
      assert(layout.ok, `Desktop Auth Gate BN layout issue: ${JSON.stringify(layout)}`);
      await cdp.click('#auth-lang-toggle-btn');
      await sleep(80);
      layout = await cdp.checkLayoutIntegrity();
      assert(layout.ok, `Desktop Auth Gate EN layout issue: ${JSON.stringify(layout)}`);
      await cdp.click('#auth-lang-toggle-btn');
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');

      const tabs = ['dashboard', 'inventory', 'transactions', 'baki', 'advice', 'ai-advisor', 'architecture'];
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark' && !(await cdp.eval(`document.documentElement.classList.contains('dark')`))) {
          await clickThemeToggle(cdp);
        }
        for (const lang of ['bn', 'en']) {
          if ((await getActiveLang(cdp)) !== lang) {
            await toggleWorkspaceLang(cdp);
          }
          for (const tab of tabs) {
            await switchTab(cdp, tab);
            layout = await cdp.checkLayoutIntegrity();
            assert(layout.ok, `Desktop layout violation [${theme}/${lang}/${tab}]: ${JSON.stringify(layout)}`);
          }
        }
      }
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T4-05', tier: 4, feature: 'VisualMobile', viewport: 'mobile',
    name: 'Mobile (375x812) Light & Dark, BN & EN Responsive Forensics',
    async run(cdp, ctx) {
      await cdp.setViewport(375, 812, true);
      await cdp.resetSession(ctx.baseUrl);
      let layout = await cdp.checkLayoutIntegrity();
      assert(layout.ok, `Mobile Auth Gate layout issue: ${JSON.stringify(layout)}`);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');

      const tabs = ['dashboard', 'inventory', 'transactions', 'baki', 'advice', 'ai-advisor', 'architecture'];
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark' && !(await cdp.eval(`document.documentElement.classList.contains('dark')`))) {
          await clickThemeToggle(cdp);
        }
        for (const lang of ['bn', 'en']) {
          if ((await getActiveLang(cdp)) !== lang) {
            await toggleWorkspaceLang(cdp);
          }
          for (const tab of tabs) {
            await switchTab(cdp, tab);
            layout = await cdp.checkLayoutIntegrity();
            assert(layout.ok, `Mobile layout violation [${theme}/${lang}/${tab}]: ${JSON.stringify(layout)}`);
          }
          // AI Advisor chat input visible within viewport
          await switchTab(cdp, 'ai-advisor');
          const inputRect = await cdp.getBoundingRect('#chat-input');
          assert(inputRect && inputRect.bottom <= 812, `Mobile AI #chat-input clipped below viewport (${JSON.stringify(inputRect)})`);
        }
      }
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T4-06', tier: 4, feature: 'NetworkAssetAudit', viewport: 'both',
    name: 'Network, Console, Asset & Lucide SVG Integrity Audit',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      for (const tab of ['dashboard', 'inventory', 'transactions', 'baki', 'advice', 'ai-advisor', 'architecture']) {
        await switchTab(cdp, tab);
        const layout = await cdp.checkLayoutIntegrity();
        assertEqual(layout.brokenImages.length, 0, `Broken images on ${tab}: ${JSON.stringify(layout.brokenImages)}`);
        assertEqual(layout.unrenderedLucide.length, 0, `Unrendered Lucide icons on ${tab}: ${JSON.stringify(layout.unrenderedLucide)}`);
      }
      await clickThemeToggle(cdp);
      const darkLayout = await cdp.checkLayoutIntegrity();
      assertEqual(darkLayout.brokenImages.length, 0, `Broken images in dark mode: ${JSON.stringify(darkLayout.brokenImages)}`);
      await cdp.click('#btn-sign-out');
      await cdp.waitForSelector('#auth-gate', { visible: true, timeout: 4000 });
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T4-07', tier: 4, feature: 'TokensAntiSlop', viewport: 'both',
    name: 'Brand Color Token Consistency & Anti-Slop Audit',
    async run(cdp, ctx) {
      await cdp.resetSession(ctx.baseUrl);
      const authColors = await cdp.evalFn(() => {
        const btn = document.querySelector('#login-submit');
        return btn ? getComputedStyle(btn).backgroundColor : '';
      });
      await loginWithCredentials(cdp, 'rahman', 'karbaar2026');
      const wsColors = await cdp.evalFn(() => {
        const btn = document.querySelector('#app-workspace .bg-brand-600, .bg-brand-600, #login-submit, header button[onclick*="exportDataJSON"]');
        return btn ? getComputedStyle(btn).backgroundColor : '';
      });
      assert(authColors && wsColors, 'Could not extract brand button colors');
      assert(
        authColors === wsColors || /124,\s*58,\s*237|109,\s*40,\s*217|91,\s*33,\s*182/.test(authColors),
        `Auth CTA color (${authColors}) should share KarBaar brand violet palette with workspace (${wsColors})`
      );

      const slopCheck = await cdp.evalFn(() => {
        const html = document.documentElement.outerHTML;
        const bodyText = document.body.textContent || '';
        const issues = [];
        if (bodyText.includes('KarBaar Prototype v1.0')) issues.push('Found prototype slop string');
        if (bodyText.includes('👋')) issues.push('Found 👋 emoji slop');
        for (const bad of ['shadow-2xs', 'backdrop-blur-xs', 'rounded-tl-xs', 'slate-750', 'slate-850']) {
          if (html.includes(bad)) issues.push(`Invalid Tailwind v3 class: ${bad}`);
        }
        return issues;
      });
      assertEqual(slopCheck.length, 0, `Anti-slop / CSS hygiene violations: ${slopCheck.join('; ')}`);
      assertNoRuntimeErrors(cdp);
    },
  },
  {
    id: 'T4-08', tier: 4, feature: 'ScopeImmutability', viewport: 'node',
    name: 'Scope Boundary & Reference Immutability Check (R4)',
    async run(_cdp, ctx) {
      const karbaarDir = ctx.karbaarDir || DEFAULT_KARBAAR_DIR;
      const finalReviewDir = ctx.finalReviewDir || DEFAULT_FINAL_REVIEW_DIR;

      const checks = [
        { dir: karbaarDir, expected: REFERENCE_MANIFEST.karbaar, label: 'karbaar/' },
        { dir: finalReviewDir, expected: REFERENCE_MANIFEST['FINAL REVIEW'], label: 'FINAL REVIEW/' },
      ];

      for (const { dir, expected, label } of checks) {
        assert(fs.existsSync(dir), `Reference directory missing: ${dir}`);
        const actualFiles = fs
          .readdirSync(dir, { withFileTypes: true })
          .map((d) => {
            assert(d.isFile(), `Unexpected subdirectory in ${label}: ${d.name}`);
            return d.name;
          })
          .sort();
        const expectedFiles = Object.keys(expected).sort();
        assertEqual(
          JSON.stringify(actualFiles),
          JSON.stringify(expectedFiles),
          `File list mismatch in ${label}`
        );

        for (const fileName of expectedFiles) {
          const fullPath = path.join(dir, fileName);
          const stat = fs.statSync(fullPath);
          const exp = expected[fileName];
          assertEqual(stat.size, exp.size, `Byte size mismatch for ${label}${fileName}`);
          const buf = fs.readFileSync(fullPath);
          const sha256 = crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
          assertEqual(sha256, exp.sha256, `SHA256 mismatch for ${label}${fileName}`);
        }
      }

      // Check that no source/test/data files exist inside .agents/teamwork/
      const teamworkDirs = [
        path.resolve(__dirname, '..', '.agents', 'teamwork'),
        path.resolve(SCRATCH_ROOT, 'teamwork', 'd5dedef7-e544-4001-b4c9-7496f9b121df', '.agents', 'teamwork'),
      ];
      const forbiddenExts = new Set(['.js', '.mjs', '.cjs', '.ts', '.py', '.html', '.css', '.json']);
      function walkCheck(dirPath) {
        if (!fs.existsSync(dirPath)) return;
        for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
          const full = path.join(dirPath, entry.name);
          if (entry.isDirectory()) {
            walkCheck(full);
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (forbiddenExts.has(ext) && full.includes(`${path.sep}.agents${path.sep}teamwork${path.sep}`)) {
              throw new Error(`Forbidden source/test/data file inside .agents/teamwork/: ${full}`);
            }
          }
        }
      }
      for (const td of teamworkDirs) {
        walkCheck(td);
      }
    },
  },
];

const ALL_TESTS = [
  ...TIER_1_TESTS,
  ...TIER_2_TESTS,
  ...TIER_3_TESTS,
  ...TIER_4_TESTS,
];

module.exports = {
  ALL_TESTS,
  TIER_1_TESTS,
  TIER_2_TESTS,
  TIER_3_TESTS,
  TIER_4_TESTS,
  REFERENCE_MANIFEST,
  helpers: {
    assert,
    assertEqual,
    assertIncludes,
    bnToEn,
    parseBDT,
    assertNoRuntimeErrors,
    loginWithCredentials,
    ensureAuthenticated,
    switchTab,
    clickAny,
    clickButtonMatching,
  },
};
