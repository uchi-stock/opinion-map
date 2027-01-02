/**
 * APIの応答と要求の形は、`core/src/api/contract.ts` に書く。ここは、型を読み直して出すだけにする。
 * 下に残る手書きの型は、順に contract.ts へ移す(issue #211)。
 */
import type { EventStatus, SessionFormat, SessionStatus } from "../../../core/src/api/contract.ts";

export type {
  AdminOpinion,
  AdminOpinionList,
  EventStatus,
  OpinionCandidate,
  OpinionCandidateList,
  OpinionDeleteResult,
  OpinionEditRequest,
  OpinionEditResult,
  OpinionKind,
  OpinionList,
  OpinionResult,
  OpinionSubmission,
  PresenceResult,
  Proposal,
  ProposalList,
  ProposalResult,
  ProposalStatus,
  ProposalSubmission,
  PublicEvent,
  PublicEventList,
  PublicEventSummary,
  PublicOpinion,
  PublicSession,
  ReactionResult,
  SessionFormat,
  SessionStatus,
} from "../../../core/src/api/contract.ts";

/** テーマごとの議論の記録(OST)。担当者の名前は文字列だけ */
export interface SessionNotes {
  conclusion: string;
  nextActions: { text: string; owner: string }[];
  openQuestions: string[];
  updatedAt: string;
}

export interface NotesEntry {
  sessionId: string;
  title: string;
  published: boolean;
  notes: SessionNotes;
}

export interface EventRecord {
  id: string;
  name: string;
  description: string;
  status: EventStatus;
  currentSessionId?: string;
  openSessionIds?: string[];
  acceptingProposals?: boolean;
  showPendingProposals?: boolean;
  /** 作った管理者のメール。トークンで作ったときは "(token)"。以前のイベントには無い */
  createdBy?: string;
  /** 削除の途中のとき、削除を始めた時刻。変更は受け付けない */
  deletingAt?: string;
  /** 作った管理者のプロフィール画像のURL(一覧のときだけ) */
  creatorPicture?: string;
  createdAt: string;
  updatedAt: string;
}

/** ログイン中のアカウント */
export interface Me {
  role: "owner";
  email?: string;
  picture?: string;
}

export interface SessionRecord {
  id: string;
  eventId: string;
  title: string;
  prompt: string;
  format: SessionFormat;
  status: SessionStatus;
  showOpinionsToParticipants: boolean;
  notes?: SessionNotes;
  notesPublished?: boolean;
  summaryPublished?: boolean;
  /** 制限時間(秒)。任意 */
  timerSeconds?: number;
  /** 公開中にした時点で決まる、締め切り(ISO) */
  deadlineAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** 管理者向けのテーマの一覧。serverNow は、残り時間を出すための、サーバーの現在時刻(ISO) */
export interface SessionList {
  sessions: SessionRecord[];
  serverNow: string;
}

/** 管理者向けのテーマ1件。serverNow は、一覧と同じ */
export interface SessionDetail {
  session: SessionRecord;
  serverNow: string;
}

export type AnalysisStatus = "queued" | "running" | "succeeded" | "failed";

export interface AnalysisCluster {
  id: string;
  level: number;
  parentId: string | null;
  title: string;
  summary: string;
  opinionIds: string[];
}

export interface AnalysisResult {
  overview: string;
  clusters: AnalysisCluster[];
  /** 分析の入力にあったのに、どのクラスタにも入らなかった投稿 */
  unclassifiedOpinionIds: string[];
}

export interface AnalysisRun {
  id: string;
  sessionId: string;
  status: AnalysisStatus;
  requestedAt: string;
  completedAt?: string;
  providerName: string;
  inputCount: number;
  newOpinionCount: number;
  error?: { code: string; summary: string };
  result?: AnalysisResult;
}

export interface AdminAccount {
  email: string;
  addedAt: string;
  addedBy: string;
}

/** AIの利用の、イベントごと・1日あたりの使用量と上限 */
export interface UsageSummary {
  day: string;
  resetsAt: string;
  analysis: { used: number; limit: number };
  insight: { used: number; limit: number };
}

export interface InsightContent {
  commonPoints: string[];
  differences: string[];
  premiseDifferences: string[];
  questions: string[];
}

export interface Insight {
  id: string;
  analysisRunId: string;
  clusterId: string;
  providerName: string;
  /** AIの出力。変更しない */
  ai: InsightContent;
  /** 管理者の編集。AIの出力とは別に持つ */
  edited?: InsightContent;
  approved: boolean;
}

/** 参加者に見せる要約。管理者が公開したものだけ(AIによる要約) */
export type PublicSummaryResponse =
  | { published: false }
  | {
      published: true;
      overview: string;
      completedAt?: string;
      newOpinionCount: number;
      clusters: {
        id: string;
        level: number;
        parentId: string | null;
        title: string;
        summary: string;
        opinionCount: number;
        opinionIds?: string[];
      }[];
      unclassifiedCount: number;
      unclassifiedOpinionIds?: string[];
      insights: { clusterId: string; content: InsightContent }[];
    };
