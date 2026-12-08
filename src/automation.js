// 231 AI — 각 AI 창에 질문/첨부/전송을 자동으로 수행하는 로직
const fs = require('fs');
const path = require('path');

// ---- 페이지 안에서 실행되는 도우미 함수들 -------------------------------
const PAGE_LIB = String.raw`
const vis = el => !!el && el.isConnected && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0) && getComputedStyle(el).visibility !== 'hidden';
const q = sels => { for (const s of sels || []) { let list; try { list = document.querySelectorAll(s); } catch (e) { continue; } for (const el of list) if (vis(el)) return el; } return null; };
const enabled = b => !!b && !b.disabled && b.getAttribute('aria-disabled') !== 'true';
const textOf = el => !el ? '' : (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') ? el.value : el.innerText;
const near = (el, depth) => { let c = el; for (let i = 0; i < depth && c && c.parentElement; i++) c = c.parentElement; return c || document.body; };
const labelOf = b => ((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('data-testid') || '') + ' ' + (b.title || '') + ' ' + (b.className && b.className.baseVal === undefined ? b.className : ''));
const editorOf = cfg => q(cfg.editor);
const findStop = (cfg, ed) => {
  const s = q(cfg.stop); if (s) return s;
  if (!ed) return null;
  for (const b of near(ed, 7).querySelectorAll('button')) { if (vis(b) && /(\bstop\b|stop-button|중지|중단|멈추)/i.test(labelOf(b))) return b; }
  return null;
};
const findSend = (cfg, ed) => {
  const s = q(cfg.send); if (s) return s;
  if (!ed) return null;
  for (const b of near(ed, 7).querySelectorAll('button')) { if (vis(b) && /(send|submit|보내기|전송|제출)/i.test(labelOf(b)) && !/(stop|중지)/i.test(labelOf(b))) return b; }
  return null;
};
const focusEditor = ed => {
  ed.focus();
  if (ed.isContentEditable) {
    const sel = getSelection(); const r = document.createRange();
    r.selectNodeContents(ed); r.collapse(false); sel.removeAllRanges(); sel.addRange(r);
  } else if (ed.setSelectionRange) { const n = ed.value.length; ed.setSelectionRange(n, n); }
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
`;

const ACTIONS = {
  probe: `(cfg) => {
    const ed = editorOf(cfg);
    const stop = findStop(cfg, ed);
    const send = findSend(cfg, ed);
    const href = location.href;
    return {
      url: href, title: document.title,
      editor: !!ed, generating: !!stop,
      sendExists: !!send, sendEnabled: send ? enabled(send) : false,
      textLen: ed ? textOf(ed).trim().length : 0,
      loginHint: /(login|log-in|signin|sign-in|\\/auth|accounts\\.google|signup)/i.test(href)
    };
  }`,
  replies: `(cfg) => {
    for (const s of cfg.reply || []) {
      let list; try { list = document.querySelectorAll(s); } catch (e) { continue; }
      if (list.length) { const last = list[list.length - 1]; return { count: list.length, last: (last.innerText || '').trim() }; }
    }
    return { count: 0, last: '' };
  }`,
  focus: `(cfg) => { const ed = editorOf(cfg); if (!ed) return false; focusEditor(ed); return true; }`,
  getText: `(cfg) => textOf(editorOf(cfg))`,
  execInsert: `(cfg, text) => {
    const ed = editorOf(cfg); if (!ed) return false;
    focusEditor(ed);
    if (ed.tagName === 'TEXTAREA') {
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
      setter.call(ed, ed.value + text); ed.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    return document.execCommand('insertText', false, text);
  }`,
  pasteText: `(cfg, text) => {
    const ed = editorOf(cfg); if (!ed) return false;
    focusEditor(ed);
    const dt = new DataTransfer(); dt.setData('text/plain', text);
    ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    return true;
  }`,
  sendState: `(cfg) => { const ed = editorOf(cfg); const s = findSend(cfg, ed); return { exists: !!s, enabled: enabled(s) }; }`,
  clickSend: `(cfg) => {
    const ed = editorOf(cfg); const s = findSend(cfg, ed);
    if (!s) return 'none';
    if (!enabled(s)) return 'disabled';
    s.click(); return 'clicked';
  }`,
  markFileInput: `(cfg) => {
    document.querySelectorAll('input[data-ai231-pick]').forEach(i => i.removeAttribute('data-ai231-pick'));
    let best = null, bestScore = -1;
    const all = Array.from(document.querySelectorAll('input[type="file"]'));
    const preferred = [];
    for (const s of cfg.fileInput || []) { try { document.querySelectorAll(s).forEach(i => preferred.push(i)); } catch (e) {} }
    for (const inp of all) {
      if (inp.disabled) continue;
      const acc = (inp.getAttribute('accept') || '').trim();
      let score = acc === '' ? 100 : Math.min(90, acc.split(',').length * 3);
      if (inp.multiple) score += 20;
      const pi = preferred.indexOf(inp); if (pi >= 0) score += 200 - pi;
      if (score > bestScore) { best = inp; bestScore = score; }
    }
    if (!best) return { found: false };
    best.setAttribute('data-ai231-pick', '1');
    return { found: true, multiple: best.multiple, accept: best.getAttribute('accept') || '' };
  }`,
  evidence: `(cfg, stems) => {
    const body = document.body ? document.body.innerText : '';
    let hits = 0;
    for (const s of stems) { if (!s) continue; let i = -1; while ((i = body.indexOf(s, i + 1)) !== -1) hits++; }
    let marks = 0;
    try { marks = document.querySelectorAll('[class*="attach" i],[class*="upload" i],[class*="file" i],[class*="thumbnail" i],[class*="preview" i],[data-testid*="file" i],[data-testid*="attach" i]').length; } catch (e) {}
    return { imgs: document.images.length, hits, marks };
  }`,
  dropFiles: `async (cfg, arg) => {
    const ed = editorOf(cfg); if (!ed) return false;
    const dt = new DataTransfer();
    for (const f of arg.files) {
      const bin = atob(f.b64); const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      dt.items.add(new File([u], f.name, { type: f.type || 'application/octet-stream', lastModified: Date.now() }));
    }
    if (arg.mode === 'paste') {
      focusEditor(ed);
      ed.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      return true;
    }
    const r = ed.getBoundingClientRect();
    const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + Math.min(r.height / 2, 20));
    const o = () => ({ dataTransfer: dt, bubbles: true, cancelable: true, composed: true, clientX: cx, clientY: cy });
    ed.dispatchEvent(new DragEvent('dragenter', o()));
    ed.dispatchEvent(new DragEvent('dragover', o()));
    await sleep(400);
    const t = document.elementFromPoint(cx, cy) || ed;
    t.dispatchEvent(new DragEvent('dragenter', o()));
    t.dispatchEvent(new DragEvent('dragover', o()));
    t.dispatchEvent(new DragEvent('drop', o()));
    return true;
  }`
};

// drv: extBrowser.js의 CdpDriver(진짜 브라우저) 또는 ElectronDriver(내장 창)
async function run(drv, action, cfg, arg) {
  if (!drv || !drv.alive) throw new Error('창이 닫혀 있어요');
  const code = `(async () => { ${PAGE_LIB}; return await (${ACTIONS[action]})(${JSON.stringify(cfg)}, ${JSON.stringify(arg === undefined ? null : arg)}); })()`;
  return drv.eval(code);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitFor(fn, timeout, interval = 400) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await fn()) return true; } catch (e) { /* 페이지 이동 중 */ }
    await sleep(interval);
  }
  return false;
}

// 키보드 포커스가 필요한 단계는 한 번에 한 창씩 처리
let focusChain = Promise.resolve();
function withFocus(fn) {
  const p = focusChain.then(fn, fn);
  focusChain = p.catch(() => {});
  return p;
}

const norm = s => (s || '').replace(/\s+/g, '');

async function typeText(wc, cfg, text) {
  const target = norm(text);
  const before = norm(await run(wc, 'getText', cfg));
  const ok = async () => {
    const now = norm(await run(wc, 'getText', cfg));
    return now.length >= before.length + Math.min(target.length, 5) && now.includes(target.slice(0, 40));
  };
  return withFocus(async () => {
    await wc.focus();
    await run(wc, 'focus', cfg);
    await sleep(60);
    await wc.insertText(text);
    await sleep(250);
    if (await ok()) return 'insertText';
    // 대체 방법 1: execCommand
    if (norm(await run(wc, 'getText', cfg)) === before) {
      await run(wc, 'execInsert', cfg, text);
      await sleep(250);
      if (await ok()) return 'execCommand';
    }
    // 대체 방법 2: 붙여넣기 이벤트
    if (norm(await run(wc, 'getText', cfg)) === before) {
      await run(wc, 'pasteText', cfg, text);
      await sleep(300);
      if (await ok()) return 'paste';
    }
    throw new Error('입력창에 글자를 넣지 못했어요');
  });
}

async function cdpSetFiles(wc, paths) {
  await wc.setFiles('input[data-ai231-pick]', paths);
}

const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp',
  '.pdf': 'application/pdf', '.txt': 'text/plain', '.md': 'text/markdown', '.csv': 'text/csv', '.json': 'application/json',
  '.html': 'text/html', '.xml': 'application/xml', '.py': 'text/x-python', '.js': 'text/javascript',
  '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.hwp': 'application/x-hwp', '.zip': 'application/zip'
};
const mimeOf = p => MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';

async function attachFiles(wc, cfg, files) {
  const stems = files.map(f => path.parse(f.name).name.slice(0, 10));
  const changed = (a, b) => a.imgs > b.imgs || a.hits > b.hits || a.marks > b.marks;
  for (const strat of cfg.attach) {
    try {
      if (strat === 'input') {
        const m = await run(wc, 'markFileInput', cfg);
        if (!m || !m.found) continue;
        const before = await run(wc, 'evidence', cfg, stems);
        if (m.multiple || files.length === 1) {
          await cdpSetFiles(wc, files.map(f => f.path));
        } else {
          for (const f of files) { await cdpSetFiles(wc, [f.path]); await sleep(900); await run(wc, 'markFileInput', cfg); }
        }
        const ok = await waitFor(async () => {
          const n = await wc.eval(`(() => { const i = document.querySelector('input[data-ai231-pick]'); return i && i.files ? i.files.length : 0; })()`);
          return n > 0 || changed(await run(wc, 'evidence', cfg, stems), before);
        }, 6000, 400);
        if (ok) return { ok: true, via: 'input' };
        continue;
      }
      const big = files.find(f => f.size > 30 * 1024 * 1024);
      if (big) continue;
      const before = await run(wc, 'evidence', cfg, stems);
      const payload = files.map(f => ({ name: f.name, type: mimeOf(f.path), b64: fs.readFileSync(f.path).toString('base64') }));
      await run(wc, 'dropFiles', cfg, { files: payload, mode: strat });
      const ok = await waitFor(async () => changed(await run(wc, 'evidence', cfg, stems), before), 6000, 400);
      if (ok) return { ok: true, via: strat };
    } catch (e) { if (process.env.AI231_TEST) console.log('attach fail', strat, e.message); }
  }
  return { ok: false };
}

async function pressEnter(wc, cfg) {
  return withFocus(async () => {
    await wc.focus();
    await run(wc, 'focus', cfg);
    await sleep(60);
    await wc.pressEnter();
  });
}

/**
 * 한 사이트에 질문 보내기
 * payload: { text, files:[{path,name,size}], newChat }
 * progress(phase, detail)
 */
async function sendToSite(wc, cfg, payload, progress) {
  const hasFiles = payload.files && payload.files.length > 0;
  if (payload.newChat) {
    progress('newchat');
    await wc.navigate(cfg.newChat);
    await sleep(1500);
  }
  progress('waiting');
  const ready = await waitFor(async () => (await run(wc, 'probe', cfg)).editor, 25000, 500);
  if (!ready) throw new Error('입력창을 찾지 못했어요 (로그인이 필요할 수 있어요)');

  let attachInfo = null;
  if (hasFiles) {
    progress('attaching');
    attachInfo = await attachFiles(wc, cfg, payload.files);
    if (!attachInfo.ok) throw new Error('첨부 파일을 넣지 못했어요');
    await sleep(1200 + 300 * payload.files.length);
  }

  if (payload.text && payload.text.trim()) {
    progress('typing');
    await typeText(wc, cfg, payload.text);
  }

  progress('uploading');
  await waitFor(async () => {
    const s = await run(wc, 'sendState', cfg);
    return s.exists ? s.enabled : true;
  }, hasFiles ? 180000 : 10000, 500);

  progress('sending');
  const before = await run(wc, 'probe', cfg);
  const r = await withFocus(() => run(wc, 'clickSend', cfg));
  if (r !== 'clicked') await pressEnter(wc, cfg);

  const sent = async () => { const p = await run(wc, 'probe', cfg); return p.generating || (p.textLen === 0 && before.textLen > 0) || p.url !== before.url; };
  let ok = await waitFor(sent, 7000, 400);
  if (!ok) {
    await pressEnter(wc, cfg);
    ok = await waitFor(sent, 5000, 400);
  }
  if (!ok) throw new Error('전송 버튼이 눌리지 않았어요');
  return { ok: true, attach: attachInfo && attachInfo.via };
}

// 숨은 창에서 한 번 묻고 답변 글을 읽어 오기 (삼일이 대화용)
async function chatOnce(drv, cfg, text, timeout = 150000) {
  await waitFor(async () => (await run(drv, 'probe', cfg)).editor, 25000, 500);
  const before = await run(drv, 'replies', cfg);
  await sendToSite(drv, cfg, { text, files: [], newChat: false }, () => {});
  let last = '', stable = 0;
  const ok = await waitFor(async () => {
    const p = await run(drv, 'probe', cfg);
    const r = await run(drv, 'replies', cfg);
    if (r.count <= before.count && r.last === before.last) return false;
    if (p.generating || !r.last) { stable = 0; return false; }
    if (r.last === last) stable++; else { stable = 0; last = r.last; }
    return stable >= 2;
  }, timeout, 700);
  if (!ok) throw new Error(last ? '답변이 너무 오래 걸려요' : '답변을 읽지 못했어요');
  return last;
}

module.exports = { run, sendToSite, sleep, waitFor, chatOnce };
