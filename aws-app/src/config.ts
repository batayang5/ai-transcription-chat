import * as path from 'path';
import * as fs from 'fs';

// .envファイルを読み込む
function loadEnv() {
  const envPath = path.resolve(__dirname, '../../.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    const envVars = envContent.split('\n');
    
    for (const line of envVars) {
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.startsWith('#')) {
        const [key, value] = trimmedLine.split('=');
        if (key && value) {
          process.env[key.trim()] = value.trim();
        }
      }
    }
  }
}

// 環境変数を読み込む
loadEnv();

export const config = {
  aws: {
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
  },
  bedrock: {
    modelId: process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-sonnet-20240229-v1:0'
  },
  s3: {
    bucketName: process.env.S3_BUCKET_NAME || 'youtube-transcription-bucket'
  },
  transcribe: {
    languageCode: process.env.TRANSCRIBE_LANGUAGE_CODE || 'ja-JP'
  },
  app: {
    port: parseInt(process.env.PORT || '3005', 10),
    debug: process.env.DEBUG === 'true'
  }
};