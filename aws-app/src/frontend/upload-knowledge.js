/**
 * アップロードファイルを知識ベースに追加するための機能
 */

// DOM要素が読み込まれたら実行
document.addEventListener('DOMContentLoaded', function() {
  // 必要な要素を取得
  const uploadBtn = document.getElementById('upload-btn');
  const originalUploadFunction = uploadBtn.onclick;
  
  // 知識ベースが利用可能か確認
  if (typeof window.knowledgeBase === 'undefined') {
    console.warn('Knowledge base is not available');
    return;
  }
  
  // ファイルアップロード処理を拡張
  function enhanceFileUpload() {
    // XMLHttpRequestの送信後の処理を拡張
    const originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function() {
      const xhr = this;
      
      // 完了イベントを拡張
      xhr.addEventListener('load', function() {
        if (xhr.readyState === 4 && xhr.status === 200 && xhr.responseURL.includes('/upload')) {
          try {
            const response = JSON.parse(xhr.responseText);
            
            // アップロードされたファイルの情報を取得
            if (response.success && response.fileName) {
              console.log('File uploaded successfully:', response.fileName);
              
              // アップロードされたファイルを知識ベースに追加
              addUploadedFileToKnowledgeBase(response);
            }
          } catch (error) {
            console.error('Failed to process upload response:', error);
          }
        }
      });
      
      // 元のsendメソッドを呼び出す
      return originalSend.apply(this, arguments);
    };
  }
  
  // アップロードされたファイルを知識ベースに追加
  function addUploadedFileToKnowledgeBase(fileInfo) {
    try {
      // 知識アイテムを作成
      const knowledgeItem = {
        title: fileInfo.fileName || 'Uploaded File',
        content: `アップロードされたファイル: ${fileInfo.fileName}`,
        type: 'document',
        metadata: {
          fileName: fileInfo.fileName,
          filePath: fileInfo.filePath,
          uploadDate: new Date().toISOString()
        }
      };
      
      // 知識ベースに追加
      window.knowledgeBase.addItem(knowledgeItem);
      console.log('Added uploaded file to knowledge base:', fileInfo.fileName);
      
      // 自動文字起こしの場合は、文字起こし結果も知識ベースに追加される予定
      const autoTranscribe = document.getElementById('auto-transcribe');
      if (autoTranscribe && autoTranscribe.checked) {
        console.log('Auto transcription is enabled, transcription result will be added to knowledge base later');
      }
    } catch (error) {
      console.error('Failed to add file to knowledge base:', error);
    }
  }
  
  // ファイル選択時の処理を拡張
  function enhanceFileSelection() {
    const fileInput = document.getElementById('file-input');
    const dropZone = document.getElementById('drop-zone');
    
    if (fileInput) {
      const originalOnChange = fileInput.onchange;
      fileInput.onchange = function(event) {
        // 元のイベントハンドラを呼び出す
        if (originalOnChange) {
          originalOnChange.call(this, event);
        }
        
        // ファイルのプレビューと分析
        analyzeSelectedFiles(this.files);
      };
    }
    
    if (dropZone) {
      const originalOnDrop = dropZone.ondrop;
      dropZone.ondrop = function(event) {
        // 元のイベントハンドラを呼び出す
        if (originalOnDrop) {
          originalOnDrop.call(this, event);
        }
        
        // ファイルのプレビューと分析
        if (event.dataTransfer && event.dataTransfer.files) {
          analyzeSelectedFiles(event.dataTransfer.files);
        }
      };
    }
  }
  
  // 選択されたファイルを分析
  function analyzeSelectedFiles(files) {
    if (!files || files.length === 0) return;
    
    Array.from(files).forEach(file => {
      // テキストファイルの場合は内容をプレビュー
      if (file.type.startsWith('text/') || 
          file.name.endsWith('.txt') || 
          file.name.endsWith('.md') || 
          file.name.endsWith('.json')) {
        
        const reader = new FileReader();
        reader.onload = function(e) {
          const content = e.target.result;
          console.log(`File preview for ${file.name}: ${content.substring(0, 100)}...`);
          
          // ファイル内容のプレビューを表示（オプション）
          // showFilePreview(file.name, content);
        };
        reader.readAsText(file);
      }
    });
  }
  
  // 拡張機能を有効化
  enhanceFileUpload();
  enhanceFileSelection();
  
  console.log('Upload knowledge integration enabled');
});

// ファイルサイズのフォーマット
function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}