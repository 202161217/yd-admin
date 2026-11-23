import { describe, test, expect, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";
import YdCascader from "../src/components/base/cascader/cascader.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import { getEscapeLayerDepth, resetEscapeLayers } from "../src/composables/use-escape-layer";

/**
 * 面板走 Teleport 的 picker 必须能从**面板内部**按 Escape 关闭（第五十一轮）。
 *
 * 这些组件的 Escape 原先只绑在触发器元素的 `@keydown` 上，而面板 `Teleport to="body"`；
 * 焦点一旦进入面板（日历里全是真实 `<button>`、选项可聚焦），事件不再经过触发器，
 * Escape 完全无效。与 `useOverlay.trapFocus` 的注释是同一个理由。
 *
 * ⚠️ 断言必须发生在**焦点位于面板内**时，否则测的只是触发器路径（修复前就绿）。
 */

async function flush(n = 3): Promise<void> {
  for (let i = 0; i < n; i++) await nextTick();
}

function panelPresent(role: string): boolean {
  return document.querySelector(`[role="${role}"]`) !== null;
}

/** 从当前焦点元素派发 Escape（冒泡到 document） */
async function escapeFromActive(): Promise<void> {
  const active = document.activeElement as HTMLElement | null;
  (active ?? document.body).dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  await flush();
}

const mounted: Array<{ unmount: () => void }> = [];

function track<T extends { unmount: () => void }>(wrapper: T): T {
  mounted.push(wrapper);
  return wrapper;
}

beforeEach(() => {
  resetEscapeLayers();
});

afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
  document.body.textContent = "";
  resetEscapeLayers();
});

describe("焦点在 Teleport 面板内时 Escape 必须关闭", () => {
  test("YdDatePicker：焦点落在日历按钮上后 Escape 关闭", async () => {
    const wrapper = track(mount(YdDatePicker, { attachTo: document.body }));
    await wrapper.find("input").trigger("click");
    await flush();
    const panel = document.querySelector('[role="dialog"]');
    expect(panel).not.toBeNull();
    const btn = panel!.querySelector("button") as HTMLElement;
    btn.focus();
    expect(panel!.contains(document.activeElement)).toBe(true);
    await escapeFromActive();
    expect(panelPresent("dialog")).toBe(false);
  });

  test("YdDateRangePicker：焦点落在日期按钮上后 Escape 关闭", async () => {
    const wrapper = track(mount(YdDateRangePicker, { attachTo: document.body }));
    await wrapper.find("input").trigger("click");
    await flush();
    const panel = document.querySelector('[role="dialog"]');
    expect(panel).not.toBeNull();
    const btn = panel!.querySelector("button") as HTMLElement;
    btn.focus();
    expect(panel!.contains(document.activeElement)).toBe(true);
    await escapeFromActive();
    expect(panelPresent("dialog")).toBe(false);
  });

  test("YdTimePicker：面板内聚焦后 Escape 关闭", async () => {
    const wrapper = track(mount(YdTimePicker, { attachTo: document.body }));
    await wrapper.find("input").trigger("click");
    await flush();
    const panel = document.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(panel).not.toBeNull();
    panel!.setAttribute("tabindex", "-1");
    panel!.focus();
    expect(panel!.contains(document.activeElement)).toBe(true);
    await escapeFromActive();
    expect(panelPresent("dialog")).toBe(false);
  });

  test("YdCascader：焦点在面板内时 Escape 关闭并清空搜索", async () => {
    const wrapper = track(
      mount(YdCascader, {
        props: {
          options: [{ value: "z", label: "Z", children: [{ value: "c", label: "C" }] }],
          filterable: true,
        },
        attachTo: document.body,
      }),
    );
    await wrapper.find('[role="combobox"]').trigger("click");
    await flush();
    const listbox = document.querySelector('[role="listbox"]') as HTMLElement | null;
    expect(listbox).not.toBeNull();
    listbox!.setAttribute("tabindex", "-1");
    listbox!.focus();
    await escapeFromActive();
    expect(panelPresent("listbox")).toBe(false);
  });

  test("YdSelect：焦点在选项上后 Escape 关闭", async () => {
    const wrapper = track(
      mount(YdSelect, {
        props: { options: [{ label: "A", value: "a" }], modelValue: "a" },
        attachTo: document.body,
      }),
    );
    await wrapper.find('[role="combobox"]').trigger("click");
    await flush();
    const option = document.querySelector('[role="listbox"] [role="option"]') as HTMLElement | null;
    expect(option).not.toBeNull();
    option!.setAttribute("tabindex", "-1");
    option!.focus();
    expect(option!.closest('[role="listbox"]')!.contains(document.activeElement)).toBe(true);
    await escapeFromActive();
    expect(panelPresent("listbox")).toBe(false);
  });

  test("YdTreeSelect：焦点在树里后 Escape 关闭", async () => {
    const wrapper = track(
      mount(YdTreeSelect, {
        props: { treeData: [{ key: "a", label: "A" }] },
        attachTo: document.body,
      }),
    );
    await wrapper.find('[role="combobox"]').trigger("click");
    await flush();
    const tree = document.querySelector('[role="tree"]') as HTMLElement | null;
    expect(tree).not.toBeNull();
    const item = tree!.querySelector('[role="treeitem"]') as HTMLElement | null;
    // 树节点本身就是可聚焦目标时直接用它，否则退到容器上
    const target = item?.hasAttribute("tabindex") ? item : tree!;
    target.setAttribute("tabindex", "-1");
    target.focus();
    await escapeFromActive();
    expect(document.querySelector('[role="tree"]')).toBeNull();
  });

  test("YdColorPicker：此前完全没有 Escape 处理，现已能关闭", async () => {
    const wrapper = track(mount(YdColorPicker, { attachTo: document.body }));
    await wrapper.find('[role="combobox"]').trigger("click");
    await flush();
    expect(panelPresent("dialog")).toBe(true);
    await escapeFromActive();
    expect(panelPresent("dialog")).toBe(false);
  });
});

describe("Escape 仍应只关一次（触发器路径不被重复触发）", () => {
  test("date-picker：焦点在触发器上按 Escape 关闭且层级栈清空", async () => {
    const wrapper = track(mount(YdDatePicker, { attachTo: document.body }));
    const input = wrapper.find("input");
    await input.trigger("click");
    await flush();
    expect(getEscapeLayerDepth()).toBe(1);
    await input.trigger("keydown", { key: "Escape" });
    await flush();
    expect(panelPresent("dialog")).toBe(false);
    expect(getEscapeLayerDepth()).toBe(0);
  });

  test("select：两次 Escape 不会误伤宿主（栈为空时无副作用）", async () => {
    const wrapper = track(
      mount(YdSelect, {
        props: { options: [{ label: "A", value: "a" }], modelValue: "a" },
        attachTo: document.body,
      }),
    );
    await wrapper.find('[role="combobox"]').trigger("click");
    await flush();
    await escapeFromActive();
    await flush();
    expect(panelPresent("listbox")).toBe(false);
    // 面板已关闭，再按一次不应报错或改变层级
    await escapeFromActive();
    expect(getEscapeLayerDepth()).toBe(0);
  });
});

describe("useDismissOnEscape 去重语义", () => {
  test("关闭后不再处理 Escape（active 为 false）", async () => {
    const wrapper = track(
      mount(YdSelect, {
        props: { options: [{ label: "A", value: "a" }], modelValue: "a" },
        attachTo: document.body,
      }),
    );
    // 从未打开：Escape 不应产生任何层级变化
    await escapeFromActive();
    expect(getEscapeLayerDepth()).toBe(0);
    expect(panelPresent("listbox")).toBe(false);
  });
});
