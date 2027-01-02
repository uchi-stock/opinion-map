// 読み込みの重さの上限(issue #214)。PRのCIが size-limit で測り、結果をPRのコメントに出す。
// 超えてもマージは止まらない。意図して増やすときは、理由をPRに書いて、上限を上げる。
// 大きさは、gzip後のバイト数(1 kB = 1000 バイト)
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// CIの計測は、事前にビルドしないため、ここで本番ビルドをする。
// 標準出力は size-limit の結果(--json)が使うので、ビルドの出力は、標準エラーへ回す
execSync("npx vite build", { cwd: fileURLToPath(new URL(".", import.meta.url)), stdio: ["ignore", 2, 2] });

export default [
  { name: "最初に読むCSS", path: "dist/assets/index-*.css", limit: "12 kB", gzip: true },
  { name: "最初に読むJavaScript", path: "dist/assets/index-*.js", limit: "120 kB", gzip: true },
  // M PLUS Rounded 1c の 400 と 700 の @font-face。画面を出したあとに読む
  { name: "後から読むフォントのCSS", path: "dist/assets/[47]00-*.css", limit: "42 kB", gzip: true },
];
