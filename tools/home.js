// 總目錄（國語遊戲教室）大廳：
//   大廳 → 「雄」厲害國語遊戲庫 → 學期 → 年級 → 課次卡片（每一層都可點上方路徑回前一層）
//   其他遊戲（遮字猜猜看）直接放在大廳。
// 用網址 # 記住目前層級（例如 index.html#雄/115學年度上學期/一年級），瀏覽器「上一頁」也能回上一層。
// build.js 和 drive-layout.js 共用。
'use strict';
const fs = require('fs'), path = require('path');
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
const GRADES = ['一年級', '二年級', '三年級', '四年級', '五年級', '六年級'];
const LIB = '雄';

// 找出 root 底下每一課（有 lesson.json 的資料夾）
function scan(root) {
  return fs.readdirSync(root).filter(d => fs.existsSync(path.join(root, d, 'lesson.json'))).sort()
    .map(d => Object.assign({ dir: d }, JSON.parse(fs.readFileSync(path.join(root, d, 'lesson.json'), 'utf8'))));
}

// 課次頁「回總目錄」要回到的那一層（年級的課次清單）
function backHash(l) { return '#' + [LIB, l.term || '其他', l.grade || '未分年級'].map(encodeURIComponent).join('/'); }

// 學期排序：新的在前（115學年度下學期 > 115學年度上學期 > 114…）
function termKey(t) {
  const m = /(\d+)\s*學年度\s*([上下])/.exec(t);
  return m ? (+m[1]) * 2 + (m[2] === '下' ? 1 : 0) : -1;
}

function render(lessons) {
  const terms = [];
  lessons.forEach(l => {
    const tk = l.term || '其他', gk = l.grade || '未分年級';
    let T = terms.find(x => x.k === tk); if (!T) terms.push(T = { k: tk, g: [] });
    let G = T.g.find(x => x.k === gk); if (!G) T.g.push(G = { k: gk, l: [] });
    G.l.push({ name: (l.lesson || l.title).replace(/_/g, ' '), title: l.title, chars: l.chars || '', href: l.href });
  });
  terms.sort((a, b) => termKey(b.k) - termKey(a.k) || b.k.localeCompare(a.k, 'zh-Hant'));
  terms.forEach(T => T.g.sort((a, b) => GRADES.indexOf(a.k) - GRADES.indexOf(b.k)));
  const data = JSON.stringify(terms).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>國語遊戲教室</title><style>
:root{--bg:#f4fbff;--ink:#183048;--card:#fff;--line:#8cc8f0;--accent:#1f78c8;--xiong:#e07a00;--xline:#f0c060}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:"PingFang TC","Microsoft JhengHei",sans-serif;padding:16px;min-height:100vh}
h1{margin:4px 0 12px;font-size:clamp(28px,3.4vw,48px)}
.crumb{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 16px;font-size:clamp(18px,1.8vw,26px)}
.crumb a,.crumb b{padding:8px 16px;border-radius:999px;text-decoration:none}
.crumb a{background:#fff;border:2px solid var(--line);color:var(--accent);cursor:pointer}.crumb a:hover{border-color:var(--accent)}
.crumb b{background:var(--accent);color:#fff}.crumb i{font-style:normal;color:#8aa0b8}
.hint{margin:0 0 12px;font-size:clamp(16px,1.5vw,22px);color:#4a6a88}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,360px),1fr));gap:14px;width:100%}
.card{display:flex;flex-direction:column;gap:8px;padding:20px 22px;border:3px solid var(--line);border-radius:18px;background:var(--card);text-decoration:none;color:var(--ink);min-height:140px;cursor:pointer}
.card:hover{border-color:var(--accent);transform:translateY(-2px)}
.card b{font-size:clamp(24px,2.4vw,36px)}.card small{font-size:clamp(16px,1.4vw,20px);color:#6a8098}.card span{font-size:clamp(20px,2vw,28px);letter-spacing:.15em;color:#4a6a88}
.card.lib{border-color:var(--xline);background:linear-gradient(135deg,#fffaf0,#fff3d6)}.card.lib b{color:var(--xiong)}.card.lib:hover{border-color:var(--xiong)}
.card.level b{color:var(--accent)}.card .n{font-size:clamp(16px,1.4vw,20px);color:#6a8098;letter-spacing:0}
footer{margin-top:20px;font-size:14px;color:#6a8098}
</style></head><body>
<h1>國語遊戲教室</h1>
<nav class="crumb" id="crumb"></nav>
<p class="hint" id="hint"></p>
<div class="grid" id="grid"></div>
<footer>「雄」厲害國語遊戲庫的遊戲程式：HTML5 FUN by 顏國雄（gsyan888.github.io/html5_fun）的備份副本，教學自用。</footer>
<script>
var TERMS=${data};
var LIB=${JSON.stringify(LIB)};
function h(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function go(parts){location.hash=parts.length?parts.map(encodeURIComponent).join('/'):'';}
function card(o){return '<a class="card '+(o.cls||'')+'" '+(o.href?'href="'+h(o.href)+'"':'data-go="'+h(JSON.stringify(o.go))+'"')+'><b>'+h(o.b)+'</b>'+(o.small?'<small>'+h(o.small)+'</small>':'')+(o.span?'<span>'+h(o.span)+'</span>':'')+(o.n?'<span class="n">'+h(o.n)+'</span>':'')+'</a>';}
function draw(){
  var p=location.hash.replace(/^#/,'').split('/').filter(Boolean).map(function(x){try{return decodeURIComponent(x)}catch(e){return x}});
  var crumb=[{t:'🏠 大廳',go:[]}],cards=[],hint='';
  if(p[0]!==LIB){
    hint='點一個遊戲類別開始。';
    cards.push(card({cls:'lib',go:[LIB],b:'📚 「雄」厲害國語遊戲庫',small:'依學期 → 年級 → 課次找到要玩的那一課，每課有十多款國語遊戲',n:TERMS.length+' 個學期'}));
    cards.push(card({href:'zhezi/',b:'🧩 遮字猜猜看',small:'字被拼塊蓋住，抽號碼一塊塊掀開，搶答猜字，再上台寫在田字格',span:'可套用任何課的生字、語詞、成語'}));
  }else{
    crumb.push({t:'「雄」厲害國語遊戲庫',go:[LIB]});
    var T=TERMS.find(function(x){return x.k===p[1]});
    var G=T&&T.g.find(function(x){return x.k===p[2]});
    if(!T){
      hint='請選學期。';
      TERMS.forEach(function(t){var n=t.g.reduce(function(s,g){return s+g.l.length},0);cards.push(card({cls:'level',go:[LIB,t.k],b:t.k,n:t.g.length+' 個年級・'+n+' 課'}));});
    }else if(!G){
      crumb.push({t:T.k,go:[LIB,T.k]});hint='請選年級。';
      T.g.forEach(function(g){cards.push(card({cls:'level',go:[LIB,T.k,g.k],b:g.k,n:g.l.length+' 課'}));});
    }else{
      crumb.push({t:T.k,go:[LIB,T.k]},{t:G.k,go:[LIB,T.k,G.k]});hint='點一課，進去選遊戲。';
      G.l.forEach(function(l){cards.push(card({href:l.href,b:l.name,small:l.title,span:l.chars}));});
    }
  }
  document.getElementById('crumb').innerHTML=crumb.map(function(c,i){return i===crumb.length-1?'<b>'+h(c.t)+'</b>':'<a data-go="'+h(JSON.stringify(c.go))+'">'+h(c.t)+'</a><i>›</i>'}).join('');
  document.getElementById('hint').textContent=hint;
  document.getElementById('grid').innerHTML=cards.join('');
  window.scrollTo(0,0);
}
document.addEventListener('click',function(e){var a=e.target.closest('[data-go]');if(!a)return;e.preventDefault();go(JSON.parse(a.getAttribute('data-go')));});
window.addEventListener('hashchange',draw);draw();
</script>
</body></html>
`;
}
module.exports = { scan, render, esc, backHash };
