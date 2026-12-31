import { jstDayKey, nextJstMidnightIso } from "../lib/dayKey.js";
import { AppError } from "../lib/errors.js";
import type { ServiceContext } from "./context.js";

/** AIの利用の種類。どちらも実行のたびに課金が発生する */
export type UsageKind = "analysis" | "insight" | "transcript" | "clientError";

export interface DailyLimits {
  /** 分析(広聴AI + Gemini)の開始。イベントごと・1日あたり */
  analysis: number;
  /** 共通点・相違点・問いの案(Gemini)の生成。イベントごと・1日あたり */
  insight: number;
  /** 話した内容の文字からの、付箋の候補の取り出し(Gemini)。イベントごと・1日あたり */
  transcript: number;
  /** 画面のエラーの報告。ログが溢れないよう、全体で1日あたり */
  clientError: number;
}

/** 既定の上限。控えめにしてあり、環境変数で変えられる */
export const DEFAULT_DAILY_LIMITS: DailyLimits = { analysis: 10, insight: 100, transcript: 100, clientError: 200 };

const LABELS: Record<UsageKind, string> = { analysis: "分析", insight: "案の生成", transcript: "付箋の候補の作成", clientError: "エラーの報告" };

/** 利用回数を数える範囲の名前 */
const usageScope = (kind: UsageKind, eventId: string) => `${kind}:${eventId}`;

/** イベントごとに数えている範囲の一覧(イベントを消すときに使う) */
export function eventUsageScopes(eventId: string): string[] {
  return (["analysis", "insight", "transcript"] as const).map((kind) => usageScope(kind, eventId));
}

export function createUsageService(ctx: ServiceContext, limits: DailyLimits = DEFAULT_DAILY_LIMITS) {
  const tooMany = (kind: UsageKind) =>
    new AppError(
      429,
      "daily_limit",
      `今日の${LABELS[kind]}の上限（${limits[kind]}回）に達しました。日本時間の0時に戻ります。上限は運営の設定で変えられます`,
    );

  return {
    /** 実行の前に、上限を超えていないかだけを確かめる(使わない) */
    async assertAvailable(kind: UsageKind, eventId: string): Promise<void> {
      const used = await ctx.repos.usage.used(usageScope(kind, eventId), jstDayKey(ctx.now()));
      if (used >= limits[kind]) throw tooMany(kind);
    },

    /** 1回分を使う。上限に達していれば 429。並行して呼ばれても、上限を超えない */
    async consume(kind: UsageKind, eventId: string): Promise<void> {
      const result = await ctx.repos.usage.consume(usageScope(kind, eventId), jstDayKey(ctx.now()), limits[kind]);
      if (!result.allowed) throw tooMany(kind);
    },

    async summary(eventId: string) {
      const day = jstDayKey(ctx.now());
      const [analysis, insight] = await Promise.all([
        ctx.repos.usage.used(usageScope("analysis", eventId), day),
        ctx.repos.usage.used(usageScope("insight", eventId), day),
      ]);
      return {
        day,
        resetsAt: nextJstMidnightIso(ctx.now()),
        analysis: { used: Math.min(analysis, limits.analysis), limit: limits.analysis },
        insight: { used: Math.min(insight, limits.insight), limit: limits.insight },
      };
    },
  };
}
export type UsageService = ReturnType<typeof createUsageService>;
