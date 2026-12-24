import { describe, expect, it } from "vitest";
import { readConfig } from "../src/config.js";

const read = (env: Record<string, string> = {}) => readConfig({ TABLE_NAME: "t", ...env });

const analysisEnv = {
  ANALYSIS_BUCKET: "bucket",
  ANALYSIS_CLUSTER: "cluster",
  ANALYSIS_TASK_DEFINITION: "task",
  ANALYSIS_CONTAINER: "runner",
  ANALYSIS_SUBNETS: "subnet-a, subnet-b",
  ANALYSIS_SECURITY_GROUPS: "sg-a",
};

describe("環境変数の読み取り", () => {
  it("TABLE_NAME がなければ、失敗する", () => {
    expect(() => readConfig({})).toThrow("TABLE_NAME");
    expect(() => readConfig({ TABLE_NAME: "" })).toThrow("TABLE_NAME");
  });

  it("何も指定しなければ、任意の機能は無効になる", () => {
    expect(read()).toEqual({
      tableName: "t",
      apiPrefix: undefined,
      geminiApiKey: undefined,
      analysis: undefined,
      appOptions: { adminToken: undefined, dailyLimits: {} },
    });
  });

  it("指定した値を渡す", () => {
    const config = read({ ADMIN_TOKEN: "a", ALLOWED_ORIGIN: "https://example.com", API_PREFIX: "/api", GEMINI_API_KEY: "g" });
    expect(config.apiPrefix).toBe("/api");
    expect(config.geminiApiKey).toBe("g");
    expect(config.appOptions.adminToken).toBe("a");
    expect(config.appOptions.allowedOrigin).toBe("https://example.com");
  });
});

describe("1日の上限", () => {
  const all = (value: string) =>
    read({ ANALYSIS_DAILY_LIMIT: value, INSIGHT_DAILY_LIMIT: value, TRANSCRIPT_DAILY_LIMIT: value, TRANSCRIPT_DEVICE_DAILY_LIMIT: value })
      .appOptions.dailyLimits;

  it("それぞれの環境変数を読む", () => {
    const config = read({ ANALYSIS_DAILY_LIMIT: "1", INSIGHT_DAILY_LIMIT: "2", TRANSCRIPT_DAILY_LIMIT: "3", TRANSCRIPT_DEVICE_DAILY_LIMIT: "4" });
    expect(config.appOptions.dailyLimits).toEqual({ analysis: 1, insight: 2, transcript: 3, transcriptPerDevice: 4 });
  });

  it("0は、0として通る", () => {
    expect(all("0")).toEqual({ analysis: 0, insight: 0, transcript: 0, transcriptPerDevice: 0 });
  });

  it.each(["", "  ", "-1", "1.5", "abc"])("不正な値 %j は、指定しない(既定に戻る)", (value) => {
    expect(all(value)).toEqual({});
  });
});

describe("Googleのログイン", () => {
  it("クライアントIDと秘密の両方があれば、有効にする", () => {
    const config = read({ GOOGLE_CLIENT_ID: "id", SESSION_SECRET: "secret", OWNER_EMAILS: "a@example.com,b@example.com" });
    expect(config.appOptions.ownerLogin).toEqual({
      googleClientId: "id",
      sessionSecret: "secret",
      ownerEmails: ["a@example.com", "b@example.com"],
    });
  });

  it.each(["GOOGLE_CLIENT_ID", "SESSION_SECRET"])("%s だけなら、無効にする", (name) => {
    expect(read({ [name]: "value" }).appOptions.ownerLogin).toBeUndefined();
  });
});

describe("分析の基盤", () => {
  it("6つの設定が全部あれば、有効にする。カンマ区切りは分ける", () => {
    expect(read(analysisEnv).analysis).toEqual({
      bucket: "bucket",
      cluster: "cluster",
      taskDefinition: "task",
      containerName: "runner",
      subnets: ["subnet-a", "subnet-b"],
      securityGroups: ["sg-a"],
    });
  });

  it.each(Object.keys(analysisEnv))("%s が欠けていれば、無効にする", (name) => {
    expect(read({ ...analysisEnv, [name]: "" }).analysis).toBeUndefined();
  });

  it("カンマと空白だけの一覧は、指定なしとみなす", () => {
    expect(read({ ...analysisEnv, ANALYSIS_SUBNETS: " , " }).analysis).toBeUndefined();
  });
});
