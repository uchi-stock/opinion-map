import { expect, test } from "./fixtures.ts";
import { expectNoHorizontalOverflow } from "./layout.ts";
import { captureScreenshot } from "./screenshot.ts";

// 管理画面の主な画面。スタイルを絞ったときの崩れは、スクリーンショットで見つける(issue #214)。
// デモ版のイベントのIDは固定(/admin/events/demo-event)

/** サンプルのテーマを開いて分析し、分析の欄を返す */
async function analyzeSampleTheme(page: import("@playwright/test").Page) {
  await page.goto("/admin/events/demo-event");
  await page.locator('a[href*="/sessions/"]:not([href$="/new"])').first().click();
  const analysis = page.getByRole("region", { name: "AIによる分析" });
  await analysis.getByRole("button", { name: "分析する", exact: true }).click();
  await expect(analysis.getByRole("region", { name: "未分類" })).toBeVisible({ timeout: 15_000 });
  return analysis;
}

test.describe("管理画面の主な画面", () => {
  test("分析の結果と、AIの案が表示される", async ({ page }, testInfo) => {
    const analysis = await analyzeSampleTheme(page);
    await analysis.getByRole("button", { name: "共通点・相違点を考える（AIの案）" }).first().click();
    await expect(analysis.getByRole("group", { name: "AIによる提案" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-analysis-${testInfo.project.name}`, `分析の結果(${testInfo.project.name})`);
  });

  test("議題の提案を、承認の前に確認できる", async ({ page }, testInfo) => {
    await page.goto("/admin/events/demo-event/proposals");
    // 保存のあとに読み直してから、チェックが付く(check() は、すぐに付かないと失敗する)
    const accepting = page.getByLabel("議題の提案を受け付ける");
    await accepting.click();
    await expect(accepting).toBeChecked();
    await page.goto("/e/demo-event");
    await page.getByLabel(/^話したい議題/).fill("次の会議の進め方");
    await page.getByLabel(/^ひとこと/).fill("時間の配り方を話したいです");
    await page.getByRole("button", { name: "議題を提案する" }).click();
    await expect(page.getByText("提案しました。管理者が確認します。")).toBeVisible();

    await page.goto("/admin/events/demo-event/proposals");
    await expect(page.getByTestId("admin-proposal")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-proposals-${testInfo.project.name}`, `議題の提案(${testInfo.project.name})`);
  });

  test("議論の記録を、下書きから作って保存できる", async ({ page }, testInfo) => {
    await analyzeSampleTheme(page);

    await page.getByRole("navigation", { name: "このテーマの操作" }).getByRole("link", { name: "議論の記録" }).click();
    await page.getByRole("button", { name: "要約から下書きを取り込む" }).click();
    await page.getByRole("button", { name: "次の行動を足す" }).click();
    await page.getByRole("textbox", { name: "次の行動 1" }).fill("次の会議の日程を決める");
    await page.getByRole("textbox", { name: "担当 1" }).fill("進行役");
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-notes-draft-${testInfo.project.name}`, `議論の記録の下書き(${testInfo.project.name})`);
    await page.getByRole("button", { name: "記録を保存する" }).click();
    await expect(page.getByText("保存しました。参加者には見えません。")).toBeVisible();
    await captureScreenshot(page, testInfo, `admin-notes-saved-${testInfo.project.name}`, `議論の記録の保存のあと(${testInfo.project.name})`);
  });
});
