// 由 tools/題庫/*.txt 產生「遮字猜猜看」題庫（zhezi/banks/<課的資料夾名>.txt，並更新 banks/index.json）
// 用法：node tools/zhezi-banks.js            → 全部重做（依檔名「康軒4上_第7課」對到 kh4a-07）
//       build.js 每做一課也會呼叫 makeZheziBank()，所以平常不用另外跑。
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const zdir = path.join(root, 'zhezi');

let D = null, dict = null;
function load() {
  if (D) return;
  const ctx = {};
  new Function('root', fs.readFileSync(path.join(zdir, 'data.js'), 'utf8').replace(/\}\)\(this\);\s*$/, '})(root);'))(ctx);
  D = ctx.ZData;
  dict = JSON.parse(fs.readFileSync(path.join(zdir, 'data', 'zhuyin-dict.json'), 'utf8'));
}

// srcFile：老師的題庫 .txt；id：這一課的資料夾名（例：kh1a-01）。回傳 {id, title, n} 或 null（沒有 zhezi 資料夾時）
function makeZheziBank(srcFile, id) {
  if (!fs.existsSync(path.join(zdir, 'data.js'))) return null;
  load();
  const txt = fs.readFileSync(srcFile, 'utf8').split(/\r?\n/);
  let title = '', chars = '', sec = '', term = '', grade = '', lesson = '';
  const words = [], idioms = [];
  txt.forEach(l => {
    l = l.trim(); let m;
    if ((m = l.match(/^@標題\s*(.+)$/))) title = m[1].trim();
    else if ((m = l.match(/^@生字\s*(.+)$/))) chars = m[1].replace(/\s/g, '');
    else if ((m = l.match(/^@學期\s*(.+)$/))) term = m[1].trim();
    else if ((m = l.match(/^@年級\s*(.+)$/))) grade = m[1].trim();
    else if ((m = l.match(/^@課次\s*(.+)$/))) lesson = m[1].trim().replace(/_/g, ' ');
    else if ((m = l.match(/^【(.+)】$/))) sec = m[1];
    else if (l && !l.startsWith('//') && !l.startsWith('@')) {
      const first = l.split(/\s*##\s*/)[0].trim();
      if (sec === '語詞') words.push(first); else if (sec === '成語') idioms.push(first);
    }
  });
  const line = w => {
    let word = w, zy = null;
    const p = w.split(/\s*[|｜]\s*/); if (p.length > 1) { word = p[0]; zy = p[1].trim().split(/\s+/); }
    const cs = Array.from(word).filter(D.isHan);
    if (!zy || zy.length !== cs.length) zy = D.annotate(cs, dict);
    return cs.join('') + '｜' + zy.join(' ');
  };
  const body = ['@標題 ' + title, '// 內容取自老師提供的教材題庫（tools/題庫/' + path.basename(srcFile) + '），注音由教育部字典自動標注',
    '', '【生字】', ...Array.from(chars).map(line), '', '【語詞】', ...words.map(line), '', '【成語】', ...idioms.map(line), ''].join('\n');
  const out = path.join(zdir, 'banks');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, id + '.txt'), body);
  const ixf = path.join(out, 'index.json');
  let index = []; try { index = JSON.parse(fs.readFileSync(ixf, 'utf8')); } catch (e) {}
  index = index.filter(x => x.id !== id).concat([{ id, name: title.replace(/　/g, ' '), file: id + '.txt', term, grade, lesson }]).sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(ixf, JSON.stringify(index, null, 1));
  return { id, title, n: Array.from(chars).length + words.length + idioms.length };
}
module.exports = { makeZheziBank };

if (require.main === module) {
  const src = path.join(__dirname, '題庫');
  fs.readdirSync(src).filter(f => f.endsWith('.txt')).sort().forEach(f => {
    const m = f.match(/^(康軒|南一|翰林)(\d)([上下])_第(\d+)課/); if (!m) return;
    const id = { 康軒: 'kh', 南一: 'ny', 翰林: 'hl' }[m[1]] + m[2] + (m[3] === '上' ? 'a' : 'b') + '-' + String(+m[4]).padStart(2, '0');
    const r = makeZheziBank(path.join(src, f), id);
    if (r) console.log(r.id, r.title, r.n + ' 題');
  });
}
