// 개발용 자동 점검 (AI231_TEST=1 일 때만 실행)
const { app, webContents } = require('electron');
const fs = require('fs'), path = require('path'), os = require('os');
const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = async function selftest(ctx) {
  const out = process.env.AI231_SHOTS || '/tmp/shots';
  fs.mkdirSync(out, { recursive: true });
  const win = ctx.mainWin();
  win.show();
  const shot = async (name, w = win) => { await sleep(400); const img = await w.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); console.log('shot', name); };
  const until = async (fn, t) => { const e = Date.now() + t; while (Date.now() < e) { if (fn()) return true; await sleep(300); } return false; };
  if (process.env.AI231_POSTEST) {
    const w = ctx.mainWin();
    await sleep(3000);
    console.log('START', JSON.stringify(w.getBounds()), 'visible', w.isVisible(), 'minimized', w.isMinimized());
    w.minimize(); await sleep(800); w.restore(); await sleep(800);
    console.log('AFTER', JSON.stringify(w.getBounds()), 'saved', JSON.stringify(ctx.settings.sideBounds));
    app.exit(0); return;
  }
  if (process.env.AI231_REOPENTEST) {
    await until(() => ['claude', 'chatgpt', 'gemini'].every(id => ctx.state[id].status === 'ready'), 30000);
    console.log('BEFORE', JSON.stringify(Object.fromEntries(Object.entries(ctx.state).map(([k, v]) => [k, v.status]))));
    await ctx.ext().browser.send('Browser.close').catch(() => {});   // 창을 모두 닫아 브라우저가 꺼진 상황
    await sleep(3000);
    console.log('CLOSED', JSON.stringify(Object.fromEntries(Object.entries(ctx.state).map(([k, v]) => [k, v.status]))));
    await ctx.mainWin().webContents.executeJavaScript(`ai231.invoke('site-action',{site:'claude',action:'open'}); ai231.invoke('site-action',{site:'claude',action:'open'})`);
    await until(() => ctx.state.claude.status === 'ready', 30000);
    console.log('REOPENED', ctx.state.claude.status);
    const r = await ctx.broadcast({ text: '다시 열린 창 테스트', files: [], targets: ['claude', 'chatgpt'] });
    console.log('AFTER-SEND', JSON.stringify(r.results));
    app.exit(0); return;
  }
  if (process.env.AI231_GLTEST) {
    const { webContents: W, BrowserWindow } = require('electron');
    await until(() => ctx.state.claude.wcId, 20000); await sleep(1500);
    const wc = W.fromId(ctx.state.claude.wcId);
    const read = async (w) => { await sleep(1200); return w.executeJavaScript('JSON.stringify(window.__r||null)'); };
    await wc.loadURL('http://accounts.google.com:8765/signin');
    console.log('GOOGLE PAGE', await read(wc));
    await wc.loadURL('http://claude.ai:8765/new');
    console.log('CLAUDE PAGE', await read(wc));
    wc.executeJavaScript("window.open('http://accounts.google.com:8765/o/oauth2/auth','_blank','width=500,height=600')", true);
    await sleep(2500);
    const pop = BrowserWindow.getAllWindows().find(b => b.webContents.getURL().includes('oauth2'));
    console.log('POPUP', pop ? await read(pop.webContents) : 'no popup');
    app.exit(0); return;
  }
  try {
    const ok = await until(() => ['claude', 'chatgpt', 'gemini'].every(id => ['ready'].includes(ctx.state[id].status)), 25000);
    console.log('ready:', ok, Object.fromEntries(Object.entries(ctx.state).map(([k, v]) => [k, v.status])));
    await sleep(1500);
    await shot('1-initial');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't231-'));
    const png = path.join(dir, '품질현황_차트.png');
    fs.copyFileSync(path.join(__dirname, 'assets', 'icon.png'), png);
    const txt = path.join(dir, 'ERM_보고서_초안.txt');
    fs.writeFileSync(txt, 'hello 231');
    // 입력창 미리보기용 (첨부 칩 표시)
    await win.webContents.executeJavaScript(`addFiles(${JSON.stringify([png, txt])}).then(()=>{ const t=document.querySelector('#prompt'); t.value='이번 달 고객 품질 이슈 Top 5를 표로 정리해줘\\n첨부한 차트와 보고서 초안을 참고해서 개선 대책도 제안해줘'; autosize(); })`);
    await shot('2-composer');
    const t0 = Date.now();
    const pr = win.webContents.executeJavaScript('doSend()');
    await sleep(1800);
    await shot('3-sending');
    await pr;
    console.log('broadcast took', Date.now() - t0, 'ms');
    for (const id of ['claude', 'chatgpt', 'gemini']) {
      const sent = await ctx.drvOf(id).eval('JSON.stringify([window.__sent||null, window.__log||null])');
      console.log('SENT', id, sent);
    }
    await sleep(1200);
    await shot('4-answering');
    await until(() => ['claude', 'chatgpt', 'gemini'].every(id => ctx.state[id].status === 'done'), 15000);
    await sleep(800);
    await shot('5-done');
    // 삼일이와 대화 (로그인 창 방식)
    await win.webContents.executeJavaScript(`document.querySelector('#friend').click(); document.querySelector('#buddyInput').value='오늘 좀 피곤하네'; document.querySelector('#buddySend').click()`);
    await sleep(1500);
    await shot('5b-chat-typing');
    await until(() => false, 9000);
    console.log('CHATLOG', await win.webContents.executeJavaScript(`[...document.querySelectorAll('.msg.mechat .mb, .msg.chat .mb, .msg.error .mb')].map(e=>e.textContent).slice(-3).join(' | ')`));
    await shot('5c-chat');
    win.minimize(); await sleep(800); console.log('MINIMIZED ok'); win.restore(); await sleep(800);
    await win.webContents.executeJavaScript(`document.querySelector('#friend').click()`);
    await shot('6-chatlog');
    await win.webContents.executeJavaScript(`openChatlog(false); document.querySelector('#btnSettings').click()`);
    await shot('7-settings');
    await win.webContents.executeJavaScript(`document.querySelector('#settingsModal').hidden=true; document.querySelector('#btnPhrases').click()`);
    await shot('7b-phrases');
    await win.webContents.executeJavaScript(`document.querySelector('.phr-copy').click()`);
    await sleep(200);
    console.log('CLIPBOARD', require('electron').clipboard.readText().slice(0, 40));
    await win.webContents.executeJavaScript(`document.querySelector('#btnPhrasesTop').click(); startPhraseEdit(); document.querySelector('#phrAdd').click(); const r=[...document.querySelectorAll('.phr-row')].pop(); r.querySelector('input').value='요약'; r.querySelector('textarea').value='핵심만 3줄로 요약해줘.'; savePhrases()`);
    await sleep(400);
    await win.webContents.executeJavaScript(`document.querySelector('#btnPhrasesTop').click()`);
    await shot('7c-phrases-2');
    await win.webContents.executeJavaScript(`startPhraseEdit()`);
    await shot('7d-phrases-edit');
    await win.webContents.executeJavaScript(`closePhrases(); 0`); await sleep(800); console.log('BRAVE', fs.existsSync('/tmp/brave_args.txt') ? fs.readFileSync('/tmp/brave_args.txt','utf8').trim() : 'none');
    await win.webContents.executeJavaScript(`setFocus('chatgpt')`);
    await sleep(500);
    await shot('8-focus');
    await win.webContents.executeJavaScript(`setFocus(null)`);

    // 바탕화면 친구
    ctx.settings.buddyMode = 'always';
    const b = ctx.createBuddy();
    await sleep(1500);
    b.showInactive();
    b.webContents.send('mascot', { text: 'Claude 냥이가 답변을 다 했어! (14초) 👀', kind: 'done', ts: Date.now() });
    await sleep(300);
    b.webContents.send('mascot', { text: '3곳 모두 답변 끝! (21초) 나란히 비교해 봐 ✨', kind: 'alldone', ts: Date.now() });
    await sleep(1200);
    await shot('9-buddy', b);
    await b.webContents.executeJavaScript(`togglePanel(true)`);
    await sleep(500);
    await shot('10-buddy-panel', b);
  } catch (e) { console.error('TEST ERROR', e); }
  app.exit(0);
};
