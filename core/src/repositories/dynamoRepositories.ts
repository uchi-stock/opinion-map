import type { AdminRecord, ProposalRecord, ReactionRecord, EventRecord, OpinionRecord, SessionRecord } from "../domain/types.js";
import type { InsightRecord } from "../insights/types.js";
import { hasDeadline } from "./deadlines.js";
import { putIfExists, type KvItem, type KvStore, type PutCondition, type WriteOp } from "./kvStore.js";
import { createDynamoAnalysisRepository } from "./dynamoAnalysisRepository.js";
import type { Repositories } from "./types.js";

const data = <T>(item: KvItem | undefined): T | undefined => (item ? (item.data as T) : undefined);
const sortKey = (createdAt: string, id: string) => `${createdAt}#${id}`;
const deadlineKey = (sessionId: string) => `DEADLINE#${sessionId}`;

/** ほかの書き込みと重なって、トランザクションが取り消されたか */
function isTransactionConflict(error: unknown): boolean {
  const reasons = (error as { CancellationReasons?: Array<{ Code?: string }> } | null)?.CancellationReasons ?? [];
  return reasons.some((r) => r.Code === "TransactionConflict");
}

/**
 * 1つのテーブルに、すべての種類の項目を置く設計である。
 * 主キー pk は「種類#ID」で、一覧は GSI1（gsi1pk と gsi1sk）で引く。
 *
 * 項目は DynamoDB の 400KB までである。分析の実行は、入力の投稿(本文)と結果を持つため、数百件で超える。
 * そこで、入力の投稿は 100 件ごとの別の項目に分け、実行の項目には ID と件数だけを持たせる(#51)。
 */
export function createDynamoRepositories(store: KvStore, now: () => Date = () => new Date()): Repositories {
  const nowSeconds = () => Math.floor(now().getTime() / 1000);

  const eventItem = (e: EventRecord): KvItem => ({
    pk: `EVENT#${e.id}`,
    gsi1pk: "EVENTS",
    gsi1sk: sortKey(e.createdAt, e.id),
    data: e,
  });
  const sessionItem = (s: SessionRecord): KvItem => ({
    pk: `SESSION#${s.id}`,
    gsi1pk: `EVENT#${s.eventId}#SESSIONS`,
    gsi1sk: sortKey(s.createdAt, s.id),
    data: s,
  });
  /** テーマを書くのと同じトランザクションで、締め切りの索引を、書くか消す(片方だけ残さない) */
  const deadlineOp = (s: SessionRecord): WriteOp =>
    hasDeadline(s)
      ? {
          type: "put",
          item: {
            pk: deadlineKey(s.id),
            gsi1pk: "DEADLINES",
            gsi1sk: sortKey(s.deadlineAt, s.id),
            data: { sessionId: s.id, deadlineAt: s.deadlineAt },
          },
        }
      : { type: "delete", pk: deadlineKey(s.id) };
  const writeSession = (s: SessionRecord, condition: PutCondition) =>
    store.transactWrite([{ type: "put", item: sessionItem(s), condition }, deadlineOp(s)]);
  const opinionItem = (o: OpinionRecord): KvItem => ({
    pk: `OPINION#${o.id}`,
    gsi1pk: `SESSION#${o.sessionId}#OPINIONS`,
    gsi1sk: sortKey(o.createdAt, o.id),
    data: o,
  });
  const submissionKey = (sessionId: string, submissionId: string) => `SUBMISSION#${sessionId}#${submissionId}`;
  const proposalItem = (p: ProposalRecord): KvItem => ({
    pk: `PROPOSAL#${p.id}`,
    gsi1pk: `EVENT#${p.eventId}#PROPOSALS`,
    gsi1sk: sortKey(p.createdAt, p.id),
    data: p,
  });
  const reactionItem = (r: ReactionRecord): KvItem => ({
    pk: `REACTION#${r.opinionId}#${r.voterHash}`,
    gsi1pk: `SESSION#${r.sessionId}#REACTIONS`,
    gsi1sk: `${r.opinionId}#${r.voterHash}`,
    data: r,
  });
  const adminItem = (a: AdminRecord): KvItem => ({
    pk: `ADMIN#${a.email}`,
    gsi1pk: "ADMINS",
    gsi1sk: sortKey(a.addedAt, a.email),
    data: a,
  });
  const insightItem = (i: InsightRecord): KvItem => ({
    pk: `INSIGHT#${i.id}`,
    gsi1pk: `ANALYSIS#${i.analysisRunId}#INSIGHTS`,
    gsi1sk: sortKey(i.createdAt, i.id),
    data: i,
  });

  /** 一覧の索引から、多くても limit 件を引いて消す */
  async function removeListed(gsi1pk: string, limit: number, remove = async (item: KvItem) => void (await store.delete(item.pk))): Promise<number> {
    const items = await store.queryByGsi1(gsi1pk, { limit });
    await Promise.all(items.map(remove));
    return items.length;
  }

  async function listOpinions(sessionId: string, keep: (o: OpinionRecord) => boolean): Promise<OpinionRecord[]> {
    const items = await store.queryByGsi1(`SESSION#${sessionId}#OPINIONS`);
    return items.map((i) => i.data as OpinionRecord).filter(keep);
  }

  const opinions: Repositories["opinions"] = {
    async createIfAbsent(opinion) {
      // 送信IDの印と投稿を、不可分に書く。同じ送信IDが並行して来ても、1つしか作られない
      const marker: KvItem = {
        pk: submissionKey(opinion.sessionId, opinion.submissionId),
        data: { opinionId: opinion.id },
      };
      const result = await store.transactWrite([
        { type: "put", item: marker, condition: { type: "notExists" } },
        { type: "put", item: opinionItem(opinion) },
      ]);
      if (result === "ok") return { opinion, created: true };
      const existing = await opinions.findBySubmission(opinion.sessionId, opinion.submissionId);
      if (!existing) throw new Error("送信IDの印があるのに、投稿が見つかりません");
      return { opinion: existing, created: false };
    },
    async findBySubmission(sessionId, submissionId) {
      const marker = data<{ opinionId: string }>(await store.get(submissionKey(sessionId, submissionId)));
      return marker ? data<OpinionRecord>(await store.get(`OPINION#${marker.opinionId}`)) : undefined;
    },
    async get(id) {
      return data<OpinionRecord>(await store.get(`OPINION#${id}`));
    },
    async update(opinion) {
      await putIfExists(store, opinionItem(opinion));
    },
    removeBySession(sessionId, limit) {
      // 印は投稿からしか引けないので、印を先に消す
      return removeListed(`SESSION#${sessionId}#OPINIONS`, limit, async (item) => {
        await store.delete(submissionKey(sessionId, (item.data as OpinionRecord).submissionId));
        await store.delete(item.pk);
      });
    },
    listBySession: (sessionId) => listOpinions(sessionId, (o) => o.status === "active"),
    listManageableBySession: (sessionId) => listOpinions(sessionId, (o) => o.status !== "deleted"),
    countCreatedSince(sessionId, sinceIso) {
      return store.countByGsi1(`SESSION#${sessionId}#OPINIONS`, { fromSk: sinceIso });
    },
  };

  const analyses = createDynamoAnalysisRepository(store, nowSeconds);

  return {
    events: {
      async create(event) {
        await store.put(eventItem(event), { type: "notExists" });
      },
      async get(id) {
        return data<EventRecord>(await store.get(`EVENT#${id}`));
      },
      async list() {
        return (await store.queryByGsi1("EVENTS")).map((i) => i.data as EventRecord);
      },
      async update(event) {
        await putIfExists(store, eventItem(event));
      },
      async remove(id) {
        await store.delete(`EVENT#${id}`);
      },
    },
    sessions: {
      async create(session) {
        const result = await writeSession(session, { type: "notExists" });
        if (result === "conflict") throw new Error("ConditionalCheckFailed");
      },
      async get(id) {
        return data<SessionRecord>(await store.get(`SESSION#${id}`));
      },
      async listByEvent(eventId) {
        return (await store.queryByGsi1(`EVENT#${eventId}#SESSIONS`)).map((i) => i.data as SessionRecord);
      },
      async update(session) {
        const version = session.version ?? 0;
        try {
          const result = await writeSession(
            { ...session, version: version + 1 },
            { type: "dataEquals", field: "version", value: version, orMissing: version === 0, mustExist: true },
          );
          return result === "ok";
        } catch (error) {
          // 同時の書き込みとの衝突は、版の競合と同じに扱い、呼び出し側の読み直しに任せる
          if (isTransactionConflict(error)) return false;
          throw error;
        }
      },
      async remove(id) {
        await store.transactWrite([
          { type: "delete", pk: `SESSION#${id}` },
          { type: "delete", pk: deadlineKey(id) },
        ]);
      },
      async listDueDeadlines(nowIso) {
        // 索引の鍵は「締め切り#ID」。U+FFFF を付けて、nowIso ちょうどの締め切りも含める
        const items = await store.queryByGsi1("DEADLINES", { toSk: `${nowIso}#\uffff` });
        return items.map((i) => (i.data as { sessionId: string }).sessionId);
      },
    },
    opinions,
    analyses,
    presence: {
      async touch(sessionId, deviceHash, at, ttlSeconds) {
        // 時刻を並べ替えの鍵(gsi1sk)にして、数えるときに、since 以降だけを引く。古い項目は ttl で消える
        await store.put({
          pk: `PRESENCE#${sessionId}#${deviceHash}`,
          gsi1pk: `SESSION#${sessionId}#PRESENCE`,
          gsi1sk: at,
          ttl: nowSeconds() + ttlSeconds,
          data: { deviceHash },
        });
      },
      async countSince(sessionId, since) {
        return store.countByGsi1(`SESSION#${sessionId}#PRESENCE`, { fromSk: since });
      },
      removeBySession: (sessionId, limit) => removeListed(`SESSION#${sessionId}#PRESENCE`, limit),
    },
    usage: {
      // 1回分ごとに、番号つきの印(USAGE#範囲#日#番号)を、条件付きで作る。最初に作れた番号が、その回の番号になる。
      // 上限までの番号がすべて使われていれば、上限に達している。同時に呼ばれても、同じ番号は2回作れない
      async consume(scope, dayKey, limit, ttlSeconds = 3 * 24 * 60 * 60) {
        const day = `USAGE#${scope}#${dayKey}`;
        // 結果整合の件数を、出発点の目安にする(古くても、あとで順に確かめる)
        let n = Math.min(await store.countByGsi1(day), limit) + 1;
        n = Math.max(1, n - 1);
        for (; n <= limit; n++) {
          try {
            await store.put(
              { pk: `${day}#${n}`, gsi1pk: day, gsi1sk: String(n).padStart(6, "0"), ttl: nowSeconds() + ttlSeconds, data: { n } },
              { type: "notExists" },
            );
            return { allowed: true, used: n };
          } catch (error) {
            const name = error instanceof Error ? `${error.name}:${error.message}` : "";
            if (!name.includes("ConditionalCheckFailed")) throw error;
          }
        }
        return { allowed: false, used: limit };
      },
      async used(scope, dayKey) {
        return store.countByGsi1(`USAGE#${scope}#${dayKey}`);
      },
      removeByDay: (scope, dayKey, limit) => removeListed(`USAGE#${scope}#${dayKey}`, limit),
    },
    proposals: {
      async create(proposal) {
        await store.put(proposalItem(proposal), { type: "notExists" });
      },
      async get(id) {
        return data<ProposalRecord>(await store.get(`PROPOSAL#${id}`));
      },
      async update(proposal) {
        await putIfExists(store, proposalItem(proposal));
      },
      removeByEvent: (eventId, limit) => removeListed(`EVENT#${eventId}#PROPOSALS`, limit),
      async listByEvent(eventId) {
        return (await store.queryByGsi1(`EVENT#${eventId}#PROPOSALS`)).map((i) => i.data as ProposalRecord);
      },
    },
    reactions: {
      async add(reaction) {
        try {
          await store.put(reactionItem(reaction), { type: "notExists" });
          return true;
        } catch (error) {
          const name = error instanceof Error ? `${error.name}:${error.message}` : "";
          if (name.includes("ConditionalCheckFailed")) return false;
          throw error;
        }
      },
      async remove(opinionId, voterHash) {
        return store.delete(`REACTION#${opinionId}#${voterHash}`);
      },
      async listBySession(sessionId) {
        return (await store.queryByGsi1(`SESSION#${sessionId}#REACTIONS`)).map((i) => i.data as ReactionRecord);
      },
      removeBySession: (sessionId, limit) => removeListed(`SESSION#${sessionId}#REACTIONS`, limit),
    },
    admins: {
      async get(email) {
        return data<AdminRecord>(await store.get(`ADMIN#${email}`));
      },
      async list() {
        return (await store.queryByGsi1("ADMINS")).map((i) => i.data as AdminRecord);
      },
      async createIfAbsent(admin) {
        try {
          await store.put(adminItem(admin), { type: "notExists" });
          return true;
        } catch (error) {
          // 条件を満たさない(すでにある)ときだけ false。それ以外の失敗は呼び出し側に伝える
          const name = error instanceof Error ? `${error.name}:${error.message}` : "";
          if (name.includes("ConditionalCheckFailed")) return false;
          throw error;
        }
      },
      async update(admin) {
        await store.put(adminItem(admin));
      },
      async remove(email) {
        return store.delete(`ADMIN#${email}`);
      },
    },
    insights: {
      async create(insight) {
        await store.put(insightItem(insight), { type: "notExists" });
      },
      async get(id) {
        return data<InsightRecord>(await store.get(`INSIGHT#${id}`));
      },
      async update(insight) {
        await putIfExists(store, insightItem(insight));
      },
      removeByAnalysis: (analysisRunId, limit) => removeListed(`ANALYSIS#${analysisRunId}#INSIGHTS`, limit),
      async listByAnalysis(analysisRunId) {
        return (await store.queryByGsi1(`ANALYSIS#${analysisRunId}#INSIGHTS`)).map((i) => i.data as InsightRecord);
      },
    },
  };
}
