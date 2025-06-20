import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as path from 'path';

export interface KnowledgeBaseStackProps extends cdk.StackProps {
  bucketName: string;
}

export class KnowledgeBaseStack extends cdk.Stack {
  public readonly addDocumentFunction: lambda.Function;
  public readonly retrieveFunction: lambda.Function;
  public readonly retrieveAndGenerateFunction: lambda.Function;
  public readonly chatFunction: lambda.Function;
  public readonly startIngestionJobFunction: lambda.Function;
  public readonly getIngestionJobStatusFunction: lambda.Function;

  constructor(scope: Construct, id: string, props: KnowledgeBaseStackProps) {
    super(scope, id, props);

    // S3バケットの参照
    const bucket = s3.Bucket.fromBucketName(this, 'ImportedBucket', props.bucketName);

    // Lambda関数の共通設定
    const lambdaEnvironment = {
      BUCKET_NAME: props.bucketName,
      REGION: this.region,
      KNOWLEDGE_BASE_ID: '',
      DATA_SOURCE_ID: ''
    };

    // Lambda実行ロール
    const lambdaRole = new iam.Role(this, 'KnowledgeBaseLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AWSLambdaBasicExecutionRole')
      ]
    });

    // S3アクセス権限
    bucket.grantReadWrite(lambdaRole);

    // Bedrock権限
    lambdaRole.addToPolicy(
      new iam.PolicyStatement({
        actions: [
          'bedrock:InvokeModel',
          'bedrock:GetFoundationModel',
          'bedrock:ListFoundationModels',
          'bedrock-agent:CreateKnowledgeBase',
          'bedrock-agent:GetKnowledgeBase',
          'bedrock-agent:ListKnowledgeBases',
          'bedrock-agent:CreateDataSource',
          'bedrock-agent:GetDataSource',
          'bedrock-agent:ListDataSources',
          'bedrock-agent:StartIngestionJob',
          'bedrock-agent:GetIngestionJob',
          'bedrock-agent:Retrieve',
          'bedrock-agent:RetrieveAndGenerate'
        ],
        resources: ['*']
      })
    );

    // ドキュメント追加Lambda関数
    this.addDocumentFunction = new lambda.Function(this, 'AddDocumentFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'knowledge-base-lambda.addDocumentHandler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/bedrock-kb')),
      timeout: cdk.Duration.minutes(1),
      memorySize: 256,
      environment: lambdaEnvironment,
      role: lambdaRole
    });

    // 検索Lambda関数
    this.retrieveFunction = new lambda.Function(this, 'RetrieveFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'knowledge-base-lambda.retrieveHandler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/bedrock-kb')),
      timeout: cdk.Duration.minutes(1),
      memorySize: 256,
      environment: lambdaEnvironment,
      role: lambdaRole
    });

    // 検索と生成Lambda関数
    this.retrieveAndGenerateFunction = new lambda.Function(this, 'RetrieveAndGenerateFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'knowledge-base-lambda.retrieveAndGenerateHandler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/bedrock-kb')),
      timeout: cdk.Duration.minutes(1),
      memorySize: 256,
      environment: lambdaEnvironment,
      role: lambdaRole
    });

    // チャットLambda関数
    this.chatFunction = new lambda.Function(this, 'ChatFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'knowledge-base-lambda.chatHandler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/bedrock-kb')),
      timeout: cdk.Duration.minutes(1),
      memorySize: 256,
      environment: lambdaEnvironment,
      role: lambdaRole
    });

    // 取り込みジョブ開始Lambda関数
    this.startIngestionJobFunction = new lambda.Function(this, 'StartIngestionJobFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'knowledge-base-lambda.startIngestionJobHandler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/bedrock-kb')),
      timeout: cdk.Duration.minutes(1),
      memorySize: 256,
      environment: lambdaEnvironment,
      role: lambdaRole
    });

    // 取り込みジョブステータス取得Lambda関数
    this.getIngestionJobStatusFunction = new lambda.Function(this, 'GetIngestionJobStatusFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'knowledge-base-lambda.getIngestionJobStatusHandler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/bedrock-kb')),
      timeout: cdk.Duration.minutes(1),
      memorySize: 256,
      environment: lambdaEnvironment,
      role: lambdaRole
    });

    // 出力
    new cdk.CfnOutput(this, 'AddDocumentFunctionArn', {
      value: this.addDocumentFunction.functionArn,
      description: 'The ARN of the add document Lambda function',
      exportName: 'AddDocumentFunctionArn'
    });

    new cdk.CfnOutput(this, 'RetrieveFunctionArn', {
      value: this.retrieveFunction.functionArn,
      description: 'The ARN of the retrieve Lambda function',
      exportName: 'RetrieveFunctionArn'
    });

    new cdk.CfnOutput(this, 'RetrieveAndGenerateFunctionArn', {
      value: this.retrieveAndGenerateFunction.functionArn,
      description: 'The ARN of the retrieve and generate Lambda function',
      exportName: 'RetrieveAndGenerateFunctionArn'
    });

    new cdk.CfnOutput(this, 'ChatFunctionArn', {
      value: this.chatFunction.functionArn,
      description: 'The ARN of the chat Lambda function',
      exportName: 'ChatFunctionArn'
    });

    new cdk.CfnOutput(this, 'StartIngestionJobFunctionArn', {
      value: this.startIngestionJobFunction.functionArn,
      description: 'The ARN of the start ingestion job Lambda function',
      exportName: 'StartIngestionJobFunctionArn'
    });

    new cdk.CfnOutput(this, 'GetIngestionJobStatusFunctionArn', {
      value: this.getIngestionJobStatusFunction.functionArn,
      description: 'The ARN of the get ingestion job status Lambda function',
      exportName: 'GetIngestionJobStatusFunctionArn'
    });
  }
}