/**
 * D-2 回归：编辑 **`rowKey` 所在列**时，modified 标记必须仍然生效。
 *
 * 根因：`modifiedCells` 的**标记键**用「**编辑前**的行」算行键
 * （`use-table-cell-editing.ts` 的 `getRowKeyStr(row)`），而表体
 * （`table-body.vue` 的 `isCellModified`）用「**当前行**」算 —— 一旦被编辑的列
 * **就是 `rowKey` 列**，行键在编辑后发生变化，两边算出的 key 永久失配
 * ⇒ `--modified` 高亮**静默失效**（数据写回是对的，只是不显示「已修改」）。
 *
 * ⚠️ 另外覆盖「默认 `rowKey`（`__key`，数据里没有该字段）」这一路：
 * 行键会回落到**行在数据数组中的下标**，而编辑会把行对象**整体替换**
 * （`{...row, [col]: v}`）—— 用**编辑前的行对象**去新数组里找下标会得 `-1`，
 * 回落到 `__row_unknown`，同样与表体的查找键失配。
 *
 * ⚠️ `useTableCustom` 的 `storageKey` 默认 `"default"`，列可见性会写 localStorage
 * ⇒ 逐例清理，避免用例间串状态。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

let wrapper: VueWrapper | null = null;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
  localStorage.clear();
});

/** 打开第 `rowIndex` 行第 `colIndex` 列的编辑器，写入 `value` 并提交 */
async function editCell(w: VueWrapper, rowIndex: number, colIndex: number, value: string) {
  const td = w.findAll("tbody tr")[rowIndex]!.findAll("td")[colIndex]!;
  await td.trigger("click");
  await nextTick();
  const input = w.find(".yd-table__editor-input");
  expect(input.exists()).toBe(true);
  await input.setValue(value);
  await input.trigger("blur");
  await nextTick();
}

describe("D-2 编辑 rowKey 列后的 modified 标记", () => {
  test("显式 rowKey：编辑 rowKey 所在列后标记仍生效", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID", editor: "input" },
          { key: "name", title: "Name" },
        ],
        data: [
          { id: 1, name: "A" },
          { id: 2, name: "B" },
        ],
        rowKey: "id",
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-table__td--modified").exists()).toBe(false);

    await editCell(wrapper, 0, 0, "9");

    const modified = wrapper.findAll(".yd-table__td--modified");
    expect(modified).toHaveLength(1);
    // 标记落在**被编辑的那一格**（且已显示新值）
    expect(modified[0]!.text()).toBe("9");
  });

  test("默认 rowKey（数据里没有该字段）：编辑任意列后标记生效", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "name", title: "Name" },
          { key: "age", title: "Age", editor: "input" },
        ],
        data: [
          { name: "A", age: 1 },
          { name: "B", age: 2 },
        ],
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();

    await editCell(wrapper, 1, 1, "20");

    const modified = wrapper.findAll(".yd-table__td--modified");
    expect(modified).toHaveLength(1);
    expect(modified[0]!.text()).toBe("20");
  });

  test("显式 rowKey：编辑非 rowKey 列仍然生效（对照，防回归）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          { key: "id", title: "ID" },
          { key: "age", title: "Age", editor: "input" },
        ],
        data: [
          { id: 1, age: 1 },
          { id: 2, age: 2 },
        ],
        rowKey: "id",
        editConfig: { trigger: "click" },
      },
    });
    await nextTick();

    await editCell(wrapper, 1, 1, "20");

    const modified = wrapper.findAll(".yd-table__td--modified");
    expect(modified).toHaveLength(1);
    expect(modified[0]!.text()).toBe("20");
  });
});
