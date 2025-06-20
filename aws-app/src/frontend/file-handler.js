/**
 * ファイルタイプに応じた処理を行うモジュール
 */

// ファイルタイプの定義
const FILE_TYPES = {
  AUDIO: 'audio',
  VIDEO: 'video',
  TEXT: 'text',
  PDF: 'pdf',
  DOCUMENT: 'document',
  URL_LIST: 'url_list',
  OTHER: 'other'
};

/**
 * ファイルタイプを判定する
 * @param {File} file ファイルオブジェクト
 * @returns {string} ファイルタイプ
 */
function getFileType(file) {
  const fileName = file.name.toLowerCase();
  const fileType = file.type.toLowerCase();
  
  // 音声ファイル
  if (fileType.startsWith('audio/') || 
      fileName.endsWith('.mp3') || 
      fileName.endsWith('.wav') || 
      fileName.endsWith('.ogg') || 
      fileName.endsWith('.m4a')) {
    return FILE_TYPES.AUDIO;
  }
  
  // 動画ファイル
  if (fileType.startsWith('video/') || 
      fileName.endsWith('.mp4') || 
      fileName.endsWith('.mov') || 
      fileName.endsWith('.avi') || 
      fileName.endsWith('.webm')) {
    return FILE_TYPES.VIDEO;
  }
  
  // テキストファイル
  if (fileType.startsWith('text/') || 
      fileName.endsWith('.txt') || 
      fileName.endsWith('.md')) {
    // URLリストかどうかを判定（内容を確認する必要がある）
    return FILE_TYPES.TEXT;
  }
  
  // PDFファイル
  if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
    return FILE_TYPES.PDF;
  }
  
  // ドキュメントファイル
  if (fileType.includes('word') || 
      fileType.includes('document') || 
      fileName.endsWith('.doc') || 
      fileName.endsWith('.docx')) {
    return FILE_TYPES.DOCUMENT;
  }
  
  // その他
  return FILE_TYPES.OTHER;
}

/**
 * テキストファイルがURLリストかどうかを判定
 * @param {string} content ファイルの内容
 * @returns {boolean} URLリストの場合はtrue
 */
function isUrlList(content) {
  // 改行で分割
  const lines = content.split(/\r?\n/).filter(line => line.trim() !== '');
  
  // 各行がURLかどうかを判定
  const urlCount = lines.filter(line => {
    try {
      new URL(line.trim());
      return true;
    } catch (e) {
      return false;
    }
  }).length;
  
  // 80%以上の行がURLならURLリストと判定
  return urlCount > 0 && urlCount / lines.length >= 0.8;
}

/**
 * ファイルの内容を読み込む
 * @param {File} file ファイルオブジェクト
 * @returns {Promise<string>} ファイルの内容
 */
function readFileContent(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = e => resolve(e.target.result);
    reader.onerror = e => reject(e.target.error);
    reader.readAsText(file);
  });
}

/**
 * ファイルを処理する
 * @param {File} file ファイルオブジェクト
 * @returns {Promise<Object>} 処理結果
 */
async function processFile(file) {
  try {
    // ファイルタイプを判定
    let fileType = getFileType(file);
    
    // テキストファイルの場合、URLリストかどうかを判定
    if (fileType === FILE_TYPES.TEXT) {
      const content = await readFileContent(file);
      if (isUrlList(content)) {
        fileType = FILE_TYPES.URL_LIST;
      }
    }
    
    // 処理結果を返す
    return {
      file,
      fileType,
      requiresTranscription: fileType === FILE_TYPES.AUDIO || fileType === FILE_TYPES.VIDEO
    };
  } catch (error) {
    console.error('File processing error:', error);
    throw error;
  }
}

/**
 * 文字起こし確認ダイアログを表示
 * @param {File} file ファイルオブジェクト
 * @returns {Promise<boolean>} 文字起こしを行う場合はtrue
 */
function showTranscriptionConfirm(file) {
  return new Promise((resolve) => {
    // モーダルを作成
    const modalId = 'transcription-confirm-modal';
    let modal = document.getElementById(modalId);
    
    // モーダルが存在しない場合は作成
    if (!modal) {
      const modalHtml = `
        <div class="modal fade" id="${modalId}" tabindex="-1" aria-labelledby="${modalId}-label" aria-hidden="true">
          <div class="modal-dialog">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title" id="${modalId}-label">文字起こし確認</h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
              </div>
              <div class="modal-body">
                <p><strong>${file.name}</strong> は音声/動画ファイルです。</p>
                <p>文字起こしを行いますか？</p>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal" id="${modalId}-no">いいえ</button>
                <button type="button" class="btn btn-primary" data-bs-dismiss="modal" id="${modalId}-yes">はい</button>
              </div>
            </div>
          </div>
        </div>
      `;
      
      // モーダルをDOMに追加
      const div = document.createElement('div');
      div.innerHTML = modalHtml;
      document.body.appendChild(div);
      
      modal = document.getElementById(modalId);
    } else {
      // ファイル名を更新
      const fileNameElement = modal.querySelector('.modal-body strong');
      if (fileNameElement) {
        fileNameElement.textContent = file.name;
      }
    }
    
    // Bootstrap Modalのインスタンスを取得または作成
    const modalInstance = new bootstrap.Modal(modal);
    
    // ボタンのイベントリスナーを設定
    const yesButton = document.getElementById(`${modalId}-yes`);
    const noButton = document.getElementById(`${modalId}-no`);
    
    const yesHandler = () => {
      yesButton.removeEventListener('click', yesHandler);
      noButton.removeEventListener('click', noHandler);
      resolve(true);
    };
    
    const noHandler = () => {
      yesButton.removeEventListener('click', yesHandler);
      noButton.removeEventListener('click', noHandler);
      resolve(false);
    };
    
    yesButton.addEventListener('click', yesHandler);
    noButton.addEventListener('click', noHandler);
    
    // モーダルを表示
    modalInstance.show();
    
    // モーダルが閉じられたときのイベント
    modal.addEventListener('hidden.bs.modal', () => {
      // イベントリスナーを削除
      yesButton.removeEventListener('click', yesHandler);
      noButton.removeEventListener('click', noHandler);
      
      // デフォルトでは文字起こしを行わない
      resolve(false);
    }, { once: true });
  });
}

// エクスポート
window.fileHandler = {
  FILE_TYPES,
  getFileType,
  isUrlList,
  readFileContent,
  processFile,
  showTranscriptionConfirm
};