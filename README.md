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

`npm run lint` で静的検査、`npm run build` で静的出力を確認できます。保存のテストは `node --test tests\nonogram-storage.test.cjs tests\art-storage.test.cjs`、Flask のテストは `backend` で `.\.venv\Scripts\python -m unittest discover -s tests -v` を実行します。ビルド時には API の一覧から既存のノノグラムのページを生成します。API に接続できない場合もプレースホルダーページは生成され、エラーはビルドログに出力されます。

編集サイズは最大100×100です。画像からの変換時は長い辺のサイズを1〜100マスから選べます（初期値30、縦横比を維持）。サイズ変更メニューの「絵を拡大・縮小」では絵のマス数を変更できます。縮小すると細部は失われますが、取り消しで元に戻せます。お絵描きロジックへの変換は盤面の縦・横ともに30マス以下にしてください。

現在の盤面サイズと、ペン・消しゴム・色・取り消しの操作は画面に表示されます。Ctrl+Z で取り消し、Ctrl+Y または Ctrl+Shift+Z でやり直しできます（Mac は Command キー）。盤面はスティックまたは矢印キーで移動でき、「操作方法」ボタンから説明を確認できます。

お絵描きロジックの途中経過は問題ごとにブラウザへ自動保存されます。従来の一時保存も同じ問題を開くと復元でき、復元後は新しい形式に移行します。ブラウザのデータを消去すると保存も消え、別の端末には同期されません。復元確認中、リセット確認中、結果表示中、別タブに移動している間はタイマーが停止します。取り消し・やり直しは盤面のみを対象とし、ミスで減った時間は戻りません。復元前の操作履歴は復元されません。

ノノグラムの開始時に制限時間とミスの自動判定を個別に選択できます。既定はどちらも有効です。自動判定をオフにした場合も、正解は作成者の元の絵との一致で判定します。途中経過には遊び方の設定も保存されます。問題一覧ではタイトル検索、並び替え、盤面サイズとこのブラウザでのプレイ状態を確認できます。

ドット絵は作業中の盤面とサイズを自動保存し、「作品の保存・読込」から名前を付けて複数作品を保存できます。読み込み・上書き・削除には確認が表示されます。従来の一時保存は消去せず、作品一覧からも読み込めます。従来の保存には盤面サイズが含まれないため、描かれたマスからサイズを推定します。復元前の取り消し履歴は復元されません。保存先はこのブラウザのみで、別の端末には同期されません。ブラウザのデータ消去に備えて PNG や CSV でも保存してください。

## 改善 TODO

- [x] ノノグラムの問題ごとの途中保存と旧データの移行
- [x] タイマー停止、評価送信の再試行、スマホ操作と Undo/Redo
- [x] 制限時間やミスの自動判定を選べる遊び方
- [x] 問題一覧のサイズ表示、検索、並び替え、プレイ状態表示
- [x] ドット絵の自動保存と複数作品の保存

## 公開とデータ

GitHub Actions は GitHub Pages 用に静的出力をデプロイします。Next.js の API やサーバー処理を追加するには、`output: 'export'` と公開方法の変更が必要です。画像変換には OpenCV、データ保存には SQLite を利用するため、フロントエンドだけのデプロイでは動作しません。

### 既存 Flask からの切り替え

- Flask 内の API パス `/app/pxlart/` と SQLite の `nonogram`・`evaluation` テーブルを維持しています。既存 DB は自動でコピー・変更しません。
- 切り替え前に既存サービスの書き込みを停止し、SQLite のバックアップを作成してください。バックアップのコピーで読み込み・登録・削除を確認してから切り替えます。バックアップを取らずに稼働中の DB ファイルだけをコピーしないでください。
- `PXLART_DATABASE` に既存 DB または復元した DB の絶対パスを設定して Flask を起動します。未設定時は `backend/instance/pxlart.sqlite` を使います。DB が存在しない場合は API がエラーを返し、暗黙に新規 DB を作成しません。
- `PXLART_CORS_ORIGINS` は許可するフロントエンドのオリジンをカンマ区切りで指定できます。
- リクエストは最大16 MiB、画像は最大1,600万画素です。大きな画像の変換は CPU とメモリを使用します。
- 画像変換 API は `max_size`（1〜100）を受け付け、省略時は従来どおり30です。サイズ選択を利用するにはフロントエンドの公開前に Flask 側を更新してください。
- 問題一覧の盤面サイズ表示には、新しい `backend/app.py` をサーバーに反映し、Flask を再起動する必要があります。旧 API のままでも一覧やプレイは可能ですが、サイズは「不明」と表示されます。DB の変更は不要です。

SQLite と仮想環境は Git に含めません。削除コードは利用者が保管する必要があります。CORS は認証ではありません。公開運用では削除 API の試行回数制限などを別途設定してください。

### IIS への配置例

既存の IIS アプリ `/app` とは別に `/pxlart-api` を作り、HttpPlatformHandler で Flask と Waitress を起動します。ARR は不要です。

以下は、Flask が `C:\pxlart\backend`、DB が `C:\pxlart\data\pxlart.sqlite` にある例です。実際のパスに合わせてください。既存の IIS アプリや DB を置き換えず、DB のバックアップと移行時の書き込み停止に注意してください。

1. `C:\pxlart\iis` を新規作成し、IIS アプリ `pxlart-api` の物理パスに設定します。DB や Python ソースを静的ファイルとして公開しないため、`C:\pxlart` 自体は指定しません。
2. 専用のアプリケーションプールを使い、その実行アカウントに Flask と仮想環境の読み取り・実行権限、および DB ファイルと DB フォルダの読み書き権限を与えます。
3. `C:\pxlart\iis\web.config` を以下のように作成します。DB と Python のパスは実際のものに変更してください。

```xml
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
  <system.webServer>
    <handlers>
      <add name="PxlartPython" path="*" verb="*" modules="httpPlatformHandler" resourceType="Unspecified" />
    </handlers>
    <httpPlatform processPath="C:\pxlart\backend\.venv\Scripts\python.exe"
                  arguments="-m waitress --listen=127.0.0.1:%HTTP_PLATFORM_PORT% --url-prefix=/pxlart-api app:app"
                  startupTimeLimit="60" processesPerApplication="1">
      <environmentVariables>
        <environmentVariable name="PYTHONPATH" value="C:\pxlart\backend" />
        <environmentVariable name="PXLART_DATABASE" value="C:\pxlart\data\pxlart.sqlite" />
        <environmentVariable name="PXLART_CORS_ORIGINS" value="https://pxlart.solopg.com" />
      </environmentVariables>
    </httpPlatform>
  </system.webServer>
</configuration>
```

サイト直下に以前追加した ARR 用の `pxlart API` URL 書き換えルールがあれば無効にしてください。Waitress の `--url-prefix` は、転送された URL に IIS アプリの接頭辞が含まれる場合、それを Flask に渡す前に取り除きます。

#### Windows Server 運用メモ

- IIS マネージャーの `Default Web Site2` → `pxlart-api` が新 API です。物理パスは `C:\pxlart\iis`、起動設定はその中の `web.config` に置きます。旧アプリ `app` は別のままです。
- `https://solopg.com/pxlart-api/app/pxlart/getNonograms` のうち、`pxlart-api` は IIS のアプリ名、`/app/pxlart/getNonograms` は Flask コードに定義した API パスです。後者はフォルダ名ではありません。
- IIS と対象のサイト・アプリケーションプールが動作していれば、通常は最初のリクエストを受けて HttpPlatformHandler が Waitress と Flask を起動します。プールのアイドル停止やリサイクル後も、次のリクエストで再起動されます。起動時には応答が遅くなる場合があります。サーバー再起動後も IIS とプールが起動する設定であることを確認してください。
- IIS が起動する Waitress は `%HTTP_PLATFORM_PORT%` に割り当てられたポートを使います。手動テスト用 `127.0.0.1:8001` とは別です。IIS 経由の動作を確認したら、手動で起動した PowerShell の画面で `Ctrl+C` を押して停止できます。
- `web.config` の変更やバックエンド更新時は、反映後に API を再確認します。必要に応じて IIS マネージャーで対象のアプリケーションプールをリサイクルします。**他のアプリと共有しているプールの場合、それらにも影響するため先に確認してください。**
- DB の場所は実際の `web.config` の `PXLART_DATABASE` で確認してください。コピーした旧 DB と新 DB の変更は自動同期されません。バックアップは SQLite のオンラインバックアップ機能を使うか、書き込みを停止してから取得します。既存 DB に対して `init-db` を実行する必要はありません。
- SQLite の `attempt to write a readonly database` が出た場合、アプリケーションプールの実行アカウントに DB ファイルと DB フォルダの変更権限があるか確認します。SQLite はフォルダ内に作業用ファイルを作成します。プールを他アプリと共有している場合、付与した権限はそれらにも及びます。
- エラー時は IIS のサイト・プールの状態、`web.config` の配置、Python と DB のパス、実行アカウントの権限を確認します。起動エラーの詳細が必要な場合は HttpPlatformHandler の標準出力ログを有効にし、ログ保存先に書き込み権限を与えて確認後に無効化します。ログには機密情報が含まれる可能性があります。

サーバー上の PowerShell で HTTPS と CORS を確認します。

```powershell
$response = Invoke-WebRequest -UseBasicParsing -Uri 'https://solopg.com/pxlart-api/app/pxlart/getNonograms' -Headers @{ Origin = 'https://pxlart.solopg.com' }
$response.StatusCode
$response.Headers['Access-Control-Allow-Origin']
$response.Content
```

HTTP 200、指定したオリジン、JSON の一覧を確認した後、画像変換、作品の登録・閲覧・削除と旧アプリも確認します。2026-12-06 に上記 URL の HTTP 200、CORS ヘッダー、一覧を確認しました。

#### クライアント公開メモ

- 本番 API ベース URL は `https://solopg.com/pxlart-api` です。画面側が `/app/pxlart/...` を追加します。ローカル開発では `.env.local` の値を使用します。
- GitHub の **Settings → Secrets and variables → Actions → Variables** にある `NEXT_PUBLIC_API_BASE` が設定されている場合はその値が優先されます。未設定時は GitHub Actions の既定値を使用します。
- `NEXT_PUBLIC_API_BASE` はビルド時に静的ファイルに埋め込まれます。変数の変更だけでは公開済み画面は変わらないため、変更後は GitHub Actions を再実行して再デプロイします。`main` への push または Actions からの手動実行でデプロイできます。ローカルの変更はコミット・push するまで反映されません。
- デプロイ後、ブラウザーから一覧・画像変換・登録・閲覧を確認します。問題があればフロントエンドを旧 API に戻して再デプロイできますが、新 DB に追加されたデータは旧 DB に自動反映されません。
