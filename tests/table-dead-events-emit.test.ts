/**
 * YdTable 死事件收口测试 —— 4 个「声明了但从未发射」的事件现已接入真实发射点。
 *
 * 背景（2026-10-09 审计 + 2026-10-10 收口）：
 *   `cell-focus` / `cell-validate` / `import` / `proxy-data-load` 此前只在 `Emits` 接口与文档里
 *   承诺，全库从未 `emit` —— 是典型的「声明了但永不触发」死事件。本次在各自天然完成点接入真实发射：
 *     - `cell-focus`      → `useTableKeyboard.focusCell`（点击聚焦 / 方向键导航都会触发）
 *     - `cell-validate`   → `useTableValidation.validateCell`（每单元格校验完成）
 *     - `import`          → `useTableImport.importFromString`（解析成功）
 *     - `proxy-data-load` → `useTableProxy.loadData`（远端数据落库后）
 *
 * 验证路径（遵循项目测试纪律）：挂真实组件，通过 `wrapper.vm` 调**已 expose** 的实例方法，
 * 断言 `wrapper.emitted()` —— 而不是读内部状态。`wrapper.vm` 在本组件（`<script setup>` +
 * `defineExpose`）上确实暴露了这些方法（见 `table-expose-groups.test.ts` 同款用法）。
 *
 * ⚠️ 断言落在「因该行为而改变」的量上：事件是否被发射 + 参数是否正确。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column, EditRules } from "../src/components/data-display/table/types";

const COLUMNS: Column[] = [{ key: "name", title: "Name" }];

describe("YdTable 死事件真实发射", () => {
  test("cell-focus：focusCell 触发 (rowIndex, columnKey)", async () => {
    const data = [{ name: "a" }];
    const wrapper = mount(YdTable, { props: { columns: COLUMNS, data } as never });
    await flushPromises();
    const vm = wrapper.vm as Record<string, any>;

    expect(wrapper.emitted("cell-focus")).toBeUndefined();

    vm.focusCell(0, "name");

    expect(wrapper.emitted("cell-focus")).toBeTruthy();
    expect(wrapper.emitted("cell-focus")![0]).toEqual([0, "name"]);
  });

  test("cell-validate：validateCell 触发 (rowIndex, columnKey, valid)", async () => {
    const data = [{ name: "a" }];
    const editRules: EditRules = { name: [{ required: true }] };
    const wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data, editRules } as never,
    });
    await flushPromises();
    const vm = wrapper.vm as Record<string, any>;
    const row = (vm.getData() as Record<string, unknown>[])[0]!;

    expect(wrapper.emitted("cell-validate")).toBeUndefined();

    // 空值 → 不通过
    vm.validateCell(0, "name", "", row);
    expect(wrapper.emitted("cell-validate")![0]).toEqual([0, "name", false]);

    // 有值 → 通过
    vm.validateCell(0, "name", "x", row);
    expect(wrapper.emitted("cell-validate")![1]).toEqual([0, "name", true]);
  });

  test("import：importFromString 触发 (data)", async () => {
    const wrapper = mount(YdTable, { props: { data: [] } as never });
    await flushPromises();
    const vm = wrapper.vm as Record<string, any>;

    expect(wrapper.emitted("import")).toBeUndefined();

    const result = vm.importFromString('[{"a":1},{"a":2}]', "json");
    expect(result).toHaveLength(2);
    expect(wrapper.emitted("import")![0]).toEqual([[{ a: 1 }, { a: 2 }]]);
  });

  test("proxy-data-load：loadData 成功后触发 (data, total)", async () => {
    const query = vi.fn().mockResolvedValue({ list: [{ name: "x" }], total: 42 });
    const proxyConfig = {
      ajax: { query },
      response: { list: "list", total: "total" },
    };
    const wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: [], proxyConfig } as never,
    });
    await flushPromises();
    const vm = wrapper.vm as Record<string, any>;

    expect(wrapper.emitted("proxy-data-load")).toBeUndefined();

    await vm.loadData();
    await flushPromises();

    expect(wrapper.emitted("proxy-data-load")).toBeTruthy();
    expect(wrapper.emitted("proxy-data-load")![0]).toEqual([[{ name: "x" }], 42]);
  });
});
