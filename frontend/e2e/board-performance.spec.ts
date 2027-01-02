import fs from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures.ts";

// 意見が多いときの、ボードの表示の速さとスクロールの引っかかりを測る(#215)。iphone の設定だけで実行する。
// デモ版はバックエンドがブラウザの中で動くので、通信の時間は含まない(データを読む処理と、描画の時間)
const COUNTS = [100, 500, 1500];
/** 完了条件の目安: 500件で、ボードが2秒以内に出る */
const TARGET = { count: 500, ms: 2000 };
/** 遅い端末の参考値。CI の CPU は速いので、4倍遅くした値も出す(判定には使わない) */
const SLOW_CPU_RATE = 4;

/** ボードが現れて、画面に描かれたあとの時刻(ページを開き始めてからのミリ秒)を記録する */
function recordBoardTime() {
  const observer = new MutationObserver(() => {
    if (!document.querySelector('[data-testid="sticky-board"]')) return;
    observer.disconnect();
    // 2回目の requestAnimationFrame は、1回目の描画のあとに呼ばれる
    requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { boardShownAt: number }).boardShownAt = performance.now())));
  });
  observer.observe(document, { childList: true, subtree: true });
}

/** ボードのあるページを開き、ボードが描かれるまでの時間(ms)を返す */
async function openBoard(page: Page, path: string): Promise<number> {
  await page.goto(path);
  await page.waitForFunction(() => "boardShownAt" in window);
  return page.evaluate(() => (window as unknown as { boardShownAt: number }).boardShownAt);
}

/** 指で送る程度の量(1フレームに100px)で120フレーム送り、フレームの間隔を測る */
async function measureScroll(page: Page) {
  return page.evaluate(async () => {
    const intervals: number[] = [];
    let last = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
    for (let i = 0; i < 120; i++) {
      window.scrollBy(0, 100);
      const now = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
      intervals.push(now - last);
      last = now;
    }
    const sorted = [...intervals].sort((a, b) => a - b);
    return {
      p95: sorted[Math.floor(sorted.length * 0.95)]!,
      max: sorted[sorted.length - 1]!,
      slow: intervals.filter((ms) => ms > 50).length,
    };
  });
}

test("意見が100・500・1500件のときの、ボードの表示時間とスクロール", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await page.addInitScript(recordBoardTime);
  const cpu = await page.context().newCDPSession(page);
  const rows: string[] = [];
  let targetMs = Number.POSITIVE_INFINITY;

  for (const count of COUNTS) {
    // 1回目で意見を足し、2回目(クエリなし)を測る。足す時間は、結果に含めない
    await page.goto(`/?demoOpinions=${count}`);
    const path = await page.getByRole("link", { name: "参加者の画面（サンプル）" }).getAttribute("href");
    const times: number[] = [];
    for (let i = 0; i < 3; i++) times.push(await openBoard(page, path!));
    const shown = [...times].sort((a, b) => a - b)[1]!;
    if (count === TARGET.count) targetMs = shown;
    const notes = await page.getByTestId("sticky-note").count();
    const scroll = await measureScroll(page);
    await cpu.send("Emulation.setCPUThrottlingRate", { rate: SLOW_CPU_RATE });
    const slowShown = await openBoard(page, path!);
    await cpu.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    rows.push(
      `| ${count} | ${notes} | ${Math.round(shown)} | ${Math.round(slowShown)} | ${Math.round(scroll.p95)} | ${Math.round(scroll.max)} | ${scroll.slow} |`,
    );
  }

  const report = [
    "### ボードの表示の計測（iphone の設定）",
    "",
    `| 意見の件数 | 描いた付箋 | 表示まで(ms、3回の中央値) | CPU ${SLOW_CPU_RATE}倍遅い場合の表示まで(ms) | スクロールのフレーム間隔 p95(ms) | 最大(ms) | 50ms超の回数(120フレーム中) |`,
    "| ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...rows,
    "",
  ].join("\n");
  console.log(report);
  await testInfo.attach("board-performance", { body: report, contentType: "text/markdown" });
  const summary = process.env["GITHUB_STEP_SUMMARY"];
  if (summary) fs.appendFileSync(summary, `${report}\n`);

  expect(targetMs).toBeLessThan(TARGET.ms);
});
