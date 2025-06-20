import { 
  TranscribeClient, 
  StartTranscriptionJobCommand,
  GetTranscriptionJobCommand,
  TranscriptionJobStatus,
  LanguageCode
} from '@aws-sdk/client-transcribe';
import { 
  S3Client,
  PutObjectCommand,
  GetObjectCommand
} from '@aws-sdk/client-s3';
import { downloadFromYouTube } from '../utils/youtube';
import { streamToBuffer } from '../utils/stream';

// インターフェースと型定義
interface TranscriptionOptions {
  language?: string;
  quality?: 'low' | 'standard' | 'high';
  speakerDiarization?: boolean;
  includeTimestamps?: boolean;
}

interface TextSegment {
  text: string;
  startTime: number;
  endTime: number;
  speakerId?: string;
  confidence?: number;
}

interface TranscriptionResult {
  text: string;
  segments?: TextSegment[];
  language: string;
  processingTime?: number;
  metadata?: Record<string, any>;
}

interface TranscriptionService {
  transcribe(audioData: Buffer, options: TranscriptionOptions): Promise<TranscriptionResult>;
  transcribeFromYouTube(videoUrl: string, options: TranscriptionOptions): Promise<TranscriptionResult>;
}

/**
 * 言語コードをAWS Transcribeの言語コードに変換する
 * @param language 言語コード (例: 'ja', 'en')
 * @returns AWS Transcribeの言語コード
 */
function mapLanguageCode(language: string): LanguageCode {
  // 主要な言語コードのマッピング
  const languageMap: Record<string, LanguageCode> = {
    'ja': LanguageCode.JA_JP,
    'ja-JP': LanguageCode.JA_JP,
    'en': LanguageCode.EN_US,
    'en-US': LanguageCode.EN_US,
    'en-GB': LanguageCode.EN_GB,
    'fr': LanguageCode.FR_FR,
    'fr-FR': LanguageCode.FR_FR,
    'de': LanguageCode.DE_DE,
    'es': LanguageCode.ES_ES,
    'it': LanguageCode.IT_IT,
    'ko': LanguageCode.KO_KR,
    'zh': LanguageCode.ZH_CN,
    'zh-CN': LanguageCode.ZH_CN,
    'zh-TW': LanguageCode.ZH_TW
  };
  
  return languageMap[language] || LanguageCode.JA_JP; // デフォルトは日本語
}

/**
 * Amazon Transcribeを使用した文字起こしサービス
 */
export class AWSTranscribeService implements TranscriptionService {
  private transcribeClient: TranscribeClient;
  private s3Client: S3Client;
  private bucketName: string;
  private region: string;

  /**
   * コンストラクタ
   * @param bucketName S3バケット名
   * @param region AWSリージョン
   */
  constructor(bucketName: string, region: string = 'us-east-1') {
    this.bucketName = bucketName;
    this.region = region;
    this.transcribeClient = new TranscribeClient({ region });
    this.s3Client = new S3Client({ region });
  }

  /**
   * 音声ファイルから文字起こしを行う
   * @param audioData 音声データ（バイナリ）
   * @param options 文字起こしオプション
   * @returns 文字起こし結果
   */
  async transcribe(audioData: Buffer, options: TranscriptionOptions): Promise<TranscriptionResult> {
    const jobName = `transcription-${Date.now()}`;
    const key = `audio/${jobName}.mp3`;
    
    // S3にアップロード
    await this.s3Client.send(new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: audioData
    }));
    
    // 言語コードをAWS Transcribeの形式に変換
    const languageCode = mapLanguageCode(options.language || 'ja-JP');
    const outputKey = `transcriptions/${jobName}.json`;
    
    // Transcribeジョブを開始
    await this.transcribeClient.send(new StartTranscriptionJobCommand({
      TranscriptionJobName: jobName,
      Media: {
        MediaFileUri: `s3://${this.bucketName}/${key}`
      },
      LanguageCode: languageCode,
      OutputBucketName: this.bucketName,
      OutputKey: outputKey,
      Settings: {
        ShowSpeakerLabels: options.speakerDiarization,
        MaxSpeakerLabels: options.speakerDiarization ? 10 : undefined
      }
    }));
    
    // ジョブが完了するまで待機
    let status: string | undefined;
    do {
      await new Promise(resolve => setTimeout(resolve, 5000));
      const jobResult = await this.transcribeClient.send(new GetTranscriptionJobCommand({
        TranscriptionJobName: jobName
      }));
      status = jobResult.TranscriptionJob?.TranscriptionJobStatus;
    } while (status === TranscriptionJobStatus.IN_PROGRESS);
    
    if (status !== TranscriptionJobStatus.COMPLETED) {
      throw new Error(`Transcription job failed with status: ${status}`);
    }
    
    // 結果を取得
    const response = await this.s3Client.send(new GetObjectCommand({
      Bucket: this.bucketName,
      Key: outputKey
    }));
    
    const responseBody = await streamToBuffer(response.Body);
    const transcriptionResult = JSON.parse(responseBody.toString('utf-8'));
    
    // 結果を整形
    const segments: TextSegment[] = [];
    if (transcriptionResult.results?.items) {
      let currentSegment: TextSegment = {
        text: '',
        startTime: 0,
        endTime: 0
      };
      
      for (const item of transcriptionResult.results.items) {
        if (item.type === 'pronunciation') {
          if (currentSegment.text === '') {
            currentSegment.startTime = parseFloat(item.start_time);
          }
          currentSegment.text += item.alternatives[0].content + ' ';
          currentSegment.endTime = parseFloat(item.end_time);
        } else if (item.type === 'punctuation') {
          currentSegment.text = currentSegment.text.trim() + item.alternatives[0].content;
          segments.push({ ...currentSegment });
          currentSegment = {
            text: '',
            startTime: 0,
            endTime: 0
          };
        }
      }
      
      if (currentSegment.text !== '') {
        segments.push(currentSegment);
      }
    }
    
    return {
      text: transcriptionResult.results?.transcripts[0]?.transcript || '',
      segments,
      language: options.language || 'ja-JP',
      processingTime: 0, // 実際の処理時間は計算が必要
      metadata: {
        jobName,
        audioKey: key,
        resultKey: outputKey
      }
    };
  }

  /**
   * YouTubeビデオから文字起こしを行う
   * @param videoUrl YouTubeビデオURL
   * @param options 文字起こしオプション
   * @returns 文字起こし結果
   */
  async transcribeFromYouTube(videoUrl: string, options: TranscriptionOptions): Promise<TranscriptionResult> {
    // YouTubeから音声をダウンロード
    const audioData = await downloadFromYouTube(videoUrl);
    
    // 文字起こしを実行
    return this.transcribe(audioData, options);
  }
}

// エクスポート
export { TranscriptionOptions, TranscriptionResult, TextSegment, TranscriptionService };