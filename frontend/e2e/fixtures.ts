import { expect, test as cspTest } from "./cspFixture.js"; // symlink（dev-standards の共有部品）

// CSP の違反が 0 件であることを、すべての E2E で確かめる。
// securitypolicyviolation イベントは cspFixture が集める。ここでは、console の出力も集める。
// (Report-Only では frame-ancestors が無視される、という注意書きは、違反ではないので拾わない)
export const test = cspTest.extend<{ cspConsole: void }>({
  cspConsole: [
    async ({ page }, use) => {
      const violations: string[] = [];
      page.on("console", (message) => {
        if (/violates the following Content Security Policy/i.test(message.text())) violations.push(message.text());
      });
      await use();
      expect(violations).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
