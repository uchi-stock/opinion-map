import type { AppOptions } from "../../core/src/app.js";
import type { DailyLimits } from "../../core/src/services/usageService.js";
import type { AwsRunnerConfig } from "./adapters/awsRunnerPort.js";

type Env = Record<string, string | undefined>;

export interface Config {
  tableName: string;
  apiPrefix: string | undefined;
  geminiApiKey: string | undefined;
  /** 分析の基盤の設定。6つすべてが揃っていなければ undefined(分析のAPIは503) */
  analysis: Omit<AwsRunnerConfig, "s3" | "ecs"> | undefined;
  /** createApp に、そのまま渡す設定 */
  appOptions: Pick<AppOptions, "adminToken" | "allowedOrigin" | "dailyLimits" | "ownerLogin">;
}

const list = (raw: string | undefined) =>
  (raw ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v !== "");

/** 環境変数の上限。0以上の整数だけを受け付け、不正な値は指定なし(既定)にする */
function limit(raw: string | undefined): number | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

function dailyLimits(env: Env): Partial<DailyLimits> {
  const entries = [
    ["analysis", limit(env["ANALYSIS_DAILY_LIMIT"])],
    ["insight", limit(env["INSIGHT_DAILY_LIMIT"])],
    ["transcript", limit(env["TRANSCRIPT_DAILY_LIMIT"])],
    ["transcriptPerDevice", limit(env["TRANSCRIPT_DEVICE_DAILY_LIMIT"])],
  ] as const;
  return Object.fromEntries(entries.filter(([, value]) => value !== undefined));
}

function ownerLogin(env: Env): AppOptions["ownerLogin"] {
  const googleClientId = env["GOOGLE_CLIENT_ID"];
  const sessionSecret = env["SESSION_SECRET"];
  if (!googleClientId || !sessionSecret) return undefined;
  return { googleClientId, sessionSecret, ownerEmails: (env["OWNER_EMAILS"] ?? "").split(",") };
}

function analysis(env: Env): Config["analysis"] {
  const bucket = env["ANALYSIS_BUCKET"];
  const cluster = env["ANALYSIS_CLUSTER"];
  const taskDefinition = env["ANALYSIS_TASK_DEFINITION"];
  const containerName = env["ANALYSIS_CONTAINER"];
  const subnets = list(env["ANALYSIS_SUBNETS"]);
  const securityGroups = list(env["ANALYSIS_SECURITY_GROUPS"]);
  if (!bucket || !cluster || !taskDefinition || !containerName) return undefined;
  if (subnets.length === 0 || securityGroups.length === 0) return undefined;
  return { bucket, cluster, taskDefinition, containerName, subnets, securityGroups };
}

/**
 * Lambda の環境変数から、アプリの設定を作る。AWS SDK のクライアントは作らない(handler.ts が作る)。
 * 環境変数:
 * - TABLE_NAME: DynamoDB のテーブル名（必須）
 * - ADMIN_TOKEN: 管理者のトークン（合言葉）（未設定なら、管理者のAPIはすべて拒否される）
 * - ALLOWED_ORIGIN: CORS で許可するオリジン（API Gateway 側で設定する場合は不要）
 * - API_PREFIX: パスの先頭から取り除く部分(CloudFront が /api/* を転送する構成で、"/api")
 * - GOOGLE_CLIENT_ID、SESSION_SECRET: Googleアカウントでの管理者のログイン。両方あるときだけ有効になる
 * - OWNER_EMAILS: 管理者の初期登録(カンマ区切り)。管理者の一覧が空のときだけ使う。
 *   以降の管理者の追加・削除は、管理画面から行う
 * - ANALYSIS_BUCKET、ANALYSIS_CLUSTER、ANALYSIS_TASK_DEFINITION、ANALYSIS_CONTAINER、
 *   ANALYSIS_SUBNETS、ANALYSIS_SECURITY_GROUPS(後ろ2つはカンマ区切り): 広聴AIをFargateで動かす設定。
 *   すべて揃っているときだけ、分析のAPIが使える(なければ503)
 * - ANALYSIS_DAILY_LIMIT、INSIGHT_DAILY_LIMIT、TRANSCRIPT_DAILY_LIMIT: AIの利用の、イベントごと・1日あたりの上限(分析は既定10、案の生成は既定100、付箋の候補の作成は既定100。0以上の整数)
 * - TRANSCRIPT_DEVICE_DAILY_LIMIT: 付箋の候補の作成の、端末ごと・1日あたりの上限(既定20。0以上の整数)
 * - GEMINI_API_KEY: 共通点・相違点・問いの案を作るために使う（未設定なら、そのAPIは503）
 */
export function readConfig(env: Env): Config {
  const tableName = env["TABLE_NAME"];
  if (!tableName) throw new Error("環境変数 TABLE_NAME が設定されていません");
  const allowedOrigin = env["ALLOWED_ORIGIN"];
  const login = ownerLogin(env);
  return {
    tableName,
    apiPrefix: env["API_PREFIX"],
    geminiApiKey: env["GEMINI_API_KEY"],
    analysis: analysis(env),
    appOptions: {
      adminToken: env["ADMIN_TOKEN"],
      ...(allowedOrigin ? { allowedOrigin } : {}),
      dailyLimits: dailyLimits(env),
      ...(login ? { ownerLogin: login } : {}),
    },
  };
}
