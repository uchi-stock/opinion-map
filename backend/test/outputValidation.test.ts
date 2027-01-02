import { describe, expect, it } from "vitest";
import { validateResult } from "../../core/src/analysis/validation.js";
import {
  parseClientError,
  parseEventPatch,
  parseNotes,
  parseProposalDecision,
  parseSessionCreate,
  parseSessionPatch,
} from "../../core/src/domain/validation.js";

const cluster = { id: "c1", level: 1, parentId: null, title: "題", summary: "要約", opinionIds: ["o1"] };
const result = (override: Record<string, unknown>) => ({ overview: "全体", clusters: [{ ...cluster, ...override }] });

describe("分析の出力の検証", () => {
  it.each([
    ["結果がオブジェクトでない", null],
    ["overviewが文字列でない", { overview: 1, clusters: [] }],
    ["clustersが配列でない", { overview: "", clusters: {} }],
    ["クラスタがオブジェクトでない", { overview: "", clusters: [[]] }],
    ["idが空", result({ id: "" })],
    ["levelが整数でない", result({ level: 1.5 })],
    ["parentIdの型が違う", result({ parentId: 1 })],
    ["親が無い", result({ parentId: "none" })],
    ["titleが文字列でない", result({ title: 1 })],
    ["summaryが文字列でない", result({ summary: 1 })],
    ["opinionIdsが配列でない", result({ opinionIds: "o1" })],
    ["opinionIdsに文字列以外がある", result({ opinionIds: [1] })],
    ["入力に無い投稿がある", result({ opinionIds: ["x"] })],
    ["idが重複", { overview: "", clusters: [cluster, cluster] }],
  ])("%s なら拒否する", (_name, raw) => {
    expect(() => validateResult(raw, ["o1"])).toThrow();
  });

  it("どのクラスタにも無い投稿は、未分類にする", () => {
    expect(validateResult(result({}), ["o1", "o2"]).unclassifiedOpinionIds).toEqual(["o2"]);
  });
});

describe("入力の検証の境界", () => {
  it.each([
    ["空のイベント名", () => parseEventPatch({ name: "" })],
    ["いまのテーマが空白", () => parseEventPatch({ currentSessionId: " " })],
    ["開くテーマが配列でない", () => parseEventPatch({ openSessionIds: "s1" })],
    ["真偽値でない指定", () => parseEventPatch({ acceptingProposals: "yes" })],
    ["空のテーマ名", () => parseSessionPatch({ title: "" })],
    ["空の問い", () => parseSessionPatch({ prompt: "" })],
    ["公開の指定が真偽値でない(一覧)", () => parseSessionPatch({ showOpinionsToParticipants: 1 })],
    ["要約の公開が真偽値でない", () => parseSessionPatch({ summaryPublished: 1 })],
    ["作成時の公開の指定が真偽値でない", () => parseSessionCreate({ title: "a", prompt: "b", showOpinionsToParticipants: 1 })],
    ["統合先が無い", () => parseProposalDecision({ status: "merged" })],
    ["次の行動が配列でない", () => parseNotes({ nextActions: "a" })],
    ["未解決の問いが文字列でない", () => parseNotes({ openQuestions: [1] })],
    ["メモの公開が真偽値でない", () => parseNotes({ published: 1 })],
    ["エラーの説明が文字列でない", () => parseClientError({ message: 1 })],
  ])("%s は拒否する", (_name, run) => {
    expect(run).toThrow();
  });

  it("省略と解除を受け付ける", () => {
    expect(parseEventPatch({ currentSessionId: null, openSessionIds: null })).toEqual({ currentSessionId: null, openSessionIds: null });
    expect(parseNotes({ nextActions: [{}], openQuestions: [""] })).toEqual({ conclusion: "", nextActions: [], openQuestions: [], published: false });
    expect(parseClientError({ message: "x", path: "no-slash" }).path).toBe("");
    expect(parseProposalDecision({ status: "rejected" })).toEqual({ status: "rejected" });
  });
});
