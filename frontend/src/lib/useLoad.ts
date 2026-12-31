import { useCallback, useEffect, useRef, useState } from "react";

export type Loaded<T> =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: T };

/** 読み込みの状態を持つ。deps が変わると、読み込み直す */
export function useLoad<T>(load: () => Promise<T>, describeError: (e: unknown) => string, deps: unknown[]) {
  const [state, setState] = useState<Loaded<T>>({ status: "loading" });
  const latest = useRef({ load, describeError });
  latest.current = { load, describeError };
  // reload を呼んだ回数。refresh より後に reload が始まったら、refresh の古い結果は捨てる
  const reloads = useRef(0);

  const reload = useCallback(async () => {
    reloads.current += 1;
    try {
      const data = await latest.current.load();
      setState({ status: "ready", data });
    } catch (e) {
      setState({ status: "error", message: latest.current.describeError(e) });
    }
  }, []);

  /**
   * 静かに読み直す。fetchUpdate が返す関数で、いまのデータの一部を置き換える。
   * 失敗しても、いまの表示を保つ(「読み込み中」にも「エラー」にもしない)。
   */
  const refresh = useCallback(async (fetchUpdate: () => Promise<(data: T) => T>) => {
    const reloadsAtStart = reloads.current;
    try {
      const update = await fetchUpdate();
      if (reloads.current !== reloadsAtStart) return;
      setState((prev) => (prev.status === "ready" ? { status: "ready", data: update(prev.data) } : prev));
    } catch {
      // 失敗しても、いまの表示を保つ
    }
  }, []);

  useEffect(() => {
    setState({ status: "loading" });
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { state, reload, refresh };
}
