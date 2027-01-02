import type { AnalysisRunRecord, AnalysisRunSummary } from "../analysis/types.js";
import type { InsightRecord } from "../insights/types.js";
import type { AdminRecord, ProposalRecord, ReactionRecord, EventRecord, OpinionRecord, SessionRecord } from "../domain/types.js";

/**
 * 永続化の境界。サービス層は、この型だけに依存する。
 * テストでは in-memory 実装に差し替え、本番では DynamoDB 実装を使う。
 *
 * update は、消された項目を書き戻さない(無ければ、何もしない)。
 * removeBy〜 は、イベントの削除に使う。多くても limit 件を消し、消した件数を返す(limit 未満なら、残りは無い)。
 */
export interface EventRepository {
  create(event: EventRecord): Promise<void>;
  get(id: string): Promise<EventRecord | undefined>;
  list(): Promise<EventRecord[]>;
  update(event: EventRecord): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface SessionRepository {
  create(session: SessionRecord): Promise<void>;
  get(id: string): Promise<SessionRecord | undefined>;
  listByEvent(eventId: string): Promise<SessionRecord[]>;
  /**
   * 保存されている版が session.version(無ければ 0)と同じときだけ、版を 1 増やして書く。
   * 版が違えば、何も書かず false を返す。確認と書き込みは、不可分に行うこと
   */
  update(session: SessionRecord): Promise<boolean>;
  remove(id: string): Promise<void>;
  /**
   * 公開中で、締め切りが nowIso 以前のテーマのID。締め切りの古い順。
   * 索引が遅れて反映されることがあるので、呼び出し側は、テーマを読んで確かめること
   */
  listDueDeadlines(nowIso: string): Promise<string[]>;
}

export interface OpinionRepository {
  /**
   * 同じ送信IDの投稿がなければ作成する。あれば既存の投稿を返す（二重送信の防止）。
   * 実装は、確認と作成を不可分に行うこと（DynamoDB では条件付き書き込み）。
   */
  createIfAbsent(opinion: OpinionRecord): Promise<{ opinion: OpinionRecord; created: boolean }>;
  /** 同じ送信IDの投稿があれば返す（重複の確認に使う） */
  findBySubmission(sessionId: string, submissionId: string): Promise<OpinionRecord | undefined>;
  get(id: string): Promise<OpinionRecord | undefined>;
  update(opinion: OpinionRecord): Promise<void>;
  /** 公開中（active）の投稿だけ。古い順。参加者の表示と分析の入力に使う */
  listBySession(sessionId: string): Promise<OpinionRecord[]>;
  /** 管理者向け。公開中と、非表示（hidden）の投稿。削除済みは含まない。古い順 */
  listManageableBySession(sessionId: string): Promise<OpinionRecord[]>;
  /** 指定の時刻以降に作られた投稿の数。状態にかかわらず数える（頻度の制限に使う） */
  countCreatedSince(sessionId: string, sinceIso: string): Promise<number>;
  /** 状態にかかわらず、投稿と、その送信IDの印を消す */
  removeBySession(sessionId: string, limit: number): Promise<number>;
}

export interface AnalysisRunRepository {
  // 入力の投稿(本文)は大きいので、update は入力を書き換えない。入力を書き換えるのは replaceInput だけ。
  // 一覧(listBySession)は、本文を持たない軽い形を返す。
  /**
   * 同じテーマに、進行中（queued か running）の実行がなければ作る。あれば、その実行を返す。
   * 重複した実行を防ぐため、確認と作成は不可分に行うこと（DynamoDB では条件付き書き込み）。
   */
  createIfNoActive(run: AnalysisRunRecord): Promise<{ run: AnalysisRunRecord; created: boolean }>;
  get(id: string): Promise<AnalysisRunRecord | undefined>;
  /** 状態・結果・エラーなどを更新する。入力の投稿は、書き換えない */
  update(run: AnalysisRunRecord): Promise<void>;
  /** 入力の投稿を書き換える(投稿の削除で、本文を消すときだけ使う) */
  replaceInput(run: AnalysisRunRecord): Promise<void>;
  /** 古い順。入力の本文を持たない軽い形 */
  listBySession(sessionId: string): Promise<AnalysisRunSummary[]>;
  /** 実行と、その入力の投稿と、実行中のロックを消す。無ければ、何もしない */
  remove(id: string): Promise<void>;
}

export interface ReactionRepository {
  /** なければ作って true。すでにあれば false(同じ投票者の二重投票を防ぐ) */
  add(reaction: ReactionRecord): Promise<boolean>;
  /** 消せたら true。なければ false */
  remove(opinionId: string, voterHash: string): Promise<boolean>;
  /** テーマのすべてのリアクション。数の集計に使う */
  listBySession(sessionId: string): Promise<ReactionRecord[]>;
  removeBySession(sessionId: string, limit: number): Promise<number>;
}

/** いま見ている端末の数の目安。端末は、使い捨てのIDのハッシュだけで数える(個人は特定しない) */
export interface PresenceRepository {
  /** 端末が見ている、と記録する。同じ端末は、1つだけ(時刻を更新する)。ttlSeconds 後に消える */
  touch(sessionId: string, deviceHash: string, at: string, ttlSeconds: number): Promise<void>;
  /** since 以降に見ていた端末の数 */
  countSince(sessionId: string, since: string): Promise<number>;
  removeBySession(sessionId: string, limit: number): Promise<number>;
}

export interface ProposalRepository {
  create(proposal: ProposalRecord): Promise<void>;
  get(id: string): Promise<ProposalRecord | undefined>;
  update(proposal: ProposalRecord): Promise<void>;
  /** 古い順 */
  listByEvent(eventId: string): Promise<ProposalRecord[]>;
  removeByEvent(eventId: string, limit: number): Promise<number>;
}

export interface UsageRepository {
  /**
   * 1日あたりの利用を1回分、使う。上限に達していれば使わず、allowed を false にする。
   * 並行して呼ばれても、上限を超えない(DynamoDB では、1回分ごとの印を、条件付きで作る)。
   * dayKey は区切りを表す文字列で、日付のほか、分のキーも渡せる。
   * ttlSeconds は、記録を消すまでの秒数(指定がなければ3日)。メモリ実装とデモ用は、期限を持たない
   * (区切りが変わればキーも変わるので、上限の判定は同じになる)。
   */
  consume(scope: string, dayKey: string, limit: number, ttlSeconds?: number): Promise<{ allowed: boolean; used: number }>;
  /** いまの利用回数(読むだけ) */
  used(scope: string, dayKey: string): Promise<number>;
  removeByDay(scope: string, dayKey: string, limit: number): Promise<number>;
}

export interface AdminRepository {
  get(email: string): Promise<AdminRecord | undefined>;
  /** 古い順 */
  list(): Promise<AdminRecord[]>;
  /** なければ作って true。すでにあれば何もせず false（並行して来ても1つだけ作る） */
  createIfAbsent(admin: AdminRecord): Promise<boolean>;
  /** 記録を上書きする(プロフィール画像の更新に使う) */
  update(admin: AdminRecord): Promise<void>;
  /** 消せたら true。なければ false */
  remove(email: string): Promise<boolean>;
}

export interface InsightRepository {
  create(insight: InsightRecord): Promise<void>;
  get(id: string): Promise<InsightRecord | undefined>;
  update(insight: InsightRecord): Promise<void>;
  /** 古い順 */
  listByAnalysis(analysisRunId: string): Promise<InsightRecord[]>;
  removeByAnalysis(analysisRunId: string, limit: number): Promise<number>;
}

export interface Repositories {
  events: EventRepository;
  sessions: SessionRepository;
  opinions: OpinionRepository;
  analyses: AnalysisRunRepository;
  admins: AdminRepository;
  reactions: ReactionRepository;
  proposals: ProposalRepository;
  usage: UsageRepository;
  presence: PresenceRepository;
  insights: InsightRepository;
}
