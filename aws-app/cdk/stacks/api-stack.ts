import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as lambda from 'aws-cdk-lib/aws-lambda';

export interface ApiStackProps extends cdk.StackProps {
  transcriptionFunction: lambda.Function;
  chatFunction: lambda.Function;
}

export class ApiStack extends cdk.Stack {
  public readonly api: apigateway.RestApi;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    // API Gateway
    this.api = new apigateway.RestApi(this, 'TranscriptionApi', {
      restApiName: 'Transcription API',
      description: 'API for YouTube transcription and chat',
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
      name: 'Transcription API Usage Plan',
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

    // 文字起こしリソース
    const transcriptionResource = this.api.root.addResource('transcription');
    
    // YouTube文字起こしエンドポイント
    const youtubeResource = transcriptionResource.addResource('youtube');
    youtubeResource.addMethod('POST', new apigateway.LambdaIntegration(props.transcriptionFunction), {
      apiKeyRequired: true
    });

    // チャットリソース
    const chatResource = this.api.root.addResource('chat');
    chatResource.addMethod('POST', new apigateway.LambdaIntegration(props.chatFunction), {
      apiKeyRequired: true
    });

    // 出力
    new cdk.CfnOutput(this, 'ApiUrl', {
      value: this.api.url,
      description: 'The URL of the API Gateway',
      exportName: 'TranscriptionApiUrl'
    });
    
    new cdk.CfnOutput(this, 'ApiKeyId', {
      value: apiKey.keyId,
      description: 'The ID of the API key',
      exportName: 'TranscriptionApiKeyId'
    });
  }
}