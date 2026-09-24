/**
 * useMarkdownEditor 测试 — 历史栈/撤销重做、文本插入、包裹、查找替换与快捷键。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref, nextTick } from "vue";
import {
  useMarkdownEditor,
  type MarkdownEditorAPI,
} from "../src/components/base/markdown/use-markdown-editor";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function setupEditor(initial = "") {
  const value = ref(initial);
  const textarea = document.createElement("textarea");
  // happy-dom 未实现 textarea 的 selectionStart/End（恒为 0），
  // 用可写数据属性模拟选区以便验证光标逻辑
  Object.defineProperty(textarea, "selectionStart", {
    value: 0,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(textarea, "selectionEnd", { value: 0, writable: true, configurable: true });
  const textareaRef = ref<HTMLTextAreaElement | null>(textarea);
  const api: MarkdownEditorAPI = useMarkdownEditor({
    value,
    onUpdate: (v) => {
      value.value = v;
    },
    textareaRef,
  });
  return { api, value, textarea };
}

async function waitHistory() {
  await wait(310);
}

function keyEvent(key: string, mods: Partial<KeyboardEvent> = {}) {
  return new KeyboardEvent("keydown", { key, cancelable: true, ...mods });
}

describe("useMarkdownEditor — history & undo/redo", () => {
  test("getValue and setValue round-trip", () => {
    const { api, value } = setupEditor("hello");
    expect(api.getValue()).toBe("hello");
    api.setValue("world");
    expect(value.value).toBe("world");
    expect(api.getValue()).toBe("world");
  });

  test("undo/redo walks the history", async () => {
    const { api, value } = setupEditor("a");
    await waitHistory();
    api.setValue("ab");
    await nextTick();
    await waitHistory();
    api.setValue("abc");
    await nextTick();
    expect(value.value).toBe("abc");
    expect(api.canUndo.value).toBe(true);
    expect(api.canRedo.value).toBe(false);

    api.undo();
    await nextTick();
    expect(value.value).toBe("ab");
    expect(api.canRedo.value).toBe(true);

    api.undo();
    await nextTick();
    expect(value.value).toBe("a");
    expect(api.canUndo.value).toBe(false);

    api.redo();
    await nextTick();
    expect(value.value).toBe("ab");
  });

  test("rapid changes within 300ms batch into one history entry", async () => {
    const { api, value } = setupEditor("a");
    await waitHistory();
    api.setValue("ab");
    await nextTick();
    api.setValue("abc");
    await nextTick();
    await waitHistory();
    api.undo();
    await nextTick();
    expect(value.value).toBe("a");
  });
});

describe("useMarkdownEditor — insertion", () => {
  test("insertText inserts at cursor and restores cursor", async () => {
    const { api, value, textarea } = setupEditor("hello");
    textarea.selectionStart = 5;
    textarea.selectionEnd = 5;
    api.insertText(" world");
    expect(value.value).toBe("hello world");
    await nextTick();
    expect(textarea.selectionStart).toBe(11);
    expect(textarea.selectionEnd).toBe(11);
  });

  test("insertText replaces selected range", async () => {
    const { api, value, textarea } = setupEditor("hello world");
    textarea.selectionStart = 6;
    textarea.selectionEnd = 11;
    api.insertText("there");
    expect(value.value).toBe("hello there");
  });

  test("insertText ignores invalid selection bounds", () => {
    const { api, value, textarea } = setupEditor("hi");
    textarea.selectionStart = 99;
    textarea.selectionEnd = 100;
    api.insertText("!");
    expect(value.value).toBe("hi");
  });

  test("wrapSelection wraps selected text", async () => {
    const { api, value, textarea } = setupEditor("hello world");
    textarea.selectionStart = 6;
    textarea.selectionEnd = 11;
    api.wrapSelection("**", "**");
    expect(value.value).toBe("hello **world**");
    await nextTick();
    expect(textarea.selectionStart).toBe(8);
    expect(textarea.selectionEnd).toBe(13);
  });

  test("wrapSelection inserts placeholder when nothing selected", async () => {
    const { api, value, textarea } = setupEditor("hello");
    textarea.selectionStart = 5;
    textarea.selectionEnd = 5;
    api.wrapSelection("[", "](url)");
    expect(value.value).toBe("hello[text](url)");
    await nextTick();
    expect(textarea.selectionStart).toBe(6);
    expect(textarea.selectionEnd).toBe(10);
  });
});

describe("useMarkdownEditor — find & replace", () => {
  test("findAll counts occurrences", () => {
    const { api } = setupEditor("foo bar foo baz");
    expect(api.findAll("foo").count).toBe(2);
    expect(api.findAll("").count).toBe(0);
  });

  test("findNext searches forward and wraps around", () => {
    const { api } = setupEditor("foo bar foo baz");
    expect(api.findNext("foo", 0)).toEqual({ pos: 0, end: 3 });
    expect(api.findNext("foo", 1)).toEqual({ pos: 8, end: 11 });
    expect(api.findNext("baz", 0)).toEqual({ pos: 12, end: 15 });
    expect(api.findNext("", 0)).toBeNull();
  });

  test("findPrev searches backward and wraps around", () => {
    const { api } = setupEditor("foo bar foo baz");
    expect(api.findPrev("foo", 5)).toEqual({ pos: 0, end: 3 });
    expect(api.findPrev("foo", 0)).toEqual({ pos: 8, end: 11 });
  });

  test("replaceOne replaces range and returns new cursor", () => {
    const { api, value } = setupEditor("abc");
    const pos = api.replaceOne("b", "X", 1, 2);
    expect(value.value).toBe("aXc");
    expect(pos).toBe(2);
  });

  test("replaceAll replaces all occurrences", () => {
    const { api, value } = setupEditor("a b a c");
    api.replaceAll("a", "x");
    expect(value.value).toBe("x b x c");
  });
});

describe("useMarkdownEditor — keyboard shortcuts", () => {
  test("Ctrl+Z undoes", async () => {
    const { api, value } = setupEditor("a");
    await waitHistory();
    api.setValue("ab");
    await waitHistory();
    const ev = keyEvent("z", { ctrlKey: true });
    api.handleKeydown(ev);
    expect(ev.defaultPrevented).toBe(true);
    await nextTick();
    expect(value.value).toBe("a");
  });

  test("Ctrl+Shift+Z and Ctrl+Y redo", async () => {
    const { api, value } = setupEditor("a");
    await waitHistory();
    api.setValue("ab");
    await waitHistory();
    api.undo();
    await nextTick();
    api.handleKeydown(keyEvent("z", { ctrlKey: true, shiftKey: true }));
    await nextTick();
    expect(value.value).toBe("ab");

    api.undo();
    await nextTick();
    api.handleKeydown(keyEvent("y", { ctrlKey: true }));
    await nextTick();
    expect(value.value).toBe("ab");
  });

  test("Ctrl+B wraps bold", async () => {
    const { api, value, textarea } = setupEditor("word");
    textarea.selectionStart = 0;
    textarea.selectionEnd = 4;
    api.handleKeydown(keyEvent("b", { ctrlKey: true }));
    expect(value.value).toBe("**word**");
  });

  test("Ctrl+I wraps italic", async () => {
    const { api, value, textarea } = setupEditor("word");
    textarea.selectionStart = 0;
    textarea.selectionEnd = 4;
    api.handleKeydown(keyEvent("i", { ctrlKey: true }));
    expect(value.value).toBe("*word*");
  });

  test("Ctrl+K wraps link", async () => {
    const { api, value, textarea } = setupEditor("word");
    textarea.selectionStart = 0;
    textarea.selectionEnd = 4;
    api.handleKeydown(keyEvent("k", { ctrlKey: true }));
    expect(value.value).toBe("[word](url)");
  });

  test("Ctrl+Shift+K wraps code, Ctrl+Shift+X strikethrough", async () => {
    const { api, value, textarea } = setupEditor("word");
    textarea.selectionStart = 0;
    textarea.selectionEnd = 4;
    api.handleKeydown(keyEvent("K", { ctrlKey: true, shiftKey: true }));
    expect(value.value).toBe("`word`");
    textarea.selectionStart = 1;
    textarea.selectionEnd = 5;
    api.handleKeydown(keyEvent("X", { ctrlKey: true, shiftKey: true }));
    expect(value.value).toBe("`~~word~~`");
  });

  test("Tab inserts two spaces", () => {
    const { api, value, textarea } = setupEditor("ab");
    textarea.selectionStart = 1;
    textarea.selectionEnd = 1;
    const ev = keyEvent("Tab");
    api.handleKeydown(ev);
    expect(ev.defaultPrevented).toBe(true);
    expect(value.value).toBe("a  b");
  });

  test("unhandled keys are not prevented", () => {
    const { api } = setupEditor("a");
    const ev = keyEvent("a");
    api.handleKeydown(ev);
    expect(ev.defaultPrevented).toBe(false);
  });
});
