import { parseScopedThreadKey, scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts";
import { useSyncExternalStore } from "react";

export const SPLIT_MAX_PANES = 4;
const STORAGE_KEY = "lukas:split-view:v1";

type Listener = () => void;

function readStored(): ReadonlyArray<string> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((value): value is string => typeof value === "string")
      .filter((value) => parseScopedThreadKey(value) !== null)
      .slice(0, SPLIT_MAX_PANES);
  } catch {
    return [];
  }
}

function writeStored(keys: ReadonlyArray<string>) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // Storage can be unavailable; the split still works for this session.
  }
}

let paneKeys: ReadonlyArray<string> = typeof window === "undefined" ? [] : readStored();
const listeners = new Set<Listener>();

function setPaneKeys(next: ReadonlyArray<string>) {
  paneKeys = next;
  writeStored(next);
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export type AddToSplitResult = "added" | "present" | "full";

export function addThreadToSplit(threadRef: ScopedThreadRef): AddToSplitResult {
  const key = scopedThreadKey(threadRef);
  if (paneKeys.includes(key)) return "present";
  if (paneKeys.length >= SPLIT_MAX_PANES) return "full";
  setPaneKeys([...paneKeys, key]);
  return "added";
}

export function removeThreadFromSplit(key: string) {
  setPaneKeys(paneKeys.filter((candidate) => candidate !== key));
}

export function moveSplitPane(key: string, direction: -1 | 1) {
  const index = paneKeys.indexOf(key);
  const target = index + direction;
  if (index === -1 || target < 0 || target >= paneKeys.length) return;
  const next = [...paneKeys];
  next[index] = next[target]!;
  next[target] = key;
  setPaneKeys(next);
}

export function useSplitPaneKeys(): ReadonlyArray<string> {
  return useSyncExternalStore(
    subscribe,
    () => paneKeys,
    () => paneKeys,
  );
}

export function splitPaneRef(key: string): ScopedThreadRef | null {
  return parseScopedThreadKey(key);
}
