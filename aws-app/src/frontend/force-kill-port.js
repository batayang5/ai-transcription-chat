const { execSync } = require('child_process');
const os = require('os');

/**
 * 指定されたポートを使用しているプロセスを強制終了する
 * @param {number} port 開放するポート番号
 */
function killProcessOnPort(port) {
  try {
    console.log(`ポート ${port} を使用しているプロセスを検索中...`);
    
    let pid;
    
    // OSに応じたコマンドを実行
    if (os.platform() === 'win32') {
      // Windows
      const result = execSync(`netstat -ano | findstr :${port}`).toString();
      console.log('実行中のプロセス:');
      console.log(result);
      
      // 最後の行からPIDを抽出
      const lines = result.split('\n').filter(line => line.trim() !== '');
      if (lines.length > 0) {
        const lastLine = lines[lines.length - 1];
        const parts = lastLine.trim().split(/\s+/);
        pid = parts[parts.length - 1];
        console.log(`ポート ${port} を使用しているプロセスID: ${pid}`);
      }
    } else {
      // Unix/Linux/macOS
      const result = execSync(`lsof -i :${port} -t`).toString().trim();
      console.log('実行中のプロセス:');
      console.log(result);
      pid = result.split('\n')[0];
      console.log(`ポート ${port} を使用しているプロセスID: ${pid}`);
    }
    
    if (pid) {
      // プロセスを強制終了
      if (os.platform() === 'win32') {
        execSync(`taskkill /F /PID ${pid}`);
      } else {
        execSync(`kill -9 ${pid}`);
      }
      console.log(`ポート ${port} を使用していたプロセスID ${pid} を強制終了しました`);
      return true;
    } else {
      console.log(`ポート ${port} を使用しているプロセスが見つかりませんでした`);
      return false;
    }
  } catch (error) {
    console.error(`ポート ${port} の開放に失敗しました:`, error.message);
    return false;
  }
}

// エクスポート
module.exports = { killProcessOnPort };

// コマンドラインから実行された場合
if (require.main === module) {
  const port = process.argv[2] || 3005;
  killProcessOnPort(port);
}