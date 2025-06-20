import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';

export interface ApiKnowledgeBaseStackProps extends cdk.StackProps {
  addDocumentFunction: lambda.Function;
  retrieveFunction: lambda.Function;
  retrieveAndGenerateFunction: lambda.Function;
  chatFunction: lambda.Function;
  startIngestionJobFunction: lambda.Function;
  getIngestionJobStatusFunction: lambda.Function;
}

export class ApiKnowledgeBaseStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: ApiKnowledgeBaseStackProps) {
    super(scope, id, props);

    // API Gateway
    this.api = new apigateway.RestApi(this, 'KnowledgeBaseApi', {
      restApiName: 'Knowledge Base API',
      description: 'API for Bedrock Knowledge Base',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: apigateway.Cors.DEFAULT_HEADERS
      }
    });

    // API Key
    const apiKey = this.api.addApiKey('ApiKey');
    
    // Usage Plan
    const usagePlan = this.api.addUsagePlan('UsagePlan', {
      name: 'Knowledge Base API Usage Plan',
      throttle: {
        rateLimit: 10,
        burstLimit: 20
      },
      quota: {
        limit: 1000,
        period: apigateway.Period.DAY
      }
    });
    
    usagePlan.addApiKey(apiKey);
    usagePlan.addApiStage({
      stage: this.api.deploymentStage
    });

    // Knowledge Base リソース
    const knowledgeBaseResource = this.api.root.addResource('knowledge');

    // ドキュメント追加エンドポイント
    const addDocumentResource = knowledgeBaseResource.addResource('document');
    addDocumentResource.addMethod('POST', new apigateway.LambdaIntegration(props.addDocumentFunction), {
      apiKeyRequired: true
    });

    // 検索エンドポイント
    const retrieveResource = knowledgeBaseResource.addResource('retrieve');
    retrieveResource.addMethod('POST', new apigateway.LambdaIntegration(props.retrieveFunction), {
      apiKeyRequired: true
    });

    // 検索と生成エンドポイント
    const retrieveAndGenerateResource = knowledgeBaseResource.addResource('retrieve-and-generate');
    retrieveAndGenerateResource.addMethod('POST', new apigateway.LambdaIntegration(props.retrieveAndGenerateFunction), {
      apiKeyRequired: true
    });

    // チャットエンドポイント
    const chatResource = this.api.root.addResource('kb-chat');
    chatResource.addMethod('POST', new apigateway.LambdaIntegration(props.chatFunction), {
      apiKeyRequired: true
    });

    // 取り込みジョブ関連エンドポイント
    const ingestionResource = knowledgeBaseResource.addResource('ingestion');
    
    // 取り込みジョブ開始エンドポイント
    const startIngestionResource = ingestionResource.addResource('start');
    startIngestionResource.addMethod('POST', new apigateway.LambdaIntegration(props.startIngestionJobFunction), {
      apiKeyRequired: true
    });
    
    // 取り込みジョブステータス取得エンドポイント
    const statusIngestionResource = ingestionResource.addResource('status');
    statusIngestionResource.addMethod('POST', new apigateway.LambdaIntegration(props.getIngestionJobStatusFunction), {
      apiKeyRequired: true
    });

    // 出力
    new cdk.CfnOutput(this, 'ApiUrl', {
      value: this.api.url,
      description: 'The URL of the Knowledge Base API'
    });
    
    new cdk.CfnOutput(this, 'ApiKeyId', {
      value: apiKey.keyId,
      description: 'The ID of the API key'
    });
  }
}