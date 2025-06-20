const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const url = require('url');
const { spawn } = require('child_process');

// アプリケーションのバージョン
const APP_VERSION = '1.0.0';

// メインウィンドウの参照を保持
let mainWindow;

// バックエンドサーバーの参照を保持
let serverProcess;
let serverPort = 3000;

// アプリケーションの準備ができたら実行
app.whenReady().then(() => {
  // バックエンドサーバーを起動
  startBackendServer();
  
  // メインウィンドウを作成
  createWindow();
  
  // macOSでは、すべてのウィンドウが閉じられたときに再度ウィンドウを作成
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
  
  // メニューを作成
  createMenu();
});

// すべてのウィンドウが閉じられたらアプリケーションを終了
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// アプリケーションが終了する前にバックエンドサーバーを停止
app.on('before-quit', () => {
  stopBackendServer();
});

// バックエンドサーバーを起動
function startBackendServer() {
  // サーバースクリプトのパス
  const serverPath = path.join(__dirname, '../server.js');
  
  // 環境変数を設定
  const env = {
    ...process.env,
    PORT: serverPort.toString(),
    UPLOAD_DIR: path.join(app.getPath('userData'), 'uploads'),
    MEILISEARCH_HOST: 'http://localhost:7700',
    NODE_ENV: 'production'
  };
  
  // サーバープロセスを起動
  serverProcess = spawn('node', [serverPath], {
    env,
    stdio: 'pipe'
  });
  
  // 標準出力を処理
  serverProcess.stdout.on('data', (data) => {
    console.log(`Server: ${data}`);
  });
  
  // 標準エラー出力を処理
  serverProcess.stderr.on('data', (data) => {
    console.error(`Server error: ${data}`);
  });
  
  // プロセスが終了したときの処理
  serverProcess.on('close', (code) => {
    console.log(`Server process exited with code ${code}`);
    serverProcess = null;
  });
  
  console.log(`Backend server started on port ${serverPort}`);
}

// バックエンドサーバーを停止
function stopBackendServer() {
  if (serverProcess) {
    // プロセスを終了
    if (process.platform === 'win32') {
      // Windowsの場合はtaskkillを使用
      spawn('taskkill', ['/pid', serverProcess.pid, '/f', '/t']);
    } else {
      // Unix系の場合はkillを使用
      serverProcess.kill();
    }
    
    serverProcess = null;
    console.log('Backend server stopped');
  }
}

// メインウィンドウを作成
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'assets/icon.png')
  });
  
  // HTMLファイルを読み込む
  const startUrl = url.format({
    pathname: 'localhost',
    port: serverPort,
    protocol: 'http:',
    slashes: true
  });
  
  // サーバーが起動するまで少し待つ
  setTimeout(() => {
    mainWindow.loadURL(startUrl);
    
    // 開発ツールを開く（開発時のみ）
    // mainWindow.webContents.openDevTools();
  }, 1000);
  
  // ウィンドウが閉じられたときの処理
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// アプリケーションメニューを作成
function createMenu() {
  const template = [
    {
      label: 'ファイル',
      submenu: [
        {
          label: '新規プロジェクト',
          accelerator: 'CmdOrCtrl+N',
          click: () => {
            mainWindow.webContents.send('new-project');
          }
        },
        {
          label: 'ファイルを開く',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const { canceled, filePaths } = await dialog.showOpenDialog({
              properties: ['openFile'],
              filters: [
                { name: '音声ファイル', extensions: ['mp3', 'wav', 'ogg', 'm4a'] },
                { name: '動画ファイル', extensions: ['mp4', 'webm', 'mov'] },
                { name: 'テキストファイル', extensions: ['txt', 'pdf', 'doc', 'docx'] },
                { name: 'すべてのファイル', extensions: ['*'] }
              ]
            });
            
            if (!canceled && filePaths.length > 0) {
              mainWindow.webContents.send('file-opened', filePaths[0]);
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Meilisearch管理',
          submenu: [
            {
              label: 'インデックス初期化',
              click: () => {
                mainWindow.webContents.send('initialize-meilisearch');
              }
            },
            {
              label: 'インデックス確認',
              click: () => {
                mainWindow.webContents.send('check-meilisearch');
              }
            }
          ]
        },
        { type: 'separator' },
        {
          label: '設定',
          accelerator: 'CmdOrCtrl+,',
          click: () => {
            mainWindow.webContents.send('open-settings');
          }
        },
        { type: 'separator' },
        {
          label: '終了',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: '編集',
      submenu: [
        { role: 'undo', label: '元に戻す' },
        { role: 'redo', label: 'やり直す' },
        { type: 'separator' },
        { role: 'cut', label: '切り取り' },
        { role: 'copy', label: 'コピー' },
        { role: 'paste', label: '貼り付け' },
        { role: 'delete', label: '削除' },
        { type: 'separator' },
        { role: 'selectAll', label: 'すべて選択' }
      ]
    },
    {
      label: '表示',
      submenu: [
        { role: 'reload', label: '再読み込み' },
        { role: 'forceReload', label: '強制再読み込み' },
        { role: 'toggleDevTools', label: '開発者ツール' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'ズームをリセット' },
        { role: 'zoomIn', label: '拡大' },
        { role: 'zoomOut', label: '縮小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全画面表示' }
      ]
    },
    {
      label: 'ヘルプ',
      submenu: [
        {
          label: 'ドキュメント',
          click: async () => {
            const { shell } = require('electron');
            await shell.openExternal('https://example.com/docs');
          }
        },
        {
          label: 'バージョン情報',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              title: 'バージョン情報',
              message: `AI文字起こし＆チャットアシスタント`,
              detail: `バージョン: ${APP_VERSION}\n© 2025 Your Company`,
              buttons: ['OK']
            });
          }
        }
      ]
    }
  ];
  
  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// IPC通信の設定
ipcMain.on('show-save-dialog', async (event, options) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, options);
  if (!canceled && filePath) {
    event.reply('save-dialog-selection', filePath);
  }
});

ipcMain.on('show-error', (event, message) => {
  dialog.showErrorBox('エラー', message);
});

// Meilisearchの起動確認
ipcMain.on('check-meilisearch', async (event) => {
  try {
    const response = await fetch('http://localhost:7700/health');
    const data = await response.json();
    
    if (data.status === 'available') {
      event.reply('meilisearch-status', { available: true });
    } else {
      event.reply('meilisearch-status', { available: false, error: 'Meilisearch is not available' });
    }
  } catch (error) {
    event.reply('meilisearch-status', { available: false, error: error.message });
  }
});

// アプリケーションのアップデートチェック（実際の実装は省略）
function checkForUpdates() {
  // アップデートチェックのロジックをここに実装
}

// アプリケーションの起動時にアップデートをチェック
app.on('ready', () => {
  setTimeout(checkForUpdates, 3000);
});