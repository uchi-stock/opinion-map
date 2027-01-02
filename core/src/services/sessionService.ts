import type { SessionNotes, SessionRecord } from "../domain/types.js";
import type { NotesInput, SessionInput, SessionPatch } from "../domain/validation.js";
import { conflict, notFound } from "../lib/errors.js";
import type { ServiceContext } from "./context.js";
import { assertNotDeleting, assertSessionNotDeleting } from "./deletionGuard.js";

/** 更新が重なったときに、読み直してやり直す回数(最初の1回を含む) */
const MAX_UPDATE_ATTEMPTS = 3;

/** 設定の変更を当てた、新しいテーマを作る。session は書き換えない */
function applyPatch(session: SessionRecord, patch: SessionPatch, now: Date): SessionRecord {
  const { timerSeconds, ...rest } = patch;
  const next: SessionRecord = { ...session, ...rest, updatedAt: now.toISOString() };
  if (timerSeconds === null) delete next.timerSeconds;
  else if (timerSeconds !== undefined) next.timerSeconds = timerSeconds;
  // 公開中にした時点で、締め切りを決める。公開中でなくなれば、締め切りは消す
  if (next.status !== "active") delete next.deadlineAt;
  else if (session.status !== "active" || timerSeconds !== undefined) {
    if (next.timerSeconds === undefined) delete next.deadlineAt;
    else if (session.status !== "active" || session.deadlineAt === undefined) {
      next.deadlineAt = new Date(now.getTime() + next.timerSeconds * 1000).toISOString();
    }
  }
  return next;
}

export function createSessionService(ctx: ServiceContext) {
  async function load(id: string): Promise<SessionRecord> {
    const session = await ctx.repos.sessions.get(id);
    if (!session) throw notFound("テーマ");
    return session;
  }

  /**
   * 読んで、変更を当てて、版が変わっていなければ書く。ほかの更新が先に入っていたら、
   * 読み直して、同じ変更をもう一度当てる。apply は、何度呼んでもよい形にする
   */
  async function change(id: string, apply: (session: SessionRecord) => SessionRecord): Promise<SessionRecord> {
    for (let attempt = 0; attempt < MAX_UPDATE_ATTEMPTS; attempt++) {
      await assertSessionNotDeleting(ctx, id);
      const next = apply(await load(id));
      if (await ctx.repos.sessions.update(next)) return { ...next, version: (next.version ?? 0) + 1 };
    }
    throw conflict("session_changed", "ほかの操作と重なりました。もう一度お試しください");
  }

  return {
    async create(eventId: string, input: SessionInput): Promise<SessionRecord> {
      const event = await ctx.repos.events.get(eventId);
      if (!event) throw notFound("イベント");
      assertNotDeleting(event);
      const at = ctx.now().toISOString();
      const session: SessionRecord = {
        id: ctx.newId(),
        eventId,
        title: input.title,
        prompt: input.prompt,
        format: input.format,
        status: "draft",
        showOpinionsToParticipants: input.showOpinionsToParticipants,
        ...(input.timerSeconds === undefined ? {} : { timerSeconds: input.timerSeconds }),
        createdAt: at,
        updatedAt: at,
      };
      await ctx.repos.sessions.create(session);
      return session;
    },

    async listByEvent(eventId: string): Promise<SessionRecord[]> {
      const event = await ctx.repos.events.get(eventId);
      if (!event) throw notFound("イベント");
      return ctx.repos.sessions.listByEvent(eventId);
    },

    get: load,

    /** このイベントのテーマを1件読む。別のイベントのテーマは、存在しないものとして扱う */
    async getInEvent(eventId: string, sessionId: string): Promise<SessionRecord> {
      if (!(await ctx.repos.events.get(eventId))) throw notFound("イベント");
      const session = await load(sessionId);
      if (session.eventId !== eventId) throw notFound("テーマ");
      return session;
    },

    /** 議論の記録を保存する。記録を同時に書いたときは、後の保存が残る(更新日時で分かる)。設定の変更は消さない */
    async saveNotes(id: string, input: NotesInput): Promise<SessionRecord> {
      return change(id, (session) => {
        const at = ctx.now().toISOString();
        const notes: SessionNotes = {
          conclusion: input.conclusion,
          nextActions: input.nextActions,
          openQuestions: input.openQuestions,
          updatedAt: at,
        };
        return { ...session, notes, notesPublished: input.published, updatedAt: at };
      });
    },

    /**
     * イベントの全テーマの記録。管理者は、すべて(未公開を含む)。
     * 参加者は、公開済みのものだけで、下書きのイベント・テーマは存在しないものとして扱う
     */
    async listNotes(eventId: string, forAdmin: boolean): Promise<
      { sessionId: string; title: string; published: boolean; notes: SessionNotes }[]
    > {
      const event = await ctx.repos.events.get(eventId);
      if (!event || (!forAdmin && (event.status === "draft" || event.deletingAt !== undefined))) throw notFound("イベント");
      const sessions = await ctx.repos.sessions.listByEvent(eventId);
      return sessions
        .filter((s) => s.notes !== undefined && (forAdmin || (s.notesPublished === true && s.status !== "draft")))
        .map((s) => ({ sessionId: s.id, title: s.title, published: s.notesPublished === true, notes: s.notes! }));
    },

    async update(id: string, patch: SessionPatch): Promise<SessionRecord> {
      return change(id, (session) => applyPatch(session, patch, ctx.now()));
    },
  };
}
export type SessionService = ReturnType<typeof createSessionService>;
