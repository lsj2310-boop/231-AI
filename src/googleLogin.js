// 231 AI — Google 로그인 차단("브라우저 또는 앱이 안전하지 않을 수 있습니다") 해결
//
// 원인: Google은 앱 안에 넣은 Chromium(Electron) 창의 로그인을 막는다.
//       UA 문자열만 Chrome으로 바꿔도, 함께 보내는 Client Hints(Sec-CH-UA)·navigator.userAgentData·
//       window.chrome 같은 신호가 "Electron/임베디드"임을 드러내 차단된다.
// 해결: Google 로그인 페이지(accounts.google.com)에 있는 동안만 Firefox와 똑같은 신호를 보낸다.
//       (UA 문자열, Client Hints 헤더 제거, navigator.vendor·window.chrome·userAgentData 정리)
//       로그인이 끝나 원래 사이트로 돌아오면 다시 Chrome 신호로 되돌린다.

const { webContents } = require('electron');
const FIREFOX_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0';
const AUTH_RE = /^https?:\/\/(accounts\.google\.[a-z.]+|accounts\.youtube\.com|myaccount\.google\.com|gds\.google\.com)(:\d+)?\//i;

const PATCH = `(() => {
  const def = (o, k, v) => { try { Object.defineProperty(o, k, { get: () => v, configurable: true }); } catch (e) {} };
  def(Navigator.prototype, 'vendor', '');
  def(Navigator.prototype, 'userAgentData', undefined);
  def(Navigator.prototype, 'webdriver', false);
  def(Navigator.prototype, 'userAgent', ${JSON.stringify(FIREFOX_UA)});
  def(Navigator.prototype, 'appVersion', '5.0 (Windows)');
  def(Navigator.prototype, 'platform', 'Win32');
  def(Navigator.prototype, 'oscpu', 'Windows NT 10.0; Win64; x64');
  def(Navigator.prototype, 'productSub', '20100101');
  try { delete window.chrome; } catch (e) {}
  def(window, 'chrome', undefined);
})();`;

let chromeUA = null;
const isAuth = url => AUTH_RE.test(url || '');

function setMode(wc, on) {
  if (!wc || wc.isDestroyed()) return;
  const want = on ? FIREFOX_UA : chromeUA;
  if (want && wc.getUserAgent() !== want) wc.setUserAgent(want);
  const d = wc.debugger;
  if (on && !wc.__ai231ff) {
    wc.__ai231ff = 'pending';
    try {
      if (!d.isAttached()) d.attach('1.3');
      d.sendCommand('Emulation.setUserAgentOverride', { userAgent: FIREFOX_UA, platform: 'Win32', acceptLanguage: 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7' }).catch(() => {});
      d.sendCommand('Page.enable')
        .then(() => d.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: PATCH, runImmediately: true }))
        .then(r => { wc.__ai231ff = r.identifier; })
        .catch(() => { wc.__ai231ff = null; });
    } catch (e) { wc.__ai231ff = null; }
  } else if (!on && wc.__ai231ff) {
    const id = wc.__ai231ff; wc.__ai231ff = null;
    const done = () => { try { if (d.isAttached()) d.detach(); } catch (e) {} };
    if (id !== 'pending') d.sendCommand('Page.removeScriptToEvaluateOnNewDocument', { identifier: id }).then(done, done); else done();
  }
}

// webContents 하나(앱 안 AI 창, 로그인 팝업)를 감시
function watch(wc, startOn) {
  if (!wc || wc.__ai231watch) return;
  wc.__ai231watch = true;
  const check = url => setMode(wc, isAuth(url));
  wc.on('will-navigate', (e, url) => check((e && e.url) || url));
  wc.on('will-redirect', (e, url) => check((e && e.url) || url));
  wc.on('did-start-navigation', (e, url, inPlace, isMain) => {
    const u = (e && e.url) || url; const main = e && typeof e.isMainFrame === 'boolean' ? e.isMainFrame : isMain;
    if (main) check(u);
  });
  if (startOn) setMode(wc, true);
}

// 세션 단위: Google 로그인 요청에서 Chromium 전용 헤더 정리
function install(ses, ua) {
  chromeUA = ua;
  ses.webRequest.onBeforeSendHeaders({ urls: ['<all_urls>'] }, (d, cb) => {
    const h = d.requestHeaders;
    let wc = d.webContents;
    if (!wc && d.webContentsId) { try { wc = webContents.fromId(d.webContentsId); } catch (e) {} }
    const auth = isAuth(d.url);
    const ffPage = wc && !wc.isDestroyed() && wc.__ai231ff && d.resourceType !== 'mainFrame';
    const uaKey = Object.keys(h).find(k => k.toLowerCase() === 'user-agent') || 'User-Agent';
    if (auth || ffPage) {
      h[uaKey] = FIREFOX_UA;
      for (const k of Object.keys(h)) if (/^sec-ch-ua/i.test(k)) delete h[k];
    } else if (/Firefox\//.test(h[uaKey] || '') && chromeUA) {
      h[uaKey] = chromeUA;
    }
    cb({ requestHeaders: h });
  });
}

module.exports = { install, watch, isAuth, FIREFOX_UA };
