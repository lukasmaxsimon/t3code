/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useParams, useRouter } from "@tanstack/react-router";
import * as Schema from "effect/Schema";
import {
  CheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  MessageCircleQuestionIcon,
  ShieldQuestionIcon,
  UserRoundIcon,
} from "lucide-react";
import { useMessages } from "gt-react";

import { CollapsibleSectionHeader } from "../../components/ui/collapsible-section-header";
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
const MAX_ROWS = 8;

/**
 * Icon and colour per reason, the same ones `SidebarThreadRow` uses for its status
 * (TOP_STATUS_ICONS and the `runStatus` class names there).
 */
const STATUS_LOOK: Record<TodoItem["reason"], { icon: typeof CheckIcon; className: string }> = {
  approval: { icon: ShieldQuestionIcon, className: "text-warning-foreground" },
  input: { icon: MessageCircleQuestionIcon, className: "text-indigo-600 dark:text-indigo-300" },
  request: { icon: UserRoundIcon, className: "text-guest-foreground" },
  limited: { icon: CircleAlertIcon, className: "text-warning-foreground" },
  failed: { icon: CircleAlertIcon, className: "text-error-foreground" },
  completed: { icon: CircleCheckIcon, className: "text-success-foreground" },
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
  const Icon = look.icon;
  const reasonLabel = TODO_REASON_LABEL[item.reason];
  return (
    <li className="list-none py-px">
      <div
        className={cn(
          "group/sidebar-row relative flex h-8 w-full items-center gap-2 rounded-md px-2 text-sm",
          props.active
            ? "bg-sidebar-row-active text-sidebar-foreground"
            : "text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-sidebar-foreground",
        )}
      >
        <button
          type="button"
          onClick={props.onOpen}
          aria-current={props.active ? "page" : undefined}
          aria-label={`${item.thread.title}, ${reasonLabel}${props.projectTitle ? `, ${props.projectTitle}` : ""}`}
          className="absolute inset-0 cursor-pointer rounded-md outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/70"
        />
        <span className="pointer-events-none flex shrink-0">
          <Icon aria-hidden className={cn("size-3.5", look.className)} />
        </span>
        <span className="pointer-events-none min-w-12 flex-1 truncate font-medium text-foreground">
          {item.thread.title}
        </span>
        {props.projectTitle ? (
          <span className="pointer-events-none max-w-[40%] min-w-0 shrink truncate text-xs text-muted-foreground/70 group-any-hover/sidebar-row:hidden group-has-[:focus-visible]/sidebar-row:hidden">
            {props.projectTitle}
          </span>
        ) : null}
        <span className="relative flex h-6 min-w-8 shrink-0 items-center justify-end">
          <span className="pointer-events-none text-xs text-secondary-label tabular-nums group-any-hover/sidebar-row:hidden group-has-[:focus-visible]/sidebar-row:hidden">
            <RelativeTime timestamp={item.since} />
          </span>
          <button
            type="button"
            onClick={props.onSettle}
            // Takes the place of the time and project name on hover, like Settle in T3's rows.
            className="pointer-events-none absolute inset-y-0 right-0 -mr-1 inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground opacity-0 outline-none hover:text-foreground focus-visible:pointer-events-auto focus-visible:static focus-visible:opacity-100 group-any-hover/sidebar-row:pointer-events-auto group-any-hover/sidebar-row:static group-any-hover/sidebar-row:opacity-100"
          >
            <CheckIcon aria-hidden className="size-3" />
            Erledigen
          </button>
        </span>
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
    <section aria-label="Zu tun" data-testid="lukas-todo-section" className="pb-2">
      <div className="mx-0.5">
        <CollapsibleSectionHeader
          expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
          tone={todo.waiting.length > 0 ? "emphasized" : "muted"}
          accessory={
            <span
              className={cn(
                "font-normal tabular-nums",
                todo.waiting.length > 0 && "text-warning-foreground",
              )}
            >
              {items.length}
            </span>
          }
        >
          Zu tun
        </CollapsibleSectionHeader>
      </div>
      {collapsed ? null : items.length === 0 ? (
        <p className="px-2 py-1 text-xs text-sidebar-muted-foreground/70">Nichts offen</p>
      ) : (
        <>
          <ul className="flex flex-col">
            {visible.map((item) => (
              <TodoRow
                key={`${item.thread.environmentId}:${item.thread.id}`}
                item={item}
                projectTitle={
                  projectTitleByKey.get(`${item.thread.environmentId}:${item.thread.projectId}`) ??
                  null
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
              className="mt-px flex h-7 w-full cursor-pointer items-center rounded-md px-2 text-xs text-sidebar-muted-foreground outline-none hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/70"
            >
              Alle anzeigen ({items.length})
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}
