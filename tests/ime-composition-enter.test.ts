/**
 * 输入法组合态（IME composition）下的 Enter —— 第十批。
 *
 * 中文/日文/韩文输入法在**候选词未上屏**时按 Enter 是「确认选词」，不是「提交」。
 * 浏览器此时派发的 keydown 依然带 `key === "Enter"`（标准行为），所以只判
 * `e.key === "Enter"` 的处理器会把选词动作误当成提交：
 *
 * ```
 * 用户输入 zhongwen → 候选框浮现 → 按 Enter 选「中文」
 *                          ↓
 *              组件：收到 Enter → 提交当前值 "zhongwen" → 关闭编辑框
 * ```
 *
 * 用户看到的是「我还在选词，编辑框突然没了，单元格里躺着一串拼音」。
 *
 * 判定用两个信号：`e.isComposing`（标准）与 `e.keyCode === 229`（个别旧版
 * IME / Safari 在组合期间不置 `isComposing`）。本库已在 select / cascader /
 * mention / tree-select / time-picker / auto-complete / input-tag / prompt-input
 * 中这样做，但**文本输入型**的四个站点此前遗漏。
 *
 * ## 本轮修复的四个站点（全部是真实的文本输入）
 *
 * | 站点                              | 输入元素                        | 误触发的后果                          |
 * | --------------------------------- | ------------------------------- | ------------------------------------- |
 * | `table-body.vue` 单元格编辑       | `<input>` / `<textarea>`        | **提交半截拼音并关闭编辑框**          |
 * | `flow-chart/use-inline-edit.ts`   | `.yd-flow-chart__inline-input`  | **节点/连线名被改成半截拼音并退编辑** |
 * | `flow-chart/flow-toolbar.vue`     | `.toolbar-search-input`         | 跳到下一个匹配，候选词被吞            |
 *
 * ## 核查后判定**不适用**的站点（记录在案，避免重复审）
 *
 * - `audio-message` / `transfer` / `tree` / `calendar` / `date-picker`：
 *   Enter 是 `role=option` / `role=treeitem` / `role=button` 上的键盘激活，
 *   这些元素不接收文本输入，不存在组合态。
 * - `use-table-keyboard` / `use-table-context-menu` / `use-menu-interactive` /
 *   `use-chat-keymap`：同上，都是容器级键盘导航，不是输入框。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import FlowToolbar from "../src/components/data-display/flow-chart/components/flow-toolbar.vue";
import { useInlineEdit } from "../src/components/data-display/flow-chart/use-inline-edit";
import YdInputTag from "../src/components/base/input-tag/input-tag.vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";
import type { FlowNode, FlowConnection } from "../src/components/data-display/flow-chart/types";

/** 构造一个 keydown 事件；`composing` 走标准 `isComposing` */
function keydown(key: string, composing = false, keyCode?: number): KeyboardEvent {
  const ev = new KeyboardEvent("keydown", {
    key,
    isComposing: composing,
    bubbles: true,
    cancelable: true,
  });
  if (keyCode !== undefined) {
    Object.defineProperty(ev, "keyCode", { value: keyCode, configurable: true });
  }
  return ev;
}

let wrapper: VueWrapper | null = null;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
  localStorage.clear();
});

// ────────────────────────────────────────────────────────────────────────
// 1. 表格单元格编辑
// ────────────────────────────────────────────────────────────────────────
describe("YdTable 单元格编辑 — 组合态 Enter 不得提交", () => {
  async function mountTableAndEdit() {
    wrapper = mount(YdTable, {
      props: {
        data: [{ id: 1, name: "alice" }],
        columns: [{ key: "name", title: "Name", editor: "input" }],
        rowKey: "id",
        editConfig: { trigger: "click" },
      },
      attachTo: document.body,
    });
    await nextTick();
    const td = wrapper.findAll("tbody tr")[0]!.findAll("td")[0]!;
    await td.trigger("click");
    await nextTick();
    const input = wrapper.find(".yd-table__editor-input");
    expect(input.exists()).toBe(true);
    return input;
  }

  test("isComposing 的 Enter 不提交、编辑器保持打开", async () => {
    const input = await mountTableAndEdit();
    await input.setValue("zhongwen");

    await input.trigger("keydown", { key: "Enter", isComposing: true });
    await nextTick();

    // 编辑器仍在
    expect(wrapper!.find(".yd-table__editor-input").exists()).toBe(true);
    // 没有回写
    expect(wrapper!.emitted("update:data")).toBeUndefined();
    expect(wrapper!.emitted("edit-end") ?? []).toHaveLength(0);
  });

  test("keyCode 229 的 Enter 同样不提交（旧版 IME 兜底）", async () => {
    const input = await mountTableAndEdit();
    await input.setValue("zhongwen");

    input.element.dispatchEvent(keydown("Enter", false, 229));
    await nextTick();

    expect(wrapper!.find(".yd-table__editor-input").exists()).toBe(true);
    expect(wrapper!.emitted("edit-end") ?? []).toHaveLength(0);
  });

  test("正对照：普通 Enter 仍然提交并关闭编辑器", async () => {
    const input = await mountTableAndEdit();
    await input.setValue("bob");

    await input.trigger("keydown", { key: "Enter" });
    await nextTick();

    expect(wrapper!.find(".yd-table__editor-input").exists()).toBe(false);
    expect(wrapper!.emitted("edit-end") ?? []).toHaveLength(1);
  });

  test("正对照：组合态 Escape 也不应被当成取消（除非已结束组合）", async () => {
    const input = await mountTableAndEdit();
    await input.setValue("zhongwen");

    await input.trigger("keydown", { key: "Escape", isComposing: true });
    await nextTick();
    // 组合期间的 Escape 是「取消候选词」，不应关掉编辑器
    expect(wrapper!.find(".yd-table__editor-input").exists()).toBe(true);
  });
});

// ────────────────────────────────────────────────────────────────────────
// 2. flow-chart 内联编辑
// ────────────────────────────────────────────────────────────────────────
describe("flow-chart 内联编辑 — 组合态 Enter 不得确认", () => {
  function makeInlineEdit() {
    const nodes = ref<FlowNode[]>([{ id: "n1", label: "原名", type: "rect" as const, x: 0, y: 0 }]);
    const connections = ref<FlowConnection[]>([]);
    const confirmed: Array<[string, string, string]> = [];
    const api = useInlineEdit(nodes, connections, {
      onConfirm: (type, id, value) => {
        confirmed.push([type, id, value]);
      },
    });
    return { api, confirmed, nodes };
  }

  test("isComposing 的 Enter 不确认、编辑态保持", async () => {
    const { api, confirmed, nodes } = makeInlineEdit();
    api.startEditNode(nodes.value[0]!);
    await nextTick();
    expect(api.editState.value.active).toBe(true);
    api.editState.value.value = "mingzi";

    api.handleKeydown(keydown("Enter", true));
    await nextTick();

    expect(confirmed).toHaveLength(0);
    expect(api.editState.value.active).toBe(true);
  });

  test("keyCode 229 兜底同样生效", async () => {
    const { api, confirmed, nodes } = makeInlineEdit();
    api.startEditNode(nodes.value[0]!);
    await nextTick();
    api.editState.value.value = "mingzi";

    api.handleKeydown(keydown("Enter", false, 229));
    await nextTick();

    expect(confirmed).toHaveLength(0);
    expect(api.editState.value.active).toBe(true);
  });

  test("正对照：普通 Enter 仍确认并退出编辑态", async () => {
    const { api, confirmed, nodes } = makeInlineEdit();
    api.startEditNode(nodes.value[0]!);
    await nextTick();
    api.editState.value.value = "新名字";

    api.handleKeydown(keydown("Enter"));
    await nextTick();

    expect(confirmed).toHaveLength(1);
    expect(confirmed[0]).toEqual(["node", "n1", "新名字"]);
    expect(api.editState.value.active).toBe(false);
  });

  test("正对照：组合态 Escape 不退出编辑（改由 IME 消费）", async () => {
    const { api, nodes } = makeInlineEdit();
    api.startEditNode(nodes.value[0]!);
    await nextTick();

    api.handleKeydown(keydown("Escape", true));
    await nextTick();

    expect(api.editState.value.active).toBe(true);
  });
});

// ────────────────────────────────────────────────────────────────────────
// 3. flow-chart 工具栏搜索框
// ────────────────────────────────────────────────────────────────────────
describe("flow-toolbar 搜索框 — 组合态 Enter 不得跳转", () => {
  async function mountAndExpandSearch() {
    wrapper = mount(FlowToolbar, { attachTo: document.body });
    await nextTick();
    // 搜索框由工具栏按钮展开（isSearchExpanded 是内部 ref）
    const toggle = wrapper.find(".yd-flow-chart__toolbar-search button");
    expect(toggle.exists()).toBe(true);
    await toggle.trigger("click");
    await nextTick();
    const input = wrapper.find(".yd-flow-chart__toolbar-search-input");
    expect(input.exists()).toBe(true);
    return input;
  }

  test("isComposing 的 Enter 不派发 search-next / search-prev", async () => {
    const input = await mountAndExpandSearch();
    await input.trigger("keydown", { key: "Enter", isComposing: true });
    await nextTick();

    expect(wrapper!.emitted("search-next")).toBeUndefined();
    expect(wrapper!.emitted("search-prev")).toBeUndefined();
  });

  test("正对照：普通 Enter 派发 search-next，Shift+Enter 派发 search-prev", async () => {
    const input = await mountAndExpandSearch();

    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper!.emitted("search-next") ?? []).toHaveLength(1);

    await input.trigger("keydown", { key: "Enter", shiftKey: true });
    await nextTick();
    expect(wrapper!.emitted("search-prev") ?? []).toHaveLength(1);
  });
});

// ────────────────────────────────────────────────────────────────────────
// 4. input-tag —— 本地 ref 之外的兜底
// ────────────────────────────────────────────────────────────────────────
describe("YdInputTag — 组合态 Enter 不得成标签", () => {
  test("keyCode 229（无 compositionstart）也不提交", async () => {
    wrapper = mount(YdInputTag, {
      props: { modelValue: [] },
      attachTo: document.body,
    });
    await nextTick();
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("zhongwen");

    input.element.dispatchEvent(keydown("Enter", false, 229));
    await nextTick();

    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("isComposing 的 Enter 不提交", async () => {
    wrapper = mount(YdInputTag, {
      props: { modelValue: [] },
      attachTo: document.body,
    });
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("zhongwen");

    await input.trigger("keydown", { key: "Enter", isComposing: true });
    await nextTick();

    expect(wrapper.emitted("update:modelValue")).toBeUndefined();
  });

  test("正对照：普通 Enter 仍提交成标签", async () => {
    wrapper = mount(YdInputTag, {
      props: { modelValue: [] },
      attachTo: document.body,
    });
    await nextTick();
    const input = wrapper.find("input");
    await input.setValue("vue");

    await input.trigger("keydown", { key: "Enter" });
    await nextTick();

    expect(wrapper.emitted("update:modelValue") ?? []).toHaveLength(1);
  });
});

// ────────────────────────────────────────────────────────────────────────
// 5. prompt-input —— keyCode 229 兜底
// ────────────────────────────────────────────────────────────────────────
describe("YdPromptInput — 组合态 Enter 不得提交", () => {
  test("keyCode 229（无 isComposing）也不提交", async () => {
    wrapper = mount(YdPromptInput, {
      props: { modelValue: "" },
      attachTo: document.body,
    });
    await nextTick();
    const ta = wrapper.find("textarea");
    expect(ta.exists()).toBe(true);
    await ta.setValue("zhongwen");

    ta.element.dispatchEvent(keydown("Enter", false, 229));
    await nextTick();

    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  test("正对照：普通 Enter 仍提交", async () => {
    wrapper = mount(YdPromptInput, {
      props: { modelValue: "hello" },
      attachTo: document.body,
    });
    await nextTick();
    const ta = wrapper.find("textarea");
    await ta.setValue("hello");

    await ta.trigger("keydown", { key: "Enter" });
    await nextTick();

    expect(wrapper.emitted("submit") ?? []).toHaveLength(1);
  });
});

// ────────────────────────────────────────────────────────────────────────
// 7. 自动补全（全库最后一个缺 229 兜底的站点）
// ────────────────────────────────────────────────────────────────────────
describe("YdAutoComplete — 组合态 Enter 不得选中选项", () => {
  async function mountAndType() {
    wrapper = mount(YdAutoComplete, {
      props: {
        modelValue: "",
        options: [
          { label: "zhongwen", value: "zhongwen" },
          { label: "zhongguo", value: "zhongguo" },
        ],
      },
      attachTo: document.body,
    });
    await nextTick();
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("zhong");
    await nextTick();
    // 下拉必须打开且有候选 —— 否则「没选中」是因为没有选项可选，测的不是守卫
    const opts = document.querySelectorAll(".yd-auto-complete__option");
    expect(opts.length).toBeGreaterThan(0);
    return input;
  }

  test("keyCode 229 的 Enter 不选中（旧版 IME 兜底）", async () => {
    const input = await mountAndType();
    input.element.dispatchEvent(keydown("Enter", false, 229));
    await nextTick();
    expect(wrapper!.emitted("select")).toBeUndefined();
  });

  test("isComposing 的 Enter 不选中", async () => {
    const input = await mountAndType();
    input.element.dispatchEvent(keydown("Enter", true));
    await nextTick();
    expect(wrapper!.emitted("select")).toBeUndefined();
  });

  test("正对照：普通 Enter 仍选中首项", async () => {
    const input = await mountAndType();
    input.element.dispatchEvent(keydown("Enter"));
    await nextTick();
    expect(wrapper!.emitted("select") ?? []).toHaveLength(1);
  });
});
