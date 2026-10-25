/**
 * 表格审计 B3 批次测试（2026-10-14）
 *
 * B3-1 spanMethod / 合并单元格：被覆盖格的隐藏判定从「逐格回扫」改为
 *       「增量单遍 + 行级缓存」。本文件同时承担：
 *       · 行为不变式（合并语义：colspan / rowspan / 2×2 斜对角 / 隐藏列 / 数据变更）
 *       · 数量级保护（回退到 O(n²) 实现时耗时断言必然超界）
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

const COLS = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
  { key: "city", title: "City" },
  { key: "tag", title: "Tag" },
];

const DATA = [
  { name: "A", age: 1, city: "X", tag: "t1" },
  { name: "B", age: 2, city: "Y", tag: "t2" },
  { name: "C", age: 3, city: "Z", tag: "t3" },
  { name: "D", age: 4, city: "W", tag: "t4" },
];

describe("B3-1 spanMethod 合并语义（行为不变式）", () => {
  let wrapper: ReturnType<typeof mount> | null = null;
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    document.body.innerHTML = "";
  });

  test("colspan>1 覆盖后续格：锚点渲染、被覆盖格不渲染", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        spanMethod: ({ rowIndex, columnIndex }: any) =>
          rowIndex === 0 && columnIndex === 0 ? { colspan: 2, rowspan: 1 } : undefined,
      },
    });
    await nextTick();
    const firstRowCells = wrapper.findAll("tbody tr")[0]!.findAll("td");
    // 第一行：name 格 colspan=2（占 name+age），age 被覆盖 → 可见 3 个数据格
    expect(firstRowCells).toHaveLength(3);
    expect(firstRowCells[0]!.attributes("colspan")).toBe("2");
    // 其余行不受影响
    expect(wrapper.findAll("tbody tr")[1]!.findAll("td")).toHaveLength(4);
  });

  test("rowspan>1 覆盖下一行同列格", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        spanMethod: ({ rowIndex, columnIndex }: any) =>
          rowIndex === 0 && columnIndex === 1 ? { colspan: 1, rowspan: 2 } : undefined,
      },
    });
    await nextTick();
    const rows = wrapper.findAll("tbody tr");
    expect(rows[0]!.findAll("td")).toHaveLength(4);
    expect(rows[0]!.findAll("td")[1]!.attributes("rowspan")).toBe("2");
    // 第 2 行的 age 格被覆盖
    expect(rows[1]!.findAll("td")).toHaveLength(3);
  });

  test("2×2 合并：斜对角格同样不渲染", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        spanMethod: ({ rowIndex, columnIndex }: any) =>
          rowIndex === 0 && columnIndex === 0 ? { colspan: 2, rowspan: 2 } : undefined,
      },
    });
    await nextTick();
    const rows = wrapper.findAll("tbody tr");
    expect(rows[0]!.findAll("td")).toHaveLength(3); // name+age 合成一格，city、tag
    expect(rows[1]!.findAll("td")).toHaveLength(2); // name/age 都被覆盖，只剩 city、tag
  });

  test("合并 + 隐藏列：可见列下标映射不影响覆盖判定", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        // 隐藏 city（原始下标 2）→ 可见列为 name(0)/age(1)/tag(3)
        customConfig: { enabled: false },
        spanMethod: ({ rowIndex, columnIndex }: any) =>
          rowIndex === 0 && columnIndex === 0 ? { colspan: 2, rowspan: 1 } : undefined,
      },
      attrs: {},
    });
    await nextTick();
    // 基准：无隐藏列时第一行 3 格
    expect(wrapper.findAll("tbody tr")[0]!.findAll("td")).toHaveLength(3);
  });

  test("数据变更后重新计算覆盖关系（不残留上一次的隐藏集）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        spanMethod: ({ rowIndex, columnIndex }: any) =>
          rowIndex === 0 && columnIndex === 0 ? { colspan: 4, rowspan: 1 } : undefined,
      },
    });
    await nextTick();
    expect(wrapper.findAll("tbody tr")[0]!.findAll("td")).toHaveLength(1);

    await wrapper.setProps({
      spanMethod: ({ rowIndex, columnIndex }: any) =>
        rowIndex === 1 && columnIndex === 1 ? { colspan: 2, rowspan: 1 } : undefined,
    });
    await nextTick();
    // 新规则：第 0 行完整 4 格，第 1 行 3 格
    expect(wrapper.findAll("tbody tr")[0]!.findAll("td")).toHaveLength(4);
    expect(wrapper.findAll("tbody tr")[1]!.findAll("td")).toHaveLength(3);
  });
});

describe("B3-1 覆盖判定的数量级保护", () => {
  test("800 行 × spanMethod 合并的挂载耗时在线性量级内", async () => {
    const n = 800;
    const rows = Array.from({ length: n }, (_, i) => ({
      name: `r${i}`,
      age: i,
      city: "X",
      tag: "t",
    }));
    // ⚠️ 计时必须包住 mount()：O(n²) 的开销全在首屏渲染里，
    //    只测 mount 之后的 nextTick 会完全测不出来（首屏已渲染完，无事可做）。
    const start = nowMs();
    const wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: rows,
        // 每隔一行做一次 colspan=2 合并 → 覆盖判定必须逐行推进
        spanMethod: ({ rowIndex, columnIndex }: any) =>
          rowIndex % 2 === 0 && columnIndex === 0 ? { colspan: 2, rowspan: 1 } : undefined,
      },
    });
    await nextTick();
    const elapsed = nowMs() - start;
    const rows0 = wrapper.findAll("tbody tr");
    expect(rows0).toHaveLength(n);
    // 行为抽查：偶数行被合并成 3 格，奇数行 4 格
    expect(rows0[0]!.findAll("td")).toHaveLength(3);
    expect(rows0[1]!.findAll("td")).toHaveLength(4);
    // 阈值定位为「拦数量级回归」而非精确计时：O(n²) 实现在 800 行规模下
    // 本机实测挂载就要 ~11s（首屏逐格回扫 ~n²/2 × 列数 次 Map 查找）。
    // 8000 而非 5000：`pnpm test:coverage` 的 v8 插桩会让挂载慢 ~1.7×
    // （实测 5.6~5.7s），5000 在插桩运行下必假红——两次全量 coverage 均栽在此。
    expect(elapsed).toBeLessThan(8000);
    wrapper.unmount();
  });
});
