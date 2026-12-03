'use strict';

const http = require('http');
const { startServer } = require('./e2e_server');
const { launchBrowser } = require('./e2e_cdp');
const {
  ALL_TESTS,
  TIER_1_TESTS,
  TIER_2_TESTS,
  TIER_3_TESTS,
  TIER_4_TESTS,
  helpers,
} = require('./e2e_cases');

function parseArgs(argv) {
  const opts = {
    tier: 'all',
    viewport: 'all',
    output: 'text',
    baseUrl: null,
    filter: null,
    selfTest: false,
    dryRun: false,
    failFast: false,
    help: false,
  };

  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--self-test') opts.selfTest = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--fail-fast') opts.failFast = true;
    else if (arg.startsWith('--tier=')) opts.tier = arg.slice('--tier='.length).toLowerCase();
    else if (arg.startsWith('--viewport=')) opts.viewport = arg.slice('--viewport='.length).toLowerCase();
    else if (arg.startsWith('--output=')) opts.output = arg.slice('--output='.length).toLowerCase();
    else if (arg.startsWith('--base-url=')) opts.baseUrl = arg.slice('--base-url='.length);
    else if (arg.startsWith('--filter=')) opts.filter = arg.slice('--filter='.length);
    else throw new Error(`Unknown CLI flag: ${arg}`);
  }
  return opts;
}

function printHelp() {
  console.log(`KarBaar AI Opaque-Box E2E Test Runner (Zero-Dependency Node + CDP)

Usage:
  node tests/e2e_runner.js [options]

Options:
  --tier=1|2|3|4|all           Select test tier to run (default: all)
  --viewport=desktop|mobile|all Select viewport filter (default: all)
  --output=json|text           Output format (default: text)
  --base-url=<url>             Use an already-running server URL instead of local e2e_server
  --filter=<substring>         Filter tests by ID, name, or feature substring
  --self-test                  Verify server, CDP browser, DOM/dialog/layout helpers & T4-08 on baseline
  --dry-run                    Validate unique test IDs and tier counts without launching browser
  --fail-fast                  Abort immediately after the first failed test
  --help, -h                   Show this help text
`);
}

function validateInventory() {
  const seen = new Set();
  for (const t of ALL_TESTS) {
    if (!t.id || typeof t.run !== 'function') {
      throw new Error(`Invalid test entry: ${JSON.stringify(t)}`);
    }
    if (seen.has(t.id)) {
      throw new Error(`Duplicate test ID detected: ${t.id}`);
    }
    seen.add(t.id);
  }
  const counts = {
    tier1: TIER_1_TESTS.length,
    tier2: TIER_2_TESTS.length,
    tier3: TIER_3_TESTS.length,
    tier4: TIER_4_TESTS.length,
    total: ALL_TESTS.length,
  };
  if (counts.tier1 !== 70 || counts.tier2 !== 70 || counts.tier3 !== 16 || counts.tier4 !== 8 || counts.total !== 164) {
    throw new Error(`Unexpected test counts: ${JSON.stringify(counts)} (expected 70+70+16+8=164)`);
  }
  return counts;
}

function httpGetStatus(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
  });
}

async function runSelfTest(opts) {
  const startMs = Date.now();
  const counts = validateInventory();
  const steps = [];
  let server = null;
  let cdp = null;

  try {
    const serverStart = await startServer();
    server = serverStart;
    const baseUrl = opts.baseUrl || server.url;
    steps.push({ name: 'static_server_start', ok: true, detail: baseUrl });

    // 1. Verify MIME, 404 & traversal protection
    const rootRes = await httpGetStatus(`${baseUrl}/`);
    helpers.assertEqual(rootRes.status, 200, 'GET / must return 200');
    helpers.assertIncludes(rootRes.headers['content-type'], 'text/html', 'GET / MIME must be text/html');

    const missRes = await httpGetStatus(`${baseUrl}/does-not-exist-404.js`);
    helpers.assertEqual(missRes.status, 404, 'Missing file must return genuine 404');

    const netlifyRes = await httpGetStatus(`${baseUrl}/.netlify/functions/karbaar-ai`);
    helpers.assertEqual(netlifyRes.status, 404, 'Netlify function path must return 404 by default');

    const travRes = await httpGetStatus(`${baseUrl}/../package.json`);
    helpers.assert(travRes.status === 403 || travRes.status === 404, `Traversal must return 403/404, got ${travRes.status}`);
    steps.push({ name: 'server_security_and_404_check', ok: true });

    // 2. Launch headless Chrome/Edge CDP
    cdp = await launchBrowser();
    steps.push({ name: 'cdp_browser_launch', ok: true, detail: cdp.browserPath });

    // 3. Navigate to baseline index.html & probe DOM + libraries
    await cdp.navigate(`${baseUrl}/index.html`);
    await cdp.waitForSelector('#tab-dashboard', { visible: false, timeout: 6000 });
    const hasNav = await cdp.exists('#nav-dashboard');
    helpers.assert(hasNav, 'Baseline index.html must expose #nav-dashboard');
    const libs = await cdp.eval(`({ tailwind: typeof window.tailwind !== 'undefined', lucide: typeof window.lucide !== 'undefined', chart: typeof window.Chart !== 'undefined' })`);
    helpers.assert(libs.tailwind && libs.lucide && libs.chart, `Expected CDN libs loaded: ${JSON.stringify(libs)}`);
    steps.push({ name: 'baseline_dom_and_libs', ok: true, detail: libs });

    // 4. Desktop & Mobile viewport + layout check (allowing baseline package-alert warning)
    await cdp.setViewport(1440, 900, false);
    const dLayout = await cdp.checkLayoutIntegrity({ allowUnrenderedLucide: true });
    helpers.assert(!dLayout.overflowX, `Baseline desktop overflow: ${dLayout.scrollWidth}`);
    helpers.assertEqual(dLayout.brokenImages.length, 0, `Broken images on desktop: ${JSON.stringify(dLayout.brokenImages)}`);

    await cdp.setViewport(375, 812, true);
    const mLayout = await cdp.checkLayoutIntegrity({ allowUnrenderedLucide: true });
    helpers.assert(!mLayout.overflowX, `Baseline mobile overflow: ${mLayout.scrollWidth}`);
    helpers.assertEqual(mLayout.brokenImages.length, 0, `Broken images on mobile: ${JSON.stringify(mLayout.brokenImages)}`);
    steps.push({ name: 'viewport_and_layout_forensics', ok: true });

    // 5. Dialog handler & localStorage isolation check (using baseline startFresh confirm dialog)
    await cdp.setViewport(1440, 900, false);
    cdp.setDialogBehavior({ accept: true });
    cdp.clearDialogs();
    await cdp.click('button[onclick*="startFresh"]');
    await new Promise((r) => setTimeout(r, 120));
    const dialogs = cdp.getDialogs();
    helpers.assert(dialogs.length >= 1, 'CDP dialog handler must capture baseline confirm() dialog');
    helpers.assertEqual(await cdp.eval(`localStorage.getItem('karbaar_mode')`), 'fresh', 'startFresh confirm accept must switch to fresh mode');
    await cdp.resetSession(`${baseUrl}/index.html`);
    const modeAfterReset = await cdp.eval(`localStorage.getItem('karbaar_mode')`);
    helpers.assert(modeAfterReset !== 'fresh', `resetSession must clear fresh mode, got: ${modeAfterReset}`);
    helpers.assert(await cdp.isVisible('button[onclick*="startFresh"]'), 'resetSession must restore visible startFresh button');
    helpers.assertEqual(helpers.parseBDT(await cdp.getText('#stat-sales')), 14500, 'resetSession must restore demo sales 14500');
    steps.push({ name: 'dialog_and_storage_isolation', ok: true });

    // 6. Verify window.open / window.print / clipboard spies
    await cdp.clearSpies();
    await cdp.eval(`window.open('https://wa.me/8801700000000', '_blank'); window.print(); navigator.clipboard.writeText('test-clip');`);
    await new Promise((r) => setTimeout(r, 60));
    const spies = await cdp.getSpies();
    helpers.assertEqual(spies.openCalls.length, 1, 'window.open spy must record call');
    helpers.assertEqual(spies.printCalls, 1, 'window.print spy must record call');
    helpers.assertEqual(spies.clipboardWrites[0], 'test-clip', 'clipboard spy must record writeText');
    steps.push({ name: 'browser_side_effect_spies', ok: true });

    // 7. Telemetry collector sanity check (0 console.error, 0 pageError)
    const tel = cdp.getTelemetry();
    helpers.assertEqual(tel.pageErrors.length, 0, `Unexpected baseline pageErrors: ${tel.pageErrors.join(' | ')}`);
    helpers.assertEqual(tel.consoleErrors.length, 0, `Unexpected baseline consoleErrors: ${tel.consoleErrors.join(' | ')}`);
    steps.push({
      name: 'telemetry_collectors',
      ok: true,
      detail: {
        consoleErrors: tel.consoleErrors.length,
        pageErrors: tel.pageErrors.length,
        baselineFailedResponsesObserved: tel.failedResponses.length,
        baselineLucideWarningsObserved: tel.lucideWarnings.length,
      },
    });

    // 8. Execute T4-08 Scope Boundary & Reference Immutability Check
    const t408 = TIER_4_TESTS.find((t) => t.id === 'T4-08');
    await t408.run(cdp, { baseUrl });
    steps.push({ name: 'T4-08_reference_immutability', ok: true });

    const report = {
      mode: 'self-test',
      passed: true,
      durationMs: Date.now() - startMs,
      counts,
      steps,
    };
    if (opts.output === 'json') {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`SELF-TEST PASSED (${report.durationMs}ms) — ${steps.length} checks verified, inventory=${counts.total} (${counts.tier1}/${counts.tier2}/${counts.tier3}/${counts.tier4}).`);
      for (const s of steps) {
        console.log(`  [PASS] ${s.name}`);
      }
    }
    return 0;
  } finally {
    if (cdp) await cdp.close().catch(() => {});
    if (server) await server.stop().catch(() => {});
  }
}

function selectTests(opts) {
  let pool = ALL_TESTS;
  if (opts.tier !== 'all') {
    const tierNum = Number(opts.tier);
    if (![1, 2, 3, 4].includes(tierNum)) {
      throw new Error(`Invalid --tier=${opts.tier}. Use 1, 2, 3, 4, or all.`);
    }
    pool = pool.filter((t) => t.tier === tierNum);
  }
  if (opts.viewport === 'desktop') {
    pool = pool.filter((t) => t.viewport === 'desktop' || t.viewport === 'both' || t.viewport === 'node');
  } else if (opts.viewport === 'mobile') {
    pool = pool.filter((t) => t.viewport === 'mobile' || t.viewport === 'both' || t.viewport === 'node');
  } else if (opts.viewport !== 'all') {
    throw new Error(`Invalid --viewport=${opts.viewport}. Use desktop, mobile, or all.`);
  }
  if (opts.filter) {
    const needle = opts.filter.toLowerCase();
    pool = pool.filter(
      (t) =>
        t.id.toLowerCase().includes(needle) ||
        t.name.toLowerCase().includes(needle) ||
        t.feature.toLowerCase().includes(needle)
    );
  }
  return pool;
}

async function runSuite(opts) {
  const counts = validateInventory();

  if (opts.dryRun) {
    const selected = selectTests(opts);
    const out = {
      mode: 'dry-run',
      valid: true,
      counts,
      selectedCount: selected.length,
      selectedIds: selected.map((t) => t.id),
    };
    if (opts.output === 'json') {
      console.log(JSON.stringify(out, null, 2));
    } else {
      console.log(`DRY-RUN OK: total=${counts.total} (T1=${counts.tier1}, T2=${counts.tier2}, T3=${counts.tier3}, T4=${counts.tier4}); selected=${selected.length}`);
    }
    return 0;
  }

  if (opts.selfTest) {
    return runSelfTest(opts);
  }

  const selected = selectTests(opts);
  const needsBrowser = selected.some((t) => t.viewport !== 'node');
  let server = null;
  let cdp = null;
  const startMs = Date.now();
  const results = [];

  const cleanup = async () => {
    if (cdp) await cdp.close().catch(() => {});
    if (server) await server.stop().catch(() => {});
  };
  const onSig = () => {
    cleanup().finally(() => process.exit(1));
  };
  process.once('SIGINT', onSig);
  process.once('SIGTERM', onSig);

  try {
    let baseUrl = opts.baseUrl;
    if (needsBrowser && !baseUrl) {
      server = await startServer({
        mockNetlifyAi: async (req, _cleanPath, rawBody) => {
          if (req.method === 'GET') {
            return {
              status: 200,
              body: {
                ok: true,
                configured: false,
                models: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash', 'gemini-2.0-flash-lite'],
              },
            };
          }
          let parsedBody = null;
          try { parsedBody = rawBody ? JSON.parse(rawBody) : null; } catch (_) { parsedBody = null; }
          if (parsedBody && parsedBody.responseFormat === 'json' && Array.isArray(parsedBody.contents)) {
            const promptText = String((((parsedBody.contents[0] || {}).parts || [])[0] || {}).text || '');
            if (promptText.includes('রহিমকে ২ কেজি চাল বাকিতে দিলাম')) {
              return {
                status: 200,
                body: {
                  ok: true,
                  model: 'gemini-2.5-flash-mock',
                  text: JSON.stringify({
                    actions: [{ type: 'credit_sale', product: 'চাল', qty: 2, unit: 'কেজি', customer: 'রহিম' }],
                  }),
                },
              };
            }
            if (promptText.includes('আজ ২ বোতল তেল বিক্রি করলাম')) {
              return {
                status: 200,
                body: {
                  ok: true,
                  model: 'gemini-2.5-flash-mock',
                  text: JSON.stringify({
                    actions: [{ type: 'sale', product: 'তেল', qty: 2, unit: 'বোতল' }],
                  }),
                },
              };
            }
          }
          return {
            status: 200,
            body: { ok: false, offlineFallback: true, error: 'Local E2E deterministic handler' },
          };
        },
      });
      baseUrl = `${server.url}/index.html`;
    }
    if (needsBrowser) {
      cdp = await launchBrowser();
    }

    for (const test of selected) {
      const tStart = Date.now();
      let status = 'PASS';
      let errorMsg = null;

      try {
        if (cdp && test.viewport !== 'node') {
          if (opts.viewport === 'mobile' || (opts.viewport === 'all' && test.viewport === 'mobile')) {
            await cdp.setViewport(375, 812, true);
          } else {
            await cdp.setViewport(1440, 900, false);
          }
          cdp.clearDialogs();
          cdp.setDialogBehavior({ accept: true });
          cdp.resetTelemetry();
        }
        await test.run(cdp, { baseUrl });
      } catch (err) {
        status = 'FAIL';
        errorMsg = err && err.message ? err.message : String(err);
      }

      const durationMs = Date.now() - tStart;
      results.push({
        id: test.id,
        tier: test.tier,
        feature: test.feature,
        viewport: test.viewport,
        name: test.name,
        status,
        durationMs,
        error: errorMsg,
      });

      if (opts.output !== 'json') {
        const tag = status === 'PASS' ? '[PASS]' : '[FAIL]';
        console.log(`${tag} ${test.id} (${durationMs}ms) — ${test.name}${errorMsg ? `\n       Error: ${errorMsg}` : ''}`);
      }

      if (status === 'FAIL' && opts.failFast) {
        break;
      }
    }

    const passed = results.filter((r) => r.status === 'PASS').length;
    const failed = results.filter((r) => r.status === 'FAIL').length;
    const summary = {
      mode: 'run',
      tier: opts.tier,
      viewport: opts.viewport,
      totalSelected: selected.length,
      executed: results.length,
      passed,
      failed,
      durationMs: Date.now() - startMs,
      counts,
      results,
    };

    if (opts.output === 'json') {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      console.log(`\nSummary: ${passed}/${results.length} passed, ${failed} failed (${summary.durationMs}ms).`);
    }

    return failed === 0 ? 0 : 1;
  } finally {
    process.removeListener('SIGINT', onSig);
    process.removeListener('SIGTERM', onSig);
    await cleanup();
  }
}

(async () => {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help) {
      printHelp();
      process.exit(0);
    }
    const code = await runSuite(opts);
    process.exit(code);
  } catch (err) {
    console.error(`E2E Runner Error: ${err && err.stack ? err.stack : err}`);
    process.exit(1);
  }
})();
