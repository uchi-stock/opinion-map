/**
 * APIの形のうち、分析・議論の材料(AIの案)・要約の型。`contract.ts` が読み直して出す。
 *
 * - 型だけのファイルにする。ほかのファイルは読まない(`contract.ts` との循環を作らない)
 * - 読む側は、このファイルでなく、`contract.ts` から読む
 */

// --- 分析 ---

export type AnalysisStatus = "queued" | "running" | "succeeded" | "failed";

export interface AnalysisCluster {
  id: string;
  /** 階層の深さ。1が最も大きなまとまり */
  level: number;
  parentId: string | null;
  title: string;
  summary: string;
  /** 属する元の投稿のID。重複しない。1つの投稿が、複数のクラスタに属してもよい */
  opinionIds: string[];
}

/** 検証済みの分析の結果 */
export interface AnalysisResult {
  overview: string;
  clusters: AnalysisCluster[];
  /** 分析の入力にあったのに、どのクラスタにも入らなかった投稿 */
  unclassifiedOpinionIds: string[];
}

export interface PublicAnalysisRun {
  id: string;
  sessionId: string;
  status: AnalysisStatus;
  requestedAt: string;
  startedAt?: string;
  completedAt?: string;
  providerName: string;
  /** 再試行の元になった実行のID */
  retryOf?: string;
  /** 分析の対象にした投稿の数 */
  inputCount: number;
  inputHash: string;
  /** 実行を始めたあとに増えた投稿の数 */
  newOpinionCount: number;
  error?: { code: string; summary: string };
  /** 完了した実行だけが、結果を持つ。一覧では含めない */
  result?: AnalysisResult;
}

export interface AnalysisRunList {
  analyses: PublicAnalysisRun[];
}

// --- 議論の材料(AIの案) ---

/** 議論の材料。どれも、AIの案であり、事実や合意を表さない */
export interface InsightContent {
  /** 共通している点。「一致している」ことは意味しない */
  commonPoints: string[];
  /** 意見どうしの違い */
  differences: string[];
  /** 前提の違い（同じ言葉でも、前提が違うために食い違う点） */
  premiseDifferences: string[];
  /** 議論の問いの案 */
  questions: string[];
}

/** 管理者向けの、1つのクラスタの案 */
export interface Insight {
  id: string;
  analysisRunId: string;
  sessionId: string;
  clusterId: string;
  providerName: string;
  createdAt: string;
  updatedAt: string;
  /** AIの出力。変更しない */
  ai: InsightContent;
  /** 管理者の編集。AIの出力とは別に持つ */
  edited?: InsightContent;
  /** 管理者が採用したか。自動では、採用されない */
  approved: boolean;
  approvedAt?: string;
}

export interface InsightList {
  insights: Insight[];
}

export interface InsightUpdateRequest {
  edited?: InsightContent;
  approved?: boolean;
}

// --- 要約 ---

/** 参加者に見せる要約。管理者が公開したものだけで、AIの出力を、許可した項目だけ返す */
export interface PublicSummary {
  published: true;
  overview: string;
  completedAt?: string;
  /** 分析のあとに増えた投稿の数。要約が古いかどうかの目安 */
  newOpinionCount: number;
  clusters: {
    id: string;
    level: number;
    parentId: string | null;
    title: string;
    summary: string;
    opinionCount: number;
    /** 元の投稿へたどるためのID。意見を参加者に見せない設定のときは、返さない */
    opinionIds?: string[];
  }[];
  unclassifiedCount: number;
  unclassifiedOpinionIds?: string[];
  /** 管理者が採用した案だけ。編集があれば、編集後 */
  insights: { clusterId: string; content: InsightContent }[];
}

/** 公開されていなければ、公開の有無だけを返す */
export type PublicSummaryResponse = { published: false } | PublicSummary;
