import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { schema } from 'prosemirror-schema-basic';
import { keymap } from 'prosemirror-keymap';
import { baseKeymap, chainCommands, exitCode } from 'prosemirror-commands';
import Quill from 'quill';

const site = document.body.dataset.site;
const $ = s => document.querySelector(s);
const files = [];
let getText, clear;
const log = (...a) => { window.__log = (window.__log || []).concat([a.join(' ')]); };

function addChips(list) {
  for (const f of list) {
    files.push(f);
    const c = document.createElement('div'); c.className = 'file-chip';
    if (f.type.startsWith('image/')) { const im = document.createElement('img'); im.src = URL.createObjectURL(f); c.appendChild(im); }
    c.appendChild(document.createTextNode(f.name));
    $('#chips').appendChild(c);
  }
  log('attached', list.length);
  refresh();
}

if (site === 'gemini') {
  const q = new Quill('#ed', { placeholder: 'Gemini에게 물어보기' });
  getText = () => q.getText().trim(); clear = () => q.setText('');
  q.on('text-change', refresh);
  q.root.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }, true);
  $('#zone').addEventListener('dragover', e => e.preventDefault());
  $('#zone').addEventListener('drop', e => { e.preventDefault(); addChips(Array.from(e.dataTransfer.files)); });
} else {
  const hard = chainCommands(exitCode, (st, dispatch) => { dispatch && dispatch(st.tr.replaceSelectionWith(schema.nodes.hard_break.create()).scrollIntoView()); return true; });
  const view = new EditorView($('#ed'), {
    state: EditorState.create({ schema, plugins: [keymap({ 'Shift-Enter': hard, Enter: () => { send(); return true; } }), keymap(baseKeymap)] }),
    dispatchTransaction(tr) { view.updateState(view.state.apply(tr)); refresh(); }
  });
  if (site === 'chatgpt') view.dom.id = 'prompt-textarea';
  getText = () => view.state.doc.textBetween(0, view.state.doc.content.size, '\n', '\n').trim();
  clear = () => view.dispatch(view.state.tr.delete(0, view.state.doc.content.size));
  $('#file').addEventListener('change', e => addChips(Array.from(e.target.files)));
  view.dom.addEventListener('paste', e => { const fl = Array.from(e.clipboardData.files || []); if (fl.length) { e.preventDefault(); addChips(fl); } });
}

let busy = false;
function refresh() {
  const b = $('#send'), has = getText().length > 0 || files.length > 0;
  if (site === 'chatgpt') b.style.display = (has && !busy) ? '' : 'none';
  b.disabled = !has || busy;
  b.classList.toggle('stop', busy && site === 'gemini');
  $('#stop') && ($('#stop').style.display = busy && site !== 'gemini' ? '' : 'none');
  if (site === 'gemini') { b.disabled = busy ? false : !has; b.setAttribute('aria-label', busy ? '대답 생성 중지' : '메시지 보내기'); }
}
function send() {
  if (busy) return;
  const t = getText(); if (!t && !files.length) return;
  const m = document.createElement('div'); m.className = 'msg me';
  m.textContent = t + (files.length ? ` [첨부: ${files.map(f => f.name).join(', ')}]` : '');
  $('#log').appendChild(m);
  window.__sent = (window.__sent || []).concat([{ text: t, files: files.map(f => f.name) }]);
  clear(); files.length = 0; $('#chips').innerHTML = '';
  busy = true; refresh();
  setTimeout(() => { busy = false; const a = document.createElement('div'); a.className = 'msg ai'; a.textContent = `(${site} 모의 답변) "${t.slice(0, 30)}"에 대한 답변입니다.`; $('#log').appendChild(a); refresh(); }, 2500 + Math.random() * 2500);
}
$('#send').addEventListener('click', () => { if (site === 'gemini' && busy) return; send(); });
refresh();
