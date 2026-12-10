import { threadKey } from "@t3tools/client-runtime/state/entities";
import { useEffect, useState } from "react";

import {
  useDelegatedUnderParent,
  useHiddenThreadKeys,
  useQuietThreadShells,
} from "../../state/entities";
import { deriveTodoItems } from "./todoItems";

/** Local clock only, so a snooze that ends shows up without a data change. No server polling. */
export function useMinuteClock(): string {
  const [now, setNow] = useState(() => new Date().toISOString());
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- local minute timer so ended snoozes reappear; no server polling
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date().toISOString()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/**
 * The same thread shells the sidebar and the notification toasts read, live from the
 * environment streams of every connected environment.
 */
export function useTodoItems() {
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const hiddenThreadKeys = useHiddenThreadKeys();
  const now = useMinuteClock();
  return deriveTodoItems({
    threads,
    delegatedUnderParent,
    hiddenThreadKeys,
    hiddenKeyOf: (thread) =>
      threadKey({ environmentId: thread.environmentId, threadId: thread.id }),
    now,
  });
}
