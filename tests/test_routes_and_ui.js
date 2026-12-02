'use strict';
const assert = require('assert');
const { startServer } = require('./e2e_server');
const { launchBrowser } = require('./e2e_cdp');

(async () => {
  const srv = await startServer();
  const cdp = await launchBrowser({ headless: true });
  const baseUrl = srv.url || srv.baseUrl;
  try {
    // 1. Direct route /audit
    await cdp.navigate(baseUrl + '/audit');
    await cdp.waitForSelector('#judge-center-view', { visible: true, timeout: 5000 });
    const auditText = await cdp.getText('#judge-center-view');
    assert(auditText.includes('System Audit'), '/audit must render System Audit');
    assert(auditText.includes('Product') && auditText.includes('Trust & Architecture') && auditText.includes('Audit'), 'Judge Center must show 3 top-level groups');

    // 2. Direct route /demo-user
    await cdp.navigate(baseUrl + '/demo-user');
    await cdp.waitForSelector('#app-workspace', { visible: true, timeout: 5000 });
    assert(await cdp.isVisible('#tab-dashboard'), '/demo-user must open merchant dashboard');

    // 3. Hash route #/security
    await cdp.navigate(baseUrl + '/#/security');
    await cdp.waitForSelector('#judge-center-view', { visible: true, timeout: 5000 });
    const secText = await cdp.getText('#judge-center-view');
    assert(secText.includes('Security & Threat Model'), '#/security must render Security & Threat Model');

    // 4. Desktop 1440px & Mobile 375px overflow + broken icon check on entry screen
    await cdp.resetSession(baseUrl);
    for (const [w, h] of [[1440, 900], [375, 812]]) {
      await cdp.setViewport(w, h, w < 768);
      const check = await cdp.evalFn(() => ({
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        unrenderedIcons: Array.from(document.querySelectorAll('i[data-lucide]')).filter(el => el.offsetParent !== null).length
      }));
      assert(!check.overflowX, `Horizontal overflow detected at ${w}x${h}`);
      assert.strictEqual(check.unrenderedIcons, 0, `Unrendered Lucide icons at ${w}x${h}`);
    }

    console.log('PASS: Direct routes (/audit, /demo-user), hash route (#/security), 3-group Judge Center, 0 overflow (1440px & 375px), 0 broken icons.');
  } finally {
    await cdp.close().catch(() => {});
    if (srv.stop) await srv.stop().catch(() => {});
  }
})();
