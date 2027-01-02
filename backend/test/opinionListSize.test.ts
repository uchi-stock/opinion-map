import fs from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MAX_ANALYSIS_OPINIONS } from "../../core/src/analysis/types.js";
import { createInMemoryRepositories } from "../../core/src/repositories/inMemory.js";
import { toHttpApiResult } from "../src/lambdaAdapter.js";
import { createTestApp } from "./helpers.js";

/**
 * 意見が多いときの、一覧の応答の大きさを測る(#215)。本文は、上限の300文字の日本語。
 * 同じ文字の繰り返しは、実際より大幅に縮むので、ひらがなを並べ替えて、縮みにくい本文にする。
 */
const LAMBDA_RESPONSE_LIMIT = 6 * 1024 * 1024;
const at = "2026-01-01T00:00:00.000Z";

let seed = 1;
const hiragana = () => {
  seed = (seed * 48271) % 2147483647;
  return String.fromCharCode(0x3042 + (seed % 82));
};
const randomBody = () => Array.from({ length: 300 }, hiragana).join("");

async function measure(count: number) {
  const repos = createInMemoryRepositories();
  const t = createTestApp({ repos });
  const { sessionId } = await t.openSession();
  for (let i = 0; i < count; i++) {
    await repos.opinions.createIfAbsent({
      id: crypto.randomUUID(),
      sessionId,
      submissionId: `submission-${String(i).padStart(8, "0")}`,
      body: randomBody(),
      kind: "idea",
      status: "active",
      createdAt: at,
      updatedAt: at,
    });
  }
  const response = await t.call("GET", `/sessions/${sessionId}/opinions`);
  const gzipped = toHttpApiResult(response, "gzip");
  const wire = Buffer.from(gzipped.body, "base64");
  expect(JSON.parse(gunzipSync(wire).toString("utf8")).opinions).toHaveLength(count);
  return { count, raw: Buffer.byteLength(response.body), gzip: wire.length, lambda: Buffer.byteLength(gzipped.body) };
}

describe("意見の一覧の応答の大きさ", () => {
  it("1500件・各300文字でも、Lambda の上限に収まり、圧縮で半分以下になる", async () => {
    const results = [];
    for (const count of [100, 500, MAX_ANALYSIS_OPINIONS]) results.push(await measure(count));
    const kb = (bytes: number) => Math.round(bytes / 1024);
    const report = [
      "### 意見の一覧の応答の大きさ（本文は各300文字）",
      "",
      "| 意見の件数 | 圧縮なし(KiB) | gzip(KiB) |",
      "| ---: | ---: | ---: |",
      ...results.map((r) => `| ${r.count} | ${kb(r.raw)} | ${kb(r.gzip)} |`),
      "",
    ].join("\n");
    console.log(report);
    const summary = process.env["GITHUB_STEP_SUMMARY"];
    // backend のテストは、保存先を変えて2回実行する。表は、1回だけ出す
    if (summary && process.env["TEST_REPOS"] !== "dynamo") fs.appendFileSync(summary, `${report}\n`);

    const largest = results[results.length - 1]!;
    expect(largest.raw).toBeLessThan(LAMBDA_RESPONSE_LIMIT);
    expect(largest.lambda).toBeLessThan(LAMBDA_RESPONSE_LIMIT);
    expect(largest.gzip).toBeLessThan(largest.raw / 2);
  }, 60_000);
});
