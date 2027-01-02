import { describe, expect, it, vi } from "vitest";
import type { App } from "../../core/src/app.js";
import { dispatch } from "../src/dispatch.js";

const httpEvent = (rawPath: string) => ({ rawPath, requestContext: { http: { method: "GET" } } });

const fakeApp = () => ({
  sweepTimers: vi.fn<App["sweepTimers"]>(async () => 2),
  handleRequest: vi.fn<App["handleRequest"]>(async () => ({ statusCode: 200, headers: { a: "b" }, body: "{}" })),
});

describe("Lambda の入口の振り分け", () => {
  it("定期実行は、締め切りの処理を呼び、締め切った数を返す。HTTPの処理は呼ばない", async () => {
    const app = fakeApp();
    await expect(dispatch({ source: "aws.events" }, app)).resolves.toEqual({ closed: 2 });
    expect(app.sweepTimers).toHaveBeenCalledTimes(1);
    expect(app.handleRequest).not.toHaveBeenCalled();
  });

  it("HTTPのイベントは、リクエストとして処理する。締め切りの処理は呼ばない", async () => {
    const app = fakeApp();
    await expect(dispatch(httpEvent("/events"), app)).resolves.toEqual({
      statusCode: 200,
      headers: { a: "b" },
      body: "{}",
    });
    expect(app.handleRequest).toHaveBeenCalledWith({ method: "GET", path: "/events", headers: {} });
    expect(app.sweepTimers).not.toHaveBeenCalled();
  });

  it("パスの接頭辞の指定があれば、取り除いて渡す", async () => {
    const app = fakeApp();
    await dispatch(httpEvent("/api/events"), app, { apiPrefix: "/api" });
    expect(app.handleRequest).toHaveBeenCalledWith({ method: "GET", path: "/events", headers: {} });
  });

  it("ほかの source のイベントは、ログを出して、何もしない", async () => {
    const app = fakeApp();
    const log = vi.fn();
    await expect(dispatch({ source: "aws.s3" }, app, { log })).resolves.toEqual({ ignored: true });
    expect(log).toHaveBeenCalledWith("unknown_event_source", { source: "aws.s3" });
    expect(app.sweepTimers).not.toHaveBeenCalled();
    expect(app.handleRequest).not.toHaveBeenCalled();
  });

  it("定期実行の処理が例外を投げたら、そのまま失敗にする(エラーのアラームが鳴るように)", async () => {
    const app = fakeApp();
    app.sweepTimers.mockRejectedValue(new Error("締め切りに失敗"));
    await expect(dispatch({ source: "aws.events" }, app)).rejects.toThrow("締め切りに失敗");
  });
});

describe("応答の圧縮", () => {
  it("リクエストが gzip を受け付けるなら、大きい応答を圧縮して返す", async () => {
    const app = fakeApp();
    app.handleRequest.mockResolvedValue({ statusCode: 200, headers: {}, body: "a".repeat(2000) });
    const result = await dispatch({ ...httpEvent("/events"), headers: { "Accept-Encoding": "gzip, br" } }, app);
    expect(result).toMatchObject({ isBase64Encoded: true, headers: { "content-encoding": "gzip" } });
  });
});
