/**
 * Modal / Drawer 的 `maskClosable` 运行时变更。
 *
 * 缺陷（修复前实测）：`useOverlay` 的 options 参数类型是 `MaybeRefOrGetter`，
 * 每次读取都走 `toValue`；但两个组件都传了**对象字面量**
 * `{ maskClosable: props.maskClosable }` —— 只在 setup 求值一次。
 * 于是「先禁用遮罩关闭、条件满足后放开」这类写法静默失效：
 * 遮罩点击与 Esc（`escapeClosable` 默认跟随 `maskClosable`）全部按初始值走。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdModal from "../src/components/feedback/modal/modal.vue";
import YdDrawer from "../src/components/feedback/drawer/drawer.vue";

const mounted: { unmount: () => void }[] = [];

afterEach(() => {
  for (const w of mounted.splice(0)) w.unmount();
  document.body.innerHTML = "";
});

/** happy-dom 不派发 Transition after-enter —— 手动触发（与 escape-layer.test 同一辅助） */
function fireAfterEnter(wrapper: ReturnType<typeof mount>) {
  const walk = (node: any, depth = 0): any => {
    if (!node || depth > 8) return null;
    const ss = node.component?.setupState;
    if (ss && ("onAfterEnterWrapped" in ss || "onAfterEnter" in ss)) return ss;
    return walk(node.component?.subTree ?? node.subTree, depth + 1);
  };
  const ss = walk((wrapper.vm as any).$);
  (ss?.onAfterEnterWrapped ?? ss?.onAfterEnter)?.();
}

function pressEscape() {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

function makeHost(comp: typeof YdModal | typeof YdDrawer, initialMask: boolean) {
  const Host = defineComponent({
    setup() {
      const open = ref(true);
      const mask = ref(initialMask);
      return { open, mask };
    },
    render() {
      return h(comp, {
        modelValue: this.open,
        "onUpdate:modelValue": (v: boolean) => (this.open = v),
        maskClosable: this.mask,
      });
    },
  });
  const w = mount(Host, { attachTo: document.body });
  mounted.push(w);
  return w;
}

const cases = [
  { name: "YdModal", comp: YdModal, overlay: ".yd-modal-overlay" },
  { name: "YdDrawer", comp: YdDrawer, overlay: ".yd-drawer__overlay" },
] as const;

describe.each(cases)("$name — maskClosable 运行时变更", ({ comp, overlay }) => {
  test("对照：初始 true 时遮罩点击关闭", async () => {
    const w = makeHost(comp, true);
    await nextTick();
    (document.querySelector(overlay) as HTMLElement).click();
    await nextTick();
    expect((w.vm as unknown as { open: boolean }).open).toBe(false);
  });

  test("false → true 后遮罩点击生效", async () => {
    const w = makeHost(comp, false);
    await nextTick();
    const vm = w.vm as unknown as { open: boolean; mask: boolean };

    (document.querySelector(overlay) as HTMLElement).click();
    await nextTick();
    expect(vm.open).toBe(true);

    vm.mask = true;
    await nextTick();
    (document.querySelector(overlay) as HTMLElement).click();
    await nextTick();
    expect(vm.open).toBe(false);
  });

  test("false → true 后 Esc 生效（escapeClosable 跟随 maskClosable）", async () => {
    const w = makeHost(comp, false);
    await nextTick();
    fireAfterEnter(w);
    const vm = w.vm as unknown as { open: boolean; mask: boolean };

    pressEscape();
    await nextTick();
    expect(vm.open).toBe(true);

    vm.mask = true;
    await nextTick();
    pressEscape();
    await nextTick();
    expect(vm.open).toBe(false);
  });

  test("true → false 后遮罩点击与 Esc 都不再关闭", async () => {
    const w = makeHost(comp, true);
    await nextTick();
    fireAfterEnter(w);
    const vm = w.vm as unknown as { open: boolean; mask: boolean };

    vm.mask = false;
    await nextTick();
    (document.querySelector(overlay) as HTMLElement).click();
    await nextTick();
    expect(vm.open).toBe(true);

    pressEscape();
    await nextTick();
    expect(vm.open).toBe(true);
  });
});
