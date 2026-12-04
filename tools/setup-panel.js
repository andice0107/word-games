/* 遊戲設定頁（進遊戲前出現）：老師可調選項數、時間、題數、要用哪些語詞。
 * 由 build.js 內嵌到每個遊戲頁。不改雄老師的遊戲程式，只在啟動前改好這一頁的題庫與設定數字。
 * 需要頁面上有：#settingSrc（題庫原文）、window.GAME_CFG、window.ENGINE_SRC。 */
(function () {
  var CFG = window.GAME_CFG, SRC = document.getElementById('settingSrc').textContent;
  var KEY = 'wg-setup:' + location.pathname.replace(/[^\/]*$/, '') + CFG.key;
  var RE = /(questionLines = function\(\)\{\/\*--這一行請勿更改--\n)([\s\S]*?)(\n-----\*\/\})/;
  var m = SRC.match(RE), body = m ? m[2] : '';
  var lines = body.split('\n').filter(function (l) { return l.trim() !== ''; });

  // 題目分組：同一個語詞（答案）的題目放一起，勾選時一起開關
  var groups = [], byLabel = {};
  if (CFG.kind === 'crossword') {
    var cur = [];
    lines.forEach(function (l) {
      if (/^=====/.test(l)) { if (cur.length) groups.push({ label: cur.map(function (x) { return x.split('##')[0]; }).join('、'), lines: cur.concat([l]) }); cur = []; }
      else cur.push(l);
    });
  } else {
    lines.forEach(function (l, i) {
      var lab = (CFG.labels && CFG.labels[i]) || l.split('##')[0];
      if (!byLabel[lab]) { byLabel[lab] = { label: lab, lines: [] }; groups.push(byLabel[lab]); }
      byLabel[lab].lines.push(l);
    });
  }

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function defaults() {
    var s = { off: [], knobs: {} };
    (CFG.knobs || []).forEach(function (k) { s.knobs[k.id] = k.def; });
    return s;
  }
  var st = load() || defaults();
  (CFG.knobs || []).forEach(function (k) { if (!(k.id in st.knobs)) st.knobs[k.id] = k.def; });

  var css = document.createElement('style');
  css.textContent = '#setup{position:fixed;inset:0;z-index:99999;overflow:auto;background:#fffaf0;color:#3a2a10;font-family:"PingFang TC","Microsoft JhengHei",sans-serif;padding:16px;box-sizing:border-box}' +
    '#setup *{box-sizing:border-box}#setup h1{margin:0 0 4px;font-size:clamp(26px,3vw,40px)}#setup .sub{font-size:clamp(16px,1.5vw,20px);color:#7a6440;margin:0 0 14px}' +
    '#setup .wrap{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;width:100%}@media(min-width:1000px){#setup .wrap{grid-template-columns:minmax(0,5fr) minmax(0,7fr)}}' +
    '#setup .box{background:#fff;border:3px solid #f0c060;border-radius:18px;padding:14px 16px}#setup h2{margin:0 0 10px;font-size:clamp(20px,2vw,28px)}' +
    '#setup .row{margin:0 0 14px}#setup .row .lab{font-size:clamp(18px,1.7vw,24px);font-weight:700;margin-bottom:6px}#setup .row .hint{font-size:15px;color:#8a7a60;margin-top:4px}' +
    '#setup .seg{display:flex;flex-wrap:wrap;gap:8px}#setup .seg button,#setup .chip,#setup .tool{font:inherit;font-size:clamp(18px,1.6vw,22px);min-height:48px;padding:6px 16px;border-radius:12px;border:2px solid #e0b060;background:#fff8e6;color:#3a2a10;cursor:pointer}' +
    '#setup .seg button.on{background:#e07a00;border-color:#e07a00;color:#fff;font-weight:700}' +
    '#setup .chips{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,170px),1fr));gap:8px;max-height:46vh;overflow:auto;padding:2px}' +
    '#setup .chip{text-align:left;display:flex;align-items:center;gap:8px;word-break:break-all}#setup .chip.off{background:#eee;border-color:#ccc;color:#999;text-decoration:line-through}' +
    '#setup .chip i{font-style:normal;font-size:15px;color:#8a7a60;margin-left:auto;white-space:nowrap}#setup .tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}' +
    '#setup .count{font-size:clamp(18px,1.6vw,22px);font-weight:700}#setup .warn{color:#c0392b;font-weight:700;font-size:clamp(17px,1.5vw,21px);min-height:1.4em;margin-top:8px}' +
    '#setup .go{display:flex;flex-wrap:wrap;gap:12px;margin-top:14px}#setup .start{font:inherit;font-size:clamp(26px,2.6vw,36px);font-weight:700;padding:14px 40px;border:0;border-radius:18px;background:#2e9e3e;color:#fff;cursor:pointer;flex:1 1 280px}' +
    '#setup .start:disabled{background:#aaa;cursor:not-allowed}#setup .reset{font:inherit;font-size:clamp(18px,1.6vw,22px);padding:10px 20px;border-radius:14px;border:2px solid #c9a060;background:#fff;cursor:pointer}' +
    '#gameBar{position:fixed;left:6px;bottom:6px;z-index:2147483647;display:flex;gap:6px}#gameBar a,#gameBar button{font-size:22px;padding:8px 14px;border-radius:12px;border:0;background:rgba(255,255,255,.85);color:#3a2a10;cursor:pointer;font-family:inherit;text-decoration:none;box-shadow:0 1px 4px #0003}' +
    '#setup .back{display:inline-block;font-size:clamp(18px,1.6vw,22px);margin:0 0 8px;color:#1f5fa8;text-decoration:none;padding:6px 14px;border:2px solid #9cc0e8;border-radius:12px;background:#fff}';
  document.head.appendChild(css);

  var root = document.createElement('div'); root.id = 'setup';
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  function render() {
    root.innerHTML = '';
    var back = el('a', 'back', '← 回遊戲選單'); back.href = 'index.html'; root.appendChild(back);
    root.appendChild(el('h1', null, '⚙️ ' + CFG.name + '　遊戲設定'));
    root.appendChild(el('p', 'sub', CFG.title + '　｜　調好後按「開始遊戲」。設定會記在這台電腦／平板，下次打開還是一樣。'));
    var wrap = el('div', 'wrap');
    // 左：數字設定
    var left = el('div', 'box'); left.appendChild(el('h2', null, '難易度'));
    (CFG.knobs || []).forEach(function (k) {
      var row = el('div', 'row'); row.appendChild(el('div', 'lab', k.label));
      var seg = el('div', 'seg');
      k.opts.forEach(function (o) {
        var b = el('button', st.knobs[k.id] === o[0] ? 'on' : '', o[1]);
        b.type = 'button';
        b.onclick = function () { st.knobs[k.id] = o[0]; save(st); render(); };
        seg.appendChild(b);
      });
      row.appendChild(seg); if (k.hint) row.appendChild(el('div', 'hint', k.hint));
      left.appendChild(row);
    });
    if (!(CFG.knobs || []).length) left.appendChild(el('div', 'hint', '這款遊戲沒有可調的數字，可以在右邊減少題目。'));
    wrap.appendChild(left);
    // 右：題目／語詞
    var right = el('div', 'box'); right.appendChild(el('h2', null, CFG.kind === 'crossword' ? '要玩哪幾組' : '要用哪些語詞（按一下可取消）'));
    var on = groups.filter(function (g) { return st.off.indexOf(g.label) < 0; });
    var tools = el('div', 'tools');
    var cnt = el('span', 'count', '已選 ' + on.length + ' / ' + groups.length + (CFG.kind === 'crossword' ? ' 組' : ' 個'));
    var all = el('button', 'tool', '全選'); all.type = 'button'; all.onclick = function () { st.off = []; save(st); render(); };
    var none = el('button', 'tool', '全不選'); none.type = 'button'; none.onclick = function () { st.off = groups.map(function (g) { return g.label; }); save(st); render(); };
    tools.appendChild(cnt); tools.appendChild(all); tools.appendChild(none); right.appendChild(tools);
    var chips = el('div', 'chips');
    groups.forEach(function (g) {
      var off = st.off.indexOf(g.label) >= 0;
      var c = el('button', 'chip' + (off ? ' off' : '')); c.type = 'button';
      c.appendChild(document.createTextNode((off ? '☐ ' : '☑ ') + g.label));
      if (CFG.kind !== 'crossword' && g.lines.length > 1) c.appendChild(el('i', null, g.lines.length + ' 題'));
      c.onclick = function () { var i = st.off.indexOf(g.label); if (i >= 0) st.off.splice(i, 1); else st.off.push(g.label); save(st); render(); };
      chips.appendChild(c);
    });
    right.appendChild(chips);
    var warn = el('div', 'warn', problem(on));
    right.appendChild(warn);
    wrap.appendChild(right);
    root.appendChild(wrap);
    var go = el('div', 'go');
    var start = el('button', 'start', '▶ 開始遊戲'); start.type = 'button'; start.disabled = !!problem(on);
    start.onclick = function () { launch(on); };
    var reset = el('button', 'reset', '↺ 恢復預設'); reset.type = 'button';
    reset.onclick = function () { st = defaults(); save(st); render(); };
    go.appendChild(start); go.appendChild(reset); root.appendChild(go);
  }

  function problem(on) {
    var n = on.length;
    if (!n) return '至少要選 1 個。';
    if (CFG.kind === 'bingo') { var c = st.knobs.optionColTotal, need = c * c - 1; if (n < need) return c + '×' + c + ' 賓果至少要選 ' + need + ' 個語詞（現在 ' + n + ' 個），請多選幾個或改小格數。'; }
    if (CFG.kind === 'choice' && n < 2) return '至少要選 2 個。';
    return '';
  }

  // 每題只留 N 個選項（正確答案一定留著）
  function trimChoice(l, n) {
    var f = l.split('##'), q = f[0], ans = f[Number(f[1]) + 1], opts = f.slice(2).filter(function (x) { return x !== ans && x.trim() !== ''; });
    var keep = opts.slice(0, n - 1), pos = Math.floor(Math.random() * (keep.length + 1));
    keep.splice(pos, 0, ans);
    return q + '##' + (pos + 1) + '##' + keep.join('##');
  }
  function trimMonster(l, n) {
    var f = l.split('##'); if (f.length < 3) return l;
    f[2] = f[2].split('~~').slice(0, Math.max(1, n - 1)).join('~~');
    return f.join('##');
  }

  function launch(on) {
    var keep = [];
    on.forEach(function (g) { keep = keep.concat(g.lines); });
    var kn = st.knobs;
    if (CFG.kind === 'choice' && kn.opts) keep = keep.map(function (l) { return trimChoice(l, kn.opts); });
    if (CFG.kind === 'monster' && kn.opts) keep = keep.map(function (l) { return trimMonster(l, kn.opts); });
    var text = m ? SRC.replace(RE, function (a, p1, p2, p3) { return p1 + keep.join('\n') + p3; }) : SRC;
    var extra = [];
    (CFG.knobs || []).forEach(function (k) { if (k.v) { var v = kn[k.id]; extra.push(k.v + ' = ' + (typeof v === 'string' ? JSON.stringify(v) : v) + ';'); } });
    if (CFG.kind === 'choice' && kn.opts && CFG.optVar) extra.push(CFG.optVar + ' = ' + kn.opts + ';');
    text += '\n' + extra.join('\n') + '\n';
    root.remove();
    // 部落格版遊戲（PARTDLE、Stroke Quest）：頁面自己提供 WG_LAUNCH，直接把勾選的題目交給它
    if (typeof window.WG_LAUNCH === 'function') { window.WG_LAUNCH(keep, kn); addBar(); return; }
    var s = document.createElement('script'); s.id = 'settingJS'; s.type = 'text/javascript'; s.text = text;
    document.body.appendChild(s);
    var j = document.createElement('script'); j.id = 'injectionJS'; j.type = 'text/javascript'; j.charset = 'utf-8';
    j.setAttribute('modulename', CFG.module); j.setAttribute('autostart', 'true'); j.setAttribute('background', CFG.bg);
    j.onerror = function () { var l = document.getElementById('loading'); if (l) l.textContent = '找不到遊戲程式，請確認資料夾完整或網路正常後重新整理'; };
    j.src = window.ENGINE_SRC;
    document.body.appendChild(j);
    var ld = document.getElementById('loading'); if (ld) { ld.style.display = 'flex'; setTimeout(function () { ld.remove(); }, 2500); }
    addBar();
  }

  function addBar() {
    var bar = el('div'); bar.id = 'gameBar';
    var menu = el('a', null, '🏠 遊戲選單'); menu.href = 'index.html'; menu.title = '回到這一課的遊戲選單';
    var gear = el('button', null, '⚙️ 設定'); gear.type = 'button'; gear.title = '回到遊戲設定';
    gear.onclick = function () { location.reload(); };
    bar.appendChild(menu); bar.appendChild(gear);
    document.body.appendChild(bar);
  }

  render();
  document.body.appendChild(root);
})();
