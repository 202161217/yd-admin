/**
 * YdMcpPanel 测试（I4 / W5-2）—— 工具清单渲染、开关交互（v-model）、
 * loading / empty 态、refresh 事件与作用域插槽。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdMcpPanel from "../src/components/base/mcp-panel/mcp-panel.vue";
import type { McpTool } from "../src/composables/use-mcp";

const tools: McpTool[] = [
  { name: "mcp__fs__read", description: "读取文件内容" },
  { name: "mcp__web__search" },
];

describe("YdMcpPanel", () => {
  test("渲染工具名与描述、计数", () => {
    const wrapper = mount(YdMcpPanel, { props: { tools, modelValue: [] } });
    expect(wrapper.text()).toContain("mcp__fs__read");
    expect(wrapper.text()).toContain("读取文件内容");
    expect(wrapper.text()).toContain("mcp__web__search");
    expect(wrapper.text()).toContain("2 个工具");
  });

  test("开关：点击切换并同步 v-model 与 toggle 事件", async () => {
    const wrapper = mount(YdMcpPanel, { props: { tools, modelValue: [] } });
    const switches = wrapper.findAll('[role="switch"]');
    expect(switches.length).toBe(2);
    expect(switches[0].attributes("aria-checked")).toBe("false");

    await switches[0].trigger("click");
    expect(wrapper.emitted("update:modelValue")![0]).toEqual([["mcp__fs__read"]]);
    expect(wrapper.emitted("toggle")![0]).toEqual(["mcp__fs__read", true]);

    // 受控回填后再点一次 → 移除
    await wrapper.setProps({ modelValue: ["mcp__fs__read"] });
    await wrapper.findAll('[role="switch"]')[0].trigger("click");
    expect(wrapper.emitted("update:modelValue")![1]).toEqual([[]]);
    expect(wrapper.emitted("toggle")![1]).toEqual(["mcp__fs__read", false]);
  });

  test("aria-checked 反映受控启用态", () => {
    const wrapper = mount(YdMcpPanel, { props: { tools, modelValue: ["mcp__fs__read"] } });
    const sw = wrapper.findAll('[role="switch"]');
    expect(sw[0].attributes("aria-checked")).toBe("true");
    expect(sw[0].classes()).toContain("is-on");
    expect(sw[1].attributes("aria-checked")).toBe("false");
  });

  test("loading 态隐藏列表与计数", () => {
    const wrapper = mount(YdMcpPanel, { props: { tools, loading: true } });
    expect(wrapper.find(".yd-mcp-panel__list").exists()).toBe(false);
    expect(wrapper.find(".yd-mcp-panel__loading").exists()).toBe(true);
    expect(wrapper.find(".yd-mcp-panel__count").exists()).toBe(false);
  });

  test("空态文案与 empty 插槽", () => {
    const wrapper = mount(YdMcpPanel, { props: { tools: [] } });
    expect(wrapper.find(".yd-mcp-panel__empty").text()).toBe("暂无可用工具");
    const scoped = mount(YdMcpPanel, {
      props: { tools: [] },
      slots: { empty: "<p>nope</p>" },
    });
    expect(scoped.find(".yd-mcp-panel__empty").text()).toBe("nope");
  });

  test("refreshable 控制刷新按钮与事件", async () => {
    const on = mount(YdMcpPanel, { props: { tools } });
    await on.find(".yd-mcp-panel__refresh").trigger("click");
    expect(on.emitted("refresh")).toHaveLength(1);

    const off = mount(YdMcpPanel, { props: { tools, refreshable: false } });
    expect(off.find(".yd-mcp-panel__refresh").exists()).toBe(false);
  });

  test("tool 作用域插槽覆盖默认开关并携带 enabled", () => {
    const wrapper = mount(YdMcpPanel, {
      props: { tools, modelValue: ["mcp__fs__read"] },
      slots: {
        tool: `<template #tool="{ tool, enabled }">
          <span class="custom-row">{{ tool.name }}:{{ enabled }}</span>
        </template>`,
      },
    });
    const rows = wrapper.findAll(".custom-row");
    expect(rows.length).toBe(2);
    expect(rows[0].text()).toBe("mcp__fs__read:true");
    expect(rows[1].text()).toBe("mcp__web__search:false");
    // 默认开关被替换
    expect(wrapper.findAll('[role="switch"]').length).toBe(0);
  });
});
