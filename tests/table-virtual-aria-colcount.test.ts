/**
 * 虚拟滚动表格的 `aria-colcount`（第一百九十九轮）。
 *
 * 修复前实测：虚拟分支的容器上只有 `aria-rowcount`，**没有 `aria-colcount`** ——
 * 同一份语义在横轴上是空白。横向虚拟滚动会把不可见列折叠成 `aria-hidden` 的占位列，
 * DOM 里的 `role="cell"` 只剩可视区那几列，读屏会把「这一行有 3 个单元格」
 * 当成整表规模（与缺 `aria-rowcount` 是同一个错误）。
 *
 * ⚠️ happy-dom 不做布局，`containerWidth` 恒 0，横向切片**不会触发**（`active` 为 false）。
 * 因此本文件断言的是「列数与实际渲染的列一致」这一可观测契约，而不是切片后的索引；
 * 人为打桩 `clientWidth` 制造切片属于伪造运行条件，不在此列。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
  // 列可见性按 `storageKey` 持久化（`customConfig` 缺省时是共享的 "default"），
  // 不清会导致「隐藏列」用例的存档泄漏进后续挂载的实例。
  localStorage.clear();
});

const columns = Array.from({ length: 12 }, (_, i) => ({
  key: `c${i}`,
  title: `Col ${i}`,
  width: 120,
}));

const data = Array.from({ length: 20 }, (_, r) => {
  const row: Record<string, unknown> = { id: r };
  for (let c = 0; c < 12; c++) row[`c${c}`] = `r${r}c${c}`;
  return row;
});

function mountVirtual(extra: Record<string, unknown> = {}) {
  wrapper = mount(YdTable, {
    props: { columns, data, rowKey: "id", height: 300, virtualScrollThreshold: 1, ...extra },
    attachTo: document.body,
  });
  return wrapper;
}

function tableEl(): HTMLElement {
  const el = document.body.querySelector<HTMLElement>("[role='table']");
  expect(el, "虚拟分支必须渲染 role=table 容器").not.toBeNull();
  return el!;
}

describe("YdTable 虚拟模式 aria-colcount", () => {
  test("列数与表头 columnheader 数量一致", async () => {
    mountVirtual();
    await nextTick();
    await nextTick();

    const el = tableEl();
    const colCount = el.getAttribute("aria-colcount");
    expect(colCount, "缺 aria-colcount 时读屏只能按 DOM 里的单元格数推断列数").toBe("12");

    const headers = el.querySelectorAll("[role='columnheader']");
    expect(headers.length, "表头实际列数（反向对照，防止属性恒等于某个魔数）").toBe(12);
    expect(Number(colCount)).toBe(headers.length);
  });

  test("特殊列计入总数（seq + checkbox → 12 + 2）", async () => {
    mountVirtual({ seqColumn: true, checkboxColumn: true });
    await nextTick();
    await nextTick();

    const el = tableEl();
    expect(el.getAttribute("aria-colcount")).toBe("14");
    const headers = el.querySelectorAll("[role='columnheader']");
    expect(headers.length).toBe(14);
    expect(el.getAttribute("aria-colcount")).toBe(String(headers.length));
  });

  test("隐藏列后同步下降（12 → 10）", async () => {
    const w = mountVirtual();
    await nextTick();
    await nextTick();
    expect(tableEl().getAttribute("aria-colcount")).toBe("12");

    (w.vm as unknown as { toggleColumn: (k: string) => void }).toggleColumn("c0");
    (w.vm as unknown as { toggleColumn: (k: string) => void }).toggleColumn("c1");
    await nextTick();
    await nextTick();

    const el = tableEl();
    expect(el.getAttribute("aria-colcount"), "被消费者隐藏的列不属于表格的列规模").toBe("10");
    expect(el.querySelectorAll("[role='columnheader']").length).toBe(10);
  });

  test("rowcount 与 colcount 同时存在（同族对称）", async () => {
    mountVirtual();
    await nextTick();
    await nextTick();

    const el = tableEl();
    expect(el.getAttribute("aria-rowcount"), "既有的行轴规模").toBe("21");
    expect(el.getAttribute("aria-colcount"), "补齐的列轴规模").toBe("12");
  });

  test("非虚拟模式使用原生 table，不写这两个属性（隐式语义已由浏览器提供）", async () => {
    wrapper = mount(YdTable, { props: { columns, data, rowKey: "id" }, attachTo: document.body });
    await nextTick();

    const native = document.body.querySelector("table");
    expect(native, "非虚拟分支渲染原生 <table>").not.toBeNull();
    expect(native!.getAttribute("aria-colcount")).toBeNull();
    expect(native!.getAttribute("role")).toBeNull();
  });
});
