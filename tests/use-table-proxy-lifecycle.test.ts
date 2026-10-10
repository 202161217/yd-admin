/**
 * useTableProxy 生命周期与竞态测试
 *
 * 为什么单独一个文件：`tests/use-table-proxy.test.ts` 只断言 `toHaveBeenCalledWith`
 * （**不断言调用次数**），也不测卸载与乱序返回 —— 三个真实缺陷都能在它全绿的情况下存在：
 *
 *   1. 改 pageSize 发出两次**参数完全相同**的请求。
 *      根因：`use-table-data-pipeline.ts` 的 `handlePageSizeChange` 先写 `localPageSize`
 *      再**同步**写 `currentPage = 1`，于是 `watch(currentPage)` 与 `watch(localPageSize)`
 *      在同一个 tick 各触发一次。
 *   2. 组件卸载后防抖计时器仍会到期并发请求（无 `onUnmounted` 清理）。
 *   3. 乱序返回：慢的旧请求覆盖新请求的结果（无请求序号）；
 *      附带：旧请求的 `finally` 会关掉新请求的 `loading`。
 *
 * 判据（本项目反复踩过）：验证「不该发生的事」必须断言**次数 / 序列**，
 * 而不是「调用过」；每个「不该发生」的断言都要带**正对照**，
 * 否则「没发生」可能只是因为前置条件压根没建立。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { defineComponent, h, ref, computed, watch, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { useTableProxy } from "../src/composables/use-table-proxy";
import type { ProxyConfig } from "../src/components/data-display/table/types";

function setup(proxyConfig: ProxyConfig, opts: { mimicPipelineReset?: boolean } = {}) {
  const page = ref(1);
  const pageSize = ref(10);
  const setData = vi.fn();
  const setTotal = vi.fn();
  const slot = {} as { api?: ReturnType<typeof useTableProxy> };

  const Comp = defineComponent({
    setup() {
      if (opts.mimicPipelineReset) {
        // 忠实复刻 handlePageSizeChange：改 pageSize 时**同步**把页码重置为 1
        watch(pageSize, () => {
          page.value = 1;
        });
      }
      slot.api = useTableProxy({
        proxyConfig: ref(proxyConfig),
        currentPage: page,
        localPageSize: pageSize,
        sortStates: computed(() => []),
        filterStates: computed(() => ({})),
        setData,
        setTotal,
      });
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, page, pageSize, setData, setTotal, api: slot.api! };
}

function queryMock(resolved: Record<string, unknown> = { data: [{ id: 1 }], total: 5 }) {
  return vi.fn().mockResolvedValue(resolved);
}

describe("useTableProxy — 分页触发的请求次数", () => {
  test("改 pageSize（同步重置页码）只发一次请求，参数取重置后的页码", async () => {
    const query = queryMock();
    const { page, pageSize } = setup({ ajax: { query } }, { mimicPipelineReset: true });

    // 正对照：先确认换页本身是通的
    page.value = 3;
    await flushPromises();
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(expect.objectContaining({ page: 3 }));

    query.mockClear();
    pageSize.value = 50;
    await flushPromises();

    // 修复前：2 次，且两次参数完全相同（page=1 / pageSize=50）
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(expect.objectContaining({ page: 1, pageSize: 50 }));
  });

  test("page 与 pageSize 同一 tick 一起变，也只发一次请求", async () => {
    const query = queryMock();
    const { page, pageSize } = setup({ ajax: { query } });

    page.value = 2;
    pageSize.value = 20;
    await flushPromises();

    // 修复前：2 次（两个独立 watcher 各触发一次）
    expect(query).toHaveBeenCalledTimes(1);
  });
});

describe("useTableProxy — 卸载清理", () => {
  test("卸载后防抖计时器被清掉，不再发请求", async () => {
    vi.useFakeTimers();
    try {
      const query = queryMock();
      const { wrapper, page } = setup({ ajax: { query }, debounce: 100 });

      page.value = 2;
      await nextTick();
      // 正对照：计时器确实挂上了（否则「卸载后没请求」是空断言）
      expect(vi.getTimerCount()).toBe(1);

      wrapper.unmount();
      expect(vi.getTimerCount()).toBe(0);

      await vi.advanceTimersByTimeAsync(200);
      await flushPromises();
      // 修复前：1 次（卸载后计时器仍到期）
      expect(query).toHaveBeenCalledTimes(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("useTableProxy — 乱序返回（竞态）", () => {
  function deferredQuery() {
    const resolvers: Array<(value: unknown) => void> = [];
    const query = vi.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvers.push(resolve);
        }),
    );
    return { query, resolvers };
  }

  test("旧请求后返回时不得覆盖新请求的结果", async () => {
    const { query, resolvers } = deferredQuery();
    const { page, setData, setTotal } = setup({
      ajax: { query },
      response: { list: "data", total: "total" },
    });

    page.value = 2;
    await nextTick();
    page.value = 3;
    await nextTick();
    // 正对照：确实有两个在途请求
    expect(query).toHaveBeenCalledTimes(2);
    expect(resolvers).toHaveLength(2);

    // 新请求（page=3）先回，旧请求（page=2）后回
    resolvers[1]!({ data: [{ id: "NEW" }], total: 1 });
    await flushPromises();
    resolvers[0]!({ data: [{ id: "OLD" }], total: 1 });
    await flushPromises();

    const writtenIds = setData.mock.calls.map((call) => (call[0] as { id: string }[])[0]?.id);
    // 修复前：["NEW", "OLD"] —— 最终留下的是旧数据
    expect(writtenIds).toEqual(["NEW"]);
    expect(setTotal).toHaveBeenCalledTimes(1);
  });

  test("旧请求先返回时不得关掉新请求的 loading", async () => {
    const { query, resolvers } = deferredQuery();
    const { page, api } = setup({ ajax: { query } });

    page.value = 2;
    await nextTick();
    page.value = 3;
    await nextTick();
    expect(query).toHaveBeenCalledTimes(2);

    // 旧请求先回：它已被取代，不该动 loading
    resolvers[0]!({ data: [], total: 0 });
    await flushPromises();
    // 修复前：false（旧请求的 finally 把新请求的 loading 关掉了）
    expect(api.proxyLoading.value).toBe(true);

    resolvers[1]!({ data: [], total: 0 });
    await flushPromises();
    expect(api.proxyLoading.value).toBe(false);
  });
});
