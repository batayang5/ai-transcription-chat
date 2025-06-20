#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { TranscriptionStack } from '../stacks/transcription-stack';
import { StorageStack } from '../stacks/storage-stack';
import { ApiStack } from '../stacks/api-stack';
import { KnowledgeBaseStack } from '../stacks/knowledge-base-stack';
import { ApiKnowledgeBaseStack } from '../stacks/api-kb-stack';

const app = new cdk.App();

// 環境変数から取得するか、デフォルト値を使用
const env = { 
  account: process.env.CDK_DEFAULT_ACCOUNT || '123456789012', 
  region: process.env.CDK_DEFAULT_REGION || 'us-east-1'
};

// ストレージスタック（S3バケットなど）
const storageStack = new StorageStack(app, 'YouTubeTranscriptionStorage', { env });

// 文字起こしスタック（Lambda関数など）
const transcriptionStack = new TranscriptionStack(app, 'YouTubeTranscription', {
  env,
  bucketName: storageStack.bucketName
});

// APIスタック（API Gateway）
const apiStack = new ApiStack(app, 'YouTubeTranscriptionApi', {
  env,
  transcriptionFunction: transcriptionStack.transcriptionFunction,
  chatFunction: transcriptionStack.chatFunction
});

// Knowledge Baseスタック（Bedrock Knowledge Base）
const knowledgeBaseStack = new KnowledgeBaseStack(app, 'YouTubeTranscriptionKnowledgeBase', {
  env,
  bucketName: storageStack.bucketName
});

// Knowledge Base APIスタック（API Gateway）
const apiKbStack = new ApiKnowledgeBaseStack(app, 'YouTubeTranscriptionKnowledgeBaseApi', {
  env,
  addDocumentFunction: knowledgeBaseStack.addDocumentFunction,
  retrieveFunction: knowledgeBaseStack.retrieveFunction,
  retrieveAndGenerateFunction: knowledgeBaseStack.retrieveAndGenerateFunction,
  chatFunction: knowledgeBaseStack.chatFunction,
  startIngestionJobFunction: knowledgeBaseStack.startIngestionJobFunction,
  getIngestionJobStatusFunction: knowledgeBaseStack.getIngestionJobStatusFunction
});

app.synth();