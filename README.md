# 國語遊戲教室（word-games）

網站：https://andice0107.github.io/word-games/

把老師的國語教材（生字、語詞、成語、形近字、多音字……）套進 10 款 HTML5 小遊戲：
成語賓果、Monster 詞語大挑戰、青蛙過河、籃球高手、足球高手、抓鬼特攻隊、王牌投手、填字遊戲、搶救公主、雄筆順。

- `engine/`：遊戲程式。來自「雄：HTML5 FUN」（作者 顏國雄 gsyan，https://gsyan888.github.io/html5_fun/ ）的備份副本，教學自用；只把載入路徑改成相對路徑，玩法沒有改。
- `kh1a-01/` 等：每一課一個資料夾（康軒＝kh、1上＝1a、第1課＝01）。
- `tools/`：產生器 `build.js`、題庫範本 `templates/`、題庫 `題庫/`、說明 `SKILL.md`（給 agent 看）。

產生一課：`node tools/build.js --bank tools/題庫/xxx.txt --out kh1a-01 --home`
（自動注音需要另一個專案的 `國語遊戲工具/skill/` 字典，用 `--dict` 指定；沒有就把注音寫在題庫裡。）
