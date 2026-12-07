/* 老師手機看答案：大螢幕把「目前第幾題＋整場答案」送到老師手機，學生看不到。
   透過免費公開 MQTT 中繼伺服器（不需帳號），訊息設成 retained，手機一連上就拿到最新狀態。
   網址加 ?local=1 時改用同一台電腦的分頁互傳（測試用）。 */
window.ZPeek = (function () {
  'use strict';
  var BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var PREFIX = 'zhezi-andice0107/';
  var LOCAL = /[?&]local=1/.test(location.search);
  var mqttReady = null;
  function loadMqtt() {
    if (window.mqtt) return Promise.resolve();
    if (!mqttReady) mqttReady = new Promise(function (ok, ng) {
      var s = document.createElement('script'); s.src = 'vendor/mqtt.min.js'; s.onload = ok; s.onerror = function () { mqttReady = null; ng(new Error('mqtt')); };
      document.head.appendChild(s);
    });
    return mqttReady;
  }
  function newCode() { var A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = ''; for (var i = 0; i < 6; i++) s += A.charAt(Math.floor(Math.random() * A.length)); return s; }

  /* 連線。opt: {room, onState(d), onPing(d), onStatus(s)}；回傳 {pubState(d), ping(), close()} */
  function connect(opt) {
    var tState = PREFIX + opt.room + '/state', tPing = PREFIX + opt.room + '/ping';
    var api = { pubState: function () {}, ping: function () {}, close: function () {} }, status = opt.onStatus || function () {};
    function recv(topic, txt) { var d; try { d = JSON.parse(txt); } catch (e) { return; } if (topic === tState && opt.onState) opt.onState(d); if (topic === tPing && opt.onPing) opt.onPing(d); }
    if (LOCAL) {
      var bc = new BroadcastChannel('zz-' + opt.room);
      bc.onmessage = function (e) { recv(e.data.t, e.data.m); };
      api.pubState = function (d) { var m = JSON.stringify(d); try { localStorage.setItem('zz-ret-' + opt.room, m); } catch (e) {} bc.postMessage({ t: tState, m: m }); };
      api.ping = function () { bc.postMessage({ t: tPing, m: JSON.stringify({ at: Date.now() }) }); };
      api.close = function () { bc.close(); };
      setTimeout(function () { status('online'); var r = localStorage.getItem('zz-ret-' + opt.room); if (r && opt.onState) recv(tState, r); }, 50);
      return api;
    }
    var client = null, idx = 0, ok = false, last = null, closed = false;
    status('connecting');
    loadMqtt().then(function () {
      if (closed) return;
      (function go() {
        client = mqtt.connect(BROKERS[idx], { clientId: 'zz_' + Math.random().toString(16).slice(2, 10), clean: true, connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 30 });
        var timer = setTimeout(function () { if (!ok && idx < BROKERS.length - 1) { try { client.end(true); } catch (e) {} idx++; go(); } }, 9000);
        client.on('connect', function () {
          clearTimeout(timer); ok = true;
          var subs = []; if (opt.onState) subs.push(tState); if (opt.onPing) subs.push(tPing);
          if (subs.length) client.subscribe(subs, { qos: 0 });
          status('online');
          if (last) client.publish(tState, last, { qos: 0, retain: true });
        });
        client.on('reconnect', function () { status('connecting'); });
        client.on('offline', function () { status('offline'); });
        client.on('error', function () { status('offline'); });
        client.on('message', function (t, m) { recv(t, m.toString()); });
      })();
    }).catch(function () { status('offline'); });
    api.pubState = function (d) { last = JSON.stringify(d); if (client && client.connected) client.publish(tState, last, { qos: 0, retain: true }); };
    api.ping = function () { if (client && client.connected) client.publish(tPing, JSON.stringify({ at: Date.now() }), { qos: 0 }); };
    api.close = function () { closed = true; try { client.end(true); } catch (e) {} };
    return api;
  }
  /* 兩台裝置都用 6 個英數字（不分大小寫）當房號 */
  function teacherUrl(room) {
    var base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    return base + 'teacher.html?room=' + room + (LOCAL ? '&local=1' : '');
  }
  return { connect: connect, newCode: newCode, teacherUrl: teacherUrl, LOCAL: LOCAL, BROKERS: BROKERS };
})();
