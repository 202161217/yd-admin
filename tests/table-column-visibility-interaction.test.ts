/**
 * 交互侧列源（隐藏列后的**键盘导航 / 剪贴板粘贴 / 整行编辑代表列**）。
 *
 * 背景：D-1（0.4.7）把「列可见性」修到了**渲染面**（表头/表尾/汇总/骨架/固定列偏移），
 * 但**交互侧**仍传全量 `leafColumns` ⇒ 列被自定义隐藏后：
 * - 键盘导航：方向键按全量列走，焦点落到**不存在的单元格**（隐藏列没有 `<td>`），
 *   表现为焦点环消失、再按方向键无反应；
 * - 剪贴板粘贴：从当前格向右展开时按全量列走，值被写进**看不见的列**
 *   （贴 3 个值只看到前 2 个生效，第 3 个静默落进隐藏列的数据）；
 * - 整行编辑：`edit-start` / `edit-end` 的 `column` 形参取全量首列，
 *   首列被隐藏时业务回调收到一个看不见的列。
 *
 * ⚠️ `useTableCustom` 的 `storageKey` 默认 `"default"` ⇒ 可见性写 localStorage，
 *    用例间会串状态（与 `table-column-visibility.test.ts` 同因）⇒ 逐例清理。
 * ⚠️ 每条负例都配**不隐藏时的正对照**（证明不是「功能压根没接线」）。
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

const ROOT = ".yd-table-wrapper";
const TD = "tbody td";
const FOCUSED = ".yd-table__td--focused";

const THREE_COLS = [
  { key: "name", title: "Name", editor: "input" as const },
  { key: "age", title: "Age", editor: "input" as const },
  { key: "city", title: "City", editor: "input" as const },
];
const ONE_ROW = [{ id: 1, name: "Alice", age: 25, city: "Beijing" }];

function mountTable(props: Record<string, unknown>): VueWrapper {
  wrapper = mount(YdTable, {
    props: { columns: THREE_COLS, data: ONE_ROW, rowKey: "id", ...props },
  });
  return wrapper;
}

/** 派发 keydown（VTU 的 trigger 不返回事件对象，拿不到 defaultPrevented） */
function pressKey(el: Element, key: string): KeyboardEvent {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
}

/**
 * 造一个带 clipboardData 的 paste 事件（happy-dom 无 ClipboardEvent 构造支持）。
 *
 * ⚠️⚠️ 必须派发在**内层** wrapper 的后代（单元格）上：`.yd-table-wrapper`
 *    同时挂在外层根元素（`@keydown`）与内层滚动容器（`@paste`）上，`find` 按文档序
 *    取到的是**外层根**；事件不会向下传播 ⇒ 派发在根上永远触发不到 paste 监听器
 *    （键盘测试不受影响，因为 keydown 监听器就在根上）。
 */
function pasteOn(el: Element, text: string): void {
  const e = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(e, "clipboardData", { value: { getData: () => text } });
  el.dispatchEvent(e);
}

describe("交互侧列源：键盘导航走可见列", () => {
  test("正对照：不隐藏时 ArrowRight 逐格右移", async () => {
    const w = mountTable({ keyboardConfig: { enabled: true } });
    await nextTick();
    await w.findAll(TD)[0]!.trigger("click");
    await nextTick();
    expect(w.findAll(FOCUSED)[0]!.text()).toBe("Alice");

    pressKey(w.find(ROOT).element, "ArrowRight");
    await nextTick();
    expect(w.findAll(FOCUSED)).toHaveLength(1);
    expect(w.findAll(FOCUSED)[0]!.text()).toBe("25");
  });

  test("隐藏中间列后 ArrowRight 跳过隐藏列，落到下一可见列", async () => {
    const w = mountTable({
      keyboardConfig: { enabled: true },
      customConfig: { defaultHidden: ["age"] },
    });
    await nextTick();
    // 隐藏列后表体只剩 2 格
    expect(w.findAll(TD)).toHaveLength(2);

    await w.findAll(TD)[0]!.trigger("click");
    await nextTick();
    expect(w.findAll(FOCUSED)[0]!.text()).toBe("Alice");

    pressKey(w.find(ROOT).element, "ArrowRight");
    await nextTick();
    // 修复前（红）：焦点按全量列落到隐藏的 age 上 ⇒ 没有任何 td 带焦点环
    expect(w.findAll(FOCUSED)).toHaveLength(1);
    expect(w.findAll(FOCUSED)[0]!.text()).toBe("Beijing");
  });

  test("隐藏中间列后 ArrowLeft 从末列回跳也跳过隐藏列", async () => {
    const w = mountTable({
      keyboardConfig: { enabled: true },
      customConfig: { defaultHidden: ["age"] },
    });
    await nextTick();
    const tds = w.findAll(TD);
    await tds[tds.length - 1]!.trigger("click");
    await nextTick();
    expect(w.findAll(FOCUSED)[0]!.text()).toBe("Beijing");

    pressKey(w.find(ROOT).element, "ArrowLeft");
    await nextTick();
    expect(w.findAll(FOCUSED)).toHaveLength(1);
    expect(w.findAll(FOCUSED)[0]!.text()).toBe("Alice");
  });
});

describe("交互侧列源：剪贴板粘贴走可见列", () => {
  const EDIT = { editConfig: { trigger: "click" as const } };

  test("正对照：不隐藏时向右逐格粘贴", async () => {
    const w = mountTable(EDIT);
    await nextTick();
    await w.findAll(TD)[0]!.trigger("click");
    await nextTick();

    pasteOn(w.findAll(TD)[0]!.element, "v1\tv2");
    await nextTick();

    const calls = w.emitted("edit") ?? [];
    expect(calls.map((c) => (c[1] as { key: string }).key)).toEqual(["name", "age"]);
  });

  test("隐藏中间列后粘贴跳过隐藏列，第 2 个值落到下一可见列", async () => {
    const w = mountTable({ ...EDIT, customConfig: { defaultHidden: ["age"] } });
    await nextTick();
    await w.findAll(TD)[0]!.trigger("click");
    await nextTick();

    pasteOn(w.findAll(TD)[0]!.element, "v1\tv2");
    await nextTick();

    // 修复前（红）：第 2 个值落到隐藏的 age 上 ⇒ 序列是 ["name", "age"]
    const calls = w.emitted("edit") ?? [];
    expect(calls.map((c) => (c[1] as { key: string }).key)).toEqual(["name", "city"]);
    expect(calls.map((c) => c[2])).toEqual(["v1", "v2"]);
  });

  test("隐藏末列后粘贴被裁剪到可见列数", async () => {
    const w = mountTable({ ...EDIT, customConfig: { defaultHidden: ["city"] } });
    await nextTick();
    await w.findAll(TD)[0]!.trigger("click");
    await nextTick();

    pasteOn(w.findAll(TD)[0]!.element, "v1\tv2\tv3");
    await nextTick();

    const calls = w.emitted("edit") ?? [];
    expect(calls.map((c) => (c[1] as { key: string }).key)).toEqual(["name", "age"]);
  });
});

describe("交互侧列源：整行编辑的代表列取首个可见列", () => {
  test("正对照：不隐藏时 edit-start 带首列", async () => {
    const w = mountTable();
    await nextTick();
    (w.vm as unknown as { startRowEdit: (i: number) => void }).startRowEdit(0);
    await nextTick();
    expect((w.emitted("edit-start")?.[0]?.[1] as { key: string }).key).toBe("name");
  });

  test("首列被隐藏时 edit-start 带首个可见列（不是隐藏列）", async () => {
    const w = mountTable({ customConfig: { defaultHidden: ["name"] } });
    await nextTick();
    (w.vm as unknown as { startRowEdit: (i: number) => void }).startRowEdit(0);
    await nextTick();
    // 修复前（红）：emit 的是全量首列 name（已隐藏）
    expect((w.emitted("edit-start")?.[0]?.[1] as { key: string }).key).toBe("age");
  });

  test("全部列被隐藏时 startRowEdit 不 emit 出 undefined 列", async () => {
    const w = mountTable({ customConfig: { defaultHidden: ["name", "age", "city"] } });
    await nextTick();
    (w.vm as unknown as { startRowEdit: (i: number) => void }).startRowEdit(0);
    await nextTick();
    expect(w.emitted("edit-start")).toBeUndefined();
  });
});
