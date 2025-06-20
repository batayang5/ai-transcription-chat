# AI文字起こし＆チャットアシスタント CDK

このディレクトリには、AI文字起こし＆チャットアシスタントのAWSインフラストラクチャをデプロイするためのCDK（Cloud Development Kit）コードが含まれています。

## 前提条件

- Node.js (v14以上)
- AWS CLI (設定済み)
- AWS CDK (v2)

## セットアップ

1. 依存関係のインストール:

```bash
npm install
```

2. TypeScriptのコンパイル:

```bash
npm run build
```

3. CDKブートストラップ（初回のみ）:

```bash
cdk bootstrap aws://ACCOUNT_ID/REGION
```

## デプロイ

すべてのスタックをデプロイ:

```bash
cdk deploy --all
```

特定のスタックのみデプロイ:

```bash
cdk deploy YouTubeTranscriptionStorage
cdk deploy YouTubeTranscription
cdk deploy YouTubeTranscriptionApi
cdk deploy YouTubeTranscriptionKnowledgeBase
cdk deploy YouTubeTranscriptionKnowledgeBaseApi
```

## スタック構成

- **StorageStack**: S3バケットなどのストレージリソース
- **TranscriptionStack**: 文字起こしとチャット用のLambda関数
- **ApiStack**: API Gateway設定
- **KnowledgeBaseStack**: Bedrock Knowledge Base関連のリソース
- **ApiKnowledgeBaseStack**: Knowledge Base用のAPI Gateway設定

## 環境変数

- `CDK_DEFAULT_ACCOUNT`: AWSアカウントID
- `CDK_DEFAULT_REGION`: AWSリージョン

## 削除

すべてのスタックを削除:

```bash
cdk destroy --all
```