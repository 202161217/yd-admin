/**
 * useDropdown 测试 — 开关/禁用、document 点击外部关闭、menuRef 排除与卸载清理。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { defineComponent, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useDropdown } from "../src/composables/use-dropdown";
import { getActiveListenerCount } from "../src/utils/event-registry";

let currentWrapper: ReturnType<typeof mount> | null = null;

function mountDropdown() {
  const target = document.createElement("div");
  const menu = document.createElement("div");
  const outside = document.createElement("button");
  document.body.append(target, menu, outside);

  const targetRef = ref<HTMLElement | null>(target);
  const menuRef = ref<HTMLElement | null>(menu);
  const disabled = ref(false);

  const Comp = defineComponent({
    setup() {
      const dropdown = useDropdown({ targetRef, menuRef, disabled });
      return { ...dropdown };
    },
    template: `<div>dropdown</div>`,
  });
  const wrapper = mount(Comp);
  currentWrapper = wrapper;
  const vm = wrapper.vm as {
    visible: boolean;
    toggle: () => void;
    open: () => void;
    close: () => void;
  };
  return { wrapper, vm, target, menu, outside, disabled };
}

function clickOutside(el: HTMLElement) {
  el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

afterEach(() => {
  currentWrapper?.unmount();
  currentWrapper = null;
  document.body.innerHTML = "";
});

describe("useDropdown — visibility", () => {
  test("starts closed", () => {
    const { vm } = mountDropdown();
    expect(vm.visible).toBe(false);
  });

  test("toggle flips visibility", () => {
    const { vm } = mountDropdown();
    vm.toggle();
    expect(vm.visible).toBe(true);
    vm.toggle();
    expect(vm.visible).toBe(false);
  });

  test("toggle is a no-op when disabled", () => {
    const { vm, disabled } = mountDropdown();
    disabled.value = true;
    vm.toggle();
    expect(vm.visible).toBe(false);
  });

  test("open and close control visibility directly", () => {
    const { vm } = mountDropdown();
    vm.open();
    expect(vm.visible).toBe(true);
    vm.close();
    expect(vm.visible).toBe(false);
  });
});

describe("useDropdown — click outside", () => {
  test("closes when clicking outside target and menu", () => {
    const { vm, outside } = mountDropdown();
    vm.open();
    clickOutside(outside);
    expect(vm.visible).toBe(false);
  });

  test("does not close when clicking inside the target", () => {
    const { vm, target } = mountDropdown();
    vm.open();
    clickOutside(target);
    expect(vm.visible).toBe(true);
  });

  test("does not close when clicking inside the excluded menu", () => {
    const { vm, menu } = mountDropdown();
    vm.open();
    clickOutside(menu);
    expect(vm.visible).toBe(true);
  });

  test("does nothing on outside clicks while closed", () => {
    const { vm, outside } = mountDropdown();
    clickOutside(outside);
    expect(vm.visible).toBe(false);
  });

  test("unmount removes the global click subscription", () => {
    expect(getActiveListenerCount()).toBe(0);
    const { wrapper } = mountDropdown();
    expect(getActiveListenerCount()).toBe(1);
    wrapper.unmount();
    expect(getActiveListenerCount()).toBe(0);
  });
});
