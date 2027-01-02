import { DeleteCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { describe, expect, it } from "vitest";
import { formatReport, parseMode, purgeOperatorTokens } from "../scripts/purgeOperatorTokens.js";

/** Scan は、フィルターを無視して全件を2件ずつ返す。対象外のキーが混じっても、消さないことを確かめるため */
function fakeTable(initial: string[], { keepOnDelete = false } = {}) {
  const pks = [...initial];
  const sent: any[] = [];
  const client = {
    send: async (command: any) => {
      sent.push(command);
      if (command instanceof DeleteCommand) {
        if (!keepOnDelete) pks.splice(pks.indexOf(command.input.Key!["pk"] as string), 1);
        return {};
      }
      const after = command.input.ExclusiveStartKey?.pk as string | undefined;
      const rest = [...pks].sort().filter((pk) => after === undefined || pk > after);
      const page = rest.slice(0, 2);
      return { Items: page.map((pk) => ({ pk })), ...(rest.length > 2 ? { LastEvaluatedKey: { pk: page[1] } } : {}) };
    },
  } as any;
  const deletedKeys = () => sent.filter((c) => c instanceof DeleteCommand).map((c) => c.input.Key!["pk"] as string);
  return { client, pks, sent, deletedKeys };
}

const TARGETS = ["OPTOKEN#1", "OPTOKEN#2", "OPTOKENHASH#aaa", "OPTOKENHASH#bbb", "OPTOKENHASH#ccc"];
/** 前置きが似ていても、対象にしないキー */
const OTHERS = ["ADMIN#a@example.com", "EVENT#1", "OPTOKEN", "OPTOKENS#1", "OPTOKENHASH", "optoken#1", "X#OPTOKEN#1"];

describe("purgeOperatorTokens", () => {
  it("数えるだけのときは、全ページを読んで数え、何も消さない", async () => {
    const table = fakeTable([...TARGETS, ...OTHERS]);
    const report = await purgeOperatorTokens(table.client, "T", "count");
    expect(report).toEqual({ mode: "count", found: { "OPTOKEN#": 2, "OPTOKENHASH#": 3 }, deleted: 0, remaining: 5 });
    expect(table.deletedKeys()).toEqual([]);
    expect(table.pks).toHaveLength(TARGETS.length + OTHERS.length);
  });

  it("走査は、2つの前置きだけで絞り、キーだけを、強い整合性で読む", async () => {
    const table = fakeTable([]);
    await purgeOperatorTokens(table.client, "T", "count");
    expect(table.sent[0]).toBeInstanceOf(ScanCommand);
    expect(table.sent[0].input).toEqual({
      TableName: "T",
      FilterExpression: "begins_with(pk, :p0) OR begins_with(pk, :p1)",
      ExpressionAttributeValues: { ":p0": "OPTOKEN#", ":p1": "OPTOKENHASH#" },
      ProjectionExpression: "pk",
      ConsistentRead: true,
    });
  });

  it("消すときは、対象の項目だけを消し、数え直して0件を確かめる", async () => {
    const table = fakeTable([...TARGETS, ...OTHERS]);
    const report = await purgeOperatorTokens(table.client, "T", "delete");
    expect(report).toEqual({ mode: "delete", found: { "OPTOKEN#": 2, "OPTOKENHASH#": 3 }, deleted: 5, remaining: 0 });
    expect(table.deletedKeys().sort()).toEqual(TARGETS);
    expect(table.pks.sort()).toEqual([...OTHERS].sort());
  });

  it("消したあとにも残っていれば、残りの件数を返す", async () => {
    const table = fakeTable(TARGETS, { keepOnDelete: true });
    const report = await purgeOperatorTokens(table.client, "T", "delete");
    expect(report.remaining).toBe(5);
  });
});

describe("parseMode", () => {
  it("指定が無ければ、数えるだけにする", () => {
    expect(parseMode(undefined)).toBe("count");
    expect(parseMode("")).toBe("count");
    expect(parseMode("count")).toBe("count");
    expect(parseMode("delete")).toBe("delete");
  });

  it("知らない値は、失敗にする", () => {
    expect(() => parseMode("Delete")).toThrow();
    expect(() => parseMode("true")).toThrow();
  });
});

describe("formatReport", () => {
  it("件数だけを出し、キーの中身は出さない", async () => {
    const table = fakeTable(["OPTOKEN#secret-id", "OPTOKENHASH#secret-hash"]);
    const text = formatReport(await purgeOperatorTokens(table.client, "T", "delete"));
    expect(text).toContain("| `OPTOKEN#` | 1 |");
    expect(text).toContain("| `OPTOKENHASH#` | 1 |");
    expect(text).toContain("消した数: 2");
    expect(text).toContain("数え直した残り: 0");
    expect(text).not.toContain("secret");
  });

  it("数えるだけのときは、消していないことを書く", async () => {
    const table = fakeTable(["OPTOKEN#1"]);
    const text = formatReport(await purgeOperatorTokens(table.client, "T", "count"));
    expect(text).toContain("数えるだけ");
    expect(text).toContain("合計: 1");
    expect(text).not.toContain("消した数");
  });
});
