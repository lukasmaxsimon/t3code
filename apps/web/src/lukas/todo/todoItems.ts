/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { partitionThreadList } from "@t3tools/client-runtime/state/thread-list";
import {
  hasUnseenCompletion,
  resolveThreadListStatus,
} from "@t3tools/client-runtime/state/thread-status";

export type TodoGroup = "waiting" | "done" | "failed" | "older";

/**
 * A read completion whose last activity lies further back than this moves from
 * "Fertig, ungelesen" to the collapsed group "Älter". Unread ones stay regardless of age.
 */
export const TODO_RECENT_DAYS = 7;
const TODO_RECENT_MS = TODO_RECENT_DAYS * 24 * 60 * 60 * 1000;

export type TodoReason = "approval" | "input" | "request" | "limited" | "completed" | "failed";

export interface TodoItem {
  readonly group: TodoGroup;
  readonly reason: TodoReason;
  readonly thread: EnvironmentThreadShell;
  /** ISO timestamp the thread has been in this state since. */
  readonly since: string;
  /** Completion the user has not opened yet. */
  readonly unseen: boolean;
  /**
   * ISO timestamp of the latest activity, defined like the server's auto-settle
   * (`threadActivityAtMs` in ThreadSettlementService): latest user message or run timestamp,
   * else creation. Metadata changes such as pin, rename or un-settle do not count.
   */
  readonly lastActivity: string;
}

export const TODO_GROUP_ORDER: ReadonlyArray<TodoGroup> = ["waiting", "done", "failed", "older"];

/** Groups that count as open work; "older" is left out of the sidebar count. */
export const TODO_COUNTED_GROUPS: ReadonlyArray<TodoGroup> = ["waiting", "done", "failed"];

const parse = (value: string | null | undefined) => {
  if (!value) return Number.NaN;
  return Date.parse(value);
};

function firstTimestamp(...candidates: ReadonlyArray<string | null | undefined>): string {
  for (const candidate of candidates) {
    if (candidate && !Number.isNaN(Date.parse(candidate))) return candidate;
  }
  return new Date(0).toISOString();
}

/**
 * Classifies one visible, unsettled, unsnoozed thread. Mirrors the status logic of T3's
 * ThreadNotificationCoordinator so the list agrees with the toasts.
 */
function latestTimestamp(
  fallback: string,
  ...candidates: ReadonlyArray<string | null | undefined>
): string {
  let best = Number.NEGATIVE_INFINITY;
  let bestValue = fallback;
  for (const candidate of candidates) {
    const value = parse(candidate);
    if (!Number.isNaN(value) && value > best && candidate) {
      best = value;
      bestValue = candidate;
    }
  }
  return bestValue;
}

function lastActivityOf(thread: EnvironmentThreadShell): string {
  const run = thread.latestRun;
  return latestTimestamp(
    thread.createdAt,
    thread.latestUserMessageAt,
    run?.requestedAt,
    run?.startedAt,
    run?.completedAt,
  );
}

export function classifyTodoThread(thread: EnvironmentThreadShell): TodoItem | null {
  const status = resolveThreadListStatus(thread);
  const run = thread.latestRun;
  const lastActivity = lastActivityOf(thread);
  switch (status) {
    case "approval":
    case "input":
    case "request":
    case "limited":
      return {
        group: "waiting",
        reason: status,
        thread,
        since: firstTimestamp(
          status === "input" ? thread.pendingUserInputAt : null,
          thread.runtime?.updatedAt,
          run?.completedAt,
          thread.updatedAt,
        ),
        unseen: false,
        lastActivity,
      };
    case "failed":
      return {
        group: "failed",
        reason: "failed",
        thread,
        since: firstTimestamp(run?.completedAt, thread.runtime?.updatedAt, thread.updatedAt),
        unseen: false,
        lastActivity,
      };
    case "ready":
      if (run?.status === "failed") {
        return {
          group: "failed",
          reason: "failed",
          thread,
          since: firstTimestamp(run.completedAt, thread.updatedAt),
          unseen: false,
          lastActivity,
        };
      }
      if (run?.status === "completed") {
        return {
          group: "done",
          reason: "completed",
          thread,
          since: firstTimestamp(run.completedAt, thread.updatedAt),
          unseen: hasUnseenCompletion(thread),
          lastActivity,
        };
      }
      return null;
    default:
      return null;
  }
}

/**
 * The to-do list over every connected environment. Uses T3's own thread-list partition, so
 * archived, snoozed, settled and nested threads (subagents, side chats) drop out exactly as
 * they do in the sidebar.
 */
export function deriveTodoItems(input: {
  readonly threads: ReadonlyArray<EnvironmentThreadShell>;
  readonly delegatedUnderParent: ReadonlySet<string>;
  readonly hiddenThreadKeys: ReadonlySet<string>;
  readonly hiddenKeyOf: (thread: EnvironmentThreadShell) => string;
  readonly now: string;
}): Record<TodoGroup, ReadonlyArray<TodoItem>> {
  const partition = partitionThreadList({
    threads: input.threads,
    now: input.now,
    delegatedUnderParent: input.delegatedUnderParent,
  });
  const candidates = [
    ...partition.pinnedThreads,
    ...partition.activeThreads,
    ...partition.workingThreads,
  ];
  const groups: Record<TodoGroup, TodoItem[]> = { waiting: [], done: [], failed: [], older: [] };
  const recentFrom = parse(input.now) - TODO_RECENT_MS;
  for (const thread of candidates) {
    if (input.hiddenThreadKeys.has(input.hiddenKeyOf(thread))) continue;
    const item = classifyTodoThread(thread);
    if (!item) continue;
    if (item.group === "done" && !item.unseen && parse(item.lastActivity) < recentFrom) {
      groups.older.push({ ...item, group: "older" });
    } else {
      groups[item.group].push(item);
    }
  }
  // Longest wait first for open questions; newest first for results.
  groups.waiting.sort((a, b) => parse(a.since) - parse(b.since));
  groups.done.sort(
    (a, b) => Number(b.unseen) - Number(a.unseen) || parse(b.since) - parse(a.since),
  );
  groups.failed.sort((a, b) => parse(b.since) - parse(a.since));
  groups.older.sort((a, b) => parse(b.lastActivity) - parse(a.lastActivity));
  return groups;
}

export const TODO_GROUP_LABEL: Record<TodoGroup, string> = {
  waiting: "Wartet auf mich",
  done: "Fertig, ungelesen",
  failed: "Fehlgeschlagen",
  older: "Älter",
};

export const TODO_REASON_LABEL: Record<TodoReason, string> = {
  approval: "Freigabe nötig",
  input: "Rückfrage offen",
  request: "Gast-Anfrage",
  limited: "Usage-Limit erreicht",
  completed: "Lauf fertig",
  failed: "Lauf fehlgeschlagen",
};

/** German "since" label, recomputed by the caller's minute clock. */
export function formatSince(since: string, now: string): string {
  const minutes = Math.max(0, Math.floor((Date.parse(now) - Date.parse(since)) / 60_000));
  if (!Number.isFinite(minutes) || minutes < 1) return "gerade eben";
  if (minutes < 60) return `seit ${minutes} Min.`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `seit ${hours} Std.`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "seit 1 Tag" : `seit ${days} Tagen`;
}
