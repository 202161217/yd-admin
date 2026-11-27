/**
 * `useCrudPage.query()` 的并发语义。
 *
 * `query` 会并发发生（快速翻页、连续改筛选、`immediate` 与首次交互重叠），
 * 而 `api.list` 的返回顺序不受调用顺序约束。修复前实测两处静默错误：
 * 1. 慢的页 1 结果在快的页 3 之后返回 ⇒ 数据被覆盖成页 1，而 `page` 仍是 3
 *    （用户看到「页码与数据不匹配」）。
 * 2. 页 1 结束时 `loading` 置回 false，而页 3 **还在飞**（表格提前撤掉加载态）。
 */
import { describe, expect, test } from "vite-plus/test";
import { useCrudPage } from "../src/composables/use-crud-page";

type Resolver = (v: { data: string[]; total: number }) => void;
type Pending = { page: number; resolve: Resolver; reject: (e: unknown) => void };

/** 手动 resolve/reject 的假 API —— 已 resolve 的 promise 复现不了「后发先至」 */
function makeApi() {
  const pending: Pending[] = [];
  const api = {
    list: (params: Record<string, unknown>) =>
      new Promise<{ data: string[]; total: number }>((resolve, reject) => {
        pending.push({ page: params.page as number, resolve, reject });
      }),
  };
  return { api, pending };
}

const tick = () => new Promise((r) => setTimeout(r, 10));

describe("useCrudPage — 并发查询", () => {
  test("迟到的旧页码结果不得覆盖新页码数据（正对照在前）", async () => {
    const { api, pending } = makeApi();
    const crud = useCrudPage<string>({ api, immediate: false });

    void crud.query();
    crud.handlePageChange(3);
    expect(pending.map((p) => p.page)).toEqual([1, 3]);

    // 正对照：先到的页 3 结果确实写进 data（否则后面的断言是空验证）
    pending[1]!.resolve({ data: ["row-for-page-3"], total: 100 });
    await tick();
    expect(crud.data.value).toEqual(["row-for-page-3"]);
    expect(crud.page.value).toBe(3);

    pending[0]!.resolve({ data: ["row-for-page-1"], total: 100 });
    await tick();
    expect(crud.data.value).toEqual(["row-for-page-3"]);
    expect(crud.page.value).toBe(3);
  });

  test("在飞的请求未结束时 loading 不得提前置 false", async () => {
    const { api, pending } = makeApi();
    const crud = useCrudPage<string>({ api, immediate: false });

    void crud.query();
    crud.handlePageChange(3);
    expect(crud.loading.value).toBe(true);
    expect(pending).toHaveLength(2);

    pending[0]!.resolve({ data: ["p1"], total: 100 });
    await tick();
    // 页 3 仍在飞 —— 加载态必须留给它
    expect(crud.loading.value).toBe(true);

    pending[1]!.resolve({ data: ["p3"], total: 100 });
    await tick();
    expect(crud.loading.value).toBe(false);
  });

  test("迟到的旧请求失败时不得清空新页码的数据", async () => {
    const { api, pending } = makeApi();
    const crud = useCrudPage<string>({ api, immediate: false });

    void crud.query();
    crud.handlePageChange(3);
    pending[1]!.resolve({ data: ["row-for-page-3"], total: 100 });
    await tick();
    expect(crud.data.value).toEqual(["row-for-page-3"]);

    pending[0]!.reject(new Error("slow request failed"));
    await tick();
    expect(crud.data.value).toEqual(["row-for-page-3"]);
    expect(crud.total.value).toBe(100);
  });

  test("最后一次请求失败时仍然清空数据并回调 onError（正对照）", async () => {
    const { api, pending } = makeApi();
    const errors: Error[] = [];
    const crud = useCrudPage<string>({
      api,
      immediate: false,
      onError: (e) => errors.push(e),
    });

    void crud.query();
    pending[0]!.reject(new Error("boom"));
    await tick();
    expect(crud.data.value).toEqual([]);
    expect(crud.total.value).toBe(0);
    expect(errors).toHaveLength(1);
    expect(crud.loading.value).toBe(false);
  });

  test("单次查询的 onSuccess 正常回调（正对照）", async () => {
    const { api, pending } = makeApi();
    const seen: Array<{ data: string[]; total: number }> = [];
    const crud = useCrudPage<string>({
      api,
      immediate: false,
      onSuccess: (r) => seen.push(r),
    });

    void crud.query();
    pending[0]!.resolve({ data: ["a"], total: 1 });
    await tick();
    expect(seen).toEqual([{ data: ["a"], total: 1 }]);
  });
});
