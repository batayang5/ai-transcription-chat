"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = void 0;
const client_transcribe_1 = require("@aws-sdk/client-transcribe");
const client_s3_1 = require("@aws-sdk/client-s3");

// 環境変数
const BUCKET_NAME = process.env.BUCKET_NAME || '';
const REGION = process.env.REGION || 'us-east-1';

// クライアント
const s3Client = new client_s3_1.S3Client({ region: REGION });
const transcribeClient = new client_transcribe_1.TranscribeClient({ region: REGION });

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
        
        // YouTubeから音声をダウンロード（実際の実装では、yt-dlpなどを使用）
        console.log(`Downloading audio from ${url}`);
        
        // サンプルデータ（実際の実装では、実際の音声データを使用）
        const audioData = Buffer.from('Sample audio data');
        
        // 文字起こしジョブを開始
        const jobName = `transcription-${Date.now()}`;
        const key = `audio/${jobName}.mp3`;
        
        // S3にアップロード
        await s3Client.send(new client_s3_1.PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: key,
            Body: audioData
        }));
        
        // 言語コードをマッピング
        const languageCode = mapLanguageCode(language);
        const outputKey = `transcriptions/${jobName}.json`;
        
        // Transcribeジョブを開始
        await transcribeClient.send(new client_transcribe_1.StartTranscriptionJobCommand({
            TranscriptionJobName: jobName,
            Media: {
                MediaFileUri: `s3://${BUCKET_NAME}/${key}`
            },
            LanguageCode: languageCode,
            OutputBucketName: BUCKET_NAME,
            OutputKey: outputKey,
            Settings: {
                ShowSpeakerLabels: quality === 'high',
                MaxSpeakerLabels: quality === 'high' ? 10 : undefined
            }
        }));
        
        // ジョブが完了するまで待機
        let status;
        do {
            await new Promise(resolve => setTimeout(resolve, 5000));
            const jobResult = await transcribeClient.send(new client_transcribe_1.GetTranscriptionJobCommand({
                TranscriptionJobName: jobName
            }));
            status = jobResult.TranscriptionJob?.TranscriptionJobStatus;
        } while (status === client_transcribe_1.TranscriptionJobStatus.IN_PROGRESS);
        
        if (status !== client_transcribe_1.TranscriptionJobStatus.COMPLETED) {
            throw new Error(`Transcription job failed with status: ${status}`);
        }
        
        // サンプルレスポンス（実際の実装では、S3から結果を取得）
        const result = {
            text: "これはサンプルの文字起こし結果です。実際の実装では、Transcribeの結果を使用します。",
            segments: [
                {
                    text: "これはサンプルの文字起こし結果です。",
                    startTime: 0,
                    endTime: 5
                },
                {
                    text: "実際の実装では、Transcribeの結果を使用します。",
                    startTime: 5,
                    endTime: 10
                }
            ],
            language: language,
            metadata: {
                jobName,
                audioKey: key,
                resultKey: outputKey
            }
        };
        
        return {
            statusCode: 200,
            body: JSON.stringify(result),
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            }
        };
    } catch (error) {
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
exports.handler = handler;

/**
 * 言語コードをAWS Transcribeの言語コードに変換する
 */
function mapLanguageCode(language) {
    // 主要な言語コードのマッピング
    const languageMap = {
        'ja': client_transcribe_1.LanguageCode.JA_JP,
        'ja-JP': client_transcribe_1.LanguageCode.JA_JP,
        'en': client_transcribe_1.LanguageCode.EN_US,
        'en-US': client_transcribe_1.LanguageCode.EN_US,
        'en-GB': client_transcribe_1.LanguageCode.EN_GB,
        'fr': client_transcribe_1.LanguageCode.FR_FR,
        'fr-FR': client_transcribe_1.LanguageCode.FR_FR,
        'de': client_transcribe_1.LanguageCode.DE_DE,
        'es': client_transcribe_1.LanguageCode.ES_ES,
        'it': client_transcribe_1.LanguageCode.IT_IT,
        'ko': client_transcribe_1.LanguageCode.KO_KR,
        'zh': client_transcribe_1.LanguageCode.ZH_CN,
        'zh-CN': client_transcribe_1.LanguageCode.ZH_CN,
        'zh-TW': client_transcribe_1.LanguageCode.ZH_TW
    };
    
    return languageMap[language] || client_transcribe_1.LanguageCode.JA_JP; // デフォルトは日本語
}