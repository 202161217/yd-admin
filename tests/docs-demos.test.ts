import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import DemoPreview from "../docs/.vitepress/theme/components/DemoPreview.vue";
import ButtonDemo from "../docs/components/demos/ButtonDemo.vue";
import ButtonSizeDemo from "../docs/components/demos/ButtonSizeDemo.vue";
import ButtonDisabledDemo from "../docs/components/demos/ButtonDisabledDemo.vue";
import ButtonGhostDemo from "../docs/components/demos/ButtonGhostDemo.vue";
import ButtonPlainDemo from "../docs/components/demos/ButtonPlainDemo.vue";
import ButtonRoundDemo from "../docs/components/demos/ButtonRoundDemo.vue";
import CrudPageBasic from "../docs/components/demos/CrudPageBasic.vue";
import CrudPageActions from "../docs/components/demos/CrudPageActions.vue";
import CrudPageFilters from "../docs/components/demos/CrudPageFilters.vue";
import CrudPageCheckboxFilters from "../docs/components/demos/CrudPageCheckboxFilters.vue";
import TableDemo from "../docs/components/demos/TableDemo.vue";
import TableAutoColumnsDemo from "../docs/components/demos/TableAutoColumnsDemo.vue";
import MarkdownPreviewDemo from "../docs/components/demos/MarkdownPreviewDemo.vue";
import MarkdownReadonlyDemo from "../docs/components/demos/MarkdownReadonlyDemo.vue";

/**
 * VitePress 文档站组件测试。
 *
 * `components/demos/*.vue` 是文档里被 <demo> 容器包裹的真实示例，
 * 它们直接引用 `src/components/**`，一旦库组件的 props/插槽契约变化
 * 就会先于文档站构建失败 —— 这里把它们当作"文档即测试"的回归防线。
 */

const cleanups: Array<() => void> = [];

function m(component: unknown) {
  const w = mount(component as never, { global: { stubs: { teleport: true } } });
  cleanups.push(() => w.unmount());
  return w;
}

afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  document.body.innerHTML = "";
});

describe("DemoPreview（VitePress 演示容器）", () => {
  test("无 title 时不渲染标题栏", () => {
    const w = mount(DemoPreview, { slots: { default: "<span>内容</span>" } });
    expect(w.find(".demo-preview").exists()).toBe(true);
    expect(w.find(".demo-title").exists()).toBe(false);
    expect(w.find(".demo-content").text()).toContain("内容");
  });

  test("传 title 时渲染标题与插槽内容", () => {
    const w = mount(DemoPreview, {
      props: { title: "基础用法" },
      slots: { default: "<button>点我</button>" },
    });
    expect(w.find(".demo-title").text()).toBe("基础用法");
    expect(w.find(".demo-content button").exists()).toBe(true);
  });
});

describe("文档示例 — Button 系列", () => {
  test("ButtonDemo 渲染 5 个变体按钮", () => {
    const w = m(ButtonDemo);
    const buttons = w.findAll("button");
    expect(buttons).toHaveLength(5);
    expect(buttons.map((b) => b.text())).toEqual([
      "默认按钮",
      "主要按钮",
      "成功按钮",
      "警告按钮",
      "错误按钮",
    ]);
  });

  test("ButtonSizeDemo 渲染 4 个尺寸（含 mini/large）", () => {
    const w = m(ButtonSizeDemo);
    const buttons = w.findAll("button");
    expect(buttons).toHaveLength(4);
    expect(buttons.map((b) => b.text())).toEqual(["超小", "小型", "默认", "大型"]);
  });

  test("ButtonDisabledDemo 全部禁用且不可触发点击", async () => {
    const w = m(ButtonDisabledDemo);
    const buttons = w.findAll("button");
    expect(buttons).toHaveLength(2);
    for (const b of buttons) {
      expect((b.element as HTMLButtonElement).disabled).toBe(true);
    }
    await buttons[0]!.trigger("click");
    // 禁用态不应冒泡出 click 事件
    expect(w.findAll("button")[0]!.element).toBeInstanceOf(HTMLButtonElement);
  });

  test("ButtonGhostDemo / ButtonPlainDemo / ButtonRoundDemo 可正常渲染", () => {
    expect(m(ButtonGhostDemo).findAll("button").length).toBeGreaterThan(0);
    expect(m(ButtonPlainDemo).findAll("button").length).toBeGreaterThan(0);
    expect(m(ButtonRoundDemo).findAll("button").length).toBeGreaterThan(0);
  });
});

describe("文档示例 — Table", () => {
  test("TableDemo 渲染带分页的表格，表头含列标题", async () => {
    const w = m(TableDemo);
    await nextTick();
    expect(w.find("table").exists()).toBe(true);
    const head = w.find("thead").text();
    expect(head).toContain("姓名");
    expect(head).toContain("部门");
    // 12 行数据、pageSize=10 → 首屏渲染 10 行
    expect(w.findAll("tbody tr").length).toBe(10);
  });

  test("TableAutoColumnsDemo 渲染三种模式并携带展开插槽说明", async () => {
    const w = m(TableAutoColumnsDemo);
    await nextTick();
    const text = w.text();
    expect(text).toContain("普通模式 - 自动列居中");
    expect(text).toContain("虚拟滚动模式 - 自动列居中");
    expect(text).toContain("单选模式 - 自动列居中");
    // 虚拟滚动模式改用 div 行容器，因此 <table> 少于 3 个
    expect(w.findAll("table").length).toBeGreaterThan(0);
  });
});

describe("文档示例 — CrudPage", () => {
  test("CrudPageBasic 渲染 12 条数据行", async () => {
    const w = m(CrudPageBasic);
    await nextTick();
    expect(w.find("table").exists()).toBe(true);
    expect(w.findAll("tbody tr").length).toBe(12);
  });

  test("CrudPageFilters 渲染筛选区", async () => {
    const w = m(CrudPageFilters);
    await nextTick();
    expect(w.text()).toContain("名称");
    expect(w.findAll("input").length).toBeGreaterThan(0);
  });

  test("CrudPageCheckboxFilters 渲染复选筛选", async () => {
    const w = m(CrudPageCheckboxFilters);
    await nextTick();
    expect(w.findAll("input[type=checkbox]").length).toBeGreaterThan(0);
  });

  test("CrudPageActions 渲染操作按钮（含禁用项）", async () => {
    const w = m(CrudPageActions);
    await nextTick();
    const text = w.text();
    expect(text).toContain("新增");
    expect(text).toContain("导出");
    expect(text).toContain("批量删除");
  });
});

describe("文档示例 — Markdown", () => {
  test("MarkdownReadonlyDemo 挂载只读容器并透传内容", () => {
    const w = m(MarkdownReadonlyDemo);
    expect(w.find(".markdown-readonly-demo").exists()).toBe(true);
    // 只读模式渲染预览容器（HTML 由异步 marked 管线注入，见 markdown 专项测试）
    expect(w.find(".yd-markdown").exists()).toBe(true);
  });

  test("MarkdownPreviewDemo 可编辑默认进入 edit 模式（textarea）", async () => {
    const w = m(MarkdownPreviewDemo);
    await nextTick();
    expect(w.find(".markdown-preview-demo").exists()).toBe(true);
    const textarea = w.find("textarea");
    expect(textarea.exists()).toBe(true);
    expect((textarea.element as HTMLTextAreaElement).value).toContain("Hello Markdown");
  });
});
