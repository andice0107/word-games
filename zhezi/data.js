// 遮字猜猜看：題庫解析、注音、標準字筆畫資料
(function (root) {
  'use strict';
  var CJK = /[㐀-鿿豈-﫿]|[\ud840-\ud87f][\udc00-\udfff]/;
  function isHan(c) { return CJK.test(c); }
  function trim(s) { return (s || '').replace(/^[\s　]+|[\s　]+$/g, ''); }
  var ZYCH = /^[ㄅ-ㄩˊˇˋ˙ˉ\s　]+$/;

  /* ---------- 題庫 ----------
     @標題 康軒三上 第8課 狐假虎威
     【生字】【語詞】【成語】（可省略，省略時依字數判斷）
     字或詞｜注音｜提示       （注音、提示都可以不寫）
  */
  var TYPES = { '生字': 'char', '單字': 'char', '國字': 'char', '語詞': 'word', '詞語': 'word', '成語': 'idiom' };
  function parseBank(text) {
    var bank = { title: '', items: [], errors: [] }, type = '';
    (text || '').replace(/^﻿/, '').split(/\r?\n/).forEach(function (raw, ln) {
      var line = trim(raw), m;
      if (!line || /^(\/\/|#)/.test(line)) return;
      if ((m = line.match(/^@標題\s*[:：]?\s*(.*)$/))) { bank.title = trim(m[1]); return; }
      if (/^@/.test(line)) return; // 其他 @ 設定先略過
      if ((m = line.match(/^[【\[](.+?)[】\]]$/))) { type = TYPES[trim(m[1])] || ''; if (!TYPES[trim(m[1])]) bank.errors.push('第' + (ln + 1) + '行：不認得的分類「' + m[1] + '」，只能用【生字】【語詞】【成語】'); return; }
      var f = line.split(/\s*[|｜]\s*/);
      var word = trim(f[0]).replace(/[\s　]/g, ''), zy = trim(f[1] || ''), hint = trim(f.slice(2).join('｜'));
      var cs = Array.from(word).filter(isHan);
      if (!cs.length) { bank.errors.push('第' + (ln + 1) + '行：找不到國字：' + line); return; }
      if (cs.length > 6) { bank.errors.push('第' + (ln + 1) + '行：一題最多 6 個字：' + line); return; }
      if (cs.length !== Array.from(word).length) bank.errors.push('第' + (ln + 1) + '行：只保留國字，標點和其他符號拿掉了：' + line);
      var zys = null;
      if (zy) {
        if (!ZYCH.test(zy)) { bank.errors.push('第' + (ln + 1) + '行：注音欄只能寫注音符號：' + line); zy = ''; }
        else {
          zys = zy.split(/[\s　]+/).filter(Boolean).map(function (z) { return z.replace(/ˉ/g, ''); });
          if (zys.length !== cs.length) { bank.errors.push('第' + (ln + 1) + '行：注音有 ' + zys.length + ' 個，字有 ' + cs.length + ' 個，數量不一樣，這題先不用注音：' + line); zys = null; }
        }
      }
      var t = type || (cs.length === 1 ? 'char' : cs.length === 4 ? 'idiom' : 'word');
      bank.items.push({ text: cs.join(''), chars: cs, zy: zys, hint: hint, type: t, line: ln + 1 });
    });
    return bank;
  }
  var TYPE_NAME = { char: '生字', word: '語詞', idiom: '成語' };

  /* ---------- 自動注音（教育部字典，最長詞優先） ---------- */
  var PREF = { '的': '˙ㄉㄜ', '了': '˙ㄌㄜ', '個': 'ㄍㄜˋ', '和': 'ㄏㄜˊ', '他': 'ㄊㄚ', '誰': 'ㄕㄟˊ', '哪': 'ㄋㄚˇ', '我': 'ㄨㄛˇ', '三': 'ㄙㄢ', '與': 'ㄩˇ', '上': 'ㄕㄤˋ', '拍': 'ㄆㄞ', '會': 'ㄏㄨㄟˋ', '石': 'ㄕˊ', '著': '˙ㄓㄜ', '嗎': '˙ㄇㄚ', '呢': '˙ㄋㄜ', '啊': '˙ㄚ', '吧': '˙ㄅㄚ', '們': '˙ㄇㄣ', '子': 'ㄗˇ', '麼': '˙ㄇㄜ', '什': 'ㄕㄣˊ', '不': 'ㄅㄨˋ', '一': 'ㄧ', '都': 'ㄉㄡ', '打': 'ㄉㄚˇ', '好': 'ㄏㄠˇ', '看': 'ㄎㄢˋ', '這': 'ㄓㄜˋ', '頭': 'ㄊㄡˊ', '說': 'ㄕㄨㄛ', '要': 'ㄧㄠˋ', '日': 'ㄖˋ', '家': 'ㄐㄧㄚ', '長': 'ㄔㄤˊ', '假': 'ㄐㄧㄚˇ' };
  function annotate(cs, dict) {
    var res = new Array(cs.length), i = 0;
    while (i < cs.length) {
      var done = false;
      for (var L = Math.min(6, cs.length - i); L >= 2; L--) {
        var e = dict[cs.slice(i, i + L).join('')];
        if (e) { var z = (Array.isArray(e) ? e[0] : e).split(' '); if (z.length === L) { for (var k = 0; k < L; k++) res[i + k] = z[k]; i += L; done = true; break; } }
      }
      if (done) continue;
      var e1 = dict[cs[i]];
      res[i] = PREF[cs[i]] || (e1 ? (Array.isArray(e1) ? e1[0] : e1) : '');
      i++;
    }
    return res;
  }
  var dictPromise = null;
  function loadDict() {
    if (!dictPromise) dictPromise = fetch('data/zhuyin-dict.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function (e) { dictPromise = null; throw e; });
    return dictPromise;
  }
  // 補上沒寫注音的題目；回傳 Promise
  function fillZhuyin(bank) {
    var need = bank.items.filter(function (it) { return !it.zy; });
    if (!need.length) return Promise.resolve(0);
    return loadDict().then(function (dict) {
      need.forEach(function (it) { var z = annotate(it.chars, dict); if (z.every(Boolean)) { it.zy = z; it.autoZy = true; } });
      return need.length;
    });
  }

  /* ---------- 標準字筆畫（教育部常用國字標準字體筆順資料，g0v/zh-stroke-data） ---------- */
  var SOURCES = [
    function (h) { return 'https://raw.githubusercontent.com/g0v/zh-stroke-data/master/json/' + h + '.json'; },
    function (h) { return 'https://cdn.jsdelivr.net/gh/g0v/zh-stroke-data@master/json/' + h + '.json'; }
  ];
  var mem = {};
  // 存成精簡格式：每一筆 {o:[ 'M',x,y,'L',x,y,'Q',cx,cy,x,y ... ], t:[x,y,x,y...]}
  function pack(strokes) {
    return strokes.map(function (s) {
      var o = [];
      s.outline.forEach(function (p) {
        if (p.type === 'M' || p.type === 'L') o.push(p.type, p.x, p.y);
        else if (p.type === 'Q') o.push('Q', p.begin.x, p.begin.y, p.end.x, p.end.y);
        else if (p.type === 'C') o.push('C', p.begin.x, p.begin.y, p.mid.x, p.mid.y, p.end.x, p.end.y);
      });
      var t = []; s.track.forEach(function (p) { t.push(p.x, p.y); });
      return { o: o, t: t };
    });
  }
  function unpack(list) {
    return list.map(function (s) {
      var out = [], o = s.o, i = 0;
      while (i < o.length) {
        var c = o[i];
        if (c === 'M' || c === 'L') { out.push({ type: c, x: o[i + 1], y: o[i + 2] }); i += 3; }
        else if (c === 'Q') { out.push({ type: 'Q', begin: { x: o[i + 1], y: o[i + 2] }, end: { x: o[i + 3], y: o[i + 4] } }); i += 5; }
        else if (c === 'C') { out.push({ type: 'C', begin: { x: o[i + 1], y: o[i + 2] }, mid: { x: o[i + 3], y: o[i + 4] }, end: { x: o[i + 5], y: o[i + 6] } }); i += 7; }
        else i++;
      }
      var tr = []; for (var k = 0; k + 1 < s.t.length; k += 2) tr.push({ x: s.t[k], y: s.t[k + 1] });
      return { outline: out, track: tr };
    });
  }
  function getStrokes(ch) {
    if (mem[ch]) return mem[ch];
    var h = ch.codePointAt(0).toString(16), key = 'zz-stk-' + h;
    try { var c = localStorage.getItem(key); if (c) { var v = c === 'none' ? null : unpack(JSON.parse(c)); return (mem[ch] = Promise.resolve(v)); } } catch (e) {}
    var p = (function tryAt(i) {
      if (i >= SOURCES.length) return Promise.reject(new Error('net'));
      return fetch(SOURCES[i](h)).then(function (r) {
        if (r.status === 404) return null;
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).catch(function () { return tryAt(i + 1); });
    })(0).then(function (data) {
      var packed = data ? pack(data) : null;
      try { localStorage.setItem(key, packed ? JSON.stringify(packed) : 'none'); } catch (e) {}
      return packed ? unpack(packed) : null;
    }, function () { delete mem[ch]; return null; });
    return (mem[ch] = p);
  }
  // SVG 路徑字串
  function strokePath(st) {
    var d = '';
    st.outline.forEach(function (o) {
      if (o.type === 'M') d += 'M' + o.x + ' ' + o.y;
      else if (o.type === 'L') d += 'L' + o.x + ' ' + o.y;
      else if (o.type === 'Q') d += 'Q' + o.begin.x + ' ' + o.begin.y + ' ' + o.end.x + ' ' + o.end.y;
      else if (o.type === 'C') d += 'C' + o.begin.x + ' ' + o.begin.y + ' ' + o.mid.x + ' ' + o.mid.y + ' ' + o.end.x + ' ' + o.end.y;
    });
    return d + 'Z';
  }

  /* ---------- 範本、格式說明、AI 提示詞 ---------- */
  var TEMPLATE = [
    '@標題 康軒版國語三上　第八課　狐假虎威',
    '// 這一行是說明，遊戲不會讀。每一行一題：字或詞｜注音｜提示（注音和提示可以不寫）',
    '',
    '【生字】',
    '狐｜ㄏㄨˊ｜狐狸的狐',
    '假｜ㄐㄧㄚˇ｜真假的假',
    '虎｜ㄏㄨˇ｜老虎的虎',
    '威｜ㄨㄟ｜威風的威',
    '',
    '【語詞】',
    '狐狸｜ㄏㄨˊ ˙ㄌㄧ｜一種尾巴很大的動物',
    '威風｜ㄨㄟ ㄈㄥ',
    '',
    '【成語】',
    '狐假虎威｜ㄏㄨˊ ㄐㄧㄚˇ ㄏㄨˇ ㄨㄟ｜靠別人的勢力欺負人',
    ''
  ].join('\n');

  var FORMAT_DOC = [
    '遮字猜猜看　題庫格式說明',
    '================================',
    '',
    '一、檔案',
    '・用「記事本」或任何文字編輯器存成 .txt 檔（UTF-8 編碼）。',
    '・也可以不存檔，直接把文字貼到「遊戲設定 → 題庫 → 貼上題庫文字」。',
    '',
    '二、第一行寫標題（可省略）',
    '　@標題 康軒版國語三上　第八課　狐假虎威',
    '',
    '三、分類（可省略）',
    '　【生字】　【語詞】　【成語】',
    '　寫在題目上面一行，底下的題目都算這一類。',
    '　沒寫分類時：1 個字算生字，4 個字算成語，其他算語詞。',
    '',
    '四、每一行一題，用直線「｜」分開三個欄位：',
    '　字或詞｜注音｜提示',
    '　・字或詞：一定要寫。只能是繁體國字，最多 6 個字。',
    '　・注音：可以不寫。不寫的話，遊戲會自動從教育部字典補上（破音字請自己寫，比較準）。',
    '　　每個字的注音之間空一格；一聲不用標；輕聲的「˙」寫在最前面，例如：狐狸｜ㄏㄨˊ ˙ㄌㄧ',
    '　・提示：可以不寫。遊戲中老師按「💡 提示」才會出現，例如：狐狸的狐。',
    '　・直線可以用半形 | 或全形 ｜。',
    '',
    '五、範例',
    '　【生字】',
    '　狐｜ㄏㄨˊ｜狐狸的狐',
    '　虎',
    '　【語詞】',
    '　狐狸｜ㄏㄨˊ ˙ㄌㄧ',
    '　【成語】',
    '　狐假虎威｜ㄏㄨˊ ㄐㄧㄚˇ ㄏㄨˇ ㄨㄟ｜靠別人的勢力欺負人',
    '',
    '六、其他',
    '・用 // 或 # 開頭的那一行是說明，遊戲不會讀。',
    '・空白行沒有關係。',
    '・字的樣子用教育部「常用國字標準字體」。少數罕用字沒有標準筆畫資料，',
    '　這種字遊戲會用一般楷書字型顯示，寫字時只比對字形，不檢查筆畫數。',
    ''
  ].join('\n');

  function aiPrompt(o) {
    o = o || {};
    var kinds = (o.kinds && o.kinds.length ? o.kinds : ['生字', '語詞', '成語']);
    return [
      '請幫我做一份「遮字猜猜看」國字遊戲的題庫文字檔。',
      '',
      '【範圍】' + (o.publisher || '（版本，例如康軒）') + '版　國語　' + (o.grade || '（年級，例如三年級）') + (o.term || '上學期') + '　' + (o.lesson || '（第幾課，例如第八課　狐假虎威）'),
      '【要出的題目】' + kinds.join('、') + (o.count ? '，每一類大約 ' + o.count + ' 題' : ''),
      '',
      '【內容規定】',
      '1. 生字、語詞、成語要用這一課課本裡真的有的內容。課本沒有、你自己補充的，請在提示欄最後加上「（自補）」。',
      '2. 只能用繁體中文，字形要符合台灣教育部標準字體，寫法依照課本。',
      '3. 一題最多 6 個字，不要放標點符號。',
      '',
      '【格式規定】（一定要照做，遊戲才讀得懂）',
      '1. 第一行寫：@標題 版本＋年級＋學期＋課次＋課名',
      '2. 用【生字】【語詞】【成語】三個分類標題，分類標題自己獨立一行。',
      '3. 每一行一題，格式是：字或詞｜注音｜提示',
      '   ・注音用注音符號，每個字的注音之間空一個半形空格。一聲不標，輕聲的「˙」放在該字注音最前面。',
      '   ・注音要用這個語詞裡的正確讀音（破音字特別注意），注音的數量要跟字數一樣。',
      '   ・提示是給學生的小提示，生字請寫「○○的○」（例如：狐狸的狐），語詞和成語寫簡短意思，10 個字以內。',
      '4. 不要加編號、不要加其他說明文字。',
      '5. 整份放在同一個程式碼區塊裡，讓我可以直接複製，存成 .txt 檔。',
      '',
      '【範例】',
      '@標題 康軒版國語三上　第八課　狐假虎威',
      '【生字】',
      '狐｜ㄏㄨˊ｜狐狸的狐',
      '【語詞】',
      '狐狸｜ㄏㄨˊ ˙ㄌㄧ｜尾巴很大的動物',
      '【成語】',
      '狐假虎威｜ㄏㄨˊ ㄐㄧㄚˇ ㄏㄨˇ ㄨㄟ｜靠別人的勢力欺負人',
      ''
    ].join('\n');
  }

  root.ZData = { parseBank: parseBank, fillZhuyin: fillZhuyin, loadDict: loadDict, annotate: annotate, getStrokes: getStrokes, strokePath: strokePath, isHan: isHan, TEMPLATE: TEMPLATE, FORMAT_DOC: FORMAT_DOC, aiPrompt: aiPrompt, TYPE_NAME: TYPE_NAME };
})(this);
