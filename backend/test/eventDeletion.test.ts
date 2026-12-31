import { describe, expect, it } from "vitest";
import { FakeAnalysisProvider } from "../../core/src/analysis/fakeProvider.js";
import { jstDayKey } from "../../core/src/lib/dayKey.js";
import { FakeInsightProvider } from "../../core/src/insights/fakeProvider.js";
import type { Repositories } from "../../core/src/repositories/types.js";
import { createTestApp, createTestRepositories, newSubmissionId } from "./helpers.js";

const NOW = new Date("2026-01-01T00:00:00.000Z");

/** イベントに、すべての種類の項目を作る。経過時間(clock.step)を進めると、削除が途中で止まる */
async function setup() {
  const repos = createTestRepositories();
  const clock = { time: 0, step: 0 };
  const t = createTestApp({
    repos,
    now: () => new Date(NOW),
    analysisProvider: new FakeAnalysisProvider(),
    insightProvider: new FakeInsightProvider(),
    clockMs: () => (clock.time += clock.step),
  });
  const admin = (method: string, path: string, body?: unknown) => t.call(method, path, { admin: true, ...(body === undefined ? {} : { body }) });

  async function createFullEvent() {
    const { eventId, sessionId } = await t.openSession();
    const opinions: { id: string; submissionId: string; editKey: string }[] = [];
    for (let i = 0; i < 60; i++) {
      const submissionId = newSubmissionId();
      const editKey = `edit-key-${String(i).padStart(24, "0")}`;
      const res = await t.call("POST", `/sessions/${sessionId}/opinions`, { body: { body: `意見${i}`, kind: "idea", submissionId, editKey } });
      expect(res.statusCode).toBe(201);
      opinions.push({ id: res.json.opinion.id, submissionId, editKey });
    }
    const voterId = "voter-000000000000000000000001";
    await t.call("POST", `/opinions/${opinions[0]!.id}/reaction`, { body: { voterId, reacted: true } });
    await t.call("POST", `/sessions/${sessionId}/presence`, { body: { deviceId: "device-000000000000000000000001" } });
    await admin("PATCH", `/events/${eventId}`, { acceptingProposals: true, showPendingProposals: true });
    const proposal = (await t.call("POST", `/events/${eventId}/proposals`, { body: { title: "提案", submissionId: newSubmissionId() } })).json.proposal;
    await t.call("POST", `/proposals/${proposal.id}/reaction`, { body: { voterId, reacted: true } });
    const analysis = (await admin("POST", `/sessions/${sessionId}/analyses`)).json;
    const done = (await admin("GET", `/analyses/${analysis.id}`)).json;
    const insight = (await admin("POST", `/analyses/${analysis.id}/clusters/${done.result.clusters[0].id}/insights`)).json;
    return { eventId, sessionId, opinions, proposalId: proposal.id as string, analysisId: analysis.id as string, insightId: insight.id as string };
  }
  return { ...t, repos, clock, admin, createFullEvent };
}

type Made = Awaited<ReturnType<Awaited<ReturnType<typeof setup>>["createFullEvent"]>>;

/** そのイベントに属する項目が、1つも残っていないことを確かめる */
async function expectNothingLeft(repos: Repositories, made: Made) {
  const { eventId, sessionId, opinions, proposalId, analysisId, insightId } = made;
  expect(await repos.events.get(eventId)).toBeUndefined();
  expect(await repos.sessions.get(sessionId)).toBeUndefined();
  for (const o of opinions) {
    expect(await repos.opinions.get(o.id)).toBeUndefined();
    expect(await repos.opinions.findBySubmission(sessionId, o.submissionId)).toBeUndefined();
  }
  expect(await repos.opinions.listManageableBySession(sessionId)).toEqual([]);
  expect(await repos.reactions.listBySession(sessionId)).toEqual([]);
  expect(await repos.reactions.listBySession(`event:${eventId}`)).toEqual([]);
  expect(await repos.presence.countSince(sessionId, "2000-01-01T00:00:00.000Z")).toBe(0);
  expect(await repos.proposals.get(proposalId)).toBeUndefined();
  expect(await repos.proposals.listByEvent(eventId)).toEqual([]);
  expect(await repos.analyses.get(analysisId)).toBeUndefined();
  expect(await repos.analyses.listBySession(sessionId)).toEqual([]);
  expect(await repos.insights.get(insightId)).toBeUndefined();
  expect(await repos.insights.listByAnalysis(analysisId)).toEqual([]);
  for (const kind of ["analysis", "insight", "transcript"]) expect(await repos.usage.used(`${kind}:${eventId}`, jstDayKey(NOW))).toBe(0);
}

describe("イベントの削除", () => {
  it("下書きか終了のイベントは、属するものが、すべて消える。ほかのイベントは残る", async () => {
    const t = await setup();
    const made = await t.createFullEvent();
    const other = await t.createFullEvent();
    expect(await t.repos.usage.used(`analysis:${made.eventId}`, jstDayKey(NOW))).toBe(1);
    await t.admin("PATCH", `/events/${made.eventId}`, { status: "archived" });

    const res = await t.admin("DELETE", `/events/${made.eventId}`);
    expect(res.statusCode).toBe(200);
    expect(res.json).toEqual({ deleted: true });
    await expectNothingLeft(t.repos, made);

    expect((await t.repos.events.list()).map((e) => e.id)).toEqual([other.eventId]);
    expect(await t.repos.opinions.listBySession(other.sessionId)).toHaveLength(60);
    expect(await t.repos.analyses.get(other.analysisId)).toBeDefined();
    expect(await t.repos.insights.get(other.insightId)).toBeDefined();
    expect(await t.repos.proposals.get(other.proposalId)).toBeDefined();
    expect(await t.repos.usage.used(`analysis:${other.eventId}`, jstDayKey(NOW))).toBe(1);
  });

  it("下書きのイベントも消せる。無いイベントは 404、運営者でなければ 401", async () => {
    const t = await setup();
    const event = (await t.admin("POST", "/events", { name: "下書き" })).json;
    expect((await t.call("DELETE", `/events/${event.id}`)).statusCode).toBe(401);
    expect((await t.admin("DELETE", `/events/${event.id}`)).statusCode).toBe(200);
    expect((await t.admin("DELETE", `/events/${event.id}`)).statusCode).toBe(404);
  });

  it("公開中のイベントは、409で断り、何も消さない", async () => {
    const t = await setup();
    const made = await t.createFullEvent();
    const res = await t.admin("DELETE", `/events/${made.eventId}`);
    expect(res.statusCode).toBe(409);
    expect(res.json.error.code).toBe("event_active");
    expect((await t.repos.events.get(made.eventId))?.deletingAt).toBeUndefined();
    expect(await t.repos.opinions.listBySession(made.sessionId)).toHaveLength(60);
  });

  it("途中で止まっても、定期実行が続きを消す。その間、公開のAPIには出ず、変更も受け付けない", async () => {
    const t = await setup();
    const made = await t.createFullEvent();
    await t.admin("PATCH", `/events/${made.eventId}`, { status: "archived" });
    // 時間の確認のたびに10秒進め、最初に消した直後に打ち切る
    t.clock.step = 10_000;
    const res = await t.admin("DELETE", `/events/${made.eventId}`);
    expect(res.statusCode).toBe(202);
    expect(res.json).toEqual({ deleted: false });
    expect((await t.repos.opinions.listManageableBySession(made.sessionId)).length).toBeGreaterThan(0);

    const listed = (await t.admin("GET", "/events")).json.events;
    expect(listed[0].deletingAt).toBe(NOW.toISOString());

    for (const path of [
      `/events/${made.eventId}/public`,
      `/events/${made.eventId}/notes`,
      `/events/${made.eventId}/proposals`,
      `/sessions/${made.sessionId}`,
      `/sessions/${made.sessionId}/opinions`,
      `/sessions/${made.sessionId}/summary`,
    ]) {
      expect((await t.call("GET", path)).statusCode, path).toBe(404);
    }
    expect((await t.call("POST", `/sessions/${made.sessionId}/transcript`, { body: { text: "話した内容", deviceId: "device-000000000000000000000001" } })).statusCode).toBe(404);

    const remaining = (await t.repos.opinions.listManageableBySession(made.sessionId))[0]!;
    const mine = made.opinions.find((o) => o.id === remaining.id)!;
    const writes: [string, string, unknown?][] = [
      ["PATCH", `/events/${made.eventId}`, { status: "active" }],
      ["POST", `/events/${made.eventId}/sessions`, { title: "追加", prompt: "問い" }],
      ["PATCH", `/sessions/${made.sessionId}`, { status: "active" }],
      ["PUT", `/sessions/${made.sessionId}/notes`, { conclusion: "結論", nextActions: [], openQuestions: [], published: false }],
      ["POST", `/opinions/${remaining.id}/moderation`, { status: "hidden" }],
      ["POST", `/opinions/${mine.id}/delete`, { editKey: mine.editKey }],
      ["POST", `/sessions/${made.sessionId}/analyses`],
      ["POST", `/analyses/${made.analysisId}/clusters/c1/insights`],
      ["PATCH", `/insights/${made.insightId}`, { approved: true }],
      ["POST", `/proposals/${made.proposalId}/decision`, { status: "approved" }],
    ];
    for (const [method, path, body] of writes) {
      const write = await t.admin(method, path, body);
      expect([404, 409], `${method} ${path}: ${write.body}`).toContain(write.statusCode);
    }

    // 定期実行も時間の上限で止まり、何回かに分けて、最後まで消す
    await t.app.sweepTimers();
    expect(await t.repos.events.get(made.eventId)).toBeDefined();
    for (let i = 0; i < 30 && (await t.repos.events.get(made.eventId)); i++) await t.app.sweepTimers();
    await expectNothingLeft(t.repos, made);
  });

  it("削除中のイベントに DELETE をもう一度送ると、続きを消す", async () => {
    const t = await setup();
    const made = await t.createFullEvent();
    await t.admin("PATCH", `/events/${made.eventId}`, { status: "draft" });
    t.clock.step = 10_000;
    expect((await t.admin("DELETE", `/events/${made.eventId}`)).statusCode).toBe(202);
    t.clock.step = 0;
    expect((await t.admin("DELETE", `/events/${made.eventId}`)).statusCode).toBe(200);
    await expectNothingLeft(t.repos, made);
  });

  it("消したあとに届いた更新は、項目を書き戻さない", async () => {
    const t = await setup();
    const made = await t.createFullEvent();
    const event = (await t.repos.events.get(made.eventId))!;
    const session = (await t.repos.sessions.get(made.sessionId))!;
    const opinion = (await t.repos.opinions.get(made.opinions[0]!.id))!;
    const proposal = (await t.repos.proposals.get(made.proposalId))!;
    const analysis = (await t.repos.analyses.get(made.analysisId))!;
    const insight = (await t.repos.insights.get(made.insightId))!;
    await t.admin("PATCH", `/events/${made.eventId}`, { status: "archived" });
    await t.admin("DELETE", `/events/${made.eventId}`);

    await t.repos.events.update(event);
    expect(await t.repos.sessions.update(session)).toBe(false);
    await t.repos.opinions.update(opinion);
    await t.repos.proposals.update(proposal);
    await t.repos.analyses.update(analysis);
    await t.repos.analyses.replaceInput(analysis);
    await t.repos.analyses.remove(analysis.id);
    await t.repos.insights.update(insight);
    await expectNothingLeft(t.repos, made);
  });
});
