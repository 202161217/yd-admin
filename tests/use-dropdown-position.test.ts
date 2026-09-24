/**
 * useDropdownPosition 测试 — 常规定位、空间不足自动翻转、可见性守卫、scroll/resize 更新与卸载清理。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useDropdownPosition } from "../src/composables/use-dropdown-position";

const originalInnerHeight = window.innerHeight;

function setViewportHeight(height: number): void {
  Object.defineProperty(window, "innerHeight", {
    value: height,
    configurable: true,
    writable: true,
  });
}

function makeTarget(): HTMLElement {
  const el = document.createElement("div");
  el.getBoundingClientRect = () =>
    ({ left: 10, right: 210, top: 0, bottom: 100, width: 200, height: 100 }) as DOMRect;
  return el;
}

function setup(options: { visible?: boolean; target?: HTMLElement | null } = {}) {
  const visibleRef = ref(options.visible ?? true);
  const targetRef = ref<HTMLElement | null | undefined>(
    options.target === undefined ? makeTarget() : options.target,
  );
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useDropdownPosition({
        targetRef,
        visibleRef,
        offset: 4,
        zIndex: "2000",
        maxHeight: 300,
      });
      slot.update = api.updatePosition;
      slot.style = api.style;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, visibleRef, targetRef, slot };
}

afterEach(() => {
  Object.defineProperty(window, "innerHeight", { value: originalInnerHeight, configurable: true });
  document.onmousemove = null;
});

describe("useDropdownPosition", () => {
  test("places below when there is enough space", () => {
    setViewportHeight(800);
    const { slot, wrapper } = setup();
    slot.update();
    expect(slot.style.value).toEqual({
      position: "fixed",
      top: "104px",
      left: "10px",
      width: "200px",
      maxHeight: "300px",
      zIndex: "2000",
      willChange: "transform",
    });
    wrapper.unmount();
  });

  test("flips above when space below is insufficient and above is greater", () => {
    setViewportHeight(800);
    const el = document.createElement("div");
    el.getBoundingClientRect = () =>
      ({ left: 10, right: 210, top: 600, bottom: 700, width: 200, height: 100 }) as DOMRect;
    const { slot, wrapper } = setup({ target: el });
    slot.update();
    expect(slot.style.value.position).toBe("fixed");
    expect(slot.style.value.bottom).toBe("204px");
    expect("top" in slot.style.value).toBe(false);
    wrapper.unmount();
  });

  test("does not flip when space above is smaller than below", () => {
    setViewportHeight(800);
    const el = document.createElement("div");
    el.getBoundingClientRect = () =>
      ({ left: 10, right: 210, top: 50, bottom: 650, width: 200, height: 100 }) as DOMRect;
    const { slot, wrapper } = setup({ target: el });
    slot.update();
    expect(slot.style.value.top).toBe("654px");
    wrapper.unmount();
  });

  test("no-op when target is missing or hidden", () => {
    setViewportHeight(800);
    const { slot, visibleRef, targetRef, wrapper } = setup();
    visibleRef.value = false;
    slot.update();
    expect(slot.style.value).toEqual({});
    visibleRef.value = true;
    targetRef.value = null;
    slot.update();
    expect(slot.style.value).toEqual({});
    wrapper.unmount();
  });

  test("scroll and resize events refresh the position while visible", () => {
    setViewportHeight(800);
    const { slot, wrapper, targetRef } = setup();
    slot.update();
    expect(slot.style.value.top).toBe("104px");
    targetRef.value!.getBoundingClientRect = () =>
      ({ left: 10, right: 210, top: 600, bottom: 700, width: 200, height: 100 }) as DOMRect;
    document.dispatchEvent(new Event("resize"));
    expect(slot.style.value.bottom).toBe("204px");
    targetRef.value!.getBoundingClientRect = () =>
      ({ left: 10, right: 210, top: 0, bottom: 100, width: 200, height: 100 }) as DOMRect;
    document.dispatchEvent(new Event("scroll"));
    expect(slot.style.value.top).toBe("104px");
    wrapper.unmount();
  });

  test("unmount removes scroll/resize listeners", () => {
    setViewportHeight(800);
    const { wrapper, slot, visibleRef } = setup();
    visibleRef.value = true;
    wrapper.unmount();
    expect(() => {
      document.dispatchEvent(new Event("resize"));
      document.dispatchEvent(new Event("scroll"));
      slot.update();
    }).not.toThrow();
  });
});
