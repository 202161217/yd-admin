/**
 * 六审 I / J：跨时区日期解析 与 无 Web Crypto 环境守卫。
 *
 * I：`parseDate("YYYY-MM-DD")` 曾直接用 `new Date(str)` —— 纯日期格式按规范
 *    被解析为 **UTC 零点**，而日历网格 / `formatDate` / `isSameDay` 全用本地方法。
 *    UTC 负偏移时区会整体退一天：选中日期不高亮、`maxDate` 当天被误禁用。
 * J：`generateId` / captcha `secureRandom` 曾无条件调用 `crypto.getRandomValues`。
 */
import { describe, expect, test } from "vite-plus/test";
import { spawnSync } from "node:child_process";
import { formatDate, parseDate, isSameDay } from "../src/utils/date";
import { generateId } from "../src/utils/core";
import { useCalendarGrid } from "../src/composables/use-calendar-grid";
import { computed, ref } from "vue";

describe("parseDate — 纯日期格式按本地零点解析（六审 I）", () => {
  test("YYYY-MM-DD 解析出的年月日与字面一致", () => {
    for (const [str, y, m, d] of [
      ["2024-01-15", 2024, 1, 15],
      ["2024-02-29", 2024, 2, 29],
      ["2023-12-31", 2023, 12, 31],
      ["2024-1-5", 2024, 1, 5],
    ] as const) {
      const parsed = parseDate(str);
      expect(parsed, `${str} 应可解析`).not.toBeNull();
      expect(parsed!.getFullYear()).toBe(y);
      expect(parsed!.getMonth()).toBe(m - 1);
      expect(parsed!.getDate()).toBe(d);
      expect(parsed!.getHours()).toBe(0);
    }
  });

  test("与 formatDate 往返稳定", () => {
    const parsed = parseDate("2024-03-09");
    expect(formatDate(parsed!)).toBe("2024-03-09");
  });

  test("选中日与网格同日（isSameDay）—— 修复前在 UTC- 时区为 false", () => {
    const selected = parseDate("2024-01-15");
    const gridDay = new Date(2024, 0, 15);
    expect(isSameDay(selected!, gridDay)).toBe(true);
  });

  test("非法日期返回 null", () => {
    expect(parseDate("2024-02-31")).toBeNull();
    expect(parseDate("")).toBeNull();
    expect(parseDate("not-a-date")).toBeNull();
  });

  test("带时间的字符串仍走原生解析", () => {
    const parsed = parseDate("2024-01-15T10:30:00");
    expect(parsed).not.toBeNull();
    expect(parsed!.getHours()).toBe(10);
  });

  test("在 America/New_York（UTC-5）子进程中：选中态与 max 边界不偏移", () => {
    const script = `
      const { parseDate, formatDate, isSameDay } = await import("file://${process.cwd().replace(/\\/g, "/")}/src/utils/date.ts");
      const sel = parseDate("2024-01-15");
      const grid = new Date(2024, 0, 15);
      const max = parseDate("2024-01-15");
      const out = {
        selectedDay: sel.getDate(),
        sameDay: isSameDay(sel, grid),
        maxDisablesItsOwnDay: grid.getTime() > max.getTime(),
        roundTrip: formatDate(sel),
      };
      console.log(JSON.stringify(out));
    `;
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], {
      env: { ...process.env, TZ: "America/New_York" },
      encoding: "utf-8",
    });
    expect(result.status, `子进程失败: ${result.stderr}`).toBe(0);
    const out = JSON.parse(result.stdout.trim().split("\n").pop()!);
    expect(out.selectedDay).toBe(15);
    expect(out.sameDay).toBe(true);
    expect(out.maxDisablesItsOwnDay).toBe(false);
    expect(out.roundTrip).toBe("2024-01-15");
  });
});

describe("日历网格 min/max 边界（六审 I）", () => {
  test("maxDate 当天可选，次日禁用", () => {
    const grid = useCalendarGrid({
      currentYear: ref(2024),
      currentMonth: ref(0),
      selectedDate: computed(() => null),
      minDate: computed(() => "2024-01-01"),
      maxDate: computed(() => "2024-01-15"),
    });
    const days = grid.calendarDays.value;
    const day15 = days.find((d) => d.key === "2024-01-15");
    const day16 = days.find((d) => d.key === "2024-01-16");
    expect(day15, "网格应包含 1 月 15 日").toBeTruthy();
    expect(day15!.isDisabled, "maxDate 当天必须可选").toBe(false);
    expect(day16!.isDisabled, "maxDate 次日必须禁用").toBe(true);
  });

  test("minDate 当天可选，前一日禁用", () => {
    const grid = useCalendarGrid({
      currentYear: ref(2024),
      currentMonth: ref(0),
      selectedDate: computed(() => null),
      minDate: computed(() => "2024-01-15"),
      maxDate: computed(() => null),
    });
    const days = grid.calendarDays.value;
    expect(days.find((d) => d.key === "2024-01-15")!.isDisabled).toBe(false);
    expect(days.find((d) => d.key === "2024-01-14")!.isDisabled).toBe(true);
  });
});

describe("无 Web Crypto 环境的守卫（六审 J）", () => {
  test("generateId 在 crypto 缺失时仍返回唯一 id", () => {
    const original = globalThis.crypto;
    try {
      Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
      const ids = new Set(Array.from({ length: 200 }, () => generateId()));
      expect(ids.size).toBe(200);
      for (const id of ids) expect(id.startsWith("yd-")).toBe(true);
    } finally {
      Object.defineProperty(globalThis, "crypto", { value: original, configurable: true });
    }
  });
});
