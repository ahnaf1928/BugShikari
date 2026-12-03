'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const BROWSER_CANDIDATES = [
  process.env.E2E_BROWSER_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);

function discoverBrowserPath() {
  for (const candidate of BROWSER_CANDIDATES) {
    try {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    } catch {}
  }
  throw new Error(
    'No supported headless browser found. Set E2E_BROWSER_PATH or install Chrome/Edge. Checked: ' +
      BROWSER_CANDIDATES.join(', ')
  );
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(new Error(`Invalid JSON from ${url}: ${err.message}`));
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error(`Timeout fetching ${url}`)));
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function removeDirWithRetries(dirPath, retries = 8) {
  for (let i = 0; i < retries; i++) {
    try {
      if (fs.existsSync(dirPath)) {
        fs.rmSync(dirPath, { recursive: true, force: true });
      }
      return;
    } catch {
      await sleep(120 * (i + 1));
    }
  }
}

const SPY_INIT_SCRIPT = `
(function() {
  if (window.__e2eSpiesInstalled) return;
  window.__e2eSpiesInstalled = true;
  const blobTexts = new WeakMap();
  const urlToBlob = new Map();

  window.__e2eSpies = {
    openCalls: [],
    printCalls: 0,
    clipboardWrites: [],
    downloads: [],
    reset: function() {
      this.openCalls.length = 0;
      this.printCalls = 0;
      this.clipboardWrites.length = 0;
      this.downloads.length = 0;
    }
  };

  // 1. Safe window.open spy
  const origOpen = window.open;
  window.open = function(url, target, features) {
    window.__e2eSpies.openCalls.push({
      url: url == null ? '' : String(url),
      target: target == null ? '' : String(target),
      features: features == null ? '' : String(features),
    });
    return { closed: false, focus: function() {}, close: function() {}, opener: window };
  };
  window.__e2eOrigOpen = origOpen;

  // 2. Safe window.print spy
  window.print = function() {
    window.__e2eSpies.printCalls += 1;
  };

  // 3. Clipboard spy
  const clipShim = {
    writeText: function(text) {
      window.__e2eSpies.clipboardWrites.push(String(text));
      return Promise.resolve();
    },
    readText: function() {
      const last = window.__e2eSpies.clipboardWrites[window.__e2eSpies.clipboardWrites.length - 1] || '';
      return Promise.resolve(last);
    }
  };
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      const origWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
      try {
        navigator.clipboard.writeText = function(text) {
          window.__e2eSpies.clipboardWrites.push(String(text));
          return origWrite(text).catch(function() { return undefined; });
        };
      } catch {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, get: function() { return clipShim; } });
      }
    } else {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, get: function() { return clipShim; } });
    }
  } catch {}

  // 4. Blob + createObjectURL + Anchor download spy
  const OrigBlob = window.Blob;
  window.Blob = function(parts, options) {
    const b = new OrigBlob(parts, options);
    try {
      if (Array.isArray(parts)) {
        const text = parts.map(p => (typeof p === 'string' ? p : '')).join('');
        blobTexts.set(b, text);
      }
    } catch {}
    return b;
  };
  window.Blob.prototype = OrigBlob.prototype;

  const origCreateObjectURL = URL.createObjectURL.bind(URL);
  URL.createObjectURL = function(obj) {
    const u = origCreateObjectURL(obj);
    if (obj instanceof OrigBlob) {
      urlToBlob.set(u, obj);
    }
    return u;
  };

  const origAnchorClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function() {
    if (this.hasAttribute('download') || (this.href && this.href.startsWith('blob:'))) {
      const blob = urlToBlob.get(this.href);
      const content = blob ? (blobTexts.get(blob) || '') : '';
      window.__e2eSpies.downloads.push({
        filename: this.download || '',
        href: this.href || '',
        type: blob ? blob.type : '',
        content: content,
      });
      return;
    }
    return origAnchorClick.apply(this, arguments);
  };
})();
`;

const KEY_DEFS = {
  Enter: { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, text: '\r' },
  Escape: { key: 'Escape', code: 'Escape', keyCode: 27, which: 27 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, which: 38 },
  Tab: { key: 'Tab', code: 'Tab', keyCode: 9, which: 9 },
  Backspace: { key: 'Backspace', code: 'Backspace', keyCode: 8, which: 8 },
};

class CDPClient {
  constructor(options = {}) {
    this.browserPath = options.browserPath || discoverBrowserPath();
    this.proc = null;
    this.ws = null;
    this.userDataDir = null;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();
    this.closed = false;

    this.dialogAccept = true;
    this.dialogPromptText = '';
    this.dialogs = [];

    this.telemetry = {
      consoleErrors: [],
      consoleWarnings: [],
      lucideWarnings: [],
      pageErrors: [],
      failedResponses: [],
      loadingFailed: [],
      networkRequests: [],
    };
  }

  on(method, fn) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, new Set());
    }
    this.eventListeners.get(method).add(fn);
  }

  off(method, fn) {
    const set = this.eventListeners.get(method);
    if (set) set.delete(fn);
  }

  _emit(method, params) {
    const set = this.eventListeners.get(method);
    if (set) {
      for (const fn of set) {
        try { fn(params); } catch {}
      }
    }
  }

  send(method, params = {}, timeoutMs = 15000) {
    if (!this.ws || this.ws.readyState !== globalThis.WebSocket.OPEN) {
      return Promise.reject(new Error(`CDP WebSocket not open when sending ${method}`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout (${timeoutMs}ms) for ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  resetTelemetry() {
    this.telemetry.consoleErrors.length = 0;
    this.telemetry.consoleWarnings.length = 0;
    this.telemetry.lucideWarnings.length = 0;
    this.telemetry.pageErrors.length = 0;
    this.telemetry.failedResponses.length = 0;
    this.telemetry.loadingFailed.length = 0;
    this.telemetry.networkRequests.length = 0;
  }

  getTelemetry({ includeTailwindWarn = false } = {}) {
    const warnings = includeTailwindWarn
      ? this.telemetry.consoleWarnings.slice()
      : this.telemetry.consoleWarnings.filter(
          (w) => !w.includes('cdn.tailwindcss.com should not be used in production')
        );
    return {
      consoleErrors: this.telemetry.consoleErrors.slice(),
      consoleWarnings: warnings,
      lucideWarnings: this.telemetry.lucideWarnings.slice(),
      pageErrors: this.telemetry.pageErrors.slice(),
      failedResponses: this.telemetry.failedResponses.slice(),
      loadingFailed: this.telemetry.loadingFailed.slice(),
      networkRequests: this.telemetry.networkRequests.slice(),
    };
  }

  setDialogBehavior({ accept = true, promptText = '' } = {}) {
    this.dialogAccept = Boolean(accept);
    this.dialogPromptText = String(promptText || '');
  }

  getDialogs() {
    return this.dialogs.slice();
  }

  clearDialogs() {
    this.dialogs.length = 0;
  }

  async launch() {
    this.userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'karbaar-e2e-'));
    const args = [
      '--headless=new',
      ...(process.env.KARBAAR_TEST_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
      '--remote-debugging-port=0',
      `--user-data-dir=${this.userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--no-proxy-server',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-sync',
      '--metrics-recording-only',
      '--mute-audio',
      '--window-size=1440,900',
      'about:blank',
    ];

    this.proc = spawn(this.browserPath, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const exitCleanup = () => {
      try {
        if (this.proc && !this.proc.killed) this.proc.kill('SIGKILL');
      } catch {}
      try {
        if (this.userDataDir && fs.existsSync(this.userDataDir)) {
          fs.rmSync(this.userDataDir, { recursive: true, force: true });
        }
      } catch {}
    };
    this._exitCleanup = exitCleanup;
    process.once('exit', exitCleanup);

    const browserWsUrl = await new Promise((resolve, reject) => {
      let stderrBuf = '';
      let done = false;

      const finish = (err, val) => {
        if (done) return;
        done = true;
        clearTimeout(timeout);
        clearInterval(pollTimer);
        if (err) reject(err);
        else resolve(val);
      };

      const timeout = setTimeout(() => {
        finish(new Error(`Timed out waiting for DevTools listening port. stderr:\n${stderrBuf}`));
      }, 15000);

      this.proc.stderr.on('data', (chunk) => {
        stderrBuf += chunk.toString('utf8');
        const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          finish(null, match[1]);
        }
      });

      this.proc.once('exit', (code) => {
        finish(new Error(`Browser exited prematurely with code ${code}. stderr:\n${stderrBuf}`));
      });

      // Fallback: check DevToolsActivePort file
      const activePortFile = path.join(this.userDataDir, 'DevToolsActivePort');
      const pollTimer = setInterval(() => {
        try {
          if (fs.existsSync(activePortFile)) {
            const lines = fs.readFileSync(activePortFile, 'utf8').trim().split(/\r?\n/);
            if (lines.length >= 2 && /^\d+$/.test(lines[0].trim())) {
              finish(null, `ws://127.0.0.1:${lines[0].trim()}${lines[1].trim()}`);
            }
          }
        } catch {}
      }, 100);
    });

    const parsed = new URL(browserWsUrl);
    const listUrl = `http://${parsed.hostname}:${parsed.port}/json/list`;
    let pageTarget = null;
    for (let i = 0; i < 20; i++) {
      const targets = await fetchJson(listUrl);
      pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) break;
      await sleep(100);
    }
    if (!pageTarget) {
      throw new Error('Could not find CDP page target in /json/list');
    }

    this.ws = new globalThis.WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WebSocket connect timeout')), 10000);
      this.ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      this.ws.addEventListener('error', (err) => {
        clearTimeout(timer);
        reject(new Error(`WebSocket connect error: ${err.message || 'unknown'}`));
      }, { once: true });
    });

    this.ws.addEventListener('message', (event) => {
      let msg;
      try {
        msg = JSON.parse(typeof event.data === 'string' ? event.data : event.data.toString());
      } catch {
        return;
      }
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          clearTimeout(entry.timer);
          if (msg.error) {
            entry.reject(new Error(`CDP ${entry.method} error: ${msg.error.message} (${msg.error.code})`));
          } else {
            entry.resolve(msg.result);
          }
        }
      } else if (msg.method) {
        this._handleEvent(msg.method, msg.params || {});
        this._emit(msg.method, msg.params || {});
      }
    });

    this.ws.addEventListener('close', () => {
      for (const [id, entry] of this.pending.entries()) {
        clearTimeout(entry.timer);
        entry.reject(new Error('CDP WebSocket closed'));
        this.pending.delete(id);
      }
    });

    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('DOM.enable');
    await this.send('Network.enable');
    await this.send('Log.enable');
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: SPY_INIT_SCRIPT });
    await this.setViewport(1440, 900, false);

    return this;
  }

  _handleEvent(method, params) {
    if (method === 'Page.javascriptDialogOpening') {
      this.dialogs.push({
        type: params.type,
        message: params.message,
        url: params.url,
        timestamp: Date.now(),
      });
      this.send('Page.handleJavaScriptDialog', {
        accept: this.dialogAccept,
        promptText: this.dialogPromptText,
      }).catch(() => {});
      return;
    }

    if (method === 'Runtime.consoleAPICalled') {
      const text = (params.args || [])
        .map((a) => (a.value !== undefined ? String(a.value) : a.description || a.type || ''))
        .join(' ');
      if (params.type === 'error') {
        this.telemetry.consoleErrors.push(text);
      } else if (params.type === 'warning') {
        if (/lucide|icon name was not found/i.test(text)) {
          this.telemetry.lucideWarnings.push(text);
        }
        this.telemetry.consoleWarnings.push(text);
      }
      return;
    }

    if (method === 'Runtime.exceptionThrown') {
      const details = params.exceptionDetails || {};
      const desc =
        (details.exception && (details.exception.description || details.exception.value)) ||
        details.text ||
        'Uncaught runtime exception';
      this.telemetry.pageErrors.push(String(desc));
      return;
    }

    if (method === 'Network.requestWillBeSent') {
      if (params.request && params.request.url) {
        this.telemetry.networkRequests.push({
          url: params.request.url,
          method: params.request.method,
          type: params.type || 'Other',
        });
      }
      return;
    }

    if (method === 'Network.responseReceived') {
      const resp = params.response || {};
      if (resp.status >= 400) {
        this.telemetry.failedResponses.push({
          url: resp.url,
          status: resp.status,
          statusText: resp.statusText || '',
          type: params.type || 'Other',
        });
      }
      return;
    }

    if (method === 'Network.loadingFailed') {
      if (!params.canceled) {
        this.telemetry.loadingFailed.push({
          requestId: params.requestId,
          errorText: params.errorText || 'loadingFailed',
          type: params.type || 'Other',
        });
      }
    }
  }

  async setViewport(width, height, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: mobile ? 2 : 1,
      mobile: Boolean(mobile),
    });
  }

  async waitForPageReady({ waitFonts = true, waitLibs = true, timeout = 12000 } = {}) {
    await this.waitForCondition(
      `document.readyState === 'complete'`,
      { timeout, interval: 40 }
    );
    if (waitLibs) {
      await this.waitForCondition(
        `typeof window.tailwind !== 'undefined' && typeof window.lucide !== 'undefined'`,
        { timeout: Math.min(timeout, 8000), interval: 50 }
      ).catch(() => {});
    }
    if (waitFonts) {
      await this.eval(`document.fonts ? document.fonts.ready.then(() => true) : true`).catch(() => {});
    }
    await sleep(60);
  }

  async navigate(url, opts = {}) {
    const loadPromise = new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.off('Page.loadEventFired', handler);
        resolve();
      }, opts.timeout || 15000);
      const handler = () => {
        clearTimeout(timer);
        this.off('Page.loadEventFired', handler);
        resolve();
      };
      this.on('Page.loadEventFired', handler);
    });
    const navigation = await this.send('Page.navigate', { url }); if(navigation.errorText) throw new Error('Navigation failed: '+url+' '+navigation.errorText);
    await loadPromise;
    await this.waitForPageReady(opts);
  }

  async reload(opts = {}) {
    const loadPromise = new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.off('Page.loadEventFired', handler);
        resolve();
      }, opts.timeout || 15000);
      const handler = () => {
        clearTimeout(timer);
        this.off('Page.loadEventFired', handler);
        resolve();
      };
      this.on('Page.loadEventFired', handler);
    });
    await this.send('Page.reload', { ignoreCache: Boolean(opts.ignoreCache) });
    await loadPromise;
    await this.waitForPageReady(opts);
  }

  async resetSession(url, opts = {}) {
    const curUrl = await this.eval('location.href').catch(() => 'about:blank');
    if (!curUrl || curUrl === 'about:blank' || !curUrl.startsWith(url.split('#')[0].split('?')[0].replace(/\/index\.html$/, ''))) {
      await this.navigate(url, opts);
    }
    await this.eval(`(() => { localStorage.clear(); sessionStorage.clear(); return true; })()`);
    this.clearDialogs();
    this.setDialogBehavior({ accept: true });
    if (opts.clearTelemetry !== false) {
      this.resetTelemetry();
    }
    await this.navigate(url, opts);
  }

  async eval(expression, timeoutMs = 15000) {
    const res = await this.send(
      'Runtime.evaluate',
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
      },
      timeoutMs
    );
    if (res && res.exceptionDetails) {
      const msg =
        (res.exceptionDetails.exception &&
          (res.exceptionDetails.exception.description || res.exceptionDetails.exception.value)) ||
        res.exceptionDetails.text ||
        'Evaluation exception';
      throw new Error(`Runtime.evaluate exception: ${msg}`);
    }
    return res && res.result ? res.result.value : undefined;
  }

  async evalFn(fn, ...args) {
    const serializedArgs = args.map((a) => JSON.stringify(a)).join(', ');
    return this.eval(`(${fn.toString()})(${serializedArgs})`);
  }

  async waitForCondition(fnOrExpr, { timeout = 5000, interval = 50 } = {}) {
    const deadline = Date.now() + timeout;
    let lastErr = null;
    while (Date.now() < deadline) {
      try {
        const val =
          typeof fnOrExpr === 'function'
            ? await this.evalFn(fnOrExpr)
            : await this.eval(fnOrExpr);
        if (val) return val;
      } catch (err) {
        lastErr = err;
      }
      await sleep(interval);
    }
    throw new Error(
      `waitForCondition timed out after ${timeout}ms` + (lastErr ? `: ${lastErr.message}` : '')
    );
  }

  async waitForSelector(selector, { visible = false, timeout = 5000 } = {}) {
    return this.waitForCondition(
      `(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return false;
        if (!${Boolean(visible)}) return true;
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const st = getComputedStyle(cur);
          if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
          cur = cur.parentElement;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })()`,
      { timeout, interval: 40 }
    );
  }

  async exists(selector) {
    return this.evalFn((sel) => Boolean(document.querySelector(sel)), selector);
  }

  async isVisible(selector) {
    return this.evalFn((sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const st = getComputedStyle(cur);
        if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
        cur = cur.parentElement;
      }
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }, selector);
  }

  async click(selectorOrOpts) {
    const opts = typeof selectorOrOpts === 'string' ? { selector: selectorOrOpts } : selectorOrOpts;
    const found = await this.evalFn((o) => {
      function visCheck(el) {
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const st = getComputedStyle(cur);
          if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
          cur = cur.parentElement;
        }
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      }
      let candidates = Array.from(document.querySelectorAll(o.selector));
      if (o.visibleOnly !== false) {
        candidates = candidates.filter(visCheck);
      }
      if (o.text !== undefined) {
        const needle = String(o.text).trim();
        candidates = candidates.filter((el) => {
          const txt = (el.textContent || '').trim();
          return o.exact ? txt === needle : txt.includes(needle);
        });
      }
      const el = candidates[o.index || 0];
      if (!el) return { ok: false, reason: 'Element not found: ' + JSON.stringify(o) };
      if (el.disabled) return { ok: false, reason: 'Element is disabled: ' + JSON.stringify(o) };
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      el.click();
      return { ok: true };
    }, opts);
    if (!found || !found.ok) {
      throw new Error(found ? found.reason : `Click failed for ${JSON.stringify(opts)}`);
    }
    await sleep(40);
  }

  async type(selector, text, { clear = true } = {}) {
    const res = await this.evalFn((sel, val, doClear) => {
      const el = document.querySelector(sel);
      if (!el) return { ok: false, reason: 'Input not found: ' + sel };
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      el.focus();
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const desc = Object.getOwnPropertyDescriptor(proto, 'value');
      const nextVal = doClear ? String(val) : String(el.value || '') + String(val);
      if (desc && desc.set) {
        desc.set.call(el, nextVal);
      } else {
        el.value = nextVal;
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true };
    }, selector, text, clear);
    if (!res || !res.ok) {
      throw new Error(res ? res.reason : `type() failed for ${selector}`);
    }
    await sleep(30);
  }

  async select(selector, value) {
    const res = await this.evalFn((sel, val) => {
      const el = document.querySelector(sel);
      if (!el) return { ok: false, reason: 'Select not found: ' + sel };
      el.focus();
      el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true, value: el.value };
    }, selector, value);
    if (!res || !res.ok) {
      throw new Error(res ? res.reason : `select() failed for ${selector}`);
    }
    await sleep(30);
  }

  async pressKey(key) {
    const def = KEY_DEFS[key] || { key, code: key, keyCode: 0, which: 0 };
    await this.send('Input.dispatchKeyEvent', {
      type: 'rawKeyDown',
      key: def.key,
      code: def.code,
      windowsVirtualKeyCode: def.keyCode,
      nativeVirtualKeyCode: def.keyCode,
    });
    if (def.text) {
      await this.send('Input.dispatchKeyEvent', {
        type: 'char',
        text: def.text,
      });
    }
    await this.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: def.key,
      code: def.code,
      windowsVirtualKeyCode: def.keyCode,
      nativeVirtualKeyCode: def.keyCode,
    });
    await sleep(40);
  }

  async getText(selector) {
    return this.evalFn((sel) => {
      const el = document.querySelector(sel);
      return el ? (el.textContent || '').trim() : null;
    }, selector);
  }

  async getValue(selector) {
    return this.evalFn((sel) => {
      const el = document.querySelector(sel);
      return el ? el.value : null;
    }, selector);
  }

  async getAttr(selector, attr) {
    return this.evalFn((sel, a) => {
      const el = document.querySelector(sel);
      return el ? el.getAttribute(a) : null;
    }, selector, attr);
  }

  async getBoundingRect(selector) {
    return this.evalFn((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      return el.getBoundingClientRect().toJSON();
    }, selector);
  }

  async getSpies() {
    return this.eval('window.__e2eSpies || { openCalls: [], printCalls: 0, clipboardWrites: [], downloads: [] }');
  }

  async clearSpies() {
    return this.eval('window.__e2eSpies && window.__e2eSpies.reset(); true');
  }

  async checkLayoutIntegrity(options = {}) {
    return this.evalFn((opts) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scrollWidth = document.documentElement.scrollWidth;
      const overflowX = scrollWidth > vw + 1;

      function isElementTreeShown(el) {
        if (!el) return false;
        let cur = el;
        while (cur && cur.nodeType === 1) {
          if (cur.hasAttribute('hidden')) return false;
          const st = getComputedStyle(cur);
          if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) {
            return false;
          }
          cur = cur.parentElement;
        }
        const aside = el.closest('#mobile-sidebar');
        if (aside) {
          const asideRect = aside.getBoundingClientRect();
          if (asideRect.right <= 0 || asideRect.left >= vw) return false;
        }
        return true;
      }

      function isElementActuallyVisible(el) {
        if (!isElementTreeShown(el)) return false;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        // Closed off-screen drawer (e.g. #mobile-sidebar with -translate-x-full)
        if (rect.right <= 0 || rect.left >= vw) {
          const aside = el.closest('#mobile-sidebar');
          if (aside) return false;
        }
        return true;
      }

      // 1. Broken visible images
      const brokenImages = [];
      for (const img of document.querySelectorAll('img')) {
        if (!isElementActuallyVisible(img)) continue;
        if (!img.complete || img.naturalWidth === 0) {
          brokenImages.push({
            src: img.getAttribute('src') || '',
            alt: img.getAttribute('alt') || '',
          });
        }
      }

      // 2. Unrendered Lucide icons
      // Non-<svg> [data-lucide] elements (e.g., inline <i>) often have 0x0 bounding rect
      // before Lucide replaces them, so check ancestor/self visibility without rect.width > 0.
      const unrenderedLucide = [];
      for (const icon of document.querySelectorAll('[data-lucide]')) {
        const tag = icon.tagName.toLowerCase();
        if (tag !== 'svg') {
          if (!isElementTreeShown(icon)) continue;
          const childSvg = icon.querySelector('svg');
          if (!childSvg || childSvg.getBoundingClientRect().width === 0) {
            unrenderedLucide.push(icon.getAttribute('data-lucide'));
          }
        } else {
          if (!isElementTreeShown(icon)) continue;
          const r = icon.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) {
            unrenderedLucide.push(icon.getAttribute('data-lucide'));
          }
        }
      }

      // 3. Clipping and overlap checks on visible interactive elements
      const clippedElements = [];
      const overlappingPairs = [];
      const interactive = [];

      for (const el of document.querySelectorAll('button, a, input, select, textarea, [role="button"]')) {
        if (!isElementActuallyVisible(el)) continue;
        const st = getComputedStyle(el);
        if (st.pointerEvents === 'none') continue;
        if (el.closest('#toast-container')) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 4 || r.height < 4) continue;

        const inHorizontalScroller = Boolean(
          el.closest('.overflow-x-auto, .overflow-x-scroll, table, #workspace-menubar')
        );
        const inVerticalScroller = Boolean(el.closest('.overflow-y-auto, #chat-box, #notif-dropdown'));

        // Right-edge viewport clipping check
        if (!inHorizontalScroller && (r.right > vw + 2 || r.left < -2)) {
          clippedElements.push({
            tag: el.tagName.toLowerCase(),
            id: el.id || '',
            text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40),
            rect: r.toJSON(),
          });
        }

        // Only compare non-scrolled elements on screen for overlap
        if (!inVerticalScroller && r.bottom > 0 && r.top < vh) {
          interactive.push({ el, rect: r.toJSON() });
        }
      }

      // Check sibling/non-ancestor overlaps (ignore intentional overlaps inside modal overlays vs background)
      for (let i = 0; i < interactive.length; i++) {
        const a = interactive[i];
        for (let j = i + 1; j < interactive.length; j++) {
          const b = interactive[j];
          if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
          // Ignore elements in different z-index modal/drawer/dropdown layers
          const aLayer = a.el.closest('[id^="modal-"], #mobile-sidebar, #notif-dropdown, #account-dropdown, #workspace-search-results, #google-picker-modal');
          const bLayer = b.el.closest('[id^="modal-"], #mobile-sidebar, #notif-dropdown, #account-dropdown, #workspace-search-results, #google-picker-modal');
          if (aLayer !== bLayer) continue;
          // Ignore fixed bottom dock vs main scrollable content below fold
          const aFixed = Boolean(a.el.closest('.fixed'));
          const bFixed = Boolean(b.el.closest('.fixed'));
          if (aFixed !== bFixed) continue;

          const ix = Math.max(0, Math.min(a.rect.right, b.rect.right) - Math.max(a.rect.left, b.rect.left));
          const iy = Math.max(0, Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top));
          if (ix > 4 && iy > 4) {
            overlappingPairs.push({
              a: { id: a.el.id || '', text: (a.el.textContent || '').trim().slice(0, 30), rect: a.rect },
              b: { id: b.el.id || '', text: (b.el.textContent || '').trim().slice(0, 30), rect: b.rect },
              overlapArea: Math.round(ix * iy),
            });
          }
        }
      }

      const ok =
        !overflowX &&
        brokenImages.length === 0 &&
        (opts.allowUnrenderedLucide ? true : unrenderedLucide.length === 0) &&
        clippedElements.length === 0 &&
        overlappingPairs.length === 0;

      return {
        ok,
        viewport: { width: vw, height: vh },
        scrollWidth,
        overflowX,
        brokenImages,
        unrenderedLucide,
        clippedElements,
        overlappingPairs,
      };
    }, options);
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    if (this._exitCleanup) {
      process.removeListener('exit', this._exitCleanup);
    }
    try {
      if (this.ws && this.ws.readyState === globalThis.WebSocket.OPEN) {
        await Promise.race([this.send('Browser.close').catch(() => {}), sleep(1000)]);
        this.ws.close();
      }
    } catch {}
    if (this.proc && this.proc.exitCode === null) {
      try { this.proc.kill('SIGTERM'); } catch {}
      await Promise.race([
        new Promise((resolve) => this.proc.once('exit', resolve)),
        sleep(1500),
      ]);
      if (this.proc.exitCode === null) {
        try { this.proc.kill('SIGKILL'); } catch {}
      }
    }
    if (this.userDataDir) {
      await removeDirWithRetries(this.userDataDir);
      this.userDataDir = null;
    }
  }
}

async function launchBrowser(options = {}) {
  const client = new CDPClient(options);
  await client.launch();
  return client;
}

module.exports = {
  CDPClient,
  launchBrowser,
  discoverBrowserPath,
  BROWSER_CANDIDATES,
};
