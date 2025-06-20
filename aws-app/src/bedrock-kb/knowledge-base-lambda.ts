import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import BedrockKnowledgeBaseService from './knowledge-base-service';

// 環境変数
const BUCKET_NAME = process.env.BUCKET_NAME || 'bedrock-app-files-bucket';
const REGION = process.env.REGION || 'us-east-1';
const KNOWLEDGE_BASE_ID = process.env.KNOWLEDGE_BASE_ID || '';
const DATA_SOURCE_ID = process.env.DATA_SOURCE_ID || '';

// Bedrock Knowledge Base サービス
const kbService = new BedrockKnowledgeBaseService(BUCKET_NAME, REGION, KNOWLEDGE_BASE_ID);

/**
 * 知識ベースにドキュメントを追加するハンドラー
 */
export async function addDocumentHandler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // リクエストボディを解析
    const body = JSON.parse(event.body || '{}');
    const { content, title, metadata = {} } = body;
    
    if (!content || !title) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Content and title are required' }),
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      };
    }
    
    // ファイル名を生成
    const fileName = `${title.replace(/[^a-zA-Z0-9]/g, '_')}.txt`;
    
    // ドキュメントを追加
    const s3Key = await kbService.addDocument(content, fileName, metadata);
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        s3Key,
        message: 'Document added to knowledge base'
      }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
    
  } catch (error) {
    console.error('Error adding document:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Failed to add document: ${error.message}` }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
}

/**
 * 知識ベースから情報を検索するハンドラー
 */
export async function retrieveHandler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // リクエストボディを解析
    const body = JSON.parse(event.body || '{}');
    const { query, maxResults = 5 } = body;
    
    if (!query) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Query is required' }),
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      };
    }
    
    // 知識ベースから情報を検索
    const results = await kbService.retrieveFromKnowledgeBase(query, maxResults);
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        results
      }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
    
  } catch (error) {
    console.error('Error retrieving from knowledge base:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Failed to retrieve from knowledge base: ${error.message}` }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
}

/**
 * 知識ベースから情報を検索し、生成AIで回答を生成するハンドラー
 */
export async function retrieveAndGenerateHandler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // リクエストボディを解析
    const body = JSON.parse(event.body || '{}');
    const { query, modelId = 'anthropic.claude-3-sonnet-20240229-v1:0', maxResults = 5 } = body;
    
    if (!query) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Query is required' }),
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      };
    }
    
    // 知識ベースから情報を検索し、生成AIで回答を生成
    const response = await kbService.retrieveAndGenerate(query, modelId, maxResults);
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        response
      }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
    
  } catch (error) {
    console.error('Error retrieving and generating:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Failed to retrieve and generate: ${error.message}` }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
}

/**
 * 取り込みジョブを開始するハンドラー
 */
export async function startIngestionJobHandler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // 取り込みジョブを開始
    const ingestionJobId = await kbService.startIngestionJob();
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        ingestionJobId,
        message: 'Ingestion job started'
      }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
    
  } catch (error) {
    console.error('Error starting ingestion job:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Failed to start ingestion job: ${error.message}` }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
}

/**
 * 取り込みジョブのステータスを取得するハンドラー
 */
export async function getIngestionJobStatusHandler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // リクエストボディを解析
    const body = JSON.parse(event.body || '{}');
    const { ingestionJobId } = body;
    
    if (!ingestionJobId) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Ingestion job ID is required' }),
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      };
    }
    
    // 取り込みジョブのステータスを取得
    const status = await kbService.getIngestionJobStatus(ingestionJobId);
    
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        status
      }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
    
  } catch (error) {
    console.error('Error getting ingestion job status:', error);
    
    return {
      statusCode: 500,
      body: JSON.stringify({ error: `Failed to get ingestion job status: ${error.message}` }),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
  }
}

/**
 * チャットハンドラー（知識ベースを使用）
 */
export async function chatHandler(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  try {
    // リクエストボディを解析
    const body = JSON.parse(event.body || '{}');
    const { message, messages = [], modelId = 'anthropic.claude-3-sonnet-20240229-v1:0' } = body;
    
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
    
    // 知識ベースから情報を検索し、生成AIで回答を生成
    const response = await kbService.retrieveAndGenerate(message, modelId);
    
    // レスポンスを整形
    const chatResponse = {
      message: {
        role: 'assistant',
        content: response.text || '',
        timestamp: new Date().toISOString()
      },
      usage: {
        promptTokens: 0, // Bedrockでは現在利用できない
        completionTokens: 0, // Bedrockでは現在利用できない
        totalTokens: 0 // Bedrockでは現在利用できない
      },
      metadata: {
        model: modelId,
        region: REGION,
        knowledgeBaseId: KNOWLEDGE_BASE_ID
      },
      citations: response.citations || []
    };
    
    return {
      statusCode: 200,
      body: JSON.stringify(chatResponse),
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      }
    };
    
  } catch (error) {
    console.error('Chat error:', error);
    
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