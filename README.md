# ドット絵ツクール

Next.js の静的フロントエンドと `backend` の Flask API を組み合わせた、ドット絵作成・お絵描きロジックのアプリです。画像の変換とノノグラムの保存・取得には Flask が必要です。

## ローカル開発

PowerShell で Flask を準備します。`init-db` は新規 DB 用です。既存 DB を使う場合は後述の手順を参照してください。

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python -m flask --app app init-db
.\.venv\Scripts\python -m waitress --listen=127.0.0.1:800 app:app
```

別の PowerShell でリポジトリのルートからフロントエンドを起動します。

```powershell
npm ci
Copy-Item .env.example .env.local
npx next dev
```

`http://localhost:3000` を開きます。`.env.local` の `NEXT_PUBLIC_API_BASE` は Flask の URL に合わせてください。`npm run dev` は HTTPS で起動する既存設定です。HTTPS の API を使う場合は証明書も必要です。

`npm run lint` で静的検査、`npm run build` で静的出力を確認できます。Flask のテストは `backend` で `.\.venv\Scripts\python -m unittest discover -s tests -v` を実行します。ビルド時には API の一覧から既存のノノグラムのページを生成します。API に接続できない場合もプレースホルダーページは生成され、エラーはビルドログに出力されます。

編集サイズは最大100×100です。お絵描きロジックへの変換は盤面の縦・横ともに30マス以下にしてください。画像からの変換結果は従来どおり最大30×30です。盤面はスティックまたは矢印キーで移動でき、「操作方法」ボタンから説明を確認できます。

## 公開とデータ

現在の GitHub Actions は GitHub Pages 用に静的出力をデプロイします。Next.js の API やサーバー処理を追加するには、`output: 'export'` と公開方法の変更が必要です。画像変換には OpenCV、データ保存には SQLite を利用するため、フロントエンドだけのデプロイでは動作しません。

### 既存 Flask からの切り替え

- API のパス `/app/pxlart/` と SQLite の `nonogram`・`evaluation` テーブルを維持しています。既存 DB は自動でコピー・変更しません。
- 切り替え前に既存サービスの書き込みを停止し、SQLite のバックアップを作成してください。バックアップのコピーで読み込み・登録・削除を確認してから切り替えます。バックアップを取らずに稼働中の DB ファイルだけをコピーしないでください。
- `PXLART_DATABASE` に既存 DB または復元した DB の絶対パスを設定して Flask を起動します。未設定時は `backend/instance/pxlart.sqlite` を使います。DB が存在しない場合は API がエラーを返し、暗黙に新規 DB を作成しません。
- Windows Server では Waitress をローカルで動かし、IIS などの HTTPS リバースプロキシから `/app/pxlart/` 以下をパスを維持して転送します。旧 Flask と同じポートを同時に使わないでください。`PXLART_CORS_ORIGINS` は許可するフロントエンドのオリジンをカンマ区切りで指定できます。
- リクエストは最大16 MiB、画像は最大1,600万画素です。大きな画像の変換は CPU とメモリを使用します。

SQLite と仮想環境は Git に含めません。削除コードは利用者が保管する必要があります。CORS は認証ではありません。公開運用では削除 API の試行回数制限などを別途設定してください。


画像の構成だと、既存の `/app` 全体を置き換えず、`/app/pxlart/` だけを新しい Flask に転送する方法が候補です。現在のコードの URL と IIS の設定方法を確認し、切り戻しも含めて手順を整理します。

Read , lines 1 to 165
Completed with input: {
  "path": "C:\\Users\\socia\\source\\repos\\Guri-hm\\pxlart\\backend\\app.py",
  "view_range": [
    1,
    165
  ]
}

Read 
Completed with input: {
  "path": "C:\\Users\\socia\\source\\repos\\Guri-hm\\pxlart\\README.md"
}

Read 
Completed with input: {
  "path": "C:\\Users\\socia\\source\\repos\\Guri-hm\\pxlart\\next.config.js"
}

Read 
Completed with input: {
  "path": "C:\\Users\\socia\\source\\repos\\Guri-hm\\thickslice\\web.config"
}

[https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/reverse-p...](https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/reverse-proxy-with-url-rewrite-v2-and-application-request-routing) をフェッチしました
Completed with input: {"url":"https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/reverse-proxy-with-url-rewrite-v2-and-application-request-routing"}

[https://docs.pylonsproject.org/projects/waitress/en/stable/runner.html](https://docs.pylonsproject.org/projects/waitress/en/stable/runner.html) をフェッチしました
Completed with input: {"url":"https://docs.pylonsproject.org/projects/waitress/en/stable/runner.html"}

[https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/url-rewri...](https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/url-rewrite-module-configuration-reference) をフェッチしました
Completed with input: {"url":"https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/url-rewrite-module-configuration-reference"}

画像の構成なら、**既存の IIS アプリ「app」は残し、`/app/pxlart/` へのアクセスだけを新しい Flask に転送する**方法がおすすめです。新しい Flask 用の IIS アプリを作る必要はありません。

```text
ブラウザー
  ↓ https://solopg.com/app/pxlart/...
IIS
  ↓ 該当する URL だけ転送
新 Flask + Waitress（127.0.0.1:8001）
```

以下のパス・ポートは例です。**Windows Server 上の実際の場所に読み替えてください。**

## 1. Flask を配置する

Web からファイルを直接読めないよう、`wwwroot` の外に配置します。

```text
C:\pxlart\backend\
  app.py
  pixel.py
  ngword.csv
  requirements.txt

C:\pxlart\data\
  pxlart.sqlite
```

このリポジトリの `backend` の内容をコピーします。**前回の変更はまだコミット・本番反映されていません。**

## 2. Python 環境を作る

Windows Server の PowerShell で実行します。

```powershell
cd C:\pxlart\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

`python` が見つからない場合は、サーバーにインストールされた Python のフルパスを指定してください。

## 3. DB を準備する

既存データを引き継ぐ場合、まず**本番の実際の SQLite の場所**を確認してください。ローカルで見たファイルがサーバーの本番 DB と同じとは限りません。

1. 既存 Flask の書き込みを停止し、DB のバックアップを作成。
2. そのコピーを `C:\pxlart\data\pxlart.sqlite` に配置。
3. 新 Flask の実行ユーザーに、DB ファイルと **data フォルダ自体**の読み書き権限を付与。

切り替えまでに旧 Flask に新しい書き込みが発生した場合は、停止後に改めてバックアップを取ってください。両方を同じ DB に書き込ませた状態での移行は避けます。

新規 DB を作る `init-db` は、既存データを使う場合は実行不要です。

## 4. 新 Flask を手動起動して確認

```powershell
cd C:\pxlart\backend

$env:PXLART_DATABASE = 'C:\pxlart\data\pxlart.sqlite'
$env:PXLART_CORS_ORIGINS = 'https://pxlart.solopg.com'

.\.venv\Scripts\python.exe -m waitress --listen=127.0.0.1:8001 app:app
```

別の PowerShell から確認します。

```powershell
curl.exe -i http://127.0.0.1:8001/app/pxlart/getNonograms
```

HTTP 200 と JSON の一覧が返れば、Flask と DB は接続できています。ここではまだ IIS の設定は変わりません。`8001` が使用中なら別の空きポートに変更してください。

## 5. IIS で該当 URL のみ転送する

IIS に **URL Rewrite** と **Application Request Routing（ARR）** が必要です。ARR のサーバー設定で **Enable Proxy** を有効にします。これはサーバー全体の設定なので、他アプリへの影響を確認してください。

画像の **Default Web Site2** が `solopg.com` を受けていることを IIS の「バインド」で確認し、その**サイト直下**の URL Rewrite に次のルールを追加します。既存のルールは残し、このルールを他の該当するルールより前に置きます。

```xml
<rule name="pxlart API" stopProcessing="true">
  <match url="^app/pxlart/(.*)" />
  <action type="Rewrite"
          url="http://127.0.0.1:8001/app/pxlart/{R:1}"
          appendQueryString="true" />
</rule>
```

これは既存の `web.config` 内の `<rewrite><rules>` に**ルールだけを追加する例**です。ファイル全体を置き換えないでください。

親サイトのルールは子アプリより先に評価されますが、既存設定との組み合わせはサーバー上での確認が必要です。変更前に IIS 設定をバックアップし、次を確認してください。

```powershell
curl.exe -i https://solopg.com/app/pxlart/getNonograms
```

一覧に加え、画像変換、作品の登録・閲覧・削除もテストします。旧 `/app` の他機能が必要な間は、それらも確認してください。

## 6. 自動起動と切り戻し

手動起動で確認後、**タスク スケジューラ**または Windows サービスとして Waitress を起動します。起動時に上記の環境変数と作業ディレクトリを設定し、再起動後の自動復旧・ログ保存も設定してください。

問題があれば、追加した IIS ルールを無効にすると旧 `/app` への経路に戻せます。ただし、**新 DB への切り替え後に作成されたデータは旧 DB に自動反映されません**。切り戻し前に新 DB もバックアップしてください。

現在のフロントエンドの本番 API 設定は `https://solopg.com` が既定なので、この URL 構成なら原則変更不要です。

参考：[Microsoft の IIS リバースプロキシ手順](https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/reverse-proxy-with-url-rewrite-v2-and-application-request-routing)