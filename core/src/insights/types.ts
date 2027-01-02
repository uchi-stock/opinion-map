import type { AnalysisOpinion } from "../analysis/types.js";
import type { InsightContent } from "../api/contract.js";

export type { InsightContent };

export interface InsightRequest {
  /** テーマの問い */
  question: string;
  clusterTitle: string;
  clusterSummary: string;
  opinions: AnalysisOpinion[];
}

/** 話した内容の文字から、付箋の候補を取り出す依頼 */
export interface TranscriptRequest {
  /** テーマの問い */
  question: string;
  /** 端末で文字にした、話した内容 */
  text: string;
}

/** 共通点・相違点・問いを案として作る、LLMの呼び出し。出力は、アプリ側で検証してから使う */
export interface InsightProvider {
  readonly name: string;
  generate(request: InsightRequest): Promise<unknown>;
  /** 話した内容の文字から、付箋(意見)の候補を取り出す。出力は、アプリ側で検証してから使う */
  extractOpinions(request: TranscriptRequest): Promise<unknown>;
}

/**
 * 1つのクラスタの案。
 * AIの出力（ai）は変更せず、管理者の編集は別（edited）に持つ。
 */
export interface InsightRecord {
  id: string;
  analysisRunId: string;
  sessionId: string;
  clusterId: string;
  providerName: string;
  createdAt: string;
  updatedAt: string;
  ai: InsightContent;
  edited?: InsightContent;
  /** 管理者が採用したか。自動では、採用されない */
  approved: boolean;
  approvedAt?: string;
}
