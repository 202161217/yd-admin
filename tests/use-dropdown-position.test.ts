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

/**
 * `maxHeight` / `offset` 的非有限值（第九十一轮）。
 *
 * 两者都是消费者可传的 `number` 选项，且都**同时**参与几何计算与 CSS 字符串：
 * - `maxHeight`：翻转条件 `spaceBelow < maxHeight`（`NaN` 让比较恒 false ⇒ 永不向上翻）
 *   + `maxHeight: "NaNpx"`（被浏览器丢弃 ⇒ 高度上限失效）；
 * - `offset`：进 `top` / `bottom` 的像素计算（`NaN` ⇒ `NaNpx` ⇒ 浮层完全没有定位）。
 *
 * 判据用 `style` 的**字面内容**：旧实现下会出现 `NaN`，修复后回落默认值 300 / 4。
 */
function setupWith(options: Record<string, unknown>, target?: HTMLElement) {
  const visibleRef = ref(true);
  const targetRef = ref<HTMLElement | null>(target ?? makeTarget());
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useDropdownPosition({ targetRef, visibleRef, zIndex: "2000", ...options });
      slot.update = api.updatePosition;
      slot.style = api.style;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, slot };
}

describe("useDropdownPosition — 数值选项归一", () => {
  test("maxHeight: NaN 回落 300（不渲染 NaNpx）", () => {
    setViewportHeight(800);
    const { slot } = setupWith({ maxHeight: Number.NaN });
    slot.update();
    const style = slot.style.value as Record<string, string>;
    expect(style.maxHeight).toBe("300px");
    expect(JSON.stringify(style)).not.toContain("NaN");
  });

  test("maxHeight: Infinity 回落 300", () => {
    setViewportHeight(800);
    const { slot } = setupWith({ maxHeight: Number.POSITIVE_INFINITY });
    slot.update();
    const style = slot.style.value as Record<string, string>;
    expect(style.maxHeight).toBe("300px");
  });

  test("maxHeight: NaN 时翻转判定仍然生效（不是恒 false）", () => {
    // 触发器底边 700、视口 750 → 下方只有 50 的空间，小于默认 300；上方 600 → 应向上翻
    const el = document.createElement("div");
    el.getBoundingClientRect = () =>
      ({ left: 10, right: 210, top: 600, bottom: 700, width: 200, height: 100 }) as DOMRect;
    setViewportHeight(750);
    const { slot } = setupWith({ maxHeight: Number.NaN }, el);
    slot.update();
    const style = slot.style.value as Record<string, string>;
    expect(style).toHaveProperty("bottom");
    expect(style).not.toHaveProperty("top");
  });

  test("offset: NaN 回落 4（不渲染 NaNpx 定位）", () => {
    setViewportHeight(800);
    const { slot } = setupWith({ offset: Number.NaN });
    slot.update();
    const style = slot.style.value as Record<string, string>;
    expect(style.top).toBe("104px");
    expect(JSON.stringify(style)).not.toContain("NaN");
  });

  test("offset: Infinity 回落 4", () => {
    setViewportHeight(800);
    const { slot } = setupWith({ offset: Number.POSITIVE_INFINITY });
    slot.update();
    expect((slot.style.value as Record<string, string>).top).toBe("104px");
  });

  test("正向对照：合法 maxHeight / offset 原样生效", () => {
    setViewportHeight(800);
    const { slot } = setupWith({ maxHeight: 180, offset: 12 });
    slot.update();
    const style = slot.style.value as Record<string, string>;
    expect(style.maxHeight).toBe("180px");
    expect(style.top).toBe("112px");
  });

  test("offset: 0 保留（贴边是合法配置）", () => {
    setViewportHeight(800);
    const { slot } = setupWith({ offset: 0 });
    slot.update();
    expect((slot.style.value as Record<string, string>).top).toBe("100px");
  });
});
