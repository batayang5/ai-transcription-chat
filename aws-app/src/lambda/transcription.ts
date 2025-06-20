import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { AWSTranscribeService } from '../transcribe/service';
import { downloadFromYouTube } from '../utils/youtube';

// 環境変数
const BUCKET_NAME = process.env.BUCKET_NAME || '';
const REGION = process.env.REGION || 'us-east-1';

// クライアント
const s3Client = new S3Client({ region: REGION });
const transcribeService = new AWSTranscribeService(BUCKET_NAME, REGION);

/**
 * Lambda関数ハンドラー
 * @param event APIGatewayイベント
 * @returns APIGatewayレスポンス
 */
export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // リクエストボディを解析
    const body = JSON.parse(event.body || '{}');
    const { url, language = 'ja-JP', quality = 'standard' } = body;
    
    if (!url) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'URL is required' }),
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      };
    }
    
    // YouTubeから音声をダウンロード
    console.log(`Downloading audio from ${url}`);
    const audioData = await downloadFromYouTube(url);
    
    // 文字起こしオプション
    const options = {
      language,
      quality,
      speakerDiarization: quality === 'high',
      includeTimestamps: true
    };
    
    // 文字起こしを実行
    console.log('Starting transcription');
    const result = await transcribeService.transcribe(audioData, options);
    
    return {
      statusCode: 200,
      body: JSON.stringify(result),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  } catch (error: any) {
    console.error('Error:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Transcription failed: ${error.message}` }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
}