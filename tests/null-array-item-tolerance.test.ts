import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdMenu from "../src/components/navigation/menu/menu.vue";
import YdTimeline from "../src/components/data-display/timeline/timeline.vue";
import YdBreadcrumb from "../src/components/navigation/breadcrumb/breadcrumb.vue";
import YdDescriptions from "../src/components/data-display/descriptions/descriptions.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import YdCollapse from "../src/components/data-display/collapse/collapse.vue";
import YdContextMenu from "../src/components/feedback/context-menu/context-menu.vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import YdCheckboxGroup from "../src/components/base/checkbox/checkbox-group.vue";
import YdRadioGroup from "../src/components/base/radio/radio-group.vue";
import YdThoughtChain from "../src/components/base/thought-chain/thought-chain.vue";
import YdTaskQueue from "../src/components/base/task-queue/task-queue.vue";
import YdAgentWorkflow from "../src/components/base/agent-workflow/agent-workflow.vue";
import YdGenerativeUi from "../src/components/base/generative-ui/generative-ui.vue";
import YdMcpPanel from "../src/components/base/mcp-panel/mcp-panel.vue";
import YdModelSelector from "../src/components/base/model-selector/model-selector.vue";
import YdSourcePanel from "../src/components/base/source-panel/source-panel.vue";
import YdArtifactsPanel from "../src/components/data-display/artifact/artifacts-panel.vue";
import YdAnchor from "../src/components/navigation/anchor/anchor.vue";
import YdStepper from "../src/components/navigation/stepper/stepper.vue";
import YdFileManager from "../src/components/base/file-manager/file-manager.vue";
import YdChartBar from "../src/components/data-display/chart/chart-bar.vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdFlowPropertyPanel from "../src/components/data-display/flow-chart/components/flow-property-panel.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";

/**
 * 列表 prop 的**数组项**为 `null` 时的容错。
 *
 * 前两轮已把「prop 本身为 null」统一收口（见 `null-array-prop-tolerance.test.ts`
 * 与 `null-prop-activation.test.ts`），但稀疏数组 `[null, {...}]` 是**另一条路径**：
 * `Array.isArray(props.items)` 为真、`?? []` 也不生效，`null` 项直接进到渲染循环里，
 * 模板读 `item.key` / `item.value` 就抛 TypeError —— 组件挂载即崩。
 *
 * 每个组件都成对断言：null 项不崩（且合法项照常渲染），确认归一没有吞掉数据。
 */
describe("列表项为 null 的容错", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  test("table：columns 含 null 项时不崩，合法列照常渲染", () => {
    const wrapper = mount(YdTable, {
      props: {
        data: [{ name: "a" }],
        columns: [{ key: "name", title: "名称" }, null as never],
      },
    });
    expect(wrapper.findAll("th").some((th) => th.text().includes("名称"))).toBe(true);
    wrapper.unmount();
  });

  test("select：options 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdSelect, {
      props: { options: [{ label: "A", value: 1 }, null as never], modelValue: 1 },
    });
    expect(wrapper.find(".yd-select-wrapper").exists()).toBe(true);
    wrapper.unmount();
  });

  test("menu：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdMenu, {
      props: { items: [{ key: "a", label: "首页" }, null as never] },
    });
    expect(wrapper.findAll(".yd-menu__item").length).toBeGreaterThan(0);
    wrapper.unmount();
  });

  test("timeline：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdTimeline, {
      props: { items: [{ label: "第一步" }, null as never] },
    });
    expect(wrapper.findAll(".yd-timeline__item").length).toBe(1);
    wrapper.unmount();
  });

  test("breadcrumb：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdBreadcrumb, {
      props: { items: [{ label: "首页" }, null as never] },
    });
    expect(wrapper.findAll(".yd-breadcrumb__item").length).toBe(1);
    wrapper.unmount();
  });

  test("descriptions：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdDescriptions, {
      props: { items: [{ label: "名称", content: "值" }, null as never] },
    });
    expect(wrapper.text()).toContain("名称");
    wrapper.unmount();
  });

  test("tree：data 含 null 项时不崩，合法节点照常渲染", () => {
    // `TreeNodeType` 的标题字段是 `title`（不是 `label`）
    const wrapper = mount(YdTree, {
      props: { data: [{ key: "1", title: "节点一" }, null as never] },
    });
    expect(wrapper.text()).toContain("节点一");
    wrapper.unmount();
  });

  test("tabs：items 含 null 项时不崩，合法 tab 照常渲染", () => {
    const wrapper = mount(YdTabs, {
      props: { modelValue: "a", items: [{ key: "a", label: "标签一" }, null as never] },
    });
    expect(wrapper.text()).toContain("标签一");
    wrapper.unmount();
  });

  test("collapse：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdCollapse, {
      props: { items: [{ key: "a", title: "标题一", content: "内容" }, null as never] },
    });
    expect(wrapper.text()).toContain("标题一");
    wrapper.unmount();
  });

  test("context-menu：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdContextMenu, {
      props: { items: [{ key: "a", label: "复制" }, null as never], visible: true },
      attachTo: document.body,
    });
    expect(document.body.querySelectorAll('[role="menuitem"]')).toHaveLength(1);
    wrapper.unmount();
  });

  test("transfer：data 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdTransfer, {
      props: { data: [{ label: "A", value: 1 }, null as never] },
      attachTo: document.body,
    });
    expect(wrapper.find(".yd-transfer").exists()).toBe(true);
    wrapper.unmount();
  });

  test("checkbox-group：options 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdCheckboxGroup, {
      props: { options: [{ label: "A", value: 1 }, null as never] },
    });
    expect(wrapper.findAll("input[type='checkbox']").length).toBe(1);
    wrapper.unmount();
  });

  test("radio-group：options 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdRadioGroup, {
      props: { options: [{ label: "A", value: 1 }, null as never] },
    });
    expect(wrapper.findAll("input[type='radio']").length).toBe(1);
    wrapper.unmount();
  });

  test("thought-chain：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdThoughtChain, {
      props: { items: [{ id: "1", title: "思考一" }, null as never] },
    });
    expect(wrapper.findAll(".yd-thought-chain__item").length).toBe(1);
    expect(wrapper.text()).toContain("思考一");
    wrapper.unmount();
  });

  test("task-queue：items 含 null 项时不崩，合法项照常渲染", () => {
    const wrapper = mount(YdTaskQueue, {
      props: { items: [{ id: "1", title: "任务一" }, null as never] },
    });
    expect(wrapper.findAll(".yd-task-queue__item").length).toBe(1);
    expect(wrapper.text()).toContain("任务一");
    wrapper.unmount();
  });

  test("agent-workflow：steps 含 null 项时不崩，合法步骤照常渲染", () => {
    const wrapper = mount(YdAgentWorkflow, {
      props: { steps: [{ id: "s1", title: "步骤一", status: "success" }, null as never] },
    });
    expect(wrapper.findAll(".yd-agent-workflow__step").length).toBe(1);
    expect(wrapper.findAll(".yd-agent-workflow__step-title")[0].text()).toContain("步骤一");
    wrapper.unmount();
  });

  test("generative-ui：calls 含 null 项时不崩，合法调用照常渲染", () => {
    const wrapper = mount(YdGenerativeUi, {
      props: { calls: [{ name: "search", status: "success" }, null as never] },
    });
    expect(wrapper.findAll(".yd-tool-ui").length).toBe(1);
    expect(wrapper.findAll(".yd-tool-ui__name")[0].text()).toBe("search");
    wrapper.unmount();
  });

  test("mcp-panel：tools 含 null 项时不崩，合法工具照常渲染", () => {
    const wrapper = mount(YdMcpPanel, {
      props: { tools: [{ name: "read_file" }, null as never] },
    });
    expect(wrapper.findAll(".yd-mcp-panel__item").length).toBe(1);
    expect(wrapper.findAll(".yd-mcp-panel__name")[0].text()).toBe("read_file");
    wrapper.unmount();
  });

  test("model-selector：options / paramSchema 含 null 项时不崩，合法项照常渲染", () => {
    // 两个数组 prop 各自一处归一，必须同时覆盖：只测 options 时
    // `v-for="item in paramSchema" :key="item.key"` 那条崩溃路径不会被走到。
    const wrapper = mount(YdModelSelector, {
      props: {
        modelValue: "m1",
        options: [{ label: "模型一", value: "m1" }, null as never],
        paramSchema: [{ key: "temperature", type: "number" }, null as never],
      },
    });
    expect(wrapper.findAll(".yd-model-selector__param").length).toBe(1);
    expect(wrapper.findAll(".yd-model-selector__param-label")[0].text()).toBe("temperature");
    wrapper.unmount();
  });

  test("source-panel：sources 含 null 项时不崩，合法来源照常渲染", () => {
    const wrapper = mount(YdSourcePanel, {
      props: {
        visible: true,
        sources: [{ title: "来源一", url: "https://a.example" }, null as never],
      },
      attachTo: document.body,
    });
    expect(wrapper.findAll(".yd-source-panel__item").length).toBe(1);
    expect(wrapper.findAll(".yd-source-panel__item-title")[0].text()).toContain("来源一");
    wrapper.unmount();
  });

  test("artifacts-panel：artifacts 含 null 项时不崩，合法产物照常渲染", () => {
    const wrapper = mount(YdArtifactsPanel, {
      props: {
        artifacts: [
          { id: "a1", title: "产物一", type: "markdown", content: "# hi" },
          null as never,
        ],
      },
    });
    expect(wrapper.findAll(".yd-artifacts-panel__tab").length).toBe(1);
    expect(wrapper.findAll(".yd-artifacts-panel__tab-title")[0].text()).toBe("产物一");
    wrapper.unmount();
  });

  test("anchor：items 含 null 项时不崩，合法锚点照常渲染", () => {
    const wrapper = mount(YdAnchor, {
      props: { items: [{ title: "锚点一", href: "#sec-1" }, null as never] },
    });
    expect(wrapper.findAll(".yd-anchor__link").length).toBe(1);
    expect(wrapper.findAll(".yd-anchor__title")[0].text()).toBe("锚点一");
    wrapper.unmount();
  });

  test("stepper：items 含 null 项时不崩，合法步骤照常渲染", () => {
    const wrapper = mount(YdStepper, {
      props: { current: 0, items: [{ title: "步骤一" }, null as never] },
    });
    expect(wrapper.findAll(".yd-stepper__item").length).toBe(1);
    expect(wrapper.findAll(".yd-stepper__title")[0].text()).toBe("步骤一");
    wrapper.unmount();
  });

  test("file-manager：data 含 null 项时不崩，合法文件照常渲染", () => {
    const wrapper = mount(YdFileManager, {
      props: { data: [{ id: "f1", name: "文件一", type: "file" }, null as never] },
    });
    expect(wrapper.findAll(".yd-file-manager__card-wrap").length).toBe(1);
    expect(wrapper.findAll(".yd-file-manager__card-name")[0].text()).toBe("文件一");
    wrapper.unmount();
  });

  test("chart-bar：series 含 null 项时不崩，合法系列照常绘制", async () => {
    // 图表的渲染分支要 `dataLoaded` 为真才执行，必须给齐 categories + series 并冲洗 tick；
    // 只检查「没抛错」会是假绿 —— 断言必须落在真的画出来的 rect 上。
    const wrapper = mount(YdChartBar, {
      props: { categories: ["A", "B"], series: [{ name: "s1", data: [10, 20] }, null as never] },
    });
    await nextTick();
    await nextTick();
    expect(wrapper.findAll(".yd-chart-bar__rect").length).toBe(2);
    wrapper.unmount();
  });

  test("chart-line：series 含 null 项时不崩，合法系列照常绘制", async () => {
    const wrapper = mount(YdChartLine, {
      props: {
        categories: ["A", "B"],
        series: [{ name: "s1", data: [10, 20] }, null as never],
        showPoint: true,
      },
    });
    await nextTick();
    await nextTick();
    expect(wrapper.findAll(".yd-chart-line__path").length).toBe(1);
    expect(wrapper.findAll(".yd-chart-line__point").length).toBe(2);
    wrapper.unmount();
  });

  test("flow-property-panel：validationIssues 含 null 项时不崩，合法条目照常渲染", () => {
    // `selectedNode` / `selectedConnection` 是必填 prop（可为 null）；
    // 校验区在 `v-if="selectedNode"` 之外，因此 null 节点下这段循环仍会执行。
    const wrapper = mount(YdFlowPropertyPanel, {
      props: {
        selectedNode: null,
        selectedConnection: null,
        validationIssues: [
          { ruleId: "r1", severity: "error", message: "节点缺少名称", target: "graph" },
          null as never,
        ],
      },
    });
    expect(wrapper.findAll(".yd-flow-chart__property-validation-item").length).toBe(1);
    expect(wrapper.find(".yd-flow-chart__property-validation-message").text()).toBe("节点缺少名称");
    wrapper.unmount();
  });

  test("cascader：options 顶层含 null 项时不崩，合法项照常渲染", async () => {
    const wrapper = mount(YdCascader, {
      props: {
        options: [
          { label: "浙江", value: "zj", children: [{ label: "杭州", value: "hz" }] },
          null as never,
        ],
        modelValue: ["zj"],
      },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();
    const options = document.querySelectorAll('[role="option"]');
    expect(options).toHaveLength(2);
    expect(options[0]!.textContent).toContain("浙江");
    expect(options[1]!.textContent?.trim()).toBe("杭州");
    wrapper.unmount();
  });

  test("cascader：children 含 null 项时不崩（模板列 / initActivePath / flattenOptions 三条通路）", async () => {
    // 子级 null 只归一顶层挡不住：模板第二列、`initActivePath` 的 find、
    // 搜索用的 `flattenOptions` 都会读到它。
    const wrapper = mount(YdCascader, {
      props: {
        options: [
          { label: "浙江", value: "zj", children: [{ label: "杭州", value: "hz" }, null as never] },
        ],
        modelValue: ["zj", "hz"],
        filterable: true,
      },
      attachTo: document.body,
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    await nextTick();
    const options = document.querySelectorAll('[role="option"]');
    expect(options).toHaveLength(2);
    expect(options[1]!.textContent?.trim()).toBe("杭州");

    // 搜索走 flattenOptions 递归展平：null 子项曾在此抛
    // `Cannot read properties of null (reading 'children')`（表现为未处理拒绝）
    const input = wrapper.find("input");
    await input.setValue("杭");
    await nextTick();
    const results = document.querySelectorAll('.yd-cascader__search-results [role="option"]');
    expect(results).toHaveLength(1);
    expect(results[0]!.textContent).toContain("杭州");
    wrapper.unmount();
  });

  test("tree：children 含 null 项时不崩（递归层，默认无 fieldMapping 也要过滤）", async () => {
    // 顶层过滤挡不住子级：`tree-node.ts:550` 在递归渲染时读 `child.key`，
    // 子级 null 抛 `Cannot read properties of null (reading 'key')`。
    // `normalizeTreeData` 原先在「无 fieldMapping」时提前 `return items`，递归从未执行。
    const wrapper = mount(YdTree, {
      props: {
        data: [
          { key: "1", title: "父节点", children: [{ key: "1-1", title: "子节点" }, null as never] },
        ] as never,
      },
    });
    // 用点击展开而不是 `defaultExpandedKeys`：默认展开键在 setup 期落定，
    // 那时 `nodeMap` 还没建立（第一百零七轮记录过的时机问题），childNodes 不渲染。
    const toggle = wrapper.find(".yd-tree-node__icon--toggle");
    expect(toggle.exists()).toBe(true);
    await toggle.trigger("click");
    await nextTick();
    expect(wrapper.text()).toContain("父节点");
    expect(wrapper.text()).toContain("子节点");
    wrapper.unmount();
  });

  test("file-manager：children 含 null 项时不崩（folder.vue 递归层）", async () => {
    // `file-manager.vue` 的 `data` computed 只清顶层，而 `folder.vue` 是递归渲染的，
    // `:key="c.id"` 遇到 null 项抛 `Cannot read properties of null (reading 'id')`。
    const wrapper = mount(YdFileManager, {
      props: {
        data: [
          {
            id: "d1",
            name: "文件夹",
            type: "folder",
            children: [{ id: "f1", name: "a.txt", type: "file" }, null as never],
          },
        ] as never,
      },
    });
    await nextTick();
    await nextTick();
    expect(wrapper.text()).toContain("文件夹");
    expect(wrapper.text()).toContain("a.txt");
    wrapper.unmount();
  });

  test("thought-chain：children 含 null 项时不崩（thought-item.vue 递归层）", async () => {
    // `thought-chain.vue` 的 `items` computed 只清顶层，而 `thought-item.vue`
    // 是递归渲染的，`:key="c.id"` 遇到 null 项抛 `reading 'id'`。
    const wrapper = mount(YdThoughtChain, {
      props: {
        items: [
          { id: "1", title: "父思考", children: [{ id: "1-1", title: "子思考" }, null as never] },
        ] as never,
      },
    });
    await nextTick();
    await nextTick();
    expect(wrapper.text()).toContain("父思考");
    expect(wrapper.text()).toContain("子思考");
    wrapper.unmount();
  });

  test("menu：二级子菜单含 null 项时不崩（getItemChildren 是两级渲染的唯一汇合点）", async () => {
    // menu.vue 有 6 处 `getItemChildren(item)` 调用，全部经同一个函数取数组；
    // 归一放在那里一处覆盖二级与三级。直接读 `item.children` 会抛 `reading 'key'`。
    const wrapper = mount(YdMenu, {
      props: {
        items: [
          { key: "a", label: "父菜单", children: [{ key: "a1", label: "子菜单" }, null as never] },
        ],
      },
    });
    const title = wrapper.find(".yd-menu__submenu-title");
    expect(title.exists()).toBe(true);
    await title.trigger("click");
    await nextTick();
    await nextTick();
    expect(wrapper.text()).toContain("子菜单");
    wrapper.unmount();
  });

  test("menu：子项全是 null 时不画展开箭头（归一后的长度才是判据）", async () => {
    // `hasChildren` 原读 `item.children.length > 0` —— `[null]` 长度为 1，
    // 会渲染一个点开是空的箭头。归一后必须判「过滤完还剩几个」。
    const wrapper = mount(YdMenu, {
      props: { items: [{ key: "a", label: "父菜单", children: [null as never] }] },
    });
    await nextTick();
    expect(wrapper.find(".yd-menu__submenu-title").exists()).toBe(false);
    wrapper.unmount();
  });

  test("全部合法数据不受影响（归一不吞合法项）", () => {
    const wrapper = mount(YdTimeline, {
      props: { items: [{ label: "一" }, { label: "二" }] },
    });
    expect(wrapper.findAll(".yd-timeline__item").length).toBe(2);
    wrapper.unmount();
  });
});
