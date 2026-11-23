/**
 * 「计数 / 长度 / 时间戳」类 prop 的脏值不得让组件崩溃、卡死或显示非数字字面量。
 *
 * 与 `non-finite-render.test.ts`（数值→文本）互补：这里锁的是**结构性输入**
 * （用来驱动循环、数组分配、Date 构造的值）。三类坏结果是递进的：
 *
 *  - **崩溃**：`Array.from({ length: Infinity })` 抛 `RangeError: Invalid array length`
 *    —— `YdPinInput.length` 曾如此，整个组件渲染不出来。
 *  - **卡死**：`computeAudioLevels(_, Infinity)` 循环跑到内存耗尽才抛错（实测 5.3s），
 *    期间主线程完全被占住，比崩溃更糟。
 *  - **静默错值**：`total=Infinity` 渲染成「共 Infinity 条」、`length=NaN` 渲染 0 个格子。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import ChatBubble from "../src/components/base/chat-bubble/chat-bubble.vue";
import PinInput from "../src/components/base/pin-input/pin-input.vue";
import Pagination from "../src/components/navigation/pagination/pagination.vue";
import TablePagination from "../src/components/data-display/table/table-pagination.vue";
import { computeAudioLevels } from "../src/composables/use-audio-recorder";

const FORBIDDEN = ["NaN", "Infinity", "Invalid Date", "Invalid array length"];

function expectClean(text: string, label: string): void {
  for (const word of FORBIDDEN) {
    expect(text, `${label} 渲染出了非法字面量`).not.toContain(word);
  }
}

const BAD_NUMBERS = [
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["-Infinity", Number.NEGATIVE_INFINITY],
] as const;

describe("脏结构性输入不崩溃 / 不卡死 / 不上屏", () => {
  describe("YdChatBubble.timestamp", () => {
    test("无法解析的时间戳不渲染 'Invalid Date'", () => {
      for (const ts of ["not-a-date", "2026-13-45", "garbage"] as const) {
        const w = mount(ChatBubble, {
          props: { content: "hi", role: "assistant", timestamp: ts, showTimestamp: true },
        });
        expectClean(w.text(), `timestamp=${ts}`);
      }
    });

    test("合法时间戳照常格式化（对照组）", () => {
      const w = mount(ChatBubble, {
        props: {
          content: "hi",
          role: "assistant",
          timestamp: Date.now(),
          showTimestamp: true,
        },
      });
      // 形如 "10:56"
      expect(w.text()).toMatch(/\d{1,2}:\d{2}/);
      expectClean(w.text(), "valid timestamp");
    });
  });

  describe("YdPinInput.length", () => {
    test("Infinity 不再抛 RangeError（曾使整个组件渲染崩溃）", () => {
      const w = mount(PinInput, {
        props: { length: Number.POSITIVE_INFINITY, modelValue: "" },
      });
      expect(w.findAll("input").length).toBeGreaterThan(0);
    });

    test("NaN / 负数 / 小数一律归一为可用格数，不渲染 0 格", () => {
      for (const [, v] of BAD_NUMBERS) {
        const n = mount(PinInput, { props: { length: v, modelValue: "" } }).findAll("input").length;
        expect(n, `length=${v} 应至少 1 格`).toBeGreaterThanOrEqual(1);
      }
      expect(
        mount(PinInput, { props: { length: 2.7, modelValue: "" } }).findAll("input").length,
      ).toBe(2);
    });

    test("极大值被钳制，不会挂载数万节点", () => {
      const n = mount(PinInput, { props: { length: 100_000, modelValue: "" } }).findAll(
        "input",
      ).length;
      expect(n).toBeLessThanOrEqual(32);
    });

    test("正常格数不受影响（对照组）", () => {
      expect(
        mount(PinInput, { props: { length: 4, modelValue: "" } }).findAll("input").length,
      ).toBe(4);
    });
  });

  describe("computeAudioLevels", () => {
    test("Infinity 立即返回而不是卡住主线程数秒", () => {
      const t0 = Date.now();
      const out = computeAudioLevels(new Array(128).fill(128), Number.POSITIVE_INFINITY);
      expect(Date.now() - t0).toBeLessThan(500);
      expect(Array.isArray(out)).toBe(true);
    });

    test("NaN / 负数 / 0 返回空数组", () => {
      for (const v of [Number.NaN, -1, 0, Number.NEGATIVE_INFINITY]) {
        expect(computeAudioLevels(new Array(128).fill(128), v)).toEqual([]);
      }
    });

    test("正常分段数不受影响（对照组）", () => {
      expect(computeAudioLevels(new Array(128).fill(128), 3)).toHaveLength(3);
    });
  });

  describe("分页 total / pageSize", () => {
    const cases = [
      ["total=Infinity", Number.POSITIVE_INFINITY, 10],
      ["total=NaN", Number.NaN, 10],
      ["total=-5", -5, 10],
      ["pageSize=0", 100, 0],
      ["pageSize=Infinity", 100, Number.POSITIVE_INFINITY],
    ] as const;

    test("YdPagination 不渲染 NaN / Infinity", () => {
      for (const [label, total, pageSize] of cases) {
        const w = mount(Pagination, { props: { total, pageSize, currentPage: 1 } });
        expectClean(w.text(), label);
      }
    });

    test("YdTablePagination 不渲染 NaN / Infinity", () => {
      for (const [label, total, pageSize] of cases) {
        const w = mount(TablePagination, {
          props: { total, pageSize, currentPage: 1, pagination: true },
        });
        expectClean(w.text(), label);
      }
    });

    test("两个组件的总页数口径一致", () => {
      for (const [label, total, pageSize] of cases) {
        const a = mount(Pagination, { props: { total, pageSize, currentPage: 1 } });
        const b = mount(TablePagination, {
          props: { total, pageSize, currentPage: 1, pagination: true },
        });
        // 两者的翻页按钮数应当一致（同一套归一后 totalPages）
        expect(b.findAll("button").length, label).toBe(a.findAll("button").length);
      }
    });

    test("正常总数照常显示（对照组）", () => {
      const w = mount(TablePagination, {
        props: { total: 100, pageSize: 10, currentPage: 1, pagination: true },
      });
      expect(w.text()).toContain("100");
      expectClean(w.text(), "total=100");
    });
  });
});
