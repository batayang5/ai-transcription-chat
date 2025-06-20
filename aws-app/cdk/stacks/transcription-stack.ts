import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as path from 'path';

export interface TranscriptionStackProps extends cdk.StackProps {
  bucketName: string;
}

export class TranscriptionStack extends cdk.Stack {
  public readonly transcriptionFunction: lambda.Function;
  public readonly chatFunction: lambda.Function;

  constructor(scope: Construct, id: string, props: TranscriptionStackProps) {
    super(scope, id, props);

    // S3バケットの参照
    const bucket = s3.Bucket.fromBucketName(this, 'ImportedBucket', props.bucketName);

    // 文字起こし用Lambda関数
    this.transcriptionFunction = new lambda.Function(this, 'TranscriptionFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'transcription.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/lambda')),
      timeout: cdk.Duration.minutes(5),
      memorySize: 256,
      environment: {
        BUCKET_NAME: props.bucketName,
        REGION: this.region
      }
    });

    // チャット用Lambda関数
    this.chatFunction = new lambda.Function(this, 'ChatFunction', {
      runtime: lambda.Runtime.NODEJS_18_X,
      handler: 'chat.handler',
      code: lambda.Code.fromAsset(path.join(__dirname, '../../dist/lambda')),
      timeout: cdk.Duration.minutes(1),
      memorySize: 256,
      environment: {
        BUCKET_NAME: props.bucketName,
        REGION: this.region
      }
    });

    // S3アクセス権限
    bucket.grantReadWrite(this.transcriptionFunction);
    bucket.grantRead(this.chatFunction);

    // Transcribeアクセス権限
    this.transcriptionFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'transcribe:StartTranscriptionJob',
          'transcribe:GetTranscriptionJob',
          'transcribe:ListTranscriptionJobs'
        ],
        resources: ['*']
      })
    );

    // Bedrockアクセス権限
    this.chatFunction.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'bedrock:InvokeModel',
          'bedrock:GetFoundationModel',
          'bedrock:ListFoundationModels'
        ],
        resources: ['*']
      })
    );

    // 出力
    new cdk.CfnOutput(this, 'TranscriptionFunctionArn', {
      value: this.transcriptionFunction.functionArn,
      description: 'The ARN of the transcription Lambda function',
      exportName: 'TranscriptionFunctionArn'
    });

    new cdk.CfnOutput(this, 'ChatFunctionArn', {
      value: this.chatFunction.functionArn,
      description: 'The ARN of the chat Lambda function',
      exportName: 'TranscriptionChatFunctionArn'
    });
  }
}