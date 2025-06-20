import { 
  BedrockRuntimeClient, 
  InvokeModelCommand 
} from '@aws-sdk/client-bedrock-runtime';

// ChatServiceのインターフェースと型定義
interface ChatMessage {
  role: string;
  content: string;
  id?: string;
  timestamp?: Date;
}

enum ChatRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  model?: string;
}

interface ChatResponse {
  message: ChatMessage;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  metadata?: Record<string, any>;
}

interface ChatService {
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse>;
  chatWithContext(messages: ChatMessage[], context: string[], options?: ChatOptions): Promise<ChatResponse>;
}

/**
 * Amazon Bedrockを使用したチャットサービス
 */
export class AWSBedrockChatService implements ChatService {
  private bedrockClient: BedrockRuntimeClient;
  private defaultModel: string;
  private region: string;

  /**
   * コンストラクタ
   * @param region AWSリージョン
   * @param defaultModel デフォルトのモデルID
   */
  constructor(region: string = 'us-east-1', defaultModel: string = 'anthropic.claude-3-sonnet-20240229-v1:0') {
    this.region = region;
    this.defaultModel = defaultModel;
    this.bedrockClient = new BedrockRuntimeClient({ region });
  }

  /**
   * チャットメッセージに応答する
   * @param messages これまでのメッセージ履歴
   * @param options チャットオプション
   * @returns チャット応答
   */
  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse> {
    const model = options?.model || this.defaultModel;
    const temperature = options?.temperature || 0.7;
    const maxTokens = options?.maxTokens || 2000;
    
    // モデルに応じてリクエストを構築
    let requestBody: any;
    
    if (model.startsWith('anthropic.claude')) {
      // Claude用のリクエスト形式
      requestBody = {
        anthropic_version: "bedrock-2023-05-31",
        max_tokens: maxTokens,
        temperature: temperature,
        messages: messages.map(msg => ({
          role: msg.role.toLowerCase(),
          content: msg.content
        }))
      };
      
      if (options?.systemPrompt) {
        requestBody.system = options.systemPrompt;
      }
    } else if (model.startsWith('amazon.titan')) {
      // Titan用のリクエスト形式
      requestBody = {
        inputText: this.formatMessagesForTitan(messages, options?.systemPrompt),
        textGenerationConfig: {
          maxTokenCount: maxTokens,
          temperature: temperature,
          topP: 0.9
        }
      };
    } else {
      throw new Error(`Unsupported model: ${model}`);
    }
    
    // モデルを呼び出す
    const command = new InvokeModelCommand({
      modelId: model,
      body: JSON.stringify(requestBody)
    });
    
    const response = await this.bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));
    
    // モデルに応じてレスポンスを解析
    let content = '';
    let usage: { promptTokens: number; completionTokens: number; totalTokens: number } | undefined;
    
    if (model.startsWith('anthropic.claude')) {
      content = responseBody.content[0].text;
      usage = {
        promptTokens: responseBody.usage?.input_tokens || 0,
        completionTokens: responseBody.usage?.output_tokens || 0,
        totalTokens: (responseBody.usage?.input_tokens || 0) + (responseBody.usage?.output_tokens || 0)
      };
    } else if (model.startsWith('amazon.titan')) {
      content = responseBody.results[0].outputText;
      // Titanはトークン使用量を返さない
    }
    
    return {
      message: {
        role: ChatRole.ASSISTANT,
        content,
        timestamp: new Date()
      },
      usage,
      metadata: {
        model,
        region: this.region
      }
    };
  }

  /**
   * RAGコンテキストを使用してチャットメッセージに応答する
   * @param messages これまでのメッセージ履歴
   * @param context RAGコンテキスト
   * @param options チャットオプション
   * @returns チャット応答
   */
  async chatWithContext(messages: ChatMessage[], context: string[], options?: ChatOptions): Promise<ChatResponse> {
    // コンテキストを含むシステムプロンプトを作成
    const contextText = context.join('\n\n');
    const systemPrompt = options?.systemPrompt || '';
    const enhancedSystemPrompt = `${systemPrompt}\n\n以下は関連する情報です。この情報を参考にして質問に答えてください。\n\n${contextText}`;
    
    // 拡張したオプションでチャットを実行
    const enhancedOptions = {
      ...options,
      systemPrompt: enhancedSystemPrompt
    };
    
    return this.chat(messages, enhancedOptions);
  }

  /**
   * メッセージをTitan用の形式にフォーマットする
   * @param messages メッセージ履歴
   * @param systemPrompt システムプロンプト
   * @returns フォーマットされたテキスト
   */
  private formatMessagesForTitan(messages: ChatMessage[], systemPrompt?: string): string {
    let formattedText = '';
    
    if (systemPrompt) {
      formattedText += `System: ${systemPrompt}\n\n`;
    }
    
    for (const message of messages) {
      const role = message.role === ChatRole.USER ? 'User' : 
                  message.role === ChatRole.ASSISTANT ? 'Assistant' : 
                  'System';
      
      formattedText += `${role}: ${message.content}\n\n`;
    }
    
    formattedText += 'Assistant: ';
    
    return formattedText;
  }
}

// エクスポート
export { ChatMessage, ChatRole, ChatOptions, ChatResponse, ChatService };