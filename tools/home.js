// 總目錄（國語遊戲教室）：依「學期 → 年級」分區列出每一課。build.js 和 drive-layout.js 共用。
'use strict';
const fs = require('fs'), path = require('path');
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const GRADES = ['一年級', '二年級', '三年級', '四年級', '五年級', '六年級'];

// 找出 root 底下每一課（有 lesson.json 的資料夾）
function scan(root) {
  return fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'lesson.json'))).sort()
    .map(d => Object.assign({ dir: d }, JSON.parse(fs.readFileSync(path.join(root, d, 'lesson.json'), 'utf8'))));
}

function render(lessons) {
  const terms = [];
  lessons.forEach(l => {
    const tk = l.term || '其他', gk = l.grade || '';
    let T = terms.find(x => x.k === tk); if (!T) terms.push(T = { k: tk, g: [] });
    let G = T.g.find(x => x.k === gk); if (!G) T.g.push(G = { k: gk, l: [] });
    G.l.push(l);
  });
  terms.sort((a, b) => b.k.localeCompare(a.k, 'zh-Hant'));
  terms.forEach(T => T.g.sort((a, b) => GRADES.indexOf(a.k) - GRADES.indexOf(b.k)));
  const body = terms.map(T => `<section><h2>${esc(T.k)}</h2>` + T.g.map(G => (G.k ? `<h3>${esc(G.k)}</h3>` : '') +
    `<div class="grid">${G.l.map(l => `<a class="card" href="${l.href}"><b>${esc((l.lesson || l.title).replace(/_/g, " "))}</b><small>${esc(l.title)}</small><span>${esc(l.chars || '')}</span></a>`).join('\n')}</div>`).join('\n') + '</section>').join('\n');
  return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>國語遊戲教室</title><style>
:root{--bg:#f4fbff;--ink:#183048;--card:#fff;--line:#8cc8f0;--accent:#1f78c8}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:"PingFang TC","Microsoft JhengHei",sans-serif;padding:16px}
h1{margin:4px 0 10px;font-size:clamp(28px,3.4vw,48px)}h2{margin:18px 0 6px;font-size:clamp(24px,2.6vw,38px);color:var(--accent)}h3{margin:10px 0 8px;font-size:clamp(20px,2vw,30px)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:14px;width:100%}
.card{display:flex;flex-direction:column;gap:6px;padding:18px 20px;border:3px solid var(--line);border-radius:18px;background:var(--card);text-decoration:none;color:var(--ink);min-height:130px}
.card:hover{border-color:var(--accent)}.card b{font-size:clamp(22px,2.2vw,32px)}.card small{font-size:clamp(15px,1.3vw,19px);color:#6a8098}.card span{font-size:clamp(20px,2vw,28px);letter-spacing:.15em;color:#4a6a88}
footer{margin-top:16px;font-size:14px;color:#6a8098}</style></head><body>
<h1>國語遊戲教室</h1>
<section><h2>大螢幕全班遊戲</h2><div class="grid"><a class="card" href="zhezi/"><b>🧩 遮字猜猜看</b><small>字被拼塊蓋住，抽號碼一塊塊掀開，搶答猜字，再上台寫在田字格</small><span>可套用任何課的生字、語詞、成語</span></a></div></section>
${body}
<footer>遊戲程式：HTML5 FUN by 顏國雄（gsyan888.github.io/html5_fun）的備份副本，教學自用。</footer>
</body></html>
`;
}
module.exports = { scan, render, esc };
