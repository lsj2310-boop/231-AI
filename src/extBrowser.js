// 231 AI — 진짜 브라우저(Brave → Chrome → Edge) 창을 앱 모양으로 띄우고 원격 조종
//
// 왜: Google·OpenAI·Cloudflare는 프로그램 안에 넣은 브라우저(Electron)의 로그인을 막는다.
//     진짜 Brave를 쓰면 로그인은 평소처럼 되고, 231 AI는 Chrome DevTools Protocol(CDP)로
//     질문 입력·첨부·전송·답변 감지를 한다. 연결은 이 PC 안(127.0.0.1)에서만 열린다.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- 브라우저 찾기 ----------
const BROWSERS = {
  edge:   { id: 'edge',   name: 'Microsoft Edge', short: 'Edge',   port: 9233 },
  chrome: { id: 'chrome', name: 'Google Chrome',  short: 'Chrome', port: 9232 },
  whale:  { id: 'whale',  name: '네이버 웨일',      short: 'Whale',  port: 9234 },
  brave:  { id: 'brave',  name: 'Brave',          short: 'Brave',  port: 9231 }
};
function browserPaths(id) {
  const e = process.env, c = [];
  if (process.platform === 'win32') {
    const bases = [e.LOCALAPPDATA, e.PROGRAMFILES, e['PROGRAMFILES(X86)'], e.ProgramW6432].filter(Boolean);
    const rel = {
      brave: ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'],
      chrome: ['Google', 'Chrome', 'Application', 'chrome.exe'],
      edge: ['Microsoft', 'Edge', 'Application', 'msedge.exe'],
      whale: ['Naver', 'Naver Whale', 'Application', 'whale.exe']
    }[id];
    for (const b of bases) c.push(path.join(b, ...rel));
  } else if (process.platform === 'darwin') {
    c.push({ brave: '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', chrome: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      edge: '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', whale: '/Applications/Whale.app/Contents/MacOS/Whale' }[id]);
  } else {
    if (e['AI231_EXE_' + id.toUpperCase()]) c.push(e['AI231_EXE_' + id.toUpperCase()]);
    c.push(...({ brave: ['/usr/bin/brave-browser', '/usr/bin/brave'], chrome: ['/usr/bin/google-chrome', '/usr/bin/chromium'],
      edge: ['/usr/bin/microsoft-edge'], whale: ['/usr/bin/naver-whale', '/usr/bin/whale'] }[id]));
  }
  return c.find(p => { try { return p && fs.existsSync(p); } catch (err) { return false; } }) || null;
}
// 설치 여부와 경로가 담긴 목록 (메뉴 순서: Edge, Chrome, Whale, Brave)
function findBrowsers() {
  return Object.values(BROWSERS).map(b => ({ ...b, path: browserPaths(b.id) }));
}

function getJSON(port, p) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: p, timeout: 2000 }, res => {
      let d = ''; res.on('data', c => d += c); res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    });
    req.on('error', reject); req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

// ---------- CDP 연결 ----------
class Cdp {
  constructor(url) { this.url = url; this.id = 0; this.wait = new Map(); this.closed = false; this.handlers = {}; }
  open() {
    return new Promise((resolve, reject) => {
      const ws = this.ws = new WebSocket(this.url, { perMessageDeflate: false, maxPayload: 256 * 1024 * 1024 });
      ws.on('open', () => resolve(this));
      ws.on('error', err => { if (!this.opened) reject(err); });
      ws.on('close', () => { this.closed = true; for (const [, w] of this.wait) w.reject(new Error('창이 닫혔어요')); this.wait.clear(); this.onclose && this.onclose(); });
      ws.on('message', m => {
        let msg; try { msg = JSON.parse(m); } catch (e) { return; }
        if (msg.id && this.wait.has(msg.id)) {
          const w = this.wait.get(msg.id); this.wait.delete(msg.id);
          msg.error ? w.reject(new Error(msg.error.message)) : w.resolve(msg.result);
        } else if (msg.method && this.handlers[msg.method]) this.handlers[msg.method](msg.params);
      });
      ws.on('open', () => { this.opened = true; });
    });
  }
  send(method, params = {}, timeout = 60000) {
    if (this.closed) return Promise.reject(new Error('창이 닫혔어요'));
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.wait.delete(id); reject(new Error(method + ' 시간 초과')); }, timeout);
      this.wait.set(id, { resolve: v => { clearTimeout(t); resolve(v); }, reject: e => { clearTimeout(t); reject(e); } });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, fn) { this.handlers[method] = fn; }
  close() { try { this.ws.close(); } catch (e) {} }
}

// 페이지 하나를 조종하는 드라이버 (automation.js가 사용)
class CdpDriver {
  constructor(cdp, targetId) { this.cdp = cdp; this.targetId = targetId; this.kind = 'cdp'; }
  get alive() { return !this.cdp.closed; }
  async init() {
    await this.cdp.send('Runtime.enable').catch(() => {});
    await this.cdp.send('Page.enable').catch(() => {});
    // 창이 뒤에 있어도 입력창 포커스가 유지되도록
    await this.cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
    await this.cdp.send('Page.setLifecycleEventsEnabled', { enabled: false }).catch(() => {});
  }
  async eval(code) {
    const r = await this.cdp.send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result ? r.result.value : undefined;
  }
  async focus() { /* 포커스 에뮬레이션으로 대체 */ }
  async insertText(text) { await this.cdp.send('Input.insertText', { text }); }
  async pressEnter() {
    const base = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 };
    await this.cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
    await this.cdp.send('Input.dispatchKeyEvent', { type: 'char', text: '\r', unmodifiedText: '\r', ...base });
    await this.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }
  async setFiles(selector, files) {
    const { root } = await this.cdp.send('DOM.getDocument', { depth: 0 });
    const { nodeId } = await this.cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    if (!nodeId) throw new Error('파일 입력란을 찾지 못했어요');
    await this.cdp.send('DOM.setFileInputFiles', { nodeId, files });
  }
  async navigate(url) { await this.cdp.send('Page.navigate', { url }); }
  async reload() { await this.cdp.send('Page.reload', {}); }
  async back() { await this.eval('history.back()'); }
  async url() { return this.eval('location.href'); }
  async isLoading() { return (await this.eval('document.readyState')) === 'loading'; }
}

// Electron 내장 창(webview)용 드라이버 — 같은 인터페이스
class ElectronDriver {
  constructor(wc) { this.wc = wc; this.kind = 'electron'; }
  get alive() { return this.wc && !this.wc.isDestroyed(); }
  eval(code) { return this.wc.executeJavaScript(code, true); }
  async focus() { this.wc.focus(); }
  async insertText(text) { this.wc.insertText(text); }
  async pressEnter() {
    this.wc.focus();
    this.wc.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    this.wc.sendInputEvent({ type: 'char', keyCode: '\r' });
    this.wc.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  }
  async setFiles(selector, files) {
    const d = this.wc.debugger; let mine = false;
    if (!d.isAttached()) { d.attach('1.3'); mine = true; }
    try {
      const { root } = await d.sendCommand('DOM.getDocument', { depth: 0 });
      const { nodeId } = await d.sendCommand('DOM.querySelector', { nodeId: root.nodeId, selector });
      if (!nodeId) throw new Error('파일 입력란을 찾지 못했어요');
      await d.sendCommand('DOM.setFileInputFiles', { nodeId, files });
    } finally { if (mine) { try { d.detach(); } catch (e) {} } }
  }
  async navigate(url) { try { await this.wc.loadURL(url); } catch (e) {} }
  async reload() { this.wc.reload(); }
  async back() { if (this.wc.navigationHistory.canGoBack()) this.wc.navigationHistory.goBack(); }
  async url() { return this.wc.getURL(); }
  async isLoading() { return this.wc.isLoading(); }
}

// ---------- 브라우저 관리 ----------
class ExtBrowser {
  constructor({ exe, name, userDataDir, port, sites, order, log }) {
    Object.assign(this, { exe, name, userDataDir, port, sites, order });
    this.log = log || (() => {});
    this.drivers = {};       // site -> CdpDriver
    this.targets = {};       // site -> targetId
    this.browser = null;     // 브라우저 전체 CDP
    this.onChange = () => {};
    this.aux = {};           // site -> 삼일이 대화용 숨은 창 드라이버
  }

  baseArgs() {
    return [
      `--remote-debugging-port=${this.port}`, '--remote-allow-origins=http://127.0.0.1',
      `--user-data-dir=${this.userDataDir}`, '--no-first-run', '--no-default-browser-check',
      '--disable-features=ChromeWhatsNewUI', '--hide-crash-restore-bubble',
      // 창을 숨겨도 답변 생성과 감시가 느려지지 않도록
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'
    ];
  }
  spawnApp(url) {
    const args = [...this.baseArgs(), `--app=${url}`];
    if (process.env.AI231_EXT_EXTRA) args.push(...process.env.AI231_EXT_EXTRA.split(' '));
    const p = spawn(this.exe, args, { detached: true, stdio: 'ignore' });
    p.on('error', () => {}); p.unref();
  }
  async alive() { try { await getJSON(this.port, '/json/version'); return true; } catch (e) { return false; } }
  async pages() { const l = await getJSON(this.port, '/json/list'); return l.filter(t => t.type === 'page'); }

  matches(site, url) {
    const s = this.sites[site];
    try {
      const u = new URL(url);
      if (u.protocol === 'file:') return u.pathname.endsWith(`/${site}.html`);
      return (s.hosts || []).some(h => u.hostname === h || u.hostname.endsWith('.' + h));
    } catch (e) { return false; }
  }

  async connectBrowser() {
    if (this.browser && !this.browser.closed) return;
    const v = await getJSON(this.port, '/json/version');
    this.browser = await new Cdp(v.webSocketDebuggerUrl).open();
    this.pid = null;
    try { const r = await this.browser.send('SystemInfo.getProcessInfo', {}, 5000); const b = (r.processInfo || []).find(p => p.type === 'browser'); this.pid = b ? b.id : null; } catch (e) {}
    await this.browser.send('Target.setDiscoverTargets', { discover: true }).catch(() => {});
    this.browser.on('Target.targetDestroyed', ({ targetId }) => {
      for (const id of this.order) if (this.targets[id] === targetId) { delete this.targets[id]; delete this.drivers[id]; this.onChange(id, 'closed'); }
    });
    this.browser.onclose = () => { this.browser = null; for (const id of this.order) { delete this.targets[id]; delete this.drivers[id]; this.onChange(id, 'closed'); } };
  }

  async attach(site, t) {
    const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
    const d = new CdpDriver(cdp, t.id);
    await d.init();
    cdp.onclose = () => { if (this.drivers[site] === d) { delete this.drivers[site]; delete this.targets[site]; this.onChange(site, 'closed'); } };
    this.drivers[site] = d; this.targets[site] = t.id;
    this.onChange(site, 'open');
    return d;
  }

  // 브라우저를 켜고 사이트마다 앱 창 하나씩 연결
  async start(urls) {
    if (!(await this.alive())) {
      this.spawnApp(urls[this.order[0]]);
      const ok = await waitUntil(() => this.alive(), 20000);
      if (!ok) throw new Error(`${this.name}를 시작하지 못했어요`);
    }
    await this.connectBrowser();
    for (const id of this.order) await this.ensure(id, urls[id]);
  }

  async ensure(site, url) {
    if (this.drivers[site] && this.drivers[site].alive) return this.drivers[site];
    this.ensuring = this.ensuring || {};
    if (this.ensuring[site]) return this.ensuring[site];     // 여러 번 눌러도 한 번만
    const job = this._ensure(site, url).finally(() => { delete this.ensuring[site]; });
    this.ensuring[site] = job;
    return job;
  }

  async _ensure(site, url) {
    // 창을 모두 닫아 브라우저가 꺼졌으면 다시 실행
    if (!(await this.alive())) {
      if (this.browser) { try { this.browser.close(); } catch (e) {} this.browser = null; }
      for (const id of this.order) { delete this.drivers[id]; delete this.targets[id]; }
      this.spawnApp(url);
      const up = await waitUntil(() => this.alive(), 25000);
      if (!up) throw new Error(`${this.name}를 다시 실행하지 못했어요`);
      await this.connectBrowser();
      let t = null;
      await waitUntil(async () => {
        const pages = await this.pages();
        t = pages.find(p => this.matches(site, p.url)) || pages.find(p => p.url && !p.url.startsWith('devtools'));
        return !!t;
      }, 8000);
      if (!t) {
        const { targetId } = await this.browser.send('Target.createTarget', { url, newWindow: true });
        await waitUntil(async () => { t = (await this.pages()).find(p => p.id === targetId); return !!t; }, 5000);
      }
      if (!t) throw new Error('창을 열지 못했어요');
      return this.attach(site, t);
    }
    await this.connectBrowser();
    const used = new Set([...Object.values(this.targets), ...Object.values(this.aux).map(d => d.targetId)]);
    let pages = await this.pages();
    let t = pages.find(p => !used.has(p.id) && this.matches(site, p.url));
    if (!t) {
      const before = new Set(pages.map(p => p.id));
      this.spawnApp(url);
      let found = null;
      await waitUntil(async () => {
        pages = await this.pages();
        found = pages.find(p => !before.has(p.id) && !used.has(p.id));
        return !!found;
      }, 7000);
      if (!found) { // 대체: CDP로 새 창 열기
        const { targetId } = await this.browser.send('Target.createTarget', { url, newWindow: true });
        await waitUntil(async () => { pages = await this.pages(); found = pages.find(p => p.id === targetId); return !!found; }, 5000);
      }
      t = found;
    }
    if (!t) throw new Error('창을 열지 못했어요');
    return this.attach(site, t);
  }

  // 삼일이 대화용: 최소화된 별도 창 (화면에 보이는 세 창과는 따로)
  async ensureAux(site, url) {
    const d = this.aux[site];
    if (d && d.alive) return d;
    if (!(await this.alive())) throw new Error(`${this.name} 창이 꺼져 있어요`);
    await this.connectBrowser();
    const { targetId } = await this.browser.send('Target.createTarget', { url: 'about:blank', newWindow: true, background: true });
    let t = null;
    await waitUntil(async () => { t = (await this.pages()).find(p => p.id === targetId); return !!t; }, 6000);
    if (!t) throw new Error('대화용 창을 열지 못했어요');
    const cdp = await new Cdp(t.webSocketDebuggerUrl).open();
    const drv = new CdpDriver(cdp, t.id);
    await drv.init();
    this.aux[site] = drv;
    cdp.onclose = () => { if (this.aux[site] === drv) delete this.aux[site]; };
    // 작업표시줄에도 안 보이게 숨김 (Windows), 안 되면 최소화
    let hidden = false;
    if (this.hideWindowByTitle) {
      try { await drv.eval("document.title = '__ai231_buddy__'"); await sleep(250); hidden = this.hideWindowByTitle('__ai231_buddy__') > 0; } catch (e) {}
    }
    if (!hidden) { try { const { windowId } = await this.browser.send('Browser.getWindowForTarget', { targetId }); await this.browser.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'minimized' } }); } catch (e) {} }
    await drv.navigate(url);
    await sleep(1200);
    return drv;
  }

  // 창 위치·크기
  async windowOf(site) {
    const tid = this.targets[site]; if (!tid || !this.browser) return null;
    try { return (await this.browser.send('Browser.getWindowForTarget', { targetId: tid })).windowId; } catch (e) { return null; }
  }
  async setBounds(site, b) {
    const w = await this.windowOf(site); if (!w) return;
    try {
      await this.browser.send('Browser.setWindowBounds', { windowId: w, bounds: { windowState: 'normal' } });
      await this.browser.send('Browser.setWindowBounds', { windowId: w, bounds: { left: Math.round(b.x), top: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) } });
    } catch (e) { this.log('bounds', e.message); }
  }
  async setState(site, state) {
    const w = await this.windowOf(site); if (!w) return;
    try { await this.browser.send('Browser.setWindowBounds', { windowId: w, bounds: { windowState: state } }); } catch (e) {}
  }
  async front(site) {
    await this.setState(site, 'normal');
    const d = this.drivers[site]; if (d) await d.cdp.send('Page.bringToFront').catch(() => {});
  }
  async clearSite(site, origins) {
    for (const origin of origins) await this.browser.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' }).catch(() => {});
  }
  async quit() { try { if (this.browser) await this.browser.send('Browser.close', {}, 3000); } catch (e) {} }
}

async function waitUntil(fn, timeout, interval = 300) {
  const end = Date.now() + timeout;
  while (Date.now() < end) { try { if (await fn()) return true; } catch (e) {} await sleep(interval); }
  return false;
}

module.exports = { ExtBrowser, ElectronDriver, CdpDriver, Cdp, findBrowsers, BROWSERS, getJSON };
