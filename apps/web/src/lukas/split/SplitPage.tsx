/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useRouter } from "@tanstack/react-router";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Columns2Icon,
  Maximize2Icon,
  XIcon,
} from "lucide-react";

import { isElectron } from "~/env";
import { ComposerHandleContext } from "../../composerHandleContext";
import ChatView from "../../components/ChatView";
import { PoppedOutThreadState } from "../../components/ThreadPopoutHost";
import { useOpenThreadFamily } from "../../components/ThreadRouteView";
import { WorkspacePageHeader } from "../../components/WorkspacePageHeader";
import { BackgroundThreadContext } from "../../components/chat/backgroundThread";
import { Button } from "../../components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "../../components/ui/empty";
import { SidebarInset } from "../../components/ui/sidebar";
import type { SideChatParentPanel } from "../../lib/sideChatPane";
import { useProject, useQuietThreadShell } from "../../state/entities";
import { useEnvironmentShellHasSnapshot } from "../../state/shell";
import { useThreadPopout } from "../../threadPopoutStore";
import { navigateToThread } from "../threadMenu";
import {
  moveSplitPane,
  removeThreadFromSplit,
  SPLIT_MAX_PANES,
  splitPaneRef,
  useSplitPaneKeys,
} from "./splitStore";

/**
 * One column: T3's own ChatView in its embedded mode, the same way the Workflows page shows an
 * agent's thread beside its run. History and composer are the real ones.
 */
function SplitThreadPane({
  paneKey,
  threadRef,
  index,
  count,
}: {
  paneKey: string;
  threadRef: ScopedThreadRef;
  index: number;
  count: number;
}) {
  const router = useRouter();
  const shell = useQuietThreadShell(threadRef);
  const project = useProject(
    shell ? scopeProjectRef(threadRef.environmentId, shell.projectId) : null,
  );
  const snapshotLoaded = useEnvironmentShellHasSnapshot(threadRef.environmentId);
  const poppedOut = useThreadPopout(threadRef) !== undefined;
  // Older settled threads are not in the shell until something mounts their family.
  useOpenThreadFamily(threadRef, shell === null);
  const openFull = () => navigateToThread(threadRef, router);
  // Diffs and the terminal drawer belong to the full thread view, so both lead there.
  const panel: SideChatParentPanel = {
    hostRef: threadRef,
    openToolDiff: openFull,
    runShellCommand: openFull,
  };

  return (
    <section
      aria-label={shell?.title ?? "Thread"}
      className="flex min-h-0 min-w-0 flex-1 flex-col border-r last:border-r-0"
    >
      <div className="flex h-9 shrink-0 items-center gap-1 border-b pr-1 pl-3">
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate text-xs font-medium">{shell?.title ?? "…"}</span>
          {project ? (
            <span className="truncate text-2xs text-muted-foreground">{project.title}</span>
          ) : null}
        </div>
        <Button
          size="icon-xs"
          variant="ghost-muted"
          aria-label="Nach links"
          disabled={index === 0}
          onClick={() => moveSplitPane(paneKey, -1)}
        >
          <ChevronLeftIcon />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost-muted"
          aria-label="Nach rechts"
          disabled={index === count - 1}
          onClick={() => moveSplitPane(paneKey, 1)}
        >
          <ChevronRightIcon />
        </Button>
        <Button size="icon-xs" variant="ghost-muted" aria-label="Voll öffnen" onClick={openFull}>
          <Maximize2Icon />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost-muted"
          aria-label="Spalte schließen"
          onClick={() => removeThreadFromSplit(paneKey)}
        >
          <XIcon />
        </Button>
      </div>
      {poppedOut ? (
        <PoppedOutThreadState threadRef={threadRef} />
      ) : shell === null ? (
        <p className="p-3 text-xs text-muted-foreground" role="status">
          {snapshotLoaded ? "Dieser Thread ist nicht mehr da." : "Thread wird geladen …"}
        </p>
      ) : (
        // The attribute tells the embedded chat that the keyboard is meant for it.
        <div data-side-chat-pane className="flex min-h-0 flex-1 flex-col">
          <BackgroundThreadContext value>
            <ComposerHandleContext value={null}>
              <ChatView
                environmentId={threadRef.environmentId}
                threadId={threadRef.threadId}
                routeKind="server"
                embedded={panel}
              />
            </ComposerHandleContext>
          </BackgroundThreadContext>
        </div>
      )}
    </section>
  );
}

export function SplitPage() {
  const paneKeys = useSplitPaneKeys();
  const panes = paneKeys.flatMap((key) => {
    const ref = splitPaneRef(key);
    return ref ? [{ key, ref }] : [];
  });

  return (
    <SidebarInset className="h-dvh min-h-0 overflow-hidden overscroll-y-none">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
        <WorkspacePageHeader electron={isElectron} className="border-b">
          <Columns2Icon className="size-4 text-muted-foreground" aria-hidden />
          <h1 className="truncate text-sm font-medium">Split</h1>
          <span className="text-xs text-muted-foreground tabular-nums">
            {panes.length}/{SPLIT_MAX_PANES}
          </span>
        </WorkspacePageHeader>
        {panes.length === 0 ? (
          <Empty className="flex-1">
            <EmptyHeader>
              <EmptyTitle>Noch keine Threads im Split</EmptyTitle>
              <EmptyDescription>
                Rechtsklick auf einen Thread in der Seitenleiste oder in „Zu tun“ und dann „In Split
                öffnen“. Bis zu {SPLIT_MAX_PANES} Threads passen nebeneinander.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex min-h-0 min-w-0 flex-1">
            {panes.map((pane, index) => (
              <SplitThreadPane
                key={pane.key}
                paneKey={pane.key}
                threadRef={pane.ref}
                index={index}
                count={panes.length}
              />
            ))}
          </div>
        )}
      </div>
    </SidebarInset>
  );
}
