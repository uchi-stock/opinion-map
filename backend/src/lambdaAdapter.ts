import { gzipSync } from "node:zlib";
import type { HttpRequest, HttpResponse } from "../../core/src/app.js";

/** API Gateway HTTP API（payload format 2.0）のイベントのうち、使う項目だけ */
export interface HttpApiEvent {
  rawPath: string;
  headers?: Record<string, string | undefined>;
  body?: string;
  isBase64Encoded?: boolean;
  requestContext: { http: { method: string } };
}

export interface HttpApiResult {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
  isBase64Encoded?: boolean;
}

/** これより小さい応答は、圧縮しても、ほとんど縮まないので、そのまま返す */
const MIN_COMPRESS_BYTES = 1024;

/**
 * API Gateway のイベントを、アプリのリクエストに直す。
 * stripPrefix を指定すると、パスの先頭のその部分を取り除く(CloudFront が /api/* をAPIへ転送するときに使う)。
 */
export function toHttpRequest(event: HttpApiEvent, options: { stripPrefix?: string } = {}): HttpRequest {
  const headers: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(event.headers ?? {})) {
    headers[key.toLowerCase()] = value;
  }
  const body =
    event.body !== undefined && event.isBase64Encoded
      ? Buffer.from(event.body, "base64").toString("utf8")
      : event.body;
  const prefix = options.stripPrefix;
  const stripped =
    prefix && (event.rawPath === prefix || event.rawPath.startsWith(`${prefix}/`))
      ? event.rawPath.slice(prefix.length) || "/"
      : event.rawPath;
  const request: HttpRequest = { method: event.requestContext.http.method, path: stripped, headers };
  if (body !== undefined) request.body = body;
  return request;
}

/** Accept-Encoding が gzip を含み、q=0(受け付けない)でないか */
function acceptsGzip(acceptEncoding: string): boolean {
  return acceptEncoding.split(",").some((part) => {
    const [name, ...params] = part.split(";").map((s) => s.trim().toLowerCase());
    return name === "gzip" && !params.some((p) => /^q=0(\.0*)?$/.test(p));
  });
}

/**
 * アプリの応答を、API Gateway の形に直す。リクエストが gzip を受け付けるなら、大きい応答は圧縮する。
 * HTTP API には圧縮の設定がなく、CloudFront もキャッシュしない振る舞い(/api/*)では圧縮しないため、ここで行う。
 */
export function toHttpApiResult(response: HttpResponse, acceptEncoding = ""): HttpApiResult {
  const { statusCode, headers, body } = response;
  if (Buffer.byteLength(body) < MIN_COMPRESS_BYTES || !acceptsGzip(acceptEncoding)) {
    return { statusCode, headers, body };
  }
  const vary = headers["vary"] ? `${headers["vary"]}, Accept-Encoding` : "Accept-Encoding";
  return {
    statusCode,
    headers: { ...headers, "content-encoding": "gzip", vary },
    body: gzipSync(body).toString("base64"),
    isBase64Encoded: true,
  };
}
