/**
 * useCrudPage 测试 — 列表查询、筛选/重置、分页、刷新与删除的完整状态流转。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { useCrudPage } from "../src/composables/use-crud-page";
import type { CrudApi } from "../src/composables/use-crud-page";

function flush(): Promise<void> {
  return new Promise((r) => setTimeout(r, 0));
}

function makeApi(overrides: Partial<CrudApi> = {}): CrudApi & { list: ReturnType<typeof vi.fn> } {
  const list = vi.fn().mockResolvedValue({ data: [{ id: 1 }], total: 1 });
  return {
    list,
    save: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as CrudApi & { list: ReturnType<typeof vi.fn> };
}

describe("useCrudPage — initial load", () => {
  test("loads immediately by default with page=1 and configured pageSize", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, pageSize: 20 });
    expect(c.loading.value).toBe(true);
    await flush();
    expect(api.list).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
    expect(c.data.value).toEqual([{ id: 1 }]);
    expect(c.total.value).toBe(1);
    expect(c.loading.value).toBe(false);
    expect(c.page.value).toBe(1);
    expect(c.pageSize.value).toBe(20);
  });

  test("skips immediate load when immediate=false", async () => {
    const api = makeApi();
    useCrudPage({ api, immediate: false });
    await flush();
    expect(api.list).not.toHaveBeenCalled();
    expect(api.list).toHaveBeenCalledTimes(0);
  });
});

describe("useCrudPage — query params", () => {
  test("merges filterValues and extraParams", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, initialFilters: { status: "active" } });
    await flush();
    api.list.mockClear();
    c.filterValues.keyword = "abc";
    await c.query({ extra: 1 });
    expect(api.list).toHaveBeenCalledWith({
      page: 1,
      pageSize: 15,
      status: "active",
      keyword: "abc",
      extra: 1,
    });
  });

  test("applies beforeSearch transform", async () => {
    const api = makeApi();
    const c = useCrudPage({
      api,
      beforeSearch: (params) => ({ ...params, decorated: true }),
    });
    await flush();
    api.list.mockClear();
    await c.query();
    expect(api.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, pageSize: 15, decorated: true }),
    );
  });
});

describe("useCrudPage — query lifecycle", () => {
  test("calls onSuccess with result", async () => {
    const onSuccess = vi.fn();
    const api = makeApi();
    useCrudPage({ api, onSuccess });
    await flush();
    expect(onSuccess).toHaveBeenCalledWith({ data: [{ id: 1 }], total: 1 });
  });

  test("clears data and calls onError when list fails", async () => {
    const onError = vi.fn();
    const api = makeApi({
      list: vi.fn().mockRejectedValue(new Error("network")),
    });
    const c = useCrudPage({ api, onError, initialFilters: { a: 1 } });
    await flush();
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "network" }));
    expect(c.data.value).toEqual([]);
    expect(c.total.value).toBe(0);
    expect(c.loading.value).toBe(false);
  });

  test("does not throw when list rejects", async () => {
    const api = makeApi({ list: vi.fn().mockRejectedValue(new Error("boom")) });
    const c = useCrudPage({ api });
    await flush();
    await expect(c.query()).resolves.toBeUndefined();
  });
});

describe("useCrudPage — pagination", () => {
  test("handlePageChange updates page and re-queries", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, immediate: false });
    c.handlePageChange(3);
    await flush();
    expect(c.page.value).toBe(3);
    expect(api.list).toHaveBeenCalledWith({ page: 3, pageSize: 15 });
  });

  test("handlePageSizeChange updates size and resets page to 1", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, immediate: false });
    c.page.value = 5;
    c.handlePageSizeChange(50);
    await flush();
    expect(c.pageSize.value).toBe(50);
    expect(c.page.value).toBe(1);
    expect(api.list).toHaveBeenCalledWith({ page: 1, pageSize: 50 });
  });

  test("refresh re-queries with current params", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, immediate: false });
    c.page.value = 2;
    await c.refresh();
    expect(api.list).toHaveBeenCalledWith({ page: 2, pageSize: 15 });
  });
});

describe("useCrudPage — reset & filters", () => {
  test("reset clears current filters back to initialFilters and resets page", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, initialFilters: { scope: "all" } });
    await flush();
    api.list.mockClear();
    c.filterValues.scope = "changed";
    c.filterValues.extra = "temp";
    c.page.value = 4;
    await c.reset();
    expect(c.filterValues).toEqual({ scope: "all" });
    expect(c.page.value).toBe(1);
    expect(api.list).toHaveBeenCalledWith({ page: 1, pageSize: 15, scope: "all" });
  });

  test("setFilters merges, resets page and re-queries", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, immediate: false });
    c.page.value = 3;
    c.setFilters({ status: "ok", extra: true });
    await flush();
    expect(c.filterValues).toEqual({ status: "ok", extra: true });
    expect(c.page.value).toBe(1);
    expect(api.list).toHaveBeenCalledWith(
      expect.objectContaining({ status: "ok", extra: true, page: 1 }),
    );
  });
});

describe("useCrudPage — delete", () => {
  test("warns and skips when delete api is missing", async () => {
    const api = makeApi({ delete: undefined });
    const c = useCrudPage({ api, immediate: false });
    await c.handleDelete(1);
    expect(c.data.value).toEqual([]);
  });

  test("calls onDeleted and re-queries on success", async () => {
    const onDeleted = vi.fn();
    const api = makeApi();
    const c = useCrudPage({ api, immediate: false, onDeleted });
    c.data.value = [{ id: 1 }, { id: 2 }];
    await c.handleDelete(1);
    expect(api.delete).toHaveBeenCalledWith(1);
    expect(onDeleted).toHaveBeenCalled();
    expect(api.list).toHaveBeenCalled();
  });

  test("rolls back a page when the last item on a page is deleted", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, immediate: false });
    c.data.value = [{ id: 1 }];
    c.page.value = 3;
    await c.handleDelete(1);
    expect(c.page.value).toBe(2);
  });

  test("keeps page when more than one item remains", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, immediate: false });
    c.data.value = [{ id: 1 }, { id: 2 }];
    c.page.value = 3;
    await c.handleDelete(1);
    expect(c.page.value).toBe(3);
  });

  test("swallows delete errors and does not re-query", async () => {
    const onDeleted = vi.fn();
    const api = makeApi({ delete: vi.fn().mockRejectedValue(new Error("forbidden")) });
    const c = useCrudPage({ api, immediate: false, onDeleted });
    await expect(c.handleDelete(9)).resolves.toBeUndefined();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(api.list).not.toHaveBeenCalled();
    expect(c.data.value).toEqual([]);
  });
});
