import { describe, expect, it } from "vitest";
import { createStorageRepositories, DEMO_DATA_KEY, resetDemoData } from "../src/demo/storageRepositories.ts";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const at = (n: number) => `2027-01-0${n}T00:00:00.000Z`;
// 保存と読み出しだけを見るため、型は最小限の形にする
const rec = (id: string, over: Record<string, unknown> = {}) => ({ id, createdAt: at(1), ...over }) as never;

describe("デモ版のデータ置き場", () => {
  it("イベント・テーマ・意見を保存し、更新できる", async () => {
    const repos = createStorageRepositories(memoryStorage());
    await repos.events.create(rec("e2", { createdAt: at(2) }));
    await repos.events.create(rec("e1"));
    await repos.events.update(rec("e1", { name: "新" }));
    expect((await repos.events.list()).map((e) => e.id)).toEqual(["e1", "e2"]);

    await repos.sessions.create(rec("s1", { eventId: "e1" }));
    await repos.sessions.create(rec("s2", { eventId: "e1", createdAt: at(2), version: 1 }));
    expect(await repos.sessions.update(rec("s1", { eventId: "e1" }))).toBe(true);
    expect(await repos.sessions.update(rec("s1", { eventId: "e1" }))).toBe(false);
    expect(await repos.sessions.update(rec("none"))).toBe(false);
    expect((await repos.sessions.listByEvent("e1")).map((s) => s.id)).toEqual(["s1", "s2"]);

    const opinion = rec("o1", { sessionId: "s1", submissionId: "a", status: "active" });
    expect((await repos.opinions.createIfAbsent(opinion)).created).toBe(true);
    expect((await repos.opinions.createIfAbsent(opinion)).created).toBe(false);
    await repos.opinions.createIfAbsent(rec("o2", { sessionId: "s1", submissionId: "b", status: "deleted" }));
    await repos.opinions.update(rec("o1", { sessionId: "s1", submissionId: "a", status: "hidden" }));
    expect(await repos.opinions.listBySession("s1")).toEqual([]);
    expect((await repos.opinions.listManageableBySession("s1")).map((o) => o.id)).toEqual(["o1"]);
    expect(await repos.opinions.countCreatedSince("s1", at(1))).toBe(2);
    expect(await repos.opinions.findBySubmission("s1", "a")).toBeDefined();
    expect(await repos.opinions.get("o1")).toBeDefined();
  });

  it("分析は、実行中があれば増やさない。入力は引き継ぐ", async () => {
    const repos = createStorageRepositories(memoryStorage());
    const run = { id: "r1", sessionId: "s1", status: "queued", requestedAt: at(1), input: { hash: "h", opinions: [{ id: "o1" }] } } as never;
    expect((await repos.analyses.createIfNoActive(run)).created).toBe(true);
    expect((await repos.analyses.createIfNoActive(run)).created).toBe(false);
    await repos.analyses.update(rec("r1", { sessionId: "s1", status: "running", requestedAt: at(1) }));
    expect((await repos.analyses.createIfNoActive(run)).created).toBe(false);
    expect((await repos.analyses.listBySession("s1"))[0]!.input).toEqual({ hash: "h", opinionIds: ["o1"] });
    await repos.analyses.replaceInput({ id: "r1", sessionId: "s1", status: "succeeded", requestedAt: at(1), input: { hash: "i", opinions: [] } } as never);
    expect((await repos.analyses.get("r1"))!.input.hash).toBe("i");
  });

  it("利用回数・参加者・いいね・管理者", async () => {
    const repos = createStorageRepositories(memoryStorage());
    expect(await repos.usage.used("x", "d")).toBe(0);
    expect((await repos.usage.consume("x", "d", 1, 60)).allowed).toBe(true);
    expect((await repos.usage.consume("x", "d", 1, 60)).allowed).toBe(false);
    expect(await repos.usage.used("x", "d")).toBe(1);

    expect(await repos.presence.countSince("s1", at(1))).toBe(0);
    await repos.presence.touch("s1", "dev", at(2), 60);
    expect(await repos.presence.countSince("s1", at(1))).toBe(1);

    const like = { opinionId: "o1", voterHash: "v", sessionId: "s1" } as never;
    expect(await repos.reactions.add(like)).toBe(true);
    expect(await repos.reactions.add(like)).toBe(false);
    expect(await repos.reactions.listBySession("s1")).toHaveLength(1);
    expect(await repos.reactions.remove("o1", "v")).toBe(true);
    expect(await repos.reactions.remove("o1", "v")).toBe(false);

    const admin = { email: "b@example.com", addedAt: at(1) } as never;
    expect(await repos.admins.createIfAbsent(admin)).toBe(true);
    expect(await repos.admins.createIfAbsent(admin)).toBe(false);
    await repos.admins.createIfAbsent({ email: "a@example.com", addedAt: at(1) } as never);
    await repos.admins.update(admin);
    expect((await repos.admins.list()).map((a) => a.email)).toEqual(["a@example.com", "b@example.com"]);
    expect(await repos.admins.get("a@example.com")).toBeDefined();
    expect(await repos.admins.remove("a@example.com")).toBe(true);
    expect(await repos.admins.remove("a@example.com")).toBe(false);
  });

  it("議題の提案と気づきを、保存して更新できる", async () => {
    const repos = createStorageRepositories(memoryStorage());
    await repos.proposals.create(rec("p1", { eventId: "e1" }));
    await repos.proposals.create(rec("p2", { eventId: "e1", createdAt: at(2) }));
    await repos.proposals.update(rec("p1", { eventId: "e1", title: "t" }));
    expect((await repos.proposals.listByEvent("e1")).map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(await repos.proposals.get("p1")).toBeDefined();
    await repos.insights.create(rec("i1", { analysisRunId: "r1" }));
    await repos.insights.create(rec("i2", { analysisRunId: "r1", createdAt: at(2) }));
    await repos.insights.update(rec("i1", { analysisRunId: "r1" }));
    expect((await repos.insights.listByAnalysis("r1")).map((i) => i.id)).toEqual(["i1", "i2"]);
    expect(await repos.insights.get("i2")).toBeDefined();
  });

  it("保存できない環境でも、そのページの間は動く。壊れた内容も読み飛ばす", async () => {
    const broken = {
      getItem: () => "{壊れた",
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    const repos = createStorageRepositories(broken);
    await repos.events.create(rec("e1"));
    expect(await repos.events.get("e1")).toBeDefined();
    expect(() => resetDemoData(broken)).not.toThrow();
    const ok = memoryStorage();
    ok.setItem(DEMO_DATA_KEY, "{}");
    expect(await createStorageRepositories(ok).events.list()).toEqual([]);
    resetDemoData(ok);
    expect(ok.map.size).toBe(0);
  });
});
