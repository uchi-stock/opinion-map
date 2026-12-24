import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { ECSClient } from "@aws-sdk/client-ecs";
import { S3Client } from "@aws-sdk/client-s3";
import { createAwsRunnerPort } from "./adapters/awsRunnerPort.js";
import { KouchouFargateProvider } from "../../core/src/adapters/kouchouFargate.js";
import { createApp } from "../../core/src/app.js";
import { GeminiInsightProvider } from "../../core/src/insights/geminiProvider.js";
import { readConfig } from "./config.js";
import { dispatch, type LambdaEvent, type LambdaResult } from "./dispatch.js";
import { DynamoKvStore } from "./repositories/dynamoKvStore.js";
import { createDynamoRepositories } from "../../core/src/repositories/dynamoRepositories.js";

/**
 * Lambda のエントリポイント。AWS SDK への依存は、ここと repositories/dynamo* に閉じ込める。
 * ここは配線だけにする。判断は、テストできる config.ts(環境変数は、そこを参照)と dispatch.ts に置く。
 */
const { tableName, apiPrefix, geminiApiKey, analysis, appOptions } = readConfig(process.env);

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const analysisProvider = analysis
  ? new KouchouFargateProvider({
      port: createAwsRunnerPort({ s3: new S3Client({}), ecs: new ECSClient({}), ...analysis }),
    })
  : undefined;

const app = createApp({
  repos: createDynamoRepositories(new DynamoKvStore(client, tableName)),
  ...appOptions,
  ...(analysisProvider ? { analysisProvider } : {}),
  ...(geminiApiKey ? { insightProvider: new GeminiInsightProvider({ apiKey: geminiApiKey }) } : {}),
});

export async function handler(event: LambdaEvent): Promise<LambdaResult> {
  return dispatch(event, app, { apiPrefix });
}
