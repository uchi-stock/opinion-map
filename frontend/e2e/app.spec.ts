import { expect, test } from "./fixtures.ts";
import { expectNoHorizontalOverflow } from "./layout.ts";
import { captureScreenshot } from "./screenshot.ts";

// ヘッダーが付いていないと、違反が 0 件でも意味が無いので、付いていることを確かめる
test("画面に、CSP(Report-Only)のヘッダーが付く", async ({ page }) => {
  for (const path of ["/", "/admin"]) {
    const response = await page.goto(path);
    expect(response?.headers()["content-security-policy-report-only"]).toContain("default-src 'self'");
  }
});

// 最初の表示を止めないよう、最初に読む CSS を小さくする(issue #214)。日本語フォントの @font-face の宣言は、後から読む
test.describe("最初に読む CSS", () => {
  // 最初の HTML が読む CSS の URL
  async function initialStylesheets(request: import("@playwright/test").APIRequestContext): Promise<string[]> {
    const html = await (await request.get("/")).text();
    return [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)].map((match) => match[1]!);
  }

  test("Bootstrap は、使っているクラスの規則だけを、最初に読む CSS に入れる", async ({ request }) => {
    const css = (await Promise.all((await initialStylesheets(request)).map(async (href) => (await request.get(href)).text()))).join("");
    expect(css).toContain(".btn-primary");
    expect(css).not.toContain(".accordion-button");
  });

  test("フォントの宣言は、最初に読む CSS に入れず、後から読む", async ({ page, request }) => {
    const hrefs = await initialStylesheets(request);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(await (await request.get(href)).text()).not.toContain("@font-face");
    }

    await page.goto("/");
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.fonts].some((font) => font.family.includes("M PLUS Rounded 1c") && font.status === "loaded"),
        ),
      )
      .toBe(true);
  });

  test("フォントの CSS を読めなくても、画面は端末のフォントで表示される", async ({ page, request }) => {
    const initial = await initialStylesheets(request);
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    await page.route("**/*.css", (route) =>
      initial.includes(new URL(route.request().url()).pathname) ? route.continue() : route.abort(),
    );
    // 読み込みの失敗が処理されたことを、警告で確かめる(処理されないと、警告は出ず、pageerror になる)
    const warned = page.waitForEvent("console", {
      predicate: (message) => message.text().includes("フォントを読み込めませんでした"),
      timeout: 10_000,
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Opinion Map" })).toBeVisible();
    await expect(page.getByRole("region", { name: "サンプル" })).toBeVisible();
    await warned;
    expect(errors).toEqual([]);
  });
});

test.describe("トップページ", () => {
  test("サンプルのボードが表示される", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Opinion Map" })).toBeVisible();
    await expect(page.getByRole("region", { name: "サンプル" })).toBeVisible();
    // 招待がなくても、公開中のイベントを選んで、入れる
    const events = page.getByRole("region", { name: "公開中のイベント" });
    await expect(events.getByRole("link").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `top-${testInfo.project.name}`, `トップページ(${testInfo.project.name})`);
  });
});

test.describe("参加者の画面", () => {
  test("意見を投稿し、一覧に出て、いいねできる", async ({ page }, testInfo) => {
    await page.goto("/");
    await page.getByRole("link", { name: "参加者の画面（サンプル）" }).click();
    // 基本は、ボード(ホワイトボード)。投稿は、リンクから開く
    await expect(page.getByTestId("sticky-note").first()).toBeVisible();
    await expect(page.getByRole("form", { name: "意見の投稿フォーム" })).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `participant-board-${testInfo.project.name}`, `参加者のボード(${testInfo.project.name})`);

    await page.getByRole("link", { name: "意見を投稿する" }).click();
    await expect(page.getByRole("form", { name: "意見の投稿フォーム" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `participant-form-${testInfo.project.name}`, `参加者の投稿画面(${testInfo.project.name})`);

    const text = "E2Eテストからの投稿です";
    await page.getByLabel("あなたの意見").fill(text);
    await page.getByRole("button", { name: "投稿する" }).click();
    await expect(page.getByText("投稿しました。ありがとうございます。")).toBeVisible();

    const list = page.getByRole("region", { name: "投稿された意見" });
    await expect(list.getByText(text)).toBeVisible();

    const like = list.getByRole("button", { name: /^いいね/ }).first();
    await like.click();
    await expect(list.getByRole("button", { name: /^いいね済み/ }).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `participant-list-${testInfo.project.name}`, `投稿といいねのあと(${testInfo.project.name})`);
  });
});

test.describe("話した内容から付箋を作る", () => {
  test("文字から候補を作り、選んで投稿すると、ボードに出る", async ({ page }, testInfo) => {
    // ヘッドレスのブラウザには、音声認識が無い。入口が出るよう、代わりを置く(文字は、手で入れる)
    await page.addInitScript(() => {
      (window as unknown as { SpeechRecognition: unknown }).SpeechRecognition = class {
        start() {}
      };
    });
    await page.goto("/");
    await page.getByRole("link", { name: "参加者の画面（サンプル）" }).click();
    await page.getByRole("link", { name: "話した内容から付箋を作る" }).click();
    await expect(page.getByRole("heading", { name: "話した内容から、付箋を作る" })).toBeVisible();
    await page.getByLabel("話した内容（文字）").fill("録音から作った意見です。次の会議はいつですか？");
    await page.getByRole("button", { name: "付箋の候補を作る" }).click();
    await expect(page.getByRole("checkbox", { name: "この付箋を投稿する" })).toHaveCount(2);
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `record-candidates-${testInfo.project.name}`, `話した内容からの付箋の候補(${testInfo.project.name})`);
    await page.getByRole("button", { name: "選んだ付箋を投稿する" }).click();
    await expect(page.getByText("投稿しました。ありがとうございます。")).toBeVisible();
    await expect(page.getByTestId("sticky-note").filter({ hasText: "録音から作った意見です" })).toBeVisible();
  });
});

test.describe("管理画面", () => {
  // デモ版は管理者のトークン（合言葉）が入力済みになる。Google ログインの画面は、E2E の対象外(外部サービスのため)
  test("イベント一覧が表示される", async ({ page }, testInfo) => {
    await page.goto("/admin");
    await expect(page.locator("main")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-${testInfo.project.name}`, `管理画面(${testInfo.project.name})`);
  });

  test("イベントのページは、コンパクト。編集、招待URL、テーマの追加は、別の画面", async ({ page }, testInfo) => {
    await page.goto("/admin");
    await page.locator('a[href^="/admin/events/"]:not([href$="/new"])').first().click();
    const info = page.getByRole("region", { name: "イベントの情報" });
    await expect(info).toBeVisible();
    await expect(page.getByLabel("イベント名")).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-event-${testInfo.project.name}`, `イベントのページ(${testInfo.project.name})`);

    // 重い操作は、メニューから、別の画面へ移る
    await page.getByRole("navigation", { name: "このイベントの操作" }).getByRole("link", { name: /^招待URLとQR/ }).click();
    await expect(page.getByRole("img", { name: "招待URLのQRコード" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-invite-${testInfo.project.name}`, `招待URLとQR(${testInfo.project.name})`);

    await page.goBack();
    await page.getByRole("link", { name: "テーマを追加" }).click();
    await expect(page.getByRole("form", { name: "テーマを作る" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test("テーマのページは、意見とボードを最初に見せる", async ({ page }, testInfo) => {
    await page.goto("/admin");
    await page.locator('a[href^="/admin/events/"]:not([href$="/new"])').first().click();
    await page.locator('a[href*="/sessions/"]:not([href$="/new"])').first().click();
    const opinions = page.getByRole("region", { name: "投稿された意見" });
    await expect(opinions).toBeVisible();
    // 設定のフォームより前に、意見が出ている(画面の上のほうにある)
    const top = await opinions.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    expect(top).toBeLessThan(700);
    // 基本はボード。意見の管理は、リンクから開く
    await expect(page.getByTestId("sticky-note").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-theme-board-${testInfo.project.name}`, `テーマのページ・ボード(${testInfo.project.name})`);
    await page.getByRole("link", { name: "意見を管理する" }).click();
    await expect(page.getByRole("button", { name: "ボードへ戻る" })).toBeVisible();
    await page.getByRole("button", { name: "ボードへ戻る" }).click();
    await expect(page.getByTestId("sticky-note").first()).toBeVisible();
  });

  test("下書きのイベントは、イベント名を入力して削除できる", async ({ page }, testInfo) => {
    await page.goto("/admin/events/new");
    await page.getByLabel("イベント名").fill("削除するイベント");
    await page.getByRole("button", { name: "作る" }).click();
    // 作ったあとは、イベントのページに移る。下書きは、そのまま削除できる
    await page.waitForURL((url) => !url.pathname.endsWith("/new"));
    await page.goto(`${new URL(page.url()).pathname}/edit`);
    const section = page.getByRole("region", { name: "イベントの削除" });
    const remove = section.getByRole("button", { name: "このイベントを削除する" });
    await expect(remove).toBeDisabled();
    await section.getByRole("textbox").fill("削除するイベント");
    await expectNoHorizontalOverflow(page);
    await captureScreenshot(page, testInfo, `admin-event-delete-${testInfo.project.name}`, `イベントの削除(${testInfo.project.name})`);
    await remove.click();
    await page.waitForURL((url) => url.pathname.endsWith("/admin"));
    await expect(page.getByRole("region", { name: "イベント一覧" }).getByRole("link").first()).toBeVisible();
    await expect(page.getByText("削除するイベント")).toHaveCount(0);
  });
});
