/**
 * 第二百二十九轮：YdDatePicker / YdDateRangePicker 日格子的 ARIA 语义。
 *
 * 缺陷形态：日格子是裸 `<button>`，读屏只念「15」「按钮」—— 无选中状态
 * （`aria-selected`）、无禁用状态（`aria-disabled`）、无日期上下文（`aria-label`）。
 * 同族参照 `calendar.vue`（第 201 轮补齐的 grid/row/gridcell 两层契约）。
 *
 * 结构约束（第 201 轮判据）：`aria-selected` 在裸 `role="button"` 上不是合法
 * ARIA；加 `role="gridcell"` 就必须有 `grid`/`row` 祖先 —— 因此连容器一起改。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import { t } from "../src/locales";

afterEach(() => {
  document.body.innerHTML = "";
});

function panelDays(cls: string) {
  return [...document.body.querySelectorAll(`.${cls}`)];
}

describe("YdDatePicker date-view grid semantics", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("grid/row/gridcell two-layer contract holds", async () => {
    wrapper = mount(YdDatePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();

    // 上层：grid 的直接子元素必须**全部**是 row / rowgroup（第 201 轮判据，逐个枚举）
    const grid = document.body.querySelector('[role="grid"]')!;
    expect(grid).not.toBeNull();
    const childRoles = Array.from(grid.children).map((el) => el.getAttribute("role"));
    expect(childRoles.length).toBeGreaterThan(0);
    expect(childRoles.every((r) => r === "row" || r === "rowgroup")).toBe(true);
    // grid 挂在 weekdays+days 的共同父级上，表头（__header）不在 grid 内
    expect(grid.children.length).toBe(2);

    const weekdays = document.body.querySelector(".yd-date-picker__weekdays")!;
    const days = document.body.querySelector(".yd-date-picker__days")!;
    expect(weekdays.getAttribute("role")).toBe("row");
    expect(days.getAttribute("role")).toBe("rowgroup");
    const dayButtons = panelDays("yd-date-picker__day");
    expect(dayButtons.length).toBe(42);
    // 42 格被切成 6 周，每行 7 格，全部有 gridcell 角色
    const weekRows = [...days.children];
    expect(weekRows.length).toBe(6);
    expect(weekRows.every((r) => r.getAttribute("role") === "row")).toBe(true);
    expect(
      weekRows.every(
        (r) => r.children.length === 7 && r.children[0].getAttribute("role") === "gridcell",
      ),
    ).toBe(true);
    // 星期表头
    expect(weekdays.querySelectorAll('[role="columnheader"]').length).toBe(7);
  });

  test("year / month views use listbox + option with aria-selected", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-03-10" } });
    await wrapper.find("input").trigger("click");
    await nextTick();

    // 年视图：listbox 容器 + option 格子，选中年显式 aria-selected
    const title = document.body.querySelector(".yd-date-picker__header span") as HTMLElement;
    title.click();
    await nextTick();
    const yearList = document.body.querySelector(".yd-date-picker__years")!;
    expect(yearList.getAttribute("role")).toBe("listbox");
    expect(yearList.getAttribute("aria-label")).toBe(t("calendar.selectYear"));
    const yearCells = [...yearList.querySelectorAll('[role="option"]')] as HTMLElement[];
    expect(yearCells.length).toBe(12);
    const selectedYears = yearCells.filter((c) => c.getAttribute("aria-selected") === "true");
    expect(selectedYears.length).toBe(1);

    // 选已选年（2024）进月视图：恰好 3 月（第 3 格）aria-selected="true"
    (selectedYears[0] as HTMLElement).click();
    await nextTick();
    const monthList = document.body.querySelector(".yd-date-picker__months")!;
    expect(monthList.getAttribute("role")).toBe("listbox");
    expect(monthList.getAttribute("aria-label")).toBe(t("calendar.selectMonth"));
    const monthCells = [...monthList.querySelectorAll('[role="option"]')] as HTMLElement[];
    expect(monthCells.length).toBe(12);
    const selectedMonths = monthCells.filter((c) => c.getAttribute("aria-selected") === "true");
    expect(selectedMonths.length).toBe(1);
    expect(selectedMonths[0].textContent?.trim()).toBe(t("datePicker.month3"));
  });

  test("selected / disabled / label present on cells", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-03-10" } });
    await wrapper.find("input").trigger("click");
    await nextTick();

    const selected = document.body.querySelector(".yd-date-picker__day--selected") as HTMLElement;
    expect(selected).not.toBeNull();
    expect(selected.getAttribute("aria-selected")).toBe("true");
    expect(selected.getAttribute("aria-label")).toBe(
      t("calendar.dateFormat", { year: 2024, month: 3, day: 10 }),
    );

    // 非选中格必须显式 aria-selected="false"
    const selectedCount = dayButtonsWithAriaSelectedTrue().length;
    expect(selectedCount).toBe(1);
    const plain = panelDays("yd-date-picker__day").find(
      (b) =>
        !b.classList.contains("yd-date-picker__day--selected") &&
        !b.classList.contains("yd-date-picker__day--other"),
    ) as HTMLElement;
    expect(plain.getAttribute("aria-selected")).toBe("false");
    // 相邻月禁用格
    const other = panelDays("yd-date-picker__day--other")[0] as HTMLElement;
    expect(other.getAttribute("aria-disabled")).toBe("true");
  });

  test("keyboard Enter still confirms the selected day (behavior unchanged)", async () => {
    wrapper = mount(YdDatePicker, { props: { modelValue: "2024-03-10" } });
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["2024-03-10"]);
  });

  function dayButtonsWithAriaSelectedTrue() {
    return panelDays("yd-date-picker__day").filter(
      (b) => b.getAttribute("aria-selected") === "true",
    );
  }
});

describe("YdDateRangePicker range semantics", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("start/end cells expose aria-selected; in-between does not", async () => {
    wrapper = mount(YdDateRangePicker, { props: { modelValue: ["2024-01-05", "2024-01-12"] } });
    await wrapper.find("input").trigger("click");
    await nextTick();

    const starts = panelDays("yd-date-range__day--start") as HTMLElement[];
    const ends = panelDays("yd-date-range__day--end") as HTMLElement[];
    expect(starts.length).toBe(1);
    expect(ends.length).toBe(1);
    expect(starts[0].getAttribute("aria-selected")).toBe("true");
    expect(ends[0].getAttribute("aria-selected")).toBe("true");
    expect(starts[0].getAttribute("aria-label")).toBe(
      t("calendar.dateFormat", { year: 2024, month: 1, day: 5 }),
    );
    // 区间中段（仅视觉 --in-range）不该被读屏当成「选中」
    const inRangeOnly = panelDays("yd-date-range__day--in-range").filter(
      (b) =>
        !b.classList.contains("yd-date-range__day--start") &&
        !b.classList.contains("yd-date-range__day--end"),
    ) as HTMLElement[];
    expect(inRangeOnly.length).toBeGreaterThan(0);
    expect(inRangeOnly.every((b) => b.getAttribute("aria-selected") === "false")).toBe(true);
  });

  test("each side's grid passes the direct-children criterion (round 201)", async () => {
    wrapper = mount(YdDateRangePicker, { props: { modelValue: ["2024-01-05", "2024-01-12"] } });
    await wrapper.find("input").trigger("click");
    await nextTick();

    const grids = [...document.body.querySelectorAll('[role="grid"]')] as HTMLElement[];
    expect(grids.length).toBe(2);
    // 已选区间起点回填左侧年月（initPanelState），右侧固定为下一个月
    expect(grids[0].getAttribute("aria-label")).toBe(
      t("datePicker.yearMonth", { year: 2024, month: 1 }),
    );
    expect(grids[1].getAttribute("aria-label")).toBe(
      t("datePicker.yearMonth", { year: 2024, month: 2 }),
    );
    for (const grid of grids) {
      const childRoles = Array.from(grid.children).map((el) => el.getAttribute("role"));
      expect(childRoles.length).toBeGreaterThan(0);
      expect(childRoles.every((r) => r === "row" || r === "rowgroup")).toBe(true);
      // 每侧 grid 只包 weekdays + days，表头留在 grid 外
      expect(grid.children.length).toBe(2);
      // grid 内 1 个星期表头 row + 6 个周行 = 7；42 个 gridcell
      const rows = [...grid.querySelectorAll('[role="row"]')];
      expect(rows.length).toBe(7);
      expect(rows[0].getAttribute("role")).toBe("row");
      expect(grid.querySelectorAll('[role="gridcell"]').length).toBe(42);
    }
  });

  test("first click on empty range marks the start cell (selecting phase visible to AT)", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const day = document.body.querySelector(
      ".yd-date-range__day:not(.yd-date-range__day--other)",
    ) as HTMLElement;
    day.click();
    await nextTick();
    // 选择起点阶段：day--start 类出现且 aria-selected 为 true
    const start = document.body.querySelector(".yd-date-range__day--start") as HTMLElement;
    expect(start).not.toBeNull();
    expect(start.getAttribute("aria-selected")).toBe("true");
  });
});
