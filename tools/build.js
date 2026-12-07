#!/usr/bin/env node
/*
 * 雄網站（HTML5 FUN by 顏國雄 gsyan）遊戲套教材產生器
 *
 * 用法：node build.js --bank 題庫/康軒1上_第1課_拍拍手.txt --out 輸出/康軒1上_第1課_拍拍手
 *       [--only bingo,monster]   只做某幾款
 *       [--dict ../../國語遊戲工具/skill]   自動注音用的字典資料夾（預設就是這個）
 *
 * 做法：完全不改雄老師的遊戲程式。每款遊戲用雄老師「烘焙機」的官方題庫範本（templates/），
 *       只把題目那一段換成老師的教材，包成一個 HTML。遊戲程式預設從自己的副本 ../engine/ 載入。
 *       每個遊戲頁開啟時先出現「遊戲設定」（setup-panel.js）：老師可調選項數、時間、題數、勾選語詞，
 *       按「開始遊戲」才把改好的題庫交給雄老師的遊戲（id="settingJS" + html5_fun_embeded.js）。
 *       題庫可寫 @學期 @年級 @課次，總目錄依學期、年級分區；Drive 用 drive-layout.js 排成 學期／年級／課次。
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
    if ((m = line.match(/^@學期\s*[:：]?\s*(.+)$/))) { b.term = m[1].trim(); return; }
    if ((m = line.match(/^@年級\s*[:：]?\s*(.+)$/))) { b.grade = m[1].trim(); return; }
    if ((m = line.match(/^@課次\s*[:：]?\s*(.+)$/))) { b.lesson = m[1].trim(); return; }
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
const YLABEL = new Map();
function makeYuwenLines(b) {
  const out = [];
  b.similar.forEach(s => {
    const L = [s.cs.join(' ')].concat(...s.groups.map(g => g.map(x => zyPairs(x.w, x.z)))).join(',');
    YLABEL.set(L, '形近 ' + s.cs.join('、')); out.push(L);
  });
  b.poly.forEach(p => {
    // 多音字：第一欄是各個讀音，後面每個詞把那個字寫成 讀音+字
    const ch = p.head;
    const parts = [p.items.map(x => x.k).join(' ')];
    p.items.forEach(it => it.ws.forEach(x => {
      const z = zhuyinOf(x.w, x.z), cs = Array.from(x.w);
      parts.push(cs.map((c, i) => (c === ch ? it.k : (z[i] || '')) + c).join(' '));
    }));
    YLABEL.set(parts.join(','), '多音 ' + ch); out.push(parts.join(','));
  });
  b.homo.forEach(h => {
    const head = h.items.map(x => h.head + x.k).join(' ');
    const parts = [head];
    h.items.forEach(it => it.ws.forEach(x => {
      const z = zhuyinOf(x.w, x.z), cs = Array.from(x.w);
      parts.push(cs.map((c, i) => (c === it.k ? h.head : (z[i] || '')) + c).join(' '));
    }));
    YLABEL.set(parts.join(','), '同音 ' + h.head); out.push(parts.join(','));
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
// 用遊戲本身的排版程式（engine/html5_crossword/crossword_generator.js）實際試排，
// 排得進去才放進同一組，避免遊戲出現「抱歉！這些無法做成字謎」。
let _CWGen = null;
function crosswordGen() {
  if (_CWGen !== null) return _CWGen;
  _CWGen = false;
  try {
    const vm = require('vm');
    const src = fs.readFileSync(path.join(HERE, '..', 'engine', 'html5_crossword', 'crossword_generator.js'), 'utf8');
    const ctx = { Math, console };
    vm.createContext(ctx);
    vm.runInContext(src + '\n;this.__G = CrosswordGenerator;', ctx);
    _CWGen = ctx.__G;
  } catch (e) { warnings.push('填字：找不到排版程式，改用簡易分組（' + e.message + '）'); }
  return _CWGen;
}
// 遊戲每次開始會試排 10 次；這裡模擬 40 次開局，每次都要排得出來才算可以
function crosswordOK(words) {
  const G = crosswordGen();
  if (!G) return true;
  for (let t = 0; t < 40; t++) {
    const g = new G(words.slice(), words.map(() => ''));
    if (g.getSquareGrid(10) == null) return false;
  }
  return true;
}
function makeCrosswordLines(b) {
  const V = vocab(b).filter(x => Array.from(x.w).length >= 2 && Array.from(x.w).length <= 6);
  const used = new Set(), groups = [];
  const tryGrow = (g) => {
    let grew = true;
    while (grew && g.length < 5) {
      grew = false;
      for (const y of V) {
        if (used.has(y.w)) continue;
        const gChars = new Set(g.flatMap(z => Array.from(z.w)));
        if (!Array.from(y.w).some(c => gChars.has(c))) continue;   // 至少要有一個共同字才接得上
        if (!crosswordOK(g.map(z => z.w).concat(y.w))) continue;   // 實際排排看
        g.push(y); used.add(y.w); grew = true;
        if (g.length >= 5) break;
      }
    }
  };
  V.forEach(x => {
    if (used.has(x.w)) return;
    const g = [x]; used.add(x.w);
    tryGrow(g);
    if (g.length >= 2) groups.push(g); else used.delete(x.w);
  });
  const left = V.filter(x => !used.has(x.w)).map(x => x.w);
  if (left.length) warnings.push('填字：這些語詞排不進字謎（跟別的詞沒有共同字，或交叉時會撞在一起），填字遊戲先不放，其他遊戲照常有：' + left.join('、'));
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

const SETUP_JS = fs.readFileSync(path.join(HERE, 'setup-panel.js'), 'utf8');
function gamePage(game, setting, title, cfg) {
  const header = `/**\n * modulename: ${game.module}\n * template: ${game.tplRef}\n * 教材：${title}\n * 產生工具：雄網站遊戲套教材（遊戲程式來自 HTML5 FUN by 顏國雄 gsyan）\n */\n`;
  const safe = s => s.replace(/<\/script/gi, '<\\/script');
  const C = Object.assign({ key: game.key, name: game.name, title, module: game.module, bg: game.bg }, cfg);
  return `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<meta name="referrer" content="no-referrer">
<title>${esc(game.name)}｜${esc(title)}</title>
<style>html,body{margin:0;height:100%;background:${game.bg};font-family:"PingFang TC","Microsoft JhengHei",sans-serif}
#loading{position:fixed;inset:0;display:none;align-items:center;justify-content:center;font-size:28px;color:#fff;text-shadow:0 2px 4px #0006}</style>
</head><body>
<div id="loading">${esc(game.name)} 載入中…</div>
<!-- 題庫原文：按「開始遊戲」後，依設定頁的選擇改好，才變成 id="settingJS" 交給雄老師的遊戲 -->
<script id="settingSrc" type="text/plain">
${header}${safe(setting)}
</script>
<script>window.ENGINE_SRC = ${JSON.stringify(ENGINE + 'html5_fun_embeded.js')};
window.GAME_CFG = ${safe(JSON.stringify(C))};</script>
<script>
${safe(SETUP_JS)}
</script>
</body></html>
`;
}

// 設定頁可以調的項目（變數名稱都是雄老師遊戲本來就有的設定）
const SEC = (arr) => arr.map(n => [n, n + ' 秒']);
const OPTN = (arr) => arr.map(n => [n, n + ' 個']);
function setupCfg(key, kind, r) {
  const k = [];
  if (key === 'bingo') {
    k.push({ id: 'optionColTotal', v: 'optionColTotal', label: '賓果格數', opts: [[3, '3×3'], [4, '4×4'], [5, '5×5']], def: (r.ov && r.ov.optionColTotal) || 3, hint: '格數越少越簡單' });
    k.push({ id: 'question_field_number', v: 'question_field_number', label: '題目顯示', opts: [[3, '例句'], [2, '解釋']], def: 3 });
    k.push({ id: 'question_text_speaking_enabled', v: 'question_text_speaking_enabled', label: '電腦唸題目', opts: [[false, '不唸'], [true, '唸出來']], def: false });
  } else if (key === 'monster') {
    k.push({ id: 'opts', label: '選項數量（畫面上出現幾個語詞）', opts: OPTN([2, 3, 4, 5, 6]), def: 6, hint: '選項越少越容易找到' });
    k.push({ id: 'timerDefault', v: 'timerDefault', label: '每關時間', opts: SEC([30, 45, 60, 90, 120, 180]), def: 60 });
  } else if (kind === 'yuwen') {
    const d = { frog: 5, basketball: 5, football: 4 }[key];
    k.push({ id: 'optionsTotal', v: 'optionsTotal', label: '選項數量', opts: OPTN([2, 3, 4, 5]), def: d, hint: '選項越少越簡單' });
    if (key === 'frog') k.push({ id: 'theNumberOfQuestions', v: 'theNumberOfQuestions', label: '題數', opts: [[0, '全部'], [5, '5 題'], [10, '10 題'], [15, '15 題'], [20, '20 題']], def: 0 });
  } else if (kind === 'choice') {
    k.push({ id: 'opts', label: '選項數量', opts: OPTN([2, 3, 4]), def: 4, hint: '選項越少越簡單（正確答案一定會留著）' });
    if (key === 'ghost') {
      k.push({ id: 'timerStartSeconds', v: 'timerStartSeconds', label: '每關時間', opts: SEC([20, 30, 45, 60, 90, 120]), def: 30 });
      k.push({ id: 'holdTime', v: 'holdTime', label: '鬼出現多久', opts: SEC([1, 2, 3, 4, 5]), def: 2, hint: '秒數越多越容易打到' });
    }
    if (key === 'baseball') k.push({ id: 'timerStartSeconds', v: 'timerStartSeconds', label: '每題時間', opts: SEC([15, 20, 30, 45, 60, 90]), def: 30 });
    if (key === 'shark') {
      k.push({ id: 'questionsToAnswer', v: 'questionsToAnswer', label: '要答對幾題才過關', opts: [[5, '5 題'], [10, '10 題'], [15, '15 題'], [20, '20 題']], def: 10 });
      k.push({ id: 'timerDefault', v: 'timerDefault', label: '總時間', opts: SEC([60, 90, 120, 180, 240, 300]), def: 120 });
    }
    if (key === 'frog') k.push({ id: 'theNumberOfQuestions', v: 'theNumberOfQuestions', label: '題數', opts: [[0, '全部'], [5, '5 題'], [10, '10 題'], [15, '15 題'], [20, '20 題']], def: 0 });
  }
  const labels = r.lines.map(l => {
    if (YLABEL.has(l)) return YLABEL.get(l);
    const f = l.split('##');
    if (kind === 'choice') return f[Number(f[1]) + 1] || f[0];
    if (key === 'monster') return (f[1] || '').split('~~')[0] || f[0];
    return f[0];
  });
  return { kind, knobs: k, labels, optVar: kind === 'choice' && key !== 'ghost' ? 'optionsTotal' : '' };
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
    if (!g.choiceFirst && Y.length) return { kind: 'yuwen', tpl: g.yuwen, lines: Y, note: `${Y.length} 組形近字／多音字／同音字` };
    if (C.length) return { kind: 'choice', tpl: g.choice, lines: C, ov: g.ov, note: `${C.length} 題四選一` };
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
  const kind = r.kind || (g.key === 'crossword' ? 'crossword' : g.key);
  fs.writeFileSync(path.join(outDir, file), gamePage(Object.assign({}, g, { tplRef }), setting, title, setupCfg(g.key, kind, r)));
  made.push({ g, file, note: r.note });
});
// 第 10 款：雄筆順（直接用網址帶生字，不需要題庫檔）
let strokeURL = '';
if (bank.chars && (!only || only.includes('stroke'))) {
  strokeURL = ENGINE + 'html5_stroke_parts/html5_stroke_parts.html?words=' + encodeURIComponent(bank.chars);
  const file = '10_雄筆順.html';
  // 用整頁 iframe 打開筆順練習，左下角留「回遊戲選單」按鈕（不改雄老師的程式）
  fs.writeFileSync(path.join(outDir, file), `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>雄筆順｜${esc(title)}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;font-family:"PingFang TC","Microsoft JhengHei",sans-serif}iframe{border:0;width:100%;height:100%;display:block}
#gameBar{position:fixed;left:6px;bottom:6px;z-index:10;display:flex;gap:6px}#gameBar a{font-size:22px;padding:8px 14px;border-radius:12px;background:rgba(255,255,255,.85);color:#3a2a10;text-decoration:none;box-shadow:0 1px 4px #0003}</style></head>
<body><iframe src="${esc(strokeURL)}" allow="autoplay; fullscreen" title="雄筆順 ${esc(bank.chars)}"></iframe>
<div id="gameBar"><a href="index.html">🏠 遊戲選單</a><a href="${esc(strokeURL)}" target="_blank">↗ 全螢幕開</a></div></body></html>\n`);
  made.push({ g: { name: '雄筆順', no: '10', key: 'stroke' }, file, note: `${Array.from(bank.chars).length} 個生字` });
} else if (!bank.chars) skipped.push('雄筆順：要有 @生字');

/* ---------------- 第 11、12 款：雄老師部落格上的遊戲（PARTDLE 兜一兜、Stroke Quest 字詞解謎） ----------------
 * 遊戲程式是部落格頁面的備份（engine/html5_partdle、engine/html5_strokequest），原樣保留；
 * tools/gsyan-shim.js 把「向 Google 試算表要題目」換成本課語詞，部件資料改讀 engine 備份。 */
const SHIM_JS = fs.readFileSync(path.join(HERE, 'gsyan-shim.js'), 'utf8');
function blogGamePage(o) {
  const safe = s => s.replace(/<\/script/gi, '<\\/script');
  const C = { key: o.key, name: o.name, title, module: o.key, bg: o.bg, kind: 'list', knobs: [], labels: o.lines.map(l => l.split('##')[0]), optVar: '' };
  const setting = 'questionLines = function(){/*--這一行請勿更改--\n' + o.lines.map(l => l.replace(/\*\//g, '* /')).join('\n') + '\n-----*/}';
  return `<!DOCTYPE html>
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${esc(o.pageTitle)}｜${esc(title)}</title>
${o.css.map(c => `<link rel="stylesheet" href="${ENGINE}${c}">`).join('\n')}
<style>html,body{margin:0;min-height:100%;background:${o.bg};font-family:"PingFang TC","Microsoft JhengHei",sans-serif}${o.extraCss || ''}</style>
</head><body>
${fs.readFileSync(path.join(HERE, 'templates', o.body), 'utf8')}
<!-- 遊戲程式：${esc(o.credit)}（備份副本，原樣保留） -->
<script id="settingSrc" type="text/plain">
${safe(setting)}
</script>
<script>window.WG_ENGINE = ${JSON.stringify(ENGINE)};
window.GAME_CFG = ${safe(JSON.stringify(C))};</script>
<script>
${safe(SHIM_JS)}
</script>
${o.js.map(j => `<script src="${ENGINE}${j}"></script>`).join('\n')}
<script>
${o.launch}
</script>
<script>
${safe(SETUP_JS)}
</script>
</body></html>
`;
}
{
  // 只用 2 個字以上的語詞／成語
  const V = vocab(bank).filter(x => Array.from(x.w).length >= 2);
  const hintOf = x => {
    const m = (x.mean || '').trim();
    if (m) return m;
    const s = x.sens.map(t => blankSentence(t, x.w, '＿＿')).find(Boolean);
    return s || '本課語詞';
  };
  if ((!only || only.includes('partdle')) && V.length) {
    const file = '11_PARTDLE兜一兜.html';
    fs.writeFileSync(path.join(outDir, file), blogGamePage({
      key: 'partdle', name: 'PARTDLE 兜一兜', pageTitle: 'PARTDLE 兜一兜', bg: '#ffffff',
      lines: V.map(x => `${x.w}##${(x.mean || '').replace(/##/g, ' ')}`),
      css: ['html5_partdle/partdle.css'], body: 'partdle-body.html', js: ['html5_partdle/partdle.js'],
      credit: 'PARTDLE 兜一兜 by gsyan 顏國雄 https://gsyan888.blogspot.com/2024/06/html5-fun-partdle.html',
      extraCss: '#sidebarOpenBtn,#mySidebar{display:none!important}#gameBar{left:110px!important;top:8px!important;bottom:auto!important}',
      launch: `window.WG_LAUNCH = function (lines) {
  var words = lines.map(function (l) { return l.split('##')[0]; });
  window.WG_GVIZ = function () { return { status: 'ok', table: { cols: [{ label: '' }], parsedNumHeaders: 0, rows: words.map(function (w) { return { c: [{ v: w }] }; }) } }; };
  history.replaceState(null, '', location.pathname + '?id=' + window.WG_LOCAL_ID);
  window.start();
};`
    }));
    made.push({ g: { name: 'PARTDLE 兜一兜', no: '11', key: 'partdle' }, file, note: `${V.length} 個語詞拼部件` });
  }
  if ((!only || only.includes('strokequest')) && V.length) {
    const file = '12_StrokeQuest字詞解謎.html';
    const Q = V.slice(0, 50);
    fs.writeFileSync(path.join(outDir, file), blogGamePage({
      key: 'strokequest', name: 'Stroke Quest 字詞解謎', pageTitle: 'Stroke Quest', bg: '#f1f5f9',
      lines: Q.map(x => `${x.w}##${hintOf(x).replace(/##/g, ' ')}`),
      css: ['html5_strokequest/strokequest.css'], body: 'strokequest-body.html',
      js: ['html5_strokequest/gsheet.js', 'html5_partdle/stroke_parts_data.js', 'html5_strokequest/strokequest.js'],
      credit: 'Stroke Quest 字詞解謎 by gsyan 顏國雄 https://gsyan888.blogspot.com/p/stroke-quest.html',
      extraCss: '#menu-btn{display:none!important}#gameBar{top:8px!important;bottom:auto!important}#gameBar a,#gameBar button{font-size:18px!important;padding:6px 10px!important}@media(max-width:1000px){.app-header{margin-top:34px!important}}',
      launch: `window.WG_LAUNCH = function (lines) {
  var Q = lines.map(function (l) { var f = l.split('##'); return [f[0], f[1] || '本課語詞']; });
  window.fetchQuestionFromeSheet = async function () { return Q; };
  window.start();
};`
    }));
    made.push({ g: { name: 'Stroke Quest 字詞解謎', no: '12', key: 'strokequest' }, file, note: `${Q.length} 個語詞補筆畫` });
  }
}

/* ---------------- 第 13、14 款：DD PETALS 花瓣字（造詞、寫形近字） ----------------
 * 遊戲頁 engine/html5_ddpetals/dd-petals.html 是部落格遊戲頁的備份，用網址帶本課生字：
 * ?words=生字 → 造詞；?radical=生字 → 寫出含有這個字（部件）的形近字。 */
function petalsPage(name, url, chars) {
  return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)}｜${esc(title)}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;font-family:"PingFang TC","Microsoft JhengHei",sans-serif}iframe{border:0;width:100%;height:100%;display:block}
#gameBar{position:fixed;left:70px;bottom:6px;z-index:10;display:flex;gap:6px}#gameBar a{font-size:20px;padding:6px 12px;border-radius:12px;background:rgba(255,255,255,.85);color:#3a2a10;text-decoration:none;box-shadow:0 1px 4px #0003}</style></head>
<body><iframe src="${esc(url)}" allow="autoplay; fullscreen; clipboard-write" title="${esc(name)} ${esc(chars)}"></iframe>
<div id="gameBar"><a href="index.html">🏠 遊戲選單</a><a href="${esc(url)}" target="_blank">↗ 全螢幕開</a></div></body></html>\n`;
}
if (bank.chars) {
  const enc = encodeURIComponent(bank.chars), n = Array.from(bank.chars).length;
  if (!only || only.includes('petals')) {
    const file = '13_DDPETALS花瓣字_造詞.html';
    fs.writeFileSync(path.join(outDir, file), petalsPage('DD PETALS 花瓣字：造詞', ENGINE + 'html5_ddpetals/dd-petals.html?words=' + enc, bank.chars));
    made.push({ g: { name: 'DD PETALS 花瓣字：造詞', no: '13', key: 'petals' }, file, note: `${n} 個生字，寫出能組成語詞的字` });
  }
  if (!only || only.includes('petals2')) {
    const file = '14_DDPETALS花瓣字_寫形近字.html';
    fs.writeFileSync(path.join(outDir, file), petalsPage('DD PETALS 花瓣字：寫形近字', ENGINE + 'html5_ddpetals/dd-petals.html?radical=' + enc, bank.chars));
    made.push({ g: { name: 'DD PETALS 花瓣字：寫形近字', no: '14', key: 'petals2' }, file, note: `${n} 個生字，寫出含有這個字的字` });
  }
}

// 第 15 款：遮字猜猜看（我們自己做的全班大螢幕遊戲，題庫放在 zhezi/banks/<這一課的資料夾名>.txt）
if (!only || only.includes('zhezi')) {
  const Z = require('./zhezi-banks.js'), id = path.basename(outDir);
  const zr = Z.makeZheziBank(path.resolve(args.bank), id);
  if (zr && zr.n) {
    const url = 'https://andice0107.github.io/word-games/zhezi/?bank=' + encodeURIComponent(id);
    const file = '15_遮字猜猜看.html';
    fs.writeFileSync(path.join(outDir, file), `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>遮字猜猜看｜${esc(title)}</title>
<style>html,body{margin:0;height:100%;overflow:hidden;font-family:"PingFang TC","Microsoft JhengHei",sans-serif}iframe{border:0;width:100%;height:100%;display:block}
#gameBar{position:fixed;left:6px;bottom:6px;z-index:10;display:flex;gap:6px}#gameBar a{font-size:22px;padding:8px 14px;border-radius:12px;background:rgba(255,255,255,.85);color:#3a2a10;text-decoration:none;box-shadow:0 1px 4px #0003}</style></head>
<body><iframe src="${esc(url)}" allow="fullscreen" title="遮字猜猜看 ${esc(title)}"></iframe>
<div id="gameBar"><a href="index.html">🏠 遊戲選單</a><a href="${esc(url)}" target="_blank">↗ 全螢幕開</a></div></body></html>\n`);
    made.push({ g: { name: '遮字猜猜看', no: '15', key: 'zhezi' }, file, note: `${zr.n} 題（生字、語詞、成語），全班大螢幕搶答＋寫字` });
  } else if (!zr) skipped.push('遮字猜猜看：找不到 zhezi 資料夾');
}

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
<p><a href="../index.html${require('./home.js').backHash({ term: bank.term, grade: bank.grade })}">← 回課次清單</a></p>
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
fs.writeFileSync(path.join(outDir, 'lesson.json'), JSON.stringify({ title, chars: bank.chars, term: bank.term || '', grade: bank.grade || '', lesson: bank.lesson || '' }, null, 1) + '\n');
if (args.home) {
  const root = path.dirname(outDir);
  const H = require('./home.js');
  const lessons = H.scan(root).map(l => Object.assign(l, { href: encodeURI(l.dir) + '/' }));
  fs.writeFileSync(path.join(root, 'index.html'), H.render(lessons));
  console.log('✓ 總目錄已更新：' + lessons.length + ' 課');
}
