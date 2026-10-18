/**
 * YdTable 键盘导航**接线**测试（组件级）。
 *
 * 背景（2026-10-09 核实）：`keyboardConfig` 整组不可达 —— `useTableKeyboard` 的
 * `handleKeydown` 被当作 prop 传给 `YdTableBody`，但 `table-body.vue` 从未把它绑定到
 * 任何 DOM 事件上（零 `@keydown`）。0.4.10 改为绑定在 `table.vue` 根元素上，并补了
 * 「点击单元格 → 设焦点 + 把焦点交给表格」这一步。
 *
 * ⚠️ 为什么单元测试不够：`use-table-keyboard.test.ts` 直接调 `handleKeydown()`，
 *    它**证明不了**「DOM 上真的挂了监听器」「根元素真的可聚焦」。
 *    —— 「纯函数正确但没接线」正是本项目最高频的静默缺陷。
 *
 * ⚠️ 每条「不生效」的负例都配正对照（例如：默认不可聚焦 vs `enabled: true` 可聚焦）。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const DATA = [
  { id: 1, name: "Alice", age: 25 },
  { id: 2, name: "Bob", age: 30 },
];
const COLS = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];

const ROOT = ".yd-table-wrapper";
const TD = "tbody td";
const FOCUSED = ".yd-table__td--focused";

function mountTable(props: Record<string, unknown> = {}) {
  return mount(YdTable, {
    props: { columns: COLS, data: DATA, rowKey: "id", ...props },
    attachTo: document.body,
  });
}

/** 派发一个可观测 `defaultPrevented` 的 keydown（VTU 的 trigger 不返回事件对象） */
function pressKey(el: Element, key: string): KeyboardEvent {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
}

describe("YdTable keyboardConfig — 接线与焦点进入", () => {
  let wrapper: ReturnType<typeof mount> | undefined;
  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("默认（未配置）根元素不可聚焦 —— opt-in 的负例正对照", async () => {
    wrapper = mountTable();
    await nextTick();
    expect(wrapper.find(ROOT).attributes("tabindex")).toBeUndefined();
  });

  test("enabled: true → 根元素 tabindex=0", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    expect(wrapper.find(ROOT).attributes("tabindex")).toBe("0");
  });

  test("点击单元格 → 该格出现焦点环，且焦点真的落到表格上", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    await wrapper.findAll(TD)[0]!.trigger("click");
    await nextTick();

    expect(wrapper.findAll(FOCUSED)).toHaveLength(1);
    expect(wrapper.findAll(TD)[0]!.classes()).toContain("yd-table__td--focused");
    // ⚠️ 这一条才是「接线」的核心：单元格是 div，点击不会自动给根元素焦点；
    //    没有这一步，之后的 keydown 目标是 body，根元素上的监听器永远收不到。
    expect(document.activeElement).toBe(wrapper.find(ROOT).element);
  });

  test("未启用时点击单元格不产生焦点环、不抢焦点、不拦截按键（负例正对照）", async () => {
    wrapper = mountTable();
    await nextTick();
    await wrapper.findAll(TD)[0]!.trigger("click");
    await nextTick();

    // 焦点环：整张表 0 个，且被点的格也没挂上修饰类
    expect(wrapper.findAll(FOCUSED)).toHaveLength(0);
    expect(wrapper.findAll(TD)[0]!.classes()).not.toContain("yd-table__td--focused");
    // 根元素不可聚焦（opt-in 的 tabindex 负例）
    expect(wrapper.find(ROOT).attributes("tabindex")).toBeUndefined();
    // ⚠️ 比「没有焦点环」更强的一条：焦点**没有**被抢到表格上。
    //    只钉焦点环的话，「先 focus() 再判断 enabled」这类错序实现会漏网。
    expect(document.activeElement).toBe(document.body);

    // 键位监听无条件挂在根元素上，但未启用时一个键都不该拦截
    const e = pressKey(wrapper.find(ROOT).element, "Enter");
    await nextTick();
    expect(e.defaultPrevented).toBe(false);
    expect(wrapper.findAll(FOCUSED)).toHaveLength(0);
  });

  test("焦点格存在时 ArrowRight 右移一格", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    await wrapper.findAll(TD)[0]!.trigger("click");
    await nextTick();
    expect(wrapper.findAll(FOCUSED)[0]!.text()).toBe("Alice");

    const e = pressKey(wrapper.find(ROOT).element, "ArrowRight");
    await nextTick();
    expect(e.defaultPrevented).toBe(true);
    expect(wrapper.findAll(FOCUSED)).toHaveLength(1);
    expect(wrapper.findAll(FOCUSED)[0]!.text()).toBe("25");
  });

  test("焦点格存在时 ArrowDown 下移一行", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    await wrapper.findAll(TD)[0]!.trigger("click");
    await nextTick();
    pressKey(wrapper.find(ROOT).element, "ArrowDown");
    await nextTick();
    expect(wrapper.findAll(FOCUSED)[0]!.text()).toBe("Bob");
  });

  test("无焦点格时方向键不拦截（不能无理由吞掉滚动）", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    const e = pressKey(wrapper.find(ROOT).element, "ArrowDown");
    await nextTick();
    expect(e.defaultPrevented).toBe(false);
    expect(wrapper.find(FOCUSED).exists()).toBe(false);
  });

  test("Tab 不被拦截（否则表格成键盘陷阱 WCAG 2.1.2）", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    await wrapper.findAll(TD)[0]!.trigger("click");
    await nextTick();
    const e = pressKey(wrapper.find(ROOT).element, "Tab");
    await nextTick();
    expect(e.defaultPrevented).toBe(false);
    // 焦点格不因 Tab 移动
    expect(wrapper.findAll(FOCUSED)[0]!.text()).toBe("Alice");
  });

  test("Escape 退出导航态", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    await wrapper.findAll(TD)[0]!.trigger("click");
    await nextTick();
    expect(wrapper.find(FOCUSED).exists()).toBe(true);

    const e = pressKey(wrapper.find(ROOT).element, "Escape");
    await nextTick();
    expect(e.defaultPrevented).toBe(true);
    expect(wrapper.find(FOCUSED).exists()).toBe(false);
  });

  test("Enter 在无焦点格时把焦点落到第一个单元格", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    const e = pressKey(wrapper.find(ROOT).element, "Enter");
    await nextTick();
    expect(e.defaultPrevented).toBe(true);
    expect(wrapper.findAll(FOCUSED)[0]!.text()).toBe("Alice");
  });

  test("loop: true 时 ArrowLeft 从首列绕到末行末列", async () => {
    wrapper = mountTable({ keyboardConfig: { enabled: true, loop: true } });
    await nextTick();
    await wrapper.findAll(TD)[0]!.trigger("click");
    await nextTick();
    pressKey(wrapper.find(ROOT).element, "ArrowLeft");
    await nextTick();
    // 首列左移 → 上一行（无）→ 末行末列
    expect(wrapper.findAll(FOCUSED)[0]!.text()).toBe("30");
  });
});
