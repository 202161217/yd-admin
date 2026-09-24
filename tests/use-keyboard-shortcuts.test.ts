/**
 * use-keyboard-shortcuts 测试 — 组合键解析、匹配、内置快捷键、自定义注册与 nudge。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { useKeyboardShortcuts } from "../src/components/data-display/flow-chart/use-keyboard-shortcuts";

function keyEvent(overrides: Partial<KeyboardEvent> = {}): KeyboardEvent {
  return {
    key: "",
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    preventDefault: vi.fn(),
    ...overrides,
  } as unknown as KeyboardEvent;
}

function makeCallbacks() {
  return {
    onSelectAll: vi.fn(),
    onDuplicate: vi.fn(),
    onNudge: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onCopy: vi.fn(),
    onCut: vi.fn(),
    onPaste: vi.fn(),
    onDelete: vi.fn(),
    onEscape: vi.fn(),
    onSave: vi.fn(),
  };
}

describe("useKeyboardShortcuts", () => {
  test("parseCombo parses modifiers and caches results", () => {
    const api = useKeyboardShortcuts();
    expect(api.parseCombo("ctrl+shift+a")).toEqual({
      ctrl: true,
      shift: true,
      alt: false,
      meta: false,
      key: "a",
    });
    expect(api.parseCombo("cmd+delete")).toEqual({
      ctrl: false,
      shift: false,
      alt: false,
      meta: true,
      key: "delete",
    });
    expect(api.parseCombo("ctrl+alt+x")).toEqual({
      ctrl: true,
      shift: false,
      alt: true,
      meta: false,
      key: "x",
    });
    expect(api.parseCombo("ctrl+shift+a")).toEqual(api.parseCombo("ctrl+shift+a"));
  });

  test("matchesCombo validates all modifiers and key", () => {
    const api = useKeyboardShortcuts();
    expect(api.matchesCombo(keyEvent({ key: "z", ctrlKey: true }), "ctrl+z")).toBe(true);
    expect(api.matchesCombo(keyEvent({ key: "z", ctrlKey: true, shiftKey: true }), "ctrl+z")).toBe(
      false,
    );
    expect(api.matchesCombo(keyEvent({ key: "a", ctrlKey: true }), "cmd+a")).toBe(false);
    expect(api.matchesCombo(keyEvent({ key: "z" }), "ctrl+z")).toBe(false);
    expect(api.matchesCombo(keyEvent({ key: "z", metaKey: true }), "ctrl+z")).toBe(false);
  });

  test("handleKeydown is a no-op when disabled", () => {
    const cbs = makeCallbacks();
    const api = useKeyboardShortcuts({ enabled: false, callbacks: cbs });
    const e = keyEvent({ key: "z", ctrlKey: true });
    expect(api.handleKeydown(e)).toBe(false);
    expect((e as any).preventDefault).not.toHaveBeenCalled();
    expect(cbs.onUndo).not.toHaveBeenCalled();
  });

  test("built-in shortcuts trigger their callbacks", () => {
    const cbs = makeCallbacks();
    const api = useKeyboardShortcuts({ callbacks: cbs });

    expect(api.handleKeydown(keyEvent({ key: "z", ctrlKey: true }))).toBe(true);
    expect(cbs.onUndo).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "y", ctrlKey: true }))).toBe(true);
    expect(cbs.onRedo).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "a", ctrlKey: true }))).toBe(true);
    expect(cbs.onSelectAll).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "d", ctrlKey: true }))).toBe(true);
    expect(cbs.onDuplicate).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "c", ctrlKey: true }))).toBe(true);
    expect(cbs.onCopy).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "x", ctrlKey: true }))).toBe(true);
    expect(cbs.onCut).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "v", ctrlKey: true }))).toBe(true);
    expect(cbs.onPaste).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "s", ctrlKey: true }))).toBe(true);
    expect(cbs.onSave).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "Delete" }))).toBe(true);
    expect(cbs.onDelete).toHaveBeenCalledTimes(1);

    expect(api.handleKeydown(keyEvent({ key: "Backspace" }))).toBe(true);
    expect(cbs.onDelete).toHaveBeenCalledTimes(2);

    expect(api.handleKeydown(keyEvent({ key: "Escape" }))).toBe(true);
    expect(cbs.onEscape).toHaveBeenCalledTimes(1);
  });

  test("arrow keys nudge via handleKeydown and shift step via getNudgeDelta", () => {
    const cbs = makeCallbacks();
    const api = useKeyboardShortcuts({ callbacks: cbs });

    api.handleKeydown(keyEvent({ key: "ArrowUp" }));
    expect(cbs.onNudge).toHaveBeenLastCalledWith(0, -1);

    api.handleKeydown(keyEvent({ key: "ArrowDown" }));
    expect(cbs.onNudge).toHaveBeenLastCalledWith(0, 1);

    api.handleKeydown(keyEvent({ key: "ArrowLeft" }));
    expect(cbs.onNudge).toHaveBeenLastCalledWith(-1, 0);

    api.handleKeydown(keyEvent({ key: "ArrowRight" }));
    expect(cbs.onNudge).toHaveBeenLastCalledWith(1, 0);

    expect(api.getNudgeDelta(keyEvent({ key: "ArrowUp", shiftKey: true }))).toEqual({
      dx: 0,
      dy: -10,
    });
    expect(api.getNudgeDelta(keyEvent({ key: "ArrowDown", shiftKey: true }))).toEqual({
      dx: 0,
      dy: 10,
    });
    expect(api.getNudgeDelta(keyEvent({ key: "ArrowLeft", shiftKey: true }))).toEqual({
      dx: -10,
      dy: 0,
    });
    expect(api.getNudgeDelta(keyEvent({ key: "ArrowRight", shiftKey: true }))).toEqual({
      dx: 10,
      dy: 0,
    });
    expect(api.getNudgeDelta(keyEvent({ key: "Home" }))).toEqual({ dx: 0, dy: 0 });
  });

  test("unmatched keys return false without preventDefault", () => {
    const cbs = makeCallbacks();
    const api = useKeyboardShortcuts({ callbacks: cbs });
    const e = keyEvent({ key: "p", ctrlKey: true });
    expect(api.handleKeydown(e)).toBe(false);
    expect((e as any).preventDefault).not.toHaveBeenCalled();
    expect(cbs.onPaste).not.toHaveBeenCalled();
  });

  test("register/unregister custom shortcuts", () => {
    const cbs = makeCallbacks();
    const api = useKeyboardShortcuts({ callbacks: cbs });
    const handler = vi.fn();

    const unregister = api.register({
      key: "custom",
      combo: "ctrl+f",
      description: "custom",
      handler,
    });
    expect(api.handleKeydown(keyEvent({ key: "f", ctrlKey: true }))).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);

    unregister();
    expect(api.handleKeydown(keyEvent({ key: "f", ctrlKey: true }))).toBe(false);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  test("disabled custom shortcuts are skipped", () => {
    const api = useKeyboardShortcuts();
    const handler = vi.fn();
    api.register({ key: "off", combo: "ctrl+g", description: "off", handler, enabled: false });
    expect(api.handleKeydown(keyEvent({ key: "g", ctrlKey: true }))).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });
});
