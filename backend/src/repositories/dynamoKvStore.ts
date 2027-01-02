import {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  type DynamoDBDocumentClient,
  type PutCommandInput,
} from "@aws-sdk/lib-dynamodb";
import type { KvItem, KvStore, PutCondition, WriteOp } from "../../../core/src/repositories/kvStore.js";

/** 使う操作だけに絞る。テストでは send を差し替える */
export type DocClient = Pick<DynamoDBDocumentClient, "send">;

export const GSI1_NAME = "gsi1";

const hasName = (error: unknown, name: string) => typeof error === "object" && error !== null && (error as { name?: string }).name === name;

/** 条件付きの書き込みが、条件を満たさずに失敗したか */
function isConditionFailure(error: unknown): boolean {
  return hasName(error, "ConditionalCheckFailedException");
}

/**
 * トランザクションが、条件を満たさずに取り消されたか。
 * 別のトランザクションとの衝突（TransactionConflict）などは含めない。
 * それらは、条件の失敗とは別に、そのまま失敗させ、呼び出し側の再送に任せる。
 */
function isConditionCancellation(error: unknown): boolean {
  if (!hasName(error, "TransactionCanceledException")) return false;
  const reasons = (error as { CancellationReasons?: Array<{ Code?: string }> }).CancellationReasons ?? [];
  const codes = reasons.map((r) => r.Code ?? "None");
  return codes.includes("ConditionalCheckFailed") && codes.every((c) => c === "None" || c === "ConditionalCheckFailed");
}

type ConditionParts = Pick<PutCommandInput, "ConditionExpression" | "ExpressionAttributeNames" | "ExpressionAttributeValues">;

function conditionParts(condition: PutCondition | undefined): ConditionParts {
  if (!condition) return {};
  if (condition.type === "notExists") return { ConditionExpression: "attribute_not_exists(pk)" };
  if (condition.type === "exists") return { ConditionExpression: "attribute_exists(pk)" };
  if (condition.type === "dataEquals") {
    const equals = condition.orMissing ? "(attribute_not_exists(#d.#f) OR #d.#f = :v)" : "#d.#f = :v";
    return {
      ConditionExpression: condition.mustExist ? `attribute_exists(pk) AND ${equals}` : equals,
      ExpressionAttributeNames: { "#d": "data", "#f": condition.field },
      ExpressionAttributeValues: { ":v": condition.value },
    };
  }
  // ttl は DynamoDB の予約語なので、別名を使う
  return {
    ConditionExpression: "attribute_not_exists(pk) OR #ttl < :now",
    ExpressionAttributeNames: { "#ttl": "ttl" },
    ExpressionAttributeValues: { ":now": condition.now },
  };
}

function deleteConditionParts(ifDataEquals: { field: string; value: unknown } | undefined) {
  if (!ifDataEquals) return {};
  return {
    ConditionExpression: "#data.#field = :value",
    ExpressionAttributeNames: { "#data": "data", "#field": ifDataEquals.field },
    ExpressionAttributeValues: { ":value": ifDataEquals.value },
  };
}

/** 一覧の索引の、キーの条件。fromSk 以上、toSk 以下 */
function keyCondition(gsi1pk: string, fromSk: string | undefined, toSk: string | undefined) {
  const values: Record<string, string> = { ":p": gsi1pk };
  if (fromSk !== undefined) values[":s"] = fromSk;
  if (toSk !== undefined) values[":e"] = toSk;
  let range = "";
  if (fromSk !== undefined && toSk !== undefined) range = " AND gsi1sk BETWEEN :s AND :e";
  else if (fromSk !== undefined) range = " AND gsi1sk >= :s";
  else if (toSk !== undefined) range = " AND gsi1sk <= :e";
  return { KeyConditionExpression: `gsi1pk = :p${range}`, ExpressionAttributeValues: values };
}

/**
 * DynamoDB の保存先。テーブルは、主キー pk（文字列）と、GSI1（gsi1pk と gsi1sk）を持つ。
 * GSI は結果整合である。一覧は、書いた直後には、反映が遅れることがある。
 */
export class DynamoKvStore implements KvStore {
  private readonly client: DocClient;
  private readonly table: string;

  constructor(client: DocClient, tableName: string) {
    this.client = client;
    this.table = tableName;
  }

  async get(pk: string): Promise<KvItem | undefined> {
    const result = await this.client.send(new GetCommand({ TableName: this.table, Key: { pk }, ConsistentRead: true }));
    return result.Item as KvItem | undefined;
  }

  async put(item: KvItem, condition?: PutCondition): Promise<void> {
    try {
      await this.client.send(new PutCommand({ TableName: this.table, Item: item, ...conditionParts(condition) }));
    } catch (error) {
      // 条件の失敗は、メモリ実装と同じ例外にそろえる
      if (isConditionFailure(error)) throw new Error("ConditionalCheckFailed", { cause: error });
      throw error;
    }
  }

  async transactWrite(ops: WriteOp[]): Promise<"ok" | "conflict"> {
    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems: ops.map((op) =>
            op.type === "put"
              ? { Put: { TableName: this.table, Item: op.item, ...conditionParts(op.condition) } }
              : { Delete: { TableName: this.table, Key: { pk: op.pk }, ...deleteConditionParts(op.ifDataEquals) } },
          ),
        }),
      );
      return "ok";
    } catch (error) {
      if (isConditionCancellation(error)) return "conflict";
      throw error;
    }
  }

  private async *pages(condition: ReturnType<typeof keyCondition>, count: boolean, limit?: number) {
    let startKey: Record<string, unknown> | undefined;
    do {
      const result = await this.client.send(
        new QueryCommand({
          TableName: this.table,
          IndexName: GSI1_NAME,
          ...condition,
          ...(count ? { Select: "COUNT" as const } : {}),
          ...(limit === undefined ? {} : { Limit: limit }),
          ...(startKey ? { ExclusiveStartKey: startKey } : {}),
        }),
      );
      yield result;
      startKey = result.LastEvaluatedKey;
    } while (startKey);
  }

  async queryByGsi1(gsi1pk: string, options: { fromSk?: string; toSk?: string; limit?: number } = {}): Promise<KvItem[]> {
    const items: KvItem[] = [];
    for await (const page of this.pages(keyCondition(gsi1pk, options.fromSk, options.toSk), false, options.limit)) {
      items.push(...((page.Items ?? []) as KvItem[]));
      // 1回の応答は 1MB で区切られるので、limit に届くまで、続きを読む
      if (options.limit !== undefined && items.length >= options.limit) break;
    }
    return items.slice(0, options.limit);
  }

  async countByGsi1(gsi1pk: string, options: { fromSk?: string } = {}): Promise<number> {
    let total = 0;
    for await (const page of this.pages(keyCondition(gsi1pk, options.fromSk, undefined), true)) total += page.Count ?? 0;
    return total;
  }

  async delete(pk: string, ifDataEquals?: { field: string; value: unknown }): Promise<boolean> {
    try {
      await this.client.send(new DeleteCommand({ TableName: this.table, Key: { pk }, ...deleteConditionParts(ifDataEquals) }));
      return true;
    } catch (error) {
      if (isConditionFailure(error)) return false;
      throw error;
    }
  }
}
