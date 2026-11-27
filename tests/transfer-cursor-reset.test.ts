/**
 * `YdTransfer` 的键盘游标是「索引」而不是「某一条目」—— 列表重建后必须复位。
 *
 * 缺陷形态（第二百五十八轮）：`focusedIndex` 只在键盘处理里读写，而
 * `filteredSourceOptions` / `filteredTargetOptions` 会在搜索下划线、
 * `data` / `modelValue` 变化时整体重建 —— 同一索引可能换人，也可能越界。
 * 实测两种静默失效（控制台零输出）：
 *   ① 列表缩短到游标之外（4 条里移到索引 2，过滤后只剩 1 条）：
 *      `ArrowDown` 的 `currentIndex < length - 1` 与 Enter 的 `currentIndex < length`
 *      同时为假 —— 键盘完全没有反应。
 *   ② 列表换了一批条目（游标停在 Beta = 索引 1，过滤后变 [Gamma, Delta]）：
 *      按 Enter 切换的是 Delta，用户看不到任何「切换错了」的提示。
 *
 * 修复是在两个过滤 computed 上各加一条复位到哨兵 `-1` 的 watch，
 * 与 `select.vue` 的 `watch(displayItems, () => { focusedIndex.value = -1 })` 同口径。
 *
 * ⚠️ 断言必须落在「焦点去了哪一条」与「切换的载荷是哪个 value」上：
 * 只断言「不抛错」或「列表还在」在缺陷版上同样通过（假绿）。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";

const DATA = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
  { value: "c", label: "Gamma" },
  { value: "d", label: "Delta" },
];

function mountT(extra: Record<string, unknown> = {}) {
  return mount(YdTransfer, {
    props: { data: DATA, modelValue: [], searchable: true, ...extra },
    attachTo: document.body,
  });
}

function sourcePanel(wrapper: ReturnType<typeof mountT>) {
  return wrapper.findAll(".yd-transfer__panel")[0]!;
}

function selectedValues(wrapper: ReturnType<typeof mountT>): unknown {
  const events = wrapper.emitted("select-change") ?? [];
  const last = events[events.length - 1] as [{ selected: (string | number)[] }] | undefined;
  return last?.[0]?.selected;
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("transfer — 键盘游标在列表重建后复位", () => {
  test("过滤把列表缩短到游标之外后，方向键与 Enter 仍然可用", async () => {
    vi.useFakeTimers();
    const wrapper = mountT();
    await nextTick();
    const panel = sourcePanel(wrapper);
    const body = panel.find(".yd-transfer__panel-body");

    for (let i = 0; i < 3; i++) await body.trigger("keydown", { key: "ArrowDown" });
    await nextTick();

    await panel.find(".yd-transfer__search-input").setValue("gam");
    vi.advanceTimersByTime(300);
    await nextTick();
    expect(panel.findAll(".yd-transfer__item")).toHaveLength(1);

    await body.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.activeElement?.textContent?.trim()).toBe("Gamma");

    await body.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(selectedValues(wrapper)).toEqual(["c"]);
  });

  test("过滤换了一批条目后，Enter 不会切换到错的那一条", async () => {
    vi.useFakeTimers();
    const wrapper = mountT({
      filterMethod: (q: string, o: { value: string }) =>
        q === "cd" ? ["c", "d"].includes(o.value) : true,
    });
    await nextTick();
    const panel = sourcePanel(wrapper);
    const body = panel.find(".yd-transfer__panel-body");

    await body.trigger("keydown", { key: "ArrowDown" });
    await body.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.activeElement?.textContent?.trim()).toBe("Beta");

    await panel.find(".yd-transfer__search-input").setValue("cd");
    vi.advanceTimersByTime(300);
    await nextTick();
    expect(panel.findAll(".yd-transfer__item").map((n) => n.text())).toEqual(["Gamma", "Delta"]);

    await body.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.activeElement?.textContent?.trim()).toBe("Gamma");

    await body.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(selectedValues(wrapper)).toEqual(["c"]);
  });

  test("目标栏的过滤同样复位游标", async () => {
    vi.useFakeTimers();
    const wrapper = mountT({ modelValue: ["a", "b", "c", "d"] });
    await nextTick();
    const targetPanel = wrapper.findAll(".yd-transfer__panel")[1]!;
    const body = targetPanel.find(".yd-transfer__panel-body");

    for (let i = 0; i < 3; i++) await body.trigger("keydown", { key: "ArrowDown" });
    await nextTick();

    await targetPanel.find(".yd-transfer__search-input").setValue("del");
    vi.advanceTimersByTime(300);
    await nextTick();
    expect(targetPanel.findAll(".yd-transfer__item")).toHaveLength(1);

    await body.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.activeElement?.textContent?.trim()).toBe("Delta");

    await body.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(selectedValues(wrapper)).toEqual(["d"]);
  });

  test("正对照：无过滤时方向键与 Enter 的既有行为不变", async () => {
    const wrapper = mountT();
    await nextTick();
    const body = sourcePanel(wrapper).find(".yd-transfer__panel-body");

    await body.trigger("keydown", { key: "ArrowDown" });
    await body.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.activeElement?.textContent?.trim()).toBe("Beta");

    await body.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(selectedValues(wrapper)).toEqual(["b"]);
  });
});
