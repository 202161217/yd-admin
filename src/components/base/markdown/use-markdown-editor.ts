import { computed, ref, watch, nextTick, onUnmounted, type Ref } from "vue";

export interface FindResult {
  count: number;
  index: number;
}

export interface FindPosition {
  pos: number;
  end: number;
}

export interface MarkdownEditorAPI {
  /** 插入文本到光标位置 */
  insertText: (text: string) => void;
  /** 包裹选中文本 */
  wrapSelection: (before: string, after: string) => void;
  /** 撤销 */
  undo: () => void;
  /** 重做 */
  redo: () => void;
  /** 是否可以撤销 */
  canUndo: Ref<boolean>;
  /** 是否可以重做 */
  canRedo: Ref<boolean>;
  /** 获取当前文本 */
  getValue: () => string;
  /** 设置文本 */
  setValue: (value: string) => void;
  /** 查找所有匹配 */
  findAll: (query: string) => FindResult;
  /** 查找下一个匹配 */
  findNext: (query: string, currentPos: number) => FindPosition | null;
  /** 查找上一个匹配 */
  findPrev: (query: string, currentPos: number) => FindPosition | null;
  /** 替换当前匹配 */
  replaceOne: (query: string, replacement: string, pos: number, end: number) => number;
  /** 替换所有匹配 */
  replaceAll: (query: string, replacement: string) => void;
  /** 处理键盘事件 */
  handleKeydown: (e: KeyboardEvent) => void;
}

export interface UseMarkdownEditorOptions {
  /** 文本值 */
  value: Ref<string>;
  /** 值更新回调 */
  onUpdate: (value: string) => void;
  /** textarea 引用 */
  textareaRef: Ref<HTMLTextAreaElement | null>;
  /** 最大历史记录数 */
  maxHistory?: number;
}

const DEFAULT_MAX_HISTORY = 100;

export function useMarkdownEditor(options: UseMarkdownEditorOptions) {
  const { value, onUpdate, textareaRef, maxHistory = DEFAULT_MAX_HISTORY } = options;

  // History management - using array with index for O(1) access
  const history = ref<string[]>([]);
  const historyIndex = ref(-1);
  let isUndoRedo = false;
  // Batch update flag to avoid multiple history entries for rapid changes
  let lastPushTime = 0;
  const BATCH_DELAY = 300;

  const canUndo = computed(() => historyIndex.value > 0);
  const canRedo = computed(() => historyIndex.value < history.value.length - 1);

  function pushHistory(val: string) {
    if (isUndoRedo) return;

    const now = Date.now();

    // Batch rapid changes into a single history entry
    // If less than 300ms since last push, replace current entry instead of adding new one
    if (now - lastPushTime < BATCH_DELAY && historyIndex.value >= 0) {
      // Replace current entry with latest value
      history.value[historyIndex.value] = val;
      lastPushTime = now;
      return;
    }

    // Remove future history if we're not at the end
    if (historyIndex.value < history.value.length - 1) {
      history.value.splice(historyIndex.value + 1);
    }

    // Add new state
    history.value.push(val);

    // Limit history size - remove oldest entries
    if (history.value.length > maxHistory) {
      const excess = history.value.length - maxHistory;
      history.value.splice(0, excess);
      historyIndex.value = history.value.length - 1;
    } else {
      historyIndex.value++;
    }

    lastPushTime = now;
  }

  function flushHistory() {
    // No-op - history is now immediately available
  }

  function undo() {
    if (!canUndo.value) return;
    isUndoRedo = true;
    historyIndex.value--;
    const prev = history.value[historyIndex.value] ?? "";
    onUpdate(prev);
    void nextTick(() => {
      isUndoRedo = false;
    });
  }

  function redo() {
    if (!canRedo.value) return;
    isUndoRedo = true;
    historyIndex.value++;
    const nextVal = history.value[historyIndex.value] ?? "";
    onUpdate(nextVal);
    void nextTick(() => {
      isUndoRedo = false;
    });
  }

  // Initialize history with current value
  watch(
    () => value.value,
    (val) => {
      if (!isUndoRedo) {
        pushHistory(val);
      }
    },
    { immediate: true },
  );

  // Text insertion helpers with optimized cursor management
  function insertText(text: string) {
    const textarea = textareaRef.value;
    if (!textarea) return;

    const { selectionStart: start, selectionEnd: end } = textarea;
    const current = value.value;

    // Handle edge cases
    if (start < 0 || end < 0 || start > current.length || end > current.length) {
      return;
    }

    const newValue = current.substring(0, start) + text + current.substring(end);
    onUpdate(newValue);

    // Restore cursor position after Vue updates the DOM
    const newCursorPos = start + text.length;
    void nextTick(() => {
      textarea.selectionStart = newCursorPos;
      textarea.selectionEnd = newCursorPos;
      textarea.focus();
    });
  }

  function wrapSelection(before: string, after: string) {
    const textarea = textareaRef.value;
    if (!textarea) return;

    const { selectionStart: start, selectionEnd: end } = textarea;
    const current = value.value;

    // Handle edge cases
    if (start < 0 || end < 0 || start > current.length || end > current.length) {
      return;
    }

    const selectedText = current.substring(start, end);

    // If no text selected, insert placeholder
    const textToWrap = selectedText || "text";
    const newValue =
      current.substring(0, start) + before + textToWrap + after + current.substring(end);

    onUpdate(newValue);

    // Select the wrapped text
    void nextTick(() => {
      if (selectedText) {
        textarea.selectionStart = start + before.length;
        textarea.selectionEnd = start + before.length + selectedText.length;
      } else {
        textarea.selectionStart = start + before.length;
        textarea.selectionEnd = start + before.length + textToWrap.length;
      }
      textarea.focus();
    });
  }

  function getValue() {
    return value.value;
  }

  function setValue(val: string) {
    onUpdate(val);
  }

  // Find & Replace
  function findAll(query: string): FindResult {
    if (!query) return { count: 0, index: -1 };
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const matches = value.value.match(regex);
    return { count: matches?.length ?? 0, index: -1 };
  }

  function findNext(query: string, currentPos: number): FindPosition | null {
    if (!query) return null;
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const text = value.value;
    // Search from current position
    regex.lastIndex = currentPos;
    const match = regex.exec(text);
    if (match) return { pos: match.index, end: match.index + match[0].length };
    // Wrap around
    regex.lastIndex = 0;
    const wrapMatch = regex.exec(text);
    if (wrapMatch) return { pos: wrapMatch.index, end: wrapMatch.index + wrapMatch[0].length };
    return null;
  }

  function findPrev(query: string, currentPos: number): FindPosition | null {
    if (!query) return null;
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    const text = value.value;
    let lastMatch: FindPosition | null = null;
    let match: RegExpExecArray | null;
    // eslint-disable-next-line no-cond-assign
    while ((match = regex.exec(text)) !== null) {
      if (match.index >= currentPos) break;
      lastMatch = { pos: match.index, end: match.index + match[0].length };
      if (regex.lastIndex === match.index) regex.lastIndex++;
    }
    if (!lastMatch) {
      // Wrap to end
      // eslint-disable-next-line no-cond-assign
      while ((match = regex.exec(text)) !== null) {
        lastMatch = { pos: match.index, end: match.index + match[0].length };
        if (regex.lastIndex === match.index) regex.lastIndex++;
      }
    }
    return lastMatch;
  }

  function replaceOne(query: string, replacement: string, pos: number, end: number): number {
    if (!query) return pos;
    const current = value.value;
    const newValue = current.substring(0, pos) + replacement + current.substring(end);
    onUpdate(newValue);
    return pos + replacement.length;
  }

  function replaceAll(query: string, replacement: string): void {
    if (!query) return;
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    // ⚠️ 必须用函数形式：字符串实参里的 `$&` / `$1` / `` $` `` / `$$` 是**替换模式**，
    // 不是字面量。用户把「替换为」填成 `$&` 时，字符串形式会让文本**一字不变**
    //（`$&` 展开成匹配到的原文）；填 `$&$&` 会把每个匹配写成两份。
    // 函数返回值不参与模式解析，用户输入按字面量落盘。
    const newValue = value.value.replace(regex, () => replacement);
    onUpdate(newValue);
  }

  // Keyboard shortcuts - optimized with early returns
  function handleKeydown(e: KeyboardEvent) {
    const isMod = e.ctrlKey || e.metaKey;

    // Ctrl/Cmd + Z = Undo
    if (isMod && e.key === "z" && !e.shiftKey) {
      e.preventDefault();
      undo();
      return;
    }

    // Ctrl/Cmd + Shift+Z or Ctrl+Y = Redo
    if ((isMod && e.key === "z" && e.shiftKey) || (isMod && e.key === "y")) {
      e.preventDefault();
      redo();
      return;
    }

    // Ctrl/Cmd + B = Bold
    if (isMod && e.key === "b") {
      e.preventDefault();
      wrapSelection("**", "**");
      return;
    }

    // Ctrl/Cmd + I = Italic
    if (isMod && e.key === "i") {
      e.preventDefault();
      wrapSelection("*", "*");
      return;
    }

    // Ctrl/Cmd + K = Link
    if (isMod && e.key === "k") {
      e.preventDefault();
      wrapSelection("[", "](url)");
      return;
    }

    // Ctrl/Cmd + Shift + K = Code
    if (isMod && e.shiftKey && e.key === "K") {
      e.preventDefault();
      wrapSelection("`", "`");
      return;
    }

    // Ctrl/Cmd + Shift + X = Strikethrough
    if (isMod && e.shiftKey && e.key === "X") {
      e.preventDefault();
      wrapSelection("~~", "~~");
      return;
    }

    // Tab = insert 2 spaces
    if (e.key === "Tab") {
      e.preventDefault();
      insertText("  ");
      return;
    }
  }

  onUnmounted(() => {
    flushHistory();
  });

  const api: MarkdownEditorAPI = {
    insertText,
    wrapSelection,
    undo,
    redo,
    canUndo,
    canRedo,
    getValue,
    setValue,
    findAll,
    findNext,
    findPrev,
    replaceOne,
    replaceAll,
    handleKeydown,
  };

  return api;
}
