import { describe, expect, it } from "vitest";
import { parseBulkCount, seedBulkOpinions } from "../src/demo/bulkSeed.ts";
import { createStorageRepositories, DEMO_DATA_KEY } from "../src/demo/storageRepositories.ts";

function memoryStorage(initial?: string) {
  const values = new Map<string, string>(initial === undefined ? [] : [[DEMO_DATA_KEY, initial]]);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

describe("多い意見を作る、テスト用の入口", () => {
  it.each([
    ["?demoOpinions=500", 500],
    ["?demoOpinions=9999", 1500],
    ["", 0],
    ["?demoOpinions=0", 0],
    ["?demoOpinions=-1", 0],
    ["?demoOpinions=1.5", 0],
    ["?demoOpinions=abc", 0],
  ])("件数の指定 %s は %i 件", (search, expected) => {
    expect(parseBulkCount(search)).toBe(expected);
  });

  it("指定の件数になるまで、300文字の意見を足す。もう一度呼んでも増えない", async () => {
    const storage = memoryStorage("{}");
    const repos = createStorageRepositories(storage);
    await repos.opinions.createIfAbsent({
      id: "o1",
      sessionId: "s1",
      submissionId: "submission-00000001",
      body: "もとからある意見",
      kind: "idea",
      status: "active",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    seedBulkOpinions(storage, "s1", 10);
    seedBulkOpinions(storage, "s1", 10);
    const list = await repos.opinions.listBySession("s1");
    expect(list).toHaveLength(10);
    expect(list.filter((o) => o.body.length === 300)).toHaveLength(9);
    expect(new Set(list.map((o) => o.kind)).size).toBe(3);
  });

  it("データがまだなければ、何もしない", () => {
    const storage = memoryStorage();
    seedBulkOpinions(storage, "s1", 10);
    expect(storage.getItem(DEMO_DATA_KEY)).toBeNull();
  });
});
