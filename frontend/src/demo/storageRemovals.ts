import type { Repositories } from "../../../core/src/repositories/types.ts";
import type { Data } from "./storageData.ts";

type ListKey = "events" | "sessions" | "opinions" | "analyses" | "reactions" | "proposals" | "insights";

/** デモ版の、削除の操作(イベントを消すときに使う) */
export function createStorageRemovals(read: () => Data, write: (data: Data) => void) {
  /** 条件に合うものを、多くても limit 件消し、消した件数を返す */
  function removeWhere<K extends ListKey>(key: K, matches: (item: Data[K][number]) => boolean, limit = Infinity): number {
    const data = read();
    const items: Data[K][number][] = data[key];
    const removed = new Set(items.filter(matches).slice(0, limit));
    write({ ...data, [key]: items.filter((item) => !removed.has(item)) });
    return removed.size;
  }

  /** まとめて1つの値で持つものは、1回で消える */
  function removeKey(key: "presence" | "usage", name: string): number {
    const data = read();
    delete data[key][name];
    write(data);
    return 0;
  }

  return {
    events: {
      async remove(id) {
        removeWhere("events", (e) => e.id === id);
      },
    },
    sessions: {
      async remove(id) {
        removeWhere("sessions", (s) => s.id === id);
      },
    },
    opinions: {
      // デモ版の送信IDは、投稿の中にしか無い。投稿を消せば、印も消える
      removeBySession: async (sessionId, limit) => removeWhere("opinions", (o) => o.sessionId === sessionId, limit),
    },
    analyses: {
      async remove(id) {
        removeWhere("analyses", (r) => r.id === id);
      },
    },
    presence: {
      removeBySession: async (sessionId) => removeKey("presence", sessionId),
    },
    usage: {
      removeByDay: async (scope, dayKey) => removeKey("usage", `${scope}#${dayKey}`),
    },
    proposals: {
      removeByEvent: async (eventId, limit) => removeWhere("proposals", (p) => p.eventId === eventId, limit),
    },
    reactions: {
      removeBySession: async (sessionId, limit) => removeWhere("reactions", (r) => r.sessionId === sessionId, limit),
    },
    insights: {
      removeByAnalysis: async (analysisRunId, limit) => removeWhere("insights", (i) => i.analysisRunId === analysisRunId, limit),
    },
  } satisfies { [K in keyof Repositories]?: Partial<Repositories[K]> };
}
