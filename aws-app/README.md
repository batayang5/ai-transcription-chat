# AWS実装: YouTube文字起こしとRAGチャット

このディレクトリには、AWS上で動作するYouTube文字起こしとRAGチャットアプリケーションの実装が含まれています。

## 使用しているAWSサービス

- **Amazon Transcribe**: 高精度な文字起こし
- **Amazon Bedrock**: RAGチャット機能
- **Amazon S3**: ファイル保存
- **AWS Lambda**: サーバーレス処理
- **Amazon API Gateway**: RESTful API

## コスト最適化

以下の方法でコストを最小限に抑えています：

1. **AWS無料枠の最大活用**
   - Lambda: 月100万リクエスト無料
   - S3: 5GB無料
   - API Gateway: 月100万リクエスト無料

2. **使用量ベースの課金**
   - 使用した分だけ支払い
   - 自動スケーリングによるリソース最適化

3. **ライフサイクルポリシー**
   - 古いファイルの自動削除
   - ストレージコストの最適化

## ディレクトリ構造

```
aws-app/
├── src/
│   ├── transcribe/    # Amazon Transcribe実装
│   ├── bedrock/       # Amazon Bedrock実装
│   ├── utils/         # ユーティリティ関数
│   └── lambda/        # Lambda関数
├── cdk/               # インフラコード
│   ├── app.ts         # CDKアプリケーション
│   └── stacks/        # CDKスタック
└── tests/             # テストコード
```

## デプロイ方法

### 前提条件

- AWS CLIがインストールされていること
- AWS CDKがインストールされていること
- AWSアカウントが設定されていること

### デプロイ手順

1. 依存関係をインストール

```bash
npm install
```

2. CDKをブートストラップ（初回のみ）

```bash
npx cdk bootstrap
```

3. デプロイ

```bash
npx cdk deploy --all
```

## 使用方法

デプロイ後、API GatewayのエンドポイントURLが出力されます。このURLを使用して、以下のAPIを呼び出すことができます：

### 文字起こしAPI

```
POST /transcription/youtube
```

リクエスト例：

```json
{
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "language": "ja-JP",
  "quality": "standard"
}
```

### チャットAPI

```
POST /chat
```

リクエスト例：

```json
{
  "message": "この動画の内容を要約してください",
  "transcriptionKey": "transcriptions/job-123.json",
  "messages": [
    {
      "role": "user",
      "content": "こんにちは"
    },
    {
      "role": "assistant",
      "content": "こんにちは、どのようにお手伝いできますか？"
    }
  ]
}
```

## 設定

環境変数で以下の設定が可能です：

- `BUCKET_NAME`: S3バケット名
- `REGION`: AWSリージョン
- `MODEL_ID`: Bedrockモデル名