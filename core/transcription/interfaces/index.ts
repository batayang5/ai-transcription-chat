import { TranscriptionOptions, TranscriptionResult } from '../types';

/**
 * 文字起こしサービスのインターフェース
 */
export interface TranscriptionService {
  /**
   * 音声ファイルから文字起こしを行う
   * @param audioData 音声データ（バイナリ）
   * @param options 文字起こしオプション
   * @returns 文字起こし結果
   */
  transcribe(audioData: Buffer, options: TranscriptionOptions): Promise<TranscriptionResult>;
  
  /**
   * YouTubeビデオから文字起こしを行う
   * @param videoUrl YouTubeビデオURL
   * @param options 文字起こしオプション
   * @returns 文字起こし結果
   */
  transcribeFromYouTube(videoUrl: string, options: TranscriptionOptions): Promise<TranscriptionResult>;
}