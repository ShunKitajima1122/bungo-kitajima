# bungo-kitajima（文豪北島） — 小説執筆支援ツール

設定や構想を書く → AI案を生成する → 作者が設定と本文を推敲する、という往復で小説を書き進めるローカルのブラウザーアプリです。

## 起動

Node.js 22 以上と、AI生成を使う場合は OpenAI API キーが必要です。追加パッケージのインストールは不要です。

```sh
git clone https://github.com/ShunKitajima1122/bungo-kitajima.git
cd bungo-kitajima
```

初回はプロジェクト直下の `.env.example` を `.env` にコピーします。`.env` は Git の管理対象外です。

```sh
cp .env.example .env
```

AI生成を使う場合は、`.env` の `OPENAI_API_KEY=` に発行した API キーを記入してから起動します。

PowerShell 7 では、プロジェクト直下で次のコマンドを実行します。

```powershell
.\start.ps1
```

起動スクリプトはプロジェクト直下に `.env` があれば読み込みます。AIを使わずに編集する場合は、`.env` を作成せずに起動できます。

ほかのシェルでは、`.env` を使う場合は次のコマンドで起動します。

```sh
node --env-file=.env server.js
```

ブラウザーで [http://127.0.0.1:8787](http://127.0.0.1:8787) を開きます。環境変数にキーを設定済みの場合や、AIを使わずに編集する場合は `npm start` で起動できます。必要に応じて `OPENAI_MODEL`（既定値は `gpt-6-luna`）や `PORT`（既定値は `8787`）を設定できます。

## Ubuntu Server での常時運用・HTTPS 公開

Ubuntu Server に Node.js 22 以上を用意します。下記の systemd 設定は Node.js のパスを `/usr/bin/node` としています。`command -v node` が別のシステム共通パスを返す場合は、サービスの `ExecStart` をそのパスに合わせてください。

### 1. アプリを systemd で起動する

初回の設置では次のコマンドを実行します。

```sh
sudo git clone https://github.com/ShunKitajima1122/bungo-kitajima.git /opt/bungo-kitajima
cd /opt/bungo-kitajima
sudo install -m 0600 .env.example /etc/bungo-kitajima.env
sudoedit /etc/bungo-kitajima.env
```

AI生成を使う場合は `OPENAI_API_KEY` を記入します。HTTPS で公開する場合は、公開するドメインに合わせて `PUBLIC_ORIGIN=https://novel.example.com` を設定します。URL はパスを付けずに指定します。

```sh
sudo install -m 0644 deploy/bungo-kitajima.service /etc/systemd/system/bungo-kitajima.service
sudo systemctl daemon-reload
sudo systemctl enable --now bungo-kitajima
curl -fsS http://127.0.0.1:8787/api/status
```

設定ファイルを変更したら `sudo systemctl restart bungo-kitajima` を実行します。ログは `sudo journalctl -u bungo-kitajima -n 50 --no-pager` で確認できます。

### 2. Caddy で HTTPS とログインを設定する

公開用ドメインの DNS をサーバーに向け、TCP 80 と 443 が Caddy に届くようにします。Node.js は `127.0.0.1` で待ち受けるため、8787 を外部に開ける必要はありません。[Caddy 公式インストール手順](https://caddyserver.com/docs/install#debian-ubuntu-raspbian) · [自動 HTTPS の要件](https://caddyserver.com/docs/automatic-https)

1. Caddy 2.8 以上を導入します。`caddy hash-password` を実行し、公開用のパスワードを入力してハッシュを作ります。
2. [Caddyfile の例](deploy/Caddyfile.example)のサイトブロックを `/etc/caddy/Caddyfile` に追加します。`novel.example.com` を `PUBLIC_ORIGIN` と同じドメインに変え、`REPLACE_WITH_BCRYPT_HASH` を生成したハッシュに置き換えます。ログイン名は `writer` です。`PORT` を変更した場合は転送先ポートも合わせます。
3. 設定を検証し、Caddy に反映します。

```sh
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

公開 URL をブラウザーで開き、設定した認証情報でログインします。設定や原稿は URL ごとのブラウザーストレージに保存されます。`http://127.0.0.1:8787` で作成した原稿は、新しい HTTPS URL には自動で引き継がれません。

更新時は `sudo git -C /opt/bungo-kitajima pull --ff-only` で最新版を取得し、アプリを再起動します。

## 書き進め方

| 段階 | 入力と推敲 |
| --- | --- |
| 1. 登場人物・世界設定 | 人物を1人1行の表に追加し、名前・性別・年齢・外見・性格・家族構成・その他を記入します。名前を省略すると「人物1」のように行番号で表示されます。性別は選択式で、「その他」を選ぶと自由に記述できます。舞台・時代、暮らし・文化、世界のルール、社会の対立も考え、あらすじ案を生成します。 |
| 2. 始まり | 最初の場面や事件のきっかけを考え、冒頭の本文を仕上げます。 |
| 3. 物語の中間地点 | 「中間地点を追加」で物語の順に地点を作り、地点ごとに転機・人物の決断・決断後の変化と本文を記入します。 |
| 4. 結末 | 中間地点までの流れを受け、最後の出来事や余韻を考えて結末の本文を仕上げます。 |
| 5. 物語全体 | 冒頭から最初の中間地点、中間地点同士、最後の中間地点から結末までをそれぞれ構想し、本文を書き足します。 |

人物名はすべて異なる名前にしてください。「人物1」のような既定名も対象です。名前が重複している間は、自動保存・AI生成・設定のMarkdown出力が一時停止します。

設定・構想の項目は空欄のまま進められます。旧バージョンの自由記述は「以前のメモ」で確認・編集できます。旧版の中盤は中間地点1として開きます。中間地点を追加すると、結末への区間は新しい最後の地点の後に移ります。中間地点を削除すると、その地点と直前の区間の構想・本文・AI案が削除されます。

各段階で「AI案を生成」を押すと、それまでに原稿欄や設定・構想に記入した内容を基に、選択している箇所の案が表示されます。各箇所の直近20件を見返せます。採用する場合は原稿側の「AI案を原稿欄に入れる」を使い、本文を推敲します。

「通し読み」では、各地点とその間を埋めた本文を物語順に確認し、Markdown に保存できます。「設定をMarkdownで保存」では、登場人物表、世界設定、各地点・区間の構想、あらすじを別ファイルに保存できます。

## 保存と通信

- 作品名・設定・原稿・AI案は、開いたアドレスのブラウザー内ストレージに1作品分を自動保存します。同じアドレス・同じブラウザープロファイルで開くと続きから書けます。シークレットウィンドウの終了や、サイトデータの削除で内容が消えることがあります。同時に複数のタブで編集すると、最後に保存したタブの内容が残ります。
- AI案の生成時は、現在の作品名、設定・構想、原稿欄の本文が OpenAI に送信され、API の利用料金がかかる場合があります。APIキーはローカルサーバー側で扱います。[Responses API リファレンス](https://developers.openai.com/api/reference/resources/responses/methods/create)
