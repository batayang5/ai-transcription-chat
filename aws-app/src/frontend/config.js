/**
 * アプリケーション設定
 */

const config = {
  // APIエンドポイント
  apiEndpoint: 'https://YOUR_API_ID.execute-api.YOUR_REGION.amazonaws.com/prod/',
  
  // Knowledge Base APIエンドポイント
  kbApiEndpoint: 'https://YOUR_KB_API_ID.execute-api.YOUR_REGION.amazonaws.com/prod/',
  
  // APIキー
  apiKey: 'YOUR_API_KEY',
  
  // Knowledge Base APIキー
  kbApiKey: 'YOUR_KB_API_KEY',
  
  // Knowledge Base ID
  knowledgeBaseId: 'YOUR_KNOWLEDGE_BASE_ID',
  
  // Data Source ID
  dataSourceId: 'YOUR_DATA_SOURCE_ID',
  
  // デフォルト設定
  defaultLanguage: 'ja-JP',
  defaultQuality: 'standard',
  defaultModel: 'anthropic.claude-3-sonnet-20240229-v1:0',
  defaultTemperature: 0.7,
  
  // ローカルストレージキー
  storageKeys: {
    settings: 'ai_assistant_settings',
    transcriptions: 'ai_assistant_transcriptions',
    chatHistory: 'ai_assistant_chat_history'
  }
};

// エクスポート
if (typeof module !== 'undefined') {
  module.exports = config;
}