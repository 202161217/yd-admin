import { describe, test, expect, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import Calendar from "../src/components/base/calendar/calendar.vue";

/**
 * `role="grid"` 的 ARIA 契约：直接子元素必须是 `row` 或 `rowgroup`，
 * 而 `row` 的直接子元素必须是 `gridcell` / `columnheader` / `rowheader`。
 *
 * 修复前三处违反（实测）：
 *  1. mini 模式的 `grid` 直接子元素是 42 个 `gridcell`，一个 `row` 都没有；
 *  2. mini 模式的星期 `row` 挂在 `grid` **外面**，表头不受 grid 管辖；
 *  3. 大日历模式的星期 `row` 同样挂在 `grid` 外面。
 *
 * 读屏器对违规结构的处理是「丢掉无法归属的节点」：42 个日期格仍会被念出，
 * 但「第几行 / 第几列」的坐标全部丢失，表头也不会被当作列名关联到数据格。
 */
function roles(el: Element): string[] {
  return Array.from(el.children).map((c) => c.getAttribute("role") ?? "-");
}

function parentRole(el: Element): string | null {
  return el.parentElement?.getAttribute("role") ?? null;
}

describe("calendar grid ARIA 结构", () => {
  let wrapper: ReturnType<typeof mount>;

  beforeEach(() => {
    wrapper = mount(Calendar, { props: { modelValue: "2026-11-15" } });
  });

  test("mini 模式：grid 的直接子元素只有 row / rowgroup", () => {
    const grid = wrapper.find('[role="grid"]');
    expect(grid.exists()).toBe(true);

    const childRoles = roles(grid.element);
    expect(childRoles.length).toBe(2);
    expect(childRoles).toEqual(["row", "rowgroup"]);
  });

  test("mini 模式：星期表头行位于 grid 内部", () => {
    const headerRow = wrapper.find(".yd-calendar__weekdays");
    expect(headerRow.exists()).toBe(true);
    expect(headerRow.attributes("role")).toBe("row");
    expect(parentRole(headerRow.element)).toBe("grid");

    const headers = headerRow.findAll('[role="columnheader"]');
    expect(headers.length).toBe(7);
  });

  test("mini 模式：42 个日期格分在 6 个 row 里，每行 7 列", () => {
    const weeks = wrapper.findAll(".yd-calendar__week");
    expect(weeks.length).toBe(6);
    for (const week of weeks) {
      expect(week.attributes("role")).toBe("row");
      expect(parentRole(week.element)).toBe("rowgroup");
      expect(week.findAll('[role="gridcell"]').length).toBe(7);
    }

    expect(wrapper.findAll('[role="gridcell"]').length).toBe(42);
  });

  test("大日历模式：grid 的直接子元素只有 row / rowgroup", () => {
    const full = mount(Calendar, { props: { modelValue: "2026-11-15", fullPage: true } });
    const grid = full.find('[role="grid"]');
    expect(grid.exists()).toBe(true);
    expect(roles(grid.element)).toEqual(["row", "rowgroup"]);

    const headerRow = full.find(".yd-calendar__weekday-row");
    expect(headerRow.attributes("role")).toBe("row");
    expect(parentRole(headerRow.element)).toBe("grid");
    // 大日历多一列周序号
    expect(headerRow.findAll('[role="columnheader"]').length).toBe(8);

    const weekRows = full.findAll(".yd-calendar__week-row");
    expect(weekRows.length).toBe(6);
    for (const row of weekRows) {
      expect(parentRole(row.element)).toBe("rowgroup");
      expect(row.findAll('[role="gridcell"]').length).toBe(7);
    }
    full.unmount();
  });

  test("键盘方向键仍按 7 天一格移动（行切分不改变导航基准）", async () => {
    const cells = wrapper.findAll('[role="gridcell"]');
    expect(cells.length).toBe(42);

    // 选中 11-15（第 3 行第 1 列），ArrowDown 应到 11-22
    await cells[14]!.trigger("keydown", { key: "ArrowDown" });
    const focused = wrapper
      .findAll('[role="gridcell"]')
      .find((c) => c.attributes("data-day-key") === "2026-11-22");
    expect(focused).toBeDefined();
  });
});
