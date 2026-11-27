import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref, nextTick } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import type { TabItem } from "../src/types";

const items: TabItem[] = [
  { key: "a", label: "A" },
  { key: "b", label: "B" },
  { key: "c", label: "C" },
];

/**
 * `YdTabs` 的根元素同时包住 tablist 与 tabpanel，而 keydown 只能挂在根上 ——
 * 面板内容里的按键因此会冒泡到 tablist 的键盘处理器。以下用例锁定「面板内放行」。
 *
 * 必须用受控 v-model 挂载：选中态由父级持有，未接 `update:modelValue` 时
 * 无论处理器是否误判，`modelValue` 都不会变，用例将永远通过（假绿）。
 */
function mountControlled(initial: string, closable = true) {
  const model = ref(initial);
  const removed: string[] = [];
  const Host = defineComponent({
    setup() {
      return () =>
        h(
          YdTabs,
          {
            items,
            modelValue: model.value,
            keyboardNavigation: true,
            closable,
            "onUpdate:modelValue": (k: string) => {
              model.value = k;
            },
            onEdit: (action: string, tab?: TabItem) => {
              if (action === "remove" && tab) removed.push(tab.key);
            },
          },
          { default: () => h("input", { id: "panel-input" }) },
        );
    },
  });
  const wrapper = mount(Host, { attachTo: document.body });
  return { wrapper, model, removed };
}

function panelInput(): HTMLElement {
  const el = document.getElementById("panel-input");
  expect(el).toBeTruthy();
  return el!;
}

function tabEls(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]'));
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTabs 键盘：面板内容里的按键不得被 tablist 处理器劫持", () => {
  test("面板输入框里按 Backspace 不关闭标签页", async () => {
    const { wrapper, model, removed } = mountControlled("b");
    // 正对照：面板确实渲染出来了，且输入框在其中
    expect(panelInput().closest('[role="tabpanel"]')).toBeTruthy();

    panelInput().dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }));
    await nextTick();

    expect(removed).toEqual([]);
    expect(model.value).toBe("b");
    wrapper.unmount();
  });

  test("面板输入框里按 Delete 不关闭标签页", async () => {
    const { wrapper, model, removed } = mountControlled("b");

    panelInput().dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    await nextTick();

    expect(removed).toEqual([]);
    expect(model.value).toBe("b");
    wrapper.unmount();
  });

  test("面板输入框里按方向键不切换标签（光标导航不受影响）", async () => {
    const { wrapper, model } = mountControlled("a");

    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      panelInput().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }
    await nextTick();

    expect(model.value).toBe("a");
    wrapper.unmount();
  });

  test("面板内的按键不得被 preventDefault（否则输入框行为被破坏）", async () => {
    const { wrapper } = mountControlled("a");

    const ev = new KeyboardEvent("keydown", {
      key: "Backspace",
      bubbles: true,
      cancelable: true,
    });
    panelInput().dispatchEvent(ev);
    await nextTick();

    expect(ev.defaultPrevented).toBe(false);
    wrapper.unmount();
  });

  test("正对照：焦点在 tab 上时方向键仍然切换标签", async () => {
    const { wrapper, model } = mountControlled("a");
    const els = tabEls();
    // 反空验证：必须真的有 3 个 tab
    expect(els.length).toBe(3);

    els[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await nextTick();

    expect(model.value).toBe("b");
    wrapper.unmount();
  });

  test("正对照：焦点在 tab 上时 Backspace 仍然关闭当前标签", async () => {
    const { wrapper, model, removed } = mountControlled("b");
    const els = tabEls();
    expect(els.length).toBe(3);

    els[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }));
    await nextTick();

    expect(removed).toEqual(["b"]);
    // 关闭后按 closeBehavior='select-prev' 回退到上一项
    expect(model.value).toBe("a");
    wrapper.unmount();
  });
});
