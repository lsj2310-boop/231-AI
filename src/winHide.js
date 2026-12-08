// 231 AI — 브라우저 창을 작업표시줄에서까지 완전히 숨기기/보이기 (Windows 전용)
// 최소화한 창은 작업표시줄에 남기 때문에, Windows ShowWindow(SW_HIDE)로 창 자체를 감춘다.
// 감춰도 페이지는 계속 동작한다(답변 생성·감시·알림 유지).
let api = null;
function load() {
  if (api !== null) return api;
  api = false;
  if (process.platform !== 'win32') return api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    koffi.alias('DWORD', 'uint32_t');
    const HANDLE = koffi.pointer('HANDLE', koffi.opaque());
    koffi.alias('HWND', HANDLE);
    api = {
      FindWindowExW: user32.func('HWND __stdcall FindWindowExW(HWND hWndParent, HWND hWndChildAfter, const char16_t *lpszClass, const char16_t *lpszWindow)'),
      GetWindowThreadProcessId: user32.func('DWORD __stdcall GetWindowThreadProcessId(HWND hWnd, _Out_ DWORD *lpdwProcessId)'),
      IsWindowVisible: user32.func('bool __stdcall IsWindowVisible(HWND hWnd)'),
      ShowWindow: user32.func('bool __stdcall ShowWindow(HWND hWnd, int nCmdShow)'),
      GetWindowTextW: user32.func('int __stdcall GetWindowTextW(HWND hWnd, _Out_ uint8_t *lpString, int nMaxCount)')
    };
  } catch (e) { api = false; }
  return api;
}

const SW_HIDE = 0, SW_SHOWNOACTIVATE = 4;
const available = () => !!load();

function titleOf(h) {
  const a = load(); const buf = Buffer.alloc(1024);
  const n = a.GetWindowTextW(h, buf, 512);
  return n > 0 ? buf.toString('utf16le', 0, n * 2) : '';
}

// pid(브라우저 본체 프로세스)가 가진, 화면에 보이는 브라우저 창들
function visibleWindowsOf(pid) {
  const a = load(); if (!a || !pid) return [];
  const out = []; let h = null;
  for (let i = 0; i < 4000; i++) {
    h = a.FindWindowExW(0, h, 'Chrome_WidgetWin_1', null);
    if (!h) break;
    const p = [null]; if (!a.GetWindowThreadProcessId(h, p)) continue;
    if (p[0] === pid && a.IsWindowVisible(h) && titleOf(h)) out.push(h);
  }
  return out;
}

function hideAllOf(pid) {
  const a = load(); if (!a) return [];
  const list = visibleWindowsOf(pid);
  for (const h of list) a.ShowWindow(h, SW_HIDE);
  return list;
}
function show(list) {
  const a = load(); if (!a) return;
  for (const h of list || []) { try { a.ShowWindow(h, SW_SHOWNOACTIVATE); } catch (e) {} }
}
function hideByTitle(pid, marker) {
  const a = load(); if (!a) return 0;
  let n = 0;
  for (const h of visibleWindowsOf(pid)) if (titleOf(h).includes(marker)) { a.ShowWindow(h, SW_HIDE); n++; }
  return n;
}

module.exports = { available, hideAllOf, show, hideByTitle };
