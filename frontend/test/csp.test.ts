// @vitest-environment node
import { readFileSync } from "node:fs";
import config, { CONTENT_SECURITY_POLICY } from "../vite.config.ts";

// 本番の CSP(serverless.yml)と、E2E で使う preview の CSP(vite.config.ts)は、1か所の定数にできない。
// 片方だけを変えて、E2E が本番と違う制約で動くのを防ぐため、文字列の一致を確かめる
const HEADER = "Content-Security-Policy-Report-Only";

/** serverless.yml の、ヘッダーの `Value: >-` の行を、YAML の畳み込みと同じく空白でつなぐ */
function headerValueInServerless(name: string): string {
  const lines = readFileSync(new URL("../../backend/serverless.yml", import.meta.url), "utf8").split("\n");
  const header = lines.findIndex((line) => line.trim() === `- Header: ${name}`);
  expect(header).toBeGreaterThanOrEqual(0);
  const start = lines.findIndex((line, i) => i > header && line.trim() === "Value: >-");
  expect(start).toBeGreaterThan(header);
  const indent = lines[start]!.indexOf("Value:");
  const block: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (line.search(/\S/) <= indent) break;
    block.push(line.trim());
  }
  return block.join(" ");
}

describe("Content-Security-Policy", () => {
  it("serverless.yml と vite preview の値が、同じ", () => {
    expect(headerValueInServerless(HEADER)).toBe(CONTENT_SECURITY_POLICY);
    expect(config.preview?.headers?.[HEADER]).toBe(CONTENT_SECURITY_POLICY);
  });

  it("フォントは、data: で埋め込まない(font-src 'self' に違反するため)", () => {
    const limit = config.build?.assetsInlineLimit;
    assert(typeof limit === "function");
    expect(limit("font.woff", Buffer.from(""))).toBe(false);
    expect(limit("font.woff2", Buffer.from(""))).toBe(false);
    // フォント以外は、Vite の既定のまま
    expect(limit("image.png", Buffer.from(""))).toBeUndefined();
  });

  it("スクリプトに、インラインの実行や、ワイルドカードを許さない", () => {
    const script = CONTENT_SECURITY_POLICY.split("; ").find((d) => d.startsWith("script-src "));
    expect(script).toBe("script-src 'self' https://accounts.google.com/gsi/client");
  });
});
