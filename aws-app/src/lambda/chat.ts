import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { AWSBedrockChatService, ChatMessage, ChatRole } from '../bedrock/service';
import { streamToBuffer } from '../utils/stream';

// 環境変数
const BUCKET_NAME = process.env.BUCKET_NAME || '';
const REGION = process.env.REGION || 'us-east-1';

// クライアント
const s3Client = new S3Client({ region: REGION });
const chatService = new AWSBedrockChatService(REGION);

/**
 * Lambda関数ハンドラー
 * @param event APIGatewayイベント
 * @returns APIGatewayレスポンス
 */
export async function handler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // リクエストボディを解析
    const body = JSON.parse(event.body || '{}');
    const { message, transcriptionKey, messages = [], context = [] } = body;
    
    if (!message) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Message is required' }),
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      };
    }
    
    // メッセージ履歴を構築
    const chatMessages: ChatMessage[] = [
      ...messages,
      {
        role: ChatRole.USER,
        content: message,
        timestamp: new Date()
      }
    ];
    
    // コンテキストを取得
    let contextArray = [...context];
    
    // 文字起こし結果をコンテキストに追加
    if (transcriptionKey) {
      try {
        const response = await s3Client.send(new GetObjectCommand({
          Bucket: BUCKET_NAME,
          Key: transcriptionKey
        }));
        
        const responseBody = await streamToBuffer(response.Body);
        const transcriptionResult = JSON.parse(responseBody.toString('utf-8'));
        
        if (transcriptionResult.results?.transcripts) {
          contextArray.push(transcriptionResult.results.transcripts[0].transcript);
        }
      } catch (error: any) {
        console.warn(`Failed to get transcription: ${error.message}`);
      }
    }
    
    // チャット応答を生成
    const chatResponse = await chatService.chatWithContext(chatMessages, contextArray, {
      temperature: 0.7,
      maxTokens: 1000,
      systemPrompt: '以下の文字起こしに基づいて質問に答えてください。わからない場合は正直にわからないと答えてください。'
    });
    
    return {
      statusCode: 200,
      body: JSON.stringify(chatResponse),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  } catch (error: any) {
    console.error('Error:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Chat failed: ${error.message}` }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
}