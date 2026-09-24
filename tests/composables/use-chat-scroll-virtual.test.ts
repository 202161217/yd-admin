/**
 * useChatScrollVirtual 变高虚拟滚动单测：起始/滚动边界/测量缓存。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { computed, defineComponent, h, ref } from "vue";
import { mount } from "@vue/test-utils";
import { useChatScrollVirtual } from "../../src/composables/use-chat-scroll-virtual";

function setup(count: number, containerEl: HTMLElement | null) {
  const countRef = ref(count);
  const container = ref<HTMLElement | null>(containerEl);
  let api!: ReturnType<typeof useChatScrollVirtual>;
  const Comp = defineComponent({
    setup() {
      api = useChatScrollVirtual({ count: countRef, container });
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { api, wrapper, countRef };
}

function makeEl(heights: number[]): HTMLElement {
  const el = document.createElement("div");
  Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
  Object.defineProperty(el, "scrollTop", { value: 0, writable: true, configurable: true });
  el.getBoundingClientRect = () => ({ height: heights[0] ?? 0 }) as DOMRect;
  return el;
}

describe("useChatScrollVirtual", () => {
  test("空列表时窗口收敛，总高度为 0", () => {
    const { api, wrapper } = setup(0, null);
    expect(api.totalHeight.value).toBe(0);
    expect(api.startIndex.value).toBe(0);
    wrapper.unmount();
  });

  test("未测量时使用估算高度计算窗口与 padding", () => {
    const { api, wrapper } = setup(10, null);
    expect(api.totalHeight.value).toBeGreaterThan(0);
    expect(api.startIndex.value).toBe(0);
    expect(api.endIndex.value).toBeGreaterThan(0);
    expect(api.topPad.value).toBe(0);
    expect(api.bottomPad.value).toBeGreaterThanOrEqual(0);
    wrapper.unmount();
  });

  test("measureItem 写入高度缓存并更新总高度", () => {
    const { api, wrapper } = setup(5, null);
    const before = api.totalHeight.value;
    const el = makeEl([500]);
    api.measureItem(0, el);
    expect(api._heights.get(0)).toBe(500);
    expect(api.totalHeight.value).not.toBe(before);
    wrapper.unmount();
  });

  test("onScroll 用 rAF 合帧读取滚动位置，更新起始索引", async () => {
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    const el = makeEl([]);
    const { api, wrapper } = setup(20, el);
    (el as unknown as { scrollTop: number }).scrollTop = 1000;
    api.onScroll();
    await Promise.resolve();
    expect(rafSpy).toHaveBeenCalled();
    expect(api.scrollTop.value).toBe(1000);
    wrapper.unmount();
    rafSpy.mockRestore();
  });

  test("measureItem 传入 null 或高度为 0 时忽略", () => {
    const { api, wrapper } = setup(3, null);
    api.measureItem(0, null);
    expect(api._heights.has(0)).toBe(false);
    const zeroEl = makeEl([0]);
    api.measureItem(1, zeroEl);
    expect(api._heights.has(1)).toBe(false);
    wrapper.unmount();
  });

  test("bindItem 同时测量并记录虚拟索引", () => {
    const { api, wrapper } = setup(5, null);
    const el = makeEl([180]);
    api.bindItem(2, el);
    expect(api._heights.get(2)).toBe(180);
    expect(el.dataset.ydVirtualIndex).toBe("2");
    wrapper.unmount();
  });

  test("滚动位置记忆：savePosition / restorePosition 往返", () => {
    const el = makeEl([]);
    const { api, wrapper } = setup(10, el);
    (el as unknown as { scrollTop: number }).scrollTop = 640;
    api.savePosition("conv-1");

    (el as unknown as { scrollTop: number }).scrollTop = 0;
    const restored = api.restorePosition("conv-1");
    expect(restored).toBe(640);
    expect((el as unknown as { scrollTop: number }).scrollTop).toBe(640);
    wrapper.unmount();
  });

  test("无对应 key 时 restorePosition 返回 0", () => {
    const { api, wrapper } = setup(3, null);
    expect(api.restorePosition("missing")).toBe(0);
    wrapper.unmount();
  });

  test("stopObserving 在无 ResizeObserver 环境安全降级", () => {
    const { api, wrapper } = setup(3, null);
    expect(() => {
      api.startObserving();
      api.refresh();
      api.stopObserving();
    }).not.toThrow();
    wrapper.unmount();
  });
});

describe("useChatScrollVirtual 按 key 缓存（R3 缓存失效修复）", () => {
  function setupKeyed(keysInit: (string | number)[], containerEl: HTMLElement | null) {
    const keys = ref<(string | number)[]>([...keysInit]);
    const count = computed(() => keys.value.length);
    const container = ref<HTMLElement | null>(containerEl);
    let api!: ReturnType<typeof useChatScrollVirtual>;
    const Comp = defineComponent({
      setup() {
        api = useChatScrollVirtual({ count, keys, container });
        return () => h("div");
      },
    });
    const wrapper = mount(Comp);
    return { api, wrapper, keys };
  }

  test("删除导致索引位移时，已测高度跟随 key 而非索引", () => {
    const { api, wrapper, keys } = setupKeyed(["a", "b", "c"], null);
    api.measureItem(0, makeEl([200]));
    api.measureItem(1, makeEl([300]));
    api.measureItem(2, makeEl([400]));
    expect(api.totalHeight.value).toBe(900);

    // 删除中间条目：旧实现按索引缓存会得到 200+300=500（c 错位用到 b 的高度）
    keys.value = ["a", "c"];
    expect(api.totalHeight.value).toBe(600);
    expect(api.topPad.value).toBe(0);
    wrapper.unmount();
  });

  test("前插条目不影响既有条目的已测高度", () => {
    const { api, wrapper, keys } = setupKeyed(["a", "b"], null);
    api.measureItem(0, makeEl([200]));
    api.measureItem(1, makeEl([300]));
    keys.value = ["new", "a", "b"];
    // new 未测量用估算 120，a/b 高度仍跟随各自 key
    expect(api.totalHeight.value).toBe(120 + 200 + 300);
    expect(api.bottomPad.value).toBeGreaterThanOrEqual(0);
    wrapper.unmount();
  });

  test("keys 整体替换（切会话）时回落到估算高度", () => {
    const { api, wrapper, keys } = setupKeyed(["a", "b"], null);
    api.measureItem(0, makeEl([500]));
    api.measureItem(1, makeEl([600]));
    keys.value = ["x", "y"];
    expect(api.totalHeight.value).toBe(120 * 2);
    wrapper.unmount();
  });

  test("二分定位窗口与原线性扫描结果一致", () => {
    const el = makeEl([]);
    Object.defineProperty(el, "clientHeight", { value: 300, configurable: true });
    const rafSpy = vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    const count = ref(1000);
    const container = ref<HTMLElement | null>(el);
    let api!: ReturnType<typeof useChatScrollVirtual>;
    const Comp = defineComponent({
      setup() {
        api = useChatScrollVirtual({ count, container });
        return () => h("div");
      },
    });
    const wrapper = mount(Comp);
    // 全估算：height=120。scrollTop=6000 → 首个底边>6000 的条目为 50，减 overscan 3 → 47
    (el as unknown as { scrollTop: number }).scrollTop = 6000;
    api.onScroll();
    expect(api.startIndex.value).toBe(47);
    // limit=6300 → 首个底边>=6300 的条目为 52，加 overscan 3 → 55
    expect(api.endIndex.value).toBe(55);
    // 滚动起点 padding 与线性前缀和一致
    expect(api.topPad.value).toBe(47 * 120);
    wrapper.unmount();
    rafSpy.mockRestore();
  });

  test("高度变化后前缀和失效，窗口与 padding 重算", () => {
    const { api, wrapper } = setupKeyed(["a", "b", "c"], null);
    const before = api.totalHeight.value;
    api.measureItem(0, makeEl([1000]));
    expect(api.totalHeight.value).toBe(before - 120 + 1000);
    expect(api._heights.get("a")).toBe(1000);
    wrapper.unmount();
  });

  test("无 keys 时退化为按索引缓存，行为与旧版一致", () => {
    const { api, wrapper } = setup(5, null);
    api.measureItem(2, makeEl([330]));
    expect(api._heights.get(2)).toBe(330);
    wrapper.unmount();
  });
});
