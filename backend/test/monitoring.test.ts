import { describe, expect, it } from "vitest";
import { FakeAnalysisProvider } from "../../core/src/analysis/fakeProvider.js";
import { FakeInsightProvider } from "../../core/src/insights/fakeProvider.js";
import { createTestApp, createTestRepositories, newSubmissionId } from "./helpers.js";

type LogEntry = { event: string; fields: Record<string, unknown> };
const collect = () => {
  const entries: LogEntry[] = [];
  return { entries, log: (event: string, fields: Record<string, unknown> = {}) => entries.push({ event, fields }) };
};

describe("画面のエラーの報告", () => {
  it("認証なしで受け取り、ログに残す。パスだけにして、クエリとハッシュを落とす。制御文字は除く", async () => {
    const { entries, log } = collect();
    const t = createTestApp({ log });
    const res = await t.call("POST", "/client-errors", { body: { message: "Cannot read\u0000 properties\nof undefined", path: "/e/abc?token=secret#frag" } });
    expect(res.statusCode).toBe(202);
    expect(entries).toEqual([{ event: "client_error", fields: { message: "Cannot read  properties of undefined", path: "/e/abc" } }]);
    expect(JSON.stringify(entries)).not.toContain("secret");
  });

  it("長いメッセージは切る。パスでないものは捨てる。メッセージが空なら400", async () => {
    const { entries, log } = collect();
    const t = createTestApp({ log });
    await t.call("POST", "/client-errors", { body: { message: "あ".repeat(500), path: "https://evil.example/x" } });
    expect(Array.from(String(entries[0]!.fields["message"])).length).toBe(200);
    expect(entries[0]!.fields["path"]).toBe("");
    expect((await t.call("POST", "/client-errors", { body: { message: "   " } })).statusCode).toBe(400);
    expect((await t.call("POST", "/client-errors", { body: {} })).statusCode).toBe(400);
    expect(entries).toHaveLength(1);
  });

  it("1日の上限を超えると、429で、ログに残さない(ログが溢れない)", async () => {
    const { entries, log } = collect();
    const t = createTestApp({ log, dailyLimits: { clientError: 2 } });
    const send = () => t.call("POST", "/client-errors", { body: { message: "エラー" } });
    expect((await send()).statusCode).toBe(202);
    expect((await send()).statusCode).toBe(202);
    expect((await send()).statusCode).toBe(429);
    expect(entries).toHaveLength(2);
  });
});

describe("障害の検知のログ", () => {
  it("分析が失敗したら、コードだけをログに残す。投稿の本文は含めない", async () => {
    const { entries, log } = collect();
    const provider = new FakeAnalysisProvider();
    provider.nextState = { status: "failed", errorCode: "llm_quota", errorSummary: "意見Aの本文を含む説明" };
    const t = createTestApp({ log, analysisProvider: provider });
    const a = await t.openSession();
    await t.call("POST", `/sessions/${a.sessionId}/opinions`, { body: { submissionId: newSubmissionId(), kind: "idea", body: "意見A" } });
    const run = (await t.call("POST", `/sessions/${a.sessionId}/analyses`, { admin: true })).json;
    await t.call("GET", `/analyses/${run.id}`, { admin: true });
    expect(entries).toEqual([{ event: "analysis_failed", fields: { code: "llm_quota" } }]);
    expect(JSON.stringify(entries)).not.toContain("意見A");
  });

  it("開始に失敗したときも、検知できる", async () => {
    const { entries, log } = collect();
    const provider = new FakeAnalysisProvider();
    provider.failOnStart = "接続できない";
    const t = createTestApp({ log, analysisProvider: provider });
    const a = await t.openSession();
    await t.call("POST", `/sessions/${a.sessionId}/opinions`, { body: { submissionId: newSubmissionId(), kind: "idea", body: "意見" } });
    await t.call("POST", `/sessions/${a.sessionId}/analyses`, { admin: true });
    expect(entries).toEqual([{ event: "analysis_failed", fields: { code: "provider_start_failed" } }]);
  });

  it("予期しないエラーは500で、種類の名前だけをログに残す(メッセージは出さない)", async () => {
    const { entries, log } = collect();
    const repos = createTestRepositories();
    repos.events.list = async () => {
      throw new TypeError("秘密の本文を含むメッセージ");
    };
    const t = createTestApp({ log, repos });
    const res = await t.call("GET", "/events", { admin: true });
    expect(res.statusCode).toBe(500);
    expect(entries).toEqual([{ event: "server_error", fields: { name: "TypeError" } }]);
    expect(JSON.stringify(entries)).not.toContain("秘密");
  });

  it("上限に達して断った分析は、障害としては数えない", async () => {
    const { entries, log } = collect();
    const t = createTestApp({ log, analysisProvider: new FakeAnalysisProvider(), dailyLimits: { analysis: 0 } });
    const a = await t.openSession();
    await t.call("POST", `/sessions/${a.sessionId}/opinions`, { body: { submissionId: newSubmissionId(), kind: "idea", body: "意見" } });
    expect((await t.call("POST", `/sessions/${a.sessionId}/analyses`, { admin: true })).statusCode).toBe(429);
    expect(entries).toHaveLength(0);
  });
});

/** 締め切りを過ぎた、制限時間つきのテーマを1つ用意する。logs には、締め切りの処理より後の出来事だけが入る */
async function expiredSession(overrides: Parameters<typeof createTestApp>[0] = {}) {
  const { entries, log } = collect();
  let current = Date.UTC(2026, 0, 1, 0, 0, 0);
  const t = createTestApp({ log, now: () => new Date(current), ...overrides });
  const { sessionId } = await t.openSession({ timerSeconds: 60 });
  await t.call("POST", `/sessions/${sessionId}/opinions`, { body: { submissionId: newSubmissionId(), kind: "idea", body: "秘密の意見" } });
  current += 61_000;
  entries.length = 0;
  return { ...t, sessionId, entries };
}

describe("締め切りの定期実行のログ", () => {
  it("締め切ったテーマのIDと、実行ごとの締め切った件数を残す。0件でも、毎回残す", async () => {
    const { app, entries, sessionId } = await expiredSession({ analysisProvider: new FakeAnalysisProvider() });
    await app.sweepTimers();
    await app.sweepTimers();
    expect(entries).toEqual([
      { event: "timer_closed", fields: { sessionId } },
      { event: "timer_swept", fields: { closed: 1 } },
      { event: "timer_swept", fields: { closed: 0 } },
    ]);
  });

  it("定期実行が途中で失敗したら、timer_swept を残さない(止まった警報で気づけるように)", async () => {
    const { entries, log } = collect();
    const repos = createTestRepositories();
    repos.events.list = async () => {
      throw new Error("読めない");
    };
    const t = createTestApp({ log, repos });
    await expect(t.app.sweepTimers()).rejects.toThrow();
    expect(entries).toEqual([]);
  });

  it.each([
    ["1日の上限に達した", { analysisProvider: new FakeAnalysisProvider(), dailyLimits: { analysis: 0 } }, "daily_limit"],
    ["分析基盤が未設定", {}, "analysis_unavailable"],
  ])("自動の分析を始められなければ、理由の符号を残す(%s)。本文は含めない", async (_name, overrides, code) => {
    const { app, entries, sessionId } = await expiredSession(overrides);
    await app.sweepTimers();
    expect(entries).toContainEqual({ event: "timer_analysis_failed", fields: { sessionId, code } });
    expect(JSON.stringify(entries)).not.toContain("秘密");
  });

  it("予期しないエラーで始められなければ、符号は unknown にする(メッセージは出さない)", async () => {
    const repos = createTestRepositories();
    repos.analyses.createIfNoActive = async () => {
      throw new Error("秘密の本文を含むメッセージ");
    };
    const { app, entries, sessionId } = await expiredSession({ repos, analysisProvider: new FakeAnalysisProvider() });
    await app.sweepTimers();
    expect(entries).toContainEqual({ event: "timer_analysis_failed", fields: { sessionId, code: "unknown" } });
    expect(JSON.stringify(entries)).not.toContain("秘密");
  });

  it("投稿が0件のテーマは、分析基盤が未設定でも、失敗にしない", async () => {
    const { entries, log } = collect();
    let current = Date.UTC(2026, 0, 1, 0, 0, 0);
    const t = createTestApp({ log, now: () => new Date(current) });
    await t.openSession({ timerSeconds: 60 });
    current += 61_000;
    await t.app.sweepTimers();
    expect(entries.map((e) => e.event)).toEqual(["timer_closed", "timer_swept"]);
  });
});

describe("付箋の候補の失敗のログ", () => {
  async function setup(overrides: Parameters<typeof createTestApp>[0] = {}) {
    const { entries, log } = collect();
    const insightProvider = new FakeInsightProvider();
    const t = createTestApp({ log, insightProvider, ...overrides });
    const { sessionId } = await t.openSession();
    const extract = () =>
      t.call("POST", `/sessions/${sessionId}/transcript`, { body: { text: "秘密の話し合い", deviceId: "device-aaaaaaaaaaaaaaaa" } });
    return { entries, insightProvider, sessionId, extract };
  }

  it("AIへの接続の失敗(502)を残す。話した内容とエラーの説明は含めない", async () => {
    const { entries, insightProvider, sessionId, extract } = await setup();
    insightProvider.failWith = "秘密を含むエラー";
    expect((await extract()).statusCode).toBe(502);
    expect(entries).toEqual([{ event: "transcript_failed", fields: { sessionId, code: "provider_unreachable" } }]);
    expect(JSON.stringify(entries)).not.toContain("秘密");
  });

  it("出力の検証の失敗(502)を残す", async () => {
    const { entries, insightProvider, sessionId, extract } = await setup();
    insightProvider.extractOutput = { opinions: "x" };
    expect((await extract()).statusCode).toBe(502);
    expect(entries).toEqual([{ event: "transcript_failed", fields: { sessionId, code: "invalid_output" } }]);
  });

  it("1日の上限(429)を残す", async () => {
    const { entries, sessionId, extract } = await setup({ dailyLimits: { transcript: 0 } });
    expect((await extract()).statusCode).toBe(429);
    expect(entries).toEqual([{ event: "transcript_limited", fields: { sessionId, code: "daily_limit" } }]);
  });

  it("1分の上限(429)を残す", async () => {
    const { entries, sessionId, extract } = await setup({ now: () => new Date(Date.UTC(2026, 0, 1)) });
    for (let i = 0; i < 10; i++) expect((await extract()).statusCode).toBe(200);
    expect((await extract()).statusCode).toBe(429);
    expect(entries).toEqual([{ event: "transcript_limited", fields: { sessionId, code: "rate_limited" } }]);
  });

  it("成功と、入力の誤り(400)は、残さない", async () => {
    const { entries, log } = collect();
    const t = createTestApp({ log, insightProvider: new FakeInsightProvider() });
    const { sessionId } = await t.openSession();
    const call = (text: string) => t.call("POST", `/sessions/${sessionId}/transcript`, { body: { text, deviceId: "device-aaaaaaaaaaaaaaaa" } });
    expect((await call("あ")).statusCode).toBe(200);
    expect((await call("")).statusCode).toBe(400);
    expect(entries).toEqual([]);
  });
});
