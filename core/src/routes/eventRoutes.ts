import type {
  AdminEvent,
  AdminEventList,
  AdminSession,
  ClientErrorResult,
  NotesList,
  NotesSaveResult,
  PublicEventList,
  SessionDetail,
  SessionList,
} from "../api/contract.js";
import type { EventRecord } from "../domain/types.js";
import type { Route, RouteDeps } from "./types.js";
import { parseEventCreate, parseEventPatch, parseNotes, parseClientError, parseSessionCreate, parseSessionPatch } from "../domain/validation.js";

/** eventRoutes: このグループのAPIの定義 */
export function eventRoutes(d: RouteDeps): Route[] {
  const { ctx, events, deletion, sessions, opinions, summaries, usage, admins } = d;
  /** 作った管理者のプロフィール画像を、イベントに添える */
  const withCreatorPictures = async (records: EventRecord[]): Promise<AdminEvent[]> => {
    const pictures = new Map((await admins.list()).map((a) => [a.email, a.picture]));
    return records.map((e) => {
      const picture = e.createdBy ? pictures.get(e.createdBy) : undefined;
      return picture ? { ...e, creatorPicture: picture } : e;
    });
  };
  return [
    {
      method: "POST",
      pattern: /^\/events$/,
      admin: true,
      handle: async ({ body, principal }) => ({
        status: 201,
        data: await events.create(parseEventCreate(body), principal?.kind === "owner" && principal.email ? principal.email : "(token)") satisfies AdminEvent,
      }),
    },
    {
      method: "GET",
      pattern: /^\/events$/,
      admin: true,
      handle: async () => ({ status: 200, data: { events: await withCreatorPictures(await events.list()) } satisfies AdminEventList }),
    },
    {
      // 一覧の1件と同じ形
      method: "GET",
      pattern: /^\/events\/(?<id>[^/]+)$/,
      admin: true,
      handle: async ({ params }) => ({ status: 200, data: (await withCreatorPictures([await events.get(params["id"]!)]))[0] }),
    },
    {
      method: "PATCH",
      pattern: /^\/events\/(?<id>[^/]+)$/,
      admin: true,
      handle: async ({ params, body }) => ({
        status: 200,
        data: await events.update(params["id"]!, parseEventPatch(body)) satisfies AdminEvent,
      }),
    },
    {
      // 消し切れなければ 202。残りは定期実行が消す
      method: "DELETE",
      pattern: /^\/events\/(?<id>[^/]+)$/,
      admin: true,
      handle: async ({ params }) => {
        const result = await deletion.remove(params["id"]!);
        return { status: result.deleted ? 200 : 202, data: result };
      },
    },
    {
      method: "POST",
      pattern: /^\/events\/(?<id>[^/]+)\/sessions$/,
      admin: true,
      handle: async ({ params, body }) => ({
        status: 201,
        data: await sessions.create(params["id"]!, parseSessionCreate(body)) satisfies AdminSession,
      }),
    },
    {
      method: "GET",
      pattern: /^\/events\/(?<id>[^/]+)\/sessions$/,
      admin: true,
      // serverNow は、画面が残り時間を、端末の時計に頼らず出すために使う
      handle: async ({ params }) => ({
        status: 200,
        data: { sessions: await sessions.listByEvent(params["id"]!), serverNow: ctx.now().toISOString() } satisfies SessionList,
      }),
    },
    {
      // 参加者向けの GET /sessions/:id とは、形を混ぜない。イベントとテーマの組が合わなければ 404
      method: "GET",
      pattern: /^\/events\/(?<id>[^/]+)\/sessions\/(?<sessionId>[^/]+)$/,
      admin: true,
      handle: async ({ params }) => ({
        status: 200,
        data: { session: await sessions.getInEvent(params["id"]!, params["sessionId"]!), serverNow: ctx.now().toISOString() } satisfies SessionDetail,
      }),
    },
    {
      method: "PATCH",
      pattern: /^\/sessions\/(?<id>[^/]+)$/,
      admin: true,
      handle: async ({ params, body }) => ({
        status: 200,
        data: await sessions.update(params["id"]!, parseSessionPatch(body)) satisfies AdminSession,
      }),
    },
    {
      // 画面の描画エラーの報告。ログに残すだけで、何も保存しない。量は1日の上限で抑える
      method: "POST",
      pattern: /^\/client-errors$/,
      admin: false,
      handle: async ({ body }) => {
        const report = parseClientError(body);
        await usage.consume("clientError", "global");
        ctx.log("client_error", { message: report.message, path: report.path });
        return { status: 202, data: { received: true } satisfies ClientErrorResult };
      },
    },
    {
      method: "GET",
      pattern: /^\/events\/(?<id>[^/]+)\/usage$/,
      admin: true,
      handle: async ({ params }) => ({ status: 200, data: await usage.summary(params["id"]!) }),
    },
    {
      method: "GET",
      pattern: /^\/sessions\/(?<id>[^/]+)\/summary$/,
      admin: false,
      handle: async ({ params }) => ({ status: 200, data: await summaries.getPublished(params["id"]!) }),
    },
    {
      method: "PUT",
      pattern: /^\/sessions\/(?<id>[^/]+)\/notes$/,
      admin: true,
      handle: async ({ params, body }) => {
        const session = await sessions.saveNotes(params["id"]!, parseNotes(body));
        // 保存した直後のテーマは、必ず記録を持つ
        return { status: 200, data: { notes: session.notes!, published: session.notesPublished === true } satisfies NotesSaveResult };
      },
    },
    {
      method: "GET",
      pattern: /^\/events\/(?<id>[^/]+)\/notes$/,
      admin: false,
      handle: async ({ params, principal }) => {
        // 管理者は、イベントの記録を、未公開を含めてすべて見られる
        const isAdmin = principal?.kind === "owner";
        return { status: 200, data: { notes: await sessions.listNotes(params["id"]!, isAdmin) } satisfies NotesList };
      },
    },
    {
      method: "GET",
      pattern: /^\/events\/(?<id>[^/]+)\/public$/,
      admin: false,
      handle: async ({ params }) => ({ status: 200, data: await opinions.getPublicEvent(params["id"]!) }),
    },
    {
      method: "GET",
      pattern: /^\/sessions\/(?<id>[^/]+)$/,
      admin: false,
      handle: async ({ params }) => ({ status: 200, data: await opinions.getPublicSession(params["id"]!) }),
    },
    {
      // 招待なしで、トップページに出す、公開中のイベントの一覧
      method: "GET",
      pattern: /^\/public\/events$/,
      admin: false,
      handle: async () => ({ status: 200, data: { events: await opinions.listPublicEvents() } satisfies PublicEventList }),
    },
  ];
}
