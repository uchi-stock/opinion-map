/**
 * APIの応答と要求の形。サーバー(core)と画面(frontend)の両方が、ここを読む。
 *
 * - 型だけのファイルにする(`export type` と `export interface` だけ。実行時のコードを入れない)
 * - 読み込んでよいのは `domain/types.ts` だけ(サービスやリポジトリは読まない。循環を作らない)
 * - 保存する記録の型(`OpinionRecord` など)は、ここから出さない(APIに出さない項目があるため)
 */
import type { EventStatus, OpinionKind, ProposalStatus, PublicOpinion, SessionFormat, SessionNotes, SessionStatus } from "../domain/types.js";

export type { EventStatus, OpinionKind, ProposalStatus, PublicOpinion, SessionFormat, SessionNotes, SessionStatus };

// --- イベントとテーマ ---

export interface PublicSession {
  id: string;
  title: string;
  prompt: string;
  format: SessionFormat;
  status: SessionStatus;
  eventName: string;
  acceptingOpinions: boolean;
  showOpinions: boolean;
  /** このテーマが属するイベント(招待URLと、テーマの切り替えに使う) */
  eventId: string;
  /** いま開いている(参加者が投稿できる)テーマか。未設定のイベントでは、公開中のテーマすべてが開いている */
  isOpen: boolean;
  /** 管理者が開くテーマを選んでいるイベントで、選ばれているテーマか(古い画面との互換) */
  isCurrent: boolean;
  /** 公開中の意見の数。イベントの画面で、場ごとの賑わいの目安に使う(イベントの公開情報だけ) */
  opinionCount?: number;
  /** いま見ている端末の数の目安。少人数だと個人を推測できるため、基準の人数未満は "few"(少数)。イベントの公開情報だけ */
  viewers?: number | "few";
  /** 制限時間があるときの締め切り(ISO)と、サーバーの現在時刻。残り時間は、端末の時計でなく、この差で出す */
  deadlineAt?: string;
  serverNow?: string;
}

/** トップページに出す、公開中のイベント。名前と説明だけ。作成者などは、含めない */
export interface PublicEventSummary {
  id: string;
  name: string;
  description: string;
}

export interface PublicEventList {
  events: PublicEventSummary[];
}

/** 招待URL(イベントごとに1つ)から開く画面の情報。下書きのテーマは含めない */
export interface PublicEvent {
  id: string;
  /** 下書きなら "draft"。参加者の画面は、開始を待つ案内を出す。そのとき名前や中身は返さない */
  status: EventStatus;
  name: string;
  description: string;
  /** 開くテーマが選ばれているときの、最初の1つ(古い画面との互換)。未設定なら null */
  currentSessionId: string | null;
  /** 開くテーマが選ばれているときの一覧。未設定なら null(公開中のテーマすべてが開いている) */
  openSessionIds: string[] | null;
  sessions: PublicSession[];
}

/** 参加者の画面が、いま見ている、と知らせたときの応答 */
export interface PresenceResult {
  ok: true;
}

// --- 投稿 ---

export interface OpinionList {
  /** 投稿を参加者に見せない設定なら true(そのとき opinions は空) */
  hidden: boolean;
  opinions: PublicOpinion[];
}

/** 管理者向けの投稿。非表示かどうかを含む */
export interface AdminOpinion extends PublicOpinion {
  status: "active" | "hidden";
}

export interface AdminOpinionList {
  hidden: boolean;
  opinions: AdminOpinion[];
}

export interface OpinionSubmission {
  body: string;
  kind: OpinionKind;
  submissionId: string;
  /** 投稿者があとで編集・削除するための鍵。ブラウザにだけ保存する */
  editKey?: string;
}

export interface OpinionResult {
  opinion: PublicOpinion;
  /** 同じ送信IDの投稿が、すでにあったとき true */
  duplicate: boolean;
}

export interface OpinionEditRequest {
  editKey: string;
  body: string;
  kind?: OpinionKind;
}

export interface OpinionEditResult {
  opinion: PublicOpinion;
}

export interface OpinionDeleteResult {
  deleted: true;
}

/** いいねを付ける・外すの応答(投稿と提案で同じ形) */
export interface ReactionResult {
  reacted: boolean;
  count: number;
}

/** 話した内容の文字から作った、付箋の候補。まだ保存されていない。使う人が確かめて、編集してから投稿する */
export interface OpinionCandidate {
  body: string;
  kind: OpinionKind;
}

export interface OpinionCandidateList {
  candidates: OpinionCandidate[];
}

// --- 議題の提案(OST) ---

/** 参加者が出した議題の提案。提案者の情報は持たない */
export interface Proposal {
  id: string;
  title: string;
  description: string;
  status: ProposalStatus;
  /** 承認でできたテーマ、または統合先のテーマ */
  sessionId?: string;
  /** 提案に付いた、いいねの数 */
  reactionCount: number;
  createdAt: string;
}

export interface ProposalList {
  accepting: boolean;
  proposals: Proposal[];
}

export interface ProposalSubmission {
  submissionId: string;
  title: string;
  description: string;
}

export interface ProposalResult {
  proposal: Proposal;
  /** 同じ送信IDの提案が、すでにあったとき true */
  duplicate: boolean;
}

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

// --- 議論の記録(OST) ---

export interface NotesEntry {
  sessionId: string;
  title: string;
  published: boolean;
  notes: SessionNotes;
}

export interface NotesList {
  notes: NotesEntry[];
}

export interface NotesSaveRequest {
  conclusion: string;
  nextActions: { text: string; owner: string }[];
  openQuestions: string[];
  published: boolean;
}

export interface NotesSaveResult {
  notes: SessionNotes;
  published: boolean;
}
