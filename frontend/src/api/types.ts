/**
 * APIの応答と要求の形は、`core/src/api/contract.ts` に書く。ここは、型を読み直して出すだけにする。
 * 下に残る手書きの型は、順に contract.ts へ移す(issue #211)。
 */
import type { EventStatus, SessionFormat, SessionNotes, SessionStatus } from "../../../core/src/api/contract.ts";

export type {
  AdminOpinion,
  AdminOpinionList,
  AnalysisCluster,
  AnalysisResult,
  PublicAnalysisRun as AnalysisRun,
  AnalysisRunList,
  AnalysisStatus,
  EventStatus,
  Insight,
  InsightContent,
  InsightList,
  InsightUpdateRequest,
  NotesEntry,
  NotesList,
  NotesSaveRequest,
  NotesSaveResult,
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
  PublicSummaryResponse,
  ReactionResult,
  SessionFormat,
  SessionNotes,
  SessionStatus,
} from "../../../core/src/api/contract.ts";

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
