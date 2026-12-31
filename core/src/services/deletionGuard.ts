import type { EventRecord } from "../domain/types.js";
import { conflict } from "../lib/errors.js";
import type { ServiceContext } from "./context.js";

/** 削除中のイベントには、何も書き足さない・変えない */
export function assertNotDeleting(event: EventRecord | undefined): void {
  if (event?.deletingAt !== undefined) throw conflict("event_deleting", "このイベントは削除中です");
}

/** テーマのIDから、イベントが削除中でないかを確かめる */
export async function assertSessionNotDeleting(ctx: ServiceContext, sessionId: string): Promise<void> {
  const session = await ctx.repos.sessions.get(sessionId);
  if (session) assertNotDeleting(await ctx.repos.events.get(session.eventId));
}
