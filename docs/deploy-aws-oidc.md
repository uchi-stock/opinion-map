# AWSの認証をOIDCにする

GitHub Actions から AWS を操作するとき、長期アクセスキーの代わりに、OIDC の一時的な認証情報を使う。
長期キーは、漏れると、無効にするまで使われる。OIDC なら、実行のたびに短い期限の認証情報を取る。
手順は、すべてスマホのブラウザでできる。デプロイ全体は[本番へのデプロイ](deploy.md)を参照する。

## 仕組み

- 対象は、「CD」のデプロイと、「分析基盤の動作確認」の2つである
- GitHub の Variables に `AWS_DEPLOY_ROLE_ARN` があれば、OIDC を使う
- なければ、これまでどおり、アクセスキーを使う
- ロールを使えるのは、GitHub の Environment「`aws`」を使う job だけである
- Environment の設定で、使えるブランチを `main` に絞る
- ブランチだけを条件にすると、`main` で動くほかのワークフロー(Claude の自動作業など)も使えてしまう

このワークフローの変更は、`.github/pending-workflow-patches/226.patch` にある。
パッチを適用した PR がマージされるまで、認証の方法は変わらない。
同じパッチに、[定期スキャン](periodic-scans.md)の追加も入っている。

## 移行の手順

次の順で進める。手順1は、手順2から4より後でもよい。ただし、手順5より前に済ませる。

### 1. ワークフローにパッチを適用する

Claude Code に「`.github/pending-workflow-patches/226.patch` を適用した PR を作って」と頼む。
適用する PR では、パッチのファイルと、この文書のパッチの説明を消す。内容を見て、マージする。
あわせて行うことは、[定期スキャン](periodic-scans.md)の「パッチの適用」にある。

### 2. GitHub の Environment を作る

ロールを作る前に、この設定をする。設定しないと、どのブランチからでもロールを使える。

1. GitHub の Settings → Environments → 「New environment」で、名前を `aws` にして作る
2. すでに `aws` があるときは、それを開く
3. 「Deployment branches and tags」を「Selected branches and tags」にする
4. 「Add deployment branch or tag rule」で、`main` を追加する

### 3. AWS にロールを作る

先に、OIDC プロバイダの有無を確かめる。
AWS コンソールの IAM →「ID プロバイダ」に `token.actions.githubusercontent.com` があれば、作成済みである。

1. GitHub で [`infra/github-oidc-role.yml`](../infra/github-oidc-role.yml) を開き、ファイルをダウンロードする
2. AWS コンソールの CloudFormation で、「スタックの作成」→「新しいリソースを使用」を選ぶ
3. 「テンプレートファイルのアップロード」で、ダウンロードしたファイルを選ぶ
4. スタック名は `opinion-map-github-oidc` にする
5. `CreateOidcProvider` は、プロバイダが作成済みなら `no`、なければ `yes` にする
6. 「IAM リソースがカスタム名で作成される場合がある」の確認にチェックを入れて、作成する
7. 完了後、「出力」タブの `DeployRoleArn` の値をコピーする

`already exists` のエラーで失敗したときは、スタックを削除する。そのあと `CreateOidcProvider` を `no` にして、作り直す。

### 4. ロールに権限を付ける

ロールの権限は、いまのデプロイ用の IAM ユーザーと同じにする。広げない。

1. IAM →「ユーザー」で、デプロイ用のユーザーの「許可」を開き、ポリシーの名前を控える
2. IAM →「ロール」→ `opinion-map-github-deploy` を開く
3. 「許可を追加」→「ポリシーをアタッチ」で、控えたポリシーを付ける
4. インラインポリシーがあるときは、JSON をコピーして、ロールのインラインポリシーに貼る
5. グループに入っているときは、グループのポリシーも同じように付ける

必要な権限の一覧は、[本番へのデプロイ](deploy.md)の「IAM ユーザーに必要な権限」にある。

### 5. GitHub に登録して、確かめる

1. GitHub の Settings → Secrets and variables → Actions → Variables を開く
2. `AWS_DEPLOY_ROLE_ARN` に、手順3の値を登録する
3. Actions の「CD」→「Run workflow」で、`main` を選んで実行する
4. ログの「AWSの認証(OIDC)」と、最後の動作確認が成功することを確かめる
5. 「分析基盤の動作確認」も、`main` で実行する

失敗したときは、Variables の `AWS_DEPLOY_ROLE_ARN` を消す。アクセスキーの認証に戻る。

## 切り替えると変わること

- 「CD」と「分析基盤の動作確認」は、`main` 以外のブランチを選ぶと、実行が止められる
- 前の版に戻すときは、`main` で変更を取り消す（revert）
- ブランチを選んだ手動デプロイを残したいときは、手順2の設定にそのブランチを追加する

## 長期キーをなくす

OIDC でのデプロイが成功しても、アクセスキーの Secrets は、まだ参照している。なくすには、次の順で進める。

1. Secrets に `SESSION_SECRET`（32文字以上のランダムな文字列）を登録する。登録すると、全員がログインし直しになる
2. ワークフローから、アクセスキーの参照を消す PR を作る
3. アクセスキーを、ほかのプロダクトが使っていないことを確かめる
4. 使っていなければ、IAM で無効にしてから、削除する

アクセスキーの Secrets は、組織で共有していることがある。手順3の前に、消さない。
