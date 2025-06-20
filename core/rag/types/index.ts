/**
 * ドキュメント
 */
export interface Document {
  /**
   * ドキュメントID
   */
  id: string;
  
  /**
   * ドキュメントの内容
   */
  content: string;
  
  /**
   * メタデータ
   */
  metadata?: Record<string, any>;
  
  /**
   * エンベディング（ベクトル表現）
   */
  embedding?: number[];
  
  /**
   * 作成日時
   */
  createdAt: Date;
  
  /**
   * 更新日時
   */
  updatedAt: Date;
}

/**
 * 検索オプション
 */
export interface SearchOptions {
  /**
   * 返す結果の最大数
   */
  limit?: number;
  
  /**
   * 類似度の閾値（0-1）
   */
  threshold?: number;
  
  /**
   * メタデータによるフィルタリング
   */
  filter?: Record<string, any>;
  
  /**
   * 検索結果に含めるメタデータフィールド
   */
  includeMetadata?: string[];
}

/**
 * 検索結果
 */
export interface SearchResult {
  /**
   * マッチしたドキュメント
   */
  document: Document;
  
  /**
   * 類似度スコア（0-1）
   */
  score: number;
  
  /**
   * マッチした部分のコンテキスト
   */
  context?: string;
}