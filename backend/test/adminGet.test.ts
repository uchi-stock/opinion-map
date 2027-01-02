import { describe, expect, it } from "vitest";
import { createTestApp } from "./helpers.js";

describe("管理者向けの、1件を取るAPI", () => {
  it("イベントを1件取れる。一覧の1件と同じ形", async () => {
    const { call, openSession } = createTestApp();
    const { eventId } = await openSession();
    const res = await call("GET", `/events/${eventId}`, { admin: true });
    expect(res.statusCode).toBe(200);
    const list = (await call("GET", "/events", { admin: true })).json.events;
    expect(res.json).toEqual(list[0]);
  });

  it("イベントのテーマを1件取れる。記録そのものと、サーバーの現在時刻を返す", async () => {
    const { call, openSession } = createTestApp();
    const { eventId, sessionId } = await openSession();
    const res = await call("GET", `/events/${eventId}/sessions/${sessionId}`, { admin: true });
    expect(res.statusCode).toBe(200);
    const list = (await call("GET", `/events/${eventId}/sessions`, { admin: true })).json.sessions;
    expect(res.json.session).toEqual(list[0]);
    expect(Number.isNaN(Date.parse(res.json.serverNow))).toBe(false);
  });

  it("無ければ404", async () => {
    const { call, openSession } = createTestApp();
    const { eventId, sessionId } = await openSession();
    expect((await call("GET", "/events/none", { admin: true })).statusCode).toBe(404);
    expect((await call("GET", `/events/${eventId}/sessions/none`, { admin: true })).statusCode).toBe(404);
    expect((await call("GET", `/events/none/sessions/${sessionId}`, { admin: true })).statusCode).toBe(404);
  });

  it("イベントとテーマの組が違えば404", async () => {
    const { call, openSession } = createTestApp();
    const first = await openSession();
    const second = await openSession();
    const res = await call("GET", `/events/${first.eventId}/sessions/${second.sessionId}`, { admin: true });
    expect(res.statusCode).toBe(404);
    expect(res.json.error.code).toBe("not_found");
  });

  it("認証なしは401", async () => {
    const { call, openSession } = createTestApp();
    const { eventId, sessionId } = await openSession();
    expect((await call("GET", `/events/${eventId}`)).statusCode).toBe(401);
    expect((await call("GET", `/events/${eventId}/sessions/${sessionId}`)).statusCode).toBe(401);
  });
});
