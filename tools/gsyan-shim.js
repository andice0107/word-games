/* 讓雄老師部落格上的兩款遊戲（PARTDLE 兜一兜、Stroke Quest 字詞解謎）在我們的網站上用本課題庫玩。
 * 不改雄老師的遊戲程式，只在它「載入外部檔案」的那一刻接手：
 *  1. 題庫：遊戲原本要向 Google 試算表要題目；遇到我們的假試算表代號時，直接把本課語詞交給它，不連網。
 *  2. 部件／拼音資料：原本從雄網站下載，改成讀 engine/ 裡的備份。
 * 需要頁面先設定 window.WG_ENGINE（engine 資料夾的相對路徑）。 */
(function () {
  var ENG = window.WG_ENGINE || '../engine/';
  window.WG_LOCAL_ID = 'wordgamesLocalBank0000000000000000';
  var MAP = [
    [/^https:\/\/gsyan888\.github\.io\/html5_fun\/html5_stroke_parts\/(stroke_parts_data|stroke_component)\.js.*$/, ENG + 'html5_partdle/$1.js'],
    [/^https:\/\/gsyan888\.github\.io\/html5_fun\/assets\/pinyin\.js.*$/, ENG + 'html5_partdle/pinyin.js']
  ];
  function handle(n) {
    if (!n || n.tagName !== 'SCRIPT' || !n.src) return false;
    if (n.src.indexOf(window.WG_LOCAL_ID) >= 0) {
      // 假試算表：把本課語詞包成 Google 試算表的回覆格式
      setTimeout(function () {
        var q = window.google && window.google.visualization && window.google.visualization.Query;
        if (q && typeof q.setResponse === 'function' && typeof window.WG_GVIZ === 'function') q.setResponse(window.WG_GVIZ());
      }, 30);
      return true;
    }
    MAP.forEach(function (m) { if (m[0].test(n.src)) n.src = n.src.replace(m[0], m[1]); });
    return false;
  }
  ['appendChild', 'insertBefore'].forEach(function (name) {
    var orig = Node.prototype[name];
    Node.prototype[name] = function (n) { if (handle(n)) return n; return orig.apply(this, arguments); };
  });
})();
