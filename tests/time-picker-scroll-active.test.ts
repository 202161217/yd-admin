/**
 * 打开面板 / 键盘改值后，三列的选中项必须滚进可视区。
 *
 * 列是 `height: 180px; overflow-y: auto`、每项 32px —— 一屏只露 5 项余，而小时有
 * 24 项、分/秒各 60 项。此前 `scrollTop` 恒为 0：已选 `18:45:30` 的实例打开面板
 * 只见 `00`~`04`，**当前值完全不可见**；键盘上下改值同样只改高亮、列纹丝不动，
 * 用户看不到自己改了什么。全程零报错。
 *
 * ⚠️ happy-dom 不做布局（`offsetTop` / `offsetHeight` / `clientHeight` 恒 0），
 * 若在组件执行滚动**之后**才补布局量，等于什么都没测 —— 必须原型级前置打桩，
 * 让 `scrollActiveIntoView` 被调用时读到的就是真实尺寸（每项 32px、列高 180px）。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTimePicker from "../src/components/base/time-picker/time-picker.vue";

const ITEM_HEIGHT = 32;
const COLUMN_HEIGHT = 180;

let wrapper: VueWrapper | null = null;
const saved: Record<string, PropertyDescriptor | undefined> = {};

beforeEach(() => {
  saved.offsetTop = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetTop");
  saved.offsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
  saved.clientHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientHeight");
  Object.defineProperty(HTMLElement.prototype, "offsetTop", {
    configurable: true,
    get(this: HTMLElement) {
      const parent = this.parentElement;
      if (!parent) return 0;
      return Array.prototype.indexOf.call(parent.children, this) * ITEM_HEIGHT;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get: () => ITEM_HEIGHT,
  });
  Object.defineProperty(HTMLElement.prototype, "clientHeight", {
    configurable: true,
    get: () => COLUMN_HEIGHT,
  });
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.replaceChildren();
  for (const [key, desc] of Object.entries(saved)) {
    if (desc) Object.defineProperty(HTMLElement.prototype, key, desc);
  }
});

function columns(): HTMLElement[] {
  return Array.from(document.body.querySelectorAll<HTMLElement>(".yd-time-picker__column"));
}

function activeIndex(col: HTMLElement): number {
  return Array.from(col.children).findIndex((c) => (c.className || "").includes("--active"));
}

/** 选中项是否完整落在 [scrollTop, scrollTop + clientHeight) 内 */
function isVisible(col: HTMLElement): boolean {
  const top = activeIndex(col) * ITEM_HEIGHT;
  return top >= col.scrollTop && top + ITEM_HEIGHT <= col.scrollTop + COLUMN_HEIGHT;
}

async function mountAndOpen(modelValue: string, extra: Record<string, unknown> = {}) {
  wrapper = mount(YdTimePicker, { props: { modelValue, ...extra }, attachTo: document.body });
  await wrapper.find("input").trigger("click");
  // 组件在 watch(visible) 的 nextTick 里滚动；多让两拍确保结束
  await nextTick();
  await nextTick();
  await nextTick();
}

describe("time-picker 打开面板滚动到选中项", () => {
  test("已选 18:45:30 打开后三列分别滚到 18 / 45 / 30", async () => {
    await mountAndOpen("18:45:30");

    const cols = columns();
    expect(cols.length).toBe(3);
    expect(activeIndex(cols[0]!)).toBe(18);
    expect(activeIndex(cols[1]!)).toBe(45);
    expect(activeIndex(cols[2]!)).toBe(30);

    // 关键判据：三列都必须真的滚过，而不是只有高亮正确
    expect(cols[0]!.scrollTop).toBe(18 * ITEM_HEIGHT + ITEM_HEIGHT - COLUMN_HEIGHT);
    expect(cols[1]!.scrollTop).toBe(45 * ITEM_HEIGHT + ITEM_HEIGHT - COLUMN_HEIGHT);
    expect(cols[2]!.scrollTop).toBe(30 * ITEM_HEIGHT + ITEM_HEIGHT - COLUMN_HEIGHT);
    for (const col of cols) expect(isVisible(col)).toBe(true);
  });

  test("正向对照：选中项本来就在首屏时不产生多余滚动（00:01:02）", async () => {
    await mountAndOpen("00:01:02");

    for (const col of columns()) {
      expect(col.scrollTop).toBe(0);
      expect(isVisible(col)).toBe(true);
    }
  });

  test("键盘 ArrowDown 改值后列跟手滚动", async () => {
    await mountAndOpen("00:00:00");
    expect(columns()[0]!.scrollTop).toBe(0);

    const input = wrapper!.find("input");
    for (let i = 0; i < 20; i++) await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await nextTick();

    const hourCol = columns()[0]!;
    expect(activeIndex(hourCol)).toBe(20);
    expect(hourCol.scrollTop).toBeGreaterThan(0);
    expect(isVisible(hourCol)).toBe(true);
  });

  test("面板开着时受控回写新值，列跟随新高亮", async () => {
    await mountAndOpen("00:00:00");
    expect(columns()[0]!.scrollTop).toBe(0);

    await wrapper!.setProps({ modelValue: "22:10:05" });
    await nextTick();
    await nextTick();

    const cols = columns();
    expect(activeIndex(cols[0]!)).toBe(22);
    expect(cols[0]!.scrollTop).toBeGreaterThan(0);
    expect(isVisible(cols[0]!)).toBe(true);
  });

  test("关闭秒列时只有两列参与滚动（showSeconds=false / 12:59）", async () => {
    await mountAndOpen("12:59", { showSeconds: false });

    const cols = columns();
    expect(cols.length).toBe(2);
    expect(cols[1]!.scrollTop).toBeGreaterThan(0);
    expect(isVisible(cols[1]!)).toBe(true);
  });
});
