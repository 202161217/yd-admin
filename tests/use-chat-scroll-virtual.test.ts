/**
 * useChatScrollVirtual 测高逻辑单测（R22-3）。
 *
 * 这是计划里的 P0 遗留缺口：变高列表虚拟滚动的高度缓存 + 前缀和 + 二分定位
 * 此前没有任何单测覆盖。一旦有人把它回退成「固定行高」，长聊天列表会重新
 * 出现跳转 / 白屏，而 `vp test` 不会拦。
 *
 * 覆盖范围：
 * - 测量写入：高度按 key 缓存、仅变化时写入（避免无谓触发）
 * - 前缀和 / 二分定位：scrollTop → 可见窗口 [startIndex, endIndex] + 上下垫片
 * - **key 跟随**：删除 / 前插导致索引位移时，已测高度仍跟随其条目（不是跟随索引）
 * - 兜底：未测量条目用 estimatedItemHeight，不崩、不 0
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { ref } from "vue";
import { useChatScrollVirtual } from "../src/composables/use-chat-scroll-virtual";

/** happy-dom 没有布局，getBoundingClientRect 恒 0；用假元素注入确定性高度 */
function fakeEl(height: number): HTMLElement {
  return {
    getBoundingClientRect: () => ({ height }) as DOMRect,
    dataset: {},
  } as unknown as HTMLElement;
}

function mountVirtual(opts: {
  count: number;
  heights: number[];
  keys?: string[];
  estimatedItemHeight?: number;
  viewport?: number;
}) {
  const count = ref(opts.count);
  const container = ref<HTMLElement | null>(null);
  const keys = ref<readonly string[] | undefined>(opts.keys);
  const api = useChatScrollVirtual({
    count,
    container,
    keys,
    overscan: 1,
    estimatedItemHeight: opts.estimatedItemHeight ?? 120,
  });
  // 用假容器驱动 scrollTop / viewportHeight（measureItem 末尾会调 sync 读取）
  container.value = { scrollTop: 0, clientHeight: opts.viewport ?? 600 } as unknown as HTMLElement;
  opts.heights.forEach((h, i) => api.measureItem(i, fakeEl(h)));
  return { api, count, container, keys };
}

describe("useChatScrollVirtual — 测高与定位", () => {
  test("全部测量后总高 = 各条目高度之和，prefix 正确", () => {
    const { api } = mountVirtual({ count: 5, heights: [100, 80, 120, 60, 200] });
    expect(api.totalHeight.value).toBe(560);
    // prefix[0]=0, prefix[1]=100, prefix[2]=180, ... prefix[5]=560
    expect(api.topPad.value).toBe(0);
    expect(api.bottomPad.value).toBe(0); // viewport 600 覆盖全部
    expect(api._heights.size).toBe(5);
  });

  test("二分定位：scrollTop 命中可见窗口 [startIndex, endIndex]", () => {
    // 每条约 100，10 条；viewport 300，scrollTop 250
    const { api } = mountVirtual({ count: 10, heights: Array(10).fill(100), viewport: 300 });
    // scrollTop 是直接暴露的 ref，设值即可驱动定位（不必再走 sync）
    api.scrollTop.value = 250;

    // prefix = [0,100,...,1000]；first i: prefix[i+1] > 250 → i=2 → startIndex=2-1=1
    expect(api.startIndex.value).toBe(1);
    // limit = 250+300=550；first i: prefix[i+1] >= 550 → i=5 → endIndex=5+1=6
    expect(api.endIndex.value).toBe(6);
    expect(api.topPad.value).toBe(100); // 首条可见项（index1）的偏移 = 前 1 条累计
    expect(api.bottomPad.value).toBe(300); // 后 3 条累计 300
  });

  test("未测量条目用 estimatedItemHeight 兜底，不崩不 0", () => {
    // 只测 0/1，其余用兜底（设 50）
    const { api } = mountVirtual({
      count: 3,
      heights: [80, 80], // 第 2 条不传
      estimatedItemHeight: 50,
    });
    expect(api._heights.size).toBe(2);
    expect(api.totalHeight.value).toBe(80 + 80 + 50);
  });

  test("仅当高度变化才写入（相同高度不重复触发）", () => {
    const { api } = mountVirtual({ count: 1, heights: [90] });
    const before = api._heights.size;
    api.measureItem(0, fakeEl(90)); // 同高 → 不应新增
    expect(api._heights.size).toBe(before);
    expect(api._heights.get(0)).toBe(90);
    api.measureItem(0, fakeEl(120)); // 变高 → 应更新
    expect(api._heights.get(0)).toBe(120);
  });

  test("key 跟随：索引位移后已测高度仍挂原条目（不是跟随索引）", () => {
    // 初始 3 条，测 index0→"a"=80、index2→"c"=80
    const { api, keys, count } = mountVirtual({
      count: 3,
      heights: [80, 0, 80], // index1 留空由兜底
      keys: ["a", "b", "c"],
      estimatedItemHeight: 120,
    });
    expect(api.totalHeight.value).toBe(80 + 120 + 80);

    // 在头部插入一条（"x"）→ keys 位移：a/b 下移一位，c 仍在末尾
    keys.value = ["x", "a", "b", "c"];
    count.value = 4;
    // 重新 query：index0="x"(兜底120)、1="a"(缓存80)、2="b"(兜底120)、3="c"(缓存80)
    expect(api.totalHeight.value).toBe(120 + 80 + 120 + 80);
    // 缓存里 "a" / "c" 的值没被位移污染
    expect(api._heights.get("a")).toBe(80);
    expect(api._heights.get("c")).toBe(80);
  });
});
