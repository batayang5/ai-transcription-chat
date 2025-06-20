/**
 * Meilisearchとの統合モジュール
 * ファイルアップロードとYouTube URLの処理を行う
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { MeiliSearch } = require('meilisearch');

// Meilisearchクライアント設定
const MEILISEARCH_HOST = process.env.MEILISEARCH_HOST || 'http://localhost:7700';
const MEILISEARCH_API_KEY = process.env.MEILISEARCH_API_KEY || '';

// Meilisearchクライアントの初期化
const meilisearchClient = new MeiliSearch({
  host: MEILISEARCH_HOST,
  apiKey: MEILISEARCH_API_KEY
});

// インデックス名
const DOCUMENTS_INDEX = 'documents';
const TRANSCRIPTIONS_INDEX = 'transcriptions';
const YOUTUBE_INDEX = 'youtube_videos';

/**
 * Meilisearchのインデックスを初期化
 */
async function initializeMeilisearch() {
  try {
    // ドキュメントインデックスの作成
    await meilisearchClient.createIndex(DOCUMENTS_INDEX, { primaryKey: 'id' });
    await meilisearchClient.index(DOCUMENTS_INDEX).updateSettings({
      searchableAttributes: ['title', 'content', 'metadata'],
      filterableAttributes: ['type', 'language', 'fileType', 'uploadDate'],
      sortableAttributes: ['uploadDate']
    });

    // 文字起こしインデックスの作成
    await meilisearchClient.createIndex(TRANSCRIPTIONS_INDEX, { primaryKey: 'id' });
    await meilisearchClient.index(TRANSCRIPTIONS_INDEX).updateSettings({
      searchableAttributes: ['title', 'text', 'segments.text'],
      filterableAttributes: ['language', 'source', 'uploadDate'],
      sortableAttributes: ['uploadDate']
    });

    // YouTubeインデックスの作成
    await meilisearchClient.createIndex(YOUTUBE_INDEX, { primaryKey: 'id' });
    await meilisearchClient.index(YOUTUBE_INDEX).updateSettings({
      searchableAttributes: ['title', 'description', 'transcript'],
      filterableAttributes: ['language', 'uploadDate', 'duration'],
      sortableAttributes: ['uploadDate', 'duration']
    });

    console.log('Meilisearch indexes initialized successfully');
    return true;
  } catch (error) {
    console.error('Failed to initialize Meilisearch indexes:', error);
    return false;
  }
}

/**
 * ファイルをアップロードして処理
 * @param {Object} file ファイル情報
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processUploadedFile(file, options = {}) {
  try {
    const { filePath, fileName, fileType } = file;
    const fileExtension = path.extname(fileName).toLowerCase();
    
    // ファイルタイプに応じた処理
    if (fileType.startsWith('text/') || 
        ['.txt', '.md', '.json'].includes(fileExtension)) {
      // テキストファイルの処理
      return await processTextFile(file, options);
    } else if (fileType.startsWith('application/pdf') || 
               fileExtension === '.pdf') {
      // PDFファイルの処理
      return await processPdfFile(file, options);
    } else if (fileType.startsWith('audio/') || 
               ['.mp3', '.wav', '.ogg', '.m4a'].includes(fileExtension)) {
      // 音声ファイルの処理
      return await processAudioFile(file, options);
    } else if (fileType.startsWith('video/') || 
               ['.mp4', '.webm', '.mov', '.avi'].includes(fileExtension)) {
      // 動画ファイルの処理
      return await processVideoFile(file, options);
    } else if (['.doc', '.docx'].includes(fileExtension)) {
      // Wordファイルの処理
      return await processWordFile(file, options);
    } else {
      // その他のファイル
      return await processGenericFile(file, options);
    }
  } catch (error) {
    console.error('File processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * テキストファイルを処理
 * @param {Object} file ファイル情報
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processTextFile(file, options = {}) {
  try {
    const { filePath, fileName } = file;
    
    // ファイルの内容を読み込む
    const content = fs.readFileSync(filePath, 'utf8');
    
    // URLリストかどうかを判定
    if (isUrlList(content)) {
      return await processUrlList(content, options);
    }
    
    // ドキュメントをインデックスに追加
    const document = {
      id: `txt_${Date.now()}`,
      title: fileName,
      content: content,
      type: 'text',
      fileType: 'text/plain',
      uploadDate: new Date().toISOString(),
      metadata: {
        fileName,
        filePath,
        size: fs.statSync(filePath).size
      }
    };
    
    await meilisearchClient.index(DOCUMENTS_INDEX).addDocuments([document]);
    
    return {
      success: true,
      documentId: document.id,
      message: 'Text file processed successfully'
    };
  } catch (error) {
    console.error('Text file processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * PDFファイルを処理
 * @param {Object} file ファイル情報
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processPdfFile(file, options = {}) {
  try {
    const { filePath, fileName } = file;
    
    // PDFからテキストを抽出（pdftotext等のツールが必要）
    const outputPath = path.join(path.dirname(filePath), `${path.basename(fileName, '.pdf')}.txt`);
    
    try {
      execSync(`pdftotext "${filePath}" "${outputPath}"`);
    } catch (error) {
      console.error('PDF text extraction failed:', error);
      // 抽出失敗時は空のテキストで続行
      fs.writeFileSync(outputPath, '');
    }
    
    // 抽出したテキストを読み込む
    let content = '';
    if (fs.existsSync(outputPath)) {
      content = fs.readFileSync(outputPath, 'utf8');
      // 一時ファイルを削除
      fs.unlinkSync(outputPath);
    }
    
    // ドキュメントをインデックスに追加
    const document = {
      id: `pdf_${Date.now()}`,
      title: fileName,
      content: content,
      type: 'pdf',
      fileType: 'application/pdf',
      uploadDate: new Date().toISOString(),
      metadata: {
        fileName,
        filePath,
        size: fs.statSync(filePath).size
      }
    };
    
    await meilisearchClient.index(DOCUMENTS_INDEX).addDocuments([document]);
    
    return {
      success: true,
      documentId: document.id,
      message: 'PDF file processed successfully'
    };
  } catch (error) {
    console.error('PDF file processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * 音声ファイルを処理
 * @param {Object} file ファイル情報
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processAudioFile(file, options = {}) {
  try {
    const { filePath, fileName } = file;
    const language = options.language || 'ja-JP';
    
    // 文字起こし処理（Whisperを使用）
    const transcription = await transcribeAudio(filePath, language);
    
    // 文字起こし結果をインデックスに追加
    const document = {
      id: `audio_${Date.now()}`,
      title: fileName,
      text: transcription.text,
      segments: transcription.segments || [],
      language: language,
      source: 'audio',
      uploadDate: new Date().toISOString(),
      metadata: {
        fileName,
        filePath,
        duration: transcription.duration || 0,
        size: fs.statSync(filePath).size
      }
    };
    
    await meilisearchClient.index(TRANSCRIPTIONS_INDEX).addDocuments([document]);
    
    return {
      success: true,
      transcriptionId: document.id,
      message: 'Audio file transcribed successfully'
    };
  } catch (error) {
    console.error('Audio file processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * 動画ファイルを処理
 * @param {Object} file ファイル情報
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processVideoFile(file, options = {}) {
  try {
    const { filePath, fileName } = file;
    const language = options.language || 'ja-JP';
    
    // 動画から音声を抽出
    const audioPath = path.join(path.dirname(filePath), `${path.basename(fileName, path.extname(fileName))}.wav`);
    
    try {
      execSync(`ffmpeg -i "${filePath}" -vn -acodec pcm_s16le -ar 16000 -ac 1 "${audioPath}"`);
    } catch (error) {
      console.error('Audio extraction failed:', error);
      return {
        success: false,
        error: 'Failed to extract audio from video'
      };
    }
    
    // 抽出した音声を文字起こし
    const transcription = await transcribeAudio(audioPath, language);
    
    // 一時ファイルを削除
    if (fs.existsSync(audioPath)) {
      fs.unlinkSync(audioPath);
    }
    
    // 文字起こし結果をインデックスに追加
    const document = {
      id: `video_${Date.now()}`,
      title: fileName,
      text: transcription.text,
      segments: transcription.segments || [],
      language: language,
      source: 'video',
      uploadDate: new Date().toISOString(),
      metadata: {
        fileName,
        filePath,
        duration: transcription.duration || 0,
        size: fs.statSync(filePath).size
      }
    };
    
    await meilisearchClient.index(TRANSCRIPTIONS_INDEX).addDocuments([document]);
    
    return {
      success: true,
      transcriptionId: document.id,
      message: 'Video file transcribed successfully'
    };
  } catch (error) {
    console.error('Video file processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * Wordファイルを処理
 * @param {Object} file ファイル情報
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processWordFile(file, options = {}) {
  try {
    const { filePath, fileName } = file;
    
    // Wordからテキストを抽出（textractやmammoth.jsなどのライブラリが必要）
    // ここでは簡易的な実装
    const outputPath = path.join(path.dirname(filePath), `${path.basename(fileName, path.extname(fileName))}.txt`);
    
    try {
      // textractを使用する場合
      // const textract = require('textract');
      // const content = await new Promise((resolve, reject) => {
      //   textract.fromFileWithPath(filePath, (error, text) => {
      //     if (error) reject(error);
      //     else resolve(text);
      //   });
      // });
      // fs.writeFileSync(outputPath, content);
      
      // 代替として、外部コマンドを使用
      execSync(`catdoc "${filePath}" > "${outputPath}"`);
    } catch (error) {
      console.error('Word text extraction failed:', error);
      // 抽出失敗時は空のテキストで続行
      fs.writeFileSync(outputPath, '');
    }
    
    // 抽出したテキストを読み込む
    let content = '';
    if (fs.existsSync(outputPath)) {
      content = fs.readFileSync(outputPath, 'utf8');
      // 一時ファイルを削除
      fs.unlinkSync(outputPath);
    }
    
    // ドキュメントをインデックスに追加
    const document = {
      id: `word_${Date.now()}`,
      title: fileName,
      content: content,
      type: 'word',
      fileType: 'application/msword',
      uploadDate: new Date().toISOString(),
      metadata: {
        fileName,
        filePath,
        size: fs.statSync(filePath).size
      }
    };
    
    await meilisearchClient.index(DOCUMENTS_INDEX).addDocuments([document]);
    
    return {
      success: true,
      documentId: document.id,
      message: 'Word file processed successfully'
    };
  } catch (error) {
    console.error('Word file processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * その他のファイルを処理
 * @param {Object} file ファイル情報
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processGenericFile(file, options = {}) {
  try {
    const { filePath, fileName, fileType } = file;
    
    // ファイル情報のみをインデックスに追加
    const document = {
      id: `file_${Date.now()}`,
      title: fileName,
      content: `File: ${fileName}`,
      type: 'generic',
      fileType: fileType,
      uploadDate: new Date().toISOString(),
      metadata: {
        fileName,
        filePath,
        size: fs.statSync(filePath).size
      }
    };
    
    await meilisearchClient.index(DOCUMENTS_INDEX).addDocuments([document]);
    
    return {
      success: true,
      documentId: document.id,
      message: 'File indexed successfully'
    };
  } catch (error) {
    console.error('Generic file processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * URLリストを処理
 * @param {string} content URLリストの内容
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processUrlList(content, options = {}) {
  try {
    // 改行で分割してURLを抽出
    const urls = content.split(/\r?\n/)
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
      return {
        success: false,
        error: 'No valid URLs found in the file'
      };
    }
    
    // YouTubeのURLを抽出
    const youtubeUrls = urls.filter(url => url.includes('youtube.com') || url.includes('youtu.be'));
    
    // 処理結果
    const results = {
      total: urls.length,
      processed: 0,
      failed: 0,
      youtubeCount: youtubeUrls.length,
      otherUrlsCount: urls.length - youtubeUrls.length
    };
    
    // YouTubeのURLを処理
    for (const url of youtubeUrls) {
      try {
        await processYoutubeUrl(url, options);
        results.processed++;
      } catch (error) {
        console.error(`Failed to process YouTube URL: ${url}`, error);
        results.failed++;
      }
    }
    
    // その他のURLを処理（必要に応じて実装）
    
    return {
      success: true,
      results,
      message: `Processed ${results.processed} URLs (${results.youtubeCount} YouTube videos)`
    };
  } catch (error) {
    console.error('URL list processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * YouTube URLを処理
 * @param {string} url YouTube URL
 * @param {Object} options オプション
 * @returns {Promise<Object>} 処理結果
 */
async function processYoutubeUrl(url, options = {}) {
  try {
    const language = options.language || 'ja-JP';
    
    // YouTube動画情報を取得
    const videoInfo = await getYoutubeVideoInfo(url);
    
    // 文字起こしを取得
    const transcription = await getYoutubeTranscription(url, language);
    
    // YouTubeデータをインデックスに追加
    const document = {
      id: `youtube_${videoInfo.videoId}`,
      title: videoInfo.title,
      description: videoInfo.description,
      transcript: transcription.text,
      segments: transcription.segments || [],
      language: language,
      uploadDate: new Date().toISOString(),
      duration: videoInfo.duration,
      url: url,
      thumbnailUrl: videoInfo.thumbnailUrl,
      metadata: {
        videoId: videoInfo.videoId,
        channelTitle: videoInfo.channelTitle,
        publishedAt: videoInfo.publishedAt,
        viewCount: videoInfo.viewCount
      }
    };
    
    await meilisearchClient.index(YOUTUBE_INDEX).addDocuments([document]);
    
    return {
      success: true,
      videoId: videoInfo.videoId,
      message: 'YouTube video processed successfully'
    };
  } catch (error) {
    console.error('YouTube processing error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

/**
 * YouTube動画情報を取得
 * @param {string} url YouTube URL
 * @returns {Promise<Object>} 動画情報
 */
async function getYoutubeVideoInfo(url) {
  // YouTube Data APIを使用する場合は、APIキーが必要
  // ここでは簡易的な実装
  const videoId = extractYoutubeVideoId(url);
  
  if (!videoId) {
    throw new Error('Invalid YouTube URL');
  }
  
  try {
    // YouTube oEmbed APIを使用して基本情報を取得
    const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
    const oembedResponse = await axios.get(oembedUrl);
    
    return {
      videoId,
      title: oembedResponse.data.title,
      description: '',  // oEmbed APIでは取得できない
      channelTitle: oembedResponse.data.author_name,
      thumbnailUrl: oembedResponse.data.thumbnail_url,
      publishedAt: '',  // oEmbed APIでは取得できない
      duration: 0,      // oEmbed APIでは取得できない
      viewCount: 0      // oEmbed APIでは取得できない
    };
  } catch (error) {
    console.error('Failed to get YouTube video info:', error);
    
    // 最低限の情報を返す
    return {
      videoId,
      title: `YouTube Video (${videoId})`,
      description: '',
      channelTitle: '',
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      publishedAt: '',
      duration: 0,
      viewCount: 0
    };
  }
}

/**
 * YouTube動画の文字起こしを取得
 * @param {string} url YouTube URL
 * @param {string} language 言語コード
 * @returns {Promise<Object>} 文字起こし結果
 */
async function getYoutubeTranscription(url, language = 'ja-JP') {
  const videoId = extractYoutubeVideoId(url);
  
  if (!videoId) {
    throw new Error('Invalid YouTube URL');
  }
  
  try {
    // youtube-transcript-apiを使用する場合
    // const { YoutubeTranscript } = require('youtube-transcript');
    // const transcriptItems = await YoutubeTranscript.fetchTranscript(videoId, { lang: language });
    
    // 代替として、外部コマンドを使用（youtube-dl等）
    const outputPath = path.join(process.cwd(), `youtube_${videoId}.vtt`);
    
    try {
      execSync(`youtube-dl --write-auto-sub --skip-download --sub-lang ${language.split('-')[0]} -o "${outputPath.replace('.vtt', '')}" "https://www.youtube.com/watch?v=${videoId}"`);
    } catch (error) {
      console.error('YouTube transcript download failed:', error);
      // 失敗時は空の文字起こしで続行
      return {
        text: '',
        segments: []
      };
    }
    
    // VTTファイルを読み込む
    let vttContent = '';
    const vttFilePath = `${outputPath.replace('.vtt', '')}.${language.split('-')[0]}.vtt`;
    
    if (fs.existsSync(vttFilePath)) {
      vttContent = fs.readFileSync(vttFilePath, 'utf8');
      // 一時ファイルを削除
      fs.unlinkSync(vttFilePath);
    }
    
    // VTTをパースして文字起こしとセグメントに変換
    const { text, segments } = parseVttContent(vttContent);
    
    return {
      text,
      segments
    };
  } catch (error) {
    console.error('Failed to get YouTube transcription:', error);
    return {
      text: '',
      segments: []
    };
  }
}

/**
 * VTTコンテンツをパース
 * @param {string} vttContent VTTファイルの内容
 * @returns {Object} パース結果
 */
function parseVttContent(vttContent) {
  // 簡易的なVTTパーサー
  const lines = vttContent.split(/\r?\n/);
  const segments = [];
  let text = '';
  
  let currentSegment = null;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // タイムスタンプ行を検出
    if (line.includes('-->')) {
      const timeMatch = line.match(/(\d{2}:\d{2}:\d{2}\.\d{3}) --> (\d{2}:\d{2}:\d{2}\.\d{3})/);
      if (timeMatch) {
        // 前のセグメントを保存
        if (currentSegment && currentSegment.text) {
          segments.push(currentSegment);
          text += currentSegment.text + ' ';
        }
        
        // 新しいセグメントを開始
        currentSegment = {
          startTime: timeStringToSeconds(timeMatch[1]),
          endTime: timeStringToSeconds(timeMatch[2]),
          text: ''
        };
      }
    } 
    // テキスト行
    else if (currentSegment && line && !line.startsWith('WEBVTT')) {
      currentSegment.text += (currentSegment.text ? ' ' : '') + line;
    }
  }
  
  // 最後のセグメントを保存
  if (currentSegment && currentSegment.text) {
    segments.push(currentSegment);
    text += currentSegment.text;
  }
  
  return {
    text: text.trim(),
    segments
  };
}

/**
 * 時間文字列を秒数に変換
 * @param {string} timeString 時間文字列 (HH:MM:SS.mmm)
 * @returns {number} 秒数
 */
function timeStringToSeconds(timeString) {
  const parts = timeString.split(':');
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  const seconds = parseFloat(parts[2]);
  
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * YouTube動画IDを抽出
 * @param {string} url YouTube URL
 * @returns {string|null} 動画ID
 */
function extractYoutubeVideoId(url) {
  try {
    const urlObj = new URL(url);
    
    // youtube.com/watch?v=VIDEO_ID 形式
    if (urlObj.hostname.includes('youtube.com')) {
      return urlObj.searchParams.get('v');
    }
    
    // youtu.be/VIDEO_ID 形式
    if (urlObj.hostname === 'youtu.be') {
      return urlObj.pathname.substring(1);
    }
    
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * テキストがURLリストかどうかを判定
 * @param {string} text テキスト
 * @returns {boolean} URLリストの場合はtrue
 */
function isUrlList(text) {
  // 改行で分割
  const lines = text.split(/\r?\n/).filter(line => line.trim() !== '');
  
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
 * 音声ファイルを文字起こし
 * @param {string} filePath 音声ファイルのパス
 * @param {string} language 言語コード
 * @returns {Promise<Object>} 文字起こし結果
 */
async function transcribeAudio(filePath, language = 'ja-JP') {
  try {
    // Whisperを使用した文字起こし
    const outputPath = path.join(path.dirname(filePath), `${path.basename(filePath, path.extname(filePath))}.json`);
    
    // Whisperモデルのパス
    const modelPath = path.join(process.cwd(), 'models', 'whisper-medium.pt');
    
    // 言語コードをWhisper形式に変換
    const whisperLang = language.split('-')[0];
    
    try {
      execSync(`whisper "${filePath}" --model ${modelPath} --language ${whisperLang} --output_format json --output_dir "${path.dirname(filePath)}"`);
    } catch (error) {
      console.error('Whisper transcription failed:', error);
      // 失敗時は空の文字起こしで続行
      return {
        text: '',
        segments: []
      };
    }
    
    // JSONファイルを読み込む
    let transcription = {
      text: '',
      segments: []
    };
    
    if (fs.existsSync(outputPath)) {
      const jsonContent = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
      
      transcription = {
        text: jsonContent.text,
        segments: jsonContent.segments.map(segment => ({
          startTime: segment.start,
          endTime: segment.end,
          text: segment.text
        })),
        duration: jsonContent.duration
      };
      
      // 一時ファイルを削除
      fs.unlinkSync(outputPath);
    }
    
    return transcription;
  } catch (error) {
    console.error('Audio transcription error:', error);
    return {
      text: '',
      segments: []
    };
  }
}

/**
 * Meilisearchで検索
 * @param {string} query 検索クエリ
 * @param {Object} options 検索オプション
 * @returns {Promise<Object>} 検索結果
 */
async function search(query, options = {}) {
  try {
    const { limit = 10, offset = 0, filter = null, indexes = ['documents', 'transcriptions', 'youtube_videos'] } = options;
    
    const searchPromises = indexes.map(async indexName => {
      try {
        const searchParams = {
          q: query,
          limit,
          offset,
          filter
        };
        
        const results = await meilisearchClient.index(indexName).search(query, searchParams);
        return {
          indexName,
          hits: results.hits,
          totalHits: results.totalHits,
          processingTimeMs: results.processingTimeMs
        };
      } catch (error) {
        console.error(`Search error for index ${indexName}:`, error);
        return {
          indexName,
          hits: [],
          totalHits: 0,
          processingTimeMs: 0,
          error: error.message
        };
      }
    });
    
    const searchResults = await Promise.all(searchPromises);
    
    // 結果を統合
    const combinedResults = {
      query,
      hits: [],
      totalHits: 0,
      processingTimeMs: 0
    };
    
    searchResults.forEach(result => {
      combinedResults.hits = combinedResults.hits.concat(result.hits);
      combinedResults.totalHits += result.totalHits;
      combinedResults.processingTimeMs += result.processingTimeMs;
    });
    
    // ヒットをスコアでソート
    combinedResults.hits.sort((a, b) => b._matchScore - a._matchScore);
    
    // 上限を適用
    combinedResults.hits = combinedResults.hits.slice(0, limit);
    
    return combinedResults;
  } catch (error) {
    console.error('Search error:', error);
    return {
      query,
      hits: [],
      totalHits: 0,
      processingTimeMs: 0,
      error: error.message
    };
  }
}

module.exports = {
  initializeMeilisearch,
  processUploadedFile,
  processYoutubeUrl,
  search,
  DOCUMENTS_INDEX,
  TRANSCRIPTIONS_INDEX,
  YOUTUBE_INDEX
};