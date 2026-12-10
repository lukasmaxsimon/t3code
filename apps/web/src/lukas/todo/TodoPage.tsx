/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useRouter } from "@tanstack/react-router";
import { CheckIcon, ChevronRightIcon, ListTodoIcon } from "lucide-react";
import { useState, type MouseEvent } from "react";

import { isElectron } from "~/env";
import { resolveThreadStatusPill } from "../../components/Sidebar.logic";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { Button } from "../../components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../../components/ui/empty";
import { SidebarInset } from "../../components/ui/sidebar";
import { cn } from "../../lib/utils";
import { readLocalApi } from "../../localApi";
import { useProjects } from "../../state/entities";
import { useEnvironments } from "../../state/environments";
import { LUKAS_OPEN_IN_SPLIT, navigateToThread, openThreadInSplit } from "../threadMenu";
import {
  TODO_COUNTED_GROUPS,
  TODO_GROUP_LABEL,
  TODO_GROUP_ORDER,
  TODO_RECENT_DAYS,
  TODO_REASON_LABEL,
  formatSince,
  type TodoGroup,
  type TodoItem,
} from "./todoItems";
import { useSettleTodoThreads } from "./useSettleTodoThreads";
import { useMinuteClock, useTodoItems } from "./useTodoItems";

const GROUP_DOT: Record<TodoGroup, string> = {
  waiting: "bg-warning",
  done: "bg-success",
  failed: "bg-destructive",
  older: "bg-muted-foreground/40",
};

const OPEN = "lukas:open";

function TodoRow({
  item,
  projectTitle,
  environmentLabel,
  now,
  onSettle,
}: {
  item: TodoItem;
  now: string;
  projectTitle: string | null;
  environmentLabel: string | null;
  onSettle?: (() => void) | undefined;
}) {
  const router = useRouter();
  const { thread } = item;
  const threadRef = scopeThreadRef(thread.environmentId, thread.id);
  const pill = item.group === "waiting" ? resolveThreadStatusPill({ thread }) : null;
  const reason = TODO_REASON_LABEL[item.reason];
  const detail = item.reason === "failed" ? (thread.runtime?.lastError ?? null) : null;

  const showMenu = (event: MouseEvent) => {
    const api = readLocalApi();
    if (!api) return;
    event.preventDefault();
    void api.contextMenu
      .show(
        [
          { id: OPEN, label: "Thread öffnen" },
          { id: LUKAS_OPEN_IN_SPLIT, label: "In Split öffnen" },
        ],
        { x: event.clientX, y: event.clientY },
      )
      .then((clicked) => {
        if (clicked === OPEN) navigateToThread(threadRef, router);
        if (clicked === LUKAS_OPEN_IN_SPLIT) openThreadInSplit(threadRef, router);
      });
  };

  return (
    <li className="group/row relative flex items-start">
      <button
        type="button"
        onClick={() => navigateToThread(threadRef, router)}
        onContextMenu={showMenu}
        className="group flex min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-md px-3 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span
          aria-hidden
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-full",
            pill?.dotClass ?? GROUP_DOT[item.group],
          )}
        />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className={cn("truncate text-sm", item.unseen ? "font-semibold" : "font-medium")}>
              {thread.title}
            </span>
            {item.unseen ? (
              <span className="shrink-0 text-2xs font-medium text-info-foreground">neu</span>
            ) : null}
          </span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span className="truncate">{projectTitle ?? "Ohne Projekt"}</span>
            {environmentLabel ? (
              <>
                <span aria-hidden>·</span>
                <span className="truncate">{environmentLabel}</span>
              </>
            ) : null}
            <span aria-hidden>·</span>
            <span className={cn("shrink-0", pill?.colorClass)}>{reason}</span>
          </span>
          {detail ? (
            <span className="line-clamp-2 text-xs text-destructive-foreground">{detail}</span>
          ) : null}
        </span>
        <span className="mt-0.5 shrink-0 text-xs text-muted-foreground tabular-nums">
          {formatSince(item.group === "older" ? item.lastActivity : item.since, now)}
        </span>
      </button>
      {onSettle ? (
        <Button
          variant="ghost"
          size="xs"
          className="mt-1.5 mr-1 shrink-0"
          onClick={onSettle}
          aria-label={`„${thread.title}“ erledigen`}
        >
          <CheckIcon aria-hidden />
          Erledigen
        </Button>
      ) : null}
    </li>
  );
}

export function TodoPage() {
  const groups = useTodoItems();
  const now = useMinuteClock();
  const projects = useProjects();
  const { environments } = useEnvironments();
  const projectTitleByKey = new Map(
    projects.map((project) => [`${project.environmentId}:${project.id}`, project.title]),
  );
  const showEnvironment = environments.length > 1;
  const environmentLabelById = new Map(
    environments.map((environment) => [environment.environmentId, environment.label]),
  );
  const total = TODO_COUNTED_GROUPS.reduce((sum, group) => sum + groups[group].length, 0);
  const isEmpty = total === 0 && groups.older.length === 0;
  const [olderOpen, setOlderOpen] = useState(false);
  const [settlingAll, setSettlingAll] = useState(false);
  const { settleOne, settleAll } = useSettleTodoThreads();
  const settleOlder = () => {
    setSettlingAll(true);
    void settleAll(groups.older).finally(() => setSettlingAll(false));
  };

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b">
          <ListTodoIcon className="size-4 text-muted-foreground" aria-hidden />
          <h1 className="truncate text-sm font-medium">Zu tun</h1>
          <span className="text-xs text-muted-foreground tabular-nums">{total}</span>
        </WorkspacePageHeader>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-both">
          {isEmpty ? (
            <Empty className="h-full">
              <EmptyHeader>
                <EmptyTitle>Nichts zu tun</EmptyTitle>
                <EmptyDescription>
                  Kein Thread wartet auf dich, ist ungelesen fertig oder fehlgeschlagen.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6">
              {TODO_GROUP_ORDER.map((group) =>
                groups[group].length === 0 ? null : (
                  <section key={group} aria-labelledby={`lukas-todo-${group}`}>
                    {group === "older" ? (
                      <div className="mb-1 flex items-center gap-2 pr-1">
                        <button
                          type="button"
                          id={`lukas-todo-${group}`}
                          aria-expanded={olderOpen}
                          aria-controls="lukas-todo-older-list"
                          onClick={() => setOlderOpen((open) => !open)}
                          className="flex cursor-pointer items-center gap-1 rounded-md px-3 py-0.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                        >
                          <ChevronRightIcon
                            aria-hidden
                            className={cn(
                              "size-3.5 -ml-1 transition-transform",
                              olderOpen && "rotate-90",
                            )}
                          />
                          {TODO_GROUP_LABEL[group]}
                          <span className="ml-1 tabular-nums">{groups[group].length}</span>
                          <span className="ml-2 font-normal text-muted-foreground/70">
                            gelesen, über {TODO_RECENT_DAYS} Tage still
                          </span>
                        </button>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="ml-auto"
                          disabled={settlingAll}
                          onClick={settleOlder}
                        >
                          <CheckIcon aria-hidden />
                          Alle erledigen
                        </Button>
                      </div>
                    ) : (
                      <h2
                        id={`lukas-todo-${group}`}
                        className="mb-1 flex items-center gap-2 px-3 text-xs font-medium text-muted-foreground"
                      >
                        {TODO_GROUP_LABEL[group]}
                        <span className="tabular-nums">{groups[group].length}</span>
                      </h2>
                    )}
                    {group === "older" && !olderOpen ? null : (
                      <ul
                        id={group === "older" ? "lukas-todo-older-list" : undefined}
                        className="flex flex-col gap-px"
                      >
                        {groups[group].map((item) => (
                          <TodoRow
                            key={`${item.thread.environmentId}:${item.thread.id}`}
                            item={item}
                            now={now}
                            onSettle={group === "older" ? () => void settleOne(item) : undefined}
                            projectTitle={
                              projectTitleByKey.get(
                                `${item.thread.environmentId}:${item.thread.projectId}`,
                              ) ?? null
                            }
                            environmentLabel={
                              showEnvironment
                                ? (environmentLabelById.get(item.thread.environmentId) ?? null)
                                : null
                            }
                          />
                        ))}
                      </ul>
                    )}
                  </section>
                ),
              )}
            </div>
          )}
        </div>
      </div>
    </SidebarInset>
  );
}
