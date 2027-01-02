import { expect, type Page } from "@playwright/test";

// 画面の横幅を超えてはみ出していないこと(iPhone で崩れていないこと)
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

