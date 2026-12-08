// 231 AI — 화면 로직
/* global Animals, ai231 */
const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

const ICONS = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  reload: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  newchat: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  max: '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  restore: '<rect x="3" y="3" width="7" height="18" rx="2"/><rect x="14" y="3" width="7" height="18" rx="2"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  clip: '<path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3.2"/>',
  minus: '<path d="M5 12h14"/>',
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  code: '<path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  down: '<path d="M7 10l5 5 5-5"/>',
  tile: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="16" rx="1.5"/><rect x="16" y="4" width="5" height="16" rx="1.5"/>',
  open: '<path d="M14 3h7v7"/><path d="M10 14L21 3"/><path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
  insert: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  brave: '<path d="M14 3h7v7"/><path d="M10 14L21 3"/><path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;
const paintIcons = (root = document) => root.querySelectorAll('i[data-icon]').forEach(i => { if (!i.innerHTML) i.innerHTML = icon(i.dataset.icon); });

const STATUS_LABEL = {
  loading: '불러오는 중', login: '로그인 필요', ready: '준비됨', sending: '보내는 중', answering: '답변 중',
  done: '답변 완료', failed: '전송 실패', closed: '창 닫힘 · 눌러서 열기'
};
const PHASE_LABEL = {
  newchat: '새 채팅 여는 중', waiting: '입력창 찾는 중', attaching: '파일 첨부 중', typing: '질문 입력 중',
  uploading: '업로드 기다리는 중', sending: '전송 중'
};

let MODE = 'embedded', BROWSER = null, SITES = [], S = {}, attachments = [], historyIdx = -1, draftBeforeHistory = '';
const panes = {}, unreadRef = { n: 0 };
const chatlog = [];

// ---------------- 시작 ----------------
(async function init() {
  const info = await ai231.invoke('init');
  SITES = info.sites; S = info.settings; MODE = info.mode; BROWSER = info.browser;
  if (MODE === 'external') {
    document.body.classList.add('ext');
    $('#extBar').hidden = false;
    $('#extBar').prepend($('#layoutSeg'));
    $('#chatlog').hidden = false;
    $('#btnNewAll2').onclick = () => newChatAll();
    $('#btnTile').onclick = () => { ai231.invoke('retile'); toast('세 창을 다시 나란히 정렬했어요'); };
  }
  renderBrowserLabel();
  $('#btnBrowser').onclick = e => browserMenu(e.currentTarget);
  $('#logo').innerHTML = Animals.puppy();
  $('#friendAvatar').insertAdjacentHTML('afterbegin', Animals.puppy());
  ['#chatlogAv', '#settingsAv', '#aboutAv', '#typingAv'].forEach(s => { $(s).innerHTML = Animals.puppy(); });
  $('#ver').textContent = 'v' + info.version;
  paintIcons();
  buildLayoutSeg();
  buildPanes();
  buildTargets();
  buildSettings();
  setupComposer();
  setupPhrases();
  renderPhraseChips();
  setupBuddyChat();
  applyLayout();
  for (const m of info.log) addLog(m, true);
  if (!info.log.length) {
    sayLocal(S.onboarded
      ? '다시 왔구나! 오늘도 세 친구한테 같이 물어보자 🐶'
      : '안녕! 나는 231 AI 알림 친구 삼일이야 🐶 Claude·ChatGPT·Gemini 창에서 각각 한 번씩만 로그인해 줘. 그다음엔 아래 질문창에 쓰면 셋에게 똑같이 물어봐 줄게!');
    if (!S.onboarded) ai231.invoke('settings-set', { onboarded: true });
  }
  setInterval(tickTimers, 1000);
})();

// ---------------- 상단 배치 버튼 ----------------
function buildLayoutSeg() {
  const seg = $('#layoutSeg');
  const all = el('button', '', `<i data-icon="restore"></i>3분할`);
  all.dataset.focus = '';
  all.title = '세 창을 나란히 (Ctrl+Shift+0)';
  seg.appendChild(all);
  SITES.forEach((s, i) => {
    const b = el('button', '', `<span class="sav">${Animals.avatar(s.id)}</span>${s.name}`);
    b.dataset.focus = s.id; b.title = `${s.name}만 크게 보기 (Ctrl+Shift+${i + 1})`;
    seg.appendChild(b);
  });
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setFocus(b.dataset.focus || null); });
  paintIcons(seg);
}

function setFocus(id) {
  S.focus = id || null;
  ai231.invoke('settings-set', { focus: S.focus });
  applyLayout();
}

function applyLayout() {
  document.querySelectorAll('#layoutSeg button').forEach(b => b.classList.toggle('on', (b.dataset.focus || null) === (S.focus || null)));
  SITES.forEach((s, i) => {
    const p = panes[s.id];
    p.root.style.flexGrow = S.ratios[i] || 1;
    p.root.classList.toggle('collapsed', !!S.focus && S.focus !== s.id);
    p.maxBtn.innerHTML = icon(S.focus === s.id ? 'restore' : 'max');
    p.maxBtn.title = S.focus === s.id ? '3분할로 돌아가기' : '이 창 크게 보기';
  });
  document.querySelectorAll('.splitter').forEach(sp => sp.classList.toggle('hidden', !!S.focus));
}

// ---------------- 세 개의 AI 창 ----------------
function buildPanes() {
  const wrap = $('#panes');
  SITES.forEach((s, i) => {
    if (i > 0) {
      const sp = el('div', 'splitter'); sp.dataset.idx = i - 1; wrap.appendChild(sp); setupSplitter(sp);
    }
    const root = el('section', 'pane'); root.dataset.site = s.id; root.style.setProperty('--c', s.color);
    root.innerHTML = `
      <div class="pane-head">
        <div class="who"><span class="av">${Animals.avatar(s.id)}</span><div><b>${s.name}</b><small>${s.animal}</small></div></div>
        <span class="pill loading" data-pill>불러오는 중</span>
        <span class="excluded" data-excl hidden>동시질문 제외</span>
        <div class="spacer"></div>
        <div class="tools">
          <button data-act="back" title="뒤로">${icon('back')}</button>
          <button data-act="reload" title="새로고침 (F5)">${icon('reload')}</button>
          <button data-act="newchat" title="새 채팅">${icon('newchat')}</button>
          <span class="sep"></span>
          <button data-act="zoom-out" title="축소 (Ctrl+-)">${icon('minus')}</button>
          <span class="zoom" data-zoom title="원래 크기로 (Ctrl+0)">100%</span>
          <button data-act="zoom-in" title="확대 (Ctrl++)">${icon('plus')}</button>
          <span class="sep"></span>
          <button data-act="max" data-max title="이 창 크게 보기">${icon('max')}</button>
          <button data-act="more" title="더 보기">${icon('more')}</button>
        </div>
      </div>
      <div class="pane-body">
        ${MODE === 'external' ? '' : `<webview src="${s.home}" partition="${s.partition}" allowpopups webpreferences="backgroundThrottling=false, spellcheck=false"></webview>`}
        <div class="pane-overlay"><span class="big">${Animals.avatar(s.id)}</span><span data-ov-text>${s.animalFull}를 데려오는 중…</span></div>
      </div>
      <div class="pane-strip" title="${s.name} 크게 보기"><span class="av">${Animals.avatar(s.id)}</span><span class="vname">${s.name}</span><span class="dot" data-dot></span></div>`;
    wrap.appendChild(root);
    const p = panes[s.id] = {
      root, wv: root.querySelector('webview'), pill: root.querySelector('[data-pill]'), excl: root.querySelector('[data-excl]'),
      zoom: root.querySelector('[data-zoom]'), maxBtn: root.querySelector('[data-max]'), dot: root.querySelector('[data-dot]'),
      overlay: root.querySelector('.pane-overlay'), ovText: root.querySelector('[data-ov-text]'),
      status: 'loading', phase: null, genStart: 0
    };
    p.zoom.textContent = Math.round((S.zoom[s.id] || 1) * 100) + '%';
    root.querySelector('.who').addEventListener('click', () => {
      if (MODE === 'external') ai231.invoke('site-action', { site: s.id, action: p.status === 'closed' ? 'open' : 'front' });
    });
    root.querySelector('.pill').addEventListener('click', () => { if (MODE === 'external' && p.status === 'closed') ai231.invoke('site-action', { site: s.id, action: 'open' }); });
    root.querySelector('.pane-strip').addEventListener('click', () => setFocus(s.id));
    root.querySelector('.tools').addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (MODE === 'external' && (a === 'back' || a === 'reload')) ai231.invoke('site-action', { site: s.id, action: a });
      else if (a === 'back') { if (p.wv.canGoBack()) p.wv.goBack(); }
      else if (a === 'reload') p.wv.reload();
      else if (a === 'max') setFocus(S.focus === s.id ? null : s.id);
      else if (a === 'more') paneMenu(s, b);
      else ai231.invoke('site-action', { site: s.id, action: a });
    });
    p.zoom.addEventListener('click', () => ai231.invoke('site-action', { site: s.id, action: 'zoom-reset' }));

    if (MODE === 'external') { p.overlay.remove(); return; }
    let registered = false;
    p.wv.addEventListener('dom-ready', () => {
      if (!registered) { registered = true; ai231.invoke('register-site', { site: s.id, wcId: p.wv.getWebContentsId() }); }
    });
    p.wv.addEventListener('did-stop-loading', () => p.overlay.classList.add('gone'));
    p.wv.addEventListener('did-fail-load', e => {
      if (!e.isMainFrame || e.errorCode === -3) return;
      p.overlay.classList.remove('gone');
      p.ovText.innerHTML = `${s.name}에 연결하지 못했어요 (${e.errorDescription || e.errorCode})<br><small>인터넷 연결을 확인해 주세요</small>`;
      if (!p.overlay.querySelector('button')) {
        const rb = el('button', '', '다시 시도'); rb.onclick = () => { p.ovText.textContent = '다시 연결하는 중…'; rb.remove(); p.wv.loadURL(s.home); };
        p.overlay.appendChild(rb);
      }
    });
    p.wv.addEventListener('focus', () => { lastFocusedSite = s.id; });
  });
}
let lastFocusedSite = null;

function setupSplitter(sp) {
  sp.addEventListener('mousedown', e => {
    e.preventDefault();
    const idx = +sp.dataset.idx;
    const a = panes[SITES[idx].id].root, b = panes[SITES[idx + 1].id].root;
    const ra = a.getBoundingClientRect().width, rb = b.getBoundingClientRect().width;
    const ga = S.ratios[idx], gb = S.ratios[idx + 1], sum = ga + gb;
    const x0 = e.clientX;
    const shield = $('#dragShield'); shield.classList.add('on'); sp.classList.add('drag');
    const move = ev => {
      let na = Math.max(260, Math.min(ra + rb - 260, ra + ev.clientX - x0));
      S.ratios[idx] = sum * na / (ra + rb); S.ratios[idx + 1] = sum - S.ratios[idx];
      a.style.flexGrow = S.ratios[idx]; b.style.flexGrow = S.ratios[idx + 1];
    };
    const up = () => {
      shield.classList.remove('on'); sp.classList.remove('drag');
      window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
      ai231.invoke('settings-set', { ratios: S.ratios });
    };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  });
  sp.addEventListener('dblclick', () => { S.ratios = [1, 1, 1]; applyLayout(); ai231.invoke('settings-set', { ratios: S.ratios }); });
}

function paneMenu(s, anchor) {
  showMenu(anchor, [
    { label: `${s.name} 처음 화면으로`, icon: 'home', fn: () => ai231.invoke('site-action', { site: s.id, action: 'home' }) },
    { label: '새 채팅', icon: 'newchat', fn: () => ai231.invoke('site-action', { site: s.id, action: 'newchat' }) },
    { label: S.targets[s.id] ? '동시 질문에서 빼기' : '동시 질문에 넣기', icon: 'check', fn: () => toggleTarget(s.id) },
    ...(MODE === 'external' ? [{ label: '이 창을 맨 앞으로', icon: 'open', fn: () => ai231.invoke('site-action', { site: s.id, action: 'front' }) }] : []),
    { label: 'Brave 앱 창으로 이 화면 열기', icon: 'brave', hide: MODE === 'external', fn: async () => { const r = await ai231.invoke('site-action', { site: s.id, action: 'open-brave' }); if (r === 'no-brave') toast('Brave를 찾지 못해 다른 브라우저로 열었어요'); } },
    '-',
    { label: '개발자 도구 (문제 확인용)', icon: 'code', hide: MODE === 'external', fn: () => ai231.invoke('site-action', { site: s.id, action: 'devtools' }) },
    { label: `${s.name} 로그아웃 (데이터 삭제)`, icon: 'logout', danger: true, fn: () => ai231.invoke('site-action', { site: s.id, action: 'clear-data' }) }
  ]);
}

function showMenu(anchor, items) {
  document.querySelectorAll('.menu').forEach(m => m.remove());
  const m = el('div', 'menu');
  for (const it of items) {
    if (it === '-') { m.appendChild(el('hr')); continue; }
    if (it.hide) continue;
    if (it.head) { m.appendChild(el('div', 'menu-head', it.head)); continue; }
    const b = el('button', (it.danger ? 'danger ' : '') + (it.checked ? 'checked' : ''), `<i data-icon="${it.icon || 'check'}"></i><span class="ml">${it.label}</span>${it.sub ? `<small>${it.sub}</small>` : ''}`);
    if (it.disabled) b.disabled = true;
    b.onclick = () => { m.remove(); it.fn && it.fn(); };
    m.appendChild(b);
  }
  document.body.appendChild(m); paintIcons(m);
  const r = anchor.getBoundingClientRect();
  m.style.top = (r.bottom + 6) + 'px';
  m.style.left = Math.min(window.innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth) + 'px';
  setTimeout(() => document.addEventListener('mousedown', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('mousedown', off); } }), 0);
  window.addEventListener('blur', () => m.remove(), { once: true });
}

// ---------------- 상태 표시 ----------------
function renderStatus(id) {
  const p = panes[id];
  let cls = p.phase ? 'sending' : p.status;
  let text = p.phase ? (PHASE_LABEL[p.phase] || '보내는 중') : (STATUS_LABEL[p.status] || p.status);
  if (!p.phase && p.status === 'answering' && p.genStart) text += ` · ${Math.max(0, Math.round((Date.now() - p.genStart) / 1000))}초`;
  p.pill.className = 'pill ' + cls;
  p.pill.textContent = text;
  p.dot.className = 'dot ' + cls;
  const anyAnswering = SITES.some(s => panes[s.id].status === 'answering' || panes[s.id].phase);
  $('#typing').classList.toggle('on', anyAnswering);
}
function tickTimers() { SITES.forEach(s => { if (panes[s.id].status === 'answering') renderStatus(s.id); }); }

ai231.on('site-state', d => {
  const p = panes[d.site]; if (!p) return;
  p.status = d.status;
  if (d.status === 'answering') p.genStart = d.genStart || Date.now();
  renderStatus(d.site);
});
ai231.on('send-phase', d => {
  const p = panes[d.site]; if (!p) return;
  p.phase = (d.phase === 'sent' || d.phase === 'failed') ? null : d.phase;
  if (d.phase === 'failed') { p.status = 'failed'; }
  renderStatus(d.site);
});
ai231.on('zoom', d => { if (panes[d.site]) panes[d.site].zoom.textContent = Math.round(d.zoom * 100) + '%'; S.zoom[d.site] = d.zoom; });
ai231.on('settings', s => { S = s; syncSettingsForm(); });
ai231.on('shortcut', c => {
  if ('focus' in c) setFocus(c.focus);
  if (c.action === 'newchat-all') newChatAll();
  if (c.action === 'focus-composer') $('#prompt').focus();
});
ai231.on('focus-composer', () => $('#prompt').focus());
ai231.on('insert-composer', d => {
  const t = $('#prompt');
  const from = SITES.find(s => s.id === d.from);
  const quote = `${from ? `[${from.name}의 답변]\n` : ''}${d.text.trim()}\n\n`;
  t.value = quote + t.value; autosize(); t.focus();
  t.setSelectionRange(t.value.length, t.value.length);
  if (from) { // 보낸 쪽은 제외하고 다른 AI에게 묻도록 제안
    SITES.forEach(s => { S.targets[s.id] = s.id !== from.id; });
    buildTargets(); ai231.invoke('settings-set', { targets: S.targets });
    toast(`${from.name} 답변을 넣었어요. 나머지 AI에게 물어볼게요`);
  }
});

function newChatAll() {
  SITES.forEach(s => ai231.invoke('site-action', { site: s.id, action: 'newchat' }));
  sayLocal('세 친구 모두 새 채팅을 열었어! 🧹');
}
$('#btnNewAll').onclick = newChatAll;

// ---------------- 친구(삼일이) ----------------
const timeStr = ts => new Date(ts).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
function sayLocal(text, kind = 'info') { addLog({ text, kind, ts: Date.now() }); }

ai231.on('mascot', m => {
  addLog(m);
  if (S.sound && ['done', 'alldone'].includes(m.kind)) chime(m.kind === 'alldone');
});

function addLog(m, silent) {
  chatlog.push(m);
  if (!['me', 'mechat'].includes(m.kind)) {
    $('#bubbleText').textContent = m.text;
    $('#bubbleTime').textContent = timeStr(m.ts);
    const b = $('#bubble'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    const av = $('#friendAvatar');
    if (!silent && ['done', 'alldone', 'ready', 'sent'].includes(m.kind)) { av.classList.remove('jump'); void av.offsetWidth; av.classList.add('jump'); }
    av.classList.toggle('sad', m.kind === 'error');
  }
  if ($('#chatlog').hidden) {
    if (!silent && !['me', 'mechat'].includes(m.kind)) { unreadRef.n++; }
  } else appendMsg(m);
  const u = $('#unread'); u.hidden = unreadRef.n === 0; u.textContent = unreadRef.n > 9 ? '9+' : unreadRef.n;
}

function appendMsg(m) {
  const list = $('#chatlogList');
  const row = el('div', 'msg ' + (m.kind || ''));
  const mine = m.kind === 'me' || m.kind === 'mechat';
  const avHtml = mine ? '' : (m.site ? Animals.avatar(m.site) : Animals.puppy());
  row.innerHTML = `${mine ? '' : `<span class="mav">${avHtml}</span>`}<div class="mb"></div><time>${timeStr(m.ts)}</time>`;
  row.querySelector('.mb').textContent = m.text;
  list.appendChild(row);
  list.scrollTop = list.scrollHeight;
}

function openChatlog(open) {
  const c = $('#chatlog');
  if (MODE === 'external') { c.hidden = false; return; }   // 세로 막대 화면에서는 항상 보임
  c.hidden = !open;
  if (open) {
    const list = $('#chatlogList'); list.innerHTML = '';
    chatlog.slice(-120).forEach(appendMsg);
    unreadRef.n = 0; $('#unread').hidden = true;
  }
}
$('#friend').onclick = () => openChatlog($('#chatlog').hidden);
$('#chatlogClose').onclick = () => openChatlog(false);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { openChatlog(false); $('#settingsModal').hidden = true; closePhrases(); } });

let actx = null;
function chime(big) {
  try {
    actx = actx || new AudioContext();
    const notes = big ? [784, 988, 1319] : [880, 1175];
    notes.forEach((f, i) => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      const t = actx.currentTime + i * 0.11;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.5);
    });
  } catch (e) {}
}

function toast(text) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = el('div', 'toast'); t.textContent = text; document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

// ---------------- 동시 질문 입력창 ----------------
function buildTargets() {
  const box = $('#targets'); box.innerHTML = '';
  SITES.forEach(s => {
    const b = el('button', 'target' + (S.targets[s.id] ? '' : ' off'), `<span class="sav">${Animals.avatar(s.id)}</span>${s.name}<span class="ck">${icon('check')}</span>`);
    b.style.setProperty('--c', s.color);
    b.title = S.targets[s.id] ? `${s.name}에도 보내요 (누르면 제외)` : `${s.name}에는 안 보내요 (누르면 포함)`;
    b.onclick = () => toggleTarget(s.id);
    box.appendChild(b);
    panes[s.id] && (panes[s.id].excl.hidden = !!S.targets[s.id]);
  });
  updateSend();
}
function toggleTarget(id) {
  S.targets[id] = !S.targets[id];
  ai231.invoke('settings-set', { targets: S.targets });
  buildTargets();
}

function targetsOn() { return SITES.filter(s => S.targets[s.id]).map(s => s.id); }

function updateSend() {
  const n = targetsOn().length;
  const has = $('#prompt').value.trim() || attachments.length;
  const lbl = n === 3 ? '3곳에 보내기' : n === 0 ? '보낼 곳을 골라 주세요' : `${SITES.filter(s => S.targets[s.id]).map(s => s.name).join('·')}에 보내기`;
  if (!sending) $('#sendLabel').textContent = lbl;
  $('#btnSend').disabled = sending || !n || !has;
  $('#hint').textContent = S.enterToSend ? 'Enter 보내기, Shift+Enter 줄바꿈' : 'Ctrl+Enter로 보내기';
}

function autosize() {
  const t = $('#prompt'); t.style.height = 'auto'; t.style.height = Math.min(190, t.scrollHeight) + 'px'; updateSend();
}

const fmtSize = n => n < 1024 ? n + 'B' : n < 1048576 ? (n / 1024).toFixed(0) + 'KB' : (n / 1048576).toFixed(1) + 'MB';
const IMG = /\.(png|jpe?g|gif|webp|bmp)$/i;
const EXT_COLOR = { pdf: '#E5534B', doc: '#2F6FDB', docx: '#2F6FDB', hwp: '#2B8FD8', xls: '#1E8E4F', xlsx: '#1E8E4F', csv: '#1E8E4F', ppt: '#E0732F', pptx: '#E0732F', txt: '#8E877D', md: '#8E877D', zip: '#9B7A3A' };
const fileUrl = p => 'file:///' + p.replace(/\\/g, '/').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');

async function addFiles(paths) {
  const infos = await ai231.invoke('file-info', paths);
  for (const f of infos) {
    if (!f.ok) continue;
    if (attachments.some(a => a.path === f.path)) continue;
    attachments.push(f);
  }
  renderAttachments();
}

function renderAttachments() {
  const row = $('#attachRow'); row.innerHTML = '';
  row.hidden = attachments.length === 0;
  attachments.forEach((f, i) => {
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    const c = el('div', 'chip');
    const th = el('span', 'thumb');
    if (IMG.test(f.name)) th.style.backgroundImage = `url("${fileUrl(f.path)}")`;
    else { th.textContent = ext.slice(0, 4).toUpperCase() || 'FILE'; th.style.background = EXT_COLOR[ext] || '#A99F8F'; }
    c.appendChild(th);
    const meta = el('span', 'meta'); meta.innerHTML = `<b></b><small>${fmtSize(f.size)}</small>`; meta.querySelector('b').textContent = f.name; meta.title = f.path;
    c.appendChild(meta);
    const rm = el('button', 'rm', '<i data-icon="x"></i>'); rm.title = '빼기';
    rm.onclick = () => { attachments.splice(i, 1); renderAttachments(); };
    c.appendChild(rm);
    row.appendChild(c);
  });
  paintIcons(row); updateSend();
}

async function filesFromTransfer(fileList) {
  const paths = [];
  for (const f of fileList) {
    let p = ai231.pathForFile(f);
    if (!p) {
      const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      const name = f.name && f.name !== 'image.png' ? f.name : `붙여넣은이미지_${new Date().toTimeString().slice(0, 8).replace(/:/g, '')}.${ext}`;
      p = await ai231.invoke('save-temp', { name, data: await f.arrayBuffer() });
    }
    paths.push(p);
  }
  if (paths.length) { await addFiles(paths); toast(`첨부 ${paths.length}개 추가 — 세 AI 모두에 똑같이 올라가요`); }
}

let sending = false;
function setupComposer() {
  const t = $('#prompt');
  $('#newChat').checked = !!S.newChat;
  $('#newChat').onchange = e => { S.newChat = e.target.checked; ai231.invoke('settings-set', { newChat: S.newChat }); };
  t.addEventListener('input', () => { autosize(); historyIdx = -1; });
  t.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter') {
      const want = S.enterToSend ? (!e.shiftKey && !e.ctrlKey) || e.ctrlKey : (e.ctrlKey || e.metaKey);
      if (want) { e.preventDefault(); doSend(); }
      return;
    }
    if (e.key === 'ArrowUp' && (t.value === '' || historyIdx >= 0) && t.selectionStart === 0 && S.history.length) {
      e.preventDefault();
      if (historyIdx < 0) draftBeforeHistory = t.value;
      historyIdx = Math.min(S.history.length - 1, historyIdx + 1);
      t.value = S.history[S.history.length - 1 - historyIdx]; autosize();
    } else if (e.key === 'ArrowDown' && historyIdx >= 0) {
      e.preventDefault();
      historyIdx--;
      t.value = historyIdx < 0 ? draftBeforeHistory : S.history[S.history.length - 1 - historyIdx]; autosize();
    }
  });
  t.addEventListener('paste', e => {
    const files = Array.from(e.clipboardData.files || []);
    if (files.length) { e.preventDefault(); filesFromTransfer(files); }
  });
  $('#btnAttach').onclick = async () => { const p = await ai231.invoke('pick-files'); if (p.length) addFiles(p); };
  $('#btnSend').onclick = doSend;

  const comp = $('#composer');
  let depth = 0;
  const hasFiles = e => Array.from(e.dataTransfer.types || []).includes('Files');
  comp.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); depth++; comp.classList.add('dragover'); });
  comp.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) comp.classList.remove('dragover'); });
  comp.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  comp.addEventListener('drop', e => { e.preventDefault(); depth = 0; comp.classList.remove('dragover'); filesFromTransfer(Array.from(e.dataTransfer.files)); });
  // 창 다른 곳에 떨어뜨려도 파일이 열리지 않도록
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => e.preventDefault());
  autosize();
  t.focus();
}

async function doSend() {
  const t = $('#prompt');
  const text = t.value.replace(/\s+$/, '');
  const targets = targetsOn();
  if (sending || !targets.length || (!text.trim() && !attachments.length)) return;
  sending = true;
  const files = attachments.map(a => a.path);
  const backup = { text: t.value, attachments: attachments.slice() };
  if (text.trim()) {
    S.history = (S.history || []).filter(h => h !== text).concat([text]).slice(-50);
    ai231.invoke('settings-set', { history: S.history });
  }
  addLog({ kind: 'me', ts: Date.now(), text: (text || '(첨부만 보내기)') + (files.length ? `\n📎 ${attachments.map(a => a.name).join(', ')}` : '') }, true);
  t.value = ''; attachments = []; renderAttachments(); autosize(); historyIdx = -1;
  $('#btnSend').classList.add('busy'); $('#sendLabel').textContent = '보내는 중…'; updateSend();
  try {
    const { results } = await ai231.invoke('broadcast', { text, files, targets, newChat: !!S.newChat });
    const failed = Object.values(results).filter(r => !r.ok).length;
    if (failed === targets.length) { t.value = backup.text; attachments = backup.attachments; renderAttachments(); autosize(); toast('전달에 실패해서 질문을 되돌려 놨어요'); }
  } catch (e) {
    t.value = backup.text; attachments = backup.attachments; renderAttachments(); autosize();
    sayLocal('앗, 보내는 중에 문제가 생겼어 😢 ' + e.message, 'error');
  } finally {
    sending = false; $('#btnSend').classList.remove('busy'); updateSend(); t.focus();
  }
}

// ---------------- 설정 ----------------
function buildSettings() {
  $('#btnSettings').onclick = () => { syncSettingsForm(); $('#settingsModal').hidden = false; };
  $('#settingsClose').onclick = () => { $('#settingsModal').hidden = true; };
  $('#settingsModal').addEventListener('mousedown', e => { if (e.target.id === 'settingsModal') $('#settingsModal').hidden = true; });
  document.querySelectorAll('#buddyMode input').forEach(r => r.onchange = () => ai231.invoke('settings-set', { buddyMode: r.value }));
  document.querySelectorAll('#sendKey input').forEach(r => r.onchange = () => { S.enterToSend = r.value === 'enter'; ai231.invoke('settings-set', { enterToSend: S.enterToSend }); updateSend(); });
  $('#setNotify').onchange = e => ai231.invoke('settings-set', { notify: e.target.checked });
  $('#setSound').onchange = e => { ai231.invoke('settings-set', { sound: e.target.checked }); if (e.target.checked) chime(false); };
  document.querySelectorAll('#chatEngineRadios input').forEach(r => r.onchange = () => { S.chatEngine = r.value; ai231.invoke('settings-set', { chatEngine: r.value }); });
  $('#saveKey').onclick = async () => {
    const ok = await ai231.invoke('set-gemini-key', $('#geminiKey').value);
    $('#geminiKey').value = ''; $('#geminiKey').placeholder = ok ? '저장된 키 있음 (바꾸려면 새 키 붙여넣기)' : 'Gemini API 키 붙여넣기';
    toast(ok ? 'Gemini API 키를 저장했어요' : 'API 키를 지웠어요');
  };
  $('#getKey').onclick = e => { e.preventDefault(); ai231.invoke('open-external', 'https://aistudio.google.com/apikey'); };
  $('#setAutoTile').onchange = e => ai231.invoke('settings-set', { autoTile: e.target.checked });
  $('#setTray').onchange = e => ai231.invoke('settings-set', { closeToTray: e.target.checked });
  $('#setBrave').onchange = e => ai231.invoke('settings-set', { preferBrave: e.target.checked });
  $('#setAppWin').onchange = e => ai231.invoke('settings-set', { appWindow: e.target.checked });
  $('#braveInfo').textContent = '';
  const acct = $('#acctRows');
  SITES.forEach(s => {
    const r = el('div', 'acct-row', `<span class="sav">${Animals.avatar(s.id)}</span><b>${s.name}</b><button>로그아웃 · 데이터 삭제</button>`);
    r.querySelector('button').onclick = () => ai231.invoke('site-action', { site: s.id, action: 'clear-data' });
    acct.appendChild(r);
  });
}
function syncSettingsForm() {
  document.querySelectorAll('#buddyMode input').forEach(r => { r.checked = r.value === S.buddyMode; });
  document.querySelectorAll('#sendKey input').forEach(r => { r.checked = (r.value === 'enter') === !!S.enterToSend; });
  $('#setNotify').checked = !!S.notify; $('#setSound').checked = !!S.sound; document.querySelectorAll('#chatEngineRadios input').forEach(r => { r.checked = r.value === (S.chatEngine || 'auto'); });
  ai231.invoke('chat-info').then(c => { $('#geminiKey').placeholder = c.hasKey ? '저장된 키 있음 (바꾸려면 새 키 붙여넣기)' : 'Gemini API 키 붙여넣기'; });
  $('#setTray').checked = !!S.closeToTray; $('#setAutoTile').checked = S.autoTile !== false; renderBrowserRadios(); $('#setBrave').checked = S.preferBrave !== false; $('#setAppWin').checked = S.appWindow !== false;
}

// ---------------- 자주 쓰는 문장 ----------------
const MAX_PHRASES = 10;
let phrAnchor = null;
function setupPhrases() {
  document.querySelectorAll('.phr-open').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const box = $('#phrases');
    if (!box.hidden && phrAnchor === b) return closePhrases();
    openPhrases(b);
  }));
  $('#phrEditBtn').onclick = () => startPhraseEdit();
  $('#phrCancel').onclick = () => { $('#phrEditor').hidden = true; renderPhraseList(); };
  $('#phrAdd').onclick = () => { if ($('#phrRows').children.length < MAX_PHRASES) { addPhraseRow({ label: '', text: '' }).querySelector('input').focus(); updateAddBtn(); } };
  $('#phrSave').onclick = savePhrases;
  document.addEventListener('mousedown', e => {
    const box = $('#phrases');
    if (!box.hidden && !box.contains(e.target) && !e.target.closest('.phr-open')) closePhrases();
  });
  window.addEventListener('blur', () => { if ($('#phrEditor').hidden) closePhrases(); });
}
function openPhrases(anchor) {
  phrAnchor = anchor;
  const box = $('#phrases');
  $('#phrEditor').hidden = true;
  renderPhraseList();
  box.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = box.offsetWidth, h = box.offsetHeight;
  const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w));
  box.style.left = left + 'px';
  if (r.top > window.innerHeight / 2) { box.style.top = ''; box.style.bottom = (window.innerHeight - r.top + 8) + 'px'; }
  else { box.style.bottom = ''; box.style.top = (r.bottom + 8) + 'px'; }
}
function closePhrases() { $('#phrases').hidden = true; phrAnchor = null; }
function phrases() { return Array.isArray(S.phrases) ? S.phrases : []; }

function renderPhraseList() {
  const list = $('#phrList'); list.hidden = false; list.innerHTML = '';
  const items = phrases();
  $('#phrCount').textContent = `${items.length}/${MAX_PHRASES}`;
  $('#phrEditBtn').textContent = items.length ? '편집' : '+ 추가';
  if (!items.length) {
    list.innerHTML = '<div class="phr-empty">아직 등록된 문장이 없어요.<br>오른쪽 위 <b>+ 추가</b>를 눌러 자주 쓰는 문장을 등록해 보세요 (최대 10개)</div>';
    return;
  }
  items.forEach(p => {
    const row = el('div', 'phr-item');
    const c = el('button', 'phr-copy', '<b></b><span></span>');
    c.querySelector('b').textContent = p.label;
    c.querySelector('span').textContent = p.text;
    c.title = p.text + '\n\n(누르면 복사돼요)';
    c.onclick = async () => {
      await ai231.invoke('copy-text', p.text);
      c.classList.add('copied'); c.querySelector('b').textContent = '✓ 복사됨';
      toast(`"${p.label}" 문장을 복사했어요 — Ctrl+V로 붙여넣기`);
      setTimeout(closePhrases, 450);
    };
    const ins = el('button', 'phr-ins', icon('insert'));
    ins.title = '질문창에 바로 넣기';
    ins.onclick = () => {
      const t = $('#prompt');
      t.value = t.value ? t.value.replace(/\s*$/, '') + '\n' + p.text : p.text;
      autosize(); closePhrases(); t.focus(); t.setSelectionRange(t.value.length, t.value.length);
    };
    row.append(c, ins);
    list.appendChild(row);
  });
}

function startPhraseEdit() {
  $('#phrList').hidden = true; $('#phrEditor').hidden = false;
  const rows = $('#phrRows'); rows.innerHTML = '';
  const items = phrases();
  (items.length ? items : [{ label: '', text: '' }]).forEach(addPhraseRow);
  updateAddBtn();
  const first = rows.querySelector('input'); if (first && !first.value) first.focus();
}
function addPhraseRow(p) {
  const r = el('div', 'phr-row');
  r.innerHTML = `<input maxlength="20" placeholder="이름 (예: 번역)"><button class="del" title="삭제">${icon('trash')}</button><textarea placeholder="눌렀을 때 복사할 문장"></textarea>`;
  r.querySelector('input').value = p.label || '';
  r.querySelector('textarea').value = p.text || '';
  r.querySelector('.del').onclick = () => { r.remove(); updateAddBtn(); };
  $('#phrRows').appendChild(r);
  $('#phrRows').scrollTop = $('#phrRows').scrollHeight;
  return r;
}
function updateAddBtn() {
  const n = $('#phrRows').children.length;
  $('#phrAdd').disabled = n >= MAX_PHRASES;
  $('#phrCount').textContent = `${n}/${MAX_PHRASES}`;
}
async function savePhrases() {
  const out = [];
  for (const r of $('#phrRows').children) {
    const label = r.querySelector('input').value.trim();
    const text = r.querySelector('textarea').value.trim();
    if (!label && !text) continue;
    if (!text) { r.querySelector('textarea').focus(); toast('문장 내용을 입력해 주세요'); return; }
    out.push({ label: label || text.slice(0, 8), text });
  }
  S.phrases = out.slice(0, MAX_PHRASES);
  await ai231.invoke('settings-set', { phrases: S.phrases });
  $('#phrEditor').hidden = true;
  renderPhraseList();
  renderPhraseChips();
  toast(`자주 쓰는 문장 ${S.phrases.length}개 저장했어요`);
}

// ---------------- 실행 브라우저 선택 ----------------
const BROWSER_ICON = { edge: 'globe', chrome: 'globe', whale: 'globe', brave: 'globe' };
function browserItems() {
  const list = (BROWSER && BROWSER.list) || [];
  const items = list.map(b => ({
    id: b.id, label: b.name, installed: !!b.path,
    checked: BROWSER && BROWSER.current === b.id
  }));
  items.push({ id: 'embedded', label: '프로그램 안 화면 (로그인 제한 있음)', installed: true, checked: BROWSER && BROWSER.current === 'embedded' });
  return items;
}
function renderBrowserLabel() {
  const cur = BROWSER && BROWSER.current;
  const b = ((BROWSER && BROWSER.list) || []).find(x => x.id === cur);
  $('#browserLabel').textContent = cur === 'embedded' ? '내장 화면' : (b ? b.short : '브라우저');
}
function chooseBrowser(id) {
  if (BROWSER && BROWSER.current === id) return;
  const it = browserItems().find(x => x.id === id);
  if (!it || !it.installed) { toast('이 PC에 설치되어 있지 않은 브라우저예요'); return; }
  const restart = id === 'embedded' || (BROWSER && BROWSER.current === 'embedded');
  toast(restart ? '화면 방식을 바꾸려고 231 AI를 다시 시작해요' : `${it.label}로 바꿔요`);
  ai231.invoke('set-browser', id);
}
function browserMenu(anchor) {
  showMenu(anchor, [
    { head: '실행 브라우저' },
    ...browserItems().map(b => ({
      label: b.label, icon: b.checked ? 'check' : 'globe', checked: b.checked, disabled: !b.installed,
      sub: b.installed ? (b.checked ? '사용 중' : '') : '설치 안 됨', fn: () => chooseBrowser(b.id)
    }))
  ]);
}
function renderBrowserRadios() {
  const box = $('#browserRadios'); if (!box) return;
  box.innerHTML = '';
  browserItems().forEach(b => {
    const l = el('label', b.installed ? '' : 'off', `<input type="radio" name="br" value="${b.id}"><span>${b.label}${b.installed ? '' : ' <small>(설치 안 됨)</small>'}</span>`);
    const r = l.querySelector('input'); r.checked = !!b.checked; r.disabled = !b.installed;
    r.onchange = () => chooseBrowser(b.id);
    box.appendChild(l);
  });
}
ai231.on('browser', b => { BROWSER = b; renderBrowserLabel(); renderBrowserRadios(); });

// ---------------- 자주 쓰는 문장: 질문창 위 바로가기 ----------------
function renderPhraseChips() {
  const box = $('#phrChips'); if (!box) return;
  box.innerHTML = '';
  for (const p of phrases()) {
    const b = el('button', 'phr-chip'); b.textContent = p.label;
    b.title = p.text + '\n\n누르면 복사 · 오른쪽 클릭하면 질문창에 넣기';
    b.onclick = async () => {
      await ai231.invoke('copy-text', p.text);
      b.classList.add('copied'); b.textContent = '✓ 복사됨';
      toast(`"${p.label}" 문장을 복사했어요 — Ctrl+V로 붙여넣기`);
      setTimeout(() => { b.classList.remove('copied'); b.textContent = p.label; }, 1200);
    };
    b.oncontextmenu = e => {
      e.preventDefault();
      const t = $('#prompt');
      t.value = t.value ? t.value.replace(/\s*$/, '') + '\n' + p.text : p.text;
      autosize(); t.focus();
    };
    box.appendChild(b);
  }
  const ed = el('button', 'phr-chip edit phr-open', `<i data-icon="star"></i>${phrases().length ? '편집' : '자주 쓰는 문장 등록'}`);
  ed.title = '자주 쓰는 문장 (최대 10개)';
  ed.addEventListener('click', e => { e.stopPropagation(); openPhrases(ed); if (!phrases().length) startPhraseEdit(); });
  box.appendChild(ed);
  paintIcons(box);
}

// ---------------- 삼일이와 대화 ----------------
function setupBuddyChat() {
  const t = $('#buddyInput');
  const fit = () => { t.style.height = 'auto'; t.style.height = Math.min(120, t.scrollHeight) + 'px'; };
  t.addEventListener('input', fit);
  t.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendBuddy(); }
  });
  $('#buddySend').onclick = sendBuddy;
  $('#chatEngine').onclick = () => { syncSettingsForm(); $('#settingsModal').hidden = false; setTimeout(() => $('#chatEngineRadios').scrollIntoView({ block: 'center' }), 50); };
  refreshChatInfo();
  async function sendBuddy() {
    const text = t.value.trim(); if (!text) return;
    t.value = ''; fit();
    $('#buddySend').disabled = true;
    try { const r = await ai231.invoke('buddy-chat', text); if (r && r.error && /기다려/.test(r.error)) toast(r.error); }
    finally { $('#buddySend').disabled = false; t.focus(); }
  }
}
async function refreshChatInfo() { const c = await ai231.invoke('chat-info'); $('#chatEngine').textContent = '⚙ ' + c.label; }
ai231.on('chat-info', c => { $('#chatEngine').textContent = '⚙ ' + c.label; });
ai231.on('buddy-typing', on => {
  $('#chatTyping').hidden = !on;
  $('#typing').classList.toggle('on', on);
  const l = $('#chatlogList'); l.scrollTop = l.scrollHeight;
});
ai231.on('site-state', () => { clearTimeout(window.__ci); window.__ci = setTimeout(refreshChatInfo, 800); });
