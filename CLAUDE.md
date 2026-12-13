# CLAUDE.md（SWIPE DECK）

## このリポジトリ
- スワイプでカードを集めて戦う対戦カードゲーム「SWIPE DECK（仮）」。企画書は Notion「SWIPE DECK（仮）｜スワイプで集めて戦う対戦カードゲーム企画書」
- 企画書で決まっていなかったことの決め方は `docs/spec.md`
- ゲームの id は `swipe_deck`。公開先は https://shinpoyo.com/swipe_deck/

## つくり
- ビルドなしの静的サイト（`index.html` `style.css` `js/`）。そのまま GitHub Pages で公開できる
- `npm test`：`node --test tests/*.test.mjs`
- `npm run sim`：対戦の自動シミュレーション（`tools/simulate.mjs`）。バランスを変えたら回す
- `npm run serve`：手元で開く（python の http.server）

## 公開
- ゲームの元のコード・変更の履歴・作業履歴は、このリポジトリに置く。サイトのリポジトリ（`shinpoyo/shinpoyo.github.io`）には、書き出したファイルだけが置かれる
- `main` に入ると `.github/workflows/deliver.yml` が、テスト → 書き出し → サイトの `swipe_deck/` にコミット、まで自動で行い、https://shinpoyo.com/swipe_deck/ に公開される（中身はサイト側の `deliver-game.yml`）。サイト側を手で直す必要はない
- 書き出し方は直下の `game.json`（install・test・build・output・files・env）。ビルドはなく、`files` に書いたファイルとフォルダをそのまま置く。増やしたら `files` にも足す
- プルリクエストでも同じワークフローがテストと書き出しを確かめる（サイトには届けない）
- 手元での確かめ方：サイトのリポジトリを横に置き、`python3 ../shinpoyo.github.io/_tools/deliver_game.py . --test --no-place`
- サイトに届けるには、このリポジトリの秘密の値 `SITE_DEPLOY_KEY`（サイトに書き込める鍵）が要る。ないときは、テストと書き出しだけして終わる
- 既定のブランチは `main`。プルリクエストの向き先も `main` にする

## shinpoyo の作品づくりの決まり（全リポジトリ共通）

この節は shinpoyo の全リポジトリで同じ内容にしている。直すときは全部そろえる。

### 書き方
- 報告・コミットメッセージ・プルリクエスト・作業履歴は、すべてやさしい日本語で書く
- 依頼者（shinji）がスマホで読むことが多い。結論を先に、短く書く

### 作業履歴（1件1ファイル）
- 作業ごとに `docs/worklog/YYYY-MM-DD-内容.md` を1つ作る（例：`docs/worklog/2026-12-11-jail-fix.md`）。同じ日の別作業は別ファイル
- 中身は次の見出しで書く：`## 依頼`（言われたことを本人の言葉で）／`## やったこと`／`## 確かめたこと`／`## できなかったこと・残り`
- 古い `docs/worklog.md` は過去の記録として残す。新しい記録は書き足さない（並行作業で同じファイルを直すと、マージのたびに衝突するため）

### ブランチと公開
- `main` が公開されるブランチ。作業はブランチを切って、プルリクエストで `main` に入れる
- マージは shinji が判断する。頼まれない限り自分でマージしない
- 新しいリポジトリは、最初に `main` を作ってから作業ブランチを切る（クラウドの作業では最初のブランチが既定のブランチになってしまうため）

### 確かめ方
- テストがあれば必ず通す
- 画面は Playwright で、スマホ（幅 390px）と PC（幅 1280px）の両方を開いて確かめる。ブラウザのコンソールにエラーが出ていないかも見る
- 確かめられなかったことは、報告と作業履歴に「できなかったこと」として書く

### クラウドの作業環境でできないこと
- リポジトリの設定（GitHub Pages を有効にする、既定のブランチを変える など）は変えられない。必要なときは、shinji にやってもらう手順を一度だけ、画面の名前つきで書く
- shinpoyo.com には接続できない。公開後の確認はできないので、確認してほしい点を報告に書く

### セーブデータ
- 新しく作るゲームの localStorage のキーは、ゲームの id で始める（例：`swipedeck.best`）
- すでに公開しているゲームのキー名は変えない（遊んだ記録が消えるため）

### 名前・遊び方を変えたとき
- サイト側（`shinpoyo/shinpoyo.github.io`）の紹介も直す：`_data/site.json` の作品情報と、`_src/NN-<id>.html` の紹介ページ
- サイト側では `python3 _tools/build.py` で書き出し直し、書き出された HTML も一緒にコミットする。sitemap の日付は git の履歴から取るので、浅いクローン（`--depth 1`）では実行しない
