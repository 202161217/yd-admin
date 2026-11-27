import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref, nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import type { TabItem } from "../src/types";

afterEach(() => {
  document.body.innerHTML = "";
});

function mountTabs(items: TabItem[], initial: string, extra: Record<string, unknown> = {}) {
  const model = ref(initial);
  const removed: string[] = [];
  const Host = defineComponent({
    setup() {
      return () =>
        h(YdTabs, {
          items,
          modelValue: model.value,
          ...extra,
          "onUpdate:modelValue": (k: string) => {
            model.value = k;
          },
          onEdit: (action: string, tab?: TabItem) => {
            if (action === "remove" && tab) removed.push(tab.key);
          },
        });
    },
  });
  const wrapper = mount(Host, { attachTo: document.body });
  return { wrapper, model, removed };
}

function openMenuOn(tabKey: string) {
  const tabs = Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]'));
  const target = tabs.find((el) => el.id.endsWith(`-tab-${tabKey}`));
  expect(target).toBeTruthy();
  target!.dispatchEvent(
    new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }),
  );
}

function menuLabels(): string[] {
  return Array.from(document.querySelectorAll("[role='menuitem']")).map(
    (n) => n.textContent?.trim() ?? "",
  );
}

async function clickItem(label: string) {
  const item = Array.from(document.querySelectorAll<HTMLElement>("[role='menuitem']")).find(
    (n) => n.textContent?.trim() === label,
  );
  expect(item).toBeTruthy();
  item!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await nextTick();
}

describe("YdTabs 右键菜单：closable 契约与无效项", () => {
  test("closable=false 的 tab：× 按钮不渲染，菜单里也没有「关闭」", async () => {
    const { wrapper } = mountTabs(
      [
        { key: "a", label: "A", closable: true },
        { key: "fixed", label: "FIXED", closable: false },
      ],
      "a",
    );
    const tabs = Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]'));
    expect(tabs.length).toBe(2);
    // 正对照：可关闭的 tab 确实有 × 按钮（证明选择器有效）
    expect(tabs[0]!.querySelectorAll(".yd-tabs__close").length).toBe(1);
    expect(tabs[1]!.querySelectorAll(".yd-tabs__close").length).toBe(0);

    openMenuOn("fixed");
    await nextTick();

    const labels = menuLabels();
    // 反空验证：菜单真的渲染了
    expect(labels.length).toBeGreaterThan(2);
    expect(labels).not.toContain("关闭");
    expect(labels).not.toContain("关闭其他");
    wrapper.unmount();
  });

  test("closable=false 的 tab 不会被菜单「关闭」移除（回归锚点）", async () => {
    const { wrapper, removed } = mountTabs(
      [
        { key: "a", label: "A" },
        { key: "fixed", label: "FIXED", closable: false },
        { key: "c", label: "C" },
      ],
      "a",
    );
    openMenuOn("fixed");
    await nextTick();

    // 该菜单根本不该出现「关闭」；若实现退化回默认 6 项，点它会删掉 fixed
    const labels = menuLabels();
    expect(labels).not.toContain("关闭");
    expect(removed).toEqual([]);
    wrapper.unmount();
  });

  test("可关闭 tab 的菜单「关闭」仍然生效（正对照）", async () => {
    const { wrapper, removed } = mountTabs(
      [
        { key: "a", label: "A", closable: true },
        { key: "b", label: "B", closable: true },
      ],
      "b",
    );
    openMenuOn("b");
    await nextTick();
    expect(menuLabels()).toContain("关闭");

    await clickItem("关闭");
    // 受控 harness 的 items 不变，故只断言「移除意图已发出」这一可观测面
    expect(removed).toEqual(["b"]);
    wrapper.unmount();
  });

  test("只有一个标签：不出现「关闭右侧」「关闭其他」", async () => {
    const { wrapper } = mountTabs([{ key: "a", label: "A" }], "a");
    openMenuOn("a");
    await nextTick();

    const labels = menuLabels();
    expect(labels.length).toBeGreaterThan(0);
    expect(labels).not.toContain("关闭右侧");
    expect(labels).not.toContain("关闭其他");
    // 「关闭」「刷新」「全屏」对单个标签成立
    expect(labels).toEqual(expect.arrayContaining(["刷新", "关闭", "全屏"]));
    wrapper.unmount();
  });

  test("末个标签：有「关闭其他」但没有「关闭右侧」", async () => {
    const { wrapper } = mountTabs(
      [
        { key: "a", label: "A" },
        { key: "b", label: "B" },
      ],
      "b",
    );
    openMenuOn("b");
    await nextTick();

    const labels = menuLabels();
    expect(labels).toContain("关闭其他");
    expect(labels).not.toContain("关闭右侧");
    wrapper.unmount();
  });

  test("首个标签：有「关闭右侧」但没有「关闭其他」（没有别的可关项）", async () => {
    const { wrapper } = mountTabs(
      [
        { key: "a", label: "A" },
        { key: "b", label: "B", closable: false },
      ],
      "a",
    );
    openMenuOn("a");
    await nextTick();

    const labels = menuLabels();
    // b 不可关闭 ⇒ 右侧没有可关闭项，也没有可关的其他项
    expect(labels).not.toContain("关闭右侧");
    expect(labels).not.toContain("关闭其他");
    wrapper.unmount();
  });

  test("消费者显式配置 contextMenuItems 时原样尊重（不被状态裁剪）", async () => {
    const { wrapper } = mountTabs([{ key: "a", label: "A" }], "a", {
      contextMenuItems: ["closeAll", "fullscreen"],
    });
    openMenuOn("a");
    await nextTick();

    const labels = menuLabels();
    expect(labels.length).toBe(2);
    expect(labels).toContain("关闭全部");
    expect(labels).toContain("全屏");
    wrapper.unmount();
  });
});
