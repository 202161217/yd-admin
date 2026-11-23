/**
 * `YdModal` / `YdDrawer` 暴露的 `open()` / `close()` 必须与受控状态同步。
 *
 * 原实现直接写内部 `visibleValue`，绕过 `useOverlay` 的 v-model 同步与滚动锁：
 * ① 父组件的 `modelValue` 仍是 `false`；② 之后父组件写 `false` 不触发
 *    `watch(modelValue)`（值没变）→ 弹窗关不掉；③ `body` 没有上锁。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdModal from "../src/components/feedback/modal/modal.vue";
import YdDrawer from "../src/components/feedback/drawer/drawer.vue";

const CASES = [
  { name: "YdModal", comp: YdModal, overlay: ".yd-modal-overlay" },
  { name: "YdDrawer", comp: YdDrawer, overlay: ".yd-drawer__overlay" },
] as const;

function mountBound(comp: unknown, overlay: string) {
  const state = ref(false);
  const instance = ref<{ open: () => void; close: () => void } | null>(null);
  const wrapper = mount(
    defineComponent({
      setup() {
        return () =>
          h(
            comp as never,
            {
              ref: instance,
              modelValue: state.value,
              "onUpdate:modelValue": (v: boolean) => (state.value = v),
              title: "T",
            },
            { default: () => "body" },
          );
      },
    }),
    { attachTo: document.body },
  );
  return { state, instance, wrapper, overlay };
}

describe.each(CASES)("$name · 暴露方法同步受控状态", ({ comp, overlay }) => {
  afterEach(() => {
    // 交给组件的 onBeforeUnmount 解锁；这里只做 DOM 清理
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  test("open() 回写 v-model 并上锁", async () => {
    const { state, instance, wrapper } = mountBound(comp, overlay);
    await nextTick();
    expect(state.value).toBe(false);

    instance.value!.open();
    await nextTick();

    expect(state.value).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    wrapper.unmount();
  });

  test("close() 回写 v-model", async () => {
    const { state, instance, wrapper } = mountBound(comp, overlay);
    await nextTick();

    instance.value!.open();
    await nextTick();
    expect(state.value).toBe(true);

    instance.value!.close();
    await nextTick();
    expect(state.value).toBe(false);
    wrapper.unmount();
  });

  test("open() 之后父组件置 false 能真正关闭", async () => {
    const { state, instance, wrapper } = mountBound(comp, overlay);
    await nextTick();

    instance.value!.open();
    await nextTick();
    expect(state.value).toBe(true);
    const inst = instance.value!;

    // 修复前：modelValue 仍是 false，父组件再写 false 不触发 watch → 关不掉
    state.value = false;
    await nextTick();
    await new Promise((r) => setTimeout(r, 20));

    // 用内部状态验证：再 open() 能重新打开，说明上一轮确实已关闭
    inst.open();
    await nextTick();
    expect(state.value).toBe(true);
    wrapper.unmount();
  });

  test("重复 open() 不重复 emit（幂等，仅一次回写）", async () => {
    const state = ref(false);
    const instance = ref<{ open: () => void } | null>(null);
    let updates = 0;
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              comp as never,
              {
                ref: instance,
                modelValue: state.value,
                "onUpdate:modelValue": (v: boolean) => {
                  updates++;
                  state.value = v;
                },
                title: "T",
              },
              { default: () => "b" },
            );
        },
      }),
      { attachTo: document.body },
    );
    await nextTick();

    instance.value!.open();
    instance.value!.open();
    await nextTick();

    expect(updates).toBe(1);
    expect(state.value).toBe(true);
    wrapper.unmount();
  });
});
