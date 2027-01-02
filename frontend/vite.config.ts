import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { purgeBootstrap } from "./bootstrapPurge.ts";
import getAppVersionDefine from "./getAppVersionDefine.js"; // symlink（dev-standards の共有ヘルパー）

// 本番の CloudFront が付ける CSP(backend/serverless.yml の ResponseHeadersPolicy)と、同じ値。
// E2E(vite preview)でも違反を見つけるために付ける。片方だけを変えると、test/csp.test.ts が失敗する。
// 値を変える手順は、docs/deploy.md を参照
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "img-src 'self' data: https://*.googleusercontent.com",
  "font-src 'self'",
  "connect-src 'self' https://accounts.google.com/gsi/",
  "frame-src https://accounts.google.com/gsi/",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join("; ");

export default defineConfig({
  // GitHub Pages のように、サイトの途中のパスから配信するときに指定する（例: /opinion-map/）
  base: process.env["VITE_BASE"] ?? "/",
  plugins: [react()],
  // トップページに表示するバージョンと更新日時は、リポジトリルートの package.json から、ビルド時に埋め込む
  define: getAppVersionDefine(new URL("../package.json", import.meta.url)),
  // Bootstrap は、使っているクラスの規則だけを、ビルドに入れる(bootstrapPurge.ts)
  css: {
    postcss: {
      plugins: [purgeBootstrap(fileURLToPath(new URL("./src", import.meta.url)), [fileURLToPath(new URL("./index.html", import.meta.url))])],
    },
  },
  server: {
    // ローカル開発では、/api をバックエンド(localServer)へ中継する
    proxy: {
      "/api": {
        target: process.env["VITE_DEV_API_TARGET"] ?? "http://localhost:8787",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ""),
      },
    },
  },
  preview: {
    headers: { "Content-Security-Policy-Report-Only": CONTENT_SECURITY_POLICY },
  },
  build: {
    // 小さいフォントが data: で CSS に埋め込まれると、CSP の font-src 'self' に違反する。ファイルのまま出す
    assetsInlineLimit: (filePath) => (/\.woff2?$/.test(filePath) ? false : undefined),
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    // e2e/ は Playwright が実行する
    exclude: ["e2e/**", "node_modules/**", "dist*/**"],
    coverage: {
      provider: "v8",
      // 閾値の判定(CI)が、集計のJSONを読む。閾値を使うときは、設定側で出力する必要がある
      reporter: ["text", "json-summary"],
      include: ["src/**/*.{ts,tsx}"],
      // 測らないもの(理由つき)
      exclude: [
        "src/main.tsx", // 画面の起動の配線
        "src/**/*.d.ts",
      ],
    },
  },
});
