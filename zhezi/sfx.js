/* 遮字猜猜看音效：在瀏覽器裡即時合成成小段 WAV，用 <audio> 播放（iPad 開著靜音鍵也聽得到）。
   做法同桌遊對戰教室。ZSfx.play('pop')；ZSfx.toggle() 開關音效（記在這台裝置）。寫字不出聲。 */
window.ZSfx = (function () {
  'use strict';
  var RATE = 22050, KEY = 'zhezi-sfx-off', off = false;
  try { off = localStorage.getItem(KEY) === '1'; } catch (e) {}
  function wav(samples) {
    var n = samples.length, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    function str(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) { var s = Math.max(-1, Math.min(1, samples[i])); v.setInt16(44 + i * 2, s * 32767, true); }
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  /* 合成工具 */
  function make(dur, fn) { var n = Math.floor(dur * RATE), a = new Float32Array(n); for (var i = 0; i < n; i++) a[i] = fn(i / RATE); return a; }
  function mix(dur, parts) { var a = new Float32Array(Math.floor(dur * RATE)); parts.forEach(function (p) { var off = Math.floor((p.at || 0) * RATE); for (var i = 0; i < p.s.length && off + i < a.length; i++) a[off + i] += p.s[i]; }); return a; }
  function tone(f, dur, decay, vol, type) {
    return make(dur, function (t) {
      var ph = 2 * Math.PI * f * t, w = type === 'tri' ? 2 / Math.PI * Math.asin(Math.sin(ph)) : Math.sin(ph);
      return w * vol * Math.exp(-t * decay) * Math.min(1, t * 400);
    });
  }
  function clack(vol, pitch) { // 木頭棋子落下：短促噪音＋低音
    var lp = 0;
    return make(.16, function (t) {
      var n = Math.random() * 2 - 1; lp += (n - lp) * .35;
      return (lp * 1.6 * Math.exp(-t * 70) + Math.sin(2 * Math.PI * pitch * t) * .55 * Math.exp(-t * 38)) * vol;
    });
  }
  function bell(f, dur, vol) { // 鐘聲：不和諧泛音
    var ps = [[1, 1], [2.76, .45], [5.4, .25], [8.9, .12]];
    return make(dur, function (t) { var s = 0; ps.forEach(function (p) { s += Math.sin(2 * Math.PI * f * p[0] * t) * p[1] * Math.exp(-t * (2.2 + p[0] * .9)); }); return s * vol * Math.min(1, t * 300); });
  }
  function noise(dur, decay, vol, lpK) { var lp = 0; return make(dur, function (t) { var n = Math.random() * 2 - 1; lp += (n - lp) * (lpK || .3); return lp * vol * Math.exp(-t * decay) * Math.min(1, t * 300); }); }
  function sweep(f0, f1, dur, vol) { var ph = 0; return make(dur, function (t) { ph += 2 * Math.PI * (f0 + (f1 - f0) * t / dur) / RATE; return Math.sin(ph) * vol * Math.exp(-t * 3 / dur) * Math.min(1, t * 400); }); }
  var SPEC = {
    tap: function () { return tone(1250, .06, 60, .22); },
    tick: function () { return tone(1800, .035, 90, .16, 'tri'); },
    ding: function () { return mix(.9, [{ s: bell(880, .9, .4) }, { s: tone(1320, .5, 7, .15, 'tri'), at: .05 }]); },
    pop: function () { return mix(.25, [{ s: sweep(420, 1100, .12, .38) }, { s: noise(.08, 60, .25, .5) }]); },
    sweep: function () { return mix(.9, [0, 1, 2, 3, 4, 5, 6].map(function (i) { return { s: sweep(400 + i * 90, 1000 + i * 120, .12, .22), at: i * .07 }; })); },
    buzz: function () { return mix(.55, [{ s: tone(784, .22, 9, .3, 'tri') }, { s: tone(1047, .3, 7, .3, 'tri'), at: .14 }, { s: tone(1568, .25, 9, .12), at: .14 }]); },
    pick: function () { return mix(.4, [{ s: tone(880, .3, 10, .2) }, { s: tone(1175, .3, 10, .16), at: .07 }]); },
    right: function () { return mix(1.1, [523, 659, 784].map(function (f, i) { return { s: tone(f, .5, 5, .28, 'tri'), at: i * .1 }; }).concat([{ s: bell(1568, .7, .14), at: .3 }])); },
    wrong: function () { return mix(.7, [{ s: tone(311, .3, 6, .32, 'tri') }, { s: tone(233, .45, 5, .32, 'tri'), at: .2 }]); },
    drum: function () { return mix(.9, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) { return { s: noise(.09, 45, .55 + i * .03, .25), at: i * .065 }; }).concat([{ s: bell(523, .3, .2), at: .66 }])); },
    good: function () { return mix(1.4, [523, 659, 784, 1047].map(function (f, i) { return { s: tone(f, .7, 4.5, .26, 'tri'), at: i * .12 }; }).concat([{ s: bell(1047, .8, .18), at: .48 }])); },
    aww: function () { return mix(1, [{ s: sweep(440, 330, .45, .3) }, { s: sweep(370, 262, .55, .3), at: .35 }]); },
    coin: function () { return mix(.4, [{ s: tone(988, .1, 20, .22) }, { s: tone(1319, .3, 9, .22), at: .07 }]); },
    down: function () { return tone(330, .18, 14, .25, 'tri'); },
    start: function () { return mix(.7, [{ s: tone(659, .35, 7, .28, 'tri') }, { s: tone(988, .5, 5, .28, 'tri'), at: .12 }]); },
    sparkle: function () { return mix(.8, [1568, 2093, 2637, 3136].map(function (f, i) { return { s: tone(f, .3, 12, .1), at: i * .07 }; })); },
    erase: function () { return noise(.3, 9, .35, .6); },
    pause: function () { return mix(.5, [{ s: tone(784, .25, 10, .2, 'tri') }, { s: tone(523, .3, 9, .2, 'tri'), at: .12 }]); },
    win: function () { return mix(2, [523, 659, 784, 1047, 784, 1047].map(function (f, i) { return { s: tone(f, i > 3 ? .9 : .4, i > 3 ? 3 : 6, .26, 'tri'), at: [0, .14, .28, .42, .7, .84][i] }; }).concat([{ s: bell(1047, 1.1, .18), at: .84 }])); }
  };
  var pool = {}, ready = false;
  function build() {
    if (ready) return; ready = true;
    Object.keys(SPEC).forEach(function (k) { var url = wav(SPEC[k]()); pool[k] = { i: 0, a: [new Audio(url), new Audio(url), new Audio(url)] }; });
  }
  var unlocked = false;
  function unlock() { // iPad／iPhone：第一次觸碰時先把每個聲音「解鎖」
    build(); if (unlocked) return; unlocked = true;
    Object.keys(pool).forEach(function (k) { pool[k].a.forEach(function (a) { a.muted = true; var p = a.play(); if (p && p.then) p.then(function () { a.pause(); a.currentTime = 0; a.muted = false; }).catch(function () { a.muted = false; unlocked = false; }); else { a.pause(); a.muted = false; } }); });
  }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
  function play(k) {
    if (off) return; build();
    var p = pool[k]; if (!p) return;
    var a = p.a[p.i = (p.i + 1) % p.a.length];
    try { a.currentTime = 0; var r = a.play(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
  }
  function toggle() { off = !off; try { localStorage.setItem(KEY, off ? '1' : '0'); } catch (e) {} if (!off) play('tap'); return !off; }
  /* 音效開關按鈕 */
  function button(cls) {
    var b = document.createElement('button'); b.type = 'button'; b.className = cls || 'btn small';
    function lbl() { b.textContent = off ? '🔇' : '🔊'; b.title = off ? '音效已關閉，按一下開啟' : '音效開啟中，按一下關閉'; }
    lbl(); b.addEventListener('click', function () { toggle(); lbl(); });
    return b;
  }
  return { play: play, toggle: toggle, on: function () { return !off; }, button: button, unlock: unlock };
})();
