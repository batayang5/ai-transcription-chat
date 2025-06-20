/**
 * アップロードとMeilisearch連携のためのモジュール
 */

// DOM要素
let dropZone;
let fileInput;
let uploadBtn;
let fileList;
let emptyMessage;
let languageSelect;
let qualitySelect;
let autoTranscribe;

// 初期化
document.addEventListener('DOMContentLoaded', () => {
  // DOM要素を取得
  dropZone = document.getElementById('drop-zone');
  fileInput = document.getElementById('file-input');
  uploadBtn = document.getElementById('upload-btn');
  fileList = document.getElementById('file-list');
  emptyMessage = document.getElementById('empty-message');
  languageSelect = document.getElementById('language-select');
  qualitySelect = document.getElementById('quality-select');
  autoTranscribe = document.getElementById('auto-transcribe');
  
  // イベントリスナーを設定
  setupEventListeners();
  
  // アップロードハンドラーのイベントリスナーを設定
  setupUploadHandlerEvents();
  
  // Meilisearchの接続確認
  checkMeilisearchConnection();
});

/**
 * イベントリスナーを設定
 */
function setupEventListeners() {
  // ドラッグ＆ドロップ
  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    
    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('dragover');
    });
    
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      
      if (e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
      }
    });
    
    dropZone.addEventListener('click', () => {
      fileInput.click();
    });
  }
  
  // ファイル選択
  if (fileInput) {
    fileInput.addEventListener('change', () => {
      if (fileInput.files.length > 0) {
        handleFiles(fileInput.files);
      }
    });
  }
  
  // アップロードボタン
  if (uploadBtn) {
    uploadBtn.addEventListener('click', () => {
      const files = getSelectedFiles();
      if (files.length > 0) {
        uploadFiles(files);
      } else {
        showAlert('アップロードするファイルを選択してください。', 'warning');
      }
    });
  }
}

/**
 * アップロードハンドラーのイベントリスナーを設定
 */
function setupUploadHandlerEvents() {
  if (!window.uploadHandler) return;
  
  window.uploadHandler.setEventListeners({
    onProgress: (data) => {
      updateFileProgress(data.file, data.progress);
    },
    onComplete: (data) => {
      handleUploadComplete(data);
    },
    onError: (data) => {
      handleUploadError(data);
    }
  });
}

/**
 * Meilisearchの接続確認
 */
async function checkMeilisearchConnection() {
  if (!window.meilisearchClient) return;
  
  try {
    const isConnected = await window.meilisearchClient.healthCheck();
    
    if (isConnected) {
      console.log('Meilisearch connection successful');
    } else {
      console.warn('Meilisearch connection failed');
    }
  } catch (error) {
    console.error('Meilisearch connection error:', error);
  }
}

/**
 * ファイルを処理
 * @param {FileList} files ファイルリスト
 */
function handleFiles(files) {
  if (!files || files.length === 0) return;
  
  // ファイルリストを表示
  Array.from(files).forEach(file => {
    addFileToList(file);
  });
  
  // アップロードボタンを有効化
  if (uploadBtn) {
    uploadBtn.disabled = false;
  }
  
  // 空メッセージを非表示
  if (emptyMessage) {
    emptyMessage.style.display = 'none';
  }
}

/**
 * ファイルをリストに追加
 * @param {File} file ファイル
 */
function addFileToList(file) {
  if (!fileList) return;
  
  // ファイルアイテムを作成
  const fileItem = document.createElement('div');
  fileItem.className = 'file-item';
  fileItem.dataset.name = file.name;
  
  // ファイルタイプに応じたアイコンを設定
  let iconClass = 'bi-file-earmark';
  
  if (file.type.startsWith('audio/')) {
    iconClass = 'bi-file-earmark-music';
  } else if (file.type.startsWith('video/')) {
    iconClass = 'bi-file-earmark-play';
  } else if (file.type.startsWith('text/')) {
    iconClass = 'bi-file-earmark-text';
  } else if (file.type.includes('pdf')) {
    iconClass = 'bi-file-earmark-pdf';
  } else if (file.type.includes('word') || file.name.endsWith('.doc') || file.name.endsWith('.docx')) {
    iconClass = 'bi-file-earmark-word';
  }
  
  // ファイルサイズをフォーマット
  const fileSize = formatFileSize(file.size);
  
  // HTMLを設定
  fileItem.innerHTML = `
    <div class="file-icon">
      <i class="bi ${iconClass}"></i>
    </div>
    <div class="file-info">
      <div class="file-name">${file.name}</div>
      <div class="file-size">${fileSize}</div>
      <div class="progress d-none">
        <div class="progress-bar" role="progressbar" style="width: 0%;" aria-valuenow="0" aria-valuemin="0" aria-valuemax="100">0%</div>
      </div>
    </div>
    <div class="file-actions">
      <button class="btn btn-sm btn-outline-danger remove-btn" title="削除">
        <i class="bi bi-x"></i>
      </button>
    </div>
  `;
  
  // 削除ボタンのイベントリスナー
  const removeBtn = fileItem.querySelector('.remove-btn');
  if (removeBtn) {
    removeBtn.addEventListener('click', () => {
      fileItem.remove();
      
      // リストが空になった場合
      if (fileList.children.length === 0) {
        if (emptyMessage) {
          emptyMessage.style.display = 'block';
        }
        
        if (uploadBtn) {
          uploadBtn.disabled = true;
        }
      }
    });
  }
  
  // リストに追加
  fileList.appendChild(fileItem);
}

/**
 * ファイルの進捗を更新
 * @param {File} file ファイル
 * @param {number} progress 進捗（0-100）
 */
function updateFileProgress(file, progress) {
  if (!fileList) return;
  
  const fileItem = fileList.querySelector(`.file-item[data-name="${file.name}"]`);
  if (!fileItem) return;
  
  const progressBar = fileItem.querySelector('.progress');
  const progressBarInner = fileItem.querySelector('.progress-bar');
  
  if (progressBar && progressBarInner) {
    progressBar.classList.remove('d-none');
    progressBarInner.style.width = `${progress}%`;
    progressBarInner.setAttribute('aria-valuenow', progress);
    progressBarInner.textContent = `${progress}%`;
  }
}

/**
 * アップロード完了時の処理
 * @param {Object} data 完了データ
 */
function handleUploadComplete(data) {
  if (!fileList) return;
  
  const file = data.file;
  if (!file) return;
  
  const fileItem = fileList.querySelector(`.file-item[data-name="${file.name}"]`);
  if (!fileItem) return;
  
  // 進捗バーを成功表示に変更
  const progressBar = fileItem.querySelector('.progress-bar');
  if (progressBar) {
    progressBar.classList.remove('bg-primary');
    progressBar.classList.add('bg-success');
  }
  
  // アクションボタンを変更
  const actionsDiv = fileItem.querySelector('.file-actions');
  if (actionsDiv) {
    actionsDiv.innerHTML = `
      <button class="btn btn-sm btn-outline-success" disabled title="完了">
        <i class="bi bi-check"></i>
      </button>
    `;
  }
  
  // 文字起こし結果がある場合
  if (data.result && data.result.transcriptionId) {
    // 文字起こし結果へのリンクを追加
    const fileInfo = fileItem.querySelector('.file-info');
    if (fileInfo) {
      const resultLink = document.createElement('div');
      resultLink.className = 'mt-1';
      resultLink.innerHTML = `
        <a href="#" class="text-primary view-transcription" data-id="${data.result.transcriptionId}">
          <i class="bi bi-file-text"></i> 文字起こし結果を表示
        </a>
      `;
      
      // リンクのイベントリスナー
      const viewLink = resultLink.querySelector('.view-transcription');
      if (viewLink) {
        viewLink.addEventListener('click', (e) => {
          e.preventDefault();
          const transcriptionId = viewLink.dataset.id;
          viewTranscription(transcriptionId);
        });
      }
      
      fileInfo.appendChild(resultLink);
    }
  }
  
  // 成功メッセージを表示
  showAlert(`${file.name} のアップロードが完了しました。`, 'success');
}

/**
 * アップロードエラー時の処理
 * @param {Object} data エラーデータ
 */
function handleUploadError(data) {
  if (!fileList) return;
  
  const file = data.file;
  if (!file) {
    showAlert(data.message || 'アップロードエラーが発生しました。', 'danger');
    return;
  }
  
  const fileItem = fileList.querySelector(`.file-item[data-name="${file.name}"]`);
  if (!fileItem) return;
  
  // 進捗バーをエラー表示に変更
  const progressBar = fileItem.querySelector('.progress-bar');
  if (progressBar) {
    progressBar.classList.remove('bg-primary');
    progressBar.classList.add('bg-danger');
  }
  
  // アクションボタンを変更
  const actionsDiv = fileItem.querySelector('.file-actions');
  if (actionsDiv) {
    actionsDiv.innerHTML = `
      <button class="btn btn-sm btn-outline-danger" disabled title="エラー">
        <i class="bi bi-exclamation-triangle"></i>
      </button>
    `;
  }
  
  // エラーメッセージを表示
  const fileInfo = fileItem.querySelector('.file-info');
  if (fileInfo) {
    const errorMsg = document.createElement('div');
    errorMsg.className = 'text-danger small mt-1';
    errorMsg.textContent = data.message || 'アップロードエラー';
    fileInfo.appendChild(errorMsg);
  }
  
  // エラーメッセージを表示
  showAlert(`${file.name} のアップロードに失敗しました: ${data.message}`, 'danger');
}

/**
 * 選択されたファイルを取得
 * @returns {Array} ファイルの配列
 */
function getSelectedFiles() {
  if (!fileList) return [];
  
  const fileItems = fileList.querySelectorAll('.file-item');
  const files = [];
  
  fileItems.forEach(item => {
    const fileName = item.dataset.name;
    
    // ファイル入力から該当するファイルを検索
    if (fileInput && fileInput.files) {
      Array.from(fileInput.files).forEach(file => {
        if (file.name === fileName) {
          files.push(file);
        }
      });
    }
  });
  
  return files;
}

/**
 * ファイルをアップロード
 * @param {Array} files ファイルの配列
 */
function uploadFiles(files) {
  if (!files || files.length === 0) return;
  
  // アップロードオプション
  const options = {
    language: languageSelect ? languageSelect.value : 'ja-JP',
    quality: qualitySelect ? qualitySelect.value : 'standard',
    autoTranscribe: autoTranscribe ? autoTranscribe.checked : true
  };
  
  // アップロードハンドラーにファイルを追加
  if (window.uploadHandler) {
    window.uploadHandler.addToQueue(files, options);
  } else {
    // フォールバック: 通常のフォーム送信
    const formData = new FormData();
    
    files.forEach(file => {
      formData.append('files', file);
    });
    
    // オプションを追加
    Object.entries(options).forEach(([key, value]) => {
      formData.append(key, value);
    });
    
    // アップロード
    fetch('/api/upload', {
      method: 'POST',
      body: formData
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showAlert('ファイルのアップロードが完了しました。', 'success');
      } else {
        showAlert(`アップロードエラー: ${data.error}`, 'danger');
      }
    })
    .catch(error => {
      showAlert(`アップロードエラー: ${error.message}`, 'danger');
    });
  }
}

/**
 * YouTube URLを処理
 * @param {string} url YouTube URL
 */
function processYoutubeUrl(url) {
  if (!url) return;
  
  // URLを検証
  if (!isYoutubeUrl(url)) {
    showAlert('有効なYouTube URLを入力してください。', 'warning');
    return;
  }
  
  // 処理オプション
  const options = {
    language: languageSelect ? languageSelect.value : 'ja-JP',
    quality: qualitySelect ? qualitySelect.value : 'standard'
  };
  
  // アップロードハンドラーにURLを追加
  if (window.uploadHandler) {
    window.uploadHandler.addYoutubeUrls(url, options);
    
    // 成功メッセージを表示
    showAlert('YouTube URLの処理を開始しました。', 'info');
  } else {
    // フォールバック: 通常のAPI呼び出し
    fetch('/api/youtube', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url,
        ...options
      })
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showAlert('YouTube動画の処理が完了しました。', 'success');
      } else {
        showAlert(`処理エラー: ${data.error}`, 'danger');
      }
    })
    .catch(error => {
      showAlert(`処理エラー: ${error.message}`, 'danger');
    });
  }
}

/**
 * URLリストを処理
 * @param {string} content URLリストの内容
 */
function processUrlList(content) {
  if (!content) return;
  
  // 処理オプション
  const options = {
    language: languageSelect ? languageSelect.value : 'ja-JP',
    quality: qualitySelect ? qualitySelect.value : 'standard'
  };
  
  // アップロードハンドラーにURLリストを追加
  if (window.uploadHandler) {
    const result = window.uploadHandler.addUrlList(content, options);
    
    if (result.count > 0) {
      showAlert(`${result.count}個のURLの処理を開始しました。`, 'info');
    } else {
      showAlert('有効なURLが見つかりませんでした。', 'warning');
    }
  } else {
    // フォールバック: 通常のAPI呼び出し
    fetch('/api/url-list', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        content,
        ...options
      })
    })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showAlert(`${data.results.processed}個のURLの処理が完了しました。`, 'success');
      } else {
        showAlert(`処理エラー: ${data.error}`, 'danger');
      }
    })
    .catch(error => {
      showAlert(`処理エラー: ${error.message}`, 'danger');
    });
  }
}

/**
 * 文字起こし結果を表示
 * @param {string} transcriptionId 文字起こしID
 */
async function viewTranscription(transcriptionId) {
  if (!transcriptionId) return;
  
  try {
    // Meilisearchから文字起こし結果を取得
    if (window.meilisearchClient) {
      const transcription = await window.meilisearchClient.getDocument('transcriptions', transcriptionId);
      
      if (transcription) {
        // モーダルを作成して表示
        showTranscriptionModal(transcription);
      } else {
        showAlert('文字起こし結果が見つかりませんでした。', 'warning');
      }
    } else {
      // フォールバック: 通常のAPI呼び出し
      fetch(`/api/transcription/${transcriptionId}`)
        .then(response => response.json())
        .then(data => {
          if (data.success) {
            showTranscriptionModal(data.transcription);
          } else {
            showAlert(`エラー: ${data.error}`, 'danger');
          }
        })
        .catch(error => {
          showAlert(`エラー: ${error.message}`, 'danger');
        });
    }
  } catch (error) {
    showAlert(`文字起こし結果の取得に失敗しました: ${error.message}`, 'danger');
  }
}

/**
 * 文字起こし結果モーダルを表示
 * @param {Object} transcription 文字起こし結果
 */
function showTranscriptionModal(transcription) {
  // モーダルが存在するか確認
  let modal = document.getElementById('transcription-modal');
  
  // モーダルが存在しない場合は作成
  if (!modal) {
    const modalHtml = `
      <div class="modal fade" id="transcription-modal" tabindex="-1" aria-labelledby="transcription-modal-label" aria-hidden="true">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title" id="transcription-modal-label">文字起こし結果</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div class="modal-body">
              <div class="mb-3">
                <label class="form-label">タイトル</label>
                <div id="transcription-title" class="form-control"></div>
              </div>
              <div class="mb-3">
                <label class="form-label">全文</label>
                <div id="transcription-text" class="form-control" style="height: 200px; overflow-y: auto;"></div>
              </div>
              <div class="mb-3">
                <label class="form-label">セグメント</label>
                <div class="table-responsive">
                  <table class="table table-striped">
                    <thead>
                      <tr>
                        <th>開始時間</th>
                        <th>終了時間</th>
                        <th>テキスト</th>
                      </tr>
                    </thead>
                    <tbody id="transcription-segments"></tbody>
                  </table>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">閉じる</button>
              <button type="button" class="btn btn-primary" id="copy-transcription-btn">
                <i class="bi bi-clipboard"></i> コピー
              </button>
              <button type="button" class="btn btn-primary" id="download-transcription-btn">
                <i class="bi bi-download"></i> ダウンロード
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    
    // モーダルをDOMに追加
    const div = document.createElement('div');
    div.innerHTML = modalHtml;
    document.body.appendChild(div);
    
    modal = document.getElementById('transcription-modal');
    
    // コピーボタンのイベントリスナー
    const copyBtn = document.getElementById('copy-transcription-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const text = document.getElementById('transcription-text').textContent;
        navigator.clipboard.writeText(text)
          .then(() => {
            showAlert('テキストをクリップボードにコピーしました。', 'success');
          })
          .catch(() => {
            showAlert('コピーに失敗しました。', 'danger');
          });
      });
    }
    
    // ダウンロードボタンのイベントリスナー
    const downloadBtn = document.getElementById('download-transcription-btn');
    if (downloadBtn) {
      downloadBtn.addEventListener('click', () => {
        const text = document.getElementById('transcription-text').textContent;
        const title = document.getElementById('transcription-title').textContent;
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title || 'transcription'}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      });
    }
  }
  
  // モーダルにデータを設定
  const titleElement = document.getElementById('transcription-title');
  const textElement = document.getElementById('transcription-text');
  const segmentsElement = document.getElementById('transcription-segments');
  
  if (titleElement) {
    titleElement.textContent = transcription.title || 'Untitled';
  }
  
  if (textElement) {
    textElement.textContent = transcription.text || '';
  }
  
  if (segmentsElement) {
    segmentsElement.innerHTML = '';
    
    if (transcription.segments && transcription.segments.length > 0) {
      transcription.segments.forEach(segment => {
        const row = document.createElement('tr');
        
        const startCell = document.createElement('td');
        startCell.textContent = formatTime(segment.startTime);
        row.appendChild(startCell);
        
        const endCell = document.createElement('td');
        endCell.textContent = formatTime(segment.endTime);
        row.appendChild(endCell);
        
        const textCell = document.createElement('td');
        textCell.textContent = segment.text;
        row.appendChild(textCell);
        
        segmentsElement.appendChild(row);
      });
    } else {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 3;
      cell.textContent = 'セグメントがありません';
      cell.className = 'text-center';
      row.appendChild(cell);
      segmentsElement.appendChild(row);
    }
  }
  
  // モーダルを表示
  const modalInstance = new bootstrap.Modal(modal);
  modalInstance.show();
}

/**
 * アラートを表示
 * @param {string} message メッセージ
 * @param {string} type アラートタイプ（'success'|'info'|'warning'|'danger'）
 */
function showAlert(message, type = 'success') {
  // アラートモーダルが存在するか確認
  const alertModal = document.getElementById('alert-modal');
  const alertModalBody = document.getElementById('alert-modal-body');
  
  if (alertModal && alertModalBody) {
    // モーダルにメッセージを設定
    alertModalBody.textContent = message;
    
    // モーダルを表示
    const modalInstance = new bootstrap.Modal(alertModal);
    modalInstance.show();
  } else {
    // フォールバック: アラートを作成して表示
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
    alertDiv.role = 'alert';
    alertDiv.innerHTML = `
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    `;
    
    // アラートを追加する場所を探す
    const container = document.querySelector('.container') || document.body;
    container.insertBefore(alertDiv, container.firstChild);
    
    // 5秒後に自動的に閉じる
    setTimeout(() => {
      alertDiv.classList.remove('show');
      setTimeout(() => {
        alertDiv.remove();
      }, 150);
    }, 5000);
  }
}

/**
 * YouTube URLかどうかをチェック
 * @param {string} url URL
 * @returns {boolean} YouTube URLの場合はtrue
 */
function isYoutubeUrl(url) {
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
 */
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * 時間をフォーマット
 * @param {number} seconds 秒数
 * @returns {string} フォーマットされた時間
 */
function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}