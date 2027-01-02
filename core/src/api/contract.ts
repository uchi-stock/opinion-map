/**
 * APIの応答と要求の形。サーバー(core)と画面(frontend)の両方が、ここを読む。
 *
 * - 型だけのファイルにする(`export type` と `export interface` だけ。実行時のコードを入れない)
 * - 読み込んでよいのは `domain/types.ts` と、分けた型のファイル(`analysisContract.ts`)だけ(サービスやリポジトリは読まない。循環を作らない)
 * - 保存する記録の型(`OpinionRecord` など)は、ここから出さない(APIに出さない項目があるため)
 */
import type { EventStatus, OpinionKind, OpinionStatus, ProposalStatus, PublicOpinion, SessionFormat, SessionNotes, SessionStatus } from "../domain/types.js";

export type { EventStatus, OpinionKind, OpinionStatus, ProposalStatus, PublicOpinion, SessionFormat, SessionNotes, SessionStatus };

// 分析・案・要約の型は、1ファイルが大きくなりすぎないように分けた。読む側は、このファイルから読む
export type * from "./analysisContract.js";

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

// --- 稼働の確認と、画面のエラーの報告 ---

export interface HealthResult {
  status: "ok";
}

export interface ClientErrorResult {
  received: true;
}

// --- 管理者: ログインと、管理者の一覧 ---

/** Googleのトークンと交換した、管理者のセッション */
export interface LoginResult {
  token: string;
  email: string;
  expiresAt: string;
}

/** ログイン中のアカウント */
export interface Me {
  role: "owner";
  email?: string;
  picture?: string;
}

export interface AdminAccount {
  email: string;
  addedAt: string;
  /** 追加した管理者のメール。初期登録は "(seed)" */
  addedBy: string;
  /** Google のプロフィール画像のURL。ログインしたことがない管理者には無い */
  picture?: string;
}

export interface AdminAccountList {
  admins: AdminAccount[];
}

export interface AdminRemoveResult {
  removed: true;
}

// --- 管理者: イベント ---

/** 管理者向けのイベント。いまは、保存する記録と同じ項目に、作成者の画像を加えた形 */
export interface AdminEvent {
  id: string;
  name: string;
  description: string;
  status: EventStatus;
  /** 古い形の、開くテーマの指定 */
  currentSessionId?: string;
  openSessionIds?: string[];
  acceptingProposals?: boolean;
  showPendingProposals?: boolean;
  /** 作った管理者のメール。トークンで作ったときは "(token)"。以前のイベントには無い */
  createdBy?: string;
  /** 削除の途中のとき、削除を始めた時刻。変更は受け付けない */
  deletingAt?: string;
  /** 作った管理者のプロフィール画像のURL(一覧と、1件の取得のときだけ) */
  creatorPicture?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminEventList {
  events: AdminEvent[];
}

export interface EventCreateRequest {
  name: string;
  description?: string;
}

export interface EventUpdateRequest {
  name?: string;
  description?: string;
  status?: EventStatus;
  /** 古い形の指定。null で解除する */
  currentSessionId?: string | null;
  /** null で解除する(公開中のテーマすべてが開く) */
  openSessionIds?: string[] | null;
  acceptingProposals?: boolean;
  showPendingProposals?: boolean;
}

export interface EventDeletionResult {
  /** false なら、残りはサーバーが続けて消す */
  deleted: boolean;
}

// --- 管理者: テーマ ---

/** 管理者向けのテーマ。いまは、保存する記録と同じ項目を持つ */
export interface AdminSession {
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
  /** 更新のたびに増える番号。無ければ 0 */
  version?: number;
  createdAt: string;
  updatedAt: string;
}

/** テーマの一覧。serverNow は、残り時間を出すための、サーバーの現在時刻(ISO) */
export interface SessionList {
  sessions: AdminSession[];
  serverNow: string;
}

/** テーマ1件。serverNow は、一覧と同じ */
export interface SessionDetail {
  session: AdminSession;
  serverNow: string;
}

export interface SessionCreateRequest {
  title: string;
  prompt: string;
  /** 省くと "workshop" */
  format?: SessionFormat;
  /** 省くと true */
  showOpinionsToParticipants?: boolean;
  timerSeconds?: number | null;
}

export interface SessionUpdateRequest {
  title?: string;
  prompt?: string;
  format?: SessionFormat;
  status?: SessionStatus;
  showOpinionsToParticipants?: boolean;
  summaryPublished?: boolean;
  /** 制限時間(秒)。null で解除する */
  timerSeconds?: number | null;
}

// --- 管理者: 投稿の管理、提案の判断、利用状況 ---

export interface ModerationRequest {
  status: OpinionStatus;
}

export interface ModerationResult {
  id: string;
  status: OpinionStatus;
}

export type ProposalDecisionRequest = { status: "approved" | "rejected" } | { status: "merged"; intoSessionId: string };

export interface ProposalDecisionResult {
  proposal: Proposal;
  /** 承認でできたテーマ。却下・統合では無い */
  session?: AdminSession;
}

/** AIの利用の、イベントごと・1日あたりの使用量と上限 */
export interface UsageSummary {
  day: string;
  resetsAt: string;
  analysis: { used: number; limit: number };
  insight: { used: number; limit: number };
}
