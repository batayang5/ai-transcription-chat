import { Document, SearchOptions, SearchResult } from '../types';

/**
 * RAG検索サービスのインターフェース
 */
export interface RAGSearchService {
  /**
   * ドキュメントをインデックスに追加する
   * @param document 追加するドキュメント
   * @returns 成功したかどうか
   */
  addDocument(document: Document): Promise<boolean>;
  
  /**
   * 複数のドキュメントをインデックスに追加する
   * @param documents 追加するドキュメントの配列
   * @returns 成功したドキュメント数
   */
  addDocuments(documents: Document[]): Promise<number>;
  
  /**
   * クエリに基づいて関連ドキュメントを検索する
   * @param query 検索クエリ
   * @param options 検索オプション
   * @returns 検索結果
   */
  search(query: string, options?: SearchOptions): Promise<SearchResult[]>;
  
  /**
   * ドキュメントをインデックスから削除する
   * @param documentId 削除するドキュメントのID
   * @returns 成功したかどうか
   */
  removeDocument(documentId: string): Promise<boolean>;
}