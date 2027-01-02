import type { SessionRecord } from "../domain/types.js";
import { AppError } from "../lib/errors.js";
import type { AnalysisService } from "./analysisService.js";
import type { ServiceContext } from "./context.js";

/**
 * 制限時間が過ぎたテーマを締め切り、AIの分析を始める。
 * 定期実行(1分ごと)から呼ぶ。投稿の受付は、締め切りの時刻を過ぎた時点で、サーバーが止めている。
 * この処理は、状態の後始末と分析の開始だけを行うため、遅れても投稿の取りこぼしは起きない。
 */
export function createTimerService(ctx: ServiceContext, analyses: AnalysisService | undefined) {
  const isExpired = (session: SessionRecord, now: number) =>
    session.status === "active" && session.deadlineAt !== undefined && Date.parse(session.deadlineAt) <= now;

  /** 先に締め切る。分析が失敗しても、受付は止まったままにする。ほかの更新が先に入っていたら false */
  async function closeSession(session: SessionRecord): Promise<boolean> {
    const { deadlineAt: _gone, ...rest } = session;
    return ctx.repos.sessions.update({ ...rest, status: "closed", updatedAt: ctx.now().toISOString() });
  }

  /** 監視のログに残す。エラーの説明は本文を含みうるので、短い理由の符号だけを出す */
  function logAnalysisFailed(sessionId: string, code: string): void {
    ctx.log("timer_analysis_failed", { sessionId, code });
  }

  /** 投稿があるときだけ、分析を始める。失敗しても、ほかのテーマの処理を止めない */
  async function startAnalysisIfAny(sessionId: string): Promise<void> {
    if ((await ctx.repos.opinions.listBySession(sessionId)).length === 0) return;
    if (!analyses) return logAnalysisFailed(sessionId, "analysis_unavailable");
    try {
      await analyses.start(sessionId);
    } catch (error) {
      logAnalysisFailed(sessionId, error instanceof AppError ? error.code : "unknown");
    }
  }

  /** 締め切って、分析を始める。読んだあとに更新されていたら、飛ばして false。次の回に、新しい内容で、もう一度見る */
  async function closeAndAnalyze(session: SessionRecord): Promise<boolean> {
    if (!(await closeSession(session))) return false;
    ctx.log("timer_closed", { sessionId: session.id });
    await startAnalysisIfAny(session.id);
    return true;
  }

  /** 締め切りの索引から、期限の来たテーマだけを読む。索引が古いことがあるので、テーマを読んで確かめる */
  async function sweepDue(ids: string[], now: number): Promise<number> {
    let closed = 0;
    for (const id of ids) {
      const session = await ctx.repos.sessions.get(id);
      if (!session || !isExpired(session, now)) continue;
      // 公開中でないイベントの索引は残す。公開中に戻れば、処理される
      if ((await ctx.repos.events.get(session.eventId))?.status !== "active") continue;
      if (await closeAndAnalyze(session)) closed++;
    }
    return closed;
  }

  /**
   * 移行期間の全走査。索引ができる前に公開した、締め切りのあるテーマを拾う。
   * 本番に反映してから24時間以上あけて、消す(#275)。索引で見たテーマは、重ねて見ない
   */
  async function sweepAll(indexed: Set<string>, now: number): Promise<number> {
    let closed = 0;
    for (const event of await ctx.repos.events.list()) {
      if (event.status !== "active") continue;
      for (const session of await ctx.repos.sessions.listByEvent(event.id)) {
        if (indexed.has(session.id) || !isExpired(session, now)) continue;
        if (await closeAndAnalyze(session)) closed++;
      }
    }
    return closed;
  }

  return {
    /** 締め切りを過ぎた、公開中のテーマ。戻り値は、締め切ったテーマの数 */
    async sweep(): Promise<number> {
      const now = ctx.now();
      const due = await ctx.repos.sessions.listDueDeadlines(now.toISOString());
      const closed = await sweepDue(due, now.getTime());
      return closed + (await sweepAll(new Set(due), now.getTime()));
    },
  };
}
export type TimerService = ReturnType<typeof createTimerService>;
