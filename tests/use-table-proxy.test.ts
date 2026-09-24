/**
 * useTableProxy 测试 — 服务端数据获取生命周期、字段映射、防抖与错误处理。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { defineComponent, h, ref, computed, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { useTableProxy } from "../src/composables/use-table-proxy";
import type {
  ProxyConfig,
  SortState,
  FilterState,
} from "../src/components/data-display/table/types";
import type { TableRow } from "../src/types";

function setup(overrides: { proxyConfig?: ProxyConfig | undefined; autoLoad?: boolean } = {}) {
  const page = ref(1);
  const pageSize = ref(10);
  const sorts = ref<SortState[]>([]);
  const filters = ref<Record<string, FilterState>>({});
  const proxyConfig = ref<ProxyConfig | undefined>(overrides.proxyConfig);
  const setData = vi.fn();
  const setTotal = vi.fn();
  const slot = {} as Record<string, unknown>;

  const Comp = defineComponent({
    setup() {
      const api = useTableProxy({
        proxyConfig,
        currentPage: page,
        localPageSize: pageSize,
        sortStates: computed(() => sorts.value),
        filterStates: computed(() => filters.value),
        setData,
        setTotal,
      });
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return {
    wrapper,
    api: slot.api as ReturnType<typeof useTableProxy>,
    page,
    pageSize,
    sorts,
    filters,
    proxyConfig,
    setData,
    setTotal,
  };
}

function queryMock(resolved: Record<string, unknown> = { data: [{ id: 1 }], total: 5 }) {
  return vi.fn().mockResolvedValue(resolved);
}

describe("useTableProxy — loadData", () => {
  test("loadData sends params and applies data/total", async () => {
    const query = queryMock();
    const { api, page, pageSize, sorts, filters, setData, setTotal } = setup({
      proxyConfig: { ajax: { query }, response: { list: "data", total: "total" } },
    });
    page.value = 2;
    pageSize.value = 20;
    sorts.value = [{ key: "name", order: "asc" }];
    filters.value = { name: { key: "name", type: "text", value: "a" } };
    await api.loadData();
    expect(query).toHaveBeenCalledWith({
      page: 2,
      pageSize: 20,
      sorts: [{ key: "name", order: "asc" }],
      filters: { name: { key: "name", type: "text", value: "a" } },
    });
    expect(setData).toHaveBeenCalledWith([{ id: 1 }]);
    expect(setTotal).toHaveBeenCalledWith(5);
    expect(api.proxyTotal.value).toBe(5);
  });

  test("loadData is a no-op without proxy config", async () => {
    const query = queryMock();
    const { api, setData } = setup({ proxyConfig: undefined });
    await api.loadData();
    expect(query).not.toHaveBeenCalled();
    expect(setData).not.toHaveBeenCalled();
  });

  test("maps response fields via field names", async () => {
    const query = queryMock({ rows: [{ id: 9 }], count: 7 });
    const { api, setData, setTotal } = setup({
      proxyConfig: { ajax: { query }, response: { list: "rows", total: "count" } },
    });
    await api.loadData();
    expect(setData).toHaveBeenCalledWith([{ id: 9 }]);
    expect(setTotal).toHaveBeenCalledWith(7);
  });

  test("maps response fields via functions", async () => {
    const query = queryMock({ wrapped: { list: [{ id: 3 }] }, meta: { total: 11 } });
    const { api, setData, setTotal } = setup({
      proxyConfig: {
        ajax: { query },
        response: {
          list: (res) => (res as { wrapped: { list: TableRow[] } }).wrapped.list,
          total: (res) => (res as { meta: { total: number } }).meta.total,
        },
      },
    });
    await api.loadData();
    expect(setData).toHaveBeenCalledWith([{ id: 3 }]);
    expect(setTotal).toHaveBeenCalledWith(11);
  });

  test("toggles loading state during the request", async () => {
    let resolve!: (value: unknown) => void;
    const query = vi.fn().mockImplementation(() => new Promise((r) => (resolve = r)));
    const { api } = setup({ proxyConfig: { ajax: { query } } });
    const p = api.loadData();
    expect(api.proxyLoading.value).toBe(true);
    resolve({ data: [], total: 0 });
    await p;
    expect(api.proxyLoading.value).toBe(false);
  });

  test("query failure logs and resets loading", async () => {
    const err = new Error("boom");
    const query = vi.fn().mockRejectedValue(err);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { api } = setup({ proxyConfig: { ajax: { query } } });
    await api.loadData();
    expect(errorSpy).toHaveBeenCalledWith("[YdTable Proxy] query failed:", err);
    expect(api.proxyLoading.value).toBe(false);
    errorSpy.mockRestore();
  });
});

describe("useTableProxy — automatic queries", () => {
  test("page change triggers a query", async () => {
    const query = queryMock();
    const { page } = setup({ proxyConfig: { ajax: { query } } });
    page.value = 3;
    await flushPromises();
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(expect.objectContaining({ page: 3 }));
  });

  test("page size change triggers a query with reset page", async () => {
    const query = queryMock();
    const { pageSize } = setup({ proxyConfig: { ajax: { query } } });
    pageSize.value = 50;
    await flushPromises();
    expect(query).toHaveBeenCalledWith(expect.objectContaining({ pageSize: 50 }));
  });

  test("sort state changes trigger a deep query", async () => {
    const query = queryMock();
    const { sorts } = setup({ proxyConfig: { ajax: { query } } });
    sorts.value = [{ key: "age", order: "desc" }];
    await flushPromises();
    expect(query).toHaveBeenCalledWith(
      expect.objectContaining({ sorts: [{ key: "age", order: "desc" }] }),
    );
  });

  test("autoLoad queries on mount", async () => {
    const query = queryMock();
    setup({ proxyConfig: { ajax: { query }, autoLoad: true } });
    await flushPromises();
    expect(query).toHaveBeenCalledTimes(1);
  });

  test("autoLoad disabled means no mount query", async () => {
    const query = queryMock();
    setup({ proxyConfig: { ajax: { query }, autoLoad: false } });
    await nextTick();
    expect(query).not.toHaveBeenCalled();
  });

  test("debounced page changes collapse into a single query", async () => {
    vi.useFakeTimers();
    try {
      const query = queryMock();
      const { page } = setup({ proxyConfig: { ajax: { query }, debounce: 100 } });
      page.value = 2;
      await vi.advanceTimersByTimeAsync(50);
      page.value = 3;
      await vi.advanceTimersByTimeAsync(100);
      await flushPromises();
      expect(query).toHaveBeenCalledTimes(1);
      expect(query).toHaveBeenCalledWith(expect.objectContaining({ page: 3 }));
    } finally {
      vi.useRealTimers();
    }
  });
});
