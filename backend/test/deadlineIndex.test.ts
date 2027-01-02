import { describe, expect, it, vi } from "vitest";
import type { SessionRecord } from "../../core/src/domain/types.js";
import { createDynamoRepositories } from "../../core/src/repositories/dynamoRepositories.js";
import { MemoryKvStore } from "../../core/src/repositories/kvStore.js";
import { createTestApp, createTestRepositories } from "./helpers.js";

const at = "2026-01-01T00:00:00.000Z";
const before = "2026-01-01T00:59:59.999Z";
const deadline = "2026-01-01T01:00:00.000Z";
const later = "2026-01-01T02:00:00.000Z";

const record = (id: string, over: Partial<SessionRecord> = {}): SessionRecord => ({
  id,
  eventId: "e1",
  title: "T",
  prompt: "問い",
  format: "talk",
  status: "draft",
  showOpinionsToParticipants: true,
  createdAt: at,
  updatedAt: at,
  ...over,
});

// TEST_REPOS=dynamo でも実行するので、メモリと DynamoDB の両方の実装を確かめる
describe("締め切りの索引", () => {
  it("作る・公開中にする・締め切りを変える・公開をやめる、で増減する", async () => {
    const { sessions } = createTestRepositories();
    await sessions.create(record("s1", { deadlineAt: deadline }));
    expect(await sessions.listDueDeadlines(later)).toEqual([]);

    expect(await sessions.update(record("s1", { status: "active", deadlineAt: deadline }))).toBe(true);
    expect(await sessions.listDueDeadlines(before)).toEqual([]);
    expect(await sessions.listDueDeadlines(deadline)).toEqual(["s1"]);

    expect(await sessions.update(record("s1", { status: "active", deadlineAt: later, version: 1 }))).toBe(true);
    expect(await sessions.listDueDeadlines(deadline)).toEqual([]);
    expect(await sessions.listDueDeadlines(later)).toEqual(["s1"]);

    expect(await sessions.update(record("s1", { status: "closed", version: 2 }))).toBe(true);
    expect(await sessions.listDueDeadlines(later)).toEqual([]);
  });

  it("締め切りの古い順に返す。公開中で作ったテーマも入り、消すと外れる", async () => {
    const { sessions } = createTestRepositories();
    await sessions.create(record("s-late", { status: "active", deadlineAt: later }));
    await sessions.create(record("s-early", { status: "active", deadlineAt: deadline }));
    await sessions.create(record("s-none", { status: "active" }));
    expect(await sessions.listDueDeadlines(later)).toEqual(["s-early", "s-late"]);
    await sessions.remove("s-early");
    expect(await sessions.listDueDeadlines(later)).toEqual(["s-late"]);
  });

  it("版が古くて書けなかったときは、索引も変えない", async () => {
    const { sessions } = createTestRepositories();
    await sessions.create(record("s1", { status: "active", deadlineAt: deadline }));
    expect(await sessions.update(record("s1", { status: "closed", version: 9 }))).toBe(false);
    expect(await sessions.listDueDeadlines(deadline)).toEqual(["s1"]);
  });
});

describe("締め切りの索引(DynamoDB の項目)", () => {
  it("DEADLINE#<id> の項目を、締め切りの順の鍵で持ち、テーマを消すと一緒に消える", async () => {
    const store = new MemoryKvStore();
    const { sessions } = createDynamoRepositories(store);
    await sessions.create(record("s1", { status: "active", deadlineAt: deadline }));
    expect(await store.get("DEADLINE#s1")).toEqual({
      pk: "DEADLINE#s1",
      gsi1pk: "DEADLINES",
      gsi1sk: `${deadline}#s1`,
      data: { sessionId: "s1", deadlineAt: deadline },
    });
    await sessions.remove("s1");
    expect(await store.get("DEADLINE#s1")).toBeUndefined();
    expect(await store.get("SESSION#s1")).toBeUndefined();
  });

  it("同じIDのテーマは作れない(索引も書き換えない)", async () => {
    const store = new MemoryKvStore();
    const { sessions } = createDynamoRepositories(store);
    await sessions.create(record("s1", { status: "active", deadlineAt: deadline }));
    await expect(sessions.create(record("s1"))).rejects.toThrow("ConditionalCheckFailed");
    expect(await store.get("DEADLINE#s1")).toBeDefined();
  });

  const canceled = (code: string) =>
    Object.assign(new Error("canceled"), { name: "TransactionCanceledException", CancellationReasons: [{ Code: code }, { Code: "None" }] });

  it("ほかの書き込みと衝突したトランザクションは、版の競合と同じ false にする", async () => {
    const store = new MemoryKvStore();
    const { sessions } = createDynamoRepositories(store);
    await sessions.create(record("s1"));
    vi.spyOn(store, "transactWrite").mockRejectedValueOnce(canceled("TransactionConflict"));
    expect(await sessions.update(record("s1", { title: "衝突" }))).toBe(false);
  });

  it("衝突ではない失敗は、そのまま失敗させる", async () => {
    const store = new MemoryKvStore();
    const { sessions } = createDynamoRepositories(store);
    await sessions.create(record("s1"));
    vi.spyOn(store, "transactWrite").mockRejectedValueOnce(canceled("ThrottlingError"));
    await expect(sessions.update(record("s1"))).rejects.toThrow("canceled");
  });
});

/** 締め切り(60秒)を過ぎた、公開中のテーマを1つ持つアプリ */
async function expired() {
  let time = Date.UTC(2026, 0, 1, 0, 0, 0);
  const repos = createTestRepositories();
  const t = createTestApp({ repos, now: () => new Date(time) });
  const opened = await t.openSession({ timerSeconds: 60 });
  time += 61_000;
  const status = async () => (await repos.sessions.get(opened.sessionId))!.status;
  return { ...t, ...opened, repos, status };
}

describe("締め切りの定期処理と索引", () => {
  it("索引だけで、期限の来たテーマを締め切る", async () => {
    const s = await expired();
    s.repos.events.list = async () => [];
    expect(await s.app.sweepTimers()).toBe(1);
    expect(await s.status()).toBe("closed");
    expect(await s.repos.sessions.listDueDeadlines(later)).toEqual([]);
  });

  it("締め切りの無いテーマが何件あっても、1件ずつ読むのは期限の来たものだけ", async () => {
    const s = await expired();
    for (let i = 0; i < 20; i++) {
      await s.call("POST", `/events/${s.eventId}/sessions`, { admin: true, body: { title: `T${i}`, prompt: "問い" } });
    }
    const get = vi.spyOn(s.repos.sessions, "get");
    expect(await s.app.sweepTimers()).toBe(1);
    expect(get.mock.calls).toEqual([[s.sessionId]]);
  });

  it("索引が古い(締め切りが先に延びた)ときは、締め切らない", async () => {
    const s = await expired();
    const current = (await s.repos.sessions.get(s.sessionId))!;
    await s.repos.sessions.update({ ...current, deadlineAt: later });
    s.repos.sessions.listDueDeadlines = async () => [s.sessionId, "消えたテーマ"];
    expect(await s.app.sweepTimers()).toBe(0);
    expect(await s.status()).toBe("active");
  });

  it("イベントが公開中でなければ飛ばし、公開中に戻れば締め切る", async () => {
    const s = await expired();
    await s.call("PATCH", `/events/${s.eventId}`, { admin: true, body: { status: "archived" } });
    expect(await s.app.sweepTimers()).toBe(0);
    await s.call("PATCH", `/events/${s.eventId}`, { admin: true, body: { status: "active" } });
    expect(await s.app.sweepTimers()).toBe(1);
  });

  it("移行期間は、索引の無いテーマも、全走査で締め切る", async () => {
    const s = await expired();
    s.repos.sessions.listDueDeadlines = async () => [];
    expect(await s.app.sweepTimers()).toBe(1);
    expect(await s.status()).toBe("closed");
  });
});
