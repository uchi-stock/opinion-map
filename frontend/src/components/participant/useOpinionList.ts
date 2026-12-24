import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, listOpinions } from "../../api/client.ts";
import { REFRESH_INTERVAL_MS, useVisiblePolling } from "../../lib/useVisiblePolling.ts";
import type { ListState } from "./types.ts";

/**
 * 投稿された意見の一覧。polling の間は、画面が見えているときだけ、定期的に読み直して、ほかの人の投稿を出す。
 */
export function useOpinionList(sessionId: string, polling: boolean) {
  const [listState, setListState] = useState<ListState>({ status: "loading" });
  // loadList を呼んだ回数。定期の読み直しより後に loadList が始まったら、古い応答は捨てる
  const loads = useRef(0);

  const loadList = useCallback(async () => {
    loads.current += 1;
    try {
      setListState({ status: "ready", list: await listOpinions(sessionId) });
    } catch (e) {
      setListState({ status: "error", message: e instanceof ApiError ? e.message : "読み込みに失敗しました。" });
    }
  }, [sessionId]);

  const refreshList = useCallback(async () => {
    const loadsAtStart = loads.current;
    try {
      const list = await listOpinions(sessionId);
      if (loads.current === loadsAtStart) setListState({ status: "ready", list });
    } catch {
      // 失敗しても、いまの表示を保つ
    }
  }, [sessionId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useVisiblePolling(() => {
    if (polling) void refreshList();
  }, REFRESH_INTERVAL_MS);

  return { listState, loadList };
}
