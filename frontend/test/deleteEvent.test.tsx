import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminApi } from "../src/api/admin.ts";
import type { EventRecord } from "../src/api/types.ts";
import { DeleteEventSection } from "../src/components/admin/DeleteEventSection.tsx";
import { saveAdminToken } from "../src/lib/adminToken.ts";
import { AdminEventEditPage } from "../src/pages/admin/AdminEventEditPage.tsx";
import { AdminEventsPage } from "../src/pages/admin/AdminEventsPage.tsx";
import { json, stubFetch } from "./helpers.ts";

const at = "2026-01-01T00:00:00.000Z";
const event = (over: Partial<EventRecord> = {}): EventRecord => ({
  id: "e1",
  name: "カンファレンス",
  description: "",
  status: "archived",
  createdAt: at,
  updatedAt: at,
  ...over,
});

const api = createAdminApi("token");
const describeError = (e: unknown) => (e as Error).message;
const button = () => screen.getByRole("button", { name: "このイベントを削除する" });
const nameInput = () => screen.getByLabelText(/イベント名「カンファレンス」を入力/);

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe("イベントの削除の欄", () => {
  it("イベント名を正しく入力するまで、削除できない。入力すると、削除を送る", async () => {
    const mock = stubFetch(() => json({ deleted: true }));
    const onDeleted = vi.fn();
    const user = userEvent.setup();
    render(<DeleteEventSection api={api} event={event()} describeError={describeError} onDeleted={onDeleted} />);
    expect(button()).toBeDisabled();
    await user.type(nameInput(), "カンファ");
    expect(button()).toBeDisabled();
    expect(mock).not.toHaveBeenCalled();
    await user.type(nameInput(), "レンス");
    await user.click(button());
    expect(mock).toHaveBeenCalledWith("/api/events/e1", expect.objectContaining({ method: "DELETE" }));
    expect(onDeleted).toHaveBeenCalledOnce();
  });

  it("失敗したら、理由を出して、もう一度試せる", async () => {
    stubFetch(() => json({ error: { code: "event_active", message: "公開中のイベントは削除できません" } }, 409));
    const onDeleted = vi.fn();
    const user = userEvent.setup();
    render(<DeleteEventSection api={api} event={event()} describeError={describeError} onDeleted={onDeleted} />);
    await user.type(nameInput(), "カンファレンス");
    await user.click(button());
    expect(await screen.findByRole("alert")).toHaveTextContent("公開中のイベントは削除できません");
    expect(button()).toBeEnabled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("公開中のイベントには、削除の操作を出さない", () => {
    render(<DeleteEventSection api={api} event={event({ status: "active" })} describeError={describeError} onDeleted={() => {}} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/公開中のイベントは削除できません/)).toBeInTheDocument();
  });
});

describe("削除の途中のイベント", () => {
  const backend = (record: EventRecord) =>
    stubFetch((url) => {
      if (url.endsWith("/me")) return json({ role: "owner" });
      if (url.endsWith("/events/e1")) return json(record);
      return json(url.endsWith("/events") ? { events: [record] } : { admins: [] });
    });

  it("一覧では「削除中」と出し、開けない", async () => {
    saveAdminToken("token");
    backend(event({ deletingAt: at }));
    render(<AdminEventsPage />);
    expect(await screen.findByText("削除中")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /カンファレンス/ })).not.toBeInTheDocument();
  });

  it("編集の画面では、フォームを出さない", async () => {
    saveAdminToken("token");
    backend(event({ deletingAt: at }));
    render(<AdminEventEditPage eventId="e1" />);
    expect(await screen.findByText(/このイベントは削除中です/)).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "イベントの設定" })).not.toBeInTheDocument();
  });

  it("終了したイベントの編集の画面には、削除の欄がある", async () => {
    saveAdminToken("token");
    backend(event());
    render(<AdminEventEditPage eventId="e1" />);
    expect(await screen.findByRole("region", { name: "イベントの削除" })).toBeInTheDocument();
  });
});
