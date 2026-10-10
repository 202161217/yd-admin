/**
 * `dataIsolation` 数据隔离测试 + `deepCloneRows` 单元测试
 *
 * 背景（都有实测依据，不是读代码推断）：
 * 组件内部持有数据副本，默认 `shared` 只浅拷贝顶层行对象，嵌套对象 / 数组与父组件
 * **共享引用**。父组件对嵌套字段做就地修改会穿透进组件内部，而内部是 `shallowRef`
 * 且 watch 未开 deep → 表格不重渲染 → 「数据变了但界面没变」。
 *
 * 本文件用**对照实验**钉死两种模式的边界：
 * - `shared`（默认，对齐 antd / vxe-table / PrimeVue 的通行契约）：嵌套共享，
 *   父组件必须用不可变更新。穿透是**契约**不是缺陷，因此这里显式断言它。
 * - `deep`：全量深拷贝，就地修改互不影响。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref, toRaw } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import { deepCloneRows } from "../src/components/data-display/table/clone-rows";
import type { Column } from "../src/components/data-display/table/types";

const NAME_COL: Column[] = [{ key: "name", title: "Name", editor: "input" }];

interface TableVm {
  getData: () => Record<string, unknown>[];
}

async function mountTree(isolation: "shared" | "deep", data: unknown[]) {
  const wrapper = mount(YdTable, {
    props: {
      columns: NAME_COL,
      data,
      rowKey: "id",
      dataIsolation: isolation,
      treeConfig: { childrenField: "children", rowField: "id", defaultExpandAll: true },
    } as never,
  });
  await nextTick();
  return wrapper;
}

const childrenOf = (w: ReturnType<typeof mount>, index = 0) =>
  (w.vm as unknown as TableVm).getData()[index]!.children as unknown[];

// ============================================================
// 单元：deepCloneRows
// ============================================================

describe("deepCloneRows 单元", () => {
  test("嵌套对象与数组被复制（不与源共享引用）", () => {
    const src = [{ id: 1, meta: { a: 1 }, list: [1, 2] }];
    const { rows, degraded } = deepCloneRows(src);
    expect(degraded).toBe(false);
    expect(rows[0]).not.toBe(src[0]);
    expect(rows[0]!.meta).not.toBe(src[0]!.meta);
    expect(rows[0]!.list).not.toBe(src[0]!.list);
    expect(rows[0]!.meta).toEqual({ a: 1 });
  });

  test("Date / RegExp / Map / Set 按原语义复制（不是 JSON 那种退化成字符串）", () => {
    const when = new Date("2026-10-08T00:00:00Z");
    const src = [{ id: 1, when, re: /ab+c/gi, m: new Map([["k", 1]]), s: new Set([1, 2]) }];
    const { rows } = deepCloneRows(src);
    const row = rows[0]!;
    expect(row.when).toBeInstanceOf(Date);
    expect(row.when.getTime()).toBe(when.getTime());
    expect(row.when).not.toBe(when);
    expect(row.re).toBeInstanceOf(RegExp);
    expect(row.re.source).toBe("ab+c");
    expect(row.m).toBeInstanceOf(Map);
    expect(row.m.get("k")).toBe(1);
    expect(row.s).toBeInstanceOf(Set);
    expect([...row.s]).toEqual([1, 2]);
  });

  test("循环引用不栈溢出", () => {
    const a: Record<string, unknown> = { id: 1 };
    a.self = a;
    const { rows } = deepCloneRows([a]);
    expect(rows[0]!.id).toBe(1);
    expect(rows[0]!.self).toBe(rows[0]);
  });

  test("NaN / Infinity / undefined 保持原值（JSON 往返会把它们弄坏）", () => {
    const src = [{ n: NaN, inf: Infinity, u: undefined }];
    const { rows } = deepCloneRows(src);
    expect(Number.isNaN(rows[0]!.n)).toBe(true);
    expect(rows[0]!.inf).toBe(Infinity);
    expect("u" in rows[0]!).toBe(true);
  });

  test("类实例保留原型（原型上的方法仍可用）", () => {
    class Money {
      constructor(public amount: number) {}
      doubled() {
        return this.amount * 2;
      }
    }
    const { rows } = deepCloneRows([{ id: 1, price: new Money(10) }]);
    const price = rows[0]!.price as Money;
    expect(price).toBeInstanceOf(Money);
    expect(price.doubled()).toBe(20);
    // 保底：原型链完整，不是退化成 {} 的普通对象
    expect(Object.getPrototypeOf(price)).toBe(Money.prototype);
  });

  test("遇到函数时降级为共享引用并标记 degraded，而不是抛错", () => {
    const fn = () => "hi";
    const { rows, degraded } = deepCloneRows([{ id: 1, render: fn }]);
    expect(degraded).toBe(true);
    expect(rows[0]!.render).toBe(fn);
    expect(rows[0]!.id).toBe(1);
  });

  test("稀疏数组的洞不被填成 undefined", () => {
    // 用 length 赋值而非 new Array(n) 构造稀疏数组：后者会触发 unicorn/no-new-array
    const sparse: unknown[] = [];
    sparse.length = 3;
    sparse[1] = "x";
    const { rows } = deepCloneRows([{ id: 1, list: sparse }]);
    const list = rows[0]!.list as unknown[];
    expect(list.length).toBe(3);
    expect(0 in list).toBe(false);
    expect(list[1]).toBe("x");
  });
});

// ============================================================
// 集成：dataIsolation
// ============================================================

describe("dataIsolation 集成", () => {
  test("shared（默认）：嵌套 children 与父组件共享引用 —— 就地改会穿透", async () => {
    const data = ref([{ id: 1, name: "root", children: [{ id: 2, name: "child" }] }]);
    const wrapper = await mountTree("shared", data.value);

    // 契约：嵌套数组指向同一个底层数组（两侧都可能被 Vue 包成代理，故先 toRaw）
    expect(toRaw(childrenOf(wrapper))).toBe(toRaw(data.value[0]!.children));

    // 父组件就地 push → 穿透进组件内部
    data.value[0]!.children.push({ id: 3, name: "pushed" });
    await nextTick();
    expect(childrenOf(wrapper).length).toBe(2);

    // ⚠️ 但表格不会重渲染：内部是 shallowRef + 非 deep watch，感知不到这次变更。
    // 这正是 shared 契约要求父组件用「不可变更新」的原因。
    expect(wrapper.findAll("tbody tr").length).toBe(2);
  });

  test("shared（默认）：顶层字段不穿透（浅拷贝挡住）", async () => {
    const data = ref([{ id: 1, name: "a" }]);
    const wrapper = await mountTree("shared", data.value);

    data.value[0]!.name = "changed-by-parent";
    await nextTick();

    const internal = (wrapper.vm as unknown as TableVm).getData();
    expect(internal[0]!.name).toBe("a");
  });

  test("deep：嵌套 children 与父组件完全隔离 —— 就地改不穿透", async () => {
    const data = ref([{ id: 1, name: "root", children: [{ id: 2, name: "child" }] }]);
    const wrapper = await mountTree("deep", data.value);

    // 隔离：不是同一个引用
    expect(childrenOf(wrapper)).not.toBe(data.value[0]!.children);

    data.value[0]!.children.push({ id: 3, name: "pushed" });
    await nextTick();

    // 内部完全不受影响
    expect(childrenOf(wrapper).length).toBe(1);
  });

  test("deep：getData() 返回值改嵌套不会污染内部", async () => {
    const data = ref([{ id: 1, name: "root", children: [{ id: 2, name: "child" }] }]);
    const wrapper = await mountTree("deep", data.value);
    const vm = wrapper.vm as unknown as TableVm;

    const snapshot = vm.getData();
    (snapshot[0]!.children as unknown[]).push({ id: 99, name: "hacked" });
    await nextTick();

    expect(childrenOf(wrapper).length).toBe(1);
  });

  test("deep：update:data 载荷也是深拷贝，父组件改载荷不污染内部", async () => {
    const received: Record<string, unknown>[][] = [];
    const wrapper = mount(YdTable, {
      props: {
        columns: NAME_COL,
        data: [{ id: 1, name: "root", children: [{ id: 2, name: "child" }] }],
        rowKey: "id",
        dataIsolation: "deep",
        "onUpdate:data": (rows: Record<string, unknown>[]) => received.push(rows),
      } as never,
    });
    await nextTick();
    const vm = wrapper.vm as unknown as { setData: (rows: Record<string, unknown>[]) => void };

    vm.setData([{ id: 1, name: "root", children: [{ id: 2, name: "child" }] }]);
    await nextTick();

    expect(received).toHaveLength(1);
    const payload = received[0]!;
    (payload[0]!.children as unknown[]).push({ id: 77, name: "from-payload" });
    await nextTick();

    // 内部仍是 1 个 child
    expect(childrenOf(wrapper).length).toBe(1);
  });

  test("deep：编辑仍能正确写回，且嵌套保持隔离", async () => {
    const data = ref([{ id: 1, name: "A", children: [{ id: 2, name: "A-child" }] }]);
    const wrapper = mount(YdTable, {
      props: {
        columns: NAME_COL,
        data: data.value,
        rowKey: "id",
        dataIsolation: "deep",
        editConfig: { trigger: "dblclick" },
      } as never,
    });
    await nextTick();

    const cells = wrapper.findAll("tbody td");
    await cells[0]!.trigger("dblclick");
    await nextTick();
    const input = wrapper.find("tbody input");
    await input.setValue("A-edited");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();

    const internal = (wrapper.vm as unknown as TableVm).getData();
    expect(internal[0]!.name).toBe("A-edited");
    // 父组件的数据不受影响（单向数据流）
    expect(data.value[0]!.name).toBe("A");
    // 且嵌套仍与父组件隔离 —— 这一条才让本用例能区分 dataIsolation。
    // 只断言写回的话，浅拷贝下同样成立（属恒真断言，两轮证伪都不会红）。
    expect(toRaw(childrenOf(wrapper))).not.toBe(toRaw(data.value[0]!.children));
  });
});
