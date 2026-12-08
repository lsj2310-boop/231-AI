/* global Animals, ai231 */
const $ = s => document.querySelector(s);
let S = {}, SITES = [];
const statuses = {};

(async () => {
  const info = await ai231.invoke('init');
  S = info.settings; SITES = info.sites;
  $('#pup').insertAdjacentHTML('beforeend', Animals.puppyBody());
  renderWho();
})();

function renderWho() {
  $('#who').innerHTML = SITES.map(s => `<span class="${S.targets[s.id] ? '' : 'off'}" title="${s.name}">${Animals.avatar(s.id)}</span>`).join('');
}

// 마우스가 친구 위에 있을 때만 클릭을 받기 (나머지는 바탕화면 클릭 통과)
let inside = false;
document.addEventListener('mousemove', e => {
  const on = !!e.target.closest('.hit, .b');
  if (on !== inside) { inside = on; ai231.send('buddy-mouse', on); }
});
document.addEventListener('mouseleave', () => { if (!dragging && inside) { inside = false; ai231.send('buddy-mouse', false); } });

// 말풍선
function bubble(m) {
  if (!m || m.kind === 'me' || m.kind === 'mechat') return;
  const box = $('#bubbles');
  const b = document.createElement('div');
  b.className = 'b ' + (m.kind || '');
  b.textContent = m.text;
  const t = document.createElement('small');
  t.textContent = '삼일이 · ' + new Date(m.ts).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  b.appendChild(t);
  b.onclick = () => ai231.invoke('show-main');
  box.appendChild(b);
  while (box.children.length > 3) box.firstChild.remove();
  const life = m.kind === 'chat' ? 30000 : ['done', 'alldone', 'error', 'login'].includes(m.kind) ? 16000 : 9000;
  setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 450); }, life);
  if ($('#panel').classList.contains('on') && m.kind !== 'sending') { /* 패널 열려 있어도 말풍선 표시 */ }
}
function jump() { const p = $('#pup'); p.classList.remove('jump'); void p.offsetWidth; p.classList.add('jump'); }

ai231.on('mascot', m => { bubble(m); if (['done', 'alldone', 'sent'].includes(m.kind)) jump(); });
ai231.on('buddy-bounce', jump);
ai231.on('buddy-typing', on => $('#dots').classList.toggle('on', on));
let tab = 'chat';
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  tab = b.dataset.tab;
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b));
  $('#who').style.visibility = tab === 'ask' ? 'visible' : 'hidden';
  $('#q').placeholder = tab === 'ask' ? '질문을 쓰면 Claude·ChatGPT·Gemini에 한 번에 보낼게!' : '삼일이에게 말 걸기… (Enter 보내기)';
  $('#q').focus();
});
setTimeout(() => { $('#who').style.visibility = 'hidden'; }, 0);
ai231.on('buddy-shown', last => { if (last && last[0] && Date.now() - last[0].ts < 60000) bubble(last[0]); jump(); });
ai231.on('settings', s => { S = s; renderWho(); });
ai231.on('site-state', d => {
  statuses[d.site] = d.status;
  $('#dots').classList.toggle('on', Object.values(statuses).some(v => v === 'answering' || v === 'sending'));
});

// 끌어서 옮기기 / 눌러서 질문창
let dragging = false, moved = false, sx = 0, sy = 0, wx = 0, wy = 0;
const pup = $('#pup');
pup.addEventListener('pointerdown', async e => {
  if (e.button !== 0) return;
  pup.setPointerCapture(e.pointerId);
  dragging = true; moved = false; sx = e.screenX; sy = e.screenY;
  [wx, wy] = await ai231.invoke('buddy-pos');
});
pup.addEventListener('pointermove', e => {
  if (!dragging) return;
  const dx = e.screenX - sx, dy = e.screenY - sy;
  if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
  moved = true;
  ai231.send('buddy-move', { x: wx + dx, y: wy + dy });
});
pup.addEventListener('pointerup', () => {
  dragging = false;
  if (!moved) togglePanel();
});
pup.addEventListener('contextmenu', e => { e.preventDefault(); ai231.invoke('buddy-menu'); });

function togglePanel(force) {
  const p = $('#panel');
  const on = force !== undefined ? force : !p.classList.contains('on');
  p.classList.toggle('on', on);
  $('#bubbles').style.display = on ? 'none' : '';
  if (on) { ai231.send('buddy-focus'); setTimeout(() => $('#q').focus(), 50); }
}
$('#open').onclick = () => { togglePanel(false); ai231.invoke('show-main'); };
$('#q').addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); }
  if (e.key === 'Escape') togglePanel(false);
});
$('#go').onclick = go;
async function go() {
  const text = $('#q').value.trim();
  if (text && tab === 'chat') {
    $('#q').value = ''; togglePanel(false);
    await ai231.invoke('buddy-chat', text);
    return;
  }
  const targets = SITES.filter(s => S.targets[s.id]).map(s => s.id);
  if (!text || !targets.length) return;
  $('#go').disabled = true;
  $('#q').value = '';
  togglePanel(false);
  try { await ai231.invoke('broadcast', { text, files: [], targets, newChat: !!S.newChat }); } finally { $('#go').disabled = false; }
}
