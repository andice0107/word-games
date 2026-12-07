// 由 tools/題庫/*.txt 產生「遮字猜猜看」內建題庫（zhezi/banks/）
// 用法：node tools/zhezi-banks.js
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const ctx = {}; new Function('root', fs.readFileSync(path.join(root, 'zhezi', 'data.js'), 'utf8').replace(/\}\)\(this\);\s*$/, '})(root);'))(ctx);
const D = ctx.ZData;
const dict = JSON.parse(fs.readFileSync(path.join(root, 'zhezi', 'data', 'zhuyin-dict.json'), 'utf8'));
const src = path.join(__dirname, '題庫'), out = path.join(root, 'zhezi', 'banks');
fs.mkdirSync(out, { recursive: true });
const index = [];
const NUM = { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九', 10: '十' };
fs.readdirSync(src).filter(f => f.endsWith('.txt')).sort().forEach(f => {
  const txt = fs.readFileSync(path.join(src, f), 'utf8').split(/\r?\n/);
  let title = '', chars = '', sec = '', lessonDir = '';
  const words = [], idioms = [];
  txt.forEach(l => {
    l = l.trim(); let m;
    if ((m = l.match(/^@標題\s*(.+)$/))) title = m[1].trim();
    else if ((m = l.match(/^@生字\s*(.+)$/))) chars = m[1].replace(/\s/g, '');
    else if ((m = l.match(/^【(.+)】$/))) sec = m[1];
    else if (l && !l.startsWith('//') && !l.startsWith('@')) {
      const first = l.split(/\s*##\s*/)[0].trim();
      if (sec === '語詞') words.push(first); else if (sec === '成語') idioms.push(first);
    }
  });
  const m = f.match(/第(\d+)課/); const no = m ? +m[1] : 0;
  const id = 'kh1a-' + String(no).padStart(2, '0');
  const line = w => {
    let word = w, zy = null;
    const p = w.split(/\s*[|｜]\s*/); if (p.length > 1) { word = p[0]; zy = p[1].trim().split(/\s+/); }
    const cs = Array.from(word).filter(D.isHan);
    if (!zy || zy.length !== cs.length) zy = D.annotate(cs, dict);
    return cs.join('') + '｜' + zy.join(' ');
  };
  const body = ['@標題 ' + title, '// 內容取自老師提供的康軒教材題庫（tools/題庫/' + f + '），注音由教育部字典自動標注', '', '【生字】', ...Array.from(chars).map(line), '', '【語詞】', ...words.map(line), '', '【成語】', ...idioms.map(line), ''].join('\n');
  fs.writeFileSync(path.join(out, id + '.txt'), body);
  index.push({ id, name: title.replace(/　/g, ' '), file: id + '.txt' });
  console.log(id, title, Array.from(chars).length, words.length, idioms.length);
});
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 1));
