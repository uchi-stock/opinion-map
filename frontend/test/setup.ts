import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach, vi } from "vitest";

// 全体を並列で動かすと遅くなり、画面の更新を待つ既定の1秒では足りないことがあるため、余裕を持たせる
configure({ asyncUtilTimeout: 5000 });

// 画面の状態の後片付けは、各テストのファイルに書かず、ここにまとめる
afterEach(() => {
  // 画面の片付け(監視の解除など)は、スタブと偽のタイマーを戻す前に行う
  cleanup();
  // 見張り(spy)を外してから、本物のタイマーに戻す。逆順だと、偽のタイマーが残る
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  // 一部のテスト(CSPの検査)は、画面の無い環境(node)で動く
  if (typeof window === "undefined") return;
  window.localStorage.clear();
  // パスとハッシュ(#post、#manage など)を、次のテストに持ち越さない
  window.history.replaceState(null, "", "/");
});
