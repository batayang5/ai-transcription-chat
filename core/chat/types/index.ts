/**
 * チャットメッセージの役割
 */
export enum ChatRole {
  USER = 'user',
  ASSISTANT = 'assistant',
  SYSTEM = 'system'
}

/**
 * チャットメッセージ
 */
export interface ChatMessage {
  /**
   * メッセージの役割
   */
  role: ChatRole;
  
  /**
   * メッセージの内容
   */
  content: string;
  
  /**
   * メッセージID
   */
  id?: string;
  
  /**
   * タイムスタンプ
   */
  timestamp?: Date;
}

/**
 * チャットオプション
 */
export interface ChatOptions {
  /**
   * 温度（0-1）
   */
  temperature?: number;
  
  /**
   * 最大トークン数
   */
  maxTokens?: number;
  
  /**
   * システムプロンプト
   */
  systemPrompt?: string;
  
  /**
   * モデル名
   */
  model?: string;
}

/**
 * チャット応答
 */
export interface ChatResponse {
  /**
   * 応答メッセージ
   */
  message: ChatMessage;
  
  /**
   * 使用したトークン数
   */
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  
  /**
   * メタデータ
   */
  metadata?: Record<string, any>;
}