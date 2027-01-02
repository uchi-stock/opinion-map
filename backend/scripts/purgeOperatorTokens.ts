/**
 * 廃止した運営者トークンの記録を、DynamoDB から消す、1回限りのスクリプト(#218)。
 * 一時ワークフロー(tmp-purge-operator-tokens.yml)が実行する。0件を確かめたら、ワークフローと一緒に消す。
 *
 * 環境変数: TABLE_NAME(必須)、MODE(count か delete。指定が無ければ count で、何も消さない)
 * 出力は、件数だけ。キーにはハッシュが含まれるので、キーも中身も出さない(公開リポジトリのログになる)。
 */
import { pathToFileURL } from "node:url";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";

/** 消してよいキーの前置き。この2つ以外は、消さない */
const PREFIXES = ["OPTOKEN#", "OPTOKENHASH#"] as const;

type Prefix = (typeof PREFIXES)[number];
type Mode = "count" | "delete";
type Client = Pick<DynamoDBDocumentClient, "send">;

interface Report {
  mode: Mode;
  /** 実行の前にあった件数 */
  found: Record<Prefix, number>;
  deleted: number;
  /** 実行の後に残っている件数 */
  remaining: number;
}

export function parseMode(value: string | undefined): Mode {
  if (!value || value === "count") return "count";
  if (value === "delete") return "delete";
  throw new Error("MODE は count か delete にしてください");
}

/** 対象のキーを、テーブル全体の走査で集める */
async function findKeys(client: Client, tableName: string): Promise<string[]> {
  const keys: string[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await client.send(
      new ScanCommand({
        TableName: tableName,
        FilterExpression: "begins_with(pk, :p0) OR begins_with(pk, :p1)",
        ExpressionAttributeValues: { ":p0": PREFIXES[0], ":p1": PREFIXES[1] },
        ProjectionExpression: "pk",
        ConsistentRead: true,
        ...(startKey ? { ExclusiveStartKey: startKey } : {}),
      }),
    );
    for (const item of page.Items ?? []) keys.push(String(item["pk"]));
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  // 消す前の歯止め。走査の条件を誤っても、対象外のキーは残す
  return keys.filter((pk) => PREFIXES.some((prefix) => pk.startsWith(prefix)));
}

export async function purgeOperatorTokens(client: Client, tableName: string, mode: Mode): Promise<Report> {
  const keys = await findKeys(client, tableName);
  const count = (prefix: Prefix) => keys.filter((pk) => pk.startsWith(prefix)).length;
  const found = { "OPTOKEN#": count("OPTOKEN#"), "OPTOKENHASH#": count("OPTOKENHASH#") };
  if (mode === "count") return { mode, found, deleted: 0, remaining: keys.length };
  for (const pk of keys) await client.send(new DeleteCommand({ TableName: tableName, Key: { pk } }));
  const remaining = (await findKeys(client, tableName)).length;
  return { mode, found, deleted: keys.length, remaining };
}

/** Job Summary 向けの Markdown。件数だけを出す */
export function formatReport({ mode, found, deleted, remaining }: Report): string {
  const lines = [
    `## 運営者トークンの記録(${mode === "count" ? "数えるだけ。何も消していない" : "消した"})`,
    "",
    "| `pk` の前置き | 件数(実行の前) |",
    "| --- | --- |",
    ...PREFIXES.map((prefix) => `| \`${prefix}\` | ${found[prefix]} |`),
    "",
    `- 合計: ${PREFIXES.reduce((sum, prefix) => sum + found[prefix], 0)}`,
  ];
  if (mode === "delete") lines.push(`- 消した数: ${deleted}`, `- 数え直した残り: ${remaining}`);
  return lines.join("\n");
}

async function main(): Promise<void> {
  const tableName = process.env["TABLE_NAME"];
  if (!tableName) throw new Error("TABLE_NAME がありません");
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  const report = await purgeOperatorTokens(client, tableName, parseMode(process.env["MODE"]));
  console.log(formatReport(report));
  if (report.mode === "delete" && report.remaining > 0) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error: unknown) => {
    // エラーの本文には、キーが含まれることがあるため、種類の名前だけを出す
    console.error(`失敗しました: ${error instanceof Error ? error.name : "不明なエラー"}`);
    process.exitCode = 1;
  });
}
