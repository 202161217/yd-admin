/**
 * 表级 `sortMethod`（A5）—— **端到端**接线测试。
 *
 * 为什么必须有它：`useTableSort` 的单元测试只能证明 composable 自己正确；
 * 「`table.vue` 有没有把这个 prop 接到 composable 上」是**另一回事**
 * （本仓既有硬规则：接线类改动必须补组件级测试 —— 纯函数正确但没接线 = 静默失效）。
 *
 * 数据用「字符串数字 id」：内置比较是 `localeCompare(numeric)` → 数值序 `["2","10","100"]`；
 * 表级 `sortMethod` 给**逆数值序** → `["100","10","2"]`。两者结果不同 → 用例有判别力。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const DATA = [{ id: "10" }, { id: "2" }, { id: "100" }];

const COLUMNS = [{ key: "id", title: "ID", sortable: true }];

/** 逆数值序（升序语义：a 大则在前） */
const descNumeric = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  Number(b.id) - Number(a.id);

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

/** 读取当前渲染的 id 列顺序 */
function renderedIds(w: ReturnType<typeof mount>): string[] {
  return w.findAll("tbody tr").map((tr) => tr.find("td").text());
}

describe("YdTable 表级 sortMethod — 端到端", () => {
  test("表级 sortMethod 接管排序（列级未声明）", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: DATA, sortMethod: descNumeric },
    });
    await nextTick();
    await wrapper.find(".yd-table__sort-btn").trigger("click");
    await nextTick();
    expect(renderedIds(wrapper)).toEqual(["100", "10", "2"]);
  });

  test("正对照：不传 sortMethod 时用内置比较", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLUMNS, data: DATA },
    });
    await nextTick();
    await wrapper.find(".yd-table__sort-btn").trigger("click");
    await nextTick();
    expect(renderedIds(wrapper)).toEqual(["2", "10", "100"]);
  });

  test("列级 sortMethod 优先于表级", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "id",
            title: "ID",
            sortable: true,
            // 升序语义 → 期望 ["2","10","100"]，与表级的逆序相反
            sortMethod: (a: Record<string, unknown>, b: Record<string, unknown>) =>
              Number(a.id) - Number(b.id),
          },
        ],
        data: DATA,
        sortMethod: descNumeric,
      },
    });
    await nextTick();
    await wrapper.find(".yd-table__sort-btn").trigger("click");
    await nextTick();
    expect(renderedIds(wrapper)).toEqual(["2", "10", "100"]);
  });
});
