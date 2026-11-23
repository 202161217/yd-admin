/**
 * `YdTree` 虚拟滚动参数归一 + idle 调度清理。
 *
 * 背景：`virtualConfig` 是消费者传入的对象，`rowHeight` / `overscan` / `chunkSize` /
 * `height` 四个数值都直接参与除法、乘法或切片，而 `vue-tsc` 只保证它们是 `number`
 * —— `NaN` / `Infinity` / 负数 / `0` 全都是合法 `number`，三道 prop 门禁全部放行。
 * 同族的 `YdList` / `YdTreeSelect` / `YdTable` 都已归一，只有 `useTreeVirtual` 漏了。
 *
 * 实测后果（修复前，2 节点 + `enabled: true`）分三档：
 *   ① 整树空白 —— `rowHeight` ∈ {0, -20, NaN} / `overscan=NaN` / `height=NaN`
 *      让 `visibleCount` 变成 0 / NaN / 负数，`slice()` 返回空数组；
 *   ② 顶部若干行静默缺失 —— `overscan=-1` 让 `startIndex` 从 1 开始，首行永不渲染，
 *      树看起来正常、只是少了一条（最隐蔽的一档）；
 *   ③ 永不终止的 idle 忙循环 —— `chunkSize<=0` 让 `next = min(limit+chunkSize, total)`
 *      恒为当前 limit，`next < total` 恒真 → 每 16ms 醒来重新调度自己。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref, shallowRef, nextTick } from "vue";
import { useTreeVirtual } from "../src/components/data-display/tree/use-tree-virtual";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

/** 默认两节点树：a 展开后带子节点 b，展开态下 flatNodes.length === 2 */
function setup(cfg: Record<string, unknown> | undefined, dataSource?: Record<string, unknown>[]) {
  const data = ref(dataSource ?? [{ key: "a", label: "A", children: [{ key: "b", label: "B" }] }]);
  const expanded = ref(new Set<string>(["a"]));
  const virtualConfig = ref(cfg);
  const nodeMap = ref(new Map());
  const scrollContainer = shallowRef<HTMLElement | undefined>(undefined);
  return useTreeVirtual({
    data: () => data.value,
    expandedKeySet: () => expanded.value,
    virtualConfig: () => virtualConfig.value as never,
    nodeMap: () => nodeMap.value,
    scrollContainer,
  });
}

describe("useTreeVirtual — rowHeight 归一", () => {
  test.each([
    ["0", 0],
    ["负数", -20],
    ["NaN", NaN],
    ["Infinity", Infinity],
  ])("rowHeight=%s 时仍渲染全部节点（回落 32）", async (_label, dirty) => {
    const v = setup({ enabled: true, rowHeight: dirty });
    await nextTick();
    expect(v.rowHeight.value).toBe(32);
    expect(v.totalHeight.value).toBe(64);
    expect(Number.isFinite(v.startIndex.value)).toBe(true);
    expect(v.visibleNodes.value.length).toBe(2);
  });

  test("正向对照：合法的 rowHeight 原样生效", async () => {
    const v = setup({ enabled: true, rowHeight: 48 });
    await nextTick();
    expect(v.rowHeight.value).toBe(48);
    expect(v.totalHeight.value).toBe(96);
    expect(v.visibleNodes.value.length).toBe(2);
  });
});

describe("useTreeVirtual — overscan 归一", () => {
  test("overscan=NaN 时 visibleCount 仍是有限数且渲染全部节点", async () => {
    const v = setup({ enabled: true, overscan: NaN });
    await nextTick();
    expect(Number.isFinite(v.visibleCount.value)).toBe(true);
    expect(v.visibleNodes.value.length).toBe(2);
  });

  test("overscan=-1 不再跳过首行（startIndex 必须为 0）", async () => {
    const v = setup({ enabled: true, overscan: -1 });
    await nextTick();
    expect(v.startIndex.value).toBe(0);
    expect(v.visibleNodes.value.length).toBe(2);
    expect(v.visibleNodes.value[0]!.key).toBe("a");
  });

  test("overscan=0 是合法的「关闭预渲染」，不被归一掉", async () => {
    const v = setup({ enabled: true, overscan: 0 });
    await nextTick();
    // overscan=0 不做预渲染：可见窗口贴着 scrollTop，不额外多算行
    expect(v.startIndex.value).toBe(0);
    expect(Number.isFinite(v.visibleCount.value)).toBe(true);
  });

  test("正向对照：大的 overscan 扩大可见窗口（visibleCount 随之上浮）", async () => {
    const base = setup({ enabled: true, overscan: 0 });
    await nextTick();
    const noOverscan = base.visibleCount.value;
    const wide = setup({ enabled: true, overscan: 10 });
    await nextTick();
    expect(wide.visibleCount.value).toBe(noOverscan + 20);
  });
});

describe("useTreeVirtual — height 归一", () => {
  test("height=NaN 时容器回落到 400，可见节点非空", async () => {
    const v = setup({ enabled: true, height: NaN });
    await nextTick();
    expect(v.virtualScrollContainerHeight.value).toBe(400);
    expect(v.visibleNodes.value.length).toBe(2);
  });

  test("height=0 / 负数回落到 400（0 高的容器看不见任何内容）", async () => {
    for (const dirty of [0, -100]) {
      const v = setup({ enabled: true, height: dirty });
      await nextTick();
      expect(v.virtualScrollContainerHeight.value).toBe(400);
    }
  });

  test("正向对照：height=250 原样生效", async () => {
    const v = setup({ enabled: true, height: 250 });
    await nextTick();
    expect(v.virtualScrollContainerHeight.value).toBe(250);
  });
});

describe("useTreeVirtual — chunkSize 归一与清理", () => {
  test("chunkSize=0 不再产生无限 idle 重调度", async () => {
    const v = setup({ enabled: false, chunkSize: 0 });
    await nextTick();
    // 90ms ≈ 5 个 polyfill 周期（16ms）；修复前会持续重调度，limit 停在 0
    await new Promise((r) => setTimeout(r, 90));
    expect(v.chunkRenderLimit.value).toBe(2);
    expect(v.visibleNodes.value.length).toBe(2);
    v.cleanup();
  });

  test("chunkSize=NaN 时不再把 chunkRenderLimit 写成 NaN", async () => {
    const v = setup({ enabled: false, chunkSize: NaN });
    await nextTick();
    await new Promise((r) => setTimeout(r, 50));
    expect(Number.isFinite(v.chunkRenderLimit.value)).toBe(true);
    expect(v.visibleNodes.value.length).toBe(2);
    v.cleanup();
  });

  test("cleanup() 真的取消待处理的 idle 回调（limit 不再推进）", async () => {
    // 200 节点 + chunkSize 80：挂载即 limit=80 并挂起一个 idle 回调，
    // 每个回调把 limit 推进 80。取消若失效，limit 会在 100ms 内涨到 160。
    const v = setup({ enabled: false, chunkSize: 80 }, [
      {
        key: "a",
        label: "A",
        children: Array.from({ length: 199 }, (_, i) => ({ key: `c${i}`, label: `C${i}` })),
      },
    ]);
    await nextTick();
    expect(v.chunkRenderLimit.value).toBe(80);
    v.cleanup();
    await new Promise((r) => setTimeout(r, 100));
    expect(v.chunkRenderLimit.value).toBe(80);
  });

  test("正向对照：chunkSize=1 分批补齐到全量", async () => {
    const v = setup({ enabled: false, chunkSize: 1 });
    await nextTick();
    await new Promise((r) => setTimeout(r, 90));
    // chunkSize=1 时每批只补 1 个节点，但 90ms 内应补齐全量
    expect(v.chunkRenderLimit.value).toBe(2);
    expect(v.visibleNodes.value.length).toBe(2);
    v.cleanup();
  });
});
