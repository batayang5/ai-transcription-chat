/**
 * チャット関連のユーティリティ関数
 */
export const formatChatHistory = (messages: any[]): string => {
  return messages.map(msg => `${msg.role}: ${msg.content}`).join('\n\n');
};