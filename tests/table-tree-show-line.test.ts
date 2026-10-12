/**
 * A20 树连接线（`TreeConfig.showLine`）
 *
 * 对齐 vxe-table 4.22.3 的 `tree-config.showLine`：为第 L 层节点渲染 L 个宽 `indent` 的
 * 槽位，槽位画竖线或 `├` / `└`，把层级关系画出来。默认 `false`（历史行为不变）。
 *
 * 判定规则（`_treeLineFlags[i]` = 「本行在第 i+1 层的祖先**是否还有后续兄弟**」）：
 * - 末位槽位（`i === level - 1`）是「本行自己的枝」：还有后续兄弟 → `├`，否则 → `└`；
 * - 更靠外的槽位只画**贯穿竖线**（该层祖先还有后续兄弟），否则**留空** ——
 *   某一支结束后，其内侧槽位不再有竖线（`A2` 的子节点左侧必须是空的）。
 *
 * ⚠️ 槽位**总宽度 = level × indent**，与 `showLine: false` 的缩进**完全一致** ——
 * 连线是纯视觉增强，不得改变缩进 / `_treeLevel` / 数据流。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import { useTableTree } from "../src/composables/use-table-tree";
import type { TreeConfig } from "../src/components/data-display/table/types";
import YdTable from "../src/components/data-display/table/table.vue";

type Row = Record<string, unknown>;

/**
 * ```
 * A                 ← 第 0 层
 * ├── A1            ← 还有后续兄弟（A2）
 * │   ├── A1a
 * │   └── A1b
 * └── A2            ← 最后一个
 *     └── A2a       ← 外侧槽位留空
 * B                 ← 还有后续兄弟？否（B 是最后一个根）
 * └── B1
 * ```
 */
const NESTED: Row[] = [
  {
    id: 1,
    name: "A",
    children: [
      {
        id: 11,
        name: "A1",
        children: [
          { id: 111, name: "A1a" },
          { id: 112, name: "A1b" },
        ],
      },
      { id: 12, name: "A2", children: [{ id: 121, name: "A2a" }] },
    ],
  },
  { id: 2, name: "B", children: [{ id: 21, name: "B1" }] },
];

/** 同一棵树的扁平形态（`transform: true`） */
const FLAT: Row[] = [
  { id: 1, name: "A", parentId: null },
  { id: 11, name: "A1", parentId: 1 },
  { id: 111, name: "A1a", parentId: 11 },
  { id: 112, name: "A1b", parentId: 11 },
  { id: 12, name: "A2", parentId: 1 },
  { id: 121, name: "A2a", parentId: 12 },
  { id: 2, name: "B", parentId: null },
  { id: 21, name: "B1", parentId: 2 },
];

const ALL_EXPANDED = [1, 11, 12, 2];

function setup(config: TreeConfig, rows: Row[] = NESTED) {
  const emit = vi.fn();
  const data = ref<Row[]>(rows);
  const treeConfig = ref<TreeConfig | undefined>(config);
  const api = useTableTree(data as never, treeConfig, emit);
  return { api, data, treeConfig, emit };
}

/** 以 `id` 为键，取每行的 `_treeLineFlags` */
function flagsById(api: ReturnType<typeof setup>["api"]): Record<string, boolean[] | undefined> {
  const out: Record<string, boolean[] | undefined> = {};
  for (const row of api.flatData.value) {
    out[String(row.id)] = row._treeLineFlags as boolean[] | undefined;
  }
  return out;
}

// ===========================================================================
// 正对照：默认关闭
// ===========================================================================

describe("showLine 默认关闭（正对照）", () => {
  test("不挂 `_treeLineFlags` —— 既有「整行深比较」用例不受影响", () => {
    const { api } = setup({ expandRowKeys: ALL_EXPANDED });
    expect(api.flatData.value.length).toBe(8);
    for (const row of api.flatData.value) {
      expect("_treeLineFlags" in row).toBe(false);
    }
  });

  test("缩进 / 层级与开启时一致（连线只是视觉，不改几何语义）", () => {
    const off = setup({ expandRowKeys: ALL_EXPANDED });
    const on = setup({ expandRowKeys: ALL_EXPANDED, showLine: true });
    const levels = (api: ReturnType<typeof setup>["api"]) =>
      api.flatData.value.map((r) => [r.id, r._treeLevel]);
    expect(levels(on.api)).toEqual(levels(off.api));
  });
});

// ===========================================================================
// 标记语义（嵌套结构）
// ===========================================================================

describe("showLine — 嵌套结构的 `_treeLineFlags`", () => {
  test("根节点无槽位（空数组）", () => {
    const { api } = setup({ expandRowKeys: ALL_EXPANDED, showLine: true });
    const flags = flagsById(api);
    expect(flags["1"]).toEqual([]);
    expect(flags["2"]).toEqual([]);
  });

  test("逐行标记：长度 = 层级，末位 = 本行是否还有后续兄弟", () => {
    const { api } = setup({ expandRowKeys: ALL_EXPANDED, showLine: true });
    expect(flagsById(api)).toEqual({
      "1": [],
      // A1：父 A 的 children=[A1, A2]，A1 有后续兄弟 → 末位 true
      "11": [true],
      // A1a：继承 A1 的 [true] ++ 自己还有兄弟(A1b) → [true, true]
      "111": [true, true],
      // A1b：继承 [true] ++ 自己是最后一个 → [true, false]
      "112": [true, false],
      // A2：父 A 的最后一个 → [false]
      "12": [false],
      // A2a：继承 A2 的 [false] ++ 自己是 A2 的最后一个 → [false, false]
      "121": [false, false],
      // B：第 0 层 → 无槽位
      "2": [],
      "21": [false],
    });
  });

  test("`_treeLineFlags[i]` 与「第 i+1 层祖先还有后续兄弟」等价（抽样核对）", () => {
    const { api } = setup({ expandRowKeys: ALL_EXPANDED, showLine: true });
    const flags = flagsById(api);
    // A1a 的第 0 位 = A1（它的第 1 层祖先）还有后续兄弟（A2）→ true
    expect(flags["111"]![0]).toBe(true);
    // A2a 的第 0 位 = A2（它的第 1 层祖先）还有后续兄弟？A2 是 A 的最后一个 → false
    expect(flags["121"]![0]).toBe(false);
    // B1 的第 0 位 = B 还有后续兄弟？B 是最后一个根 → false
    expect(flags["21"]![0]).toBe(false);
  });

  test("折叠后不再出现子节点的标记（标记跟着可见行走）", () => {
    const { api } = setup({ expandRowKeys: [1, 2], showLine: true });
    const flags = flagsById(api);
    expect(Object.keys(flags).sort()).toEqual(["1", "11", "12", "2", "21"]);
    expect(flags["111"]).toBeUndefined();
  });
});

// ===========================================================================
// 扁平结构（transform）
// ===========================================================================

describe("showLine — 扁平结构（transform）", () => {
  test("与嵌套结构得到完全相同的标记", () => {
    const nested = setup({ expandRowKeys: ALL_EXPANDED, showLine: true });
    const flat = setup(
      { expandRowKeys: ALL_EXPANDED, showLine: true, transform: true, rowField: "id" },
      FLAT,
    );
    expect(flagsById(flat.api)).toEqual(flagsById(nested.api));
  });
});

// ===========================================================================
// 运行期切换
// ===========================================================================

describe("showLine — 运行期切换", () => {
  test("关 → 开：标记出现；开 → 关：标记消失（不留残留字段）", async () => {
    const { api, treeConfig } = setup({ expandRowKeys: ALL_EXPANDED });
    expect("_treeLineFlags" in api.flatData.value[1]!).toBe(false);

    treeConfig.value = { expandRowKeys: ALL_EXPANDED, showLine: true };
    await nextTick();
    expect(api.flatData.value[1]!._treeLineFlags).toEqual([true]);

    treeConfig.value = { expandRowKeys: ALL_EXPANDED, showLine: false };
    await nextTick();
    expect("_treeLineFlags" in api.flatData.value[1]!).toBe(false);
  });
});

// ===========================================================================
// 端到端：DOM 结构与样式类
// ===========================================================================

describe("showLine — 端到端 DOM", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
  });

  const COLUMNS = [{ key: "name", title: "Name" }];

  async function mountTree(showLine: boolean, indent?: number) {
    const w = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: NESTED,
        treeConfig: {
          rowField: "id",
          childrenField: "children",
          expandRowKeys: ALL_EXPANDED,
          showLine,
          ...(indent === undefined ? {} : { indent }),
        },
      } as never,
    });
    await nextTick();
    return w;
  }

  /** 每行「树节点列」里各槽位的样式类（去掉公共前缀） */
  function slotsPerRow(w: ReturnType<typeof mount>): string[][] {
    return w
      .findAll("tbody tr")
      .map((tr) =>
        tr
          .findAll(".yd-table__tree-line")
          .map((el) => el.classes().find((c) => c.startsWith("yd-table__tree-line--")) ?? ""),
      );
  }

  test("默认关闭：只渲染空白缩进块，零连线槽位", async () => {
    wrapper = await mountTree(false);
    expect(wrapper.findAll(".yd-table__tree-line").length).toBe(0);
    expect(wrapper.findAll(".yd-table__tree-lines").length).toBe(0);
    expect(wrapper.findAll(".yd-table__tree-indent").length).toBe(8);
  });

  test("树节点列的定位容器类只随 `showLine` 挂（关时为零）", async () => {
    // ⚠️ 与「槽位渲染」是**两个独立的闸门**：容器类决定单元格是否成为
    //    `position: relative` 的包含块，槽位闸门决定画不画 —— 分别钉死，避免
    //    「删掉其中一个闸门仍有另一个兜着」造成假绿。
    wrapper = await mountTree(false);
    expect(wrapper.findAll(".yd-table__td--tree-line").length).toBe(0);
    wrapper.unmount();

    wrapper = await mountTree(true);
    expect(wrapper.findAll(".yd-table__td--tree-line").length).toBe(8);
  });

  test("开启后：逐行槽位类与 `_treeLineFlags` 一一对应", async () => {
    wrapper = await mountTree(true);
    expect(slotsPerRow(wrapper)).toEqual([
      // A / B 是第 0 层 → 无槽位（走 `yd-table__tree-indent`）
      [],
      ["yd-table__tree-line--branch"],
      ["yd-table__tree-line--vertical", "yd-table__tree-line--branch"],
      ["yd-table__tree-line--vertical", "yd-table__tree-line--elbow"],
      ["yd-table__tree-line--elbow"],
      ["yd-table__tree-line--blank", "yd-table__tree-line--elbow"],
      [],
      ["yd-table__tree-line--elbow"],
    ]);
  });

  test("缩进占位始终在（开 / 关都是 8 个），连线只是额外覆盖层", async () => {
    wrapper = await mountTree(true);
    // 缩进占位**开或关都存在** → 几何不变；连线层只加在非根行上
    expect(wrapper.findAll(".yd-table__tree-indent").length).toBe(8);
    expect(wrapper.findAll(".yd-table__tree-lines").length).toBe(6);
  });

  test("槽位宽度 = `indent`，槽位总宽 = `level × indent`（缩进几何不变）", async () => {
    wrapper = await mountTree(true, 16);
    const rows = wrapper.findAll("tbody tr");
    // A1a（第 3 行，第 2 层）：2 个槽位 × 16px
    const a1aLines = rows[2]!.findAll(".yd-table__tree-line");
    expect(a1aLines.length).toBe(2);
    for (const line of a1aLines) {
      expect(line.attributes("style")).toContain("width: 16px");
    }
    expect(rows[2]!.find(".yd-table__tree-lines").attributes("style")).toContain("width: 32px");

    // 对照：关闭时同一行的空白缩进块宽度同为 32px
    const off = await mountTree(false, 16);
    expect(
      off.findAll("tbody tr")[2]!.find(".yd-table__tree-indent").attributes("style"),
    ).toContain("width: 32px");
    off.unmount();
  });

  test("槽位是纯装饰：`aria-hidden` + 不参与单元格交互", async () => {
    wrapper = await mountTree(true);
    // ⚠️ 「`pointer-events: none` 是否真的生效」属**级联结论**，读 CSS 文本不可信 ——
    //    由真机核验（`scripts/browser-verify-tree-line.mjs`）用 `getComputedStyle` 覆盖。
    for (const el of wrapper.findAll(".yd-table__tree-lines")) {
      expect(el.attributes("aria-hidden")).toBe("true");
    }
    // 槽位是空元素：没有文本、没有可聚焦子节点（不会抢走单元格的点击 / 双击编辑）
    expect(wrapper.find(".yd-table__tree-line").text()).toBe("");
    expect(wrapper.find(".yd-table__tree-line").element.children.length).toBe(0);
  });

  test("连线不改动用户传入的数据（不写回 children）", async () => {
    wrapper = await mountTree(true);
    expect((NESTED[0]!.children as Row[]).map((c) => c.name)).toEqual(["A1", "A2"]);
    expect((NESTED[0]!.children as Row[])[0]!._treeLineFlags).toBeUndefined();
  });
});
