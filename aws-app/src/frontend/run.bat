@echo off
echo AI文字起こし＆チャットアシスタントを起動しています...
echo.

REM 必要なディレクトリが存在するか確認
if not exist "node_modules" (
  echo 初回起動のため、必要なパッケージをインストールしています...
  npm install
)

REM アプリケーションを起動
npm start

REM エラーが発生した場合
if %errorlevel% neq 0 (
  echo.
  echo エラーが発生しました。
  echo 問題が解決しない場合は、サポートにお問い合わせください。
  pause
  exit /b %errorlevel%
)

exit /b 0