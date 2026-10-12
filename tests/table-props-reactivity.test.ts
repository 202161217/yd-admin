/**
 * 子组件 props **运行期响应式**回归测试。
 *
 * 缺陷背景：`table.vue` 曾把 `useTableSubComponentProps` 的选项写成**取值快照**
 * （`hover: props.hover`），而 `headerProps` / `bodyProps` 是 computed —— 快照对 computed
 * 不构成依赖，于是**运行期改这些 prop 子组件不更新**（`stripe` / `hover` / `spanMethod` /
 * `mergeCells` / `rowHeight` … 全受影响，属「声明了但不生效」的静默缺陷）。
 *
 * 修法：`table.vue` 把这些选项写成 **getter 属性**（`get hover() { return props.hover; }`），
 * computed 读取时才惰性求值 → 追踪到 `props`。本文件钉死「改 prop → 子组件重算」。
 *
 * 每条都配「正对照」（改前旧值可见 / 改后新值可见），确保不是「本来就那样」的假绿。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const COLS = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];
const DATA = [
  { name: "Alice", age: 25 },
  { name: "Bob", age: 30 },
];

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

const hasClass = (w: ReturnType<typeof mount>, sel: string, cls: string) =>
  w.findAll(sel).some((el) => el.classes().includes(cls));

describe("YdTable 子组件 props 运行期响应式", () => {
  test("stripe：false → true 后斑马纹生效", async () => {
    wrapper = mount(YdTable, { props: { columns: COLS, data: DATA, stripe: false } });
    await nextTick();
    expect(hasClass(wrapper, "tbody tr", "yd-table__tr--stripe")).toBe(false); // 正对照：旧值
    await wrapper.setProps({ stripe: true });
    await nextTick();
    expect(hasClass(wrapper, "tbody tr", "yd-table__tr--stripe")).toBe(true); // 新值生效
  });

  test("hover：true → false 后行 hover 类消失", async () => {
    wrapper = mount(YdTable, { props: { columns: COLS, data: DATA, hover: true } });
    await nextTick();
    expect(hasClass(wrapper, "tbody tr", "yd-table__tr--hover")).toBe(true);
    await wrapper.setProps({ hover: false });
    await nextTick();
    expect(hasClass(wrapper, "tbody tr", "yd-table__tr--hover")).toBe(false);
  });

  test("spanMethod：合并列数 2 → 1 后单元格重新出现", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: [{ name: "Alice", age: 25 }],
        spanMethod: () => ({ rowspan: 1, colspan: 2 }),
      },
    });
    await nextTick();
    expect(wrapper.findAll("tbody tr td").length).toBe(1);
    await wrapper.setProps({ spanMethod: () => ({ rowspan: 1, colspan: 1 }) });
    await nextTick();
    expect(wrapper.findAll("tbody tr td").length).toBe(2);
  });

  test("mergeCells：声明式合并运行期改配置后重算", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: [{ name: "Alice", age: 25 }],
        mergeCells: [{ row: 0, col: "name", colspan: 2 }],
      },
    });
    await nextTick();
    expect(wrapper.findAll("tbody tr td").length).toBe(1);
    await wrapper.setProps({ mergeCells: [] });
    await nextTick();
    expect(wrapper.findAll("tbody tr td").length).toBe(2);
  });

  test("rowHeight：虚拟行行高随 prop 变更（断言落在 bodyProps.rowHeight 驱动的样式上）", async () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `R${i}` }));
    wrapper = mount(YdTable, {
      props: {
        columns: [{ key: "name", title: "N" }],
        data: rows,
        virtualScroll: true,
        rowHeight: 40,
        height: 200,
      },
    });
    await nextTick();
    // 取第一个「带 style 的 role=row」（首个 role=row 是表头，无行高样式）
    const rowStyle = () =>
      wrapper!
        .findAll("[role='row']")
        .map((el) => el.attributes("style") ?? "")
        .find((s) => s.includes("height")) ?? "";
    // ⚠️ 断言「行高样式」而不是「可见行数」：后者由虚拟滚动 composable 驱动，
    //    即使 bodyProps.rowHeight 是快照也会变 → 是假绿。
    expect(rowStyle()).toContain("height: 40px");
    await wrapper.setProps({ rowHeight: 80 });
    await nextTick();
    expect(rowStyle()).toContain("height: 80px");
  });

  test("columns：改列标题后表头文字更新（headerProps 亦响应式）", async () => {
    wrapper = mount(YdTable, { props: { columns: COLS, data: DATA } });
    await nextTick();
    expect(wrapper.find("thead").text()).toContain("Name");
    await wrapper.setProps({ columns: [{ key: "name", title: "FullName" }, COLS[1]!] });
    await nextTick();
    expect(wrapper.find("thead").text()).toContain("FullName");
  });

  test("正对照：data 变更本就响应式（修前修后一致）", async () => {
    wrapper = mount(YdTable, { props: { columns: COLS, data: DATA } });
    await nextTick();
    expect(wrapper.findAll("tbody tr").length).toBe(2);
    await wrapper.setProps({ data: [DATA[0]!] });
    await nextTick();
    expect(wrapper.findAll("tbody tr").length).toBe(1);
  });
});
