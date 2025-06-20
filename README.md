# AI文字起こし＆チャットアシスタント

ファイルやYouTube動画から文字起こしを行い、その内容に対して質問できるAIアシスタントアプリケーションです。

## 主な機能

- **文字起こし**：YouTube動画、音声ファイル、動画ファイルから文字起こしを行います
- **ファイルアップロード**：PDF、DOC、TXT、YouTubeのURLリストなどをアップロードして知識ベースに追加
- **チャットボット**：文字起こし結果や知識ベースの内容に対して質問できるAIチャット
- **知識ベース**：アップロードされたファイルや文字起こし結果を蓄積し、検索可能にする機能

## 技術スタック

- **フロントエンド**：HTML, CSS, JavaScript, Bootstrap 5
- **バックエンド**：Node.js, Express
- **デスクトップアプリ**：Electron
- **検索エンジン**：Meilisearch
- **文字起こし**：Whisper (ローカル)

## セットアップ方法

### 前提条件

- Node.js 18以上
- Meilisearch
- FFmpeg (動画/音声処理用)
- Whisper (文字起こし用)

### インストール

```bash
# リポジトリをクローン
git clone https://github.com/batayang5/ai-transcription-chat.git
cd ai-transcription-chat

# 依存関係をインストール
npm install

# Meilisearchを起動
# Windowsの場合
meilisearch.exe

# macOS/Linuxの場合
./meilisearch

# 開発サーバーを起動
npm run dev

# または、Electronアプリを起動
npm run start
```

### ビルド

```bash
# Windows版ビルド
npm run build:win

# Linux版ビルド
npm run build:linux

# macOS版ビルド
npm run build:mac
```

## 使用方法

### 文字起こし

1. 「文字起こし」タブを選択
2. YouTube URLを入力するか、ファイルをアップロード
3. 言語と品質を選択
4. 「文字起こし開始」ボタンをクリック
5. 処理が完了すると結果が表示されます

### ファイルアップロード

1. 「アップロード」タブを選択
2. ファイルをドラッグ＆ドロップするか、クリックして選択
3. 「アップロード」ボタンをクリック
4. または、YouTube URLを入力して「処理」ボタンをクリック
5. URLリストを入力して一括処理することも可能

### チャット

1. 「チャット」タブを選択
2. 文字起こし結果を選択
3. 質問を入力して「送信」ボタンをクリック
4. AIアシスタントが回答します

### 知識ベース

1. 「知識ベース」タブを選択
2. アップロードされたファイルや文字起こし結果が表示されます
3. 検索ボックスに検索語を入力して検索
4. アイテムをクリックして詳細を表示

## Meilisearch設定

Meilisearchは高速な全文検索エンジンで、アプリケーションの検索機能を提供します。

### 設定方法

1. Meilisearchをインストールして起動
2. アプリケーションの「アップロード」タブで「Meilisearch設定」セクションを開く
3. ホスト（デフォルト: http://localhost:7700）とAPIキーを設定
4. 「接続テスト」ボタンをクリックして接続を確認

### インデックス

アプリケーションは以下のインデックスを使用します：

- **documents**: PDFやテキストファイルなどのドキュメント
- **transcriptions**: 文字起こし結果
- **youtube_videos**: YouTube動画の情報と文字起こし

## トラブルシューティング

### Meilisearchに接続できない

1. Meilisearchが起動しているか確認
2. ホストとポートが正しいか確認
3. APIキーが正しいか確認

### 文字起こしが失敗する

1. FFmpegがインストールされているか確認
2. Whisperがインストールされているか確認
3. ファイル形式が対応しているか確認

### アプリケーションが起動しない

1. Node.jsのバージョンが18以上か確認
2. 依存関係が正しくインストールされているか確認
3. ログを確認

## 開発者向け情報

### プロジェクト構造

```
D:\0AWS6/
├── aws-app/                 # メインアプリケーション
│   ├── src/
│   │   ├── frontend/        # フロントエンドファイル
│   │   ├── meilisearch-integration.js
│   │   └── server.js        # バックエンドサーバー
│   └── package.json
├── meilisearch.exe          # Meilisearch実行ファイル
├── meilisearch_data/        # Meilisearchデータ
└── README.md
```

### 貢献方法

1. このリポジトリをフォーク
2. 機能ブランチを作成 (`git checkout -b feature/AmazingFeature`)
3. 変更をコミット (`git commit -m 'Add some AmazingFeature'`)
4. ブランチにプッシュ (`git push origin feature/AmazingFeature`)
5. プルリクエストを作成

## ライセンス

MIT License