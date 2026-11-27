/**
 * YdCrudPage —— 传给 useCrudPageFilter 的 props 必须保持响应性。
 *
 * 缺陷形态（第一百五十五轮）：调用点写的是 `{ ...props, filters }`，
 * 展开成**普通对象**。composable 内部所有 `props.X` 因此不再被 Vue 追踪：
 *
 *  - `watch(() => props.queryDebounceMs, rebuildDebouncedQuery)` 永不触发
 *  - `computed(() => props.showQueryButton !== false || ...)` 冻结在挂载时的快照
 *  - `resolvedFilters` / `queryButtonProps` / `resetButtonProps` 同理
 *
 * 实测：`queryDebounceMs` 从 500 改成 0 后点击查询，1ms 内 `query` 事件 **0 次**
 * —— 仍按 500ms 防抖。消费者改这个 prop（比如切到「实时筛选」）完全无感。
 *
 * ⚠️ 既有用例全部是「挂载时就传对值」的静态形态，所以从未发现。
 * 正确写法是 getter 对象（与 `useTableSelection` 的 `checkboxConfig` 同一形态）。
 */
import { describe, expect, test, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCrudPage from "../src/components/layout/crud-page/crud-page.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const filters = [{ field: "name", label: "名称", type: "input" as const }];

function mountPage(props: Record<string, unknown>, onQuery?: () => void) {
  wrapper = mount(YdCrudPage, {
    props: { filters, data: [], ...props } as never,
    attrs: onQuery ? { onQuery } : {},
    attachTo: document.body,
  });
  return wrapper;
}

function queryButton(w: ReturnType<typeof mount>) {
  return w.findAll("button").find((b) => b.text().includes("查询"));
}

describe("YdCrudPage — queryDebounceMs 运行期跟随", () => {
  test("正对照：queryDebounceMs=0 时点击查询立即 emit", async () => {
    vi.useFakeTimers();
    const onQuery = vi.fn();
    const w = mountPage({ queryDebounceMs: 0 }, onQuery);
    await nextTick();
    await queryButton(w)!.trigger("click");
    vi.advanceTimersByTime(1);
    await nextTick();
    expect(onQuery).toHaveBeenCalledTimes(1);
  });

  test("运行期从 500 改成 0 后，点击查询立即 emit（修复前为 0 次）", async () => {
    vi.useFakeTimers();
    const onQuery = vi.fn();
    const w = mountPage({ queryDebounceMs: 500 }, onQuery);
    await nextTick();

    await w.setProps({ queryDebounceMs: 0 } as never);
    await nextTick();

    await queryButton(w)!.trigger("click");
    vi.advanceTimersByTime(1);
    await nextTick();

    // 修复前：仍按 500ms 防抖，1ms 内 0 次
    expect(onQuery).toHaveBeenCalledTimes(1);
  });

  test("负对照：保持 500ms 时点击查询 1ms 内不 emit", async () => {
    vi.useFakeTimers();
    const onQuery = vi.fn();
    const w = mountPage({ queryDebounceMs: 500 }, onQuery);
    await nextTick();

    await queryButton(w)!.trigger("click");
    vi.advanceTimersByTime(1);
    await nextTick();
    expect(onQuery).toHaveBeenCalledTimes(0);
  });
});

describe("YdCrudPage — 其余 props 的运行期响应性", () => {
  test("showResetButton 是 showQueryBar 的最后一个开关", async () => {
    // ⚠️ 只改 showQueryButton 测不出来：showQueryBar 是
    // `showQueryButton !== false || showResetButton !== false`，reset 默认 true 时恒真。
    // 必须两个都关 → 再由 false 改回 true，才恰好落在 composable 的 computed 上。
    const before = mount(YdCrudPage, {
      props: { filters, data: [], showQueryButton: false, showResetButton: false } as never,
      attachTo: document.body,
    });
    await nextTick();
    const barWhenOff = before.find(".yd-crud-page__actions").exists();
    before.unmount();
    document.body.innerHTML = "";

    const w = mount(YdCrudPage, {
      props: { filters, data: [], showQueryButton: false, showResetButton: false } as never,
      attachTo: document.body,
    });
    wrapper = w;
    await nextTick();
    await w.setProps({ showResetButton: true } as never);
    await nextTick();
    const barWhenOn = w.find(".yd-crud-page__actions").exists();

    expect(barWhenOff).toBe(false);
    expect(barWhenOn).toBe(true);
  });

  test("size 从 small 改成 large，按钮尺寸类跟随", async () => {
    const w = mountPage({ size: "small" });
    await nextTick();
    await w.setProps({ size: "large" } as never);
    await nextTick();
    const html = w.html();
    expect(html).toContain("large");
    expect(html).not.toContain("yd-button--small");
  });

  test("queryButton.text 运行期变化应立即反映", async () => {
    const w = mountPage({ queryButton: { text: "搜索" } });
    await nextTick();
    expect(w.text()).toContain("搜索");

    await w.setProps({ queryButton: { text: "立即查询" } } as never);
    await nextTick();
    expect(w.text()).toContain("立即查询");
  });
});
