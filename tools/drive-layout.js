#!/usr/bin/env node
// 把 repo 裡的每一課（kh1a-01…）排成 Drive 用的資料夾：學期／年級／課次，並重做 Drive 的總目錄。
// 用法：node tools/drive-layout.js --src . --dst <Drive 的「雄網站遊戲套教材」資料夾或暫存資料夾>
// Drive 上 engine/ 放在最上層；每課在第三層，所以遊戲裡的 ../engine/ 會改成 ../../../engine/。
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./home.js');
const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const src = path.resolve(a.src || '.'), dst = path.resolve(a.dst);
const clean = s => String(s).replace(/[\\/:*?"<>|]/g, '_').trim();
const out = [];
H.scan(src).forEach(l => {
  const rel = [clean(l.term || '其他'), clean(l.grade || '未分年級'), clean(l.lesson || l.dir)];
  const to = path.join(dst, ...rel);
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(path.join(src, l.dir)).forEach(f => {
    let t = fs.readFileSync(path.join(src, l.dir, f));
    if (/\.html$/.test(f)) t = t.toString('utf8').split('../engine/').join('../../../engine/').split('href="../index.html').join('href="../../../index.html');
    fs.writeFileSync(path.join(to, f), t);
  });
  out.push(Object.assign(l, { href: rel.map(encodeURIComponent).join('/') + '/index.html' }));
  console.log('✓ ' + rel.join(' / '));
});
// 遮字猜猜看要讀題庫檔，電腦雙擊開不了，Drive 版大廳改連到 GitHub 網站
fs.writeFileSync(path.join(dst, 'index.html'), H.render(out).split("href:'zhezi/'").join("href:'https://andice0107.github.io/word-games/zhezi/'"));
console.log('✓ Drive 總目錄：' + out.length + ' 課');
