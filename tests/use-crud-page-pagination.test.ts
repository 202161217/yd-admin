/**
 * useCrudPagePagination 测试 — 分页双向绑定 computed 与变更事件。
 */
import { describe, test, expect } from "vite-plus/test";
import { useCrudPagePagination } from "../src/composables/use-crud-page-pagination";

function setup(props: { page: number; pageSize: number }) {
  const emit = (event: string, ...args: unknown[]) => events.push([event, ...args]);
  const events: unknown[][] = [];
  const api = useCrudPagePagination(props, emit);
  return { ...api, events };
}

describe("useCrudPagePagination", () => {
  test("internalPage reads props.page and emits update:page on write", () => {
    const { internalPage, events } = setup({ page: 3, pageSize: 20 });
    expect(internalPage.value).toBe(3);
    internalPage.value = 4;
    expect(events[0]).toEqual(["update:page", 4]);
  });

  test("internalPageSize reads props.pageSize and emits update:pageSize on write", () => {
    const { internalPageSize, events } = setup({ page: 3, pageSize: 20 });
    expect(internalPageSize.value).toBe(20);
    internalPageSize.value = 50;
    expect(events[0]).toEqual(["update:pageSize", 50]);
  });

  test("handlePageChange syncs page then emits change", () => {
    const { handlePageChange, events } = setup({ page: 1, pageSize: 10 });
    handlePageChange(5, 10);
    expect(events).toEqual([
      ["update:page", 5],
      ["change", { page: 5, pageSize: 10 }],
    ]);
  });

  test("handlePageSizeChange syncs pageSize then resets to page 1", () => {
    const { handlePageSizeChange, events } = setup({ page: 3, pageSize: 10 });
    handlePageSizeChange(25);
    expect(events).toEqual([
      ["update:pageSize", 25],
      ["change", { page: 1, pageSize: 25 }],
      ["update:page", 1],
    ]);
  });
});
