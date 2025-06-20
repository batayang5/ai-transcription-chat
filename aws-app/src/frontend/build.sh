#!/bin/bash

echo "AI文字起こし＆チャットアシスタント ビルドツール"
echo "======================================"
echo ""

# ビルドタイプの選択
echo "ビルドタイプを選択してください:"
echo "1. Windows用アプリケーション"
echo "2. Linux用アプリケーション"
echo "3. macOS用アプリケーション"
echo "4. すべてのプラットフォーム用アプリケーション"
echo "5. Dockerイメージ (Web版)"
echo ""

read -p "選択 (1-5): " BUILD_TYPE

# 必要なディレクトリが存在するか確認
if [ ! -d "node_modules" ]; then
  echo "必要なパッケージをインストールしています..."
  npm install
fi

if [ "$BUILD_TYPE" == "1" ]; then
  echo "Windows用アプリケーションをビルドしています..."
  npm run build:win
elif [ "$BUILD_TYPE" == "2" ]; then
  echo "Linux用アプリケーションをビルドしています..."
  npm run build:linux
elif [ "$BUILD_TYPE" == "3" ]; then
  echo "macOS用アプリケーションをビルドしています..."
  npm run build:mac
elif [ "$BUILD_TYPE" == "4" ]; then
  echo "すべてのプラットフォーム用アプリケーションをビルドしています..."
  npm run build
elif [ "$BUILD_TYPE" == "5" ]; then
  echo "Dockerイメージ (Web版) をビルドしています..."
  docker-compose build web
else
  echo "無効な選択です。"
  exit 1
fi

# エラーが発生した場合
if [ $? -ne 0 ]; then
  echo ""
  echo "ビルド中にエラーが発生しました。"
  echo "問題が解決しない場合は、サポートにお問い合わせください。"
  read -p "Enterキーを押して終了..."
  exit 1
fi

echo ""
echo "ビルドが完了しました。"
echo "ビルド結果は dist ディレクトリにあります。"
read -p "Enterキーを押して終了..."
exit 0