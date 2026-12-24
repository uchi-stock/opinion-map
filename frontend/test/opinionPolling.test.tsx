import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REFRESH_INTERVAL_MS } from "../src/lib/useVisiblePolling.ts";
import { ParticipantPage } from "../src/pages/ParticipantPage.tsx";
import { json, opinion, SESSION, stubFetch } from "./helpers.ts";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  window.localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

/** 時計を、読み直しの間隔より少し先まで進める */
const tick = () => act(async () => void (await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS + 100)));

const setupUser = () => userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });

/** 意見の一覧を、テストの途中で増やしたり、失敗させたりできるバックエンドの代わり */
function fakeBackend() {
  const state = { opinions: [opinion("o1", "最初の意見")], fail: false };
  const mock = stubFetch((url) => {
    if (url.endsWith("/opinions")) {
      if (state.fail) return json({ error: { code: "server_error", message: "読み直しの失敗" } }, 500);
      return json({ hidden: false, opinions: state.opinions });
    }
    return json(SESSION);
  });
  const listCalls = () => mock.mock.calls.filter(([url]) => String(url).endsWith("/opinions")).length;
  return { state, mock, listCalls };
}

describe("参加者の画面: ほかの人の投稿の自動更新", () => {
  it("時間がたつと、一覧を読み直し、新しい意見がボードに出る", async () => {
    const { state } = fakeBackend();
    render(<ParticipantPage sessionId="s1" />);
    await screen.findByText("最初の意見");
    state.opinions = [...state.opinions, opinion("o2", "ほかの人の意見")];
    await tick();
    expect(screen.getByText("ほかの人の意見")).toBeInTheDocument();
  });

  it.each(["#post", "#record"])("%s の画面を開いている間は、読み直さない。閉じると、また読み直す", async (hash) => {
    const { listCalls } = fakeBackend();
    window.history.replaceState(null, "", `/${hash}`);
    const user = setupUser();
    render(<ParticipantPage sessionId="s1" />);
    const back = await screen.findByRole("button", { name: "ボードへ戻る" });
    const before = listCalls();
    await tick();
    await tick();
    expect(listCalls()).toBe(before);
    await user.click(back);
    await tick();
    expect(listCalls()).toBeGreaterThan(before);
  });

  it("読み直しに失敗しても、表示は変わらない", async () => {
    const { state, listCalls } = fakeBackend();
    render(<ParticipantPage sessionId="s1" />);
    await screen.findByText("最初の意見");
    state.fail = true;
    const before = listCalls();
    await tick();
    expect(listCalls()).toBeGreaterThan(before);
    expect(screen.getByText("最初の意見")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByText("読み直しの失敗")).toBeNull();
  });

  it("自分の投稿を編集している途中に読み直しても、入力は消えない", async () => {
    window.localStorage.setItem("opinion-map-my-opinions", JSON.stringify({ o1: "k".repeat(22) }));
    const { state } = fakeBackend();
    const user = setupUser();
    render(<ParticipantPage sessionId="s1" />);
    await user.click(await screen.findByRole("button", { name: "一覧" }));
    await user.click(await screen.findByRole("button", { name: "編集する" }));
    const box = screen.getByRole("textbox", { name: "意見を直す" });
    await user.clear(box);
    await user.type(box, "書きかけの文");
    state.opinions = [...state.opinions, opinion("o2", "ほかの人の意見")];
    await tick();
    expect(screen.getByText("ほかの人の意見")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "意見を直す" })).toHaveValue("書きかけの文");
  });

  it("読み直しの応答が、あとから押した🔄の応答より遅れて届いても、古い一覧に戻さない", async () => {
    let release: (() => void) | undefined;
    let calls = 0;
    stubFetch((url) => {
      if (!url.endsWith("/opinions")) return json(SESSION);
      calls++;
      const old = json({ hidden: false, opinions: [opinion("o1", "最初の意見")] });
      // 2回目(定期の読み直し)の応答だけを、止めておく
      if (calls === 2) return new Promise<Response>((resolve) => (release = () => resolve(old)));
      if (calls === 1) return old;
      return json({ hidden: false, opinions: [opinion("o1", "最初の意見"), opinion("o2", "あとの意見")] });
    });
    const user = setupUser();
    render(<ParticipantPage sessionId="s1" />);
    await screen.findByText("最初の意見");
    await tick();
    await user.click(screen.getByRole("button", { name: "更新" }));
    await screen.findByText("あとの意見");
    await act(async () => release!());
    expect(screen.getByText("あとの意見")).toBeInTheDocument();
  });

  it("意見を参加者に見せないテーマでは、読み直さない", async () => {
    const mock = stubFetch((url) =>
      url.endsWith("/opinions") ? json({ hidden: true, opinions: [] }) : json({ ...SESSION, showOpinions: false }),
    );
    render(<ParticipantPage sessionId="s1" />);
    await screen.findByRole("link", { name: "意見を投稿する" });
    const before = mock.mock.calls.filter(([url]) => String(url).endsWith("/opinions")).length;
    await tick();
    expect(mock.mock.calls.filter(([url]) => String(url).endsWith("/opinions")).length).toBe(before);
  });

  it("テーマが見つからないときは、一覧を読み直し続けない", async () => {
    const mock = stubFetch(() => json({ error: { code: "not_found", message: "なし" } }, 404));
    render(<ParticipantPage sessionId="nope" />);
    await screen.findByText("ページが見つかりません");
    const before = mock.mock.calls.filter(([url]) => String(url).endsWith("/opinions")).length;
    await tick();
    expect(mock.mock.calls.filter(([url]) => String(url).endsWith("/opinions")).length).toBe(before);
  });
});
