// 231 AI — 메인 프로세스
// 제작자: Lee Sang Il
const {
  app, BrowserWindow, ipcMain, session, webContents, shell, Menu, Tray,
  Notification, dialog, nativeImage, screen, clipboard, safeStorage, net
} = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { SITES, ORDER, AUTH_HOSTS } = require('./sites');
const auto = require('./automation');
const GL = require('./googleLogin');
const { ExtBrowser, ElectronDriver, findBrowsers, BROWSERS } = require('./extBrowser');
const winHide = require('./winHide');

const { spawn } = require('child_process');
const APP_NAME = '231 AI';
const ICON = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
const ICON_OFF = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon-off.ico' : 'icon-off.png');
const TEST = process.env.AI231_TEST === '1';

// 테스트용 모의 사이트
if (process.env.AI231_MOCK) {
  for (const id of ORDER) {
    const u = 'file://' + path.join(process.env.AI231_MOCK, id + '.html');
    SITES[id].home = u; SITES[id].newChat = u;
  }
}

app.setName(APP_NAME);
if (process.platform === 'win32') app.setAppUserModelId('com.leesangil.ai231');
const CHROME_MAJOR = process.versions.chrome.split('.')[0];
const UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_MAJOR}.0.0.0 Safari/537.36`;
app.userAgentFallback = UA;

if (!TEST && !app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

// ---------------- 설정 저장 ----------------
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'settings.json');
const DEFAULTS = {
  bounds: null, maximized: false,
  ratios: [1, 1, 1], focus: null,
  targets: { claude: true, chatgpt: true, gemini: true },
  newChat: false, enterToSend: true,
  buddyMode: 'minimized', notify: true, sound: true,
  zoom: { claude: 1, chatgpt: 1, gemini: 1 },
  history: [], buddyPos: null, closeToTray: false, onboarded: false,
  preferBrave: true, appWindow: true,
  browser: null, autoTile: true, sideWidth: 420,
  chatEngine: 'auto', geminiKeyEnc: '', geminiModel: 'gemini-flash-latest',
  phrases: [{ label: '번역', text: '전체 슬라이드 영어로 번역해줘. 양식 및 포멧 유지해줘. PPT 만들 때 표는 단일 표 객체로, 도형 안의 글씨는 분리하지 말고 도형 내부 텍스트로 만들어줘.  문맥에 따라 번역이 제대로 되었는지 한번 더 검증해줘. 번역 후 슬라이드별 화면에 글자 넘어가지 않도록 내용 글자 크기 등 조절해줘. 제목 부분은 가능한 건들지 말아줘.' }]
};
let settings = { ...DEFAULTS };
function loadSettings() {
  try { settings = { ...DEFAULTS, ...JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')) }; } catch (e) { settings = { ...DEFAULTS }; }
}
let saveTimer = null;
function saveSettings() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings, null, 2)); } catch (e) {} }, 300);
}

// ---------------- Brave 우선 열기 ----------------
function bravePath() {
  const c = [];
  if (process.platform === 'win32') {
    const e = process.env;
    for (const base of [e.LOCALAPPDATA, e.PROGRAMFILES, e['PROGRAMFILES(X86)'], e.ProgramW6432]) {
      if (base) c.push(path.join(base, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'));
    }
  } else if (process.platform === 'darwin') c.push('/Applications/Brave Browser.app/Contents/MacOS/Brave Browser');
  else c.push('/usr/bin/brave-browser', '/usr/bin/brave', '/snap/bin/brave');
  return c.find(p => { try { return fs.existsSync(p); } catch (e) { return false; } }) || null;
}
function edgePath() {
  if (process.platform !== 'win32') return null;
  const e = process.env;
  const c = [e['PROGRAMFILES(X86)'], e.PROGRAMFILES, e.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
  return c.find(p => { try { return fs.existsSync(p); } catch (err) { return false; } }) || null;
}
// 링크·창 열기: Brave 앱 모양 창(--app) 우선 → 없으면 Edge 앱 모양 → 그래도 없으면 기본 브라우저
function openUrl(url, forceBrave) {
  if (!/^https?:/i.test(url)) return;
  const appMode = settings.appWindow !== false;
  if (MODE === 'external' && browserInfo && ext && settings.preferBrave !== false) {   // 선택한 실행 브라우저(로그인된 창)로 열기
    try { const p = spawn(browserInfo.path, [...ext.baseArgs(), appMode ? `--app=${url}` : url], { detached: true, stdio: 'ignore' }); p.on('error', () => {}); p.unref(); return; } catch (e) {}
  }
  const browsers = [];
  if (settings.preferBrave || forceBrave) browsers.push(bravePath());
  if (appMode) browsers.push(edgePath());
  for (const b of browsers) {
    if (!b) continue;
    const args = appMode ? [`--app=${url}`, '--window-size=1280,900'] : [url];
    try { spawn(b, args, { detached: true, stdio: 'ignore' }).unref(); return; } catch (e) {}
  }
  shell.openExternal(url);
}

// ---------------- 상태 ----------------
let mainWin = null, buddyWin = null, tray = null, quitting = false;
const state = {};
for (const id of ORDER) state[id] = { wcId: null, status: 'loading', generating: false, busy: false, genStart: 0, lastDone: 0, probed: false, loginNotified: false, bcast: null, lastSig: '' };
let everyoneReadyNotified = false;
const groups = {};
let gseq = 0;

const wcOf = id => { const s = state[id]; if (!s.wcId) return null; const wc = webContents.fromId(s.wcId); return wc && !wc.isDestroyed() ? wc : null; };
const siteOfWc = wc => ORDER.find(id => state[id].wcId === wc.id);

// ---------------- 실행 브라우저 ----------------
let MODE = 'external';          // external: 진짜 브라우저 창 조종 / embedded: 프로그램 안 화면
let ext = null, extStarting = false, browserInfo = null;
const edrv = {};
function pickBrowser() {
  const list = findBrowsers();
  if (settings.browser === 'embedded') return null;
  let b = list.find(x => x.id === settings.browser && x.path);
  if (!b) b = ['brave', 'chrome', 'edge', 'whale'].map(id => list.find(x => x.id === id && x.path)).find(Boolean);
  return b || null;
}
function drvOf(id) {
  if (MODE === 'external') { const d = ext && ext.drivers[id]; return d && d.alive ? d : null; }
  const wc = wcOf(id); if (!wc) return null;
  if (!edrv[id] || edrv[id].wc !== wc) edrv[id] = new ElectronDriver(wc);
  return edrv[id];
}
const siteUrls = () => Object.fromEntries(ORDER.map(id => [id, SITES[id].home]));

async function startExternal() {
  if (extStarting) return;
  extStarting = true;
  try {
    const b = browserInfo;
    const udd = path.join(app.getPath('userData'), 'browser-' + b.id);
    ext = new ExtBrowser({ exe: b.path, name: b.short, userDataDir: udd, port: b.port, sites: SITES, order: ORDER, log: (...a) => TEST && console.log('[ext]', ...a) });
    if (winHide.available()) ext.hideWindowByTitle = marker => winHide.hideByTitle(ext.pid, marker);
    ext.onChange = (site, ev) => {
      if (ev === 'closed') { state[site].generating = false; setStatus(site, 'closed'); }
      else { state[site].probed = false; state[site].loadedAt = Date.now(); retileSoon(); }
    };
    say(`${b.short} 창 3개를 여는 중이야… 처음이면 각 창에서 한 번씩 로그인해 줘 🔑`, { kind: 'info' });
    await ext.start(siteUrls());
    retileSoon(600);
  } catch (e) {
    say(`${browserInfo.short}를 여는 데 실패했어 😢 (${friendlyErr(e)}) 메뉴에서 다른 브라우저를 골라 줄래?`, { kind: 'error' });
  } finally { extStarting = false; }
}

// 231 AI 창(세로 막대) 옆 공간에 세 창을 나란히 배치
let retileTimer = null;
function retileSoon(ms = 250) { clearTimeout(retileTimer); retileTimer = setTimeout(retile, ms); }
async function retile(force) {
  if (MODE !== 'external' || !ext || !mainWin || mainWin.isDestroyed()) return;
  if (!settings.autoTile && !force) return;
  if (mainWin.isMinimized()) return;
  const bar = mainWin.getBounds();
  const wa = screen.getDisplayMatching(bar).workArea;
  const barOnRight = bar.x + bar.width / 2 > wa.x + wa.width / 2;
  const area = barOnRight
    ? { x: wa.x, y: wa.y, width: Math.max(300, bar.x - wa.x), height: wa.height }
    : { x: bar.x + bar.width, y: wa.y, width: Math.max(300, wa.x + wa.width - bar.x - bar.width), height: wa.height };
  const pad = process.platform === 'win32' ? 7 : 0;   // 윈도우 창의 보이지 않는 테두리 보정
  const fit = r => ({ x: r.x - pad, y: r.y, width: r.width + pad * 2, height: r.height + pad });
  const ids = ORDER.filter(id => ext.drivers[id]);
  if (settings.focus && ext.drivers[settings.focus]) {
    for (const id of ids) if (id !== settings.focus) await ext.setState(id, 'minimized');
    await ext.setBounds(settings.focus, fit(area));
    await ext.front(settings.focus);
    return;
  }
  const ratios = ORDER.map((id, i) => settings.ratios[i] || 1);
  const sum = ORDER.reduce((a, id, i) => a + (ext.drivers[id] ? ratios[i] : 0), 0) || 1;
  let x = area.x;
  for (const [i, id] of ORDER.entries()) {
    if (!ext.drivers[id]) continue;
    const w = Math.round(area.width * ratios[i] / sum);
    await ext.setBounds(id, fit({ x, y: area.y, width: w, height: area.height }));
    x += w;
  }
}

async function switchBrowser(id) {
  const wasEmbedded = MODE === 'embedded';
  settings.browser = id; saveSettings();
  if (id === 'embedded' || wasEmbedded) {   // 화면 구성이 달라 다시 시작
    if (ext) await ext.quit();
    setTimeout(() => { app.relaunch(); app.exit(0); }, 300);
    return;
  }
  const b = findBrowsers().find(x => x.id === id);
  if (!b || !b.path) { say(`${b ? b.short : id}가 이 PC에 설치되어 있지 않아.`, { kind: 'error' }); return; }
  if (ext) { await ext.quit(); ext = null; }
  browserInfo = b;
  for (const s of ORDER) setStatus(s, 'loading');
  emit('browser', { current: id, list: findBrowsers() });
  startExternal();
}

function emit(ch, data) {
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send(ch, data);
  if (buddyWin && !buddyWin.isDestroyed()) buddyWin.webContents.send(ch, data);
}

// ---------------- 친구(마스코트)의 말 ----------------
const log = [];
function friendlyErr(e) {
  const m = (e && e.message) || String(e);
  if (/ECONNREFUSED|ECONNRESET|socket hang up|timeout/i.test(m)) return `${browserInfo ? browserInfo.short : '브라우저'}와 연결이 끊겼어요. 잠시 뒤 다시 눌러 주세요.`;
  return m;
}
let lastSay = { text: '', ts: 0 };
function say(text, opt = {}) {
  if (text === lastSay.text && Date.now() - lastSay.ts < 8000) return;   // 같은 말 반복 방지
  lastSay = { text, ts: Date.now() };
  const msg = { text, kind: opt.kind || 'info', site: opt.site || null, ts: Date.now() };
  log.push(msg); if (log.length > 200) log.shift();
  emit('mascot', msg);
  const important = ['done', 'alldone', 'error', 'login'].includes(msg.kind);
  const mainFocused = mainWin && !mainWin.isDestroyed() && mainWin.isVisible() && !mainWin.isMinimized() && mainWin.isFocused();
  const buddyShown = buddyWin && !buddyWin.isDestroyed() && buddyWin.isVisible();
  if (important && settings.notify && !mainFocused && !buddyShown && Notification.isSupported()) {
    const n = new Notification({ title: '231 AI · 삼일이', body: text, icon: ICON, silent: true });
    n.on('click', showMain);
    n.show();
  }
  if (important && buddyWin && !mainFocused) bounceBuddy();
}

function sitesReadyCheck() {
  if (everyoneReadyNotified) return;
  if (ORDER.every(id => ['ready', 'done', 'answering'].includes(state[id].status))) {
    everyoneReadyNotified = true;
    say('세 친구 모두 준비 완료! 아래 질문창에 쓰면 Claude·ChatGPT·Gemini에게 한 번에 물어봐 줄게 🐾', { kind: 'ready' });
  }
}

// ---------------- 상태 감시 ----------------
async function pollSite(id) {
  const st = state[id];
  const wc = drvOf(id);
  if (!wc) { if (MODE === 'external' && !extStarting && ext && st.status !== 'closed') setStatus(id, 'closed'); return; }
  let p;
  let loading = false; try { loading = await wc.isLoading(); } catch (e) {}
  if (loading && !st.probed) { setStatus(id, 'loading'); return; }
  try { p = await auto.run(wc, 'probe', SITES[id]); } catch (e) { return; }
  st.probed = true;
  const now = Date.now();
  if (p.generating && !st.generating) {
    st.generating = true; st.genStart = now;
  } else if (!p.generating && st.generating) {
    st.generating = false; st.lastDone = now;
    const sec = Math.max(1, Math.round((now - st.genStart) / 1000));
    const g = st.bcast && groups[st.bcast];
    say(`${SITES[id].animalFull}가 답변을 다 했어! (${sec}초) 👀`, { kind: 'done', site: id });
    if (g) {
      g.done.add(id);
      st.bcast = null;
      if (g.ok.length > 1 && g.ok.every(s => g.done.has(s))) {
        const total = Math.round((now - g.started) / 1000);
        say(`${g.ok.length}곳 모두 답변 끝! (${total}초) 나란히 비교해 봐 ✨`, { kind: 'alldone' });
      }
    }
  }
  let status;
  if (st.busy) status = 'sending';
  else if (p.generating) status = 'answering';
  else if (p.editor) status = (now - st.lastDone < 20000) ? 'done' : 'ready';
  else status = p.loginHint ? 'login' : (loading ? 'loading' : 'login');
  setStatus(id, status, p);

  if (status === 'login' && !st.loginNotified && now - (st.loadedAt || 0) > 4000) {
    st.loginNotified = true;
    say(`${SITES[id].animalFull}가 로그인을 기다리고 있어. ${SITES[id].name} 창에서 로그인해 줘 🔑`, { kind: 'login', site: id });
  }
  if (status === 'ready' || status === 'done') st.loginNotified = false;
  sitesReadyCheck();
}

function setStatus(id, status, p) {
  const st = state[id];
  const sig = status + (p ? '|' + p.url : '');
  st.status = status;
  if (sig === st.lastSig) return;
  st.lastSig = sig;
  emit('site-state', { site: id, status, url: p && p.url, genStart: st.genStart });
}

setInterval(() => { for (const id of ORDER) pollSite(id); }, 1200);

// ---------------- 동시 질문 ----------------
async function broadcast({ text = '', files = [], targets = [], newChat = false }) {
  const list = ORDER.filter(id => targets.includes(id));
  if (!list.length) return { results: {} };
  const fileObjs = files.map(p => { let size = 0; try { size = fs.statSync(p).size; } catch (e) {} return { path: p, name: path.basename(p), size }; });
  const gid = ++gseq;
  const g = groups[gid] = { started: Date.now(), ok: [], done: new Set() };
  const names = list.map(id => SITES[id].name).join(' · ');
  const extra = fileObjs.length ? ` (첨부 ${fileObjs.length}개)` : '';
  say(`질문 배달 출발! ${names}${extra} 🐾`, { kind: 'sending' });
  const results = {};
  await Promise.all(list.map(async id => {
    const st = state[id];
    let wc = drvOf(id);
    if (!wc && MODE === 'external' && ext) { try { await ext.ensure(id, SITES[id].home); retileSoon(); await new Promise(r => setTimeout(r, 2500)); wc = drvOf(id); } catch (e) {} }
    if (!wc) { results[id] = { ok: false, error: '창이 아직 준비되지 않았어요' }; return; }
    st.busy = true; setStatus(id, 'sending');
    try {
      const r = await auto.sendToSite(wc, SITES[id], { text, files: fileObjs, newChat }, phase => emit('send-phase', { site: id, phase }));
      results[id] = r; g.ok.push(id); st.bcast = gid;
    } catch (err) {
      results[id] = { ok: false, error: err.message };
      say(`${SITES[id].animalFull}한테는 전달을 못 했어 😢 ${friendlyErr(err)}`, { kind: 'error', site: id });
    } finally {
      st.busy = false;
      emit('send-phase', { site: id, phase: results[id].ok ? 'sent' : 'failed' });
    }
  }));
  if (TEST) console.log('RESULTS', JSON.stringify(results));
  if (g.ok.length === list.length) say(`${g.ok.length}곳 모두 질문 전달 완료! 답변이 끝나면 바로 알려줄게.`, { kind: 'sent' });
  else if (g.ok.length) say(`${g.ok.map(id => SITES[id].name).join(', ')}에는 전달했어.`, { kind: 'sent' });
  if (mainWin && !mainWin.isDestroyed() && mainWin.isFocused()) { mainWin.webContents.focus(); mainWin.webContents.send('focus-composer'); }
  return { results };
}

// ---------------- 삼일이와 대화 (친구처럼) ----------------
const PERSONA = `너는 "삼일이"야. 231 AI 프로그램에 사는 강아지 친구고, 사용자와 친구처럼 이야기해.
- 한국어 반말로 다정하고 밝게, 보통 2~5문장으로 짧게 답해. 가끔 🐶🐾 같은 이모지를 써도 좋아.
- 일상 이야기, 기분, 가벼운 궁금증, 간단한 생각 정리를 편하게 도와줘.
- 모르는 건 아는 척하지 말고 솔직하게 말해.
- 긴 문서 작업·번역·자료 분석처럼 큰 일은 짧게 방향만 말해 주고, 아래 질문창으로 세 AI에게 함께 물어보라고 권해 줘.`;
const chatHistory = [];   // { role: 'user' | 'model', text }
let chatBusy = false;

function getGeminiKey() {
  const v = settings.geminiKeyEnc; if (!v) return '';
  try {
    if (v.startsWith('plain:')) return Buffer.from(v.slice(6), 'base64').toString('utf8');
    return safeStorage.decryptString(Buffer.from(v, 'base64'));
  } catch (e) { return ''; }
}
function setGeminiKey(key) {
  key = (key || '').trim();
  if (!key) settings.geminiKeyEnc = '';
  else if (safeStorage.isEncryptionAvailable()) settings.geminiKeyEnc = safeStorage.encryptString(key).toString('base64');
  else settings.geminiKeyEnc = 'plain:' + Buffer.from(key).toString('base64');
  saveSettings();
}

function chatEngineFor() {
  const e = settings.chatEngine || 'auto';
  if (e === 'api') return { kind: 'api' };
  if (e.startsWith('win:')) return { kind: 'win', site: e.slice(4) };
  if (getGeminiKey()) return { kind: 'api' };
  if (MODE === 'external') {
    const site = ['gemini', 'chatgpt', 'claude'].find(id => ['ready', 'done', 'answering'].includes(state[id].status)) || 'gemini';
    return { kind: 'win', site };
  }
  return { kind: 'none' };
}
function engineLabel() {
  const en = chatEngineFor();
  if (en.kind === 'api') return 'Gemini API로 대화 중';
  if (en.kind === 'win') return `로그인된 ${SITES[en.site].name}로 대화 중`;
  return '설정에서 Gemini API 키를 넣으면 대화할 수 있어요';
}

async function geminiApi(key) {
  const body = {
    systemInstruction: { parts: [{ text: PERSONA }] },
    contents: chatHistory.slice(-20).map(h => ({ role: h.role, parts: [{ text: h.text }] })),
    generationConfig: { temperature: 0.9, maxOutputTokens: 800 }
  };
  const models = [settings.geminiModel || 'gemini-flash-latest', 'gemini-2.5-flash'];
  let lastErr = '';
  for (const m of [...new Set(models)]) {
    const r = await net.fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body)
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const t = (((j.candidates || [])[0] || {}).content || {}).parts;
      const text = (t || []).map(p => p.text || '').join('').trim();
      if (text) return text;
      lastErr = '빈 답변이 왔어요';
    } else {
      lastErr = (j.error && j.error.message) || `HTTP ${r.status}`;
      if (r.status === 400 || r.status === 401 || r.status === 403) break;   // 키 문제는 다른 모델로 바꿔도 같음
    }
  }
  if (/API key/i.test(lastErr)) throw new Error('Gemini API 키가 올바르지 않아요. 설정에서 다시 넣어 줘.');
  throw new Error(lastErr);
}

async function chatViaWindow(site, text) {
  if (MODE !== 'external' || !ext) throw new Error('로그인 창으로 대화하려면 실행 브라우저 방식이어야 해요');
  const drv = await ext.ensureAux(site, SITES[site].newChat);
  const prefix = chatHistory.length <= 1 ? PERSONA + '\n\n이제 대화를 시작할게. 내 말: ' : '(삼일이로서 반말로 짧게 답해줘) ';
  return auto.chatOnce(drv, SITES[site], prefix + text);
}

async function buddyChat(text) {
  text = (text || '').trim();
  if (!text) return null;
  if (chatBusy) return { error: '아직 앞 질문에 답하는 중이야. 조금만 기다려 줘!' };
  chatBusy = true;
  const me = { text, kind: 'mechat', ts: Date.now() };
  log.push(me); emit('mascot', me);
  emit('buddy-typing', true);
  chatHistory.push({ role: 'user', text });
  try {
    const en = chatEngineFor();
    let reply;
    if (en.kind === 'api') reply = await geminiApi(getGeminiKey());
    else if (en.kind === 'win') reply = await chatViaWindow(en.site, text);
    else throw new Error('대화하려면 설정 → 삼일이 대화에서 Gemini API 키를 넣어 줘 🔑');
    chatHistory.push({ role: 'model', text: reply });
    const m = { text: reply, kind: 'chat', ts: Date.now() };
    log.push(m); emit('mascot', m);
    return { ok: true };
  } catch (e) {
    chatHistory.pop();
    const m = { text: '앗, 대답을 못 했어 😢 ' + friendlyErr(e), kind: 'error', ts: Date.now() };
    log.push(m); emit('mascot', m);
    return { error: e.message };
  } finally { chatBusy = false; emit('buddy-typing', false); }
}

// ---------------- 세션(로그인 저장) ----------------
const ALLOW_PERMS = ['clipboard-read', 'clipboard-sanitized-write', 'notifications', 'media', 'fullscreen', 'pointerLock', 'window-management'];
function setupSessions() {
  for (const id of ORDER) {
    const ses = session.fromPartition(SITES[id].partition);
    ses.setUserAgent(UA, 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7');
    GL.install(ses, UA);
    ses.setPermissionRequestHandler((wc, perm, cb) => cb(ALLOW_PERMS.includes(perm)));
    ses.setPermissionCheckHandler((wc, perm) => ALLOW_PERMS.includes(perm));
  }
}

const isAuthUrl = url => {
  try { const h = new URL(url).hostname; return AUTH_HOSTS.some(a => h === a || h.endsWith('.' + a)); } catch (e) { return false; }
};

let nextPopupIsGoogle = false;
function openHandler(wc) {
  wc.setWindowOpenHandler(({ url }) => {
    if (isAuthUrl(url)) {
      const site = siteOfWc(wc) || wc.__ai231site;
      nextPopupIsGoogle = GL.isAuth(url);
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520, height: 720, autoHideMenuBar: true, icon: ICON, parent: mainWin, title: '로그인',
          webPreferences: { partition: site ? SITES[site].partition : undefined, contextIsolation: true, nodeIntegration: false }
        }
      };
    }
    openUrl(url);
    return { action: 'deny' };
  });
}

// 로그인 팝업 창도 같은 방식으로 감시
app.on('web-contents-created', (e, wc) => {
  if (wc.getType() !== 'window') return;
  const site = ORDER.find(id => wc.session === session.fromPartition(SITES[id].partition));
  if (!site) return;
  wc.__ai231site = site;
  GL.watch(wc, nextPopupIsGoogle);
  nextPopupIsGoogle = false;
  openHandler(wc);
});

function setupGuest(wc) {
  openHandler(wc);
  GL.watch(wc);
  wc.on('context-menu', (e, params) => guestMenu(wc, params));
  wc.on('before-input-event', (e, input) => handleShortcut(e, input, wc));
}

function guestMenu(wc, p) {
  const t = [];
  const site = siteOfWc(wc);
  if (p.selectionText && p.selectionText.trim()) {
    t.push({ label: '선택한 글을 질문창에 넣기 (다른 AI에게 묻기)', click: () => { emit('insert-composer', { text: p.selectionText, from: site }); } });
    t.push({ type: 'separator' });
  }
  if (p.linkURL) {
    t.push({ label: settings.preferBrave && bravePath() ? '링크를 Brave 앱 창으로 열기' : '링크를 브라우저로 열기', click: () => openUrl(p.linkURL) });
    t.push({ label: '링크 주소 복사', click: () => clipboard.writeText(p.linkURL) });
    t.push({ type: 'separator' });
  }
  if (p.mediaType === 'image') {
    t.push({ label: '이미지 복사', click: () => wc.copyImageAt(p.x, p.y) });
    t.push({ label: '이미지 저장…', click: () => wc.downloadURL(p.srcURL) });
    t.push({ type: 'separator' });
  }
  const f = p.editFlags;
  if (p.isEditable) {
    t.push({ label: '실행 취소', enabled: f.canUndo, click: () => wc.undo() });
    t.push({ label: '잘라내기', enabled: f.canCut, click: () => wc.cut() });
  }
  t.push({ label: '복사', enabled: f.canCopy, click: () => wc.copy() });
  if (p.isEditable) t.push({ label: '붙여넣기', enabled: f.canPaste, click: () => wc.paste() });
  t.push({ label: '모두 선택', click: () => wc.selectAll() });
  t.push({ type: 'separator' });
  t.push({ label: '뒤로', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() });
  t.push({ label: '새로고침', click: () => wc.reload() });
  Menu.buildFromTemplate(t).popup({ window: mainWin });
}

function zoomSite(site, delta) {
  const wc = wcOf(site); if (!wc) return;
  let z = delta === 0 ? 1 : Math.round((wc.getZoomFactor() + delta) * 10) / 10;
  z = Math.min(2, Math.max(0.5, z));
  wc.setZoomFactor(z);
  settings.zoom[site] = z; saveSettings();
  emit('zoom', { site, zoom: z });
}

function handleShortcut(e, input, wc) {
  if (input.type !== 'keyDown') return;
  const ctrl = input.control || input.meta;
  const k = input.key;
  const guestSite = wc && siteOfWc(wc);
  let cmd = null;
  if (ctrl && input.shift && ['1', '2', '3', '!', '@', '#'].includes(k)) cmd = { focus: ORDER[{ '1': 0, '2': 1, '3': 2, '!': 0, '@': 1, '#': 2 }[k]] };
  else if (ctrl && input.shift && (k === '0' || k === ')')) cmd = { focus: null };
  else if (ctrl && input.shift && (k === 'N' || k === 'n')) cmd = { action: 'newchat-all' };
  else if (input.alt && (k === 'q' || k === 'Q')) cmd = { action: 'focus-composer' };
  else if (guestSite && ctrl && (k === '=' || k === '+')) { zoomSite(guestSite, 0.1); e.preventDefault(); return; }
  else if (guestSite && ctrl && k === '-') { zoomSite(guestSite, -0.1); e.preventDefault(); return; }
  else if (guestSite && ctrl && k === '0') { zoomSite(guestSite, 0); e.preventDefault(); return; }
  else if (guestSite && (k === 'F5' || (ctrl && (k === 'r' || k === 'R')))) { wc.reload(); e.preventDefault(); return; }
  if (cmd) {
    e.preventDefault();
    if (cmd.action === 'focus-composer' && mainWin) mainWin.webContents.focus();
    emit('shortcut', cmd);
  }
}

// ---------------- 메인 창 ----------------
function createMain() {
  if (MODE === 'external') return createSidebar();
  const b = validBounds(settings.bounds);
  mainWin = new BrowserWindow({
    width: b ? b.width : 1600, height: b ? b.height : 960,
    x: b ? b.x : undefined, y: b ? b.y : undefined,
    minWidth: 980, minHeight: 620,
    title: APP_NAME, icon: ICON, show: false,
    backgroundColor: '#EDF0F4',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#EDF0F4', symbolColor: '#1B2232', height: 46 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true, contextIsolation: true, nodeIntegration: false,
      backgroundThrottling: false, spellcheck: false
    }
  });
  if (settings.maximized) mainWin.maximize();
  mainWin.loadFile(path.join(__dirname, 'ui', 'index.html'));
  mainWin.once('ready-to-show', () => { if (!TEST) mainWin.show(); });

  mainWin.webContents.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false; prefs.contextIsolation = true;
    prefs.backgroundThrottling = false;
    const ok = ORDER.some(id => params.partition === SITES[id].partition);
    if (!ok) e.preventDefault();
  });
  mainWin.webContents.on('did-attach-webview', (e, wc) => setupGuest(wc));
  mainWin.webContents.on('before-input-event', (e, input) => handleShortcut(e, input, null));
  mainWin.webContents.setWindowOpenHandler(({ url }) => { openUrl(url); return { action: 'deny' }; });

  const remember = () => {
    if (!mainWin || mainWin.isDestroyed()) return;
    settings.maximized = mainWin.isMaximized();
    if (!mainWin.isMaximized() && !mainWin.isMinimized() && validBounds(mainWin.getBounds())) settings.bounds = mainWin.getBounds();
    saveSettings();
  };
  ['resize', 'move', 'maximize', 'unmaximize'].forEach(ev => mainWin.on(ev, remember));
  ['minimize', 'restore', 'hide', 'show', 'focus', 'blur'].forEach(ev => mainWin.on(ev, updateBuddy));
  mainWin.on('close', e => {
    if (!quitting && settings.closeToTray && !TEST) {
      e.preventDefault(); mainWin.hide();
      say('창은 숨겨 둘게. 답변 오면 여기서 알려줄게! (트레이 아이콘을 눌러 다시 열어)', { kind: 'info' });
    }
  });
  mainWin.on('closed', () => { mainWin = null; if (!quitting) { quitting = true; app.quit(); } });
}

function createSidebar() {
  const wa = screen.getPrimaryDisplay().workArea;
  const W = Math.min(Math.max(360, settings.sideWidth || 420), 640);
  const sb = validBounds(settings.sideBounds) || defaultSideBounds();
  mainWin = new BrowserWindow({
    x: sb.x, y: sb.y, width: sb.width, height: sb.height,
    minWidth: 360, minHeight: 560, maximizable: false, fullscreenable: false,
    title: APP_NAME, icon: ICON, show: false, backgroundColor: '#EDF0F4',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#EDF0F4', symbolColor: '#1B2232', height: 40 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false }
  });
  mainWin.loadFile(path.join(__dirname, 'ui', 'index.html'));
  mainWin.once('ready-to-show', () => {
    mainWin.show(); ensureOnScreen(); mainWin.focus();
    settings.sideBounds = mainWin.getBounds(); saveSettings();   // 바로잡은 위치를 저장
    startExternal();
  });
  mainWin.webContents.on('before-input-event', (e, input) => handleShortcut(e, input, null));
  mainWin.webContents.setWindowOpenHandler(({ url }) => { openUrl(url); return { action: 'deny' }; });
  const remember = () => {
    if (!mainWin || mainWin.isDestroyed() || mainWin.isMinimized() || !mainWin.isVisible() || allHidden) return;
    const b = mainWin.getBounds();
    if (!validBounds(b)) return;          // 최소화 중 좌표(-32000) 등은 저장하지 않음
    settings.sideBounds = b; saveSettings(); retileSoon(400);
  };
  ['resize', 'move'].forEach(ev => mainWin.on(ev, remember));
  // 작업표시줄 아이콘: 누르면 231 AI와 브라우저 창 3개를 모두 숨기고(아이콘 회색), 다시 누르면 모두 보이기.
  // 숨겨 있는 동안에도 답변 생성·감시·알림은 계속된다.
  mainWin.on('minimize', () => hideAll(true));
  mainWin.on('restore', () => { lastRestore = Date.now(); ensureOnScreen(); hideAll(false); });
  // 231 AI가 뒤에 있을 때 작업표시줄 아이콘을 누르면 Windows는 숨기지 않고 앞으로 가져오기만 한다.
  // 그때 마우스가 작업표시줄 위에 있으면 '아이콘 클릭'으로 보고 전체 숨기기로 처리.
  mainWin.on('focus', () => {
    // 실행 직후(시작 메뉴·작업표시줄에서 실행)에는 판단하지 않음
    if (allHidden || Date.now() - appStart < 8000 || Date.now() - lastRestore < 1500 || Date.now() - lastShowMain < 1500) return;
    if (clickedOnTaskbar()) setTimeout(() => { if (mainWin && !mainWin.isDestroyed()) mainWin.minimize(); }, 30);
  });
  ['minimize', 'restore', 'hide', 'show', 'focus', 'blur'].forEach(ev => mainWin.on(ev, updateBuddy));
  mainWin.on('close', e => {
    if (!quitting && settings.closeToTray && !TEST) {
      e.preventDefault(); mainWin.hide();
      say('창은 숨겨 둘게. 답변 오면 여기서 알려줄게! (트레이 아이콘을 눌러 다시 열어)', { kind: 'info' });
    }
  });
  mainWin.on('closed', () => { mainWin = null; if (!quitting) { quitting = true; app.quit(); } });
}

let allHidden = false, lastRestore = 0, lastShowMain = 0, hiddenHandles = [];
const appStart = Date.now();

// 저장된 창 위치가 화면 안에 충분히 보일 때만 쓰기 (최소화 좌표 -32000이나 빠진 모니터 위치는 버림)
function validBounds(b) {
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return null;
  if (b.x < -10000 || b.y < -10000 || b.width < 200 || b.height < 200) return null;
  const ok = screen.getAllDisplays().some(d => {
    const wa = d.workArea;
    const w = Math.min(b.x + b.width, wa.x + wa.width) - Math.max(b.x, wa.x);
    const h = Math.min(b.y + b.height, wa.y + wa.height) - Math.max(b.y, wa.y);
    return w >= 200 && h >= 150;
  });
  return ok ? b : null;
}
function defaultSideBounds() {
  const wa = screen.getPrimaryDisplay().workArea;
  const W = Math.min(Math.max(360, settings.sideWidth || 420), 640);
  return { x: wa.x + wa.width - W, y: wa.y, width: W, height: wa.height };
}
// 창이 화면 밖에 있으면 기본 위치(주 모니터 오른쪽)로 되돌림
function ensureOnScreen() {
  if (!mainWin || mainWin.isDestroyed() || mainWin.isMinimized()) return;
  if (!validBounds(mainWin.getBounds())) {
    const b = MODE === 'external' ? defaultSideBounds() : (() => { const wa = screen.getPrimaryDisplay().workArea; return { x: wa.x + 40, y: wa.y + 30, width: Math.min(1600, wa.width - 80), height: Math.min(960, wa.height - 60) }; })();
    mainWin.setBounds(b);
  }
}
function resetWindowPosition() {
  if (!mainWin) return;
  settings.sideBounds = null; settings.bounds = null; saveSettings();
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.setBounds(MODE === 'external' ? defaultSideBounds() : (() => { const wa = screen.getPrimaryDisplay().workArea; return { x: wa.x + 40, y: wa.y + 30, width: Math.min(1600, wa.width - 80), height: Math.min(960, wa.height - 60) }; })());
  mainWin.focus(); retileSoon(300);
}
function clickedOnTaskbar() {
  const pt = screen.getCursorScreenPoint();
  const d = screen.getDisplayNearestPoint(pt);
  const wa = d.workArea, b = d.bounds;
  const inScreen = pt.x >= b.x && pt.x < b.x + b.width && pt.y >= b.y && pt.y < b.y + b.height;
  const inWork = pt.x >= wa.x && pt.x < wa.x + wa.width && pt.y >= wa.y && pt.y < wa.y + wa.height;
  return inScreen && !inWork;
}
const OVERLAY_HIDDEN = nativeImage.createFromPath(path.join(__dirname, 'assets', 'overlay-hidden.png'));
async function hideAll(hide) {
  allHidden = hide;
  try { mainWin.setIcon(nativeImage.createFromPath(hide ? ICON_OFF : ICON)); } catch (e) {}
  try { mainWin.setOverlayIcon(hide ? OVERLAY_HIDDEN : null, hide ? '231 AI 숨김 — 누르면 다시 보여요' : ''); } catch (e) {}
  if (tray) { try { tray.setImage(nativeImage.createFromPath(path.join(__dirname, 'assets', hide ? 'icon-off.png' : 'icon.png')).resize({ width: 16, height: 16 })); } catch (e) {} }
  emit('all-hidden', hide);
  if (MODE !== 'external' || !ext) return;
  if (hide) {
    // Windows: 창을 감춰 작업표시줄 아이콘까지 숨김 / 그 외: 최소화
    if (winHide.available() && ext.pid) { hiddenHandles = winHide.hideAllOf(ext.pid); if (hiddenHandles.length) return; }
    for (const id of ORDER) if (ext.drivers[id]) await ext.setState(id, 'minimized');
  } else {
    if (hiddenHandles.length) { winHide.show(hiddenHandles); hiddenHandles = []; }
    for (const id of ORDER) if (ext.drivers[id] && (!settings.focus || settings.focus === id)) await ext.setState(id, 'normal');
    retileSoon(150);
  }
}

function showMain() {
  if (!mainWin) return;
  lastShowMain = Date.now();
  setTimeout(ensureOnScreen, 50);
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show(); mainWin.focus();
}

// ---------------- 바탕화면 친구 ----------------
function createBuddy() {
  if (buddyWin && !buddyWin.isDestroyed()) return buddyWin;
  const wa = screen.getPrimaryDisplay().workArea;
  const W = 330, H = 420;
  let x = wa.x + wa.width - W - 12, y = wa.y + wa.height - H - 4;
  if (settings.buddyPos) {
    const d = screen.getDisplayNearestPoint(settings.buddyPos).workArea;
    x = Math.min(Math.max(settings.buddyPos.x, d.x - 40), d.x + d.width - W + 40);
    y = Math.min(Math.max(settings.buddyPos.y, d.y - 40), d.y + d.height - H + 20);
  }
  buddyWin = new BrowserWindow({
    width: W, height: H, x, y, frame: false, transparent: true, resizable: false,
    skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, focusable: true,
    backgroundColor: '#00000000', icon: ICON,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  buddyWin.setAlwaysOnTop(true, 'floating');
  buddyWin.setIgnoreMouseEvents(true, { forward: true });
  buddyWin.loadFile(path.join(__dirname, 'ui', 'buddy.html'));
  buddyWin.on('closed', () => { buddyWin = null; });
  return buddyWin;
}

function buddyShouldShow() {
  if (!mainWin || mainWin.isDestroyed()) return false;
  if (settings.buddyMode === 'off') return false;
  if (settings.buddyMode === 'always') return true;
  return mainWin.isMinimized() || !mainWin.isVisible();
}
function updateBuddy() {
  const show = buddyShouldShow();
  if (show) {
    const w = createBuddy();
    if (!w.isVisible()) {
      const go = () => { if (buddyWin && buddyShouldShow()) { buddyWin.showInactive(); buddyWin.webContents.send('buddy-shown', log.slice(-1)); } };
      if (w.webContents.isLoading()) w.webContents.once('did-finish-load', go); else go();
    }
  } else if (buddyWin && !buddyWin.isDestroyed() && buddyWin.isVisible()) buddyWin.hide();
}
function bounceBuddy() { if (buddyWin && !buddyWin.isDestroyed() && buddyWin.isVisible()) buddyWin.webContents.send('buddy-bounce'); }

// ---------------- 트레이 ----------------
function createTray() {
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, 'assets', 'icon.png')).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip(APP_NAME);
    const menu = Menu.buildFromTemplate([
      { label: '231 AI 열기', click: showMain },
      { label: '231 AI 창 위치 초기화', click: resetWindowPosition },
      { type: 'separator' },
      { label: '바탕화면 친구: 항상 보이기', type: 'radio', checked: settings.buddyMode === 'always', click: () => setBuddyMode('always') },
      { label: '바탕화면 친구: 최소화할 때만', type: 'radio', checked: settings.buddyMode === 'minimized', click: () => setBuddyMode('minimized') },
      { label: '바탕화면 친구: 끄기', type: 'radio', checked: settings.buddyMode === 'off', click: () => setBuddyMode('off') },
      { type: 'separator' },
      { label: '종료', click: () => { quitting = true; app.quit(); } }
    ]);
    tray.setContextMenu(menu);
    tray.on('click', () => {   // 트레이 아이콘도 누를 때마다 숨기기/보이기
      if (!mainWin) return;
      if (allHidden || mainWin.isMinimized() || !mainWin.isVisible()) showMain(); else mainWin.minimize();
    });
  } catch (e) { /* 트레이 불가 환경 */ }
}
function setBuddyMode(m) { settings.buddyMode = m; saveSettings(); updateBuddy(); emit('settings', settings); }

// ---------------- IPC ----------------
const TMP = path.join(os.tmpdir(), '231ai');
function cleanTmp() {
  try {
    fs.mkdirSync(TMP, { recursive: true });
    for (const f of fs.readdirSync(TMP)) { const p = path.join(TMP, f); if (Date.now() - fs.statSync(p).mtimeMs > 86400000) fs.rmSync(p, { force: true }); }
  } catch (e) {}
}

function setupIpc() {
  ipcMain.handle('init', () => ({
    sites: ORDER.map(id => ({ id, name: SITES[id].name, animal: SITES[id].animal, animalFull: SITES[id].animalFull, color: SITES[id].color, partition: SITES[id].partition, home: SITES[id].home })),
    settings, log, version: app.getVersion(), platform: process.platform,
    mode: MODE, browser: { current: MODE === 'embedded' ? 'embedded' : (browserInfo && browserInfo.id), list: findBrowsers() }
  }));
  ipcMain.handle('set-browser', (e, id) => switchBrowser(id));
  ipcMain.handle('buddy-chat', (e, text) => buddyChat(text));
  ipcMain.handle('chat-info', () => ({ label: engineLabel(), hasKey: !!getGeminiKey(), engine: settings.chatEngine || 'auto', mode: MODE }));
  ipcMain.handle('set-gemini-key', (e, key) => { setGeminiKey(key); emit('chat-info', { label: engineLabel(), hasKey: !!getGeminiKey() }); return !!getGeminiKey(); });
  ipcMain.handle('browsers', () => ({ current: MODE === 'embedded' ? 'embedded' : (browserInfo && browserInfo.id), list: findBrowsers() }));
  ipcMain.handle('retile', () => retile(true));
  ipcMain.handle('register-site', (e, { site, wcId }) => {
    if (!state[site]) return false;
    state[site].wcId = wcId; state[site].probed = false; state[site].loadedAt = Date.now();
    const wc = wcOf(site);
    if (wc) {
      wc.setZoomFactor(settings.zoom[site] || 1);
      wc.on('did-start-navigation', (ev, url, inPlace, isMain) => { if (isMain && !inPlace) state[site].loadedAt = Date.now(); });
    }
    return true;
  });
  ipcMain.handle('broadcast', (e, payload) => broadcast(payload));
  ipcMain.handle('settings-set', (e, patch) => {
    Object.assign(settings, patch); saveSettings();
    if ('ratios' in patch || 'focus' in patch) retileSoon(patch.focus === undefined ? 150 : 0);
    if ('chatEngine' in patch) emit('chat-info', { label: engineLabel(), hasKey: !!getGeminiKey() });
    if ('buddyMode' in patch) { updateBuddy(); if (tray) { tray.destroy(); createTray(); } }
    emit('settings', settings);
    return settings;
  });
  ipcMain.handle('pick-files', async () => {
    const r = await dialog.showOpenDialog(mainWin, { title: '세 AI에 함께 첨부할 파일 선택', properties: ['openFile', 'multiSelections'] });
    return r.canceled ? [] : r.filePaths;
  });
  ipcMain.handle('file-info', (e, paths) => paths.map(p => { try { const s = fs.statSync(p); return { path: p, name: path.basename(p), size: s.size, ok: s.isFile() }; } catch (err) { return { path: p, name: path.basename(p), size: 0, ok: false }; } }));
  ipcMain.handle('save-temp', (e, { name, data }) => {
    fs.mkdirSync(TMP, { recursive: true });
    const safe = (name || 'image.png').replace(/[\\/:*?"<>|]/g, '_');
    const p = path.join(TMP, `${Date.now()}-${safe}`);
    fs.writeFileSync(p, Buffer.from(data));
    return p;
  });
  ipcMain.handle('site-action', async (e, { site, action }) => {
    const cfg = SITES[site];
    if (MODE === 'external') {
      if (!ext) return false;
      if (action === 'open' || !ext.drivers[site]) {
        setStatus(site, 'loading');
        try { await ext.ensure(site, cfg.home); retileSoon(); await ext.front(site); }
        catch (err) { setStatus(site, 'closed'); say(`${cfg.name} 창을 다시 열지 못했어 😢 ${friendlyErr(err)}`, { kind: 'error', site }); }
        return true;
      }
      const d = ext.drivers[site];
      if (action === 'front') await ext.front(site);
      if (action === 'newchat') await d.navigate(cfg.newChat);
      if (action === 'home') await d.navigate(cfg.home);
      if (action === 'reload') await d.reload();
      if (action === 'back') await d.back();
      if (action === 'clear-data') {
        const r = await dialog.showMessageBox(mainWin, { type: 'question', buttons: ['로그아웃(데이터 삭제)', '취소'], defaultId: 1, cancelId: 1, title: '231 AI', message: `${cfg.name} 로그인 정보와 데이터를 지울까요?`, detail: '다음에 다시 로그인해야 해요.' });
        if (r.response !== 0) return false;
        await ext.clearSite(site, cfg.origins || []); await d.navigate(cfg.home);
      }
      return true;
    }
    const wc = wcOf(site);
    if (action === 'clear-data') {
      const r = await dialog.showMessageBox(mainWin, { type: 'question', buttons: ['로그아웃(데이터 삭제)', '취소'], defaultId: 1, cancelId: 1, title: '231 AI', message: `${cfg.name} 로그인 정보와 데이터를 지울까요?`, detail: '다음에 다시 로그인해야 해요.' });
      if (r.response !== 0) return false;
      await session.fromPartition(cfg.partition).clearStorageData();
      if (wc) wc.loadURL(cfg.home);
      return true;
    }
    if (!wc) return false;
    if (action === 'newchat') wc.loadURL(cfg.newChat);
    if (action === 'home') wc.loadURL(cfg.home);
    if (action === 'zoom-in') zoomSite(site, 0.1);
    if (action === 'zoom-out') zoomSite(site, -0.1);
    if (action === 'zoom-reset') zoomSite(site, 0);
    if (action === 'devtools') wc.openDevTools({ mode: 'detach' });
    if (action === 'open-brave') { const had = !!bravePath(); openUrl(wc.getURL(), true); if (!had) return 'no-brave'; }
    return true;
  });
  ipcMain.handle('show-main', () => showMain());
  ipcMain.handle('open-external', (e, url) => openUrl(url));
  ipcMain.handle('brave-info', () => ({ path: bravePath(), edge: edgePath() }));
  ipcMain.handle('copy-text', (e, text) => { clipboard.writeText(String(text || '')); return true; });

  // 바탕화면 친구 창
  ipcMain.on('buddy-mouse', (e, inside) => { if (buddyWin) buddyWin.setIgnoreMouseEvents(!inside, { forward: true }); });
  ipcMain.handle('buddy-pos', () => buddyWin ? buddyWin.getPosition() : [0, 0]);
  ipcMain.on('buddy-move', (e, { x, y }) => { if (buddyWin) { buddyWin.setPosition(Math.round(x), Math.round(y)); settings.buddyPos = { x: Math.round(x), y: Math.round(y) }; saveSettings(); } });
  ipcMain.on('buddy-focus', () => { if (buddyWin) buddyWin.focus(); });
  ipcMain.handle('buddy-menu', () => {
    Menu.buildFromTemplate([
      { label: '231 AI 열기', click: showMain },
      { label: '최소화할 때만 보이기', type: 'radio', checked: settings.buddyMode === 'minimized', click: () => setBuddyMode('minimized') },
      { label: '항상 보이기', type: 'radio', checked: settings.buddyMode === 'always', click: () => setBuddyMode('always') },
      { label: '친구 숨기기 (끄기)', click: () => setBuddyMode('off') },
      { type: 'separator' },
      { label: '231 AI 종료', click: () => { quitting = true; app.quit(); } }
    ]).popup({ window: buddyWin });
  });
}

// ---------------- 시작 ----------------
app.on('second-instance', showMain);
app.on('before-quit', e => {
  quitting = true;
  if (ext && !ext.__quitting) { ext.__quitting = true; e.preventDefault(); ext.quit().finally(() => app.quit()); }
});
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  loadSettings();
  cleanTmp();
  browserInfo = process.env.AI231_MOCK && !process.env.AI231_EXT ? null : pickBrowser();
  MODE = browserInfo ? 'external' : 'embedded';
  Menu.setApplicationMenu(null);
  setupSessions();
  setupIpc();
  createMain();
  createTray();
  // 모니터를 빼거나 배치가 바뀌면 창을 화면 안으로
  screen.on('display-removed', () => setTimeout(ensureOnScreen, 500));
  screen.on('display-metrics-changed', () => setTimeout(ensureOnScreen, 500));
  updateBuddy();
  if (TEST) require('./selftest')({ mainWin: () => mainWin, broadcast, state, settings, createBuddy, say, drvOf, ext: () => ext });
});
