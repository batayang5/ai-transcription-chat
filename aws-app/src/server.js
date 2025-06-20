/**
 * バックエンドサーバー
 * フロントエンドとMeilisearchを連携するためのサーバー
 */

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const meilisearchIntegration = require('./meilisearch-integration');

// 環境変数
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, '../uploads');
const MEILISEARCH_HOST = process.env.MEILISEARCH_HOST || 'http://localhost:7700';
const MEILISEARCH_API_KEY = process.env.MEILISEARCH_API_KEY || '';

// アップロードディレクトリの作成
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Expressアプリケーションの作成
const app = express();

// ミドルウェア
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 静的ファイルの提供
app.use(express.static(path.join(__dirname, 'frontend')));

// ファイルアップロード設定
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const uniquePrefix = uuidv4();
    cb(null, `${uniquePrefix}-${file.originalname}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024 // 500MB
  }
});

// ルート
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

// ファイルアップロードAPI
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded'
      });
    }
    
    const file = {
      filePath: req.file.path,
      fileName: req.file.originalname,
      fileType: req.file.mimetype
    };
    
    const options = {
      language: req.body.language || 'ja-JP',
      quality: req.body.quality || 'standard',
      autoTranscribe: req.body.autoTranscribe === 'true'
    };
    
    // Meilisearchでファイルを処理
    const result = await meilisearchIntegration.processUploadedFile(file, options);
    
    res.json({
      success: true,
      file: {
        name: req.file.originalname,
        path: req.file.path,
        size: req.file.size,
        type: req.file.mimetype
      },
      ...result
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// YouTube URL処理API
app.post('/api/youtube', async (req, res) => {
  try {
    const { url, language, quality } = req.body;
    
    if (!url) {
      return res.status(400).json({
        success: false,
        error: 'URL is required'
      });
    }
    
    const options = {
      language: language || 'ja-JP',
      quality: quality || 'standard'
    };
    
    // Meilisearchで動画を処理
    const result = await meilisearchIntegration.processYoutubeUrl(url, options);
    
    res.json({
      success: true,
      url,
      ...result
    });
  } catch (error) {
    console.error('YouTube processing error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// URLリスト処理API
app.post('/api/url-list', async (req, res) => {
  try {
    const { content, language, quality } = req.body;
    
    if (!content) {
      return res.status(400).json({
        success: false,
        error: 'Content is required'
      });
    }
    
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
      return res.status(400).json({
        success: false,
        error: 'No valid URLs found'
      });
    }
    
    const options = {
      language: language || 'ja-JP',
      quality: quality || 'standard'
    };
    
    // YouTubeのURLを抽出
    const youtubeUrls = urls.filter(url => {
      try {
        const urlObj = new URL(url);
        return urlObj.hostname.includes('youtube.com') || urlObj.hostname === 'youtu.be';
      } catch (e) {
        return false;
      }
    });
    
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
        await meilisearchIntegration.processYoutubeUrl(url, options);
        results.processed++;
      } catch (error) {
        console.error(`Failed to process YouTube URL: ${url}`, error);
        results.failed++;
      }
    }
    
    res.json({
      success: true,
      results
    });
  } catch (error) {
    console.error('URL list processing error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// 検索API
app.post('/api/search', async (req, res) => {
  try {
    const { query, limit, offset, filter, indexes } = req.body;
    
    if (!query) {
      return res.status(400).json({
        success: false,
        error: 'Query is required'
      });
    }
    
    const options = {
      limit: limit || 10,
      offset: offset || 0,
      filter,
      indexes
    };
    
    // Meilisearchで検索
    const results = await meilisearchIntegration.search(query, options);
    
    res.json({
      success: true,
      ...results
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// Meilisearch初期化API
app.post('/api/meilisearch/init', async (req, res) => {
  try {
    const result = await meilisearchIntegration.initializeMeilisearch();
    
    res.json({
      success: result,
      message: result ? 'Meilisearch initialized successfully' : 'Failed to initialize Meilisearch'
    });
  } catch (error) {
    console.error('Meilisearch initialization error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// サーバー起動
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Frontend: http://localhost:${PORT}`);
  console.log(`Meilisearch: ${MEILISEARCH_HOST}`);
  
  // Meilisearchの初期化
  meilisearchIntegration.initializeMeilisearch()
    .then(result => {
      if (result) {
        console.log('Meilisearch indexes initialized successfully');
      } else {
        console.warn('Failed to initialize Meilisearch indexes');
      }
    })
    .catch(error => {
      console.error('Meilisearch initialization error:', error);
    });
});