import { MAX_ANALYSIS_OPINIONS } from "../../../core/src/analysis/types.ts";
import type { OpinionKind } from "../../../core/src/domain/types.ts";
import type { Data } from "./storageData.ts";
import { DEMO_DATA_KEY } from "./storageRepositories.ts";

/**
 * 意見が多いときの表示を確かめるための、テスト用の入口(URLの `?demoOpinions=500`)。
 * デモ版のコードだけから呼ぶので、本番のビルドには入らない。
 */
export const BULK_QUERY_KEY = "demoOpinions";

const KINDS: readonly OpinionKind[] = ["experience", "question", "idea"];
/** 本文は、投稿の上限(300文字)いっぱいにして、いちばん重い状態にする */
const BODY_LENGTH = 300;
const FILLER = "これは表示の重さを確かめるための、長めのサンプルの意見です。";

/** URLのクエリから、件数を読む。指定がない、または正の整数でなければ 0。上限は分析の上限 */
export function parseBulkCount(search: string): number {
  const value = Number(new URLSearchParams(search).get(BULK_QUERY_KEY));
  return Number.isInteger(value) && value > 0 ? Math.min(value, MAX_ANALYSIS_OPINIONS) : 0;
}

/**
 * テーマの意見が total 件になるまで足す。すでに足りていれば、何もしない。
 * 1件ずつ保存すると件数の2乗の時間がかかるので、まとめて1回で書く。
 */
export function seedBulkOpinions(storage: Pick<Storage, "getItem" | "setItem">, sessionId: string, total: number): void {
  const data = JSON.parse(storage.getItem(DEMO_DATA_KEY) ?? "null") as Data | null;
  if (!data) return;
  const existing = data.opinions.filter((o) => o.sessionId === sessionId).length;
  const now = Date.now();
  for (let i = existing; i < total; i++) {
    const at = new Date(now + i).toISOString();
    data.opinions.push({
      id: `bulk-${i}`,
      sessionId,
      submissionId: `bulk-submission-${String(i).padStart(8, "0")}`,
      body: `${i + 1}件目。${FILLER.repeat(Math.ceil(BODY_LENGTH / FILLER.length))}`.slice(0, BODY_LENGTH),
      kind: KINDS[i % KINDS.length]!,
      status: "active",
      createdAt: at,
      updatedAt: at,
    });
  }
  storage.setItem(DEMO_DATA_KEY, JSON.stringify(data));
}
