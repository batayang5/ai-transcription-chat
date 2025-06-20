// Webアプリケーション用のエントリーポイント
// Electronを使用しない場合はこのファイルを使用

// 設定
const config = {
  apiEndpoint: 'https://nw952grof5.execute-api.us-east-1.amazonaws.com/prod/',
  port: 3005
};

// Express.jsを使用したWebサーバー
const express = require('express');
const path = require('path');
const app = express();

// 静的ファイルの提供
app.use(express.static(__dirname));

// APIプロキシ
const { createProxyMiddleware } = require('http-proxy-middleware');
app.use('/api', createProxyMiddleware({
  target: config.apiEndpoint,
  changeOrigin: true,
  pathRewrite: {
    '^/api': ''
  }
}));

// すべてのルートをindex.htmlにリダイレクト（SPA対応）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// サーバーを起動
const PORT = process.env.PORT || config.port;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser`);
});

// プロセス終了時の処理
process.on('SIGINT', () => {
  console.log('Shutting down server...');
  process.exit(0);
});