const { contextBridge, ipcRenderer } = require('electron');
const fs = require('fs');
const path = require('path');
const os = require('os');

// Electronの機能をウェブページに公開
contextBridge.exposeInMainWorld('electron', {
  // ファイル操作
  readFile: (filePath) => {
    return new Promise((resolve, reject) => {
      fs.readFile(filePath, (err, data) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(data);
      });
    });
  },
  
  writeFile: (filePath, data) => {
    return new Promise((resolve, reject) => {
      fs.writeFile(filePath, data, (err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve();
      });
    });
  },
  
  // ダイアログ
  showSaveDialog: (options) => {
    return new Promise((resolve) => {
      ipcRenderer.once('save-dialog-selection', (event, filePath) => {
        resolve(filePath);
      });
      ipcRenderer.send('show-save-dialog', options);
    });
  },
  
  showErrorDialog: (message) => {
    ipcRenderer.send('show-error', message);
  },
  
  // システム情報
  getSystemInfo: () => {
    return {
      platform: os.platform(),
      arch: os.arch(),
      cpus: os.cpus(),
      totalMemory: os.totalmem(),
      freeMemory: os.freemem(),
      homeDir: os.homedir(),
      tempDir: os.tmpdir()
    };
  },
  
  // アプリケーション情報
  getAppInfo: () => {
    return {
      version: '1.0.0',
      name: 'AI文字起こし＆チャットアシスタント'
    };
  }
});

// IPC通信のイベントリスナー
window.addEventListener('DOMContentLoaded', () => {
  // 新規プロジェクト
  ipcRenderer.on('new-project', () => {
    document.dispatchEvent(new CustomEvent('electron:new-project'));
  });
  
  // ファイルを開く
  ipcRenderer.on('file-opened', (event, filePath) => {
    document.dispatchEvent(new CustomEvent('electron:file-opened', {
      detail: { filePath }
    }));
  });
  
  // 設定を開く
  ipcRenderer.on('open-settings', () => {
    document.dispatchEvent(new CustomEvent('electron:open-settings'));
  });
});