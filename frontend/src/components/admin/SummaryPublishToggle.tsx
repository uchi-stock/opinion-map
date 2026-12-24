import { useState } from "react";
import type { AdminApi } from "../../api/admin.ts";
import type { SessionRecord } from "../../api/types.ts";

/** 要約を参加者に公開するか。AIの要約なので、運営者が確認してから公開する。採用した案だけが、一緒に出る */
export function SummaryPublishToggle({
  api,
  session,
  describeError,
  onChanged,
}: {
  api: AdminApi;
  session: SessionRecord;
  describeError: (e: unknown) => string;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(published: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.updateSession(session.id, { summaryPublished: published });
      await onChanged();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-3">
      <div className="form-check">
        <input
          id="summary-published"
          type="checkbox"
          className="form-check-input"
          checked={session.summaryPublished === true}
          disabled={busy}
          onChange={(e) => void change(e.target.checked)}
        />
        <label htmlFor="summary-published" className="form-check-label">
          この要約を参加者に公開する
        </label>
      </div>
      <p className="small text-body-secondary mb-0">公開すると、参加者は「要約（AI）」を見られます。案は、採用したものだけが出ます。</p>
      {error && (
        <div className="text-danger small" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
