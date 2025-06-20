import { ChatMessage, ChatOptions, ChatResponse } from '../types';

/**
 * チャットサービスのインターフェース
 */
export interface ChatService {
  /**
   * チャットメッセージに応答する
   * @param messages これまでのメッセージ履歴
   * @param options チャットオプション
   * @returns チャット応答
   */
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<ChatResponse>;
  
  /**
   * RAGコンテキストを使用してチャットメッセージに応答する
   * @param messages これまでのメッセージ履歴
   * @param context RAGコンテキスト
   * @param options チャットオプション
   * @returns チャット応答
   */
  chatWithContext(messages: ChatMessage[], context: string[], options?: ChatOptions): Promise<ChatResponse>;
}