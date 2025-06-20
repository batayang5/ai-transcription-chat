const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');
const querystring = require('querystring');

const PORT = 3000;
const API_ENDPOINT = 'https://nw952grof5.execute-api.us-east-1.amazonaws.com/prod/';
const UPLOAD_DIR = path.join(__dirname, 'uploads');

// アップロードディレクトリが存在しない場合は作成
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// MIMEタイプのマッピング
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.wav': 'audio/wav',
  '.pdf': 'application/pdf'
};

// サーバーを作成
const server = http.createServer((req, res) => {
  console.log(`${req.method} ${req.url}`);
  
  // POSTリクエストの処理（ファイルアップロード）
  if (req.method === 'POST' && req.url === '/upload') {
    handleFileUpload(req, res);
    return;
  }
  
  // URLからファイルパスを取得
  const parsedUrl = url.parse(req.url);
  let filePath = path.join(__dirname, parsedUrl.pathname === '/' ? 'redirect.html' : parsedUrl.pathname);
  
  // ファイルの拡張子を取得
  const extname = path.extname(filePath);
  
  // MIMEタイプを設定
  const contentType = MIME_TYPES[extname] || 'application/octet-stream';
  
  // ファイルを読み込む
  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // ファイルが見つからない場合はindex.htmlを返す
        fs.readFile(path.join(__dirname, 'index.html'), (err, content) => {
          if (err) {
            res.writeHead(500);
            res.end('Error loading index.html');
            return;
          }
          
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(content, 'utf-8');
        });
      } else {
        // その他のエラー
        res.writeHead(500);
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      // 成功
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

// ファイルアップロードの処理
function handleFileUpload(req, res) {
  let body = [];
  let fileName = '';
  
  req.on('data', (chunk) => {
    body.push(chunk);
  });
  
  req.on('end', () => {
    try {
      const buffer = Buffer.concat(body);
      
      // Content-Typeヘッダーからバウンダリを取得
      const contentType = req.headers['content-type'];
      const boundary = contentType.split('; boundary=')[1];
      
      // マルチパートデータを解析
      const parts = parseMultipartData(buffer, boundary);
      
      if (parts.file && parts.file.data) {
        // ファイル名を取得
        fileName = parts.filename || `upload_${Date.now()}${getExtension(parts.file.contentType)}`;
        
        // ファイルを保存
        const filePath = path.join(UPLOAD_DIR, fileName);
        fs.writeFileSync(filePath, parts.file.data);
        
        // 成功レスポンス
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ 
          success: true, 
          fileName, 
          filePath: `/uploads/${fileName}`,
          message: 'ファイルがアップロードされました'
        }));
      } else {
        // ファイルが見つからない場合
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'ファイルが見つかりません' }));
      }
    } catch (error) {
      console.error('Upload error:', error);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, message: 'アップロードエラー: ' + error.message }));
    }
  });
}

// マルチパートデータを解析する関数
function parseMultipartData(buffer, boundary) {
  const result = {};
  const boundaryBuffer = Buffer.from(`--${boundary}`);
  
  // バウンダリの位置を検索
  let start = buffer.indexOf(boundaryBuffer);
  let end = buffer.indexOf(boundaryBuffer, start + boundaryBuffer.length);
  
  while (start !== -1 && end !== -1) {
    // パート（チャンク）を取得
    const part = buffer.slice(start + boundaryBuffer.length, end);
    
    // ヘッダーとボディを分離
    const headerEndIndex = part.indexOf(Buffer.from('\r\n\r\n'));
    const header = part.slice(0, headerEndIndex).toString();
    const body = part.slice(headerEndIndex + 4);
    
    // Content-Dispositionからフィールド名を取得
    const contentDispositionMatch = header.match(/name="([^"]+)"/);
    if (contentDispositionMatch) {
      const fieldName = contentDispositionMatch[1];
      
      // ファイルの場合
      if (header.includes('filename="')) {
        const filenameMatch = header.match(/filename="([^"]+)"/);
        const contentTypeMatch = header.match(/Content-Type: (.+)/);
        
        result.filename = filenameMatch ? filenameMatch[1] : null;
        result[fieldName] = {
          data: body,
          contentType: contentTypeMatch ? contentTypeMatch[1].trim() : 'application/octet-stream'
        };
      } else {
        // 通常のフォームフィールドの場合
        result[fieldName] = body.toString().trim();
      }
    }
    
    // 次のパートへ
    start = end;
    end = buffer.indexOf(boundaryBuffer, start + boundaryBuffer.length);
  }
  
  return result;
}

// Content-Typeから拡張子を取得
function getExtension(contentType) {
  const extensions = {
    'audio/mpeg': '.mp3',
    'audio/wav': '.wav',
    'video/mp4': '.mp4',
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'text/plain': '.txt'
  };
  
  return extensions[contentType] || '';
}

// ポートを強制的に開放するモジュールをインポート
const { killProcessOnPort } = require('./force-kill-port');

// サーバーを起動する関数
function startServer() {
  server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}/`);
    console.log(`API endpoint: ${API_ENDPOINT}`);
    console.log(`Upload directory: ${UPLOAD_DIR}`);
    
    // 起動メッセージ
    console.log('\n=== AI文字起こし＆チャットアシスタント ===');
    console.log('以下のURLにアクセスしてください:');
    console.log(`http://localhost:${PORT}/`);
    console.log('\n利用可能なページ:');
    console.log(`- ホーム: http://localhost:${PORT}/`);
    console.log(`- ファイルアップロード: http://localhost:${PORT}/upload.html`);
    console.log(`- 知識ベース: http://localhost:${PORT}/knowledge-view.html`);
    console.log(`- Bedrock設定: http://localhost:${PORT}/bedrock-settings.html`);
    console.log('\n終了するには Ctrl+C を押してください');
    console.log('=======================================\n');
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`ポート ${PORT} は既に使用されています。プロセスを強制終了します...`);
      
      // ポートを使用しているプロセスを強制終了
      if (killProcessOnPort(PORT)) {
        console.log(`ポート ${PORT} を開放しました。サーバーを再起動します...`);
        
        // 少し待ってからサーバーを再起動
        setTimeout(() => {
          startServer();
        }, 1000);
      } else {
        console.error(`ポート ${PORT} を開放できませんでした。別のポートを使用してください。`);
        process.exit(1);
      }
    } else {
      console.error('サーバー起動エラー:', err);
      process.exit(1);
    }
  });
}

// サーバーを起動
startServer();