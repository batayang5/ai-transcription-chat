/**
 * 知識ベースとAWS APIを連携するためのモジュール
 */

// 設定
const config = {
  apiEndpoint: 'https://nw952grof5.execute-api.us-east-1.amazonaws.com/prod/',
  s3BucketName: 'bedrock-app-files-bucket'
};

/**
 * 知識ベースをAWSに同期する
 * @param {Array} items 同期する知識アイテム
 * @returns {Promise<Object>} 同期結果
 */
async function syncKnowledgeToAWS(items = null) {
  try {
    // 同期するアイテムが指定されていない場合は全アイテムを取得
    if (!items && typeof window.knowledgeBase !== 'undefined') {
      items = window.knowledgeBase.getAllItems();
    }
    
    if (!items || items.length === 0) {
      return { success: true, message: 'No items to sync', syncedCount: 0 };
    }
    
    // 実際のAWS連携（実装時にコメントアウトを解除）
    /*
    const response = await fetch(`${config.apiEndpoint}knowledge/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ items })
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    return await response.json();
    */
    
    // モック実装（実際のAWS連携が実装されるまで）
    console.log(`Syncing ${items.length} knowledge items to AWS (mock)`);
    return {
      success: true,
      message: `Successfully synced ${items.length} items (mock)`,
      syncedCount: items.length
    };
  } catch (error) {
    console.error('Knowledge sync error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * AWSから知識ベースを同期する
 * @returns {Promise<Array>} 同期された知識アイテム
 */
async function syncKnowledgeFromAWS() {
  try {
    // 実際のAWS連携（実装時にコメントアウトを解除）
    /*
    const response = await fetch(`${config.apiEndpoint}knowledge`, {
      method: 'GET'
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const items = await response.json();
    
    // 知識ベースに追加
    if (typeof window.knowledgeBase !== 'undefined') {
      // 既存のアイテムをクリア
      localStorage.removeItem('ai_assistant_knowledge_base');
      window.knowledgeBase = new KnowledgeBase();
      
      // 新しいアイテムを追加
      items.forEach(item => {
        try {
          window.knowledgeBase.addItem(item);
        } catch (error) {
          console.error('Failed to add item:', error);
        }
      });
    }
    
    return items;
    */
    
    // モック実装（実際のAWS連携が実装されるまで）
    console.log('Syncing knowledge from AWS (mock)');
    return [];
  } catch (error) {
    console.error('Knowledge sync error:', error);
    return [];
  }
}

/**
 * 文字起こし結果を知識ベースに追加し、AWSに同期する
 * @param {Object} transcription 文字起こし結果
 * @returns {Promise<Object>} 追加結果
 */
async function addTranscriptionToKnowledge(transcription) {
  try {
    if (typeof window.knowledgeBase === 'undefined') {
      throw new Error('Knowledge base is not available');
    }
    
    // 知識ベースに追加
    const id = window.knowledgeBase.addTranscription(transcription);
    
    // AWSに同期（オプション）
    // await syncKnowledgeToAWS([window.knowledgeBase.getItem(id)]);
    
    return {
      success: true,
      id,
      message: 'Transcription added to knowledge base'
    };
  } catch (error) {
    console.error('Failed to add transcription to knowledge base:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * ファイルをアップロードし、知識ベースに追加する
 * @param {File} file アップロードするファイル
 * @param {Object} options オプション
 * @returns {Promise<Object>} アップロード結果
 */
async function uploadFileToKnowledge(file, options = {}) {
  try {
    // ファイルをアップロード
    const uploadResult = await window.uploadApi.uploadFileToS3(file, options);
    
    if (!uploadResult.success) {
      throw new Error(uploadResult.error || 'Upload failed');
    }
    
    // 知識ベースに追加
    if (typeof window.knowledgeBase !== 'undefined') {
      // ファイルタイプに応じた処理
      let content = '';
      let type = 'document';
      
      if (file.type.startsWith('text/') || 
          file.name.endsWith('.txt') || 
          file.name.endsWith('.md') || 
          file.name.endsWith('.json')) {
        // テキストファイルの場合は内容を読み込む
        const text = await readFileAsText(file);
        content = text.substring(0, 10000); // 長すぎる場合は切り詰める
      } else if (file.type.startsWith('audio/') || file.type.startsWith('video/')) {
        content = `音声/動画ファイル: ${file.name}`;
        type = 'media';
      } else {
        content = `ファイル: ${file.name}`;
      }
      
      // 知識アイテムを作成
      const knowledgeItem = {
        title: file.name,
        content,
        type,
        metadata: {
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
          uploadDate: new Date().toISOString(),
          filePath: uploadResult.filePath || '',
          s3Key: uploadResult.key || '',
          language: options.language || 'ja-JP'
        }
      };
      
      // 知識ベースに追加
      const id = window.knowledgeBase.addItem(knowledgeItem);
      
      return {
        success: true,
        id,
        ...uploadResult
      };
    }
    
    return uploadResult;
  } catch (error) {
    console.error('Upload to knowledge error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * ファイルをテキストとして読み込む
 * @param {File} file 読み込むファイル
 * @returns {Promise<string>} ファイルの内容
 */
function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = e => reject(e.target.error);
    reader.readAsText(file);
  });
}

// エクスポート
window.knowledgeApi = {
  syncKnowledgeToAWS,
  syncKnowledgeFromAWS,
  addTranscriptionToKnowledge,
  uploadFileToKnowledge,
  config
};