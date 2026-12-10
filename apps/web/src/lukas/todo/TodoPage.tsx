/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { useRouter } from "@tanstack/react-router";
import { ListTodoIcon } from "lucide-react";
import type { MouseEvent } from "react";

import { isElectron } from "~/env";
import { resolveThreadStatusPill } from "../../components/Sidebar.logic";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../../components/ui/empty";
import { SidebarInset } from "../../components/ui/sidebar";
import { cn } from "../../lib/utils";
import { readLocalApi } from "../../localApi";
import { useProjects } from "../../state/entities";
import { useEnvironments } from "../../state/environments";
import { LUKAS_OPEN_IN_SPLIT, navigateToThread, openThreadInSplit } from "../threadMenu";
import {
  TODO_GROUP_LABEL,
  TODO_GROUP_ORDER,
  TODO_REASON_LABEL,
  formatSince,
  type TodoGroup,
  type TodoItem,
} from "./todoItems";
import { useMinuteClock, useTodoItems } from "./useTodoItems";

const GROUP_DOT: Record<TodoGroup, string> = {
  waiting: "bg-warning",
  done: "bg-success",
  failed: "bg-destructive",
};

const OPEN = "lukas:open";

function TodoRow({
  item,
  projectTitle,
  environmentLabel,
  now,
}: {
  item: TodoItem;
  now: string;
  projectTitle: string | null;
  environmentLabel: string | null;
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
    <li>
      <button
        type="button"
        onClick={() => navigateToThread(threadRef, router)}
        onContextMenu={showMenu}
        className="group flex w-full cursor-pointer items-start gap-3 rounded-md px-3 py-2 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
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
          {formatSince(item.since, now)}
        </span>
      </button>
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
  const total = TODO_GROUP_ORDER.reduce((sum, group) => sum + groups[group].length, 0);

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b">
          <ListTodoIcon className="size-4 text-muted-foreground" aria-hidden />
          <h1 className="truncate text-sm font-medium">Zu tun</h1>
          <span className="text-xs text-muted-foreground tabular-nums">{total}</span>
        </WorkspacePageHeader>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-gutter-both">
          {total === 0 ? (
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
                    <h2
                      id={`lukas-todo-${group}`}
                      className="mb-1 flex items-center gap-2 px-3 text-xs font-medium text-muted-foreground"
                    >
                      {TODO_GROUP_LABEL[group]}
                      <span className="tabular-nums">{groups[group].length}</span>
                    </h2>
                    <ul className="flex flex-col gap-px">
                      {groups[group].map((item) => (
                        <TodoRow
                          key={`${item.thread.environmentId}:${item.thread.id}`}
                          item={item}
                          now={now}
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
