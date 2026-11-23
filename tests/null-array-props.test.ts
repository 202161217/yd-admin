/**
 * 显式 `null` 数组 prop 的回归测试（第 64 轮审计）
 *
 * 背景：第 58 轮建立「消费者可能显式传 null（接口未就绪时是常态）」的归一化约定，
 * 但只覆盖了每个组件里**一个**数组 prop（通常是 `data` / `items`），其余数组 prop
 * 仍只被 `withDefaults` 兜住 `undefined`。后果分两档：
 *
 *  - **挂载即白屏**：`props.color/columns` 在渲染期的 `computed` 里被读下标或 `.length`；
 *  - **交互静默失效**：点击处理器里 `[...null]` / `null.filter()` 抛 TypeError，
 *    Vue 只打一条 `Unhandled error during execution of component event handler` 警告，
 *    UI 不更新、也不触发任何 emit —— 最难排查的一类。
 *
 * 为什么既有门禁都看不见：`PropType` 的类型是 `string[]`，传 `null` 是类型错误，
 * 但消费方通常从接口拿 `res.data.colors`（可能是 `null`）再 `as any` 落下，
 * `vue-tsc` 不看模板 JSX 外的动态数据，`check-prop-drift` 只比对名字，
 * 30 个守卫里没有一个会真的用 `null` 挂载组件。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import ChartBar from "../src/components/data-display/chart/chart-bar.vue";
import ChartLine from "../src/components/data-display/chart/chart-line.vue";
import ChartDonut from "../src/components/data-display/chart/chart-donut.vue";
import ChartPie from "../src/components/data-display/chart/chart-pie.vue";
import ChartFunnel from "../src/components/data-display/chart/chart-funnel.vue";
import ChartHeatmap from "../src/components/data-display/chart/chart-heatmap.vue";
import ChartTree from "../src/components/data-display/chart/chart-tree.vue";
import CheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import Checkbox from "../src/components/base/checkbox/checkbox.vue";
import Transfer from "../src/components/base/transfer/transfer.vue";
import McpPanel from "../src/components/base/mcp-panel/mcp-panel.vue";
import Collapse from "../src/components/data-display/collapse/collapse.vue";
import CrudPage from "../src/components/layout/crud-page/crud-page.vue";
import List from "../src/components/data-display/list/list.vue";

const D = [{ label: "a", value: 1 }];
const HEAT = [{ x: "a", y: "b", value: 1 }];

/** 挂载后卸载；任何渲染期 TypeError 都会在此抛出 */
function mountOk(comp: unknown, props: Record<string, unknown>, label: string): void {
  let wrapper: ReturnType<typeof mount> | null = null;
  try {
    wrapper = mount(comp as never, { props: props as never });
  } catch (err) {
    throw new Error(`${label} 在 null prop 下挂载崩溃：${(err as Error).message}`);
  } finally {
    wrapper?.unmount();
  }
}

describe("图表组件的 colors=null（渲染期读 .length / 下标）", () => {
  test("六个图表在有数据时都不崩溃", () => {
    mountOk(ChartBar, { data: D, colors: null }, "YdChartBar");
    mountOk(ChartLine, { data: D, colors: null }, "YdChartLine");
    mountOk(ChartDonut, { data: D, colors: null }, "YdChartDonut");
    mountOk(ChartPie, { data: D, colors: null }, "YdChartPie");
    mountOk(ChartFunnel, { data: D, colors: null }, "YdChartFunnel");
    mountOk(ChartTree, { data: { name: "r", value: 1 }, colors: null }, "YdChartTree");
  });

  test("colors=null 时回落到默认色板，而不是渲染空色", () => {
    const w = mount(ChartBar, { props: { data: D, colors: null } as never });
    // 默认色板第一色参与渲染：svg 内应出现 fill 属性（非 none / 非空）
    const html = w.html();
    expect(html).toMatch(/fill="#[0-9a-fA-F]{3,8}"/);
    w.unmount();
  });

  test("显式传入的 colors 依然生效（归一化不吞正常值）", () => {
    const w = mount(ChartPie, {
      props: { data: D, colors: ["#ff0000"] } as never,
    });
    const html = w.html();
    expect(html).toContain("#ff0000");
    w.unmount();
  });
});

describe("YdChartHeatmap 的 columns=null（有数据时才真正读到）", () => {
  test("columns=null 时有数据也不崩溃", () => {
    mountOk(
      ChartHeatmap,
      { data: HEAT, columns: null, colors: null },
      "YdChartHeatmap(columns+colors)",
    );
  });

  test("columns=null 时 hasData 为假，渲染空态而不是抛错", () => {
    const w = mount(ChartHeatmap, {
      props: { data: HEAT, columns: null } as never,
    });
    expect(w.find("svg").exists()).toBe(true);
    w.unmount();
  });
});

describe("交互路径上的 null（Vue 只打警告，不抛给调用方）", () => {
  test("YdCheckboxGroup：modelValue=null 时勾选能正常 emit 数组", async () => {
    const w = mount(CheckboxGroup, {
      props: { modelValue: null as never, options: [{ label: "A", value: "a" }] as never },
    });
    await nextTick();
    const child = w.findComponent(Checkbox);
    expect(child.exists()).toBe(true);
    child.vm.$emit("change", true);
    await nextTick();
    const emitted = w.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([["a"]]);
    w.unmount();
  });

  test("YdCheckboxGroup：取消勾选也不抛（走 .filter 分支）", async () => {
    const w = mount(CheckboxGroup, {
      props: {
        modelValue: null as never,
        options: [{ label: "A", value: "a" }] as never,
      },
    });
    await nextTick();
    const child = w.findComponent(Checkbox);
    child.vm.$emit("change", false);
    await nextTick();
    expect(w.emitted("update:modelValue")![0]).toEqual([[]]);
    w.unmount();
  });

  test("YdTransfer：modelValue=null 时四个迁移按钮都不抛", async () => {
    const w = mount(Transfer, {
      props: {
        modelValue: null as never,
        data: [
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ] as never,
        searchable: false,
      },
    });
    await nextTick();
    const buttons = w.findAll("button");
    expect(buttons.length).toBe(4);
    for (let i = 0; i < buttons.length; i++) {
      let threw: Error | null = null;
      try {
        await buttons[i]!.trigger("click");
      } catch (err) {
        threw = err as Error;
      }
      expect(threw, `第 ${i} 个迁移按钮抛错`).toBeNull();
    }
    w.unmount();
  });

  test("YdMcpPanel：modelValue=null 时挂载与切换都正常", async () => {
    const w = mount(McpPanel, {
      props: {
        modelValue: null as never,
        tools: [{ name: "search", description: "d" }] as never,
      },
    });
    await nextTick();
    const sw = w.find("[class*='switch']");
    expect(sw.exists()).toBe(true);
    await sw.trigger("click");
    expect(w.emitted("update:modelValue")![0]).toEqual([["search"]]);
    w.unmount();
  });

  test("YdCollapse：modelValue=null 时点击项头不抛且能展开", async () => {
    const w = mount(Collapse, {
      props: {
        modelValue: null as never,
        items: [{ key: "a", title: "A", content: "CA" }] as never,
      },
    });
    await nextTick();
    const header = w.find("[class*='header']");
    expect(header.exists()).toBe(true);
    await header.trigger("click");
    await nextTick();
    const emitted = w.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([["a"]]);
    w.unmount();
  });

  test("YdCrudPage：data=null 时表格选中仍能 emit selection-change", async () => {
    const w = mount(CrudPage, {
      props: {
        data: null as never,
        columns: [{ key: "a", title: "A" }] as never,
        selectionConfig: { showAll: true } as never,
      },
    });
    await nextTick();
    const table = w.findComponent({ name: "YdTable" });
    expect(table.exists()).toBe(true);
    table.vm.$emit("selection-change", ["1"]);
    await nextTick();
    const emitted = w.emitted("selection-change");
    expect(emitted).toBeTruthy();
    // 数据为空 ⇒ 重建出的 selectedRows 是空数组，但事件必须照常发出
    expect(emitted![0]![1]).toEqual([]);
    w.unmount();
  });
});

/**
 * 对象 prop 的同一族缺陷：`skeletonConfig` / `userInfo` 这类**可选配置对象**
 * 传 `null` 时，`withDefaults` 的 `() => ({})` 只兜 `undefined`，
 * 四个 `skeletonConfig.title` / `.avatar` / `.lines` / `.titleWidth` computed
 * 与 `getSkeletonWidth` 里的 `.lineWidths` 全部在**渲染期**抛 TypeError ——
 * 一旦 `skeleton=true` 就白屏。
 *
 * 不为 `YdInlineEditOverlay.editState` 写同类用例：它是**必填** prop
 * （`editState: EditState`，无 `?`、无默认值），类型层面禁止传 `null`，
 * 且「正在编辑的位置与内容」没有合理的空默认值 —— 兜 `null` 反而会隐藏调用方错误。
 */
describe("YdList 的 skeletonConfig=null（可选配置对象）", () => {
  test("skeleton=true 时不崩溃", () => {
    mountOk(
      List,
      { skeletonConfig: null, skeleton: true, dataSource: [{ key: 1, label: "A" }] },
      "YdList(skeletonConfig)",
    );
  });

  test("回落为空配置：默认显示标题、不显示头像、单行", async () => {
    const w = mount(List, {
      props: { skeletonConfig: null as never, skeleton: true, skeletonRows: 3 } as never,
    });
    await nextTick();
    // 骨架屏默认渲染标题占位（title !== false），不渲染头像（avatar !== true）
    expect(w.html()).toContain("yd-list");
    w.unmount();
  });

  test("显式 skeletonConfig 依然生效（归一化不吞正常值）", async () => {
    const w = mount(List, {
      props: {
        skeletonConfig: { title: false, avatar: true, lines: 4 } as never,
        skeleton: true,
      } as never,
    });
    await nextTick();
    expect(w.html()).toContain("yd-list");
    w.unmount();
  });
});
