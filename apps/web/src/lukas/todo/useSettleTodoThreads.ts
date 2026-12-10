/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { isAtomCommandInterrupted } from "@t3tools/client-runtime/state/runtime";

import { toastManager } from "../../components/ui/toast";
import { useThreadActions } from "../../hooks/useThreadActions";
import { readLocalApi } from "../../localApi";
import type { TodoItem } from "./todoItems";

/**
 * Settles to-do threads through T3's own `settleThread`, the action behind "Settle thread" in
 * the thread menu, including its server command and the undo notice.
 */
export function useSettleTodoThreads() {
  const { settleThread } = useThreadActions();

  const settle = async (items: ReadonlyArray<TodoItem>) => {
    const results = await Promise.all(
      items.map((item) => settleThread(scopeThreadRef(item.thread.environmentId, item.thread.id))),
    );
    const failed = results.filter(
      (result) => result._tag === "Failure" && !isAtomCommandInterrupted(result),
    ).length;
    if (failed > 0) {
      toastManager.add({
        type: "error",
        title: failed === 1 ? "Thread nicht erledigt" : `${failed} Threads nicht erledigt`,
        description: "Der Server hat das Erledigen abgelehnt. Versuch es im Thread-Menü erneut.",
      });
    }
  };

  /** Asks once with the count, then settles every given thread. */
  const settleAll = async (items: ReadonlyArray<TodoItem>) => {
    if (items.length === 0) return;
    const message =
      items.length === 1
        ? "1 gesehenen Thread als erledigt markieren?"
        : `${items.length} gesehene Threads als erledigt markieren?`;
    const api = readLocalApi();
    const confirmed = api ? await api.dialogs.confirm(message) : window.confirm(message);
    if (!confirmed) return;
    await settle(items);
  };

  return { settleOne: (item: TodoItem) => settle([item]), settleAll };
}
