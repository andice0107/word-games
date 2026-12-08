// 遮字猜猜看 主程式
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var app = $('#app');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function download(name, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/plain;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function toast(msg, ms) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, ms || 2200);
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) {} ta.remove(); return Promise.resolve();
  }

  /* ================= 設定 ================= */
  var DEF = {
    bankId: '', customText: '', useCustom: false,
    kinds: { char: true, word: true, idiom: true }, order: 'random', maxQ: 0,
    shape: 'square', size: 2,
    zhuyin: false, showHint: true,
    ptGuess: 2, ptWrite: 3, ptTrace: 1, early: false, ptEarly: 1, lockWrong: true,
    level: 6,
    mode: 'person', names: '', groups: 4
  };
  var S = (function () {
    var s = {}; try { s = JSON.parse(localStorage.getItem('zhezi-settings') || '{}'); } catch (e) {}
    var o = JSON.parse(JSON.stringify(DEF));
    Object.keys(s).forEach(function (k) { if (k in o) o[k] = s[k]; });
    o.kinds = Object.assign({}, DEF.kinds, s.kinds || {});
    return o;
  })();
  function saveS() { try { localStorage.setItem('zhezi-settings', JSON.stringify(S)); } catch (e) {} }

  var SHAPES = [
    { id: 'square', name: '正方形', icon: '⬛' },
    { id: 'circle', name: '圓形', icon: '⚪' },
    { id: 'triangle', name: '正三角形', icon: '🔺' },
    { id: 'jigsaw', name: '拼圖', icon: '🧩' },
    { id: 'fog', name: '霧化', icon: '🌫️' }
  ];
  var LEVEL_TEXT = ['', '很寬鬆：字的大致樣子對就算對', '很寬鬆：字的大致樣子對就算對', '寬鬆：筆畫可以歪一些', '寬鬆：筆畫可以歪一些',
    '一般：筆畫要在大約的位置', '一般（建議）：筆畫要在大約的位置', '嚴格：形近字（未／末、千／干）比較分得出來', '嚴格：形近字（未／末、千／干）比較分得出來',
    '很嚴格：每一筆的起點、終點都要接近', '很嚴格：每一筆的起點、終點都要接近'];

  /* ================= 題庫 ================= */
  var BANKS = [];
  var banksReady = fetch('banks/index.json').then(function (r) { return r.json(); }).then(function (l) {
    BANKS = l; if (!S.bankId && l[0]) S.bankId = l[0].id;
    // 從某一課的遊戲選單點進來（?bank=kh1a-01）：直接選那一課的題庫
    var want = new URLSearchParams(location.search).get('bank');
    if (want && l.some(function (x) { return x.id === want; })) { S.bankId = want; S.useCustom = false; saveS(); }
  }).catch(function () { BANKS = []; });
  function loadBankText() {
    if (S.useCustom) return Promise.resolve(S.customText || '');
    var b = BANKS.filter(function (x) { return x.id === S.bankId; })[0] || BANKS[0];
    if (!b) return Promise.resolve('');
    return fetch('banks/' + b.file).then(function (r) { return r.text(); });
  }

  /* ================= 畫面切換 ================= */
  var G = null;            // 目前這一場
  var screen = 'home';
  function go(name) {
    screen = name; window.scrollTo(0, 0);
    document.body.className = 'scr-' + name;
    ({ home: renderHome, settings: renderSettings, bankhelp: renderBankHelp, help: renderHelp, game: renderGame, end: renderEnd })[name]();
  }
  window.addEventListener('resize', function () { clearTimeout(window.__rz); window.__rz = setTimeout(function () { if (screen === 'game' && G) layoutGame(); if (screen === 'settings') drawPreview(); }, 120); });

  /* ---------- 首頁 ---------- */
  function renderHome() {
    app.innerHTML = '<div class="home">' +
      '<div class="home-hero"><div class="home-logo">' + demoLogo() + '</div><div><h1>遮字猜猜看</h1>' +
      '<p class="sub">字被拼塊蓋住了！老師一塊一塊掀開，看誰最先猜出是什麼字，再上台把字寫出來。</p></div></div>' +
      '<div class="home-btns">' +
      '<button class="big primary" data-a="start">▶ 開始遊戲</button>' +
      (G && G.phase !== 'end' ? '<button class="big green" data-a="resume">⏯ 繼續剛才那一場</button>' : '') +
      '<button class="big" data-a="settings">⚙️ 遊戲設定</button>' +
      '<button class="big" data-a="bankhelp">📄 題庫範本與 AI 提示詞</button>' +
      '<button class="big" data-a="help">📖 玩法說明</button>' +
      '<button class="big sfxbtn" data-sfx>' + sfxLabel(true) + '</button>' +
      '</div><p class="home-foot"><a href="../">← 回國語遊戲教室</a>　｜　標準字形與筆畫：教育部「常用國字標準字體筆順」資料（g0v/zh-stroke-data），教學使用。</p></div>';
    app.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.dataset.a;
      if (a === 'start') startGame();
      else if (a === 'resume') go('game');
      else go(a);
    };
  }
  function demoLogo() {
    var cells = ''; var cols = ['#ff8a65', '#ffd54f', '#81c784', '#64b5f6'];
    for (var i = 0; i < 4; i++) cells += '<rect x="' + (i % 2 * 50) + '" y="' + (Math.floor(i / 2) * 50) + '" width="50" height="50" fill="' + cols[i] + '" stroke="#fff" stroke-width="3" ' + (i === 1 ? 'opacity="0"' : '') + '/><text x="' + (i % 2 * 50 + 25) + '" y="' + (Math.floor(i / 2) * 50 + 34) + '" font-size="26" text-anchor="middle" fill="#3a2a1a" font-weight="700">' + (i === 1 ? '' : i + 1) + '</text>';
    return '<svg viewBox="0 0 100 100"><text x="50" y="80" font-size="84" text-anchor="middle" font-family="LXGW WenKai TC, BiauKai, DFKai-SB, serif" fill="#2b2b2b">字</text>' + cells + '</svg>';
  }

  /* ---------- 玩法說明 ---------- */
  function renderHelp() {
    app.innerHTML = '<div class="page settings"><div class="page-top"><button data-a="home">🏠 首頁</button><h2>📖 玩法說明</h2><button data-a="settings">⚙️ 遊戲設定</button></div><div class="cols">' +
      card('🎯 遊戲怎麼玩', '<ol><li>大螢幕上的字被拼塊蓋住，每一塊都有號碼。</li><li>老師按「🎲 抽號碼」，抽到幾號就掀開那一塊；抽過的號碼不會再出現。也可以直接點拼塊掀開。</li><li>學生覺得猜到了就舉手，老師按「✋ 有人搶答」，點那位學生（或那一組）。</li><li>學生說出答案，老師按「✅ 猜對」或「❌ 猜錯」。猜錯的人這一題不能再答，遊戲繼續掀。</li><li>猜對的學生到大螢幕的田字格把字寫出來，寫完按「寫好了」。</li><li>老師按「📢 公布答案」，正確的字用紅色疊在學生的字上面，系統同時給出建議分數。</li></ol>') +
      card('🏅 計分（可在設定改）', '<ul><li>猜對：<b>' + S.ptGuess + ' 分</b>' + (S.early ? '（拼塊掀開不到一半就猜對，再加 ' + S.ptEarly + ' 分）' : '') + '</li><li>寫對：<b>' + S.ptWrite + ' 分</b>，每多寫或少寫一筆扣 1 分，扣到 0 分為止。</li><li>字形不像（依手寫判定的嚴謹度）：寫字 0 分。</li><li>寫字 0 分的學生可以「補寫」：照著淺灰色的正確字再寫一次（只有一次）。超出灰色筆畫不到 30%，而且多寫、少寫的筆畫加起來不到 3 筆，就得 <b>' + S.ptTrace + ' 分</b>。</li><li>系統給的分數只是建議，老師可以用 ＋／－ 修改。</li></ul>') +
      card('✍️ 手寫判定是怎麼做的', '<p>系統知道答案，會把學生寫的字和教育部標準字放在一起比對：</p><ul><li>標準字的每一筆有沒有寫到（少寫會被抓到）。</li><li>學生有沒有多寫標準字沒有的筆畫。</li><li>筆畫數：筆離開螢幕一次算一筆，所以兩筆連在一起寫，會算少一筆。</li><li>字寫太小、太偏，系統會先自動放大、移到中間再比。</li></ul><p><b>限制：</b>不檢查筆順；很像的字（己／已、日／曰）在一般等級分不太出來；最後以老師判斷為準。</p>') +
      card('📊 嚴謹度參考（電腦模擬筆跡測出來的通過比例）', '<table class="lvtab"><tr><th>等級</th><th>工整</th><th>一般</th><th>潦草</th><th>很潦草</th></tr>' +
        [[1, 100, 100, 100, 100], [3, 100, 100, 100, 98], [5, 100, 100, 95, 78], [6, 100, 100, 91, 63], [7, 100, 100, 76, 43], [8, 100, 98, 51, 11], [9, 97, 83, 25, 4], [10, 92, 59, 9, 0]].map(function (r) { return '<tr><td>第 ' + r[0] + ' 級</td><td>' + r.slice(1).join('%</td><td>') + '%</td></tr>'; }).join('') +
        '</table><p class="note">形近字（未／末、土／士、千／干）大約第 6～7 級以上才會被判錯；己／已、日／曰 這類只差一點點的字，到第 9 級也不一定分得出來。這是模擬的結果，真正學生的字可能不同，建議先用設定頁的「試寫看看」試一試。</p>') +
      card('⏸ 暫停', '<p>遊戲中按右上角「⏸ 暫停」，可以繼續、回首頁或回設定頁。回首頁後可以按「繼續剛才那一場」，分數會保留。</p><p>右上角「🔊」可以關掉或打開音效（寫字時本來就不出聲）。</p>') +
      card('🤫 老師偷看答案', '<p>學生搶答時拼塊還沒全掀開，老師要先知道答案才能判斷猜對、猜錯。有兩種方法，學生都看不到：</p><ul><li><b>📱 手機看答案：</b>在「遊戲設定」或遊戲畫面上方按「📱」，用老師的手機掃 QR code。手機會跟著大螢幕自動換題，只顯示現在這一題的答案（要能上網）。同一台電腦下次不用再掃。</li><li><b>📄 答案單：</b>在「遊戲設定」按「答案單」，系統先排好這一場的題目順序，列出每一題的答案，可以列印或用平板看；接著按「開始遊戲」就照這個順序出題。</li></ul>') +
      '</div></div>';
    app.onclick = function (e) { var b = e.target.closest('[data-a]'); if (b) go(b.dataset.a); };
  }
  function card(title, body, cls) { return '<section class="card ' + (cls || '') + '"><h3>' + title + '</h3>' + body + '</section>'; }

  /* ---------- 題庫範本與 AI 提示詞 ---------- */
  var aiForm = { publisher: '康軒', grade: '三年級', term: '上學期', lesson: '', kinds: ['生字', '語詞', '成語'], count: '' };
  function renderBankHelp() {
    app.innerHTML = '<div class="page settings"><div class="page-top"><button data-a="home">🏠 首頁</button><h2>📄 題庫範本與 AI 提示詞</h2><button data-a="settings">⚙️ 遊戲設定</button></div><div class="cols">' +
      card('🤖 請 AI 幫我出題', '<p>填好範圍，按「複製提示詞」，貼給 ChatGPT、Gemini 或 Claude，AI 就會照格式做出題庫。把 AI 給的文字存成 .txt，或直接貼到「遊戲設定 → 題庫」。</p>' +
        '<div class="form2"><label>版本<input id="ai-pub" value="' + esc(aiForm.publisher) + '"></label><label>年級<select id="ai-grade">' + ['一年級', '二年級', '三年級', '四年級', '五年級', '六年級'].map(function (g) { return '<option' + (g === aiForm.grade ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></label>' +
        '<label>學期<select id="ai-term">' + ['上學期', '下學期'].map(function (g) { return '<option' + (g === aiForm.term ? ' selected' : '') + '>' + g + '</option>'; }).join('') + '</select></label><label>課次與課名<input id="ai-lesson" placeholder="例如：第八課　狐假虎威" value="' + esc(aiForm.lesson) + '"></label>' +
        '<label>每類大約幾題<input id="ai-count" type="number" min="1" placeholder="不填＝全部" value="' + esc(aiForm.count) + '"></label>' +
        '<div class="kinds">' + ['生字', '語詞', '成語'].map(function (k) { return '<label class="chk"><input type="checkbox" class="ai-kind" value="' + k + '"' + (aiForm.kinds.indexOf(k) >= 0 ? ' checked' : '') + '> ' + k + '</label>'; }).join('') + '</div></div>' +
        '<textarea id="ai-text" readonly></textarea><div class="row"><button class="primary" id="ai-copy">📋 複製提示詞</button></div>', 'wide') +
      card('📥 題庫範本', '<p>照這個樣子打字就可以做題庫。下載後用記事本打開修改。</p><pre class="pre">' + esc(ZData.TEMPLATE) + '</pre><div class="row"><button class="primary" id="dl-tpl">⬇️ 下載題庫範本</button></div>') +
      card('📘 題庫格式說明', '<pre class="pre">' + esc(ZData.FORMAT_DOC) + '</pre><div class="row"><button id="dl-doc">⬇️ 下載格式說明</button></div>') +
      '</div></div>';
    function upd() {
      aiForm.publisher = $('#ai-pub').value; aiForm.grade = $('#ai-grade').value; aiForm.term = $('#ai-term').value; aiForm.lesson = $('#ai-lesson').value; aiForm.count = $('#ai-count').value;
      aiForm.kinds = $$('.ai-kind').filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
      $('#ai-text').value = ZData.aiPrompt(aiForm);
    }
    upd();
    app.oninput = app.onchange = function (e) { if (e.target.closest('.form2')) upd(); };
    app.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (b) return go(b.dataset.a);
      if (e.target.id === 'ai-copy') { copyText($('#ai-text').value).then(function () { toast('已複製提示詞，可以貼給 AI 了'); }); }
      if (e.target.id === 'dl-tpl') download('遮字猜猜看_題庫範本.txt', ZData.TEMPLATE);
      if (e.target.id === 'dl-doc') download('遮字猜猜看_題庫格式說明.txt', ZData.FORMAT_DOC);
    };
  }

  /* ---------- 設定頁 ---------- */
  var previewItem = null;
  function stepper(key, min, max, label, unit) {
    return '<div class="stepper"><span class="lbl">' + label + '</span><button data-step="' + key + '" data-d="-1">－</button><b id="v-' + key + '">' + S[key] + '</b><button data-step="' + key + '" data-d="1">＋</button><span>' + (unit || '分') + '</span></div>';
  }
  // 內建題庫依「學期 → 年級 → 課次」分三層選，不一次列出所有課
  var GRADES = ['一年級', '二年級', '三年級', '四年級', '五年級', '六年級'];
  function termKey(t) { var m = /(\d+)\s*學年度\s*([上下])/.exec(t || ''); return m ? (+m[1]) * 2 + (m[2] === '下' ? 1 : 0) : -1; }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function bankPicker() {
    var cur = BANKS.filter(function (x) { return x.id === S.bankId; })[0] || BANKS[0] || {};
    var terms = uniq(BANKS.map(function (b) { return b.term || '其他'; })).sort(function (a, b) { return termKey(b) - termKey(a); });
    var tk = cur.term || '其他';
    var grades = uniq(BANKS.filter(function (b) { return (b.term || '其他') === tk; }).map(function (b) { return b.grade || '未分年級'; })).sort(function (a, b) { return GRADES.indexOf(a) - GRADES.indexOf(b); });
    var gk = cur.grade || '未分年級';
    var lessons = BANKS.filter(function (b) { return (b.term || '其他') === tk && (b.grade || '未分年級') === gk; });
    function opts(list, sel, val, txt) { return list.map(function (x) { return '<option value="' + esc(val(x)) + '"' + (val(x) === sel ? ' selected' : '') + '>' + esc(txt(x)) + '</option>'; }).join(''); }
    var id = function (x) { return x; };
    return '<div class="bank-pick"><label>學期<select id="bank-term">' + opts(terms, tk, id, id) + '</select></label>' +
      '<label>年級<select id="bank-grade">' + opts(grades, gk, id, id) + '</select></label>' +
      '<label>課次<select id="bank-sel">' + opts(lessons, cur.id, function (b) { return b.id; }, function (b) { return b.lesson || b.name; }) + '</select></label></div>';
  }
  function pickFirst(term, grade) {
    var b = BANKS.filter(function (x) { return (x.term || '其他') === term && (grade == null || (x.grade || '未分年級') === grade); });
    if (grade == null) b.sort(function (x, y) { return GRADES.indexOf(x.grade) - GRADES.indexOf(y.grade); });
    if (b[0]) S.bankId = b[0].id;
  }
  function renderSettings() {
    banksReady.then(function () {
      app.innerHTML = '<div class="page settings"><div class="page-top"><button data-a="home">🏠 首頁</button><h2>⚙️ 遊戲設定</h2><button class="primary" data-a="start">▶ 開始遊戲</button></div><div class="cols">' +
        card('📚 題庫', '<div class="seg"><button data-bank="0" class="' + (!S.useCustom ? 'on' : '') + '">內建題庫</button><button data-bank="1" class="' + (S.useCustom ? 'on' : '') + '">我自己的題庫</button></div>' +
          '<div id="bank-builtin" ' + (S.useCustom ? 'hidden' : '') + '>' + bankPicker() + '</div>' +
          '<div id="bank-custom" ' + (S.useCustom ? '' : 'hidden') + '><div class="row"><label class="filebtn">📂 開啟題庫檔（.txt）<input type="file" id="bank-file" accept=".txt,text/plain"></label><button data-a="bankhelp">🤖 AI 提示詞與範本</button></div><textarea id="bank-text" placeholder="也可以把題庫文字直接貼在這裡">' + esc(S.customText) + '</textarea></div>' +
          '<div class="kinds">' + ['char', 'word', 'idiom'].map(function (k) { return '<label class="chk"><input type="checkbox" class="kind" value="' + k + '"' + (S.kinds[k] ? ' checked' : '') + '> ' + ZData.TYPE_NAME[k] + '</label>'; }).join('') + '</div>' +
          '<div class="row"><span>出題順序</span><div class="seg"><button data-order="random" class="' + (S.order === 'random' ? 'on' : '') + '">隨機</button><button data-order="seq" class="' + (S.order === 'seq' ? 'on' : '') + '">照題庫順序</button></div></div>' +
          '<div class="row"><span>題數</span><select id="maxq">' + [0, 5, 8, 10, 12, 15, 20, 30].map(function (n) { return '<option value="' + n + '"' + (+S.maxQ === n ? ' selected' : '') + '>' + (n ? n + ' 題' : '全部') + '</option>'; }).join('') + '</select></div>' +
          '<div id="bank-info" class="info"></div>') +
        card('🧩 遮蔽方式', '<div class="shapes">' + SHAPES.map(function (s) { return '<button data-shape="' + s.id + '" class="' + (S.shape === s.id ? 'on' : '') + '"><span>' + s.icon + '</span>' + s.name + '</button>'; }).join('') + '</div>' +
          '<div class="row slider"><span>拼塊大小</span><span class="small">大塊</span><input type="range" id="size" min="1" max="10" value="' + S.size + '"><span class="small">小塊</span><b id="size-n"></b></div>' +
          '<div id="preview" class="preview"></div>') +
        card('🏅 計分', stepper('ptGuess', 0, 10, '猜對') + stepper('ptWrite', 0, 10, '寫對') + '<p class="note">寫字：每多寫或少寫一筆扣 1 分，扣到 0 分為止。</p>' + stepper('ptTrace', 0, 5, '補寫成功') +
          '<label class="chk"><input type="checkbox" id="early"' + (S.early ? ' checked' : '') + '> 越早猜到加越多分：拼塊掀開不到一半就猜對</label>' + stepper('ptEarly', 0, 5, '再加') +
          '<label class="chk"><input type="checkbox" id="lockwrong"' + (S.lockWrong ? ' checked' : '') + '> 猜錯的人這一題不能再答</label>') +
        card('✍️ 手寫判定嚴謹度', '<div class="row slider"><span>寬鬆</span><input type="range" id="level" min="1" max="10" value="' + S.level + '"><span>嚴格</span><b id="level-n" class="lvl">第 ' + S.level + ' 級</b></div><p id="level-t" class="note">' + LEVEL_TEXT[S.level] + '</p>' +
          '<details class="try"><summary>✏️ 試寫看看（老師自己試，感受這一級有多嚴）</summary><div class="tryrow"><div class="trypad" id="trypad"></div><div class="trycol"><label>要寫的字 <input id="try-ch" maxlength="1" value="狐"></label><button id="try-go" class="primary">判斷</button><button id="try-clr">清除</button><button id="try-undo">復原一筆</button><div id="try-res" class="info"></div></div></div></details>') +
        card('👥 玩家', '<div class="seg"><button data-mode="person" class="' + (S.mode === 'person' ? 'on' : '') + '">個人</button><button data-mode="group" class="' + (S.mode === 'group' ? 'on' : '') + '">分組</button></div>' +
          '<div id="m-person" ' + (S.mode === 'person' ? '' : 'hidden') + '><p class="note">每行一位學生（不填的話，遊戲中用「1號、2號…」）</p><textarea id="names" placeholder="小明&#10;小華&#10;小美">' + esc(S.names) + '</textarea></div>' +
          '<div id="m-group" ' + (S.mode === 'group' ? '' : 'hidden') + '>' + stepper('groups', 2, 10, '分成', '組') + '</div>') +
        card('👀 顯示', '<label class="chk big"><input type="checkbox" id="zhuyin"' + (S.zhuyin ? ' checked' : '') + '> 漢字加右側直式注音</label><p class="note">題庫沒寫注音時，會自動從教育部字典補上（破音字可能不準，建議題庫自己寫）。</p>' +
          '<label class="chk big"><input type="checkbox" id="hint"' + (S.showHint ? ' checked' : '') + '> 有提示的題目顯示「💡 提示」按鈕</label>' +
          '<label class="chk big"><input type="checkbox" id="sfx"' + (ZSfx.on() ? ' checked' : '') + '> 🔊 遊戲音效（按按鈕、抽號碼、掀拼塊、猜對猜錯…；寫字時不出聲）</label>') +
        card('🤫 老師偷看答案（學生看不到）', '<p>學生搶答時，拼塊還沒全部掀開，老師可以先看答案，再按「猜對」或「猜錯」。</p>' +
          '<div class="row"><button class="primary" data-a="peekqr">📱 用手機看答案（掃 QR code）</button></div><p class="note">手機會自動跟著大螢幕換題，只顯示現在這一題的答案。遊戲中也可以按上方的「📱」打開 QR code。</p>' +
          '<div class="row"><button data-a="anslist">📄 答案單（列印或用平板看）</button></div><p class="note">先把這一場的出題順序排好，列出每一題的答案；接著按「開始遊戲」就照答案單的順序出題。請在學生看不到大螢幕的時候打開（例如上課前）。</p>') +
        '</div></div>';
      bindSettings();
      refreshBankInfo();
      drawPreview();
    });
  }
  var bankInfoTimer = null;
  function refreshBankInfo() {
    clearTimeout(bankInfoTimer);
    bankInfoTimer = setTimeout(function () {
      loadBankText().then(function (txt) {
        var b = ZData.parseBank(txt), use = b.items.filter(function (it) { return S.kinds[it.type]; });
        var box = $('#bank-info'); if (!box) return;
        var cnt = { char: 0, word: 0, idiom: 0 }; b.items.forEach(function (it) { cnt[it.type]++; });
        box.innerHTML = (b.title ? '<b>' + esc(b.title) + '</b><br>' : '') + '生字 ' + cnt.char + ' 題、語詞 ' + cnt.word + ' 題、成語 ' + cnt.idiom + ' 題；這次會用 <b>' + use.length + '</b> 題' +
          '<div class="chips">' + use.slice(0, 60).map(function (it) { return '<span>' + esc(it.text) + '</span>'; }).join('') + (use.length > 60 ? '<span>…</span>' : '') + '</div>' +
          (b.errors.length ? '<div class="warn">⚠️ ' + b.errors.slice(0, 6).map(esc).join('<br>⚠️ ') + (b.errors.length > 6 ? '<br>…還有 ' + (b.errors.length - 6) + ' 個' : '') + '</div>' : '');
        var first = use[0] || b.items[0];
        if (first && (!previewItem || previewItem.text !== first.text)) { previewItem = first; drawPreview(); }
      });
    }, 200);
  }
  function bindSettings() {
    var tryPad = new Pad($('#trypad'), { size: 'auto' });
    app.onclick = function (e) {
      var t = e.target, b;
      if ((b = t.closest('[data-a]'))) { if (b.dataset.a === 'start') return startGame(); if (b.dataset.a === 'peekqr') return peekDialog(); if (b.dataset.a === 'anslist') return answerList(); return go(b.dataset.a); }
      if ((b = t.closest('[data-bank]'))) { S.useCustom = b.dataset.bank === '1'; saveS(); $$('[data-bank]').forEach(function (x) { x.classList.toggle('on', x === b); }); $('#bank-builtin').hidden = S.useCustom; $('#bank-custom').hidden = !S.useCustom; refreshBankInfo(); }
      if ((b = t.closest('[data-order]'))) { S.order = b.dataset.order; saveS(); $$('[data-order]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
      if ((b = t.closest('[data-shape]'))) { S.shape = b.dataset.shape; saveS(); $$('[data-shape]').forEach(function (x) { x.classList.toggle('on', x === b); }); drawPreview(); }
      if ((b = t.closest('[data-mode]'))) { S.mode = b.dataset.mode; saveS(); $$('[data-mode]').forEach(function (x) { x.classList.toggle('on', x === b); }); $('#m-person').hidden = S.mode !== 'person'; $('#m-group').hidden = S.mode !== 'group'; }
      if ((b = t.closest('[data-step]'))) {
        var k = b.dataset.step, lim = { ptGuess: [0, 10], ptWrite: [0, 10], ptTrace: [0, 5], ptEarly: [0, 5], groups: [2, 10] }[k];
        S[k] = Math.max(lim[0], Math.min(lim[1], (+S[k] || 0) + (+b.dataset.d))); saveS(); $('#v-' + k).textContent = S[k];
      }
      if (t.id === 'try-clr') { tryPad.clear(); $('#try-res').innerHTML = ''; }
      if (t.id === 'try-undo') tryPad.undo();
      if (t.id === 'try-go') tryJudge(tryPad);
    };
    app.onchange = function (e) {
      var t = e.target;
      if (t.id === 'bank-sel') { S.bankId = t.value; saveS(); refreshBankInfo(); }
      if (t.id === 'bank-term' || t.id === 'bank-grade') {
        if (t.id === 'bank-term') pickFirst(t.value, null); else pickFirst($('#bank-term').value, t.value);
        saveS(); $('#bank-builtin').innerHTML = bankPicker(); refreshBankInfo();
      }
      if (t.classList.contains('kind')) { S.kinds[t.value] = t.checked; saveS(); refreshBankInfo(); }
      if (t.id === 'maxq') { S.maxQ = +t.value; saveS(); }
      if (t.id === 'early') { S.early = t.checked; saveS(); }
      if (t.id === 'lockwrong') { S.lockWrong = t.checked; saveS(); }
      if (t.id === 'zhuyin') { S.zhuyin = t.checked; saveS(); drawPreview(); }
      if (t.id === 'hint') { S.showHint = t.checked; saveS(); }
      if (t.id === 'sfx' && t.checked !== ZSfx.on()) ZSfx.toggle();
      if (t.id === 'bank-file' && t.files[0]) {
        var fr = new FileReader(); fr.onload = function () { S.customText = String(fr.result); saveS(); $('#bank-text').value = S.customText; refreshBankInfo(); toast('已讀入題庫檔'); }; fr.readAsText(t.files[0], 'utf-8');
      }
      if (t.id === 'try-ch') { tryPad.clear(); tryPad.setGuide(null); $('#try-res').innerHTML = ''; }
    };
    app.oninput = function (e) {
      var t = e.target;
      if (t.id === 'size') { S.size = +t.value; saveS(); drawPreview(); }
      if (t.id === 'level') { S.level = +t.value; saveS(); $('#level-n').textContent = '第 ' + S.level + ' 級'; $('#level-t').textContent = LEVEL_TEXT[S.level]; }
      if (t.id === 'bank-text') { S.customText = t.value; saveS(); refreshBankInfo(); }
      if (t.id === 'names') { S.names = t.value; saveS(); }
    };
  }
  function tryJudge(pad) {
    var ch = (Array.from($('#try-ch').value).filter(ZData.isHan)[0]) || '';
    var res = $('#try-res');
    if (!ch) { res.innerHTML = '請先在「要寫的字」填一個國字'; return; }
    if (!pad.strokes.length) { res.innerHTML = '請先在左邊的田字格寫字'; return; }
    res.innerHTML = '判斷中…';
    getRef(ch).then(function (ref) {
      var r = ZJudge.judge(ref.data, pad.strokes, S.level);
      pad.setGuide({ ref: ref, mode: 'answer', missing: r.missing });
      var all = [];
      for (var lv = 1; lv <= 10; lv++) { var q = ZJudge.judge(ref.data, pad.strokes, lv); all.push('<span class="' + (q.pass ? 'ok' : 'ng') + '">' + lv + (q.pass ? '○' : '×') + '</span>'); }
      res.innerHTML = '<b class="' + (r.pass ? 'ok' : 'ng') + '">第 ' + S.level + ' 級：' + (r.pass ? '字形通過' : '字形不夠像') + '</b><br>相似度 ' + r.similarity + '%' + describeStrokes(r, ref) +
        '<br>寫字得分：<b>' + writeScore([r]) + ' 分</b><div class="lvrow">各級結果：' + all.join('') + '</div>';
    });
  }

  /* ---------- 標準字（含沒有筆畫資料時的字型替代） ---------- */
  var refCache = {};
  function getRef(ch) {
    if (refCache[ch]) return refCache[ch];
    return (refCache[ch] = ZData.getStrokes(ch).then(function (st) {
      if (st && st.length) return { ch: ch, data: st, n: st.length, paths: st.map(ZData.strokePath) };
      return fontReady().then(function () {
        var N = ZJudge.N, cv = document.createElement('canvas'); cv.width = cv.height = N;
        var c = cv.getContext('2d'); c.fillStyle = '#000'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = Math.round(N * 0.86) + 'px "LXGW WenKai TC", BiauKai, DFKai-SB, "標楷體", serif'; c.fillText(ch, N / 2, N / 2 + N * 0.03);
        var img = c.getImageData(0, 0, N, N).data, mask = new Uint8Array(N * N);
        for (var i = 0; i < N * N; i++) mask[i] = img[i * 4 + 3] > 110 ? 1 : 0;
        return { ch: ch, data: { __prep: ZJudge.prepareFromMask(mask) }, n: null, paths: null, mask: mask };
      });
    }));
  }
  var fontP = null;
  function fontReady() {
    if (!fontP) fontP = (document.fonts && document.fonts.load ? document.fonts.load('40px "LXGW WenKai TC"', '字').catch(function () {}) : Promise.resolve()).then(function () { return new Promise(function (r) { setTimeout(r, 30); }); });
    return fontP;
  }
  function glyphSVG(ref, cls) {
    if (ref && ref.paths) return '<svg class="glyph ' + (cls || '') + '" viewBox="0 0 2048 2048"><path d="' + ref.paths.join('') + '"/></svg>';
    return '<div class="glyph font ' + (cls || '') + '">' + esc(ref ? ref.ch : '') + '</div>';
  }

  /* ---------- 直式注音 ---------- */
  function zyHTML(z) {
    if (!z) return '<div class="zy"></div>';
    var neutral = z.charAt(0) === '˙', body = z.replace(/[˙ˊˇˋ]/g, ''), tone = (z.match(/[ˊˇˋ]/) || [''])[0];
    var syms = Array.from(body);
    return '<div class="zy n' + syms.length + '">' + (neutral ? '<i class="dot">˙</i>' : '') + '<span class="syms">' + syms.map(function (s) { return '<i>' + s + '</i>'; }).join('') + (tone ? '<i class="tone">' + tone + '</i>' : '') + '</span></div>';
  }

  /* ================= 田字格寫字板 ================= */
  function Pad(host, opts) {
    this.host = host; this.opts = opts || {}; this.strokes = []; this.cur = null; this.enabled = true; this.guide = null;
    host.classList.add('pad');
    host.innerHTML = '<canvas></canvas>';
    this.cv = host.querySelector('canvas');
    var self = this;
    this.cv.addEventListener('pointerdown', function (e) {
      if (!self.enabled) return;
      e.preventDefault(); self.cv.setPointerCapture(e.pointerId);
      self.cur = [self.pt(e)]; self.strokes.push(self.cur); self.draw();
    });
    this.cv.addEventListener('pointermove', function (e) {
      if (!self.cur) return; e.preventDefault();
      var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      evs.forEach(function (ev) { self.cur.push(self.pt(ev)); });
      self.draw();
    });
    var end = function () { if (self.cur) { self.cur = null; self.draw(); if (self.opts.onChange) self.opts.onChange(); } };
    this.cv.addEventListener('pointerup', end); this.cv.addEventListener('pointercancel', end);
    if (window.ResizeObserver) { this.ro = new ResizeObserver(function () { self.fit(); }); this.ro.observe(host); }
    this.fit();
  }
  Pad.prototype.pt = function (e) { var r = this.cv.getBoundingClientRect(); return [Math.max(-0.05, Math.min(1.05, (e.clientX - r.left) / r.width)), Math.max(-0.05, Math.min(1.05, (e.clientY - r.top) / r.height))]; };
  Pad.prototype.fit = function () {
    var r = this.host.getBoundingClientRect(), s = Math.floor(Math.min(r.width, r.height || r.width));
    if (s < 10) return;
    var dpr = window.devicePixelRatio || 1;
    this.cv.style.width = this.cv.style.height = s + 'px';
    if (this.cv.width !== Math.round(s * dpr)) { this.cv.width = this.cv.height = Math.round(s * dpr); }
    this.draw();
  };
  Pad.prototype.clear = function () { this.strokes = []; this.draw(); };
  Pad.prototype.undo = function () { this.strokes.pop(); this.draw(); };
  Pad.prototype.setGuide = function (g) { this.guide = g; this.draw(); };
  Pad.prototype.draw = function () {
    var c = this.cv.getContext('2d'), W = this.cv.width;
    if (!W) return;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, W);
    // 田字格
    c.strokeStyle = '#2e9d58'; c.lineWidth = Math.max(2, W * 0.012); c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, W - c.lineWidth, W - c.lineWidth);
    c.setLineDash([W * 0.025, W * 0.02]); c.lineWidth = Math.max(1, W * 0.005); c.strokeStyle = '#7cc596';
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, W); c.moveTo(0, W / 2); c.lineTo(W, W / 2); c.stroke(); c.setLineDash([]);
    var g = this.guide;
    if (g && g.mode === 'gray') this.drawRef(c, W, g.ref, '#cfcfcf', null);
    // 學生筆跡
    c.strokeStyle = '#1b1b1b'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = W * 0.032;
    this.strokes.forEach(function (st) {
      c.beginPath(); c.moveTo(st[0][0] * W, st[0][1] * W);
      if (st.length === 1) c.lineTo(st[0][0] * W + 0.5, st[0][1] * W + 0.5);
      for (var i = 1; i < st.length; i++) c.lineTo(st[i][0] * W, st[i][1] * W);
      c.stroke();
    });
    if (g && g.mode === 'answer') this.drawRef(c, W, g.ref, 'rgba(225,30,40,.45)', g.missing);
  };
  Pad.prototype.drawRef = function (c, W, ref, color, missing) {
    if (!ref) return;
    c.save();
    if (ref.paths && window.Path2D) {
      c.scale(W / 2048, W / 2048);
      ref.paths.forEach(function (d, i) { c.fillStyle = missing && missing.indexOf(i) >= 0 ? 'rgba(255,140,0,.85)' : color; c.fill(new Path2D(d)); });
    } else {
      c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = Math.round(W * 0.86) + 'px "LXGW WenKai TC", BiauKai, DFKai-SB, serif'; c.fillText(ref.ch, W / 2, W / 2 + W * 0.03);
    }
    c.restore();
  };

  /* ================= 拼塊 ================= */
  function makePieces(W, H, shape, size) {
    var c = Math.min(W, H) / (size + 1), cols = Math.max(1, Math.round(W / c)), rows = Math.max(1, Math.round(H / c));
    var cw = W / cols, ch = H / rows, out = [];
    if (shape === 'triangle') {
      var a = c * 1.25, th = a * Math.sqrt(3) / 2, R = Math.ceil(H / th), K = Math.ceil(W / (a / 2)) + 1;
      for (var r = 0; r < R; r++) for (var k = -1; k <= K; k++) {
        var x = k * a / 2, y0 = r * th, y1 = y0 + th, up = (k + r) % 2 === 0;
        var pts = up ? [[x, y1], [x + a / 2, y0], [x + a, y1]] : [[x, y0], [x + a, y0], [x + a / 2, y1]];
        var area = clipArea(pts, W, H), full = a * th / 2;
        if (area < full * 0.3) continue;
        var cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3 + (up ? th * 0.08 : -th * 0.05);
        out.push({ kind: 'poly', pts: pts, cx: Math.max(a * 0.2, Math.min(W - a * 0.2, cx)), cy: Math.max(th * 0.25, Math.min(H - th * 0.2, cy)), fs: a * 0.28 });
      }
    } else if (shape === 'jigsaw') {
      var Hs = [], Vs = [], rr, cc;
      for (rr = 0; rr <= rows; rr++) { Hs.push([]); for (cc = 0; cc < cols; cc++) Hs[rr].push(Math.random() < 0.5 ? 1 : -1); }
      for (rr = 0; rr < rows; rr++) { Vs.push([]); for (cc = 0; cc <= cols; cc++) Vs[rr].push(Math.random() < 0.5 ? 1 : -1); }
      for (rr = 0; rr < rows; rr++) for (cc = 0; cc < cols; cc++) {
        var x0 = cc * cw, y0j = rr * ch, x1 = x0 + cw, y1j = y0j + ch, d = 'M' + f(x0) + ' ' + f(y0j);
        d += rr === 0 ? 'L' + f(x1) + ' ' + f(y0j) : knob(x0, y0j, x1, y0j, Hs[rr][cc]);
        d += cc === cols - 1 ? 'L' + f(x1) + ' ' + f(y1j) : knob(x1, y0j, x1, y1j, Vs[rr][cc + 1]);
        d += rr === rows - 1 ? 'L' + f(x0) + ' ' + f(y1j) : knob(x1, y1j, x0, y1j, -Hs[rr + 1][cc]);
        d += cc === 0 ? 'Z' : knob(x0, y1j, x0, y0j, -Vs[rr][cc]) + 'Z';
        out.push({ kind: 'path', d: d, cx: x0 + cw / 2, cy: y0j + ch / 2, fs: Math.min(cw, ch) * 0.38 });
      }
    } else {
      for (var r2 = 0; r2 < rows; r2++) for (var c2 = 0; c2 < cols; c2++) {
        var px = c2 * cw, py = r2 * ch;
        if (shape === 'circle') out.push({ kind: 'circle', cx: px + cw / 2, cy: py + ch / 2, r: Math.hypot(cw, ch) / 2 + 0.5, fs: Math.min(cw, ch) * 0.42 });
        else out.push({ kind: shape === 'fog' ? 'fog' : 'rect', x: px, y: py, w: cw, h: ch, cx: px + cw / 2, cy: py + ch / 2, fs: Math.min(cw, ch) * 0.42 });
      }
    }
    out.forEach(function (p, i) { p.no = i + 1; });
    return out;
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function knob(x0, y0, x1, y1, s) {
    // 從 (x0,y0) 到 (x1,y1) 的邊，中間凸出一個拼圖卡榫；s=1 往右手邊凸、-1 往左手邊凸
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = -uy * s, ny = ux * s;
    function P(t, o) { return f(x0 + ux * t * L + nx * o * L) + ' ' + f(y0 + uy * t * L + ny * o * L); }
    return 'L' + P(0.36, 0) + 'C' + P(0.42, 0.02) + ' ' + P(0.26, 0.24) + ' ' + P(0.5, 0.24) + 'C' + P(0.74, 0.24) + ' ' + P(0.58, 0.02) + ' ' + P(0.64, 0) + 'L' + P(1, 0);
  }
  function clipArea(pts, W, H) {
    // 多邊形和 [0,W]x[0,H] 的交集面積（Sutherland–Hodgman）
    var poly = pts.slice();
    [[0, 1, 0], [0, -1, W], [1, 1, 0], [1, -1, H]].forEach(function (e) {
      var ax = e[0], sgn = e[1], off = e[2], res = [];
      var inside = function (p) { return sgn * p[ax] + off >= 0; };
      for (var i = 0; i < poly.length; i++) {
        var A = poly[i], B = poly[(i + 1) % poly.length], ia = inside(A), ib = inside(B);
        if (ia) res.push(A);
        if (ia !== ib) { var lim = -off / sgn, t = (lim - A[ax]) / (B[ax] - A[ax]); res.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
      }
      poly = res;
    });
    var s = 0; for (var i = 0; i < poly.length; i++) { var p = poly[i], q = poly[(i + 1) % poly.length]; s += p[0] * q[1] - q[0] * p[1]; }
    return Math.abs(s) / 2;
  }
  var COLORS = ['#ff8a65', '#ffb74d', '#ffd54f', '#aed581', '#4dd0e1', '#64b5f6', '#9575cd', '#f06292', '#81c784', '#ffcc80', '#90caf9', '#ce93d8'];
  function piecesSVG(pieces, W, H, gone, k) {
    var minF = 16 / (k || 1);
    var s = '<svg class="masks" viewBox="0 0 ' + f(W) + ' ' + f(H) + '" preserveAspectRatio="none">';
    pieces.forEach(function (p, i) {
      if (p.kind === 'fog') return;
      var col = COLORS[(p.no * 7) % COLORS.length], g = '<g class="pc' + (gone && gone[p.no] ? ' gone' : '') + '" data-no="' + p.no + '">';
      if (p.kind === 'rect') g += '<rect x="' + f(p.x) + '" y="' + f(p.y) + '" width="' + f(p.w) + '" height="' + f(p.h) + '" fill="' + col + '"/>';
      else if (p.kind === 'circle') g += '<circle cx="' + f(p.cx) + '" cy="' + f(p.cy) + '" r="' + f(p.r) + '" fill="' + col + '"/>';
      else if (p.kind === 'poly') g += '<polygon points="' + p.pts.map(function (q) { return f(q[0]) + ',' + f(q[1]); }).join(' ') + '" fill="' + col + '"/>';
      else g += '<path d="' + p.d + '" fill="' + col + '"/>';
      g += '<text x="' + f(p.cx) + '" y="' + f(p.cy) + '" font-size="' + f(Math.max(minF, p.fs)) + '">' + p.no + '</text></g>';
      s += g;
    });
    // 圓形：後面的圓會蓋住前面圓的號碼，號碼另外畫在最上層
    if (pieces.length && pieces[0].kind === 'circle') {
      s += '<g class="labels">' + pieces.map(function (p) { return '<text class="lb' + (gone && gone[p.no] ? ' gone' : '') + '" data-no="' + p.no + '" x="' + f(p.cx) + '" y="' + f(p.cy) + '" font-size="' + f(Math.max(minF, p.fs)) + '">' + p.no + '</text>'; }).join('') + '</g>';
    }
    s += '</svg>';
    var fog = pieces.filter(function (p) { return p.kind === 'fog'; });
    if (fog.length) s += '<div class="fogs">' + fog.map(function (p) { return '<div class="fog' + (gone && gone[p.no] ? ' gone' : '') + '" data-no="' + p.no + '" style="left:' + f(p.x / W * 100) + '%;top:' + f(p.y / H * 100) + '%;width:' + f((p.w + 0.3) / W * 100) + '%;height:' + f((p.h + 0.3) / H * 100) + '%;font-size:' + f(Math.max(16, p.fs * (k || 1))) + 'px"><span>' + p.no + '</span></div>'; }).join('') + '</div>';
    return s;
  }

  // 字＋注音（題目顯示）
  function rowsOf(n, r) { var per = Math.ceil(n / r), out = []; for (var i = 0; i < n; i += per) out.push([i, Math.min(n, i + per)]); return out; }
  function targetHTML(item, refs, zhuyin, r) {
    return '<div class="target' + (zhuyin ? ' withzy' : '') + '">' + rowsOf(item.chars.length, r || 1).map(function (rg) {
      var h = '';
      for (var i = rg[0]; i < rg[1]; i++) h += '<div class="tc">' + glyphSVG(refs[i]) + (zhuyin ? zyHTML(item.zy && item.zy[i]) : '') + '</div>';
      return '<div class="trow">' + h + '</div>';
    }).join('') + '</div>';
  }
  // 題目區的大小，以「一個字＝100」為單位；比例固定，所以換螢幕大小時拼塊不用重排
  // 字多的時候（例如成語）自動排成兩行，讓字盡量大
  function unitBox(n, zhuyin, W, H) {
    var unit = 1 + (zhuyin ? 0.42 : 0), gap = 0.06, best = null;
    for (var r = 1; r <= Math.min(3, n); r++) {
      var per = Math.ceil(n / r), rr = Math.ceil(n / per);
      var U = { w: 100 * (per * unit + (per - 1) * gap) + 16, h: 100 * rr + 8 * (rr - 1) + 16, r: rr };
      U.k = Math.min(W / U.w, H / U.h);
      if (!best || U.k > best.k * 1.08) best = U;
    }
    return best;
  }
  function tboxHTML(item, refs, zhuyin, pieces, U, gone, W, H) {
    var k = Math.min(W / U.w, H / U.h);
    return '<div class="tbox" style="width:' + f(U.w * k) + 'px;height:' + f(U.h * k) + 'px;--s:' + f(100 * k) + 'px">' + targetHTML(item, refs, zhuyin, U.r) + piecesSVG(pieces, U.w, U.h, gone, k) + '</div>';
  }

  /* ---------- 設定頁預覽 ---------- */
  function drawPreview() {
    var box = $('#preview'); if (!box) { return; }
    var item = previewItem || { chars: ['狐'], zy: ['ㄏㄨˊ'], text: '狐' };
    Promise.all(item.chars.map(getRef)).then(function (refs) {
      var W = box.clientWidth, H = box.clientHeight;
      if (!W || !H) return;
      var U = unitBox(item.chars.length, S.zhuyin, W * 0.98, H * 0.96), pieces = makePieces(U.w, U.h, S.shape, S.size);
      box.innerHTML = tboxHTML(item, refs, S.zhuyin, pieces, U, { 1: 1, 3: 1 }, W * 0.98, H * 0.96);
      var n = $('#size-n'); if (n) n.textContent = '約 ' + pieces.length + ' 塊';
    });
  }

  /* ================= 遊戲 ================= */
  function makePlayers() {
    if (S.mode === 'group') { var a = []; for (var i = 1; i <= S.groups; i++) a.push({ name: '第' + i + '組', score: 0 }); return a; }
    var names = (S.names || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!names.length) for (var j = 1; j <= 6; j++) names.push(j + '號');
    return names.map(function (n) { return { name: n, score: 0 }; });
  }
  function loading(msg) { var o = $('#loading') || document.createElement('div'); o.id = 'loading'; o.className = 'overlay'; o.innerHTML = '<div class="dialog"><div class="spin"></div><p>' + esc(msg) + '</p></div>'; document.body.appendChild(o); return o; }
  function startGame() {
    var ld = loading('準備題目…');
    var plan = PLAN; PLAN = null;
    if (plan && plan.key !== planKey()) { toast('答案單排好之後設定有改過，這一場重新排題目順序（答案單不適用）', 4500); plan = null; }
    (plan ? Promise.resolve(plan) : buildItems()).then(function (r) {
      var bank = r.bank, items = r.items;
      if (!items.length) { ld.remove(); toast(bank.items.length ? '勾選的題型沒有題目，請到設定頁勾選生字／語詞／成語' : '題庫裡沒有題目，請到設定頁選擇或貼上題庫', 3500); go('settings'); return; }
      if (localStorage.getItem('zhezi-peek-used')) peekOn();
      var zp = S.zhuyin ? ZData.fillZhuyin({ items: items }).catch(function () { toast('自動注音的字典讀不到，沒寫注音的題目先不顯示注音', 3500); }) : Promise.resolve();
      return zp.then(function () {
        var chars = []; items.forEach(function (it) { it.chars.forEach(function (c) { if (chars.indexOf(c) < 0) chars.push(c); }); });
        var done = 0;
        return Promise.all(chars.map(function (c) { return getRef(c).then(function (r) { done++; var p = $('#loading p'); if (p) p.textContent = '準備標準字 ' + done + '／' + chars.length; return r; }); })).then(function () {
          G = { title: bank.title || '遮字猜猜看', items: items, qi: -1, players: makePlayers(), log: [], phase: 'mask' };
          ld.remove();
          nextQuestion();
        });
      });
    }).catch(function (e) { ld.remove(); toast('題庫讀取失敗：' + e.message, 4000); });
  }
  // 排好這一場的題目（答案單和開始遊戲共用）
  var PLAN = null;
  function planKey() { return JSON.stringify([S.useCustom, S.useCustom ? S.customText : S.bankId, S.kinds, S.order, S.maxQ]); }
  function buildItems() {
    return banksReady.then(loadBankText).then(function (txt) {
      var bank = ZData.parseBank(txt);
      var items = bank.items.filter(function (it) { return S.kinds[it.type]; });
      if (S.order === 'random') items = shuffle(items);
      if (+S.maxQ) items = items.slice(0, +S.maxQ);
      return { key: planKey(), bank: bank, items: items };
    });
  }
  function answerList() {
    var w = null; try { w = window.open('', '_blank'); } catch (e) {}
    buildItems().then(function (r) {
      if (!r.items.length) { if (w) w.close(); toast('題庫裡沒有可以出的題目', 3000); return; }
      PLAN = r;
      var html = answerListHTML(r.bank.title || '遮字猜猜看', r.items);
      if (w && !w.closed) { w.document.open(); w.document.write(html); w.document.close(); }
      else download('遮字猜猜看_答案單.html', html);
      toast('答案單排好了！接著按「▶ 開始遊戲」就照答案單的順序出題', 4500);
    }).catch(function (e) { if (w) w.close(); toast('題庫讀取失敗：' + e.message, 4000); });
  }
  function answerListHTML(title, items) {
    var d = new Date(), ds = (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    var rows = items.map(function (it, i) {
      return '<tr><td class="no">' + (i + 1) + '</td><td class="ans">' + esc(it.text) + '</td><td class="zy">' + esc((it.zy || []).filter(Boolean).join('　')) + '</td><td>' + ZData.TYPE_NAME[it.type] + '</td><td class="hint">' + esc(it.hint || '') + '</td><td class="ck"></td></tr>';
    }).join('');
    return '<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>答案單－' + esc(title) + '</title>' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=LXGW+WenKai+TC&display=swap"><style>' +
      'body{font-family:"LXGW WenKai TC","Kaiti TC","BiauKai","DFKai-SB",serif;margin:0;padding:14px 16px;color:#2a2118;font-size:18px}' +
      'h1{font-size:1.5em;margin:.1em 0}.sub{color:#7a6a58;margin:.2em 0 .7em}.bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center}' +
      'button{font:inherit;font-size:1.05em;padding:.4em 1em;border-radius:12px;border:2px solid #e8743b;background:#e8743b;color:#fff;cursor:pointer}' +
      'table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border:1.5px solid #c9a66b;padding:.25em .5em;text-align:left;vertical-align:middle}th{background:#fff1dc}' +
      'td.no{width:3em;text-align:center;font-weight:700}td.ans{font-size:2em;white-space:nowrap}td.zy{white-space:nowrap}td.hint{color:#5a4a38}td.ck{width:5em}' +
      '@media print{.bar button{display:none}body{padding:0;font-size:14pt}tr{break-inside:avoid}}</style></head><body>' +
      '<div class="bar"><h1>🤫 答案單：' + esc(title) + '</h1><button onclick="print()">🖨️ 列印</button></div>' +
      '<p class="sub">共 ' + items.length + ' 題，照這個順序出題（' + ds + ' 排好）。回到遊戲按「▶ 開始遊戲」就照這個順序；如果設定改過，順序會重新排。</p>' +
      '<table><tr><th>題</th><th>答案</th><th>注音</th><th>類型</th><th>提示</th><th>猜對的人</th></tr>' + rows + '</table></body></html>';
  }

  /* ---------- 老師手機看答案 ---------- */
  var ROOM = localStorage.getItem('zhezi-room');
  if (!ROOM) { ROOM = ZPeek.newCode(); try { localStorage.setItem('zhezi-room', ROOM); } catch (e) {} }
  var peekNet = null, peekSt = 'off', phoneAt = 0, peekSig = '';
  function peekOn() {
    if (peekNet) return;
    peekNet = ZPeek.connect({ room: ROOM, onStatus: function (s) { peekSt = s; if (s === 'online') { peekSig = ''; pushPeek(); } peekBadge(); }, onPing: function () { phoneAt = Date.now(); peekBadge(); } });
  }
  setInterval(function () { if (peekNet) peekBadge(); }, 5000);
  function phoneOn() { return Date.now() - phoneAt < 40000; }
  function peekBadge() {
    var b = $('.peekbtn');
    if (b) { b.classList.toggle('on', phoneOn()); b.textContent = phoneOn() ? '📱 手機✓' : '📱'; b.title = phoneOn() ? '老師手機已連上，正在顯示答案' : '用手機看答案'; }
    var st = $('#peek-st');
    if (st) st.innerHTML = phoneOn() ? '<b class="ok">✅ 老師手機已連上！可以按「關閉」了</b>' : peekSt === 'online' ? '大螢幕已連線，等手機掃描…' : peekSt === 'offline' ? '<b class="ng">⚠️ 連不上網路，請檢查網路，或改用「答案單」</b>' : '連線中…';
  }
  function pushPeek() {
    if (!peekNet) return;
    var d = G ? { title: G.title, qi: G.qi, total: G.items.length, phase: G.phase, items: G.items.map(function (it) { return { t: it.text, z: it.zy || null, h: it.hint || '', k: ZData.TYPE_NAME[it.type] }; }) } : { idle: true };
    var sig = JSON.stringify(d); if (sig === peekSig) return; peekSig = sig;
    d.at = Date.now(); peekNet.pubState(d);
  }
  function peekDialog() {
    peekOn(); try { localStorage.setItem('zhezi-peek-used', '1'); } catch (e) {}
    var o = document.createElement('div'); o.className = 'overlay peekov';
    function draw() {
      var url = ZPeek.teacherUrl(ROOM), qr = qrcode(0, 'M'); qr.addData(url); qr.make();
      o.innerHTML = '<div class="dialog"><h2>📱 老師用手機看答案</h2>' +
        '<div class="peekbody"><div class="qr">' + qr.createSvgTag({ cellSize: 6, margin: 1, scalable: true }) + '</div>' +
        '<div class="peektxt"><p>請用<b>老師自己的手機</b>掃這個 QR code。手機上會顯示現在這一題的答案，跟著大螢幕自動換題。</p>' +
        '<p class="note">房號 <b class="room">' + ROOM + '</b><br><span class="url">' + esc(url) + '</span></p>' +
        '<p id="peek-st"></p>' +
        '<p class="note">⚠️ 掃完請馬上按「關閉」，免得學生也掃到。<br>這台電腦下次不用再掃：手機把那個網頁留著或加入書籤就可以。</p></div></div>' +
        '<button class="big primary" data-k="close">✅ 掃好了，關閉</button><button data-k="new">🔄 換一個新的 QR code（以前掃過的手機就看不到答案）</button></div>';
      peekBadge();
    }
    draw(); document.body.appendChild(o);
    o.onclick = function (e) {
      var b = e.target.closest('[data-k]'); if (!b) return;
      if (b.dataset.k === 'close') o.remove();
      else { ROOM = ZPeek.newCode(); try { localStorage.setItem('zhezi-room', ROOM); } catch (er) {} if (peekNet) peekNet.close(); peekNet = null; phoneAt = 0; peekSig = ''; peekOn(); draw(); }
    };
  }

  function nextQuestion() {
    G.qi++;
    if (G.qi < G.items.length) ZSfx.play('start');
    if (G.qi >= G.items.length) { G.phase = 'end'; go('end'); return; }
    var it = G.items[G.qi];
    G.q = { item: it, pieces: null, gone: {}, pool: null, locked: {}, who: null, guessOK: false, pads: null, res: null, trace: null, hintShown: false, shape: S.shape, size: S.size, zhuyin: S.zhuyin, earned: { guess: 0, write: null, trace: null } };
    G.phase = 'mask';
    Promise.all(it.chars.map(getRef)).then(function (refs) { G.q.refs = refs; go('game'); });
  }
  function renderGame() {
    var q = G.q;
    app.innerHTML = '<div class="game">' +
      '<div class="gtop"><div class="gtitle">' + esc(G.title) + '</div><div class="gq">第 ' + (G.qi + 1) + ' 題／共 ' + G.items.length + ' 題　<span class="tag">' + ZData.TYPE_NAME[q.item.type] + '・' + q.item.chars.length + ' 個字</span></div><button class="sfxbtn" data-sfx>' + sfxLabel() + '</button><button class="peekbtn" data-g="peekqr" title="用手機看答案">📱</button><button class="pausebtn" data-g="pause">⏸ 暫停</button></div>' +
      '<div class="gmain"><div class="board" id="board"></div><aside class="side" id="side"></aside></div></div>';
    app.onclick = onGameClick;
    layoutGame();
  }
  function layoutGame() {
    var q = G.q, board = $('#board'); if (!board) return;
    var W = board.clientWidth, H = board.clientHeight;
    if (G.phase === 'mask' || G.phase === 'ask') {
      if (!q.pieces) { q.U = unitBox(q.item.chars.length, q.zhuyin, W * 0.97, H * 0.95); q.pieces = makePieces(q.U.w, q.U.h, q.shape, q.size); q.pool = q.pieces.map(function (p) { return p.no; }); }
      board.innerHTML = tboxHTML(q.item, q.refs, q.zhuyin, q.pieces, q.U, q.gone, W * 0.97, H * 0.95);
    } else {
      renderWriteBoard(board, W, H);
    }
    renderSide();
  }
  function revealedRatio() { var q = G.q; return Object.keys(q.gone).length / q.pieces.length; }

  // 寫字區
  function renderWriteBoard(board, W, H) {
    var q = G.q, n = q.item.chars.length, zy = q.zhuyin;
    var U = unitBox(n, zy, W * 0.96, H * 0.92), s = Math.floor(100 * U.k);
    var keep = q.pads ? q.pads.map(function (p) { return p.strokes; }) : null;
    board.innerHTML = '<div class="writes" style="--s:' + s + 'px">' + rowsOf(n, U.r).map(function (rg) {
      var h = '';
      for (var i = rg[0]; i < rg[1]; i++) h += '<div class="wc"><div class="wpad" style="width:' + s + 'px;height:' + s + 'px" data-i="' + i + '"></div>' + (zy ? zyHTML(q.item.zy && q.item.zy[i]) : '') + '</div>';
      return '<div class="wrow">' + h + '</div>';
    }).join('') + '</div>';
    var canWrite = G.phase === 'write' || G.phase === 'trace';
    q.pads = $$('.wpad', board).map(function (el, i) {
      var p = new Pad(el, {});
      if (keep && keep[i]) p.strokes = keep[i];
      p.enabled = canWrite;
      if (G.phase === 'judged') p.setGuide({ ref: q.refs[i], mode: 'answer', missing: q.res && q.res.per[i] ? q.res.per[i].missing : null });
      else if (G.phase === 'trace' || G.phase === 'traced') p.setGuide({ ref: q.refs[i], mode: 'gray' });
      else if (G.phase === 'answer') p.setGuide({ ref: q.refs[i], mode: 'answer' });
      else p.draw();
      return p;
    });
  }

  function playerBtns(filter) {
    return '<div class="pbtns">' + G.players.map(function (p, i) {
      var locked = G.q.locked[i];
      return '<button class="pbtn' + (locked ? ' locked' : '') + '" data-pick="' + i + '"' + (locked ? ' disabled' : '') + '>' + esc(p.name) + (locked ? '<small>猜錯了</small>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function scoreboard() {
    var max = Math.max.apply(null, G.players.map(function (p) { return p.score; }).concat([1]));
    return '<div class="scores"><h4>🏅 計分板</h4>' + G.players.map(function (p, i) {
      return '<div class="srow' + (G.q.who === i ? ' cur' : '') + '"><span class="sn">' + esc(p.name) + '</span><span class="sbar"><i style="width:' + (100 * p.score / max) + '%"></i></span><b>' + p.score + '</b><button data-adj="' + i + '" data-d="-1">－</button><button data-adj="' + i + '" data-d="1">＋</button></div>';
    }).join('') + '</div>';
  }
  function renderSide() {
    var q = G.q, side = $('#side'), h = '', who = q.who != null ? G.players[q.who] : null;
    if (G.phase === 'mask') {
      var left = q.pool.length;
      h += '<div class="drawbox"><button class="draw" data-g="draw"' + (left ? '' : ' disabled') + '>🎲 抽號碼</button><div class="left">號碼池還剩 <b>' + left + '</b> 個</div>' +
        '<div class="pool">' + q.pool.slice().sort(function (a, b) { return a - b; }).map(function (n) { return '<button data-flip="' + n + '">' + n + '</button>'; }).join('') + '</div></div>' +
        '<button class="buzz" data-g="ask">✋ 有人搶答</button>' +
        '<div class="row2">' + (S.showHint && q.item.hint ? '<button data-g="hint">💡 提示</button>' : '') + '<button data-g="all">👀 全部掀開</button></div>' +
        (q.hintShown ? '<div class="hint">💡 ' + esc(q.item.hint) + '</div>' : '') +
        (left === 0 || Object.keys(q.gone).length === q.pieces.length ? '<button class="primary" data-g="skipq">⏭ 沒人猜到，下一題</button>' : '');
    } else if (G.phase === 'ask') {
      if (q.who == null) h += '<h3 class="sh">誰舉手了？點他的名字</h3>' + playerBtns() + '<button data-g="cancelask">↩ 取消</button>';
      else h += '<h3 class="sh">請 <span class="who">' + esc(who.name) + '</span> 說出答案</h3><div class="row2 big2"><button class="ok" data-g="right">✅ 猜對</button><button class="ng" data-g="wrong">❌ 猜錯</button></div><button data-g="cancelask">↩ 取消，選別人</button>';
    } else if (G.phase === 'write') {
      h += '<div class="got">✅ ' + esc(who.name) + ' 猜對了！+' + q.earned.guess + ' 分</div><h3 class="sh">請 <span class="who">' + esc(who.name) + '</span> 到田字格把字寫出來</h3>' +
        '<div class="row2"><button data-g="undo">↶ 復原一筆</button><button data-g="clear">🧽 全部清除</button></div>' +
        '<button class="primary bigbtn" data-g="donewrite">✍️ 寫好了</button><button class="ghost" data-g="skipwrite">不寫了，直接公布答案</button>';
    } else if (G.phase === 'wait') {
      h += '<div class="got">✍️ ' + esc(who.name) + ' 寫好了</div><p class="note">請老師按「公布答案」</p><button class="primary bigbtn" data-g="publish">📢 公布答案</button>';
    } else if (G.phase === 'answer') {
      h += '<div class="got">📢 答案：<span class="ans">' + esc(q.item.text) + '</span></div>' + (who ? '' : '<p class="note">這一題沒有人猜到。</p>') + '<button class="primary bigbtn" data-g="next">➡️ 下一題</button>';
    } else if (G.phase === 'judged') {
      var r = q.res;
      h += '<div class="got">📢 答案：<span class="ans">' + esc(q.item.text) + '</span></div>' +
        '<div class="judge ' + (r.score > 0 ? 'ok' : 'ng') + '"><div class="jt">' + (r.empty ? '沒有寫字' : r.pass ? (r.errors ? '字形對，但筆畫有錯' : '寫對了！') : '字形不夠像') + '</div>' + r.per.map(function (x, i) { return '<div class="jl">「' + esc(q.item.chars[i]) + '」相似度 ' + x.similarity + '%' + describeStrokes(x, q.refs[i]) + '</div>'; }).join('') +
        '<div class="jl small">嚴謹度第 ' + S.level + ' 級；紅色是正確的字，橘色是少寫的筆畫</div></div>' +
        '<div class="wscore">寫字得分 <button data-g="wminus">－</button><b>' + q.earned.write + '</b><button data-g="wplus">＋</button> 分</div>' +
        (q.earned.write === 0 && S.ptTrace > 0 && !r.empty ? '<button class="trace" data-g="trace">✏️ 補寫加分（照灰色字寫一次）</button>' : '') +
        '<button class="primary bigbtn" data-g="next">➡️ 下一題</button>';
    } else if (G.phase === 'trace') {
      h += '<h3 class="sh">✏️ 補寫：請 <span class="who">' + esc(who.name) + '</span> 照著淺灰色的字寫一次</h3><p class="note">只有一次機會。超出灰色筆畫不到 30%，多寫、少寫加起來不到 3 筆，就加 ' + S.ptTrace + ' 分。</p>' +
        '<div class="row2"><button data-g="undo">↶ 復原一筆</button><button data-g="clear">🧽 全部清除</button></div><button class="primary bigbtn" data-g="donetrace">✍️ 寫好了</button><button class="ghost" data-g="canceltrace">不補寫了</button>';
    } else if (G.phase === 'traced') {
      var t = q.trace;
      h += '<div class="judge ' + (t.pass ? 'ok' : 'ng') + '"><div class="jt">' + (t.pass ? '補寫成功！+' + S.ptTrace + ' 分' : '補寫沒有過，0 分') + '</div>' + t.per.map(function (x, i) { return '<div class="jl">「' + esc(q.item.chars[i]) + '」超出灰色筆畫 ' + Math.round(x.outside * 100) + '%' + (x.nRef ? '，寫了 ' + x.nStu + ' 筆（標準 ' + x.nRef + ' 筆）' : '') + (x.errors ? '，筆畫錯 ' + x.errors + ' 筆' : '') + '</div>'; }).join('') + '</div>' +
        '<div class="wscore">補寫得分 <button data-g="tminus">－</button><b>' + q.earned.trace + '</b><button data-g="tplus">＋</button> 分</div>' +
        '<button class="primary bigbtn" data-g="next">➡️ 下一題</button>';
    }
    side.innerHTML = '<div class="sidetop">' + h + '</div>' + scoreboard();
    pushPeek(); peekBadge();
  }
  function describeStrokes(r, ref) {
    if (!ref || ref.n == null) return '（這個字沒有標準筆畫資料，只比對字形）';
    var s = '，寫了 ' + r.nStu + ' 筆（標準 ' + r.nRef + ' 筆）';
    var parts = [];
    if (r.missing && r.missing.length) parts.push('少寫第 ' + r.missing.map(function (i) { return i + 1; }).join('、') + ' 筆');
    if (r.extra && r.extra.length) parts.push('多寫 ' + r.extra.length + ' 筆');
    if (r.nStu < r.nRef && !(r.missing && r.missing.length)) parts.push('有筆畫連在一起寫');
    if (parts.length) s += '：' + parts.join('、');
    if (r.errors && r.pass) s += '，扣 ' + r.errors + ' 分';
    return s;
  }
  function writeScore(per) {
    if (!per.length || per.some(function (r) { return !r.pass; })) return 0;
    var err = per.reduce(function (a, r) { return a + r.errors; }, 0);
    return Math.max(0, S.ptWrite - err);
  }
  function addScore(i, d) { if (i == null) return; G.players[i].score = Math.max(0, G.players[i].score + d); }

  function onGameClick(e) {
    var t = e.target, b, q = G.q;
    if ((b = t.closest('[data-adj]'))) { addScore(+b.dataset.adj, +b.dataset.d); renderSide(); return; }
    if ((b = t.closest('[data-flip]'))) { if (G.phase === 'mask') flip(+b.dataset.flip); return; }
    if ((b = t.closest('.pc,.fog,.lb')) && G.phase === 'mask') { flip(+b.dataset.no); return; }
    if ((b = t.closest('[data-pick]'))) { q.who = +b.dataset.pick; renderSide(); return; }
    b = t.closest('[data-g]'); if (!b) return;
    var a = b.dataset.g;
    if (a === 'pause') return pause();
    if (a === 'peekqr') return peekDialog();
    if (a === 'draw') return drawNumber();
    if (a === 'all') { q.pieces.forEach(function (p) { q.gone[p.no] = 1; }); q.pool = []; layoutGame(); return; }
    if (a === 'hint') { q.hintShown = true; renderSide(); return; }
    if (a === 'ask') { G.phase = 'ask'; q.who = null; renderSide(); return; }
    if (a === 'cancelask') { if (q.who != null && G.phase === 'ask') { q.who = null; renderSide(); return; } G.phase = 'mask'; q.who = null; renderSide(); return; }
    if (a === 'wrong') { if (S.lockWrong) q.locked[q.who] = 1; G.log.push({ qi: G.qi, who: q.who, wrong: true }); q.who = null; G.phase = 'mask'; toast('猜錯了，繼續掀開吧！'); renderSide(); return; }
    if (a === 'right') {
      var pts = S.ptGuess + (S.early && revealedRatio() < 0.5 ? S.ptEarly : 0);
      q.earned.guess = pts; addScore(q.who, pts); G.phase = 'write'; layoutGame(); return;
    }
    if (a === 'undo') { lastPad(q).undo(); return; }
    if (a === 'clear') { q.pads.forEach(function (p) { p.clear(); }); return; }
    if (a === 'donewrite') {
      if (!q.pads.some(function (p) { return p.strokes.length; })) { toast('田字格還是空的喔'); return; }
      q.pads.forEach(function (p) { p.enabled = false; }); G.phase = 'wait'; renderSide(); return;
    }
    if (a === 'skipwrite') { G.phase = 'answer'; q.earned.write = 0; layoutGame(); return; }
    if (a === 'publish') {
      var per = q.pads.map(function (p, i) { return ZJudge.judge(q.refs[i].data, p.strokes, S.level); });
      var empty = per.every(function (r) { return r.empty; });
      q.res = { per: per, pass: per.every(function (r) { return r.pass; }), errors: per.reduce(function (s, r) { return s + r.errors; }, 0), empty: empty };
      q.res.score = writeScore(per); q.earned.write = q.res.score; addScore(q.who, q.res.score);
      resultSound(q.res.score > 0);
      G.phase = 'judged'; layoutGame(); return;
    }
    if (a === 'wplus' || a === 'wminus') { var d = a === 'wplus' ? 1 : -1, nv = Math.max(0, Math.min(10, q.earned.write + d)); addScore(q.who, nv - q.earned.write); q.earned.write = nv; renderSide(); return; }
    if (a === 'tplus' || a === 'tminus') { var d2 = a === 'tplus' ? 1 : -1, nv2 = Math.max(0, Math.min(5, q.earned.trace + d2)); addScore(q.who, nv2 - q.earned.trace); q.earned.trace = nv2; renderSide(); return; }
    if (a === 'trace') { q.firstStrokes = q.pads.map(function (p) { return p.strokes; }); q.pads.forEach(function (p) { p.strokes = []; }); G.phase = 'trace'; layoutGame(); return; }
    if (a === 'canceltrace') { q.pads.forEach(function (p, i) { p.strokes = q.firstStrokes[i]; }); G.phase = 'judged'; layoutGame(); return; }
    if (a === 'donetrace') {
      if (!q.pads.some(function (p) { return p.strokes.length; })) { toast('田字格還是空的喔'); return; }
      var tp = q.pads.map(function (p, i) { return ZJudge.judgeTrace(q.refs[i].data, p.strokes, {}); });
      var errSum = tp.reduce(function (s, r) { return s + r.errors; }, 0);
      q.trace = { per: tp, pass: tp.every(function (r) { return r.outside < 0.3; }) && errSum < 3 };
      q.earned.trace = q.trace.pass ? S.ptTrace : 0; addScore(q.who, q.earned.trace);
      resultSound(q.trace.pass);
      G.phase = 'traced'; layoutGame(); return;
    }
    if (a === 'skipq') { G.phase = 'answer'; q.who = null; q.pieces.forEach(function (p) { q.gone[p.no] = 1; }); q.pads = null; layoutGame(); return; }
    if (a === 'next') { G.log.push({ qi: G.qi, who: q.who, earned: q.earned }); nextQuestion(); return; }
  }
  // 公布答案：先一小段鼓聲，再依結果播放
  function resultSound(ok) { ZSfx.play('drum'); setTimeout(function () { ZSfx.play(ok ? 'good' : 'aww'); }, 700); }

  /* ---------- 音效 ---------- */
  function sfxLabel(long) { return ZSfx.on() ? (long ? '🔊 音效：開' : '🔊') : (long ? '🔇 音效：關' : '🔇'); }
  // 按鈕的音效集中在這裡；寫字（田字格）不出聲
  var SND_G = { draw: '', all: 'sweep', skipq: 'sweep', hint: 'sparkle', ask: 'buzz', right: 'right', wrong: 'wrong', publish: '', donetrace: '', next: '', pause: 'pause', clear: 'erase', wplus: 'coin', tplus: 'coin', wminus: 'down', tminus: 'down' };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button, input[type=checkbox], select'); if (!b) return;
    if (b.hasAttribute('data-sfx')) {
      ZSfx.toggle(); $$('[data-sfx]').forEach(function (x) { x.textContent = sfxLabel(x.classList.contains('big')); x.title = ZSfx.on() ? '音效開啟中，按一下關閉' : '音效已關閉，按一下開啟'; });
      var c = $('#sfx'); if (c) c.checked = ZSfx.on(); return;
    }
    if (b.id === 'sfx') return; // 開音效時 toggle() 自己會響一聲
    var k = 'tap', d = b.dataset;
    if (d.g != null && d.g in SND_G) k = SND_G[d.g];
    else if (d.pick != null) k = 'pick';
    else if (d.adj != null) k = +d.d > 0 ? 'coin' : 'down';
    else if (d.flip != null || d.a === 'start' || d.a === 'again') k = '';
    if (k) ZSfx.play(k);
  }, true);

  function lastPad(q) {
    // 「復原一筆」：復原最後寫的那一格
    var best = q.pads[0], bt = -1;
    q.pads.forEach(function (p) { if (p.strokes.length && (p.lastT || 0) >= bt) { best = p; bt = p.lastT || 0; } });
    return best;
  }
  function flip(no) {
    var q = G.q; if (q.gone[no]) return;
    q.gone[no] = 1; q.pool = q.pool.filter(function (n) { return n !== no; });
    ZSfx.play('pop');
    $$('[data-no="' + no + '"]').forEach(function (el) { el.classList.add('gone'); });
    renderSide();
  }
  var drawing = false;
  function drawNumber() {
    var q = G.q; if (drawing || !q.pool.length) return;
    drawing = true;
    var o = document.createElement('div'); o.className = 'overlay drawov'; o.innerHTML = '<div class="ball"><span>?</span></div><p>抽號碼中…</p>'; document.body.appendChild(o);
    var sp = $('.ball span', o), k = 0, final = q.pool[Math.floor(Math.random() * q.pool.length)];
    var iv = setInterval(function () { sp.textContent = q.pool[Math.floor(Math.random() * q.pool.length)]; ZSfx.play('tick'); if (++k > 14) { clearInterval(iv); sp.textContent = final; ZSfx.play('ding'); o.classList.add('done'); $('p', o).textContent = '抽到 ' + final + ' 號！'; setTimeout(function () { o.remove(); drawing = false; flip(final); }, 900); } }, 65);
    o.onclick = function () { if (o.classList.contains('done')) { o.remove(); } };
  }
  // Pad：記錄最後書寫時間，給「復原一筆」用
  var _pd = Pad.prototype.draw;
  Pad.prototype.draw = function () { if (this.cur) this.lastT = Date.now(); return _pd.call(this); };

  function pause() {
    var o = document.createElement('div'); o.className = 'overlay pauseov';
    o.innerHTML = '<div class="dialog"><h2>⏸ 暫停中</h2><button class="big primary" data-p="resume">▶ 繼續遊戲</button><button class="big" data-p="settings">⚙️ 回設定頁</button><button class="big" data-p="home">🏠 回首頁</button><p class="note">回設定頁或首頁，分數會保留；之後按「繼續剛才那一場」就能接著玩。遮蔽方式、拼塊大小的修改從下一題開始。</p></div>';
    document.body.appendChild(o);
    o.onclick = function (e) {
      var b = e.target.closest('[data-p]'); if (!b) return;
      o.remove();
      if (b.dataset.p === 'home') go('home'); else if (b.dataset.p === 'settings') go('settings');
    };
  }

  /* ---------- 結束 ---------- */
  function renderEnd() {
    ZSfx.play('win');
    var rank = G.players.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) { return b.p.score - a.p.score; });
    var medal = ['🥇', '🥈', '🥉'];
    app.innerHTML = '<div class="page endp"><div class="page-top"><button data-a="home">🏠 首頁</button><h2>🎉 遊戲結束！</h2><button data-a="settings">⚙️ 遊戲設定</button></div>' +
      '<div class="rank">' + rank.map(function (r, k) { var place = rank.filter(function (x) { return x.p.score > r.p.score; }).length; return '<div class="rk"><span class="md">' + (medal[place] || (place + 1)) + '</span><span class="nm">' + esc(r.p.name) + '</span><b>' + r.p.score + ' 分</b></div>'; }).join('') + '</div>' +
      '<div class="row center"><button class="big primary" data-a="again">🔁 再玩一次（同樣設定）</button></div></div>';
    pushPeek();
    app.onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'again') { G = null; startGame(); } else go(b.dataset.a); };
  }

  window.__zz = function () { return G && G.q; }; // 測試用
  go('home');
})();
