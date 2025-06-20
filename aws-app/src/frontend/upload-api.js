/**
 * ファイルアップロードとAWS連携のためのAPI
 */

// 設定
const config = {
  apiEndpoint: 'https://nw952grof5.execute-api.us-east-1.amazonaws.com/prod/',
  s3BucketName: 'bedrock-app-files-bucket',
  maxFileSize: 500 * 1024 * 1024 // 500MB
};

/**
 * ファイルをS3にアップロード
 * @param {File} file アップロードするファイル
 * @param {Object} options オプション
 * @returns {Promise<Object>} アップロード結果
 */
async function uploadFileToS3(file, options = {}) {
  try {
    // ローカルサーバーにアップロード
    const formData = new FormData();
    formData.append('file', file);
    
    // オプションを追加
    Object.keys(options).forEach(key => {
      formData.append(key, options[key]);
    });
    
    // アップロード
    const response = await fetch('/upload', {
      method: 'POST',
      body: formData
    });
    
    if (!response.ok) {
      throw new Error(`Upload failed: ${response.status} ${response.statusText}`);
    }
    
    const result = await response.json();
    
    // 実際のAWS連携（実装時にコメントアウトを解除）
    /*
    // S3署名付きURLを取得
    const signedUrlResponse = await fetch(`${config.apiEndpoint}get-signed-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type
      })
    });
    
    if (!signedUrlResponse.ok) {
      throw new Error('Failed to get signed URL');
    }
    
    const { url, key } = await signedUrlResponse.json();
    
    // S3に直接アップロード
    const uploadResponse = await fetch(url, {
      method: 'PUT',
      headers: {
        'Content-Type': file.type
      },
      body: file
    });
    
    if (!uploadResponse.ok) {
      throw new Error('Failed to upload to S3');
    }
    
    // 文字起こし開始（必要に応じて）
    if (options.autoTranscribe) {
      const transcribeResponse = await fetch(`${config.apiEndpoint}transcription`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          key,
          language: options.language || 'ja-JP',
          quality: options.quality || 'standard'
        })
      });
      
      if (!transcribeResponse.ok) {
        throw new Error('Failed to start transcription');
      }
      
      const transcribeResult = await transcribeResponse.json();
      return {
        success: true,
        fileName: file.name,
        key,
        transcriptionJobId: transcribeResult.jobId
      };
    }
    
    return {
      success: true,
      fileName: file.name,
      key
    };
    */
    
    return result;
  } catch (error) {
    console.error('Upload error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * 文字起こしジョブのステータスを取得
 * @param {string} jobId 文字起こしジョブID
 * @returns {Promise<Object>} ジョブステータス
 */
async function getTranscriptionStatus(jobId) {
  try {
    const response = await fetch(`${config.apiEndpoint}transcription/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ jobId })
    });
    
    if (!response.ok) {
      throw new Error('Failed to get transcription status');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Status check error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * アップロード済みファイルの一覧を取得
 * @returns {Promise<Array>} ファイル一覧
 */
async function getUploadedFiles() {
  try {
    // ローカルストレージから取得（実際の実装ではAPIを呼び出す）
    const files = JSON.parse(localStorage.getItem('uploadedFiles') || '[]');
    return files;
    
    /*
    // 実際のAWS連携（実装時にコメントアウトを解除）
    const response = await fetch(`${config.apiEndpoint}files`, {
      method: 'GET'
    });
    
    if (!response.ok) {
      throw new Error('Failed to get files');
    }
    
    return await response.json();
    */
  } catch (error) {
    console.error('Get files error:', error);
    return [];
  }
}

/**
 * アップロード済みファイルを削除
 * @param {string} key ファイルキー
 * @returns {Promise<Object>} 削除結果
 */
async function deleteUploadedFile(key) {
  try {
    // ローカルストレージから削除（実際の実装ではAPIを呼び出す）
    const files = JSON.parse(localStorage.getItem('uploadedFiles') || '[]');
    const updatedFiles = files.filter(file => file.key !== key);
    localStorage.setItem('uploadedFiles', JSON.stringify(updatedFiles));
    
    return { success: true };
    
    /*
    // 実際のAWS連携（実装時にコメントアウトを解除）
    const response = await fetch(`${config.apiEndpoint}files/${key}`, {
      method: 'DELETE'
    });
    
    if (!response.ok) {
      throw new Error('Failed to delete file');
    }
    
    return await response.json();
    */
  } catch (error) {
    console.error('Delete file error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// エクスポート
window.uploadApi = {
  uploadFileToS3,
  getTranscriptionStatus,
  getUploadedFiles,
  deleteUploadedFile,
  config
};