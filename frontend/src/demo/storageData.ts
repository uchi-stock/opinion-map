import type { InsightRecord } from "../../../core/src/insights/types.ts";
import type { AnalysisRunRecord } from "../../../core/src/analysis/types.ts";
import type { AdminRecord, ProposalRecord, ReactionRecord, EventRecord, OpinionRecord, SessionRecord } from "../../../core/src/domain/types.ts";

/** デモ版が、localStorage に保存するデータの形 */
export interface Data {
  events: EventRecord[];
  sessions: SessionRecord[];
  opinions: OpinionRecord[];
  analyses: AnalysisRunRecord[];
  admins: AdminRecord[];
  reactions: ReactionRecord[];
  proposals: ProposalRecord[];
  usage: Record<string, number>;
  /** テーマごとの、端末のハッシュと最後に見た時刻 */
  presence: Record<string, Record<string, string>>;
  insights: InsightRecord[];
}
