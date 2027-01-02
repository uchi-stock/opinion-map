import { describe, expect, it } from "vitest";
import { gunzipSync } from "node:zlib";
import { toHttpApiResult, toHttpRequest } from "../src/lambdaAdapter.js";

describe("Lambda アダプター", () => {
  it("ヘッダーを小文字にそろえる", () => {
    const req = toHttpRequest({
      rawPath: "/events",
      headers: { Authorization: "Bearer x", "Content-Type": "application/json" },
      body: "{}",
      requestContext: { http: { method: "POST" } },
    });
    expect(req).toEqual({
      method: "POST",
      path: "/events",
      headers: { authorization: "Bearer x", "content-type": "application/json" },
      body: "{}",
    });
  });

  it("base64 の本文を復号する", () => {
    const req = toHttpRequest({
      rawPath: "/x",
      body: Buffer.from('{"a":"あ"}', "utf8").toString("base64"),
      isBase64Encoded: true,
      requestContext: { http: { method: "POST" } },
    });
    expect(req.body).toBe('{"a":"あ"}');
  });

  it("本文がなければ、body を持たない", () => {
    const req = toHttpRequest({ rawPath: "/x", requestContext: { http: { method: "GET" } } });
    expect("body" in req).toBe(false);
  });

  it("応答を API Gateway の形に変換する", () => {
    expect(toHttpApiResult({ statusCode: 201, headers: { a: "b" }, body: "{}" })).toEqual({
      statusCode: 201,
      headers: { a: "b" },
      body: "{}",
    });
  });
});

describe("パスの接頭辞の取り除き", () => {
  const event = (rawPath: string) => ({ rawPath, requestContext: { http: { method: "GET" } } });

  it("指定の接頭辞を取り除く", () => {
    expect(toHttpRequest(event("/api/events"), { stripPrefix: "/api" }).path).toBe("/events");
    expect(toHttpRequest(event("/api"), { stripPrefix: "/api" }).path).toBe("/");
  });

  it("接頭辞に似ているだけのパスは、変えない", () => {
    expect(toHttpRequest(event("/apifoo"), { stripPrefix: "/api" }).path).toBe("/apifoo");
    expect(toHttpRequest(event("/events"), { stripPrefix: "/api" }).path).toBe("/events");
    expect(toHttpRequest(event("/api/events")).path).toBe("/api/events");
  });
});

describe("応答の圧縮(CloudFront は /api/* をキャッシュしないため、圧縮しない)", () => {
  const body = JSON.stringify({ text: "あ".repeat(1000) });
  const response = { statusCode: 200, headers: { "content-type": "application/json" }, body };

  it("gzip を受け付けるなら、gzip にして base64 で返す。中身は変わらない", () => {
    const result = toHttpApiResult(response, "br, gzip;q=0.8");
    expect(result.isBase64Encoded).toBe(true);
    expect(result.headers).toEqual({ "content-type": "application/json", "content-encoding": "gzip", vary: "Accept-Encoding" });
    expect(gunzipSync(Buffer.from(result.body, "base64")).toString("utf8")).toBe(body);
    expect(Buffer.byteLength(result.body)).toBeLessThan(Buffer.byteLength(body));
  });

  it("すでにある vary は、残す", () => {
    const result = toHttpApiResult({ ...response, headers: { vary: "Origin" } }, "gzip");
    expect(result.headers["vary"]).toBe("Origin, Accept-Encoding");
  });

  it.each([undefined, "", "br", "identity", "gzip;q=0", "gzip; q=0.0", "x-gzip-not"])("gzip を受け付けない(%s)なら、そのまま返す", (accept) => {
    expect(toHttpApiResult(response, accept)).toEqual(response);
  });

  it("小さい応答は、圧縮しない", () => {
    const small = { statusCode: 200, headers: {}, body: "{}" };
    expect(toHttpApiResult(small, "gzip")).toEqual(small);
  });
});
