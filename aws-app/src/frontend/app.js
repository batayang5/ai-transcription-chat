// アプリケーションの設定
const config = {
  apiEndpoint: 'https://nw952grof5.execute-api.us-east-1.amazonaws.com/prod/',
  defaultLanguage: 'ja-JP',
  defaultQuality: 'standard',
  defaultModel: 'anthropic.claude-3-sonnet-20240229-v1:0',
  defaultTemperature: 0.7
};

// ローカルストレージキー
const STORAGE_KEYS = {
  SETTINGS: 'ai_assistant_settings',
  TRANSCRIPTIONS: 'ai_assistant_transcriptions',
  CHATS: 'ai_assistant_chats'
};

// DOM要素
const elements = {
  // ナビゲーション
  navLinks: {
    home: document.getElementById('nav-home'),
    transcribe: document.getElementById('nav-transcribe'),
    chat: document.getElementById('nav-chat'),
    history: document.getElementById('nav-history'),
    settings: document.getElementById('nav-settings')
  },
  
  // セクション
  sections: {
    home: document.getElementById('home-section'),
    transcribe: document.getElementById('transcribe-section'),
    chat: document.getElementById('chat-section'),
    history: document.getElementById('history-section'),
    settings: document.getElementById('settings-section')
  },
  
  // ホーム画面
  home: {
    getStartedBtn: document.getElementById('get-started-btn'),
    transcribeBtn: document.getElementById('transcribe-btn'),
    chatBtn: document.getElementById('chat-btn')
  },
  
  // 文字起こし画面
  transcribe: {
    sourceRadios: document.querySelectorAll('input[name="inputSource"]'),
    inputSections: {
      youtube: document.getElementById('youtube-input'),
      file: document.getElementById('file-input'),
      text: document.getElementById('text-input')
    },
    youtubeUrl: document.getElementById('youtube-url'),
    fileUpload: document.getElementById('file-upload'),
    urlList: document.getElementById('url-list'),
    languageSelect: document.getElementById('language-select'),
    qualitySelect: document.getElementById('quality-select'),
    startBtn: document.getElementById('start-transcription-btn'),
    progressCard: document.getElementById('progress-card'),
    progressStatus: document.getElementById('progress-status'),
    resultCard: document.getElementById('result-card'),
    transcriptionText: document.getElementById('transcription-text'),
    segmentsTable: document.getElementById('segments-table').querySelector('tbody'),
    copyTextBtn: document.getElementById('copy-text-btn'),
    downloadTextBtn: document.getElementById('download-text-btn'),
    startChatBtn: document.getElementById('start-chat-btn')
  },
  
  // チャット画面
  chat: {
    transcriptionSelect: document.getElementById('transcription-select'),
    transcriptionPreview: document.getElementById('transcription-preview'),
    modelSelect: document.getElementById('model-select'),
    temperatureRange: document.getElementById('temperature-range'),
    temperatureValue: document.getElementById('temperature-value'),
    chatMessages: document.getElementById('chat-messages'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    sendMessageBtn: document.getElementById('send-message-btn')
  },
  
  // 履歴画面
  history: {
    transcriptionHistory: document.getElementById('transcription-history'),
    chatHistory: document.getElementById('chat-history')
  },
  
  // 設定画面
  settings: {
    apiEndpoint: document.getElementById('api-endpoint'),
    apiKey: document.getElementById('api-key'),
    defaultLanguage: document.getElementById('default-language'),
    defaultQuality: document.getElementById('default-quality'),
    defaultModel: document.getElementById('default-model'),
    defaultTemperature: document.getElementById('default-temperature'),
    defaultTemperatureValue: document.getElementById('default-temperature-value'),
    braveSearchSwitch: document.getElementById('brave-search-switch'),
    storageLimit: document.getElementById('storage-limit'),
    autoDeleteSwitch: document.getElementById('auto-delete-switch'),
    clearDataBtn: document.getElementById('clear-data-btn'),
    resetSettingsBtn: document.getElementById('reset-settings-btn'),
    saveSettingsBtn: document.getElementById('save-settings-btn')
  },
  
  // モーダル
  modal: {
    alertModal: new bootstrap.Modal(document.getElementById('alert-modal')),
    alertModalBody: document.getElementById('alert-modal-body')
  }
};

// 現在のアプリケーション状態
const state = {
  currentSection: 'home',
  currentTranscription: null,
  transcriptions: [],
  chats: [],
  chatMessages: []
};

// ナビゲーション処理
function setupNavigation() {
  // ナビゲーションリンクのクリックイベント
  Object.entries(elements.navLinks).forEach(([section, element]) => {
    element.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(section);
    });
  });
  
  // ホーム画面のボタン
  elements.home.getStartedBtn.addEventListener('click', () => navigateTo('transcribe'));
  elements.home.transcribeBtn.addEventListener('click', () => navigateTo('transcribe'));
  elements.home.chatBtn.addEventListener('click', () => navigateTo('chat'));
}

// 指定したセクションに移動
function navigateTo(section) {
  // 現在のセクションを非アクティブにする
  elements.navLinks[state.currentSection].classList.remove('active');
  elements.sections[state.currentSection].classList.remove('active');
  
  // 新しいセクションをアクティブにする
  elements.navLinks[section].classList.add('active');
  elements.sections[section].classList.add('active');
  
  // 現在のセクションを更新
  state.currentSection = section;
  
  // セクション固有の初期化
  switch (section) {
    case 'transcribe':
      initTranscribeSection();
      break;
    case 'chat':
      initChatSection();
      break;
    case 'history':
      loadHistory();
      break;
    case 'settings':
      loadSettings();
      break;
  }
}

// 文字起こし画面の初期化
function initTranscribeSection() {
  // 入力ソースの切り替え
  elements.transcribe.sourceRadios.forEach(radio => {
    radio.addEventListener('change', () => {
      const selectedSource = document.querySelector('input[name="inputSource"]:checked').value;
      
      // すべての入力セクションを非表示
      Object.values(elements.transcribe.inputSections).forEach(section => {
        section.classList.add('d-none');
      });
      
      // 選択された入力セクションを表示
      elements.transcribe.inputSections[selectedSource].classList.remove('d-none');
    });
  });
  
  // 文字起こし開始ボタン
  elements.transcribe.startBtn.addEventListener('click', startTranscription);
  
  // コピーボタン
  elements.transcribe.copyTextBtn.addEventListener('click', () => {
    const text = elements.transcribe.transcriptionText.textContent;
    navigator.clipboard.writeText(text)
      .then(() => showAlert('テキストをクリップボードにコピーしました。'))
      .catch(() => showAlert('コピーに失敗しました。', 'danger'));
  });
  
  // ダウンロードボタン
  elements.transcribe.downloadTextBtn.addEventListener('click', () => {
    const text = elements.transcribe.transcriptionText.textContent;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcription-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });
  
  // チャット開始ボタン
  elements.transcribe.startChatBtn.addEventListener('click', () => {
    navigateTo('chat');
  });
}

// チャット画面の初期化
function initChatSection() {
  // 文字起こし選択の更新
  updateTranscriptionSelect();
  
  // 温度スライダーの更新
  elements.chat.temperatureRange.addEventListener('input', () => {
    const value = elements.chat.temperatureRange.value;
    elements.chat.temperatureValue.textContent = value;
  });
  
  // チャットフォームの送信
  elements.chat.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatMessage();
  });
  
  // 文字起こし選択の変更
  elements.chat.transcriptionSelect.addEventListener('change', () => {
    const transcriptionKey = elements.chat.transcriptionSelect.value;
    if (transcriptionKey) {
      const transcription = state.transcriptions.find(t => t.metadata.resultKey === transcriptionKey);
      if (transcription) {
        elements.chat.transcriptionPreview.textContent = transcription.text.substring(0, 300) + '...';
        state.currentTranscription = transcription;
      }
    } else {
      elements.chat.transcriptionPreview.textContent = '文字起こしを選択すると、ここにプレビューが表示されます。';
      state.currentTranscription = null;
    }
  });
}

// 文字起こしを開始
async function startTranscription() {
  try {
    const selectedSource = document.querySelector('input[name="inputSource"]:checked').value;
    let url;
    
    // 入力ソースに応じた処理
    if (selectedSource === 'youtube') {
      url = elements.transcribe.youtubeUrl.value.trim();
      if (!url) {
        showAlert('YouTube URLを入力してください。', 'danger');
        return;
      }
    } else if (selectedSource === 'file') {
      // ファイルアップロードページへリダイレクト
      window.location.href = 'upload.html';
      return;
    } else if (selectedSource === 'text') {
      showAlert('URLリストは現在実装中です。', 'warning');
      return;
    }
    
    // 言語と品質の取得
    const language = elements.transcribe.languageSelect.value;
    const quality = elements.transcribe.qualitySelect.value;
    
    // 処理中表示
    elements.transcribe.progressCard.classList.remove('d-none');
    elements.transcribe.resultCard.classList.add('d-none');
    elements.transcribe.startBtn.disabled = true;
    
    // APIリクエスト
    const response = await fetch(`${config.apiEndpoint}transcription/youtube`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        url,
        language,
        quality
      })
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const result = await response.json();
    
    // 結果の表示
    displayTranscriptionResult(result);
    
    // 結果の保存
    saveTranscription(result, url);
    
  } catch (error) {
    console.error('Transcription error:', error);
    showAlert(`文字起こしに失敗しました: ${error.message}`, 'danger');
  } finally {
    elements.transcribe.progressCard.classList.add('d-none');
    elements.transcribe.startBtn.disabled = false;
  }
}

// 文字起こし結果の表示
function displayTranscriptionResult(result) {
  // テキスト全文
  elements.transcribe.transcriptionText.textContent = result.text;
  
  // セグメントテーブル
  elements.transcribe.segmentsTable.innerHTML = '';
  if (result.segments && result.segments.length > 0) {
    result.segments.forEach(segment => {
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
      
      elements.transcribe.segmentsTable.appendChild(row);
    });
  }
  
  // 結果カードを表示
  elements.transcribe.resultCard.classList.remove('d-none');
  
  // 現在の文字起こしを設定
  state.currentTranscription = result;
  
  // 知識ベースに追加（利用可能な場合）
  if (typeof window.knowledgeBase !== 'undefined') {
    try {
      window.knowledgeBase.addTranscription(result);
      console.log('Added transcription to knowledge base');
    } catch (error) {
      console.error('Failed to add transcription to knowledge base:', error);
    }
  }
}

// チャットメッセージを送信
async function sendChatMessage() {
  const message = elements.chat.chatInput.value.trim();
  if (!message) return;
  
  try {
    // 入力フィールドをクリア
    elements.chat.chatInput.value = '';
    
    // ユーザーメッセージを表示
    addChatMessage('user', message);
    
    // 文字起こしキーの取得
    const transcriptionKey = state.currentTranscription?.metadata?.resultKey;
    
    // メッセージ履歴の構築
    const messages = state.chatMessages.map(msg => ({
      role: msg.role,
      content: msg.content
    }));
    
    // 知識ベースから関連情報を取得（利用可能な場合）
    let context = [];
    if (typeof window.knowledgeBase !== 'undefined') {
      try {
        const relatedItems = window.knowledgeBase.getRelatedKnowledge(message, 3);
        if (relatedItems.length > 0) {
          context = relatedItems.map(item => item.content);
          console.log('Found related knowledge:', relatedItems.length);
        }
      } catch (error) {
        console.error('Failed to get related knowledge:', error);
      }
    }
    
    // APIリクエスト
    const response = await fetch(`${config.apiEndpoint}chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message,
        transcriptionKey,
        messages,
        context // 関連知識を追加
      })
    });
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const result = await response.json();
    
    // アシスタントの応答を表示
    addChatMessage('assistant', result.message.content);
    
    // 会話を知識ベースに追加（利用可能な場合）
    if (typeof window.knowledgeBase !== 'undefined' && state.chatMessages.length >= 4) {
      try {
        const metadata = {
          transcriptionKey,
          timestamp: new Date().toISOString()
        };
        window.knowledgeBase.addChatConversation(state.chatMessages, metadata);
        console.log('Added chat conversation to knowledge base');
      } catch (error) {
        console.error('Failed to add chat conversation to knowledge base:', error);
      }
    }
    
  } catch (error) {
    console.error('Chat error:', error);
    showAlert(`チャットに失敗しました: ${error.message}`, 'danger');
    
    // エラーメッセージを表示
    addChatMessage('system', `エラーが発生しました: ${error.message}`);
  }
}

// チャットメッセージを追加
function addChatMessage(role, content) {
  // メッセージオブジェクトを作成
  const message = {
    role,
    content,
    timestamp: new Date()
  };
  
  // メッセージを状態に追加
  state.chatMessages.push(message);
  
  // メッセージ要素を作成
  const messageElement = document.createElement('div');
  messageElement.className = `chat-message ${role}-message fade-in`;
  
  const contentElement = document.createElement('div');
  contentElement.className = 'message-content';
  contentElement.innerHTML = `<p>${content}</p>`;
  messageElement.appendChild(contentElement);
  
  if (role !== 'system') {
    const timeElement = document.createElement('div');
    timeElement.className = 'message-time';
    timeElement.textContent = new Date().toLocaleTimeString();
    messageElement.appendChild(timeElement);
  }
  
  // メッセージをチャットコンテナに追加
  elements.chat.chatMessages.appendChild(messageElement);
  
  // スクロールを一番下に移動
  elements.chat.chatMessages.scrollTop = elements.chat.chatMessages.scrollHeight;
}

// 文字起こし選択を更新
function updateTranscriptionSelect() {
  const select = elements.chat.transcriptionSelect;
  
  // 現在のオプションをクリア
  select.innerHTML = '<option value="" selected>選択してください</option>';
  
  // 文字起こしリストを追加
  state.transcriptions.forEach(transcription => {
    const option = document.createElement('option');
    option.value = transcription.metadata.resultKey;
    
    // タイトルを作成（URLの場合は短縮表示）
    let title = transcription.metadata.url || 'Unknown';
    if (title.length > 50) {
      title = title.substring(0, 47) + '...';
    }
    
    option.textContent = title;
    select.appendChild(option);
  });
  
  // 現在の文字起こしがある場合は選択
  if (state.currentTranscription) {
    select.value = state.currentTranscription.metadata.resultKey;
    elements.chat.transcriptionPreview.textContent = state.currentTranscription.text.substring(0, 300) + '...';
  }
}

// 文字起こしを保存
function saveTranscription(transcription, url) {
  // URLをメタデータに追加
  transcription.metadata.url = url;
  transcription.metadata.timestamp = new Date().toISOString();
  
  // 文字起こしリストに追加
  state.transcriptions.unshift(transcription);
  
  // ローカルストレージに保存
  localStorage.setItem(STORAGE_KEYS.TRANSCRIPTIONS, JSON.stringify(state.transcriptions));
}

// 履歴を読み込む
function loadHistory() {
  // 文字起こし履歴を読み込む
  try {
    const transcriptions = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSCRIPTIONS)) || [];
    state.transcriptions = transcriptions;
    
    // 文字起こし履歴テーブルを更新
    updateTranscriptionHistory();
  } catch (error) {
    console.error('Failed to load transcription history:', error);
  }
  
  // チャット履歴を読み込む
  try {
    const chats = JSON.parse(localStorage.getItem(STORAGE_KEYS.CHATS)) || [];
    state.chats = chats;
    
    // チャット履歴テーブルを更新
    updateChatHistory();
  } catch (error) {
    console.error('Failed to load chat history:', error);
  }
}

// 文字起こし履歴テーブルを更新
function updateTranscriptionHistory() {
  const tbody = elements.history.transcriptionHistory;
  tbody.innerHTML = '';
  
  if (state.transcriptions.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.textContent = '文字起こし履歴はありません。';
    cell.className = 'text-center';
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }
  
  state.transcriptions.forEach((transcription, index) => {
    const row = document.createElement('tr');
    
    // 日時
    const dateCell = document.createElement('td');
    const timestamp = new Date(transcription.metadata.timestamp || Date.now());
    dateCell.textContent = timestamp.toLocaleString();
    row.appendChild(dateCell);
    
    // タイトル/URL
    const titleCell = document.createElement('td');
    let title = transcription.metadata.url || 'Unknown';
    if (title.length > 50) {
      title = title.substring(0, 47) + '...';
    }
    titleCell.textContent = title;
    row.appendChild(titleCell);
    
    // 言語
    const langCell = document.createElement('td');
    langCell.textContent = transcription.language || 'Unknown';
    row.appendChild(langCell);
    
    // 長さ
    const lengthCell = document.createElement('td');
    lengthCell.textContent = `${transcription.text.length} 文字`;
    row.appendChild(lengthCell);
    
    // アクション
    const actionCell = document.createElement('td');
    
    const viewBtn = document.createElement('button');
    viewBtn.className = 'btn btn-sm btn-outline-primary me-1';
    viewBtn.innerHTML = '<i class="bi bi-eye"></i>';
    viewBtn.title = '表示';
    viewBtn.addEventListener('click', () => {
      state.currentTranscription = transcription;
      navigateTo('transcribe');
      displayTranscriptionResult(transcription);
    });
    actionCell.appendChild(viewBtn);
    
    const chatBtn = document.createElement('button');
    chatBtn.className = 'btn btn-sm btn-outline-success me-1';
    chatBtn.innerHTML = '<i class="bi bi-chat-dots"></i>';
    chatBtn.title = 'チャット';
    chatBtn.addEventListener('click', () => {
      state.currentTranscription = transcription;
      navigateTo('chat');
      elements.chat.transcriptionSelect.value = transcription.metadata.resultKey;
      elements.chat.transcriptionPreview.textContent = transcription.text.substring(0, 300) + '...';
    });
    actionCell.appendChild(chatBtn);
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-sm btn-outline-danger';
    deleteBtn.innerHTML = '<i class="bi bi-trash"></i>';
    deleteBtn.title = '削除';
    deleteBtn.addEventListener('click', () => {
      if (confirm('この文字起こしを削除してもよろしいですか？')) {
        state.transcriptions.splice(index, 1);
        localStorage.setItem(STORAGE_KEYS.TRANSCRIPTIONS, JSON.stringify(state.transcriptions));
        updateTranscriptionHistory();
      }
    });
    actionCell.appendChild(deleteBtn);
    
    row.appendChild(actionCell);
    
    tbody.appendChild(row);
  });
}

// チャット履歴テーブルを更新
function updateChatHistory() {
  const tbody = elements.history.chatHistory;
  tbody.innerHTML = '';
  
  if (state.chats.length === 0) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 4;
    cell.textContent = 'チャット履歴はありません。';
    cell.className = 'text-center';
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }
  
  // チャット履歴の表示（未実装）
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = 4;
  cell.textContent = 'チャット履歴機能は現在実装中です。';
  cell.className = 'text-center';
  row.appendChild(cell);
  tbody.appendChild(row);
}

// 設定を読み込む
function loadSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS)) || {};
    
    // API設定
    elements.settings.apiEndpoint.value = settings.apiEndpoint || config.apiEndpoint;
    elements.settings.apiKey.value = settings.apiKey || '';
    
    // 文字起こし設定
    elements.settings.defaultLanguage.value = settings.defaultLanguage || config.defaultLanguage;
    elements.settings.defaultQuality.value = settings.defaultQuality || config.defaultQuality;
    
    // チャット設定
    elements.settings.defaultModel.value = settings.defaultModel || config.defaultModel;
    elements.settings.defaultTemperature.value = settings.defaultTemperature || config.defaultTemperature;
    elements.settings.defaultTemperatureValue.textContent = settings.defaultTemperature || config.defaultTemperature;
    elements.settings.braveSearchSwitch.checked = settings.braveSearch !== false;
    
    // データ設定
    elements.settings.storageLimit.value = settings.storageLimit || 100;
    elements.settings.autoDeleteSwitch.checked = settings.autoDelete !== false;
    
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
  
  // 設定保存ボタン
  elements.settings.saveSettingsBtn.addEventListener('click', saveSettings);
  
  // 設定リセットボタン
  elements.settings.resetSettingsBtn.addEventListener('click', () => {
    if (confirm('設定をデフォルトに戻しますか？')) {
      localStorage.removeItem(STORAGE_KEYS.SETTINGS);
      loadSettings();
      showAlert('設定をリセットしました。');
    }
  });
  
  // データクリアボタン
  elements.settings.clearDataBtn.addEventListener('click', () => {
    if (confirm('すべてのローカルデータを削除しますか？この操作は元に戻せません。')) {
      localStorage.removeItem(STORAGE_KEYS.TRANSCRIPTIONS);
      localStorage.removeItem(STORAGE_KEYS.CHATS);
      state.transcriptions = [];
      state.chats = [];
      showAlert('すべてのデータを削除しました。');
    }
  });
  
  // 温度スライダーの更新
  elements.settings.defaultTemperature.addEventListener('input', () => {
    const value = elements.settings.defaultTemperature.value;
    elements.settings.defaultTemperatureValue.textContent = value;
  });
}

// 設定を保存
function saveSettings() {
  try {
    const settings = {
      // API設定
      apiEndpoint: elements.settings.apiEndpoint.value,
      apiKey: elements.settings.apiKey.value,
      
      // 文字起こし設定
      defaultLanguage: elements.settings.defaultLanguage.value,
      defaultQuality: elements.settings.defaultQuality.value,
      
      // チャット設定
      defaultModel: elements.settings.defaultModel.value,
      defaultTemperature: elements.settings.defaultTemperature.value,
      braveSearch: elements.settings.braveSearchSwitch.checked,
      
      // データ設定
      storageLimit: elements.settings.storageLimit.value,
      autoDelete: elements.settings.autoDeleteSwitch.checked
    };
    
    // 設定を保存
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    
    // グローバル設定を更新
    config.apiEndpoint = settings.apiEndpoint;
    config.defaultLanguage = settings.defaultLanguage;
    config.defaultQuality = settings.defaultQuality;
    config.defaultModel = settings.defaultModel;
    config.defaultTemperature = settings.defaultTemperature;
    
    showAlert('設定を保存しました。');
  } catch (error) {
    console.error('Failed to save settings:', error);
    showAlert('設定の保存に失敗しました。', 'danger');
  }
}

// アラートを表示
function showAlert(message, type = 'success') {
  elements.modal.alertModalBody.textContent = message;
  elements.modal.alertModal.show();
}

// 時間をフォーマット
function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// アプリケーションの初期化
function initApp() {
  // ナビゲーションの設定
  setupNavigation();
  
  // 設定の読み込み
  try {
    const settings = JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS)) || {};
    
    // グローバル設定を更新
    config.apiEndpoint = settings.apiEndpoint || config.apiEndpoint;
    config.defaultLanguage = settings.defaultLanguage || config.defaultLanguage;
    config.defaultQuality = settings.defaultQuality || config.defaultQuality;
    config.defaultModel = settings.defaultModel || config.defaultModel;
    config.defaultTemperature = settings.defaultTemperature || config.defaultTemperature;
  } catch (error) {
    console.error('Failed to load settings:', error);
  }
  
  // 文字起こし履歴の読み込み
  try {
    const transcriptions = JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSCRIPTIONS)) || [];
    state.transcriptions = transcriptions;
  } catch (error) {
    console.error('Failed to load transcription history:', error);
  }
  
  // 知識ベースの初期化（スクリプトが読み込まれていれば）
  if (typeof window.knowledgeBase !== 'undefined') {
    console.log('Knowledge base initialized');
  } else {
    console.log('Knowledge base not available');
  }
}

// アプリケーションの起動
document.addEventListener('DOMContentLoaded', initApp);