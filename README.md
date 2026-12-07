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

公開する場合は、初回のみ Caddy とアプリが共有する内部トークンを作ります。生成されたトークンは権限 0600 の設定ファイルに保存されます。

```sh
sudo sh -c 'umask 077; set -C; token=$(openssl rand -hex 32) && printf "BUNGO_PROXY_TOKEN=%s\\n" "$token" > /etc/bungo-kitajima-proxy.env'
```

```sh
sudo install -m 0644 deploy/bungo-kitajima.service /etc/systemd/system/bungo-kitajima.service
sudo systemctl daemon-reload
sudo systemctl enable --now bungo-kitajima
curl -fsS http://127.0.0.1:8787/api/status
```

設定ファイルを変更したら `sudo systemctl restart bungo-kitajima` を実行します。ログは `sudo journalctl -u bungo-kitajima -n 50 --no-pager` で確認できます。

### 2. Google ログインと利用許可リストを設定する

Google Cloud の Google Auth Platform で「ウェブ アプリケーション」の OAuth クライアントを作成します。承認済みのリダイレクト URI に、`PUBLIC_ORIGIN` に `/oauth2/callback` を付けた URL（例 `https://novel.example.com/oauth2/callback`）を登録します。Google 側の対象ユーザー設定も利用者に合わせます。[Google の Web アプリ向け OAuth 設定](https://developers.google.com/identity/protocols/oauth2/web-server)

OAuth2 Proxy 7.15.6 以上の対応する Linux バイナリを公式リリースから取得し、配布元のチェックサムを確認して `/usr/local/bin/oauth2-proxy` に設置します。[OAuth2 Proxy 公式リリース](https://github.com/oauth2-proxy/oauth2-proxy/releases)

初回のみ、次の2つの設定ファイルを作成します。

```sh
sudo install -m 0600 deploy/oauth2-proxy.env.example /etc/bungo-oauth2-proxy.env
sudo install -m 0600 /dev/null /etc/bungo-allowed-google-emails
sudoedit /etc/bungo-oauth2-proxy.env /etc/bungo-allowed-google-emails
```

- `bungo-oauth2-proxy.env` に Google のクライアント ID、クライアントシークレット、登録したリダイレクト URI を記入します。`OAUTH2_PROXY_COOKIE_SECRET` には `openssl rand -base64 32 | tr '+/' '-_'` の出力を設定します。
- `bungo-allowed-google-emails` に、利用を許可する Google アカウントのメールアドレスを1行に1件ずつ記入します。この一覧に含まれる、Google がメールアドレスを確認済みのアカウントが利用できます。一覧を変更したら `sudo systemctl restart bungo-oauth2-proxy` を実行します。

```sh
sudo install -m 0644 deploy/bungo-oauth2-proxy.service /etc/systemd/system/bungo-oauth2-proxy.service
sudo systemctl daemon-reload
sudo systemctl enable --now bungo-oauth2-proxy
```

### 3. Caddy で HTTPS 公開する

公開用の DNS を Caddy に向けます。インターネットへ公開する場合は TCP 80 と 443 が Caddy に届くようにします。LAN 内だけで使う場合は、所有するドメインのサブドメインを LAN 内の DNS でサーバーのプライベート IP に向け、サイトブロックに `tls internal` を追加できます。各端末で Caddy のルート証明書を信頼してください。Google のリダイレクト URI に LAN 内の IP アドレスは指定できません。利用端末とサーバーから Google への通信が必要です。[Caddy のインストール手順](https://caddyserver.com/docs/install#debian-ubuntu-raspbian) · [LAN 内での証明書設定](https://caddyserver.com/docs/running#local-https-with-systemd) · [Google のリダイレクト URI 要件](https://developers.google.com/identity/protocols/oauth2/web-server#uri-validation)

1. Caddy 2.8 以上を導入します。
2. [Caddyfile の例](deploy/Caddyfile.example)のサイトブロックを `/etc/caddy/Caddyfile` に追加し、`novel.example.com` を実際のドメインに変えます。既存の文豪北島のサイトブロックがあれば置き換えます。Node.js と OAuth2 Proxy は `127.0.0.1` で待ち受けます。Node.js の `PORT` を変更した場合は Caddy の転送先も合わせます。
3. 設定を検証し、各サービスを再起動します。

```sh
sudo install -D -m 0644 deploy/caddy-bungo-kitajima.conf /etc/systemd/system/caddy.service.d/bungo-kitajima.conf
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl daemon-reload
sudo systemctl enable caddy
sudo systemctl restart bungo-kitajima bungo-oauth2-proxy caddy
```

公開 URL を開くと Google のログイン画面に移動します。原稿は Google の固定ユーザーID（`sub`）ごとに1作品が自動保存されます。同じ Google アカウントで別の端末から開くと続きが表示されます。保存先は systemd が管理する `/var/lib/bungo-kitajima` です。

**既存の公開環境を更新する場合**は、`sudo git -C /opt/bungo-kitajima pull --ff-only` のあと、上の手順で OAuth2 Proxy を設置し、Caddy のサイトブロックを更新します。既存の内部トークンはそのまま使えます。Google ログイン後は新しい作品から始まります。以後、アプリだけを更新する場合は最新版の取得後に `sudo systemctl restart bungo-kitajima` を実行します。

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

- HTTPS 公開版では、作品名・設定・原稿・AI案・編集位置をサーバーに保存します。同じ作品を別の端末やタブから更新した場合は上書きを止めます。画面に残っている編集を JSON に保存してから、「サーバー版を開く」で最新の保存内容を表示できます。
- ローカル起動では、作品をブラウザープロファイルと URL ごとに1作品分保存します。
- AI案の生成時は、現在の作品名、設定・構想、原稿欄の本文が OpenAI に送信され、API の利用料金がかかる場合があります。APIキーはローカルサーバー側で扱います。[Responses API リファレンス](https://developers.openai.com/api/reference/resources/responses/methods/create)
