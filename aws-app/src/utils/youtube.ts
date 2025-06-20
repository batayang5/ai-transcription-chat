import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

/**
 * YouTubeから音声をダウンロードする
 * @param url YouTubeのURL
 * @returns 音声データ（バイナリ）
 */
export async function downloadFromYouTube(url: string): Promise<Buffer> {
  // 一時ファイルのパスを生成
  const tempDir = os.tmpdir();
  const tempFile = path.join(tempDir, `youtube-${Date.now()}.mp3`);
  
  return new Promise<Buffer>((resolve, reject) => {
    // yt-dlpコマンドを実行
    const process = spawn('yt-dlp', [
      '--extract-audio',
      '--audio-format', 'mp3',
      '--output', tempFile,
      url
    ]);
    
    let errorOutput = '';
    
    process.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });
    
    process.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`Failed to download YouTube video: ${errorOutput}`));
        return;
      }
      
      // ファイルを読み込む
      fs.readFile(tempFile, (err, data) => {
        if (err) {
          reject(err);
          return;
        }
        
        // 一時ファイルを削除
        fs.unlink(tempFile, () => {
          // エラーは無視
        });
        
        resolve(data);
      });
    });
  });
}