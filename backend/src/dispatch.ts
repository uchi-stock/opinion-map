import type { App } from "../../core/src/app.js";
import { consoleLogger, type Logger } from "../../core/src/lib/log.js";
import { toHttpApiResult, toHttpRequest, type HttpApiEvent, type HttpApiResult } from "./lambdaAdapter.js";

/** EventBridge の定期実行(1分ごと)などの、HTTPではないイベント */
export interface SourceEvent {
  source: string;
}

export type LambdaEvent = HttpApiEvent | SourceEvent;
export type LambdaResult = HttpApiResult | { closed: number } | { ignored: true };

export interface DispatchOptions {
  /** パスの先頭から取り除く部分 */
  apiPrefix?: string | undefined;
  log?: Logger;
}

/**
 * Lambda のイベントを振り分ける。
 * 定期実行は、制限時間が過ぎたテーマを締め切り、分析を始める。例外は握りつぶさず、Lambda を失敗させる(アラームが鳴るように)。
 * HTTPのイベントは source を持たない。知らない source のイベントは、ログを出して、何もしない。
 */
export async function dispatch(
  event: LambdaEvent,
  app: Pick<App, "handleRequest" | "sweepTimers">,
  { apiPrefix, log = consoleLogger }: DispatchOptions = {},
): Promise<LambdaResult> {
  if ("source" in event) {
    if (event.source === "aws.events") return { closed: await app.sweepTimers() };
    log("unknown_event_source", { source: event.source });
    return { ignored: true };
  }
  const request = toHttpRequest(event, apiPrefix ? { stripPrefix: apiPrefix } : {});
  return toHttpApiResult(await app.handleRequest(request), request.headers["accept-encoding"]);
}
