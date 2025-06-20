/**
 * Meilisearchクライアント
 * フロントエンドからMeilisearchを操作するためのモジュール
 */

// Meilisearch設定
const MEILISEARCH_HOST = 'http://localhost:7700';
let MEILISEARCH_API_KEY = '';

// ローカルストレージから設定を読み込む
try {
  MEILISEARCH_API_KEY = localStorage.getItem('meilisearch_api_key') || '';
} catch (error) {
  console.error('Failed to load Meilisearch API key from localStorage:', error);
}

// インデックス名
const DOCUMENTS_INDEX = 'documents';
const TRANSCRIPTIONS_INDEX = 'transcriptions';
const YOUTUBE_INDEX = 'youtube_videos';

/**
 * Meilisearchクライアント
 */
class MeilisearchClient {
  constructor() {
    this.host = MEILISEARCH_HOST;
    this.apiKey = MEILISEARCH_API_KEY;
  }

  /**
   * APIキーを設定
   * @param {string} apiKey APIキー
   */
  setApiKey(apiKey) {
    this.apiKey = apiKey;
    try {
      localStorage.setItem('meilisearch_api_key', apiKey);
    } catch (error) {
      console.error('Failed to save Meilisearch API key to localStorage:', error);
    }
  }

  /**
   * リクエストヘッダーを取得
   * @returns {Object} ヘッダーオブジェクト
   */
  getHeaders() {
    const headers = {
      'Content-Type': 'application/json'
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    return headers;
  }

  /**
   * APIリクエストを送信
   * @param {string} path APIパス
   * @param {Object} options リクエストオプション
   * @returns {Promise<Object>} レスポンス
   */
  async request(path, options = {}) {
    const { method = 'GET', body = null } = options;
    
    const url = `${this.host}${path}`;
    const headers = this.getHeaders();
    
    const requestOptions = {
      method,
      headers,
      body: body ? JSON.stringify(body) : null
    };
    
    try {
      const response = await fetch(url, requestOptions);
      
      if (!response.ok) {
        throw new Error(`Meilisearch API error: ${response.status} ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error(`Meilisearch request failed: ${path}`, error);
      throw error;
    }
  }

  /**
   * インデックスを作成
   * @param {string} indexName インデックス名
   * @param {Object} options オプション
   * @returns {Promise<Object>} レスポンス
   */
  async createIndex(indexName, options = {}) {
    const { primaryKey } = options;
    
    const body = {
      uid: indexName
    };
    
    if (primaryKey) {
      body.primaryKey = primaryKey;
    }
    
    return await this.request('/indexes', {
      method: 'POST',
      body
    });
  }

  /**
   * インデックスの設定を更新
   * @param {string} indexName インデックス名
   * @param {Object} settings 設定
   * @returns {Promise<Object>} レスポンス
   */
  async updateIndexSettings(indexName, settings) {
    return await this.request(`/indexes/${indexName}/settings`, {
      method: 'PATCH',
      body: settings
    });
  }

  /**
   * ドキュメントを追加
   * @param {string} indexName インデックス名
   * @param {Array|Object} documents ドキュメント
   * @returns {Promise<Object>} レスポンス
   */
  async addDocuments(indexName, documents) {
    const docs = Array.isArray(documents) ? documents : [documents];
    
    return await this.request(`/indexes/${indexName}/documents`, {
      method: 'POST',
      body: docs
    });
  }

  /**
   * 検索を実行
   * @param {string} indexName インデックス名
   * @param {string} query 検索クエリ
   * @param {Object} options 検索オプション
   * @returns {Promise<Object>} 検索結果
   */
  async search(indexName, query, options = {}) {
    const searchParams = {
      q: query,
      ...options
    };
    
    return await this.request(`/indexes/${indexName}/search`, {
      method: 'POST',
      body: searchParams
    });
  }

  /**
   * 複数のインデックスで検索
   * @param {string} query 検索クエリ
   * @param {Object} options 検索オプション
   * @returns {Promise<Object>} 検索結果
   */
  async multiSearch(query, options = {}) {
    const { indexes = [DOCUMENTS_INDEX, TRANSCRIPTIONS_INDEX, YOUTUBE_INDEX], limit = 10 } = options;
    
    const searchPromises = indexes.map(indexName => 
      this.search(indexName, query, { limit })
    );
    
    try {
      const results = await Promise.all(searchPromises);
      
      // 結果を統合
      const combinedResults = {
        query,
        hits: [],
        totalHits: 0,
        processingTimeMs: 0
      };
      
      results.forEach((result, index) => {
        const indexName = indexes[index];
        
        // ヒットにインデックス情報を追加
        const hitsWithSource = result.hits.map(hit => ({
          ...hit,
          _index: indexName
        }));
        
        combinedResults.hits = combinedResults.hits.concat(hitsWithSource);
        combinedResults.totalHits += result.estimatedTotalHits || 0;
        combinedResults.processingTimeMs += result.processingTimeMs || 0;
      });
      
      // ヒットをスコアでソート（スコアがない場合は追加）
      combinedResults.hits.forEach(hit => {
        if (!hit._matchScore) {
          hit._matchScore = 1;
        }
      });
      
      combinedResults.hits.sort((a, b) => b._matchScore - a._matchScore);
      
      // 上限を適用
      combinedResults.hits = combinedResults.hits.slice(0, limit);
      
      return combinedResults;
    } catch (error) {
      console.error('Multi-search error:', error);
      return {
        query,
        hits: [],
        totalHits: 0,
        processingTimeMs: 0,
        error: error.message
      };
    }
  }

  /**
   * ドキュメントを取得
   * @param {string} indexName インデックス名
   * @param {string} documentId ドキュメントID
   * @returns {Promise<Object>} ドキュメント
   */
  async getDocument(indexName, documentId) {
    return await this.request(`/indexes/${indexName}/documents/${documentId}`);
  }

  /**
   * ドキュメントを削除
   * @param {string} indexName インデックス名
   * @param {string} documentId ドキュメントID
   * @returns {Promise<Object>} レスポンス
   */
  async deleteDocument(indexName, documentId) {
    return await this.request(`/indexes/${indexName}/documents/${documentId}`, {
      method: 'DELETE'
    });
  }

  /**
   * インデックスの統計情報を取得
   * @param {string} indexName インデックス名
   * @returns {Promise<Object>} 統計情報
   */
  async getStats(indexName) {
    return await this.request(`/indexes/${indexName}/stats`);
  }

  /**
   * 健全性チェック
   * @returns {Promise<boolean>} 接続が成功した場合はtrue
   */
  async healthCheck() {
    try {
      const response = await this.request('/health');
      return response.status === 'available';
    } catch (error) {
      console.error('Meilisearch health check failed:', error);
      return false;
    }
  }
}

// グローバルインスタンスを作成
window.meilisearchClient = new MeilisearchClient();