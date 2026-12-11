/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useParams, useRouter } from "@tanstack/react-router";
import * as Schema from "effect/Schema";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useMessages } from "gt-react";

import { Badge } from "../../components/ui/badge";
import { useSidebarMobile } from "../../components/ui/sidebar";
import { useLocalStorage } from "../../hooks/useLocalStorage";
import { useNowMinute } from "../../hooks/useNowMinute";
import { cn } from "../../lib/utils";
import { useProjects } from "../../state/entities";
import { useThreadSelectionStore } from "../../threadSelectionStore";
import { formatRelativeTime } from "../../timestampFormat";
import { LUKAS_TODO_PATH, navigateToThread } from "../threadMenu";
import { TODO_REASON_LABEL, type TodoItem } from "./todoItems";
import { useSettleTodoThreads } from "./useSettleTodoThreads";
import { useTodoItems } from "./useTodoItems";

const COLLAPSED_KEY = "lukas:sidebar-todo-collapsed:v1";
const MAX_ROWS = 5;

/**
 * Status word on the second row line, in T3's status colours (warning, error).
 * Waiting rows all read "Wartet auf dich", except the usage limit, which I cannot answer.
 * Done rows show no status word: the line starts with the project.
 */
const STATUS_LOOK: Record<TodoItem["reason"], { label: string; className: string } | null> = {
  approval: { label: "Wartet auf dich", className: "text-warning-foreground" },
  input: { label: "Wartet auf dich", className: "text-warning-foreground" },
  request: { label: "Wartet auf dich", className: "text-warning-foreground" },
  limited: { label: "Usage-Limit", className: "text-warning-foreground" },
  failed: { label: "Fehlgeschlagen", className: "text-error-foreground" },
  completed: null,
};

/** Same short form as the time in T3's sidebar rows ("now", "5m", "2h"). */
function RelativeTime(props: { timestamp: string }) {
  const nowMinute = useNowMinute();
  const resolve = useMessages();
  const parts = formatRelativeTime(props.timestamp, Date.parse(`${nowMinute}:00.000Z`), resolve);
  if (parts === null) return null;
  return <>{parts.suffix === null ? "jetzt" : parts.value}</>;
}

function TodoRow(props: {
  item: TodoItem;
  projectTitle: string | null;
  active: boolean;
  onOpen: () => void;
  onSettle: () => void;
}) {
  const { item } = props;
  const look = STATUS_LOOK[item.reason];
  const reasonLabel = TODO_REASON_LABEL[item.reason];
  const waiting = item.group === "waiting";
  const unreadDot = item.group === "done" && item.unseen;
  return (
    <li className="list-none">
      <div
        data-todo-group={item.group}
        className={cn(
          "group/sidebar-row relative flex w-full flex-col gap-0.5 rounded-md border-l-2 py-1.5 ps-2 pe-2 text-sm",
          waiting
            ? "border-warning bg-warning/8 hover:bg-warning/14 dark:bg-warning/10 dark:hover:bg-warning/16"
            : "border-transparent hover:bg-sidebar-row-hover",
          props.active && "bg-sidebar-row-active",
        )}
      >
        <button
          type="button"
          onClick={props.onOpen}
          aria-current={props.active ? "page" : undefined}
          aria-label={`${item.thread.title}, ${reasonLabel}${props.projectTitle ? `, ${props.projectTitle}` : ""}`}
          className="absolute inset-0 cursor-pointer rounded-md outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/70"
        />
        <span className="pointer-events-none flex min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate leading-5 font-medium text-sidebar-foreground">
            {item.thread.title}
          </span>
          {unreadDot ? (
            <span
              aria-label="Ungelesen"
              className="size-2 shrink-0 rounded-full bg-info group-any-hover/sidebar-row:hidden group-has-[:focus-visible]/sidebar-row:hidden"
            />
          ) : null}
        </span>
        <span className="pointer-events-none flex min-w-0 items-center text-xs leading-4 text-sidebar-muted-foreground">
          {look ? (
            <span className={cn("shrink-0 font-medium", look.className)}>{look.label}</span>
          ) : null}
          {props.projectTitle ? (
            <span className="min-w-0 truncate">
              {look ? (
                <span aria-hidden className="px-1">
                  ·
                </span>
              ) : null}
              <span className="font-semibold">{props.projectTitle}</span>
            </span>
          ) : null}
          <span className="shrink-0 tabular-nums">
            {look || props.projectTitle ? (
              <span aria-hidden className="px-1">
                ·
              </span>
            ) : null}
            <RelativeTime timestamp={item.since} />
          </span>
        </span>
        <button
          type="button"
          onClick={props.onSettle}
          // Sits over the end of the title line on hover, like Settle in T3's rows.
          className="pointer-events-none absolute top-1 right-1 inline-flex h-6 cursor-pointer items-center gap-1 rounded-md bg-sidebar px-1.5 text-xs text-muted-foreground opacity-0 shadow-xs outline-none hover:text-foreground focus-visible:pointer-events-auto focus-visible:opacity-100 group-any-hover/sidebar-row:pointer-events-auto group-any-hover/sidebar-row:opacity-100"
        >
          <CheckIcon aria-hidden className="size-3" />
          Erledigen
        </button>
      </div>
    </li>
  );
}

/**
 * "Zu tun" section between the search and the project list: every thread that waits on me,
 * failed or finished unread, one sidebar row each. A row leaves once the thread is read
 * (T3 sets the visit watermark when the thread opens) or settled.
 */
export function LukasTodoSection() {
  const router = useRouter();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const todo = useTodoItems();
  const { settleOne } = useSettleTodoThreads();
  const projects = useProjects();
  const params = useParams({ strict: false });
  const [collapsed, setCollapsed] = useLocalStorage(COLLAPSED_KEY, false, Schema.Boolean);

  // Waiting first, then failed, then done; newest first within each group.
  const byNewest = (items: ReadonlyArray<TodoItem>) =>
    items.toSorted((a, b) => Date.parse(b.since) - Date.parse(a.since));
  const items = [...byNewest(todo.waiting), ...byNewest(todo.failed), ...byNewest(todo.done)];
  const visible = items.slice(0, MAX_ROWS);

  const projectTitleByKey = new Map(
    projects.map((project) => [`${project.environmentId}:${project.id}`, project.title]),
  );

  const open = (item: TodoItem) => {
    const selection = useThreadSelectionStore.getState();
    if (selection.selectedThreadKeys.size > 0) selection.clearSelection();
    if (isMobile) setOpenMobile(false);
    navigateToThread(scopeThreadRef(item.thread.environmentId, item.thread.id), router);
  };

  return (
    <section
      aria-label="Zu tun"
      data-testid="lukas-todo-section"
      className="mb-3 border-b border-sidebar-border pb-3"
    >
      <div className="rounded-lg bg-primary/5 p-1 dark:bg-primary/10">
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
          className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm font-semibold text-sidebar-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70"
        >
          <span className="min-w-0 truncate">Zu tun</span>
          {items.length > 0 ? (
            <Badge size="sm">
              <span className="tabular-nums">{items.length}</span>
            </Badge>
          ) : null}
          <span className="flex-1" />
          <ChevronDownIcon
            aria-hidden
            className={cn(
              "size-3.5 shrink-0 text-sidebar-muted-foreground transition-transform",
              collapsed && "-rotate-90",
            )}
          />
        </button>
        {collapsed ? null : items.length === 0 ? (
          <p className="px-2 pb-1.5 text-xs text-sidebar-muted-foreground">Nichts offen</p>
        ) : (
          <>
            <ul className="flex flex-col gap-0.5">
              {visible.map((item) => (
                <TodoRow
                  key={`${item.thread.environmentId}:${item.thread.id}`}
                  item={item}
                  projectTitle={
                    projectTitleByKey.get(
                      `${item.thread.environmentId}:${item.thread.projectId}`,
                    ) ?? null
                  }
                  active={
                    params.environmentId === item.thread.environmentId &&
                    params.threadId === item.thread.id
                  }
                  onOpen={() => open(item)}
                  onSettle={() => void settleOne(item)}
                />
              ))}
            </ul>
            {items.length > MAX_ROWS ? (
              <button
                type="button"
                onClick={() => {
                  if (isMobile) setOpenMobile(false);
                  void router.navigate({ to: LUKAS_TODO_PATH });
                }}
                className="mt-0.5 flex h-7 w-full cursor-pointer items-center rounded-md px-2 text-xs font-medium text-primary outline-none hover:underline focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/70"
              >
                Alle anzeigen ({items.length})
              </button>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
