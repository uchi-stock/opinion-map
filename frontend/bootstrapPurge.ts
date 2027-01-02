// Bootstrap の CSS から、使っていないクラスの規則を落とす PostCSS プラグイン(issue #214)。
// 画面のソースに現れる語を「使っているクラス」とみなす。多く残ることはあっても、
// ソースに書いたクラスは落ちない。組み立てて作るクラス名だけは、下の一覧に登録する。
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CSSOptions } from "vite";

/**
 * 残すクラスの一覧(safelist)。キーは、`alert-${kind}` のようにクラス名を組み立てる箇所の先頭部分。
 * 組み立てる箇所を足したら、ここに登録する(test/bootstrapPurge.test.ts が、登録漏れを見つける)
 */
export const DYNAMIC_CLASSES: Record<string, readonly string[]> = {
  "alert-": ["alert-success", "alert-danger"],
  "border-": ["border-warning"],
};

type PostcssPlugin = Extract<
  NonNullable<Exclude<CSSOptions["postcss"], string | undefined>["plugins"]>[number],
  { postcssPlugin: string }
>;

/** セレクタのクラスが、すべて使われているか。:not() と属性の中は、無くても一致しうるので、見ない */
export function isSelectorUsed(selector: string, used: ReadonlySet<string>): boolean {
  const required = selector.replace(/\[[^\]]*\]/g, "").replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "");
  return [...required.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].every((match) => used.has(match[1]!));
}

function usedClasses(sourceDir: string, extraFiles: string[]): Set<string> {
  const sources = readdirSync(sourceDir, { recursive: true, encoding: "utf-8" })
    .filter((file) => /\.[jt]sx?$/.test(file))
    .map((file) => join(sourceDir, file));
  const used = new Set(Object.values(DYNAMIC_CLASSES).flat());
  for (const file of [...sources, ...extraFiles]) {
    for (const word of readFileSync(file, "utf-8").match(/[\w-]+/g) ?? []) used.add(word);
  }
  return used;
}

/** sourceDir と extraFiles で使っていないクラスの規則を、Bootstrap の CSS から落とす。ほかの CSS は変えない */
export function purgeBootstrap(sourceDir: string, extraFiles: string[]): PostcssPlugin {
  return {
    postcssPlugin: "purge-bootstrap",
    Once(root, { result }) {
      if (!root.source?.input.file?.includes("/node_modules/bootstrap/")) return;
      const used = usedClasses(sourceDir, extraFiles);
      root.walkRules((rule) => {
        const kept = rule.selectors.filter((selector) => isSelectorUsed(selector, used));
        if (kept.length === 0) rule.remove();
        else if (kept.length < rule.selectors.length) rule.selectors = kept;
      });
      // 中の規則がすべて落ちた @media などを消す
      root.walkAtRules((atRule) => {
        if (atRule.nodes?.length === 0) atRule.remove();
      });
      // 開発サーバーで、ソースを変えたときにも、作り直す
      result.messages.push({ type: "dir-dependency", plugin: "purge-bootstrap", dir: sourceDir, glob: "**/*" });
    },
  };
}
