/**
 * 「类型必填、运行时缺字段」的搜索/过滤路径容错（第二百四十九轮）
 *
 * `label` / `title` / `key` 在类型上都是必填 string，但 JS 消费者与后端回填的
 * 数据经常整字段缺失 —— 类型系统不是运行时守卫，`vue-tsc` 与全部 36 条守卫
 * 都会放行。这些字段全部落在 `toLowerCase()` / `.includes()` 的**搜索谓词**里，
 * 裸读会抛 `TypeError`，被 Vue 的 errorHandler 吞成一行 warn，
 * 用户看到的是「搜索后候选列表整块空白」或「整棵树消失」。
 *
 * 实测 12 处（纯函数 4 处 + 组件 8 处），定位信号一律是**同一表达式内的不对称**：
 * 一行已 `?? ""` 兜底、相邻行裸读。`YdMention` 是唯一的 `label ?? value` 形态 ——
 * 它兜住了「label 缺失」，但兜不住「label 是非字符串真值」（`(42).toLowerCase`
 * 不是函数）与「两个字段都缺」（`undefined.toLowerCase`）。
 *
 * 归一 idiom 统一为 `String(x ?? fallback)`：光是 `x ?? ""` 不足以兜住
 * 非字符串的真值（后端把 label 存成数字时 `.toLowerCase` 同样不存在）。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { computed, nextTick, ref } from "vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdStencilPanel from "../src/components/data-display/flow-chart/components/stencil-panel.vue";
import YdPromptLibrary from "../src/components/base/prompt-library/prompt-library.vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import YdAutoComplete from "../src/components/base/auto-complete/auto-complete.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdMention from "../src/components/base/mention/mention.vue";
import { matchPromptCommands } from "../src/components/base/prompt-input/prompt-command";
import { matchPromptContext } from "../src/components/base/prompt-input/prompt-context";
import { searchMenuItems } from "../src/composables/use-menu";
import { useTreeData } from "../src/composables/use-tree-data";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * VTU 自建 app 实例，必须经 `global.config.errorHandler` 挂载；
 * `globalThis.config = { errorHandler }` 对它是无效的（计数器恒 0）。
 */
function mountWithErrors<P extends Record<string, unknown>>(
  component: unknown,
  props: P,
): { wrapper: ReturnType<typeof mount>; errors: unknown[] } {
  const errors: unknown[] = [];
  const wrapper = mount(component as never, {
    props: props as never,
    attachTo: document.body,
    global: { config: { errorHandler: (e: unknown) => errors.push(e) } },
  });
  return { wrapper, errors };
}

describe("纯函数入口：缺 label / title / key 不抛错", () => {
  test("searchMenuItems 跳过缺 label 的菜单项", () => {
    const items = [{ key: "1" } as never, { key: "2", label: "Two" } as never];
    const result = searchMenuItems(items, "tw");
    expect(result.map((i) => i.key)).toEqual(["2"]);
  });

  test("searchMenuItems 的子菜单递归同样容错", () => {
    const items = [{ key: "p", label: "Parent", children: [{ key: "c" } as never] }] as never;
    expect(() => searchMenuItems(items, "c")).not.toThrow();
    expect(searchMenuItems(items, "c")).toEqual([]);
  });

  test("searchMenuItems 对非字符串 label 不抛错", () => {
    expect(() => searchMenuItems([{ key: "1", label: 42 } as never], "42")).not.toThrow();
  });

  test("useTreeData 的 filterNodes 容错缺 title 的节点", () => {
    const treeData = ref([{ key: "1" } as never, { key: "2", title: "Two" } as never]);
    const expandedKeys = ref<string[]>([]);
    const searchText = ref("tw");
    const filterable = ref(true);
    const { filteredNodes } = useTreeData(treeData, expandedKeys, searchText, filterable);
    expect(filteredNodes.value.map((n) => n.key)).toEqual(["2"]);
  });

  test("useTreeData 在缺 title 时不吞掉有匹配后代的父节点", () => {
    const treeData = ref([
      {
        key: "p",
        children: [{ key: "c", title: "Child" }],
      } as never,
    ]);
    const { filteredNodes } = useTreeData(
      treeData,
      ref<string[]>([]),
      ref("child"),
      computed(() => true),
    );
    // 父节点自身不命中（且缺 title），但后代命中 ⇒ 保留父节点并自动展开，
    // 扁平结果因此是「父 + 唯一命中的子」，不是只有子节点。
    expect(filteredNodes.value.map((n) => n.key)).toEqual(["p", "c"]);
  });

  test("matchPromptCommands 容错缺 key 与缺 label", () => {
    expect(() => matchPromptCommands("/a", 2, [{ label: "alpha" } as never])).not.toThrow();
    expect(matchPromptCommands("/a", 2, [{ label: "alpha" } as never])?.commands).toEqual([
      { label: "alpha" },
    ]);
    expect(() => matchPromptCommands("/x", 2, [{ key: "abc" } as never])).not.toThrow();
  });

  test("matchPromptContext 容错缺 key 与缺 label", () => {
    expect(() => matchPromptContext("@a", 2, [{ label: "alpha" } as never])).not.toThrow();
    expect(matchPromptContext("@a", 2, [{ label: "alpha" } as never])?.items).toEqual([
      { label: "alpha" },
    ]);
    expect(() => matchPromptContext("@x", 2, [{ key: "abc" } as never])).not.toThrow();
  });

  test("正对照：正常数据仍能命中", () => {
    expect(searchMenuItems([{ key: "1", label: "Alpha" } as never], "alp")).toHaveLength(1);
    expect(
      matchPromptCommands("/al", 3, [{ key: "alpha", label: "Alpha" }])?.commands,
    ).toHaveLength(1);
    expect(matchPromptContext("@al", 3, [{ key: "alpha", label: "Alpha" }])?.items).toHaveLength(1);
  });
});

describe("组件入口：缺 label / title 的搜索不崩", () => {
  test("YdSelect 可过滤时跳过缺 label 的选项", async () => {
    const { wrapper, errors } = mountWithErrors(YdSelect, {
      options: [{ value: "a" } as never, { label: "B", value: "b" }],
      filterable: true,
      modelValue: "",
    });
    await wrapper.find("input").setValue("b");
    await nextTick();
    const visible = document.querySelectorAll(".yd-select__list [role='option']");
    expect(errors).toEqual([]);
    // 正对照：唯一带 label 的选项真的被筛出来了
    expect(visible.length).toBe(1);
    wrapper.unmount();
  });

  test("YdStencilPanel 搜索跳过缺 label 的节点", async () => {
    const { wrapper, errors } = mountWithErrors(YdStencilPanel, {
      groups: [
        { id: "g", label: "G", nodes: [{ id: "n1" } as never, { id: "n2", label: "Task" }] },
      ],
      showStencil: true,
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("task");
    await nextTick();
    expect(errors).toEqual([]);
    expect(wrapper.findAll(".yd-flow-chart__stencil-node").length).toBe(1);
    wrapper.unmount();
  });

  test("YdPromptLibrary 搜索跳过缺 title 的模板", async () => {
    const { wrapper, errors } = mountWithErrors(YdPromptLibrary, {
      templates: [{ id: "t1" } as never, { id: "t2", title: "Two" } as never],
      searchable: true,
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("tw");
    await nextTick();
    expect(errors).toEqual([]);
    expect(wrapper.findAll(".yd-prompt-library__name").length).toBe(1);
    wrapper.unmount();
  });

  test("YdTransfer 搜索跳过缺 label 的选项（跨越 300ms 防抖）", async () => {
    const { wrapper, errors } = mountWithErrors(YdTransfer, {
      data: [{ key: "1" } as never, { key: "2", label: "Two" }],
      searchable: true,
    });
    const search = wrapper.findAll(".yd-transfer__search-input");
    expect(search.length).toBeGreaterThan(0);
    await search[0]!.setValue("t");
    // 搜索词经 300ms 防抖才写入 sourceSearchDebounced，早于它断言是空验证
    await wait(400);
    await nextTick();
    expect(errors).toEqual([]);
    wrapper.unmount();
  });

  test("YdAutoComplete 过滤跳过缺 label 的选项", async () => {
    const { wrapper, errors } = mountWithErrors(YdAutoComplete, {
      options: [{ value: "a" } as never, { label: "Apple", value: "b" }],
      modelValue: "",
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("app");
    await nextTick();
    expect(errors).toEqual([]);
    expect(document.querySelectorAll(".yd-auto-complete__option").length).toBe(1);
    wrapper.unmount();
  });

  test("YdCascader 搜索高亮容错路径里缺失的 label", async () => {
    const { wrapper, errors } = mountWithErrors(YdCascader, {
      // 祖先 label 命中搜索词，路径才会进 searchResults 并在渲染期拼高亮；
      // 只给缺 label 的叶子（祖先不命中）永远走不到被修复的表达式。
      options: [{ value: "p", label: "Parent", children: [{ value: "c" } as never] }],
      filterable: true,
      modelValue: undefined,
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("parent");
    await nextTick();
    await nextTick();
    expect(errors).toEqual([]);
    // 正对照：命中路径确实渲染出来了（不是「一条结果都没有」的假绿）
    expect(document.querySelectorAll(".yd-cascader__search-results [role='option']").length).toBe(
      1,
    );
    wrapper.unmount();
  });

  test("YdMention 过滤跳过缺 label 与非字符串 label 的选项", async () => {
    const { wrapper, errors } = mountWithErrors(YdMention, {
      // 三条：字段全缺 / label 是数字 / 正常项
      options: [{ value: "a" } as never, { value: "b", label: 42 } as never, { value: "cat" }],
      modelValue: "",
    });
    const input = wrapper.find("input");
    expect(input.exists()).toBe(true);
    await input.setValue("@c");
    await nextTick();
    expect(errors).toEqual([]);
    // 正对照：唯一命中 "c" 的选项真的渲染出来了（不是「一条结果都没有」的假绿）
    expect(document.querySelectorAll(".yd-mention__option").length).toBe(1);
    wrapper.unmount();
  });

  test("YdTreeSelect 搜索跳过缺 title 的节点（跨越 150ms 防抖）", async () => {
    const { wrapper, errors } = mountWithErrors(YdTreeSelect, {
      treeData: [{ key: "1" } as never, { key: "2", title: "Two" }],
      filterable: true,
    });
    const inputs = wrapper.findAll("input");
    expect(inputs.length).toBeGreaterThan(0);
    await inputs[0]!.setValue("t");
    await wait(250);
    await nextTick();
    expect(errors).toEqual([]);
    wrapper.unmount();
  });
});
