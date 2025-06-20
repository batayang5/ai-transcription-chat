import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as iam from 'aws-cdk-lib/aws-iam';

export class StorageStack extends cdk.Stack {
  public readonly bucket: s3.Bucket;
  public readonly bucketName: string;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // S3バケットの作成
    this.bucket = new s3.Bucket(this, 'TranscriptionBucket', {
      versioned: false,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      cors: [
        {
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.POST,
            s3.HttpMethods.PUT,
            s3.HttpMethods.DELETE,
          ],
          allowedOrigins: ['*'],
          allowedHeaders: ['*'],
        },
      ],
      lifecycleRules: [
        {
          expiration: cdk.Duration.days(30),
          prefix: 'temp/',
        },
      ],
    });

    // バケット名をエクスポート
    this.bucketName = this.bucket.bucketName;
    new cdk.CfnOutput(this, 'BucketName', {
      value: this.bucketName,
      description: 'The name of the S3 bucket',
      exportName: 'TranscriptionBucketName',
    });

    // バケットARNをエクスポート
    new cdk.CfnOutput(this, 'BucketArn', {
      value: this.bucket.bucketArn,
      description: 'The ARN of the S3 bucket',
      exportName: 'TranscriptionBucketArn',
    });
  }
}