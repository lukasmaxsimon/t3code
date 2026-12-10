/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import type { ContextMenuItem, ScopedThreadRef } from "@t3tools/contracts";
import type { AnyRouter } from "@tanstack/react-router";

import {
  buildThreadActionMenuItems,
  type ThreadActionMenuId,
} from "../components/threadActionMenu.logic";
import { toastManager } from "../components/ui/toast";
import { buildThreadRouteParams } from "../threadRoutes";
import { addThreadToSplit, SPLIT_MAX_PANES } from "./split/splitStore";

export const LUKAS_OPEN_IN_SPLIT = "lukas:open-in-split" as const;
export type LukasThreadMenuId = typeof LUKAS_OPEN_IN_SPLIT;

export const LUKAS_TODO_PATH = "/lukas/todo";
export const LUKAS_SPLIT_PATH = "/lukas/split";

/** Puts the own entries above T3's thread menu. */
export function withLukasThreadMenuItems<T extends string>(
  items: ReadonlyArray<ContextMenuItem<T>>,
): ReadonlyArray<ContextMenuItem<T | LukasThreadMenuId>> {
  return [{ id: LUKAS_OPEN_IN_SPLIT, label: "In Split öffnen", icon: "message-square" }, ...items];
}

export function isLukasThreadMenuId(id: string): id is LukasThreadMenuId {
  return id === LUKAS_OPEN_IN_SPLIT;
}

/** Adds the thread to the split view and shows it, or explains why it could not. */
export function openThreadInSplit(threadRef: ScopedThreadRef, router: Pick<AnyRouter, "navigate">) {
  const result = addThreadToSplit(threadRef);
  if (result === "full") {
    toastManager.add({
      type: "warning",
      title: "Split ist voll",
      description: `Maximal ${SPLIT_MAX_PANES} Threads nebeneinander. Schließ zuerst eine Spalte.`,
    });
  }
  void router.navigate({ to: LUKAS_SPLIT_PATH });
}

export function runLukasThreadMenuAction(
  id: LukasThreadMenuId,
  threadRef: ScopedThreadRef,
  router: Pick<AnyRouter, "navigate">,
) {
  switch (id) {
    case LUKAS_OPEN_IN_SPLIT:
      openThreadInSplit(threadRef, router);
      return;
  }
}

export function navigateToThread(threadRef: ScopedThreadRef, router: Pick<AnyRouter, "navigate">) {
  void router.navigate({
    to: "/$environmentId/$threadId",
    params: buildThreadRouteParams(threadRef),
  });
}

/** T3's thread menu with the own entries on top; a drop-in for `buildThreadActionMenuItems`. */
export function buildLukasThreadActionMenuItems(
  ...args: Parameters<typeof buildThreadActionMenuItems>
): ReadonlyArray<ContextMenuItem<ThreadActionMenuId | LukasThreadMenuId>> {
  return withLukasThreadMenuItems(buildThreadActionMenuItems(...args));
}
