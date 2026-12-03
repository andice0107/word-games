#!/usr/bin/env node
/*
 * 雄網站（HTML5 FUN by 顏國雄 gsyan）遊戲套教材產生器
 *
 * 用法：node build.js --bank 題庫/康軒1上_第1課_拍拍手.txt --out 輸出/康軒1上_第1課_拍拍手
 *       [--only bingo,monster]   只做某幾款
 *       [--dict ../../國語遊戲工具/skill]   自動注音用的字典資料夾（預設就是這個）
 *
 * 做法：完全不改雄老師的遊戲程式。每款遊戲用雄老師「烘焙機」的官方題庫範本（templates/），
 *       只把題目那一段換成老師的教材，再包成一個 HTML：
 *         <script id="settingJS"> 題庫 </script>
 *         <script id="injectionJS" src="https://gsyan888.github.io/html5_fun/html5_fun_embeded.js" modulename="bingo">
 *       這跟雄老師自己的部落格、遊戲啟動器嵌入遊戲的方式一模一樣，所以遊戲本體永遠是雄網站的最新版。
 *       → 開啟時需要網路（會連到 gsyan888.github.io）。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const HERE = __dirname;
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) { args[a.slice(2)] = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; }
}
// --engine：遊戲程式的位置。預設用自己的備份副本（相對路徑，例：../engine/），不靠雄網站；
//           寫 online 就改用雄網站本站 https://gsyan888.github.io/html5_fun/
const ENGINE = !args.engine ? '../engine/' : (args.engine === 'online' ? 'https://gsyan888.github.io/html5_fun/' : String(args.engine).replace(/\/?$/, '/'));
if (!args.bank || !args.out) {
  console.error('用法：node build.js --bank 題庫.txt --out 輸出資料夾 [--only bingo,monster]');
  process.exit(1);
}

/* ---------------- 自動注音（借用 國語遊戲工具/skill 的教育部字典） ---------------- */
const dictDir = path.resolve(HERE, args.dict || '../../國語遊戲工具/skill');
let GQ = null, DICT = null;
try {
  GQ = require(path.join(dictDir, 'core.js'));
  DICT = JSON.parse(fs.readFileSync(path.join(dictDir, 'zhuyin-dict.json'), 'utf8'));
} catch (e) {
  console.warn('⚠ 找不到注音字典（' + dictDir + '），注音要自己寫在題庫裡：詞|注音');
}
const warnings = [];
// 回傳每個字的注音陣列；題庫可用「詞|ㄅㄆ ㄇㄈ」直接指定
function zhuyinOf(word, given) {
  const cs = Array.from(word);
  if (given) {
    const z = given.trim().split(/\s+/);
    if (z.length === cs.filter(isHan).length) { let k = 0; return cs.map(c => (isHan(c) ? z[k++] : '')); }
    warnings.push('注音字數對不上：' + word + '|' + given);
  }
  if (!GQ) return cs.map(() => '');
  const r = GQ.annotate(word, DICT);
  r.warn.forEach(w => {
    if (w.type === 'poly') warnings.push(`多音字請確認：「${w.ch}」在「${w.ctx}」用了 ${w.used}（其他：${w.all.join('、')}）`);
    else warnings.push(`查不到注音：「${w.ch}」（${w.ctx}）`);
  });
  return r.zy;
}
function isHan(c) { return /[㐀-鿿豈-﫿\u{20000}-\u{2ffff}]/u.test(c); }
function zySpaced(word, given) { return zhuyinOf(word, given).filter(Boolean).join(' '); }
// 語文高手格式：每個字寫成「注音+字」，字與字之間空一格
function zyPairs(word, given) { const z = zhuyinOf(word, given); return Array.from(word).map((c, i) => (z[i] || '') + c).join(' '); }

/* ---------------- 讀題庫 ---------------- */
const SECTIONS = { '語詞': 'words', '成語': 'idioms', '形近字': 'similar', '多音字': 'poly', '同音字': 'homo', '選擇題': 'quiz', '填空題': 'fill' };
function parseBank(text) {
  const b = { title: '', chars: '', words: [], idioms: [], similar: [], poly: [], homo: [], quiz: [], fill: [], errors: [] };
  let cur = null;
  text.replace(/^﻿/, '').split(/\r?\n/).forEach((raw, ln) => {
    const line = raw.trim();
    if (!line || line.startsWith('//')) return;
    let m;
    if ((m = line.match(/^@標題\s*[:：]?\s*(.+)$/))) { b.title = m[1].trim(); return; }
    if ((m = line.match(/^@生字\s*[:：]?\s*(.+)$/))) { b.chars += m[1].replace(/[\s,，、]/g, ''); return; }
    if ((m = line.match(/^【(.+?)】$/))) { cur = SECTIONS[m[1].trim()] || null; if (!cur) b.errors.push(`第${ln + 1}行：不認得的分類【${m[1]}】`); return; }
    if (!cur) { b.errors.push(`第${ln + 1}行：不在任何【分類】底下：${line}`); return; }
    const f = line.split(/\s*##\s*/).map(s => s.trim());
    const wz = (s) => { const [w, z] = s.split('|'); return { w: w.trim(), z: z ? z.trim() : '' }; };
    try {
      if (cur === 'words' || cur === 'idioms') {
        const { w, z } = wz(f[0]);
        if (!w) throw new Error('沒有詞');
        b[cur].push({ w, z, mean: f[1] || '', sens: (f[2] || '').split(/\s*\/\s*/).filter(Boolean) });
      } else if (cur === 'similar') {
        // 拍 怕 ## 拍手 拍打 ## 害怕 可怕   （第 n 個字對應第 n+1 欄的詞）
        const cs = f[0].split(/\s+/).filter(Boolean);
        if (cs.length < 2 || f.length < cs.length + 1) throw new Error('形近字要寫成：字 字 ## 第一個字的詞 ## 第二個字的詞');
        b.similar.push({ cs, groups: cs.map((c, i) => f[i + 1].split(/\s+/).filter(Boolean).map(wz)) });
      } else if (cur === 'poly' || cur === 'homo') {
        // 多音字：和 ## ㄏㄜˊ=和氣 和平 ## ㄏㄢˋ=我和你
        // 同音字：ㄇㄨˋ ## 募=募款 ## 幕=開幕
        const items = f.slice(1).map(s => { const [k, v] = s.split('='); return { k: (k || '').trim(), ws: (v || '').split(/\s+/).filter(Boolean).map(wz) }; });
        if (items.length < 2 || items.some(x => !x.k || !x.ws.length)) throw new Error('格式：' + (cur === 'poly' ? '字 ## 讀音=詞 詞 ## 讀音=詞' : '注音 ## 字=詞 ## 字=詞'));
        b[cur].push({ head: f[0], items });
      } else if (cur === 'quiz') {
        if (f.length < 3) throw new Error('選擇題要寫成：題目 ## 正確答案 ## 錯的 ## 錯的 ## 錯的');
        b.quiz.push({ q: f[0], ans: f[1], wrong: f.slice(2).filter(Boolean) });
      } else if (cur === 'fill') {
        if (f.length < 3 || f[0].indexOf('＿') < 0) throw new Error('填空題要寫成：有＿的句子 ## 對的~~對的 ## 錯的~~錯的');
        b.fill.push({ q: f[0], ok: f[1].split('~~'), ng: f[2].split('~~') });
      }
    } catch (e) { b.errors.push(`第${ln + 1}行：${e.message}：${line}`); }
  });
  return b;
}

/* ---------------- 小工具 ---------------- */
function shuffle(a, seed) { a = a.slice(); let s = seed || 7; for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor(s / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function uniq(a) { return [...new Set(a)]; }
function pickOthers(all, not, n, seed) { return shuffle(all.filter(x => x !== not), seed).slice(0, n); }
function blankSentence(sen, word, mark) { return sen.indexOf(word) >= 0 ? sen.split(word).join(mark) : ''; }

function vocab(b) { return b.words.concat(b.idioms); }

// 四選一（出題光碟格式）：題幹##答案序號##選項1##選項2##選項3##選項4
function makeChoiceLines(b) {
  const out = [];
  const V = vocab(b), all = V.map(x => x.w);
  V.forEach((x, i) => {
    const pool = (b.idioms.includes(x) ? b.idioms : b.words).map(y => y.w);
    const others = pickOthers(pool.length >= 4 ? pool : all, x.w, 3, i + 3);
    if (others.length < 3) return;
    if (x.mean) {
      const opts = shuffle([x.w].concat(others), i + 11);
      out.push(`「${x.mean.replace(/[。．]$/, '')}」是哪一個${b.idioms.includes(x) ? '成語' : '語詞'}？##${opts.indexOf(x.w) + 1}##${opts.join('##')}`);
    }
    x.sens.forEach((s, k) => {
      const q = blankSentence(s, x.w, '（　　）');
      if (!q) return;
      const opts = shuffle([x.w].concat(pickOthers(pool.length >= 4 ? pool : all, x.w, 3, i + k + 21)), i + k + 31);
      out.push(`${q}##${opts.indexOf(x.w) + 1}##${opts.join('##')}`);
    });
  });
  b.quiz.forEach((x, i) => {
    const opts = shuffle([x.ans].concat(x.wrong.slice(0, 3)), i + 41);
    while (opts.length < 4) opts.push('　');
    out.push(`${x.q}##${opts.indexOf(x.ans) + 1}##${opts.join('##')}`);
  });
  return out;
}

// 語文高手（形近字／多音字／同音字）
function makeYuwenLines(b) {
  const out = [];
  b.similar.forEach(s => {
    out.push([s.cs.join(' ')].concat(...s.groups.map(g => g.map(x => zyPairs(x.w, x.z)))).join(','));
  });
  b.poly.forEach(p => {
    // 多音字：第一欄是各個讀音，後面每個詞把那個字寫成 讀音+字
    const ch = p.head;
    const parts = [p.items.map(x => x.k).join(' ')];
    p.items.forEach(it => it.ws.forEach(x => {
      const z = zhuyinOf(x.w, x.z), cs = Array.from(x.w);
      parts.push(cs.map((c, i) => (c === ch ? it.k : (z[i] || '')) + c).join(' '));
    }));
    out.push(parts.join(','));
  });
  b.homo.forEach(h => {
    const head = h.items.map(x => h.head + x.k).join(' ');
    const parts = [head];
    h.items.forEach(it => it.ws.forEach(x => {
      const z = zhuyinOf(x.w, x.z), cs = Array.from(x.w);
      parts.push(cs.map((c, i) => (c === it.k ? h.head : (z[i] || '')) + c).join(' '));
    }));
    out.push(parts.join(','));
  });
  return out;
}

// Monster 三欄：題幹(◎是空格)##對~~對##錯~~錯
function makeMonsterLines(b) {
  const out = [];
  const V = vocab(b);
  V.forEach((x, i) => {
    const pool = (b.idioms.includes(x) ? b.idioms : b.words).map(y => y.w);
    const wrong = pickOthers(pool.length >= 4 ? pool : V.map(y => y.w), x.w, 5, i + 5);
    x.sens.forEach(s => { const q = blankSentence(s, x.w, '◎'); if (q && wrong.length) out.push(`${q}##${x.w}##${wrong.join('~~')}`); });
  });
  b.fill.forEach(x => out.push(`${x.q.replace(/＿+/g, '◎')}##${x.ok.join('~~')}##${x.ng.join('~~')}`));
  return out;
}

// 賓果（成語四欄）：詞##注音##解釋##例句
function makeBingoLines(b) {
  return vocab(b).map((x, i) => {
    const sen = x.sens.find(s => s.indexOf(x.w) >= 0) || '';
    const q = sen || x.mean || x.w;
    return `${x.w}##${zySpaced(x.w, x.z)}##${x.mean || ' '}##${q}`;
  });
}

// 填字：把有共同字的語詞串成一組（每組 2~5 個）
function makeCrosswordLines(b) {
  const V = vocab(b).filter(x => Array.from(x.w).length >= 2 && Array.from(x.w).length <= 6);
  // 規則：新加入的詞跟這一組只能有「一個」共同字，而且那個字還沒被別的詞交叉用過（不然排不出字謎）
  const used = new Set(), groups = [];
  V.forEach(x => {
    if (used.has(x.w)) return;
    const g = [x], cross = new Set(); used.add(x.w);
    let grew = true;
    while (grew && g.length < 5) {
      grew = false;
      for (const y of V) {
        if (used.has(y.w)) continue;
        const gChars = new Set(g.flatMap(z => Array.from(z.w)));
        const shared = uniq(Array.from(y.w).filter(c => gChars.has(c)));
        if (shared.length !== 1 || cross.has(shared[0])) continue;
        if (Array.from(y.w).filter(c => c === shared[0]).length > 1) continue;
        if (g.filter(z => z.w.indexOf(shared[0]) >= 0).length !== 1) continue;
        g.push(y); used.add(y.w); cross.add(shared[0]); grew = true;
        if (g.length >= 5) break;
      }
    }
    if (g.length >= 2) groups.push(g); else used.delete(x.w);
  });
  const out = [];
  groups.forEach(g => { g.forEach(x => out.push(`${x.w}##${x.mean || x.sens[0] || ''}`)); out.push('=====本題結束####'); });
  return out;
}

/* ---------------- 套進範本 ---------------- */
function fillTemplate(tplName, lines, overrides) {
  let t = fs.readFileSync(path.join(HERE, 'templates', tplName), 'utf8').replace(/^﻿/, '');
  const re = /(questionLines = function\(\)\{\/\*--這一行請勿更改--\n)([\s\S]*?)(\n-----\*\/\})/;
  if (!re.test(t)) throw new Error('範本格式不對：' + tplName);
  // 題目裡不可以出現 */ ，否則會把註解提前結束
  const body = lines.map(l => l.replace(/\*\//g, '* /')).join('\n');
  t = t.replace(re, (m, a, _b, c) => a + body + c);
  Object.entries(overrides || {}).forEach(([k, v]) => {
    const r = new RegExp('^(\\s*' + k + '\\s*=\\s*)([^;\\n]*)(;?)', 'm');
    const val = typeof v === 'string' ? JSON.stringify(v) : String(v);
    if (r.test(t)) t = t.replace(r, (m, a, _b, c) => a + val + ';'); else t = `${k} = ${val};\n` + t;
  });
  return t;
}

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function gamePage(game, setting, title) {
  const header = `/**\n * modulename: ${game.module}\n * template: ${game.tplRef}\n * 教材：${title}\n * 產生工具：雄網站遊戲套教材（遊戲程式來自 HTML5 FUN by 顏國雄 gsyan）\n */\n`;
  return `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<meta name="referrer" content="no-referrer">
<title>${esc(game.name)}｜${esc(title)}</title>
<style>html,body{margin:0;height:100%;background:${game.bg};font-family:"PingFang TC","Microsoft JhengHei",sans-serif}
#loading{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;font-size:28px;color:#fff;text-shadow:0 2px 4px #0006}</style>
</head><body>
<div id="loading">${esc(game.name)} 載入中…</div>
<script id="settingJS" type="text/javascript">
${header}${setting.replace(/<\/script/gi, '<\\/script')}
</script>
<script id="injectionJS" type="text/javascript" charset="utf-8" src="${ENGINE}html5_fun_embeded.js" modulename="${game.module}" autostart="true" background="${game.bg}"
  onerror="document.getElementById('loading').textContent='找不到遊戲程式（${ENGINE}），請確認資料夾完整或網路正常後重新整理'"></script>
<script>setTimeout(function(){var l=document.getElementById('loading');if(l)l.remove();},2500);</script>
</body></html>
`;
}

/* ---------------- 十款遊戲 ---------------- */
const GAMES = [
  { key: 'bingo', no: '01', name: '成語賓果', module: 'bingo', bg: '#33cc00',
    build: b => { const L = makeBingoLines(b); return L.length >= 8 ? { tpl: 'bingo-q-set-3.js', lines: L, ov: { optionColTotal: L.length >= 16 ? 4 : 3 }, note: `${L.length} 個語詞／成語，${L.length >= 16 ? '4×4' : '3×3'} 賓果` } : null; },
    need: '語詞＋成語合計至少 8 個' },
  { key: 'monster', no: '02', name: 'Monster 詞語大挑戰', module: 'monster', bg: '#5aa02c',
    build: b => { const L = makeMonsterLines(b); return L.length ? { tpl: 'monster-q-set.js', lines: L, note: `${L.length} 題例句填空` } : null; },
    need: '語詞／成語要有例句（或【填空題】）' },
  { key: 'frog', no: '03', name: '青蛙過河', module: 'frog', bg: '#8fd3ff', yuwen: 'frog-q-set-4.js', choice: 'frog-q-set-1.js' },
  { key: 'basketball', no: '04', name: '籃球高手', module: 'basketball', bg: '#c8e8ff', yuwen: 'basketball-q-set-4.js', choice: 'basketball-q-set-1.js' },
  { key: 'football', no: '05', name: '足球高手', module: 'football', bg: '#2e8b2e', yuwen: 'football-q-set-4.js', choice: 'football-q-set-1.js' },
  { key: 'ghost', no: '06', name: '抓鬼特攻隊', module: 'ghost', bg: '#5aa02c', choiceFirst: true, choice: 'ghost-q-set-1.js' },
  { key: 'baseball', no: '07', name: '王牌投手', module: 'baseball', bg: '#c8e8ff', choiceFirst: true, choice: 'baseball-q-set-1.js', ov: { optionsTotal: 4, optionColTotal: 2 } },
  { key: 'crossword', no: '08', name: '填字遊戲', module: 'crossword', bg: '#ffffff', tplRef: 'html5_crossword/crossword_set.js',
    build: b => { const L = makeCrosswordLines(b); const n = L.filter(x => x.startsWith('=====')).length; return n ? { tpl: 'crossword_set.js', lines: L, note: `${n} 組填字` } : null; },
    need: '要有共用同一個字的語詞（例：上面、下面）' },
  { key: 'shark', no: '09', name: '搶救公主', module: 'shark', bg: '#00bbff', choiceFirst: true, choice: 'shark-q-set-1.js', ov: { optionsTotal: 4, questionsToAnswer: 10 } },
];
GAMES.forEach(g => {
  if (g.build) return;
  g.build = b => {
    const Y = makeYuwenLines(b), C = makeChoiceLines(b);
    if (!g.choiceFirst && Y.length) return { tpl: g.yuwen, lines: Y, note: `${Y.length} 組形近字／多音字／同音字` };
    if (C.length) return { tpl: g.choice, lines: C, ov: g.ov, note: `${C.length} 題四選一` };
    return null;
  };
  g.need = '要有【形近字】【多音字】【同音字】或有解釋／例句的語詞';
});

/* ---------------- 主程式 ---------------- */
const bank = parseBank(fs.readFileSync(args.bank, 'utf8'));
if (bank.errors.length) { console.error('題庫有錯，請修正：\n' + bank.errors.join('\n')); process.exit(2); }
const title = bank.title || path.basename(args.bank, '.txt');
const outDir = path.resolve(args.out);
fs.mkdirSync(outDir, { recursive: true });
const only = args.only ? String(args.only).split(',') : null;
const made = [], skipped = [];
GAMES.forEach(g => {
  if (only && !only.includes(g.key)) return;
  const r = g.build(bank);
  if (!r) { skipped.push(`${g.name}：${g.need}`); return; }
  const tplRef = g.tplRef || ('editor/templates/' + r.tpl);
  const setting = fillTemplate(r.tpl, r.lines, Object.assign({}, r.ov || {}));
  const file = `${g.no}_${g.name.replace(/\s+/g, '')}.html`;
  fs.writeFileSync(path.join(outDir, file), gamePage(Object.assign({}, g, { tplRef }), setting, title));
  made.push({ g, file, note: r.note });
});
// 第 10 款：雄筆順（直接用網址帶生字，不需要題庫檔）
let strokeURL = '';
if (bank.chars && (!only || only.includes('stroke'))) {
  strokeURL = ENGINE + 'html5_stroke_parts/html5_stroke_parts.html?words=' + encodeURIComponent(bank.chars);
  const file = '10_雄筆順.html';
  fs.writeFileSync(path.join(outDir, file), `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>雄筆順｜${esc(title)}</title>
<meta http-equiv="refresh" content="0;url=${esc(strokeURL)}"></head><body style="font-size:24px;font-family:sans-serif;padding:24px">正在打開筆順練習（${esc(bank.chars)}）…
<a href="${esc(strokeURL)}">沒有自動打開請按這裡</a></body></html>\n`);
  made.push({ g: { name: '雄筆順', no: '10', key: 'stroke' }, file, note: `${Array.from(bank.chars).length} 個生字` });
} else if (!bank.chars) skipped.push('雄筆順：要有 @生字');

// 目錄頁（滿版）
const cards = made.map(m => `<a class="card" href="${encodeURI(m.file)}"><b>${m.g.no}</b><span>${esc(m.g.name)}</span><small>${esc(m.note)}</small></a>`).join('\n');
fs.writeFileSync(path.join(outDir, 'index.html'), `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}｜遊戲目錄</title><style>
:root{--bg:#fffaf0;--ink:#3a2a10;--card:#fff;--line:#f0c060;--accent:#e07a00}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:"PingFang TC","Microsoft JhengHei",sans-serif;padding:16px}
h1{margin:4px 0 6px;font-size:clamp(26px,3.2vw,44px)}p{margin:0 0 14px;font-size:clamp(16px,1.5vw,22px)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:14px;width:100%}
.card{display:flex;flex-direction:column;gap:6px;padding:18px;border:3px solid var(--line);border-radius:18px;background:var(--card);text-decoration:none;color:var(--ink);min-height:150px}
.card:hover{border-color:var(--accent);transform:translateY(-2px)}.card b{font-size:18px;color:var(--accent)}.card span{font-size:clamp(22px,2.2vw,32px);font-weight:700}.card small{font-size:17px;color:#7a6440}
.chars{font-size:clamp(22px,2.4vw,34px);letter-spacing:.2em}footer{margin-top:16px;font-size:14px;color:#8a7a60}
</style></head><body>
<p><a href="../index.html">← 回總目錄</a></p>
<h1>${esc(title)}</h1>
${bank.chars ? `<p>生字：<span class="chars">${esc(bank.chars)}</span></p>` : ''}
<p>點一個遊戲開始玩。</p>
<div class="grid">${cards}</div>
<footer>遊戲程式：HTML5 FUN by 顏國雄（gsyan888.github.io/html5_fun）的備份副本，教學自用；題目由老師的教材套入。</footer>
</body></html>\n`);

console.log(`✓ ${title}：做好 ${made.length} 款 → ${outDir}`);
made.forEach(m => console.log(`  ${m.file}（${m.note}）`));
if (skipped.length) { console.log('沒做（教材不夠）：'); skipped.forEach(s => console.log('  ' + s)); }
if (warnings.length) { console.log('請確認：'); uniq(warnings).forEach(w => console.log('  ' + w)); }
if (strokeURL) console.log('筆順網址：' + strokeURL);

// --home：重新產生「上一層」的總目錄 index.html（列出所有課）
if (args.home) {
  const root = path.dirname(outDir);
  const lessons = fs.readdirSync(root).filter(d => d !== 'engine' && d !== 'tools' && fs.existsSync(path.join(root, d, 'index.html')))
    .sort().map(d => { const h = fs.readFileSync(path.join(root, d, 'index.html'), 'utf8'); const t = (h.match(/<h1>([^<]*)<\/h1>/) || [])[1] || d; const c = (h.match(/class="chars">([^<]*)</) || [])[1] || ''; return { d, t, c }; });
  fs.writeFileSync(path.join(root, 'index.html'), `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>國語遊戲教室</title><style>
:root{--bg:#f4fbff;--ink:#183048;--card:#fff;--line:#8cc8f0;--accent:#1f78c8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:"PingFang TC","Microsoft JhengHei",sans-serif;padding:16px}
h1{margin:4px 0 14px;font-size:clamp(28px,3.4vw,48px)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:14px;width:100%}
.card{display:flex;flex-direction:column;gap:8px;padding:20px;border:3px solid var(--line);border-radius:18px;background:var(--card);text-decoration:none;color:var(--ink);min-height:140px}
.card:hover{border-color:var(--accent)}.card b{font-size:clamp(22px,2.2vw,32px)}.card span{font-size:clamp(20px,2vw,28px);letter-spacing:.15em;color:#4a6a88}
footer{margin-top:16px;font-size:14px;color:#6a8098}</style></head><body>
<h1>國語遊戲教室</h1>
<div class="grid">${lessons.map(l => `<a class="card" href="${encodeURI(l.d)}/"><b>${esc(l.t)}</b><span>${esc(l.c)}</span></a>`).join('\n')}</div>
<footer>遊戲程式：HTML5 FUN by 顏國雄（gsyan888.github.io/html5_fun）的備份副本，教學自用。</footer>
</body></html>\n`);
  console.log('✓ 總目錄已更新：' + lessons.length + ' 課');
}
