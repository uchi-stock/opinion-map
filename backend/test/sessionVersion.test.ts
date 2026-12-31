import { describe, expect, it } from "vitest";
import { FakeAnalysisProvider } from "../../core/src/analysis/fakeProvider.js";
import type { SessionRecord } from "../../core/src/domain/types.js";
import { createTestApp, createTestRepositories, newSubmissionId } from "./helpers.js";

/** テーマの更新が競合しても、互いの変更を消さないこと(版の番号による条件付きの書き込み) */
async function setup() {
  let time = Date.UTC(2026, 0, 1, 0, 0, 0);
  const repos = createTestRepositories();
  const write = repos.sessions.update.bind(repos.sessions);
  // サービスが update を呼ぶ直前に、別の操作を、1回の呼び出しにつき1つ挟む
  const interrupts: (() => Promise<unknown>)[] = [];
  repos.sessions.update = async (session) => {
    await interrupts.shift()?.();
    return write(session);
  };
  const t = createTestApp({ repos, now: () => new Date(time), analysisProvider: new FakeAnalysisProvider() });

  const event = (await t.call("POST", "/events", { admin: true, body: { name: "E" } })).json;
  await t.call("PATCH", `/events/${event.id}`, { admin: true, body: { status: "active" } });
  const session = (
    await t.call("POST", `/events/${event.id}/sessions`, { admin: true, body: { title: "T", prompt: "問い", timerSeconds: 60 } })
  ).json;
  const id = session.id as string;

  const patch = (body: Record<string, unknown>) => t.call("PATCH", `/sessions/${id}`, { admin: true, body });
  const saveNotes = (conclusion: string) => t.call("PUT", `/sessions/${id}/notes`, { admin: true, body: { conclusion } });
  const stored = async () => (await repos.sessions.get(id))!;
  /** サービスを通さない、別の端末からの書き込み */
  const writeDirectly = async (change: Partial<SessionRecord>) => write({ ...(await stored()), ...change });
  const runs = async () => (await t.call("GET", `/sessions/${id}/analyses`, { admin: true })).json.analyses;
  const advance = (seconds: number) => void (time += seconds * 1000);

  return { ...t, repos, id, interrupts, patch, saveNotes, stored, writeDirectly, runs, advance };
}

/** 公開中で、投稿が1件あり、締め切りを過ぎたテーマ */
async function setupExpired() {
  const s = await setup();
  await s.patch({ status: "active" });
  await s.call("POST", `/sessions/${s.id}/opinions`, { body: { submissionId: newSubmissionId(), kind: "idea", body: "意見" } });
  s.advance(61);
  return s;
}

describe("テーマの更新の版", () => {
  it("版のない記録は 0 として更新でき、更新のたびに 1 ずつ増える", async () => {
    const s = await setup();
    expect((await s.stored()).version).toBeUndefined();
    const first = await s.patch({ title: "1回目" });
    expect(first.json.version).toBe(1);
    await s.saveNotes("2回目");
    expect(await s.stored()).toMatchObject({ title: "1回目", version: 2 });
  });

  it("版が古い書き込みは、false を返して、何も変えない", async () => {
    const s = await setup();
    const old = await s.stored();
    expect(await s.repos.sessions.update({ ...old, title: "先" })).toBe(true);
    expect(await s.repos.sessions.update({ ...old, title: "後" })).toBe(false);
    expect(await s.stored()).toMatchObject({ title: "先", version: 1 });
  });

  it("設定の保存は、直前に入った議論の記録を消さない", async () => {
    const s = await setup();
    s.interrupts.push(() => s.writeDirectly({ summaryPublished: true }));
    const res = await s.patch({ title: "新しい題" });
    expect(res.statusCode).toBe(200);
    expect(res.json.version).toBe(2);
    expect(await s.stored()).toMatchObject({ title: "新しい題", summaryPublished: true, version: 2 });
  });

  it("議論の記録の保存は、直前に入った設定の保存を消さない", async () => {
    const s = await setup();
    s.interrupts.push(() => s.writeDirectly({ title: "別の端末の題" }));
    expect((await s.saveNotes("結論")).statusCode).toBe(200);
    expect(await s.stored()).toMatchObject({ title: "別の端末の題", notes: { conclusion: "結論" } });
  });

  it("3回とも重なると、409 を返し、ほかの操作の内容は残る", async () => {
    const s = await setup();
    for (const title of ["a", "b", "c"]) s.interrupts.push(() => s.writeDirectly({ title }));
    const res = await s.patch({ prompt: "変えた問い" });
    expect(res.statusCode).toBe(409);
    expect(res.json.error.code).toBe("session_changed");
    expect(await s.stored()).toMatchObject({ title: "c", prompt: "問い" });
  });

  it("2回重なっても、3回目で保存できる", async () => {
    const s = await setup();
    for (const title of ["a", "b"]) s.interrupts.push(() => s.writeDirectly({ title }));
    expect((await s.saveNotes("結論")).statusCode).toBe(200);
    expect(await s.stored()).toMatchObject({ title: "b", notes: { conclusion: "結論" } });
  });

  it("締め切りの定期処理と設定の保存が競合しても、分析は1回だけ始まる", async () => {
    const s = await setupExpired();
    // 管理者の保存が古い内容を読んだあと、書く前に、定期処理が締め切る
    let closed: number | undefined;
    s.interrupts.push(async () => void (closed = await s.app.sweepTimers()));
    const res = await s.patch({ title: "締め切りと同時の保存" });
    expect(closed).toBe(1);
    expect(res.statusCode).toBe(200);
    expect(await s.stored()).toMatchObject({ status: "closed", title: "締め切りと同時の保存" });
    expect((await s.stored()).deadlineAt).toBeUndefined();

    // 1回目の分析を終わらせる。実行中のままだと、二重の開始が、別の仕組みで防がれてしまう
    const [run] = await s.runs();
    expect((await s.call("GET", `/analyses/${run.id}`, { admin: true })).json.status).toBe("succeeded");
    s.advance(60);
    expect(await s.app.sweepTimers()).toBe(0);
    expect(await s.runs()).toHaveLength(1);
  });

  it("定期処理は、重なったテーマを飛ばし、次の回に締め切る", async () => {
    const s = await setupExpired();
    s.interrupts.push(() => s.writeDirectly({ title: "直前の保存" }));
    expect(await s.app.sweepTimers()).toBe(0);
    expect((await s.stored()).status).toBe("active");
    expect(await s.runs()).toHaveLength(0);

    expect(await s.app.sweepTimers()).toBe(1);
    expect(await s.stored()).toMatchObject({ status: "closed", title: "直前の保存" });
    expect(await s.runs()).toHaveLength(1);
  });
});
