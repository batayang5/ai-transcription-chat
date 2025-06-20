import { 
  BedrockAgentClient, 
  CreateKnowledgeBaseCommand,
  GetKnowledgeBaseCommand,
  ListKnowledgeBasesCommand,
  DeleteKnowledgeBaseCommand,
  CreateDataSourceCommand,
  GetDataSourceCommand,
  ListDataSourcesCommand,
  DeleteDataSourceCommand,
  StartIngestionJobCommand,
  GetIngestionJobCommand,
  RetrieveCommand,
  RetrieveAndGenerateCommand,
  KnowledgeBaseStatus,
  DataSourceStatus,
  IngestionJobStatus,
  VectorIngestionConfiguration,
  ChunkingConfiguration,
  ParsingConfiguration
} from "@aws-sdk/client-bedrock-agent";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

/**
 * Bedrock Knowledge Base サービス
 * Amazon Bedrock Knowledge Base を使用した知識ベース管理
 */
export class BedrockKnowledgeBaseService {
  private bedrockAgentClient: BedrockAgentClient;
  private s3Client: S3Client;
  private knowledgeBaseId: string | null = null;
  private knowledgeBaseArn: string | null = null;
  private dataSourceId: string | null = null;
  private bucketName: string;
  private region: string;

  /**
   * コンストラクタ
   * @param bucketName S3バケット名
   * @param region AWSリージョン
   * @param knowledgeBaseId 既存の知識ベースID（オプション）
   */
  constructor(bucketName: string, region: string = 'us-east-1', knowledgeBaseId?: string) {
    this.bucketName = bucketName;
    this.region = region;
    this.bedrockAgentClient = new BedrockAgentClient({ region });
    this.s3Client = new S3Client({ region });
    
    if (knowledgeBaseId) {
      this.knowledgeBaseId = knowledgeBaseId;
    }
  }

  /**
   * 知識ベースを初期化
   * @param name 知識ベース名
   * @param description 説明
   * @returns 知識ベースID
   */
  async initializeKnowledgeBase(name: string, description: string): Promise<string> {
    try {
      // 既存の知識ベースを確認
      if (this.knowledgeBaseId) {
        try {
          const existingKb = await this.bedrockAgentClient.send(
            new GetKnowledgeBaseCommand({
              knowledgeBaseId: this.knowledgeBaseId
            })
          );
          
          if (existingKb.knowledgeBase?.status === KnowledgeBaseStatus.ACTIVE) {
            console.log(`Using existing knowledge base: ${this.knowledgeBaseId}`);
            this.knowledgeBaseArn = existingKb.knowledgeBase.knowledgeBaseArn;
            return this.knowledgeBaseId;
          }
        } catch (error) {
          console.warn(`Failed to get existing knowledge base: ${error}`);
          this.knowledgeBaseId = null;
        }
      }
      
      // 新しい知識ベースを作成
      const createKbResponse = await this.bedrockAgentClient.send(
        new CreateKnowledgeBaseCommand({
          name,
          description,
          roleArn: `arn:aws:iam::${process.env.AWS_ACCOUNT_ID}:role/BedrockKnowledgeBaseRole`,
          knowledgeBaseConfiguration: {
            type: "VECTOR",
            vectorKnowledgeBaseConfiguration: {
              embeddingModelArn: `arn:aws:bedrock:${this.region}::foundation-model/amazon.titan-embed-text-v1`
            }
          }
        })
      );
      
      this.knowledgeBaseId = createKbResponse.knowledgeBase?.knowledgeBaseId || null;
      this.knowledgeBaseArn = createKbResponse.knowledgeBase?.knowledgeBaseArn || null;
      
      console.log(`Created new knowledge base: ${this.knowledgeBaseId}`);
      return this.knowledgeBaseId || '';
      
    } catch (error) {
      console.error('Failed to initialize knowledge base:', error);
      throw error;
    }
  }

  /**
   * データソースを作成
   * @param name データソース名
   * @param description 説明
   * @param s3Prefix S3プレフィックス
   * @returns データソースID
   */
  async createDataSource(name: string, description: string, s3Prefix: string = 'knowledge/'): Promise<string> {
    try {
      if (!this.knowledgeBaseId) {
        throw new Error('Knowledge base not initialized');
      }
      
      // データソースを作成
      const createDsResponse = await this.bedrockAgentClient.send(
        new CreateDataSourceCommand({
          knowledgeBaseId: this.knowledgeBaseId,
          name,
          description,
          dataSourceConfiguration: {
            type: "S3",
            s3Configuration: {
              bucketArn: `arn:aws:s3:::${this.bucketName}`,
              inclusionPrefixes: [s3Prefix]
            }
          },
          vectorIngestionConfiguration: this.getVectorIngestionConfig()
        })
      );
      
      this.dataSourceId = createDsResponse.dataSource?.dataSourceId || null;
      console.log(`Created data source: ${this.dataSourceId}`);
      
      return this.dataSourceId || '';
      
    } catch (error) {
      console.error('Failed to create data source:', error);
      throw error;
    }
  }

  /**
   * 取り込みジョブを開始
   * @returns 取り込みジョブID
   */
  async startIngestionJob(): Promise<string> {
    try {
      if (!this.knowledgeBaseId || !this.dataSourceId) {
        throw new Error('Knowledge base or data source not initialized');
      }
      
      const startIngestionResponse = await this.bedrockAgentClient.send(
        new StartIngestionJobCommand({
          knowledgeBaseId: this.knowledgeBaseId,
          dataSourceId: this.dataSourceId
        })
      );
      
      const ingestionJobId = startIngestionResponse.ingestionJob?.ingestionJobId || '';
      console.log(`Started ingestion job: ${ingestionJobId}`);
      
      return ingestionJobId;
      
    } catch (error) {
      console.error('Failed to start ingestion job:', error);
      throw error;
    }
  }

  /**
   * 取り込みジョブのステータスを取得
   * @param ingestionJobId 取り込みジョブID
   * @returns ジョブステータス
   */
  async getIngestionJobStatus(ingestionJobId: string): Promise<IngestionJobStatus | null> {
    try {
      if (!this.knowledgeBaseId || !this.dataSourceId) {
        throw new Error('Knowledge base or data source not initialized');
      }
      
      const jobResponse = await this.bedrockAgentClient.send(
        new GetIngestionJobCommand({
          knowledgeBaseId: this.knowledgeBaseId,
          dataSourceId: this.dataSourceId,
          ingestionJobId
        })
      );
      
      return jobResponse.ingestionJob?.status || null;
      
    } catch (error) {
      console.error('Failed to get ingestion job status:', error);
      return null;
    }
  }

  /**
   * ドキュメントをS3にアップロードして知識ベースに追加
   * @param content ドキュメント内容
   * @param fileName ファイル名
   * @param metadata メタデータ
   * @returns S3キー
   */
  async addDocument(content: string, fileName: string, metadata: Record<string, string> = {}): Promise<string> {
    try {
      // S3キーを生成
      const s3Key = `knowledge/${Date.now()}_${fileName}`;
      
      // S3にアップロード
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: s3Key,
          Body: content,
          ContentType: 'text/plain',
          Metadata: metadata
        })
      );
      
      console.log(`Uploaded document to S3: ${s3Key}`);
      
      // 取り込みジョブを開始（オプション）
      // await this.startIngestionJob();
      
      return s3Key;
      
    } catch (error) {
      console.error('Failed to add document:', error);
      throw error;
    }
  }

  /**
   * 知識ベースから情報を検索
   * @param query 検索クエリ
   * @param maxResults 最大結果数
   * @returns 検索結果
   */
  async retrieveFromKnowledgeBase(query: string, maxResults: number = 5): Promise<any[]> {
    try {
      if (!this.knowledgeBaseId) {
        throw new Error('Knowledge base not initialized');
      }
      
      const retrieveResponse = await this.bedrockAgentClient.send(
        new RetrieveCommand({
          knowledgeBaseId: this.knowledgeBaseId,
          retrievalQuery: {
            text: query
          },
          retrievalConfiguration: {
            vectorSearchConfiguration: {
              numberOfResults: maxResults
            }
          }
        })
      );
      
      return retrieveResponse.retrievalResults || [];
      
    } catch (error) {
      console.error('Failed to retrieve from knowledge base:', error);
      return [];
    }
  }

  /**
   * 知識ベースから情報を検索し、生成AIで回答を生成
   * @param query 検索クエリ
   * @param modelId モデルID
   * @param maxResults 最大結果数
   * @returns 生成された回答
   */
  async retrieveAndGenerate(query: string, modelId: string = 'anthropic.claude-3-sonnet-20240229-v1:0', maxResults: number = 5): Promise<any> {
    try {
      if (!this.knowledgeBaseId) {
        throw new Error('Knowledge base not initialized');
      }
      
      const retrieveAndGenResponse = await this.bedrockAgentClient.send(
        new RetrieveAndGenerateCommand({
          input: {
            text: query
          },
          retrieveAndGenerateConfiguration: {
            knowledgeBaseConfiguration: {
              knowledgeBaseId: this.knowledgeBaseId,
              modelArn: `arn:aws:bedrock:${this.region}::foundation-model/${modelId}`,
              retrievalConfiguration: {
                vectorSearchConfiguration: {
                  numberOfResults: maxResults
                }
              }
            }
          }
        })
      );
      
      return retrieveAndGenResponse.output || {};
      
    } catch (error) {
      console.error('Failed to retrieve and generate:', error);
      throw error;
    }
  }

  /**
   * ベクトル取り込み設定を取得
   * @returns ベクトル取り込み設定
   */
  private getVectorIngestionConfig(): VectorIngestionConfiguration {
    return {
      chunkingConfiguration: this.getChunkingConfig(),
      parsingConfiguration: this.getParsingConfig()
    };
  }

  /**
   * チャンキング設定を取得
   * @returns チャンキング設定
   */
  private getChunkingConfig(): ChunkingConfiguration {
    return {
      chunkingStrategy: "FIXED_SIZE",
      fixedSizeChunkingConfiguration: {
        maxTokens: 300,
        overlapPercentage: 10
      }
    };
  }

  /**
   * パース設定を取得
   * @returns パース設定
   */
  private getParsingConfig(): ParsingConfiguration {
    return {
      textDocumentParsingConfiguration: {
        titleKeyName: "title",
        contentKeyName: "content"
      }
    };
  }
}

// エクスポート
export default BedrockKnowledgeBaseService;