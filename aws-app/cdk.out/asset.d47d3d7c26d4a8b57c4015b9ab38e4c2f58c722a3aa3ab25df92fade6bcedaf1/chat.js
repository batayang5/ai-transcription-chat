"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = void 0;
const client_bedrock_runtime_1 = require("@aws-sdk/client-bedrock-runtime");
const client_s3_1 = require("@aws-sdk/client-s3");

// 環境変数
const BUCKET_NAME = process.env.BUCKET_NAME || '';
const REGION = process.env.REGION || 'us-east-1';
const MODEL_ID = process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-sonnet-20240229-v1:0';

// クライアント
const s3Client = new client_s3_1.S3Client({ region: REGION });
const bedrockClient = new client_bedrock_runtime_1.BedrockRuntimeClient({ region: REGION });

// チャットの役割
var ChatRole;
(function (ChatRole) {
    ChatRole["USER"] = "user";
    ChatRole["ASSISTANT"] = "assistant";
    ChatRole["SYSTEM"] = "system";
})(ChatRole || (ChatRole = {}));

/**
 * ストリームをバッファに変換する
 */
async function streamToBuffer(stream) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        stream.on('data', (chunk) => {
            chunks.push(chunk);
        });
        stream.on('end', () => {
            resolve(Buffer.concat(chunks));
        });
        stream.on('error', (err) => {
            reject(err);
        });
    });
}

/**
 * Lambda関数ハンドラー
 */
async function handler(event) {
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
        const chatMessages = [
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
                const response = await s3Client.send(new client_s3_1.GetObjectCommand({
                    Bucket: BUCKET_NAME,
                    Key: transcriptionKey
                }));
                
                const responseBody = await streamToBuffer(response.Body);
                const transcriptionResult = JSON.parse(responseBody.toString('utf-8'));
                
                if (transcriptionResult.results?.transcripts) {
                    contextArray.push(transcriptionResult.results.transcripts[0].transcript);
                }
            } catch (error) {
                console.warn(`Failed to get transcription: ${error.message}`);
            }
        }
        
        // コンテキストを含むシステムプロンプトを作成
        const contextText = contextArray.join('\n\n');
        const systemPrompt = '以下の文字起こしに基づいて質問に答えてください。わからない場合は正直にわからないと答えてください。';
        const enhancedSystemPrompt = `${systemPrompt}\n\n以下は関連する情報です。この情報を参考にして質問に答えてください。\n\n${contextText}`;
        
        // Claude用のリクエスト形式
        const requestBody = {
            anthropic_version: "bedrock-2023-05-31",
            max_tokens: 1000,
            temperature: 0.7,
            messages: chatMessages.map(msg => ({
                role: msg.role.toLowerCase(),
                content: msg.content
            })),
            system: enhancedSystemPrompt
        };
        
        // モデルを呼び出す
        const command = new client_bedrock_runtime_1.InvokeModelCommand({
            modelId: MODEL_ID,
            body: JSON.stringify(requestBody)
        });
        
        const response = await bedrockClient.send(command);
        const responseBody = JSON.parse(new TextDecoder().decode(response.body));
        
        // レスポンスを解析
        const content = responseBody.content[0].text;
        const usage = {
            promptTokens: responseBody.usage?.input_tokens || 0,
            completionTokens: responseBody.usage?.output_tokens || 0,
            totalTokens: (responseBody.usage?.input_tokens || 0) + (responseBody.usage?.output_tokens || 0)
        };
        
        const chatResponse = {
            message: {
                role: ChatRole.ASSISTANT,
                content,
                timestamp: new Date()
            },
            usage,
            metadata: {
                model: MODEL_ID,
                region: REGION
            }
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
exports.handler = handler;