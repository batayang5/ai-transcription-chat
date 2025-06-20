@echo off
echo AI文字起こし＆チャットアシスタント ビルドツール
echo ======================================
echo.

REM ビルドタイプの選択
echo ビルドタイプを選択してください:
echo 1. Windows用アプリケーション
echo 2. Linux用アプリケーション
echo 3. すべてのプラットフォーム用アプリケーション
echo 4. Dockerイメージ (Web版)
echo.

set /p BUILD_TYPE="選択 (1-4): "

REM 必要なディレクトリが存在するか確認
if not exist "node_modules" (
  echo 必要なパッケージをインストールしています...
  npm install
)

if "%BUILD_TYPE%"=="1" (
  echo Windows用アプリケーションをビルドしています...
  npm run build:win
) else if "%BUILD_TYPE%"=="2" (
  echo Linux用アプリケーションをビルドしています...
  npm run build:linux
) else if "%BUILD_TYPE%"=="3" (
  echo すべてのプラットフォーム用アプリケーションをビルドしています...
  npm run build
) else if "%BUILD_TYPE%"=="4" (
  echo Dockerイメージ (Web版) をビルドしています...
  docker-compose build web
) else (
  echo 無効な選択です。
  exit /b 1
)

REM エラーが発生した場合
if %errorlevel% neq 0 (
  echo.
  echo ビルド中にエラーが発生しました。
  echo 問題が解決しない場合は、サポートにお問い合わせください。
  pause
  exit /b %errorlevel%
)

echo.
echo ビルドが完了しました。
echo ビルド結果は dist ディレクトリにあります。
pause
exit /b 0