import { useState, type FormEvent } from "react";
import type { AdminApi } from "../../api/admin.ts";
import type { EventRecord } from "../../api/types.ts";

/** イベントを、属するものごと削除する。戻せないので、イベント名の入力で確認する */
export function DeleteEventSection({
  api,
  event,
  describeError,
  onDeleted,
}: {
  api: AdminApi;
  event: EventRecord;
  describeError: (e: unknown) => string;
  onDeleted: () => void;
}) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim() === event.name.trim();

  async function remove(e: FormEvent) {
    e.preventDefault();
    if (busy || !confirmed) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteEvent(event.id);
      onDeleted();
    } catch (err) {
      setError(describeError(err));
      setBusy(false);
    }
  }

  return (
    <section className="mt-4 pt-3 border-top" aria-label="イベントの削除">
      <h2 className="h6 fw-bold text-danger">イベントの削除</h2>
      {event.status === "active" ? (
        <p className="small text-body-secondary mb-0">公開中のイベントは削除できません。先に、状態を「終了」か「下書き」にしてください。</p>
      ) : (
        <form onSubmit={(e) => void remove(e)}>
          <p className="small mb-2">
            テーマ、意見、いいね、議題の提案、分析の結果と案、議論の記録を、すべて削除します。<strong>元に戻せません。</strong>
          </p>
          <label htmlFor="ev-delete-name" className="form-label small">
            確認のため、イベント名「{event.name}」を入力してください
          </label>
          <input id="ev-delete-name" className="form-control mb-2" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="submit" className="btn btn-danger w-100" disabled={busy || !confirmed}>
            {busy ? "削除しています…" : "このイベントを削除する"}
          </button>
          {error && (
            <div className="alert alert-danger mt-3 mb-0" role="alert">
              {error}
            </div>
          )}
        </form>
      )}
    </section>
  );
}
