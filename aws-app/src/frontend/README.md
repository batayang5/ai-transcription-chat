# AI文字起こし＆チャットアシスタント

YouTubeビデオや音声ファイルから文字起こしを行い、その内容についてAIチャットで質問できるアプリケーションです。Amazon Bedrock Knowledge Baseを活用した高度な知識管理機能を搭載しています。

## デプロイ完了

AWS CDKを使用して以下のスタックがデプロイされました：

- **YouTubeTranscriptionStorage** - S3バケットなどのストレージリソース
- **YouTubeTranscription** - 文字起こしとチャット用のLambda関数
- **YouTubeTranscriptionApi** - API Gateway設定
- **YouTubeTranscriptionKnowledgeBase** - Bedrock Knowledge Base関連のリソース
- **YouTubeTranscriptionKnowledgeBaseApi** - Knowledge Base用のAPI Gateway設定

## 設定方法

1. AWSコンソールからデプロイされたリソースの情報を取得します：
   - API Gateway コンソールから各APIのエンドポイントURLとAPIキー
   - Bedrock コンソールからKnowledge Base IDとData Source ID

2. `config.js` ファイルを編集して、取得した情報を設定します：
   ```javascript
   const config = {
     apiEndpoint: 'https://YOUR_API_ID.execute-api.YOUR_REGION.amazonaws.com/prod/',
     kbApiEndpoint: 'https://YOUR_KB_API_ID.execute-api.YOUR_REGION.amazonaws.com/prod/',
     apiKey: 'YOUR_API_KEY',
     kbApiKey: 'YOUR_KB_API_KEY',
     knowledgeBaseId: 'YOUR_KNOWLEDGE_BASE_ID',
     dataSourceId: 'YOUR_DATA_SOURCE_ID',
     // その他の設定...
   };
   ```

3. アプリケーションを起動します：
   ```bash
   cd D:\0AWS6\aws-app\src\frontend
   node simple-server.js
   ```

4. ブラウザで http://localhost:3000/ にアクセスします。

## 機能

- **文字起こし機能**
  - YouTubeビデオからの文字起こし
  - 音声/動画ファイルからの文字起こし
  - 複数のYouTube URLリストからの一括文字起こし

- **チャット機能**
  - 文字起こし内容に基づく質問応答
  - Claude 3 AIモデルによる高精度な回答

- **知識ベース機能**
  - Amazon Bedrock Knowledge Baseを活用した高度な検索
  - 文字起こし結果やチャット会話の自動保存
  - アップロードしたファイルの知識ベース化

## 注意事項

- このアプリケーションはAWSのサービスを使用しており、使用量に応じて料金が発生します。
- APIキーなどの認証情報は安全に管理してください。
- 大量のデータを処理する場合は、コスト管理に注意してください。