/**
 * Amazon Bedrock Knowledge Base を使用した知識ベース管理システム
 */

// 設定
const config = {
  apiEndpoint: 'https://nw952grof5.execute-api.us-east-1.amazonaws.com/prod/',
  apiKey: '', // APIキーは設定画面で設定
  maxResults: 5,
  modelId: 'anthropic.claude-3-sonnet-20240229-v1:0'
};

class BedrockKnowledgeBase {
  constructor() {
    this.apiKey = localStorage.getItem('bedrock_kb_api_key') || config.apiKey;
    this.apiEndpoint = localStorage.getItem('bedrock_kb_api_endpoint') || config.apiEndpoint;
    this.modelId = localStorage.getItem('bedrock_kb_model_id') || config.modelId;
    this.maxResults = parseInt(localStorage.getItem('bedrock_kb_max_results') || config.maxResults);
  }

  /**
   * 設定を更新
   * @param {Object} settings 設定オブジェクト
   */
  updateSettings(settings) {
    if (settings.apiKey) {
      this.apiKey = settings.apiKey;
      localStorage.setItem('bedrock_kb_api_key', settings.apiKey);
    }
    
    if (settings.apiEndpoint) {
      this.apiEndpoint = settings.apiEndpoint;
      localStorage.setItem('bedrock_kb_api_endpoint', settings.apiEndpoint);
    }
    
    if (settings.modelId) {
      this.modelId = settings.modelId;
      localStorage.setItem('bedrock_kb_model_id', settings.modelId);
    }
    
    if (settings.maxResults) {
      this.maxResults = settings.maxResults;
      localStorage.setItem('bedrock_kb_max_results', settings.maxResults);
    }
  }

  /**
   * APIリクエストを送信
   * @param {string} path APIパス
   * @param {Object} data リクエストデータ
   * @returns {Promise<Object>} レスポンス
   */
  async sendRequest(path, data) {
    try {
      const response = await fetch(`${this.apiEndpoint}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey
        },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error(`Request to ${path} failed:`, error);
      throw error;
    }
  }

  /**
   * 知識ベースにドキュメントを追加
   * @param {Object} item 追加するアイテム
   * @returns {Promise<Object>} 追加結果
   */
  async addItem(item) {
    try {
      // APIリクエストデータを作成
      const requestData = {
        title: item.title,
        content: item.content,
        metadata: {
          type: item.type || 'document',
          language: item.language || 'ja-JP',
          ...(item.metadata || {})
        }
      };
      
      // APIリクエストを送信
      const response = await this.sendRequest('knowledge/document', requestData);
      
      // レスポンスからIDを取得
      const id = response.s3Key || Date.now().toString();
      
      return {
        success: true,
        id,
        message: 'Item added to knowledge base'
      };
    } catch (error) {
      console.error('Failed to add item to knowledge base:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * 文字起こし結果を知識ベースに追加
   * @param {Object} transcription 文字起こし結果
   * @returns {Promise<Object>} 追加結果
   */
  async addTranscription(transcription) {
    try {
      // タイトルを生成（URLまたはファイル名から）
      let title = 'Unknown';
      
      if (transcription.metadata) {
        if (transcription.metadata.url) {
          // YouTubeのURLからタイトルを抽出
          const urlObj = new URL(transcription.metadata.url);
          const videoId = urlObj.searchParams.get('v');
          title = videoId ? `YouTube Video (${videoId})` : transcription.metadata.url;
        } else if (transcription.metadata.fileName) {
          title = transcription.metadata.fileName;
        }
      }
      
      // 知識アイテムを作成
      const knowledgeItem = {
        title,
        content: transcription.text,
        type: 'transcription',
        language: transcription.language,
        metadata: transcription.metadata
      };
      
      // 知識ベースに追加
      return await this.addItem(knowledgeItem);
    } catch (error) {
      console.error('Failed to add transcription to knowledge base:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * チャット会話を知識ベースに追加
   * @param {Array} messages メッセージ配列
   * @param {Object} metadata メタデータ
   * @returns {Promise<Object>} 追加結果
   */
  async addChatConversation(messages, metadata = {}) {
    try {
      // 会話内容を結合
      const content = messages.map(msg => `${msg.role}: ${msg.content}`).join('\n\n');
      
      // タイトルを生成（最初のユーザーメッセージから）
      const firstUserMessage = messages.find(msg => msg.role === 'user');
      const title = firstUserMessage 
        ? `Chat: ${firstUserMessage.content.substring(0, 30)}${firstUserMessage.content.length > 30 ? '...' : ''}`
        : 'Chat Conversation';
      
      // 知識アイテムを作成
      const knowledgeItem = {
        title,
        content,
        type: 'chat',
        metadata: {
          timestamp: new Date().toISOString(),
          messageCount: messages.length,
          ...metadata
        }
      };
      
      // 知識ベースに追加
      return await this.addItem(knowledgeItem);
    } catch (error) {
      console.error('Failed to add chat conversation to knowledge base:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * 知識ベースから情報を検索
   * @param {string} query 検索クエリ
   * @param {Object} options 検索オプション
   * @returns {Promise<Array>} 検索結果
   */
  async search(query, options = {}) {
    try {
      // APIリクエストデータを作成
      const requestData = {
        query,
        maxResults: options.limit || this.maxResults
      };
      
      // APIリクエストを送信
      const response = await this.sendRequest('knowledge/retrieve', requestData);
      
      // 検索結果を整形
      const results = response.results || [];
      
      return results.map(result => ({
        id: result.location?.s3Location?.key || Date.now().toString(),
        title: result.metadata?.title || 'Unknown',
        content: result.content || '',
        score: result.score || 0,
        metadata: result.metadata || {}
      }));
    } catch (error) {
      console.error('Search failed:', error);
      return [];
    }
  }

  /**
   * 関連する知識を取得
   * @param {string} query クエリ
   * @param {number} limit 最大結果数
   * @returns {Promise<Array>} 関連知識の配列
   */
  async getRelatedKnowledge(query, limit = 3) {
    return await this.search(query, { limit });
  }

  /**
   * チャットメッセージを送信
   * @param {string} message メッセージ
   * @param {Array} messages 過去のメッセージ
   * @returns {Promise<Object>} チャット応答
   */
  async chat(message, messages = []) {
    try {
      // APIリクエストデータを作成
      const requestData = {
        query: message,
        modelId: this.modelId,
        maxResults: this.maxResults
      };
      
      // APIリクエストを送信
      const response = await this.sendRequest('kb-chat', requestData);
      
      return response;
    } catch (error) {
      console.error('Chat failed:', error);
      throw error;
    }
  }

  /**
   * 取り込みジョブを開始
   * @returns {Promise<Object>} ジョブ情報
   */
  async startIngestionJob() {
    try {
      // APIリクエストを送信
      const response = await this.sendRequest('knowledge/ingestion/start', {});
      
      return response;
    } catch (error) {
      console.error('Failed to start ingestion job:', error);
      throw error;
    }
  }

  /**
   * 取り込みジョブのステータスを取得
   * @param {string} ingestionJobId 取り込みジョブID
   * @returns {Promise<Object>} ジョブステータス
   */
  async getIngestionJobStatus(ingestionJobId) {
    try {
      // APIリクエストデータを作成
      const requestData = {
        ingestionJobId
      };
      
      // APIリクエストを送信
      const response = await this.sendRequest('knowledge/ingestion/status', requestData);
      
      return response;
    } catch (error) {
      console.error('Failed to get ingestion job status:', error);
      throw error;
    }
  }
}

// グローバルインスタンスを作成
window.knowledgeBase = new BedrockKnowledgeBase();