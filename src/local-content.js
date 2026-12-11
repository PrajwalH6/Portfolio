import { useEffect, useState } from "react";

export default null;

export function useLocalContent() {
  const [state, setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    let tag;
    let timer;
    async function refresh() {
      try {
        const response = await fetch("/api/local-portfolio", {
          signal: controller.signal,
          headers: tag ? { "If-None-Match": tag } : {},
        });
        if (response.status !== 304) {
          if (!response.ok)
            throw new Error("Could not load local portfolio content.");
          const content = await response.json();
          tag = response.headers.get("ETag");
          if (!controller.signal.aborted) setState({ content });
        }
      } catch {
        if (!controller.signal.aborted)
          setState((current) =>
            current.content
              ? current
              : { error: "Could not load local portfolio content. Retrying…" },
          );
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 1000);
      }
    }
    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  return state;
}
