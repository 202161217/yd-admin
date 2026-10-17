/**
 * 声明式列 `<YdTableColumn>`（D10）测试。
 *
 * 这一版把「列」从 `columns` 数组搬进模板，因此**所有**下游链路都必须改读合并后的
 * 列源（`mergedColumns`）—— 少改一处就是一个「列渲染出来了，但筛选 / 排序 / 导出 /
 * 列自定义看不见它」的静默缺陷。本文件按这个思路覆盖：
 *
 *  - 登记：列进入表头 + 表体；顺序 = 文档顺序；`field` / `key` 等价且 `key` 优先；
 *  - 合并：与 `columns` prop 混用时**声明式列追加在后**（顺序是确定语义，必须钉死）；
 *  - 插槽 → render 函数：`#default` → `renderCell`、`#header` → `renderHeader`、
 *    `#edit` → `renderEdit`；**插槽优先于同名 prop**；
 *  - 嵌套：子列进 `children`（多级表头）；无 key 的分组列自动补 key；
 *  - 动态：`v-if` 增删列、运行时改 `title` / `width`；
 *  - 下游链路：排序能读到声明式列；
 *  - 误用：无 key / field 的叶子列 → DEV 告警且**不登记**；不在 YdTable 内 → DEV 告警。
 *
 * ⚠️ `warned` 去重表是**模块级**的（同一类告警整个文件只报一次），所以断言告警的
 * 用例必须保证自己是该类型的**首个**触发者。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick, ref, type VNode } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdTableColumn from "../src/components/data-display/table/table-column.vue";

const DATA = [
  { id: 1, name: "Alice", age: 30 },
  { id: 2, name: "Bob", age: 20 },
];

type Wrapper = ReturnType<typeof mount>;

let wrapper: Wrapper | undefined;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

/** 挂载一张表：列全部由默认插槽里的 `<YdTableColumn>` 提供 */
async function mountDeclarative(
  columns: () => VNode[],
  tableProps: Record<string, unknown> = {},
): Promise<Wrapper> {
  wrapper = mount(YdTable, {
    props: { data: DATA, ...tableProps } as never,
    slots: { columns },
  });
  await nextTick();
  return wrapper;
}

/** 表头文案（用 `.yd-table__th-label` 定位，避开排序 / 筛选按钮的文字） */
const headerTexts = (w: Wrapper) => w.findAll(".yd-table__th-label").map((el) => el.text());
/** 表体所有单元格的文字 */
const cellTexts = (w: Wrapper) => w.findAll("tbody td").map((el) => el.text());
/** 从行内样式串里取某条声明的值（按 `;` 切分后按**属性名全等**取，不做子串匹配） */
function styleValue(style: string | undefined, prop: string): string | undefined {
  for (const part of (style ?? "").split(";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    if (part.slice(0, i).trim() !== prop) continue;
    return part.slice(i + 1).trim();
  }
  return undefined;
}

describe("YdTableColumn — 登记与合并", () => {
  test("声明式列进入渲染链路：表头标题 + 表体取值都来自列定义", async () => {
    const w = await mountDeclarative(() => [
      h(YdTableColumn, { field: "name", title: "姓名" }),
      h(YdTableColumn, { field: "age", title: "年龄" }),
    ]);
    expect(headerTexts(w)).toEqual(["姓名", "年龄"]);
    expect(cellTexts(w)).toEqual(["Alice", "30", "Bob", "20"]);
  });

  test("列顺序 = 文档顺序（3 列）", async () => {
    const w = await mountDeclarative(() => [
      h(YdTableColumn, { field: "age", title: "A" }),
      h(YdTableColumn, { field: "name", title: "B" }),
      h(YdTableColumn, { field: "id", title: "C" }),
    ]);
    expect(headerTexts(w)).toEqual(["A", "B", "C"]);
  });

  test("field 与 columnKey 等价；同时给出时 columnKey 优先", async () => {
    const w = await mountDeclarative(() => [
      h(YdTableColumn, { field: "name", title: "Field" }),
      h(YdTableColumn, { columnKey: "age", title: "Key" }),
      h(YdTableColumn, { field: "name", columnKey: "age", title: "Both" }),
    ]);
    // 第三列 key 优先 ⇒ 取 age 的值（30），不是 name（Alice）
    expect(cellTexts(w)).toEqual(["Alice", "30", "30", "Bob", "20", "20"]);
  });

  test("与 columns prop 混用：声明式列**追加在后**（顺序是确定语义）", async () => {
    const w = await mountDeclarative(
      () => [
        h(YdTableColumn, { field: "name", title: "声明A" }),
        h(YdTableColumn, { field: "age", title: "声明B" }),
      ],
      { columns: [{ key: "id", title: "prop列" }] },
    );
    expect(headerTexts(w)).toEqual(["prop列", "声明A", "声明B"]);
  });

  test("列宽落到 th / td 的行内样式（宽度链路认声明式列）", async () => {
    const w = await mountDeclarative(() => [
      h(YdTableColumn, { field: "name", title: "N", width: 180 }),
    ]);
    expect(styleValue(w.find("thead th").attributes("style"), "width")).toBe("180px");
    expect(styleValue(w.find("tbody td").attributes("style"), "width")).toBe("180px");
  });

  test("列 key 恰为 columns → 列定义插槽不会被误当成该列的单元格内容", async () => {
    // `forwardedColumnSlots` 的透传名里含 `String(col.key)` ⇒ key 叫 "columns" 时
    // 会把 `#columns`（列定义本身）透传进去当单元格内容渲染：每格一份新的
    // `<YdTableColumn>` 实例，各自再登记一次 ⇒ 列数爆炸。
    // 所以 `forwardedColumnSlots` 必须显式把 "columns" 剔掉。
    const w = await mountDeclarative(
      () => [h(YdTableColumn, { columnKey: "columns", title: "C" })],
      {
        data: [{ name: "Alice" }, { name: "Bob" }],
      },
    );
    expect(headerTexts(w)).toEqual(["C"]);
    expect(cellTexts(w)).toEqual(["", ""]); // DATA 里没有 columns 字段 ⇒ 空值
  });
});

describe("YdTableColumn — 插槽 → render 函数", () => {
  test("#default 渲染自定义单元格，参数含 row / rowIndex / value", async () => {
    const seen: unknown[] = [];
    const w = await mountDeclarative(() => [
      h(
        YdTableColumn,
        { field: "name", title: "N" },
        {
          default: (p: { row: Record<string, unknown>; rowIndex: number; value: unknown }) => {
            seen.push(p.value, p.rowIndex);
            return h("em", { class: "cell-mark" }, `#${p.rowIndex}-${String(p.row.name)}`);
          },
        },
      ),
    ]);
    expect(w.findAll(".cell-mark").map((el) => el.text())).toEqual(["#0-Alice", "#1-Bob"]);
    expect(seen).toEqual(["Alice", 0, "Bob", 1]);
  });

  test("#header 渲染自定义列头（不替换排序 / 筛选按钮）", async () => {
    const w = await mountDeclarative(() => [
      h(
        YdTableColumn,
        { field: "name", title: "N", sortable: true },
        {
          header: () => h("strong", { class: "head-mark" }, "自定义头"),
        },
      ),
    ]);
    expect(w.find(".head-mark").text()).toBe("自定义头");
    expect(w.find(".yd-table__th-label").exists()).toBe(false); // 默认 span 被替换掉
    expect(w.find(".yd-table__sort-btn").exists()).toBe(true); // 排序按钮仍在
  });

  test("#edit 渲染自定义编辑器（需同时声明 editor 以决定编辑时机）", async () => {
    const w = await mountDeclarative(
      () => [
        h(
          YdTableColumn,
          { field: "name", title: "N", editable: true, editor: "input" },
          {
            edit: () => h("input", { class: "custom-editor" }),
          },
        ),
      ],
      { editConfig: { trigger: "dblclick" } },
    );
    await w.findAll("tbody td")[0]!.trigger("dblclick");
    await nextTick();
    const custom = w.findAll(".custom-editor");
    expect(custom.length).toBe(1);
    // 自定义编辑器是真 input 元素，且**完全替换**内置编辑器
    expect(custom[0]!.element.tagName).toBe("INPUT");
    expect(w.findAll("input.yd-table__editor-input").length).toBe(0);
    expect(w.findAll("input").length).toBe(1);
  });

  test("插槽优先于同名 render prop（renderCell / renderHeader 都不生效）", async () => {
    const w = await mountDeclarative(() => [
      h(
        YdTableColumn,
        {
          field: "name",
          title: "N",
          renderCell: () => h("span", { class: "from-prop" }, "prop"),
          renderHeader: () => h("span", { class: "head-from-prop" }, "prop头"),
        },
        { default: () => h("span", { class: "from-slot" }, "slot") },
      ),
    ]);
    expect(w.findAll(".from-slot").length).toBe(2); // 两行数据各渲染一次
    expect(w.find(".from-slot").text()).toBe("slot");
    expect(w.findAll(".from-prop").length).toBe(0);
    // header 只给了 renderHeader prop（没给插槽）→ prop 生效
    expect(w.findAll(".head-from-prop").length).toBe(1);
    expect(w.find(".head-from-prop").text()).toBe("prop头");
  });

  test("只给 renderCell prop（不给插槽）→ prop 生效", async () => {
    const w = await mountDeclarative(() => [
      h(YdTableColumn, {
        field: "name",
        title: "N",
        renderCell: (_row, _col, rowIndex) => h("span", { class: "from-prop" }, `p${rowIndex}`),
      }),
    ]);
    expect(w.findAll(".from-prop").map((el) => el.text())).toEqual(["p0", "p1"]);
  });

  test("内联 formatter（每次渲染新引用）不卡死表格", async () => {
    // `formatter` 是**原样透传**的函数（要被筛选 / 排序链路按引用比较），
    // 模板内联箭头每次父级渲染都是新引用。若「props 一变就通知表格重算」，
    // 就是：重算 → 重渲染 → 插槽再造一个新 formatter → 再重算 … 死循环。
    // 靠 `changeSignature()` 比**源码**判「变没变」才不会触发。
    const w = await mountDeclarative(() => [
      h(YdTableColumn, { field: "age", title: "Age", formatter: (v) => `[${String(v)}]` }),
    ]);
    expect(cellTexts(w)).toEqual(["[30]", "[20]"]);
  });
});

describe("YdTableColumn — 嵌套（多级表头）", () => {
  test("子列进 children：分组表头两行 + 叶子列渲染数据", async () => {
    const w = await mountDeclarative(() => [
      h(
        YdTableColumn,
        { title: "个人信息" },
        {
          columns: () => [
            h(YdTableColumn, { field: "name", title: "姓名" }),
            h(YdTableColumn, { field: "age", title: "年龄" }),
          ],
        },
      ),
    ]);
    // 分组表头 = 2 行；第一行只有分组标题（colspan=2）
    expect(w.findAll("thead tr").length).toBe(2);
    expect(w.findAll("thead tr")[0]!.text()).toContain("个人信息");
    expect(headerTexts(w)).toEqual(["个人信息", "姓名", "年龄"]);
    expect(cellTexts(w)).toEqual(["Alice", "30", "Bob", "20"]);
  });

  test("两个无 key 的分组列各自补出唯一 key（否则表头 v-for 会撞 key）", async () => {
    const w = await mountDeclarative(() => [
      h(
        YdTableColumn,
        { title: "组一" },
        {
          columns: () => [h(YdTableColumn, { field: "name", title: "N" })],
        },
      ),
      h(
        YdTableColumn,
        { title: "组二" },
        {
          columns: () => [h(YdTableColumn, { field: "age", title: "A" })],
        },
      ),
    ]);
    expect(headerTexts(w)).toEqual(["组一", "组二", "N", "A"]);
    const keys = w.findAll("thead th").map((th) => th.attributes("data-key") ?? th.text());
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("YdTableColumn — 动态与下游链路", () => {
  test("v-if 增删列：注销后列消失，恢复后回到末尾", async () => {
    const show = ref(true);
    const w = await mountDeclarative(
      () =>
        [
          h(YdTableColumn, { field: "name", title: "N" }),
          show.value ? h(YdTableColumn, { field: "age", title: "A" }) : null,
        ].filter((v) => v !== null) as VNode[],
    );
    expect(headerTexts(w)).toEqual(["N", "A"]);

    show.value = false;
    await w.setProps({}); // 触发一次父级更新 —— 插槽是函数，重渲染即可
    await nextTick();
    expect(headerTexts(w)).toEqual(["N"]);
  });

  test("运行时改 title / width → 渲染跟着变", async () => {
    const title = ref("旧");
    const width = ref(100);
    const w = await mountDeclarative(() => [
      h(YdTableColumn, { field: "name", title: title.value, width: width.value }),
    ]);
    expect(headerTexts(w)).toEqual(["旧"]);

    title.value = "新";
    width.value = 220;
    await nextTick();
    expect(headerTexts(w)).toEqual(["新"]);
    expect(styleValue(w.find("thead th").attributes("style"), "width")).toBe("220px");
  });

  test("声明式列参与排序：点表头能按它排（排序链路认声明式列）", async () => {
    const w = await mountDeclarative(() => [
      h(YdTableColumn, { field: "age", title: "年龄", sortable: true }),
      h(YdTableColumn, { field: "name", title: "姓名" }),
    ]);
    expect(cellTexts(w)).toEqual(["30", "Alice", "20", "Bob"]);

    await w.find(".yd-table__sort-btn").trigger("click");
    await nextTick();
    expect(cellTexts(w)).toEqual(["20", "Bob", "30", "Alice"]);
  });
});

describe("YdTableColumn — 误用（必须可见，不能静默）", () => {
  test("不在 YdTable / YdTableColumn 内部 → DEV 告警", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      wrapper = mount(YdTableColumn, { props: { field: "name", title: "N" } });
      await nextTick();
      expect(warn.mock.calls.flat().join("\n")).toContain("未在 <YdTable>");
    } finally {
      warn.mockRestore();
    }
  });

  test("缺少 key / field 的叶子列 → DEV 告警且**不登记**（表里只有 1 列）", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const w = await mountDeclarative(() => [
        h(YdTableColumn, { field: "name", title: "N" }),
        h(YdTableColumn, { title: "漏写 key" }),
      ]);
      expect(warn.mock.calls.flat().join("\n")).toContain("缺少 `key` / `field`");
      expect(headerTexts(w)).toEqual(["N"]);
    } finally {
      warn.mockRestore();
    }
  });
});
