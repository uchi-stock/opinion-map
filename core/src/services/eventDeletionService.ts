import type { EventDeletionResult } from "../api/contract.js";
import { jstDayKey } from "../lib/dayKey.js";
import { conflict, notFound } from "../lib/errors.js";
import type { ServiceContext } from "./context.js";
import { proposalReactionScope } from "./proposalService.js";
import { eventUsageScopes } from "./usageService.js";

/** 1回にまとめて消す件数 */
export const DELETE_BATCH_SIZE = 25;
/** 削除のAPIの中で、消すのに使う時間。API Gateway の上限(30秒)より、十分に短くする */
export const REQUEST_DELETE_BUDGET_MS = 8_000;
/** 定期実行で、続きを消すのに使う時間。締め切りの処理の分を残して、Lambda の上限(29秒)より短くする */
export const SWEEP_DELETE_BUDGET_MS = 15_000;
/** 利用量の記録は3日で期限が切れる。期限の直前の分まで消せる日数 */
const USAGE_DAYS = 4;

type HasTime = () => boolean;

/**
 * イベントを、属するものごと消す。件数が多いと1回のリクエストでは消し切れないので、
 * 先に削除中の印(deletingAt)を付け、子から順に少しずつ消し、最後にイベントを消す。
 * 途中で止まっても、定期実行が、印のあるイベントを見つけて、続きを消す。
 */
export function createEventDeletionService(ctx: ServiceContext, clockMs: () => number = () => Date.now()) {
  const { repos } = ctx;

  const budget = (ms: number): HasTime => {
    const end = clockMs() + ms;
    return () => clockMs() < end;
  };

  /**
   * 残りが無くなるまで消す。時間切れなら false。
   * 打ち切るのは、何かを消したあとだけにする。毎回、必ず先へ進むので、何回かで消し切れる
   */
  async function drain(hasTime: HasTime, remove: (limit: number) => Promise<number>): Promise<boolean> {
    while ((await remove(DELETE_BATCH_SIZE)) >= DELETE_BATCH_SIZE) {
      if (!hasTime()) return false;
    }
    return true;
  }

  async function drainAll(hasTime: HasTime, removals: ((limit: number) => Promise<number>)[]): Promise<boolean> {
    for (const remove of removals) {
      if (!(await drain(hasTime, remove))) return false;
    }
    return true;
  }

  async function purgeSession(sessionId: string, hasTime: HasTime): Promise<boolean> {
    // 案は分析の実行からしか引けないので、案を先に消す
    for (const run of await repos.analyses.listBySession(sessionId)) {
      if (!(await drain(hasTime, (n) => repos.insights.removeByAnalysis(run.id, n)))) return false;
      await repos.analyses.remove(run.id);
      if (!hasTime()) return false;
    }
    return drainAll(hasTime, [
      (n) => repos.reactions.removeBySession(sessionId, n),
      (n) => repos.presence.removeBySession(sessionId, n),
      (n) => repos.opinions.removeBySession(sessionId, n),
    ]);
  }

  /** 消せるところまで消す。すべて消えたら true */
  async function purge(eventId: string, hasTime: HasTime): Promise<boolean> {
    for (const session of await repos.sessions.listByEvent(eventId)) {
      if (!(await purgeSession(session.id, hasTime))) return false;
      await repos.sessions.remove(session.id);
      if (!hasTime()) return false;
    }
    const days = Array.from({ length: USAGE_DAYS }, (_, i) => jstDayKey(new Date(ctx.now().getTime() - i * 24 * 60 * 60 * 1000)));
    const done = await drainAll(hasTime, [
      (n) => repos.reactions.removeBySession(proposalReactionScope(eventId), n),
      (n) => repos.proposals.removeByEvent(eventId, n),
      ...eventUsageScopes(eventId).flatMap((scope) => days.map((day) => (n: number) => repos.usage.removeByDay(scope, day, n))),
    ]);
    if (!done) return false;
    await repos.events.remove(eventId);
    return true;
  }

  return {
    /** 下書きか終了のイベントを消す。deleted が false なら、残りは定期実行が消す */
    async remove(eventId: string): Promise<EventDeletionResult> {
      const event = await repos.events.get(eventId);
      if (!event) throw notFound("イベント");
      if (event.deletingAt === undefined) {
        if (event.status === "active") {
          throw conflict("event_active", "公開中のイベントは削除できません。先に状態を「終了」か「下書き」にしてください");
        }
        await repos.events.update({ ...event, deletingAt: ctx.now().toISOString() });
      }
      return { deleted: await purge(eventId, budget(REQUEST_DELETE_BUDGET_MS)) };
    },

    /** 削除の途中のイベントの、続きを消す(定期実行から呼ぶ) */
    async sweep(): Promise<void> {
      const deleting = (await repos.events.list()).filter((e) => e.deletingAt !== undefined);
      const hasTime = budget(SWEEP_DELETE_BUDGET_MS);
      for (const event of deleting) {
        if (!(await purge(event.id, hasTime))) return;
      }
    },
  };
}
export type EventDeletionService = ReturnType<typeof createEventDeletionService>;
