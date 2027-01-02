import { request } from "./client.ts";
import type {
  AdminAccount,
  AdminAccountList,
  AdminEventList,
  AdminOpinionList,
  AnalysisRun,
  AnalysisRunList,
  EventCreateRequest,
  EventDeletionResult,
  EventRecord,
  EventUpdateRequest,
  Insight,
  InsightList,
  InsightUpdateRequest,
  Me,
  ModerationRequest,
  ModerationResult,
  NotesEntry,
  NotesList,
  NotesSaveRequest,
  NotesSaveResult,
  Proposal,
  ProposalDecisionRequest,
  ProposalDecisionResult,
  ProposalList,
  SessionCreateRequest,
  SessionDetail,
  SessionList,
  SessionRecord,
  SessionUpdateRequest,
  UsageSummary,
} from "./types.ts";

/** 管理者向けのAPI。すべてのリクエストに、管理者のトークン（合言葉）を付ける */
export function createAdminApi(token: string) {
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const send = <T>(method: string, path: string, body?: unknown) =>
    request<T>(path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  const enc = encodeURIComponent;

  return {
    me(): Promise<Me> {
      return send("GET", "/me");
    },
    async listEvents(): Promise<EventRecord[]> {
      return (await send<AdminEventList>("GET", "/events")).events;
    },
    getEvent(id: string): Promise<EventRecord> {
      return send("GET", `/events/${enc(id)}`);
    },
    createEvent(input: EventCreateRequest): Promise<EventRecord> {
      return send("POST", "/events", input);
    },
    updateEvent(id: string, patch: EventUpdateRequest): Promise<EventRecord> {
      return send("PATCH", `/events/${enc(id)}`, patch);
    },
    /** 下書きか終了のイベントを、属するものごと消す。deleted が false なら、残りはサーバーが続けて消す */
    deleteEvent(id: string): Promise<EventDeletionResult> {
      return send("DELETE", `/events/${enc(id)}`);
    },
    listSessions(eventId: string): Promise<SessionList> {
      return send("GET", `/events/${enc(eventId)}/sessions`);
    },
    /** イベントのテーマを1件読む。組が合わなければ404 */
    getEventSession(eventId: string, sessionId: string): Promise<SessionDetail> {
      return send("GET", `/events/${enc(eventId)}/sessions/${enc(sessionId)}`);
    },
    createSession(eventId: string, input: SessionCreateRequest): Promise<SessionRecord> {
      return send("POST", `/events/${enc(eventId)}/sessions`, input);
    },
    updateSession(id: string, patch: SessionUpdateRequest): Promise<SessionRecord> {
      return send("PATCH", `/sessions/${enc(id)}`, patch);
    },
    listOpinions(sessionId: string): Promise<AdminOpinionList> {
      return send("GET", `/sessions/${enc(sessionId)}/opinions`);
    },
    async listAnalyses(sessionId: string): Promise<AnalysisRun[]> {
      return (await send<AnalysisRunList>("GET", `/sessions/${enc(sessionId)}/analyses`)).analyses;
    },
    moderateOpinion(id: string, status: ModerationRequest["status"]): Promise<ModerationResult> {
      return send("POST", `/opinions/${enc(id)}/moderation`, { status } satisfies ModerationRequest);
    },
    async listInsights(analysisId: string): Promise<Insight[]> {
      return (await send<InsightList>("GET", `/analyses/${enc(analysisId)}/insights`)).insights;
    },
    generateInsight(analysisId: string, clusterId: string): Promise<Insight> {
      return send("POST", `/analyses/${enc(analysisId)}/clusters/${enc(clusterId)}/insights`);
    },
    updateInsight(id: string, patch: InsightUpdateRequest): Promise<Insight> {
      return send("PATCH", `/insights/${enc(id)}`, patch);
    },
    async listNotes(eventId: string): Promise<NotesEntry[]> {
      return (await send<NotesList>("GET", `/events/${enc(eventId)}/notes`)).notes;
    },
    saveNotes(sessionId: string, input: NotesSaveRequest): Promise<NotesSaveResult> {
      return send("PUT", `/sessions/${enc(sessionId)}/notes`, input);
    },
    getUsage(eventId: string): Promise<UsageSummary> {
      return send("GET", `/events/${enc(eventId)}/usage`);
    },
    async listProposals(eventId: string): Promise<Proposal[]> {
      return (await send<ProposalList>("GET", `/events/${enc(eventId)}/proposals`)).proposals;
    },
    decideProposal(id: string, decision: ProposalDecisionRequest): Promise<ProposalDecisionResult> {
      return send("POST", `/proposals/${enc(id)}/decision`, decision);
    },
    async listAdmins(): Promise<AdminAccount[]> {
      return (await send<AdminAccountList>("GET", "/admins")).admins;
    },
    addAdmin(email: string): Promise<AdminAccount> {
      return send("POST", "/admins", { email });
    },
    async removeAdmin(email: string): Promise<void> {
      await send("DELETE", `/admins/${enc(email)}`);
    },
    startAnalysis(sessionId: string): Promise<AnalysisRun> {
      return send("POST", `/sessions/${enc(sessionId)}/analyses`);
    },
    getAnalysis(id: string): Promise<AnalysisRun> {
      return send("GET", `/analyses/${enc(id)}`);
    },
    retryAnalysis(id: string): Promise<AnalysisRun> {
      return send("POST", `/analyses/${enc(id)}/retry`);
    },
  };
}
export type AdminApi = ReturnType<typeof createAdminApi>;
