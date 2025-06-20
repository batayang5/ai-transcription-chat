/**
 * ファイルアップロードとYouTube URL処理のためのハンドラー
 */

// 設定
const config = {
  maxFileSize: 500 * 1024 * 1024, // 500MB
  supportedFileTypes: {
    audio: ['.mp3', '.wav', '.ogg', '.m4a'],
    video: ['.mp4', '.webm', '.mov', '.avi'],
    document: ['.pdf', '.doc', '.docx', '.txt', '.md', '.json']
  },
  uploadEndpoint: '/api/upload',
  youtubeEndpoint: '/api/youtube'
};

/**
 * ファイルアップロードハンドラー
 */
class UploadHandler {
  constructor() {
    this.uploadQueue = [];
    this.isUploading = false;
    this.onProgressCallback = null;
    this.onCompleteCallback = null;
    this.onErrorCallback = null;
  }

  /**
   * イベントリスナーを設定
   * @param {Object} callbacks コールバック関数
   */
  setEventListeners(callbacks = {}) {
    const { onProgress, onComplete, onError } = callbacks;
    
    if (onProgress && typeof onProgress === 'function') {
      this.onProgressCallback = onProgress;
    }
    
    if (onComplete && typeof onComplete === 'function') {
      this.onCompleteCallback = onComplete;
    }
    
    if (onError && typeof onError === 'function') {
      this.onErrorCallback = onError;
    }
  }

  /**
   * ファイルをアップロードキューに追加
   * @param {File|Array} files ファイルまたはファイルの配列
   * @param {Object} options アップロードオプション
   * @returns {Array} 追加されたファイルの配列
   */
  addToQueue(files, options = {}) {
    const fileList = Array.isArray(files) ? files : [files];
    const addedFiles = [];
    
    fileList.forEach(file => {
      // ファイルサイズチェック
      if (file.size > config.maxFileSize) {
        this._triggerError({
          file,
          message: `File size exceeds the limit (${this._formatFileSize(config.maxFileSize)})`
        });
        return;
      }
      
      // ファイルタイプチェック
      const fileExtension = this._getFileExtension(file.name).toLowerCase();
      const fileType = this._getFileType(file);
      
      if (!fileType) {
        this._triggerError({
          file,
          message: `Unsupported file type: ${file.type || fileExtension}`
        });
        return;
      }
      
      // キューに追加
      const queueItem = {
        file,
        options: { ...options, fileType },
        status: 'queued',
        progress: 0,
        result: null
      };
      
      this.uploadQueue.push(queueItem);
      addedFiles.push(queueItem);
    });
    
    // アップロード開始
    if (addedFiles.length > 0 && !this.isUploading) {
      this._processQueue();
    }
    
    return addedFiles;
  }

  /**
   * YouTube URLをアップロードキューに追加
   * @param {string|Array} urls URLまたはURLの配列
   * @param {Object} options アップロードオプション
   * @returns {Array} 追加されたURLの配列
   */
  addYoutubeUrls(urls, options = {}) {
    const urlList = Array.isArray(urls) ? urls : [urls];
    const addedUrls = [];
    
    urlList.forEach(url => {
      // YouTube URLかどうかをチェック
      if (!this._isYoutubeUrl(url)) {
        this._triggerError({
          url,
          message: `Invalid YouTube URL: ${url}`
        });
        return;
      }
      
      // キューに追加
      const queueItem = {
        url,
        options,
        status: 'queued',
        progress: 0,
        result: null
      };
      
      this.uploadQueue.push(queueItem);
      addedUrls.push(queueItem);
    });
    
    // 処理開始
    if (addedUrls.length > 0 && !this.isUploading) {
      this._processQueue();
    }
    
    return addedUrls;
  }

  /**
   * URLリストをアップロードキューに追加
   * @param {string} content URLリストの内容
   * @param {Object} options アップロードオプション
   * @returns {Object} 処理結果
   */
  addUrlList(content, options = {}) {
    // 改行で分割してURLを抽出
    const urls = content.split(/\\r?\\n/)
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .filter(line => {
        try {
          new URL(line);
          return true;
        } catch (e) {
          return false;
        }
      });
    
    if (urls.length === 0) {
      this._triggerError({
        message: 'No valid URLs found in the content'
      });
      return { count: 0, urls: [] };
    }
    
    // YouTubeのURLを抽出
    const youtubeUrls = urls.filter(url => this._isYoutubeUrl(url));
    
    // YouTubeのURLを追加
    const addedUrls = this.addYoutubeUrls(youtubeUrls, options);
    
    return {
      count: addedUrls.length,
      urls: addedUrls
    };
  }

  /**
   * アップロードキューをクリア
   * @param {string} status クリアするステータス（'queued'|'uploading'|'completed'|'error'|'all'）
   * @returns {number} クリアされたアイテム数
   */
  clearQueue(status = 'all') {
    const initialLength = this.uploadQueue.length;
    
    if (status === 'all') {
      this.uploadQueue = [];
    } else {
      this.uploadQueue = this.uploadQueue.filter(item => item.status !== status);
    }
    
    return initialLength - this.uploadQueue.length;
  }

  /**
   * キューを処理
   * @private
   */
  async _processQueue() {
    if (this.isUploading || this.uploadQueue.length === 0) {
      return;
    }
    
    this.isUploading = true;
    
    // キューの先頭を取得
    const item = this.uploadQueue[0];
    item.status = 'uploading';
    
    try {
      let result;
      
      // ファイルかURLかで処理を分ける
      if (item.file) {
        result = await this._uploadFile(item.file, item.options);
      } else if (item.url) {
        result = await this._processYoutubeUrl(item.url, item.options);
      } else {
        throw new Error('Invalid queue item');
      }
      
      // 成功
      item.status = 'completed';
      item.result = result;
      
      this._triggerComplete(item);
    } catch (error) {
      // エラー
      item.status = 'error';
      item.error = error.message;
      
      this._triggerError({
        item,
        message: error.message
      });
    } finally {
      // キューから削除
      this.uploadQueue.shift();
      
      // アップロード状態をリセット
      this.isUploading = false;
      
      // 次のアイテムを処理
      if (this.uploadQueue.length > 0) {
        this._processQueue();
      }
    }
  }

  /**
   * ファイルをアップロード
   * @param {File} file ファイル
   * @param {Object} options アップロードオプション
   * @returns {Promise<Object>} アップロード結果
   * @private
   */
  async _uploadFile(file, options = {}) {
    const formData = new FormData();
    formData.append('file', file);
    
    // オプションを追加
    Object.entries(options).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        formData.append(key, value);
      }
    });
    
    // アップロード
    const xhr = new XMLHttpRequest();
    
    // プログレスイベント
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) {
        const progress = Math.round((event.loaded / event.total) * 100);
        this._triggerProgress({
          file,
          loaded: event.loaded,
          total: event.total,
          progress
        });
      }
    });
    
    // リクエスト
    return new Promise((resolve, reject) => {
      xhr.open('POST', config.uploadEndpoint);
      
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const response = JSON.parse(xhr.responseText);
            resolve(response);
          } catch (error) {
            reject(new Error('Invalid response format'));
          }
        } else {
          reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
        }
      };
      
      xhr.onerror = () => {
        reject(new Error('Network error'));
      };
      
      xhr.send(formData);
    });
  }

  /**
   * YouTube URLを処理
   * @param {string} url YouTube URL
   * @param {Object} options 処理オプション
   * @returns {Promise<Object>} 処理結果
   * @private
   */
  async _processYoutubeUrl(url, options = {}) {
    // リクエストデータ
    const requestData = {
      url,
      ...options
    };
    
    // リクエスト
    const response = await fetch(config.youtubeEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestData)
    });
    
    if (!response.ok) {
      throw new Error(`YouTube processing failed: ${response.status} ${response.statusText}`);
    }
    
    return await response.json();
  }

  /**
   * プログレスイベントを発火
   * @param {Object} data プログレスデータ
   * @private
   */
  _triggerProgress(data) {
    if (this.onProgressCallback) {
      this.onProgressCallback(data);
    }
  }

  /**
   * 完了イベントを発火
   * @param {Object} data 完了データ
   * @private
   */
  _triggerComplete(data) {
    if (this.onCompleteCallback) {
      this.onCompleteCallback(data);
    }
  }

  /**
   * エラーイベントを発火
   * @param {Object} data エラーデータ
   * @private
   */
  _triggerError(data) {
    if (this.onErrorCallback) {
      this.onErrorCallback(data);
    }
  }

  /**
   * ファイルタイプを取得
   * @param {File} file ファイル
   * @returns {string|null} ファイルタイプ
   * @private
   */
  _getFileType(file) {
    const fileExtension = this._getFileExtension(file.name).toLowerCase();
    
    // MIMEタイプでチェック
    if (file.type.startsWith('audio/')) {
      return 'audio';
    } else if (file.type.startsWith('video/')) {
      return 'video';
    } else if (file.type.startsWith('text/') || file.type.includes('document')) {
      return 'document';
    }
    
    // 拡張子でチェック
    if (config.supportedFileTypes.audio.includes(fileExtension)) {
      return 'audio';
    } else if (config.supportedFileTypes.video.includes(fileExtension)) {
      return 'video';
    } else if (config.supportedFileTypes.document.includes(fileExtension)) {
      return 'document';
    }
    
    return null;
  }

  /**
   * ファイル拡張子を取得
   * @param {string} fileName ファイル名
   * @returns {string} 拡張子
   * @private
   */
  _getFileExtension(fileName) {
    return fileName.substring(fileName.lastIndexOf('.'));
  }

  /**
   * YouTube URLかどうかをチェック
   * @param {string} url URL
   * @returns {boolean} YouTube URLの場合はtrue
   * @private
   */
  _isYoutubeUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.includes('youtube.com') || urlObj.hostname === 'youtu.be';
    } catch (error) {
      return false;
    }
  }

  /**
   * ファイルサイズをフォーマット
   * @param {number} bytes バイト数
   * @returns {string} フォーマットされたサイズ
   * @private
   */
  _formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// グローバルインスタンスを作成
window.uploadHandler = new UploadHandler();