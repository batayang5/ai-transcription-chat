#!/bin/bash

echo "AI文字起こし＆チャットアシスタントを起動しています..."
echo ""

# 必要なディレクトリが存在するか確認
if [ ! -d "node_modules" ]; then
  echo "初回起動のため、必要なパッケージをインストールしています..."
  npm install
fi

# アプリケーションを起動
npm start

# エラーが発生した場合
if [ $? -ne 0 ]; then
  echo ""
  echo "エラーが発生しました。"
  echo "問題が解決しない場合は、サポートにお問い合わせください。"
  read -p "Enterキーを押して終了..."
  exit 1
fi

exit 0