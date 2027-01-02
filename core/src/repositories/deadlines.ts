import type { SessionRecord } from "../domain/types.js";

/** 締め切りの索引に載せるテーマか。公開中で、締め切りがあるもの */
export const hasDeadline = (s: SessionRecord): s is SessionRecord & { deadlineAt: string } => s.status === "active" && s.deadlineAt !== undefined;

/** 索引を持たない実装(メモリ、デモ用)向け。締め切りが nowIso 以前のテーマのIDを、締め切りの古い順に返す */
export function dueSessionIds(sessions: SessionRecord[], nowIso: string): string[] {
  return sessions
    .filter(hasDeadline)
    .filter((s) => s.deadlineAt <= nowIso)
    .sort((a, b) => a.deadlineAt.localeCompare(b.deadlineAt) || a.id.localeCompare(b.id))
    .map((s) => s.id);
}
