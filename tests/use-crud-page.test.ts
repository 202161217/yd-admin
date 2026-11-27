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

  /**
   * 分页器的边界状态会把坏值直接传进来（清空页码框 → `NaN`，
   * 末页点「下一页」算出越界值）。这些值若原样进请求参数，
   * 后端收到的是 `page: null`（`NaN` 被 JSON 序列化）/ `pageSize: -5`。
   * 与 `use-table-data-pipeline.handlePageSizeChange` 同口径钳制。
   */
  test("degenerate page / pageSize are clamped before hitting the API", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, pageSize: 20, immediate: false });

    for (const bad of [Number.NaN, 0, -3]) {
      api.list.mockClear();
      c.handlePageChange(bad);
      await flush();
      expect(c.page.value).toBe(1);
      expect(api.list).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
    }

    for (const bad of [Number.NaN, 0, -5]) {
      api.list.mockClear();
      c.handlePageSizeChange(bad);
      await flush();
      expect(c.pageSize.value).toBe(20); // 回落本次实例的默认页长，不是硬编码 15
      expect(api.list).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
    }

    // 合法值不受影响，小数向下取整（正对照）
    api.list.mockClear();
    c.handlePageChange(3);
    await flush();
    expect(api.list).toHaveBeenCalledWith({ page: 3, pageSize: 20 });

    api.list.mockClear();
    c.handlePageSizeChange(2.7);
    await flush();
    expect(c.pageSize.value).toBe(2);
  });

  /**
   * 配置项同样是 `number`：`pageSize: 0` / `NaN` 会让**首次请求**就发出
   * `pageSize: 0`（后端要么 500、要么返回全量），且 `handlePageSizeChange`
   * 的回落值正是这个坏值 —— 一次坏配置让后续每一次请求都带着它。
   * 与 `use-table-data-pipeline.effectivePageSize` 同口径钳制到 ≥1。
   */
  test("a degenerate configured pageSize never reaches the API", async () => {
    for (const bad of [0, Number.NaN, -10]) {
      const api = makeApi();
      const c = useCrudPage({ api, pageSize: bad, immediate: false });
      expect(c.pageSize.value).toBeGreaterThanOrEqual(1);
      c.handlePageSizeChange(bad);
      await flush();
      const params = api.list.mock.calls[0]![0] as { pageSize: number };
      expect(params.pageSize).toBeGreaterThanOrEqual(1);
    }
  });

  /**
   * `page` / `pageSize` 是公开可写的 ref，消费者常见的写法是
   * `page.value = Math.ceil(total / pageSize.value)` —— total 未知时就是 `NaN`。
   * 交互入口（handlePageChange）有归一，程序化写入没有，`refresh()` 原样发出。
   * 与 `use-table-data-pipeline` 在 `effectivePageSize` 读时钳制同口径。
   */
  test("programmatic writes to page / pageSize are normalized before the request", async () => {
    const api = makeApi();
    const c = useCrudPage({ api, pageSize: 20, immediate: false });

    c.page.value = Number.NaN;
    c.pageSize.value = 0;
    await c.refresh();
    expect(api.list).toHaveBeenCalledWith({ page: 1, pageSize: 20 });
    // 写回：分页器读的是这两个 ref，状态必须与请求参数一致
    expect(c.page.value).toBe(1);
    expect(c.pageSize.value).toBe(20);

    // 正对照：合法的直接赋值不受影响
    api.list.mockClear();
    c.page.value = 7;
    await c.refresh();
    expect(api.list).toHaveBeenCalledWith({ page: 7, pageSize: 20 });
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

  /**
   * `initialFilters` 是消费方的对象，`reset()` 的语义是「恢复为创建时那份」。
   * 创建后消费方改自己的对象（把 `{ status: "active" }` 改成 `"archived"`），
   * 基线不应跟着变 —— 否则「重置」恢复到的是别处刚写进去的值。
   */
  test("reset restores the creation-time snapshot, not the live options object", async () => {
    const api = makeApi();
    const filters: Record<string, unknown> = { status: "active" };
    const c = useCrudPage({ api, initialFilters: filters, immediate: false });

    filters.status = "archived";
    c.filterValues.status = "draft";
    await c.reset();
    expect(c.filterValues).toEqual({ status: "active" });
  });

  /**
   * 浅拷贝不足以隔离基线：筛选值里的数组 / 对象与消费方共享引用，
   * 控件把数组原地清空后，重置恢复到的也是一份空数组。
   *
   * 第二轮是关键：`reset()` 若把快照里的数组**直接挂给** `filterValues`，
   * 首轮断言仍绿，但下一轮原地修改就写进了基线 —— 必须每轮都是新副本。
   */
  test("reset restores nested filter values after they are mutated in place", async () => {
    const api = makeApi();
    const c = useCrudPage({
      api,
      initialFilters: { tags: ["a", "b"] },
      immediate: false,
    });

    for (let round = 0; round < 2; round++) {
      (c.filterValues.tags as string[]).push("c");
      await c.reset();
      expect(c.filterValues.tags).toEqual(["a", "b"]);
    }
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
