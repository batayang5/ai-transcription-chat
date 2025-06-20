/**
 * 文字起こしオプション
 */
export interface TranscriptionOptions {
  /**
   * 言語コード (例: 'ja', 'en')
   */
  language?: string;
  
  /**
   * 文字起こし品質
   */
  quality?: 'low' | 'standard' | 'high';
  
  /**
   * 話者分離を行うかどうか
   */
  speakerDiarization?: boolean;
  
  /**
   * タイムスタンプを含めるかどうか
   */
  includeTimestamps?: boolean;
}

/**
 * タイムスタンプ付きテキストセグメント
 */
export interface TextSegment {
  /**
   * テキスト内容
   */
  text: string;
  
  /**
   * 開始時間（秒）
   */
  startTime: number;
  
  /**
   * 終了時間（秒）
   */
  endTime: number;
  
  /**
   * 話者ID（話者分離が有効な場合）
   */
  speakerId?: string;
  
  /**
   * 信頼度スコア（0-1）
   */
  confidence?: number;
}

/**
 * 文字起こし結果
 */
export interface TranscriptionResult {
  /**
   * 完全なテキスト
   */
  text: string;
  
  /**
   * タイムスタンプ付きセグメント
   */
  segments?: TextSegment[];
  
  /**
   * 言語コード
   */
  language: string;
  
  /**
   * 処理時間（秒）
   */
  processingTime?: number;
  
  /**
   * メタデータ
   */
  metadata?: Record<string, any>;
}