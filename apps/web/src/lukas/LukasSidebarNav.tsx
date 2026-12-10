/* oxlint-disable t3code/no-untranslated-copy -- personal German-only frontend, copy is intentionally not run through gt */
import { useLocation, useRouter } from "@tanstack/react-router";
import { Columns2Icon, ListTodoIcon } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { useSidebarMobile } from "../components/ui/sidebar";
import { cn } from "../lib/utils";
import { useSplitPaneKeys } from "./split/splitStore";
import { LUKAS_SPLIT_PATH, LUKAS_TODO_PATH } from "./threadMenu";
import { useTodoItems } from "./todo/useTodoItems";

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD_LABEL = IS_MAC ? "⌘⌥" : "Ctrl+Alt+";

/** Cmd+Option+T opens "Zu tun", Cmd+Option+S the split view (Ctrl+Alt on other systems). */
const SHORTCUTS: ReadonlyArray<{
  code: string;
  path: typeof LUKAS_TODO_PATH | typeof LUKAS_SPLIT_PATH;
}> = [
  { code: "KeyT", path: LUKAS_TODO_PATH },
  { code: "KeyS", path: LUKAS_SPLIT_PATH },
];

function useLukasShortcuts() {
  const router = useRouter();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- window keydown listener for the two own shortcuts, held while the sidebar is mounted
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = IS_MAC ? event.metaKey : event.ctrlKey;
      if (!mod || !event.altKey || event.shiftKey || event.repeat) return;
      // `code` because Option changes `key` on macOS (Option+T is "†").
      const shortcut = SHORTCUTS.find((candidate) => candidate.code === event.code);
      if (!shortcut) return;
      event.preventDefault();
      event.stopPropagation();
      void router.navigate({ to: shortcut.path });
    };
    // Capture, so the composer cannot swallow it.
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [router]);
}

function NavRow({
  icon,
  label,
  shortcut,
  count,
  countTone,
  active,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  shortcut: string;
  count: number | null;
  countTone?: "attention" | "muted";
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-keyshortcuts={IS_MAC ? `Meta+Alt+${shortcut}` : `Control+Alt+${shortcut}`}
      className={cn(
        "flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left text-sm font-medium outline-none",
        "text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-sidebar-foreground",
        "focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring/70",
        active && "bg-sidebar-row-hover text-sidebar-foreground",
      )}
    >
      <span className="flex size-4 shrink-0 items-center justify-center text-(--sidebar-icon-color) [&_svg]:size-4">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== null && count > 0 ? (
        <span
          className={cn(
            "rounded-full px-1.5 text-2xs leading-4 tabular-nums",
            countTone === "attention"
              ? "bg-warning/16 text-warning-foreground"
              : "text-sidebar-muted-foreground",
          )}
        >
          {count}
        </span>
      ) : (
        <span className="text-2xs text-sidebar-muted-foreground/70">
          {MOD_LABEL}
          {shortcut}
        </span>
      )}
    </button>
  );
}

/** Two entries at the top of T3's sidebar: the to-do overview and the split view. */
export function LukasSidebarNav() {
  useLukasShortcuts();
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const todo = useTodoItems();
  const splitCount = useSplitPaneKeys().length;
  const waiting = todo.waiting.length;
  // "Gesehen, noch offen" stays out of the count on purpose.
  const openCount = waiting + todo.done.length + todo.failed.length;
  const open = (path: typeof LUKAS_TODO_PATH | typeof LUKAS_SPLIT_PATH) => {
    if (isMobile) setOpenMobile(false);
    void router.navigate({ to: path });
  };

  return (
    <nav aria-label="Eigene Ansichten" className="flex flex-col gap-px pb-1">
      <NavRow
        icon={<ListTodoIcon />}
        label="Zu tun"
        shortcut="T"
        count={openCount}
        countTone={waiting > 0 ? "attention" : "muted"}
        active={pathname === LUKAS_TODO_PATH}
        onClick={() => open(LUKAS_TODO_PATH)}
      />
      <NavRow
        icon={<Columns2Icon />}
        label="Split"
        shortcut="S"
        count={splitCount}
        active={pathname === LUKAS_SPLIT_PATH}
        onClick={() => open(LUKAS_SPLIT_PATH)}
      />
    </nav>
  );
}
