// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { preprocessCSS, resolveConfig } from "vite";
import { DYNAMIC_CLASSES, isSelectorUsed } from "../bootstrapPurge.ts";
import config from "../vite.config.ts";

// Bootstrap の使っていないクラスを落とす処理(issue #214)。落としすぎると、見た目が崩れる
const BOOTSTRAP = fileURLToPath(new URL("../../node_modules/bootstrap/dist/css/bootstrap.min.css", import.meta.url));

async function build(code: string, filename: string): Promise<string> {
  const resolved = await resolveConfig({ ...config, configFile: false, logLevel: "silent" }, "build");
  return (await preprocessCSS(code, filename, resolved)).code;
}

const hasClass = (css: string, name: string) => new RegExp(`\\.${name}(?![\\w-])`).test(css);

describe("isSelectorUsed", () => {
  const used = new Set(["btn", "btn-primary"]);

  test("使っていないクラスを含むセレクタは、落とす", () => {
    expect(isSelectorUsed(".btn.btn-primary:hover", used)).toBe(true);
    expect(isSelectorUsed(".btn .accordion", used)).toBe(false);
  });

  test("要素のセレクタと、:not() と属性の中のクラスは、条件にしない", () => {
    expect(isSelectorUsed("body", used)).toBe(true);
    expect(isSelectorUsed(":not(.btn-check)+.btn:active", used)).toBe(true);
    expect(isSelectorUsed(".btn:not(.a):not(:first-child)", used)).toBe(true);
    expect(isSelectorUsed('[class*=".col-"] .btn', used)).toBe(true);
  });
});

describe("ビルドで出る Bootstrap の CSS", () => {
  let original = "";
  let purged = "";
  beforeAll(async () => {
    original = readFileSync(BOOTSTRAP, "utf-8");
    purged = await build(original, BOOTSTRAP);
  }, 60_000);

  test("使っていない部品は落ちて、半分より小さくなる", () => {
    for (const name of ["accordion-button", "carousel-item", "breadcrumb-item", "navbar-brand"]) {
      expect(hasClass(original, name)).toBe(true);
      expect(hasClass(purged, name)).toBe(false);
    }
    expect(purged.length).toBeLessThan(original.length / 2);
  });

  test("使っているクラス、組み立てるクラス、ダークモードの変数は、残る", () => {
    const names = ["btn-primary", "btn-outline-dark", "form-control", "list-group-item-action", "translate-middle-x"];
    for (const name of [...names, ...Object.values(DYNAMIC_CLASSES).flat()]) {
      expect(hasClass(purged, name), name).toBe(true);
    }
    expect(purged).toContain("[data-bs-theme=dark]");
  });

  test("Bootstrap 以外の CSS は、変えない", async () => {
    const css = await build(".accordion-button{color:red}", fileURLToPath(new URL("../src/app.css", import.meta.url)));
    expect(css).toContain(".accordion-button");
  });

  // `alert-${kind}` のように組み立てるクラス名は、ソースに現れないため、一覧が要る
  test("Bootstrap のクラス名を組み立てている箇所は、DYNAMIC_CLASSES に登録してある", () => {
    const src = new URL("../src/", import.meta.url);
    const sources = readdirSync(src, { recursive: true, encoding: "utf-8" }).filter((f) => /\.[jt]sx?$/.test(f));
    const prefixes = sources.flatMap((f) =>
      [...readFileSync(new URL(f, src), "utf-8").matchAll(/([a-z][a-z0-9]*(?:-[a-z0-9]+)*-)\$\{/g)].map((m) => m[1]!),
    );
    const bootstrapPrefixes = prefixes.filter((prefix) => original.includes(`.${prefix}`));
    expect(bootstrapPrefixes.length).toBeGreaterThan(0);
    for (const prefix of bootstrapPrefixes) expect(Object.keys(DYNAMIC_CLASSES), prefix).toContain(prefix);
  });
});
