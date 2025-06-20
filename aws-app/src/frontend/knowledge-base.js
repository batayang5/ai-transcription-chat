/**
 * 知識ベース管理システム
 * アップロードされたファイルや文字起こし結果を蓄積し、検索可能にする
 */

class KnowledgeBase {
  constructor() {
    this.storageKey = 'ai_assistant_knowledge_base';
    this.knowledgeItems = this.loadFromStorage();
    this.indexedItems = this.buildIndex();
  }

  /**
   * ローカルストレージから知識ベースを読み込む
   * @returns {Array} 知識アイテムの配列
   */
  loadFromStorage() {
    try {
      const data = localStorage.getItem(this.storageKey);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error('Failed to load knowledge base:', error);
      return [];
    }
  }

  /**
   * 知識ベースをローカルストレージに保存
   */
  saveToStorage() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.knowledgeItems));
    } catch (error) {
      console.error('Failed to save knowledge base:', error);
    }
  }

  /**
   * 検索インデックスを構築
   * @returns {Object} 検索インデックス
   */
  buildIndex() {
    const index = {};
    
    this.knowledgeItems.forEach((item, itemIndex) => {
      // テキストを単語に分割
      const words = this.tokenize(item.content);
      
      // 各単語をインデックスに追加
      words.forEach(word => {
        if (!index[word]) {
          index[word] = [];
        }
        
        // 同じアイテムが重複して追加されないようにチェック
        if (!index[word].includes(itemIndex)) {
          index[word].push(itemIndex);
        }
      });
    });
    
    return index;
  }

  /**
   * テキストをトークン（単語）に分割
   * @param {string} text 分割するテキスト
   * @returns {Array} 単語の配列
   */
  tokenize(text) {
    if (!text) return [];
    
    // 小文字に変換し、記号を削除
    const normalized = text.toLowerCase().replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, '');
    
    // 単語に分割（日本語の場合は文字単位）
    const words = normalized.split(/\s+/);
    
    // 空の要素を削除
    return words.filter(word => word.length > 0);
  }

  /**
   * 新しい知識アイテムを追加
   * @param {Object} item 追加するアイテム
   * @returns {number} 追加されたアイテムのID
   */
  addItem(item) {
    // 必須フィールドの検証
    if (!item.title || !item.content) {
      throw new Error('Title and content are required');
    }
    
    // IDとタイムスタンプを追加
    const newItem = {
      ...item,
      id: Date.now().toString(),
      timestamp: new Date().toISOString(),
      lastAccessed: new Date().toISOString()
    };
    
    // アイテムを追加
    this.knowledgeItems.push(newItem);
    
    // インデックスを更新
    const words = this.tokenize(newItem.content);
    const itemIndex = this.knowledgeItems.length - 1;
    
    words.forEach(word => {
      if (!this.indexedItems[word]) {
        this.indexedItems[word] = [];
      }
      
      if (!this.indexedItems[word].includes(itemIndex)) {
        this.indexedItems[word].push(itemIndex);
      }
    });
    
    // ストレージに保存
    this.saveToStorage();
    
    return newItem.id;
  }

  /**
   * 知識アイテムを取得
   * @param {string} id アイテムID
   * @returns {Object|null} 知識アイテム
   */
  getItem(id) {
    const item = this.knowledgeItems.find(item => item.id === id);
    
    if (item) {
      // 最終アクセス日時を更新
      item.lastAccessed = new Date().toISOString();
      this.saveToStorage();
    }
    
    return item || null;
  }

  /**
   * 知識アイテムを更新
   * @param {string} id アイテムID
   * @param {Object} updates 更新内容
   * @returns {boolean} 更新成功の場合true
   */
  updateItem(id, updates) {
    const index = this.knowledgeItems.findIndex(item => item.id === id);
    
    if (index === -1) {
      return false;
    }
    
    // アイテムを更新
    this.knowledgeItems[index] = {
      ...this.knowledgeItems[index],
      ...updates,
      lastModified: new Date().toISOString()
    };
    
    // インデックスを再構築
    this.indexedItems = this.buildIndex();
    
    // ストレージに保存
    this.saveToStorage();
    
    return true;
  }

  /**
   * 知識アイテムを削除
   * @param {string} id アイテムID
   * @returns {boolean} 削除成功の場合true
   */
  deleteItem(id) {
    const index = this.knowledgeItems.findIndex(item => item.id === id);
    
    if (index === -1) {
      return false;
    }
    
    // アイテムを削除
    this.knowledgeItems.splice(index, 1);
    
    // インデックスを再構築
    this.indexedItems = this.buildIndex();
    
    // ストレージに保存
    this.saveToStorage();
    
    return true;
  }

  /**
   * 知識ベースを検索
   * @param {string} query 検索クエリ
   * @param {Object} options 検索オプション
   * @returns {Array} 検索結果
   */
  search(query, options = {}) {
    const queryWords = this.tokenize(query);
    const resultIndices = new Set();
    
    // クエリの各単語に一致するアイテムを検索
    queryWords.forEach(word => {
      if (this.indexedItems[word]) {
        this.indexedItems[word].forEach(index => {
          resultIndices.add(index);
        });
      }
    });
    
    // 結果を取得
    const results = Array.from(resultIndices).map(index => {
      const item = this.knowledgeItems[index];
      
      // 関連度スコアを計算
      let score = 0;
      queryWords.forEach(word => {
        const wordCount = (item.content.toLowerCase().match(new RegExp(word, 'g')) || []).length;
        score += wordCount;
      });
      
      return {
        ...item,
        score
      };
    });
    
    // スコアでソート
    results.sort((a, b) => b.score - a.score);
    
    // 最大結果数を制限
    const limit = options.limit || 10;
    return results.slice(0, limit);
  }

  /**
   * 文字起こし結果を知識ベースに追加
   * @param {Object} transcription 文字起こし結果
   * @returns {string} 追加されたアイテムのID
   */
  addTranscription(transcription) {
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
      metadata: transcription.metadata,
      segments: transcription.segments
    };
    
    // 知識ベースに追加
    return this.addItem(knowledgeItem);
  }

  /**
   * チャット会話を知識ベースに追加
   * @param {Array} messages メッセージ配列
   * @param {Object} metadata メタデータ
   * @returns {string} 追加されたアイテムのID
   */
  addChatConversation(messages, metadata = {}) {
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
      messages,
      metadata
    };
    
    // 知識ベースに追加
    return this.addItem(knowledgeItem);
  }

  /**
   * 関連する知識を取得
   * @param {string} query クエリ
   * @param {number} limit 最大結果数
   * @returns {Array} 関連知識の配列
   */
  getRelatedKnowledge(query, limit = 3) {
    return this.search(query, { limit });
  }

  /**
   * すべての知識アイテムを取得
   * @returns {Array} 知識アイテムの配列
   */
  getAllItems() {
    return [...this.knowledgeItems];
  }

  /**
   * 知識ベースの統計情報を取得
   * @returns {Object} 統計情報
   */
  getStats() {
    const types = {};
    let totalSize = 0;
    
    this.knowledgeItems.forEach(item => {
      // タイプ別カウント
      types[item.type] = (types[item.type] || 0) + 1;
      
      // サイズ計算（概算）
      const itemSize = JSON.stringify(item).length;
      totalSize += itemSize;
    });
    
    return {
      totalItems: this.knowledgeItems.length,
      types,
      totalSize,
      lastUpdated: this.knowledgeItems.length > 0 
        ? new Date(Math.max(...this.knowledgeItems.map(item => new Date(item.lastModified || item.timestamp))))
        : null
    };
  }
}

// グローバルインスタンスを作成
window.knowledgeBase = new KnowledgeBase();