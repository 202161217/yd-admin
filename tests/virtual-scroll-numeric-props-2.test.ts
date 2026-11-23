/**
 * 虚拟列表类组件的数值 prop 边界归一。
 *
 * 与 `virtual-scroll-numeric-props.test.ts`（`YdList` / `YdTable`）同族、同修法，但覆盖的是
 * 另外三个「各自有独立虚拟滚动实现」的组件。**四个组件的失效链互不共享代码**，
 * 所以必须逐个覆盖 —— 修了一个不会顺带修好另一个（本轮实测确认）。
 *
 * 实测（修复前，全部不抛错误）：
 *
 * | 组件             | 脏输入                                   | 后果                                     |
 * | ---------------- | ---------------------------------------- | ---------------------------------------- |
 * | `YdTreeSelect`   | `rowHeight` 0/NaN/null · `overscan` NaN/-5 · `dropdownHeight` NaN | 节点数 **0**（下拉整片空白）|
 * | `YdTreeSelect`   | `rowHeight=-20`                          | 渲染 198/200，行内联 `height: -20px`（非法）|
 * | `YdSelect`       | `optionHeight` 0/NaN/null                | 选项数 **0**（下拉整片空白）             |
 * | `YdSelect`       | `optionHeight=-20`                       | 渲染 298/300（失去窗口化）               |
 * | `YdSelect`       | `dropdownHeight=NaN`                     | 内联样式出现 `NaN`                      |
 * | `YdSelect`       | `virtualScrollThreshold=NaN`             | 自动虚拟**静默不启用**（渲染全量 300）   |
 * | `YdTabs`         | `itemHeight` 0/NaN/null                  | 标签数 **0**（标签栏全空）               |
 * | `YdTabs`         | `itemHeight=-20`                         | 只渲染 4 个，spacer 宽 **-1520px**       |
 *
 * ⚠️ 共同陷阱：`Number(null) === 0`。归一的判据必须是 `typeof v === "number"`，
 * 否则「显式 null」会被读成合法的 0（`overscan` / `threshold` 的 0 是有效值）。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const DIRTY = [
  ["0", 0],
  ["NaN", Number.NaN],
  ["-20", -20],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["null", null],
  ["undefined", undefined],
] as const;

const treeData = Array.from({ length: 200 }, (_, i) => ({ key: `k${i}`, title: `n${i}` }));
const options = Array.from({ length: 300 }, (_, i) => ({ label: `o${i}`, value: i }));
const tabItems = Array.from({ length: 40 }, (_, i) => ({ key: `k${i}`, label: `Tab ${i}` }));

function treeNodeCount(): number {
  return document.body.querySelectorAll('[role="treeitem"]').length;
}

async function mountTree(props: Record<string, unknown>) {
  const wrapper = mount(YdTreeSelect as never, {
    props: { treeData, virtualScroll: true, ...props } as never,
    attachTo: document.body,
  });
  await nextTick();
  await wrapper.find(".yd-tree-select").trigger("click");
  await nextTick();
  await nextTick();
  return wrapper;
}

async function mountSelect(props: Record<string, unknown>) {
  const wrapper = mount(YdSelect as never, {
    props: { options, modelValue: null, virtualScroll: true, ...props } as never,
    attachTo: document.body,
  });
  await nextTick();
  await wrapper.find(".yd-select-wrapper").trigger("click");
  await nextTick();
  await nextTick();
  return wrapper;
}

async function mountTabs(props: Record<string, unknown>) {
  const wrapper = mount(YdTabs as never, {
    props: { items: tabItems, modelValue: "k0", ...props } as never,
    attachTo: document.body,
  });
  await nextTick();
  await nextTick();
  return wrapper;
}

describe("YdTreeSelect — 虚拟滚动数值 prop 脏值归一", () => {
  test("默认配置是正对照：窗口化生效", async () => {
    const wrapper = await mountTree({});
    const count = treeNodeCount();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(50);
    wrapper.unmount();
  });

  for (const [label, value] of DIRTY) {
    test(`rowHeight=${label} 仍渲染节点且行高为默认 32px`, async () => {
      const wrapper = await mountTree({ rowHeight: value });
      const found = [...document.body.querySelectorAll('[role="treeitem"]')] as HTMLElement[];
      // 未修复时：0 / NaN / null → 0 个节点；-20 → 198 个且 height 为 -20px
      expect(found.length).toBeGreaterThan(0);
      expect(found.length).toBeLessThan(50);
      expect(found[0]!.style.height).toBe("32px");
      wrapper.unmount();
    });
  }

  for (const [label, value] of DIRTY) {
    test(`overscan=${label} 节点非空`, async () => {
      const wrapper = await mountTree({ overscan: value });
      // 未修复时：NaN / -5 → 0 个节点
      expect(treeNodeCount()).toBeGreaterThan(0);
      wrapper.unmount();
    });
  }

  for (const [label, value] of DIRTY) {
    test(`dropdownHeight=${label} 节点非空（高度为 0 会让窗口算成 0）`, async () => {
      const wrapper = await mountTree({ dropdownHeight: value });
      // 未修复时：NaN → 0 个节点
      expect(treeNodeCount()).toBeGreaterThan(0);
      wrapper.unmount();
    });
  }

  test("overscan=0 是合法值（关闭预渲染）", async () => {
    const withZero = await mountTree({ overscan: 0 });
    const zeroCount = treeNodeCount();
    withZero.unmount();
    document.body.innerHTML = "";
    const withDefault = await mountTree({});
    const defaultCount = treeNodeCount();
    withDefault.unmount();

    expect(zeroCount).toBeGreaterThan(0);
    expect(zeroCount).toBeLessThan(defaultCount);
  });
});

describe("YdSelect — 虚拟滚动数值 prop 脏值归一", () => {
  function optionCount(): number {
    return document.body.querySelectorAll('[role="option"]').length;
  }

  test("默认配置是正对照：窗口化生效", async () => {
    const wrapper = await mountSelect({});
    const count = optionCount();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(60);
    wrapper.unmount();
  });

  for (const [label, value] of DIRTY) {
    test(`optionHeight=${label} 仍渲染选项`, async () => {
      const wrapper = await mountSelect({ optionHeight: value });
      // 未修复时：0 / NaN / null → 0 个选项；-20 → 298 个
      const count = optionCount();
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThan(60);
      wrapper.unmount();
    });
  }

  for (const [label, value] of DIRTY) {
    test(`dropdownHeight=${label} 选项非空且不含 NaN`, async () => {
      const wrapper = await mountSelect({ dropdownHeight: value });
      // 未修复时：NaN → 0 个选项，且 HTML 里出现 NaN
      expect(optionCount()).toBeGreaterThan(0);
      expect(document.body.innerHTML).not.toContain("NaN");
      wrapper.unmount();
    });
  }

  for (const [label, value] of DIRTY) {
    test(`virtualScrollThreshold=${label} 自动模式仍启用虚拟滚动`, async () => {
      // virtualScroll 显式 null = 走自动判定
      const wrapper = await mountSelect({ virtualScroll: null, virtualScrollThreshold: value });
      // 未修复时：NaN 让 `长度 > NaN` 恒假 → 渲染全量 300
      const count = optionCount();
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThan(60);
      wrapper.unmount();
    });
  }

  test("virtualScrollThreshold=0 是合法值（永远启用）", async () => {
    const wrapper = await mountSelect({ virtualScroll: null, virtualScrollThreshold: 0 });
    expect(optionCount()).toBeGreaterThan(0);
    expect(optionCount()).toBeLessThan(60);
    wrapper.unmount();
  });
});

describe("YdTabs — 虚拟滚动 itemHeight 脏值归一", () => {
  function tabCount(root: ReturnType<typeof mount>): number {
    return root.findAll(".yd-tabs__tab").length;
  }
  function badSpacers(root: ReturnType<typeof mount>): string[] {
    return root
      .findAll("*")
      .map((n) => (n.element as HTMLElement).style?.width || "")
      .filter((w) => /NaN|Infinity|^-\d/.test(w));
  }

  test("默认配置是正对照：窗口化生效", async () => {
    const wrapper = await mountTabs({ virtualScroll: true });
    const count = tabCount(wrapper);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(40);
    wrapper.unmount();
  });

  for (const [label, value] of DIRTY) {
    test(`itemHeight=${label} 仍渲染标签且 spacer 宽度合法`, async () => {
      const wrapper = await mountTabs({ virtualScroll: true, itemHeight: value });
      // 未修复时：0 / NaN / null → 0 个标签；-20 → 4 个 + spacer -1520px
      const count = tabCount(wrapper);
      expect(count).toBeGreaterThan(0);
      expect(badSpacers(wrapper)).toEqual([]);
      wrapper.unmount();
    });
  }
});
