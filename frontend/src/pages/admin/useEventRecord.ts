import type { AdminApi } from "../../api/admin.ts";
import { ApiError } from "../../api/client.ts";
import type { EventRecord } from "../../api/types.ts";
import { useLoad } from "../../lib/useLoad.ts";

/** 読み込みの失敗を、画面の文にする。404 は、message にする */
export function describeNotFound(message: string, describeError: (e: unknown) => string) {
  return (e: unknown) => (e instanceof ApiError && e.status === 404 ? message : describeError(e));
}

/** イベント1件を読む。見つからなければ、案内の文にする */
export function useEventRecord(api: AdminApi, eventId: string, describeError: (e: unknown) => string) {
  return useLoad<EventRecord>(
    () => api.getEvent(eventId),
    describeNotFound("イベントが見つかりません。", describeError),
    [api, eventId],
  );
}
