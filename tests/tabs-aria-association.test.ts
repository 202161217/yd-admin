/**
 * YdTabs 的 tab ↔ tabpanel 双向关联（第四十轮）。
 *
 * WAI-ARIA tabs 模式要求：`tab[aria-controls]` 指向 panel id，
 * `panel[aria-labelledby]` 指向当前激活 tab 的 id。
 * 修复前实测：两者 id 都是 `undefined`，`aria-controls` / `aria-labelledby` 全缺 ——
 * 读屏用户切 tab 时不知道内容区属于哪个标签页，panel 也没有可访问名。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";

function mountTabs(props: Record<string, unknown> = {}, withContent = true) {
  return mount(
    defineComponent({
      setup() {
        return () =>
          h(
            YdTabs,
            {
              modelValue: "b",
              items: [
                { key: "a", label: "标签甲" },
                { key: "b", label: "标签乙" },
              ],
              ...props,
            },
            withContent ? { default: () => h("div", { class: "panel-body" }, "内容") } : undefined,
          );
      },
    }),
    { attachTo: document.body },
  );
}

describe("YdTabs 的 tab ↔ panel 关联", () => {
  test("每个 tab 都有 id，且 aria-controls 指向 panel", async () => {
    const wrapper = mountTabs();
    await nextTick();

    const panel = wrapper.find('[role="tabpanel"]');
    expect(panel.exists(), "有插槽内容时应渲染 tabpanel").toBe(true);
    const panelId = panel.attributes("id");
    expect(panelId, "tabpanel 必须有 id 供 aria-controls 指向").toBeTruthy();

    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs.length).toBe(2);
    for (const t of tabs) {
      expect(t.attributes("id"), `tab「${t.text()}」必须有 id`).toBeTruthy();
      expect(
        t.attributes("aria-controls"),
        `tab「${t.text()}」的 aria-controls 必须指向 panel`,
      ).toBe(panelId);
    }
    wrapper.unmount();
  });

  test("panel 的 aria-labelledby 指向当前激活 tab", async () => {
    const wrapper = mountTabs();
    await nextTick();

    const panel = wrapper.find('[role="tabpanel"]');
    const activeTab = wrapper.find('[role="tab"][aria-selected="true"]');
    expect(activeTab.exists()).toBe(true);
    expect(panel.attributes("aria-labelledby"), "panel 必须由激活 tab 命名").toBe(
      activeTab.attributes("id"),
    );
    wrapper.unmount();
  });

  test("切换激活 tab 后 aria-labelledby 跟着换（不是写死首个）", async () => {
    const wrapper = mountTabs({ modelValue: "a" });
    await nextTick();
    const firstLabel = wrapper.find('[role="tabpanel"]').attributes("aria-labelledby");
    expect(firstLabel).toBe(wrapper.find('[role="tab"][aria-selected="true"]').attributes("id"));

    await wrapper.setProps({ modelValue: "b" });
    await nextTick();
    const secondLabel = wrapper.find('[role="tabpanel"]').attributes("aria-labelledby");
    expect(secondLabel).not.toBe(firstLabel);
    expect(secondLabel).toBe(wrapper.find('[role="tab"][aria-selected="true"]').attributes("id"));
    wrapper.unmount();
  });

  test("id 由 tab.key 派生：关闭前面一个 tab 后剩下的 id 不变", async () => {
    const wrapper = mountTabs();
    await nextTick();
    const idBefore = wrapper.find('[data-key="b"]').attributes("id");

    await wrapper.setProps({
      items: [{ key: "b", label: "标签乙" }],
    });
    await nextTick();
    const idAfter = wrapper.find('[data-key="b"]').attributes("id");
    expect(idAfter, "id 不能随索引漂移，否则 aria 关联会指向错元素").toBe(idBefore);
    expect(idAfter).toContain("b");
    wrapper.unmount();
  });

  test("两个 YdTabs 实例的 id 不冲突", async () => {
    const wrapper = mount(
      defineComponent({
        setup() {
          const items = [
            { key: "a", label: "A" },
            { key: "b", label: "B" },
          ];
          return () =>
            h("div", [
              h(YdTabs, { modelValue: "a", items }, { default: () => h("div", "一") }),
              h(YdTabs, { modelValue: "a", items }, { default: () => h("div", "二") }),
            ]);
        },
      }),
      { attachTo: document.body },
    );
    await nextTick();

    const tabIds = wrapper.findAll('[role="tab"]').map((t) => t.attributes("id"));
    const panelIds = wrapper.findAll('[role="tabpanel"]').map((p) => p.attributes("id"));
    expect(new Set(tabIds).size, "同页两个 YdTabs 的 tab id 必须唯一").toBe(tabIds.length);
    expect(new Set(panelIds).size, "同页两个 YdTabs 的 panel id 必须唯一").toBe(panelIds.length);
    wrapper.unmount();
  });

  test("noContent 时不渲染 panel，tab 也不挂 aria-controls", async () => {
    const wrapper = mountTabs({ noContent: true });
    await nextTick();
    expect(wrapper.find('[role="tabpanel"]').exists()).toBe(false);
    for (const t of wrapper.findAll('[role="tab"]')) {
      expect(
        t.attributes("aria-controls"),
        "没有 panel 时 aria-controls 指向空 id 是悬空引用",
      ).toBeUndefined();
    }
    wrapper.unmount();
  });

  test("默认（无插槽内容）仍渲染空 panel，tab 的 aria-controls 与之对齐", async () => {
    // `YdTabContent` 内部有 `<slot />`，只要不是 noContent 就一定渲染 panel
    // （消费者没传内容时是一个空容器）。aria 关联必须与这个真实行为一致。
    const wrapper = mountTabs({}, false);
    await nextTick();
    const panel = wrapper.find('[role="tabpanel"]');
    expect(panel.exists()).toBe(true);
    expect(wrapper.find('[role="tab"]').attributes("aria-controls")).toBe(panel.attributes("id"));
    wrapper.unmount();
  });

  test("独立使用 YdTabBar（无 id 前缀）保持旧输出，不产生半截关联", async () => {
    const wrapper = mount(YdTabBar, {
      props: {
        tabs: [
          { key: "a", label: "A" },
          { key: "b", label: "B" },
        ],
        modelValue: "a",
      },
    });
    await nextTick();
    const tab = wrapper.find('[role="tab"]');
    expect(tab.exists()).toBe(true);
    expect(tab.attributes("id"), "无前缀时不应生成 id").toBeUndefined();
    expect(tab.attributes("aria-controls"), "无 panel 时不应生成 aria-controls").toBeUndefined();
    wrapper.unmount();
  });

  test("虚拟滚动分支（>10 个 tab）同样带 id 与 aria-controls", async () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ key: `t${i}`, label: `T${i}` }));
    const wrapper = mountTabs({
      virtualScroll: true,
      itemHeight: 32,
      items: many,
      modelValue: "t0",
    });
    await nextTick();

    const panel = wrapper.find('[role="tabpanel"]');
    expect(panel.exists()).toBe(true);
    const panelId = panel.attributes("id");

    const tabs = wrapper.findAll('[role="tab"]');
    expect(tabs.length, "虚拟分支应渲染出可见 tab").toBeGreaterThan(0);
    for (const t of tabs) {
      expect(t.attributes("id"), "虚拟分支的 tab 也必须有 id").toBeTruthy();
      expect(t.attributes("aria-controls")).toBe(panelId);
    }
    expect(panel.attributes("aria-labelledby")).toBe(
      wrapper.find('[role="tab"][aria-selected="true"]').attributes("id"),
    );
    wrapper.unmount();
  });
});
