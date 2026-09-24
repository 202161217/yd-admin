/**
 * usePopper 表征测试 — 锁死显隐/触发/受控逻辑，保证重构前后行为一致。
 */
import { expect, test, describe } from "vite-plus/test";
import { defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";
import { usePopper } from "../src/composables/use-popper";

/** 在组件 setup 内运行 composable 并返回其返回值（onUnmounted 才能正确注册） */
function withSetup(factory: () => any) {
  let result: any;
  const Comp = defineComponent({
    setup() {
      result = factory();
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api: result, wrapper };
}

const wait = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

describe("usePopper visible state", () => {
  test("starts hidden", () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "hover", delay: () => 0 }));
    expect(api.visible.value).toBe(false);
  });

  test("hover: show() opens after delay, hide() closes immediately", async () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "hover", delay: () => 0 }));
    api.onMouseEnter();
    await wait(0);
    expect(api.visible.value).toBe(true);
    api.onMouseLeave();
    expect(api.visible.value).toBe(false);
  });

  test("hover mouse leave while not hover trigger does nothing", () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "click", delay: () => 0 }));
    api.onMouseLeave();
    expect(api.visible.value).toBe(false);
  });

  test("click trigger toggles visibility (no delay)", () => {
    const { api } = withSetup(() =>
      usePopper({ trigger: () => "click", delay: () => 0, clickOpenDelay: false }),
    );
    api.onTriggerClick();
    expect(api.visible.value).toBe(true);
    api.onTriggerClick();
    expect(api.visible.value).toBe(false);
  });

  test("click trigger with clickOpenDelay uses toggle() (delay path)", async () => {
    const { api } = withSetup(() =>
      usePopper({ trigger: () => "click", delay: () => 0, clickOpenDelay: true }),
    );
    api.onTriggerClick();
    await wait(0);
    expect(api.visible.value).toBe(true);
    api.onTriggerClick();
    await wait(0);
    expect(api.visible.value).toBe(false);
  });

  test("setVisible toggles directly", () => {
    const { api } = withSetup(() => usePopper({ trigger: () => "manual", delay: () => 0 }));
    api.setVisible(true);
    expect(api.visible.value).toBe(true);
    api.setVisible(false);
    expect(api.visible.value).toBe(false);
  });
});

describe("usePopper controlled mode", () => {
  test("reflects getControlledValue and routes setVisible through emitVisible", () => {
    const controlledVal = ref(false);
    const { api } = withSetup(() =>
      usePopper({
        trigger: () => "click",
        delay: () => 0,
        getControlled: () => true,
        getControlledValue: () => controlledVal.value,
        emitVisible: (v: boolean) => {
          controlledVal.value = v;
        },
      }),
    );
    expect(api.visible.value).toBe(false);
    api.setVisible(true);
    expect(controlledVal.value).toBe(true);
    expect(api.visible.value).toBe(true);
  });
});

describe("usePopper callbacks", () => {
  test("onShow/onHide fire on transitions", () => {
    let shown = 0;
    let hidden = 0;
    const { api } = withSetup(() =>
      usePopper({
        trigger: () => "manual",
        delay: () => 0,
        onShow: () => shown++,
        onHide: () => hidden++,
      }),
    );
    api.setVisible(true);
    api.setVisible(false);
    expect(shown).toBe(1);
    expect(hidden).toBe(1);
  });
});

describe("usePopper interactive hover", () => {
  test("popup mouse enter keeps open when interactiveHover set (hover trigger)", async () => {
    const { api } = withSetup(() =>
      usePopper({ trigger: () => "hover", delay: () => 0, interactiveHover: true }),
    );
    api.onMouseEnter();
    await wait(0);
    expect(api.visible.value).toBe(true);
    // 离开触发器但未进入气泡：进入宽限定时器，仍保持打开
    api.onMouseLeave();
    expect(api.visible.value).toBe(true);
    // 宽限结束后关闭
    await wait(0);
    expect(api.visible.value).toBe(false);
    // 重新打开后，移动到气泡内取消关闭定时器，保持打开
    api.onMouseEnter();
    await wait(0);
    expect(api.visible.value).toBe(true);
    api.onMouseLeave();
    api.onPopupMouseEnter();
    expect(api.visible.value).toBe(true);
    // 离开气泡后再次进入宽限，最终关闭
    api.onPopupMouseLeave();
    expect(api.visible.value).toBe(true);
    await wait(0);
    expect(api.visible.value).toBe(false);
  });

  test("popup mouse enter ignored when interactiveHover not set", async () => {
    const { api } = withSetup(() =>
      usePopper({ trigger: () => "hover", delay: () => 0, interactiveHover: false }),
    );
    api.onMouseEnter();
    await wait(0);
    api.onPopupMouseEnter();
    api.onMouseLeave();
    expect(api.visible.value).toBe(false);
  });
});
