import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { useI18nSafe } from "../../../composables/use-i18n.js";

export interface KeyboardShortcutDef {
  /** Unique key */
  key: string;
  /** Key combination string, e.g. "ctrl+a", "shift+arrowup", "delete" */
  combo: string;
  /** Human-readable description */
  description: string;
  /** Handler */
  handler: (e: KeyboardEvent) => void;
  /** Enable/disable (default: true) */
  enabled?: boolean;
}

/**
 * Callback options for keyboard shortcut actions.
 * Pass these to wire actual behavior into the composable.
 */
export interface KeyboardShortcutCallbacks {
  /** Select all nodes */
  onSelectAll?: () => void;
  /** Duplicate selected nodes */
  onDuplicate?: () => void;
  /** Nudge selected nodes */
  onNudge?: (dx: number, dy: number) => void;
  /** Undo */
  onUndo?: () => void;
  /** Redo */
  onRedo?: () => void;
  /** Copy selected nodes */
  onCopy?: () => void;
  /** Cut selected nodes */
  onCut?: () => void;
  /** Paste from clipboard */
  onPaste?: () => void;
  /** Delete selected */
  onDelete?: () => void;
  /** Clear selection / cancel */
  onEscape?: () => void;
  /** Save (Ctrl+S) */
  onSave?: () => void;
}

export interface KeyboardShortcutsOptions {
  /** Whether shortcuts are active (default: true). 支持响应式传入：只读态切换需即时接管快捷键 */
  enabled?: MaybeRefOrGetter<boolean>;
  /** Callback handlers for shortcut actions */
  callbacks?: KeyboardShortcutCallbacks;
}

/**
 * Composable for managing keyboard shortcuts on the flow chart.
 *
 * Handles event parsing, priority ordering, and conflict detection.
 * Actions are wired via callback options — the composable owns the
 * shortcut definitions while the component supplies the behavior.
 *
 * Built-in shortcuts:
 * - ctrl+z / ctrl+y: Undo / Redo
 * - ctrl+a: Select all nodes
 * - ctrl+d: Duplicate selected nodes
 * - ctrl+c / ctrl+x / ctrl+v: Copy / Cut / Paste
 * - ctrl+s: Save
 * - arrow keys: Nudge selected nodes by 1px (10px with shift)
 * - delete / backspace: Delete selected
 * - escape: Clear selection
 *
 * @param options - Shortcut management options with callbacks
 */
export function useKeyboardShortcuts(options?: KeyboardShortcutsOptions) {
  /** 每次读取而非启动时快照：只读态切换需即时接管快捷键（enabled 可为 ref / getter） */
  function isEnabled(): boolean {
    return toValue(options?.enabled) ?? true;
  }

  const cb = options?.callbacks ?? {};
  const { t } = useI18nSafe();

  /** Registered shortcuts — built-in definitions wired to callbacks */
  const shortcuts = computed<KeyboardShortcutDef[]>(() => [
    {
      key: "undo",
      combo: "ctrl+z",
      description: t("flowChart.undo"),
      handler: () => cb.onUndo?.(),
      enabled: isEnabled(),
    },
    {
      key: "redo",
      combo: "ctrl+y",
      description: t("flowChart.redo"),
      handler: () => cb.onRedo?.(),
      enabled: isEnabled(),
    },
    {
      key: "select-all",
      combo: "ctrl+a",
      description: t("flowChart.selectAll"),
      handler: () => cb.onSelectAll?.(),
      enabled: isEnabled(),
    },
    {
      key: "duplicate",
      combo: "ctrl+d",
      description: t("flowChart.copyNodes"),
      handler: () => cb.onDuplicate?.(),
      enabled: isEnabled(),
    },
    {
      key: "copy",
      combo: "ctrl+c",
      description: t("flowChart.copy"),
      handler: () => cb.onCopy?.(),
      enabled: isEnabled(),
    },
    {
      key: "cut",
      combo: "ctrl+x",
      description: t("flowChart.cut"),
      handler: () => cb.onCut?.(),
      enabled: isEnabled(),
    },
    {
      key: "paste",
      combo: "ctrl+v",
      description: t("flowChart.paste"),
      handler: () => cb.onPaste?.(),
      enabled: isEnabled(),
    },
    {
      key: "save",
      combo: "ctrl+s",
      description: t("flowChart.save"),
      handler: () => cb.onSave?.(),
      enabled: isEnabled(),
    },
    {
      key: "delete",
      combo: "delete",
      description: t("flowChart.deleteSelected"),
      handler: () => cb.onDelete?.(),
      enabled: isEnabled(),
    },
    {
      key: "backspace",
      combo: "backspace",
      description: t("flowChart.deleteSelected"),
      handler: () => cb.onDelete?.(),
      enabled: isEnabled(),
    },
    {
      key: "escape",
      combo: "escape",
      description: t("flowChart.cancelSelect"),
      handler: () => cb.onEscape?.(),
      enabled: isEnabled(),
    },
    ...nudgeShortcuts(),
  ]);

  /** Cache for parsed combo strings — combo strings are static, so cache is stable */
  const comboCache = new Map<
    string,
    { ctrl: boolean; shift: boolean; alt: boolean; meta: boolean; key: string }
  >();

  /**
   * Parse a combo string like "ctrl+shift+a" into a normalized form.
   * Results are cached by combo string to avoid re-parsing on every keystroke.
   */
  function parseCombo(combo: string): {
    ctrl: boolean;
    shift: boolean;
    alt: boolean;
    meta: boolean;
    key: string;
  } {
    const cached = comboCache.get(combo);
    if (cached) return cached;

    const parts = combo.toLowerCase().split("+");
    const parsed = {
      ctrl: parts.includes("ctrl"),
      shift: parts.includes("shift"),
      alt: parts.includes("alt"),
      meta: parts.includes("meta") || parts.includes("cmd"),
      key: parts[parts.length - 1] ?? "",
    };
    comboCache.set(combo, parsed);
    return parsed;
  }

  /**
   * Check if a keyboard event matches a combo string.
   */
  function matchesCombo(e: KeyboardEvent, combo: string): boolean {
    const parsed = parseCombo(combo);
    const eventKey = e.key.toLowerCase();

    if (parsed.ctrl !== (e.ctrlKey || e.metaKey)) return false;
    if (parsed.shift !== e.shiftKey) return false;
    if (parsed.alt !== e.altKey) return false;
    if (parsed.meta !== e.metaKey) return false;
    if (parsed.key !== eventKey) return false;

    return true;
  }

  /**
   * Main handler — call from @keydown.
   * Returns true if a shortcut was handled.
   */
  function handleKeydown(e: KeyboardEvent): boolean {
    if (!isEnabled()) return false;

    // Check built-in shortcuts first
    const registered = shortcuts.value;
    for (const shortcut of registered) {
      if (shortcut.enabled === false) continue;
      if (matchesCombo(e, shortcut.combo)) {
        e.preventDefault();
        shortcut.handler(e);
        return true;
      }
    }

    // Then check custom (runtime-registered) shortcuts
    for (const shortcut of customShortcuts) {
      if (shortcut.enabled === false) continue;
      if (matchesCombo(e, shortcut.combo)) {
        e.preventDefault();
        shortcut.handler(e);
        return true;
      }
    }

    return false;
  }

  /**
   * Register a custom shortcut at runtime.
   */
  const customShortcuts: KeyboardShortcutDef[] = [];

  function register(def: KeyboardShortcutDef): () => void {
    customShortcuts.push(def);
    // Return unregister function
    return () => {
      const idx = customShortcuts.indexOf(def);
      if (idx >= 0) customShortcuts.splice(idx, 1);
    };
  }

  /**
   * Get nudge delta based on event (1px default, 10px with shift).
   */
  function getNudgeDelta(e: KeyboardEvent): { dx: number; dy: number } {
    const step = e.shiftKey ? 10 : 1;
    switch (e.key) {
      case "ArrowUp":
        return { dx: 0, dy: -step };
      case "ArrowDown":
        return { dx: 0, dy: step };
      case "ArrowLeft":
        return { dx: -step, dy: 0 };
      case "ArrowRight":
        return { dx: step, dy: 0 };
      default:
        return { dx: 0, dy: 0 };
    }
  }

  /**
   * 方向键微调：matchesCombo 精确比对修饰键，1px 与 Shift+10px 必须各注册一档。
   */
  function nudgeShortcuts(): KeyboardShortcutDef[] {
    const directions = [
      { key: "nudge-up", combo: "arrowup", description: t("flowChart.nudgeUp") },
      { key: "nudge-down", combo: "arrowdown", description: t("flowChart.nudgeDown") },
      { key: "nudge-left", combo: "arrowleft", description: t("flowChart.nudgeLeft") },
      { key: "nudge-right", combo: "arrowright", description: t("flowChart.nudgeRight") },
    ];
    const handler = (e: KeyboardEvent) => {
      const { dx, dy } = getNudgeDelta(e);
      cb.onNudge?.(dx, dy);
    };
    return directions.flatMap((dir) =>
      [false, true].map((shift) => ({
        key: shift ? `${dir.key}-fast` : dir.key,
        combo: shift ? `shift+${dir.combo}` : dir.combo,
        description: dir.description,
        handler,
        enabled: isEnabled(),
      })),
    );
  }

  return {
    shortcuts,
    handleKeydown,
    matchesCombo,
    parseCombo,
    register,
    getNudgeDelta,
  };
}
