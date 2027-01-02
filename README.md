# Opinion Map

**意見の違いを、対話のきっかけに。**

Opinion Mapは、オンラインカンファレンスやワークショップで参加者の意見を集めるアプリです。共通点・相違点を可視化し、より深い対話につなげるオープンソースのブロードリスニングツールを目指します。

> 状態: 開発の初期段階です。参加者が意見を投稿し、カードで見る機能ができています。分析の機能は、これから作ります。

## ドキュメント目次

### 使い方と画面

- [画面遷移](docs/screen-flow.md)：画面の一覧と、画面どうしの行き来の図。
- [用語](docs/glossary.md)：画面と文書で使う言葉。
- [デモ版を試す](#デモ版を試す)：サーバーなしで、スマホのブラウザから試す。
- [ローカルで試す](#ローカルで試す)：手元で、バックエンドとフロントエンドを動かす。

### 運用

- [本番へのデプロイ](docs/deploy.md)：設定、障害の通知、費用の歯止め、依存の更新。
- [AWSの認証をOIDCにする](docs/deploy-aws-oidc.md)：長期アクセスキーから移行する手順。
- [定期スキャン](docs/periodic-scans.md)：脆弱性やサポート終了の定期検査と、結果の見方。
- [データの保存期間と消し方](docs/data-retention.md)：何がいつまで残るか、イベントの削除。

### 開発

- [backend](backend/README.md)：API、DynamoDB、テスト、静的解析。
- [frontend](frontend/README.md)：画面、PWA、共通テーマ、E2Eテスト。
- [広聴AIの分析品質評価](eval/kouchou/README.md)：サンプルの意見で、分析の品質を確かめる。

### 設計と調査

- [ADR-0001: 分析基盤に広聴AIを別プロセスのHTTP APIとして使う](docs/decisions/ADR-0001-analysis-provider.md)
- [ADR-0002: 運営者の認証にイベントごとの失効できるトークンを使う（廃止）](docs/decisions/ADR-0002-operator-auth.md)
- [ADR-0003: 投稿の頻度制限と、投稿者・運営者による投稿の修正](docs/decisions/ADR-0003-spam-and-author-control.md)
- [分析基盤候補OSSのライセンスと保守状況](docs/oss-candidates-license.md)
- [広聴AIをイベント時だけ起動する方式の比較](docs/analysis-runtime-options.md)

## Goals

- 誰もが気軽に意見を投稿できる参加型の場をつくる
- AIを活用して、多様な意見の共通点・相違点を発見する
- 少数意見や異なる前提を尊重し、議論のきっかけを生み出す
- 講演、ワークショップ、Open Space Technology（OST）を横断して使えるようにする

## Core Features（予定）

実装済みなのは、匿名での意見投稿（ログイン不要）です。

- 匿名での意見投稿（ログイン不要）
- AIによる意見のクラスタリング
- 共通点・相違点の可視化
- ファシリテーター主導の分析実行
- 議論する論点の選択と気づきの記録

## Principles

1. 対話を促進する。分類や集計自体をゴールにしない
2. 違いを尊重する。異なる意見を安易に統合・消去しない
3. 少数意見を残す
4. 分析結果から元の投稿へ戻れる
5. AIの出力は仮説である。編集・却下できる提案として扱い、事実や合意とみなさない
6. 分析履歴を上書きせず、入力と版を記録する
7. 分析はファシリテーターが明示的に実行する
8. 個人情報は必要以上に収集しない。参加者投稿は初期設定で匿名とする
9. データに保存期間の期限は設けない。管理者がイベントごと削除できる（[データの保存期間と消し方](docs/data-retention.md)）

## デモ版を試す

サーバーなしで、スマホのブラウザから、管理者と参加者の両方の画面を試せる。
データは、そのブラウザの中にだけ保存される。

公開先は、`https://uchi-stock.github.io/opinion-map/` である。
公開するには、リポジトリの Settings → Pages で、Source を「GitHub Actions」にして、Actions の「デモ版の公開」を実行する。

## ローカルで試す

Node.js 22以上が必要である。

1. バックエンドを起動する。データはメモリ上にあり、再起動すると消える。

   frontend と backend は npm workspaces で、依存パッケージはルートで1回だけ入れる。

   ```sh
   npm ci
   npm run dev --workspace backend
   ```

   起動時に、「テーマID」が表示される。

2. 別のターミナルで、フロントエンドを起動する。

   ```sh
   npm run dev --workspace frontend
   ```

3. ブラウザで `http://localhost:5173/s/<テーマID>` を開く。

詳しくは、[backend](backend/README.md) と [frontend](frontend/README.md) を参照する。

## 構成

| ディレクトリ | 内容 |
| --- | --- |
| `core/` | アプリ本体（AWS に依存しない。backend と frontend のデモ版が共有する） |
| `backend/` | AWS への配線（Lambda、DynamoDB、Fargate）とデプロイ |
| `frontend/` | 参加者の画面（React + Vite） |
| `docs/` | 調査結果と意思決定の記録 |
| `eval/kouchou/` | 広聴AIの分析品質を評価するためのサンプルと設定 |

## Philosophy

The goal is not just to collect opinions or find consensus. It is to turn diverse perspectives into meaningful dialogue and new insights.

## License

[MIT License](LICENSE)。広聴AIは改造せず、別のサービスとして使います。改造する場合や、非公開・商用にする場合は、ライセンスの扱いを見直します（[ADR-0001](docs/decisions/ADR-0001-analysis-provider.md)）。

## インセプションデッキ

目的・範囲・前提を10の問いで短くまとめる。

1. **我われはなぜここにいるのか**: 集まった意見を見える形にして、話し合いを前に進めるため
2. **エレベーターピッチ**: イベントで集めた意見をボードに並べ、分析につなげるWebアプリ
3. **パッケージデザイン**: スマホで開いてすぐ使えること。説明を読まなくても始められること
4. **やらないことリスト**: 目的から外れた機能の追加。運用の手間が増える仕組み
5. **ご近所さんを探せ**: 利用者と、開発・運用を支える共通基盤（dev-standards）
6. **解決案を描く**: 参加者は招待URLから投稿し、管理者が画面で確認と分析をする
7. **夜も眠れなくなる問題**: 本番で動かないこと。利用者のデータや記録が消えること
8. **期間を見極める**: 小さく出して本番で確かめ、必要な分だけ足していく
9. **トレードオフスライダー**: 機能の多さより、壊れにくさと分かりやすさを優先する
10. **何がどれだけ必要か**: 開発と本番確認の時間。外部サービスの利用枠
