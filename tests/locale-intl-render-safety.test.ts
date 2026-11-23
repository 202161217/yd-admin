/**
 * `locale` prop 的渲染期崩溃面。
 *
 * `Intl.DateTimeFormat(locale)` 对非法 BCP-47 标签**抛 `RangeError`**（实测 `en_US`
 * 这类下划线写法——Java/ICU 习惯——必抛）。而三个日期组件的 `weekdays` computed
 * 直接把它喂给构造器，抛点就在**渲染期**：`<YdCalendar locale="en_US" />` 会让整个
 * 组件白屏，控制台只有一条与 locale 无关的 RangeError，`vue-tsc` 与既有守卫全绿
 * （`locale` 的类型是 `string`，任何字符串都合法）。
 *
 * 修复方式是 `safeIntlLocale()` 统一归一 + 兜底，本文件同时钉住该函数与三个组件的接线。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { safeIntlLocale, dt, nf } from "../src/locales/index";
import YdCalendar from "../src/components/base/calendar/calendar.vue";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";

afterEach(() => {
  document.body.replaceChildren();
});

/** 与 Intl 判定完全一致的非法标签集合（实测见 CHANGELOG） */
const INVALID_LOCALES = ["en_US", "zh_CN", "not a locale", "", "!!", "zh-CN-x", "i-default"];

describe("safeIntlLocale", () => {
  test("合法标签原样透传（含大小写规范化）", () => {
    expect(safeIntlLocale("zh-CN")).toBe("zh-CN");
    expect(safeIntlLocale("en-US")).toBe("en-US");
    expect(safeIntlLocale("de")).toBe("de");
    // Intl.Locale 会把标签规范化成标准大小写
    expect(safeIntlLocale("ZH-cn")).toBe("zh-CN");
  });

  test("非法标签不抛错，回落到安全的默认语言", () => {
    for (const bad of INVALID_LOCALES) {
      expect(() => safeIntlLocale(bad)).not.toThrow();
      const out = safeIntlLocale(bad);
      expect(out.length).toBeGreaterThan(0);
      // 返回值本身必须能被 Intl 接受，否则兜底等于没兜
      expect(() => new Intl.DateTimeFormat(out)).not.toThrow();
    }
  });

  test("缺省时跟随当前 i18n 语言", () => {
    expect(safeIntlLocale(undefined)).toBe("zh-CN");
  });

  test("同一输入重复调用结果稳定（缓存不改变语义）", () => {
    expect(safeIntlLocale("en_US")).toBe(safeIntlLocale("en_US"));
  });
});

describe("dt / nf 的 locale 入参", () => {
  test("非法 locale 不抛 RangeError", () => {
    for (const bad of INVALID_LOCALES) {
      expect(() => dt(Date.now(), { year: "numeric" }, bad)).not.toThrow();
      expect(() => nf(1234.5, {}, bad)).not.toThrow();
    }
  });

  test("合法 locale 仍生效（英文月份与中文月份不同）", () => {
    const en = dt(new Date(2024, 0, 15), { month: "long" }, "en-US");
    const zh = dt(new Date(2024, 0, 15), { month: "long" }, "zh-CN");
    expect(en).not.toBe(zh);
    expect(en.toLowerCase()).toContain("jan");
  });
});

describe("日期组件的 locale prop 不再白屏", () => {
  // 星期标签是 `.yd-{name}__weekdays` 容器里的 7 个 span（三个组件结构一致）。
  // 两个 picker 的面板经 Teleport 挂到 body，`w.find` 进不去，必须查 document。
  const spans = (cls: string) => document.querySelector(`.${cls}`)!.querySelectorAll("span").length;

  test("YdCalendar 传非法 locale 仍渲染 7 个星期标签", async () => {
    const w = mount(YdCalendar, { props: { locale: "en_US" }, attachTo: document.body });
    await nextTick();
    expect(spans("yd-calendar__weekdays")).toBe(7);
    w.unmount();
  });

  test("YdDatePicker 传非法 locale 仍渲染 7 个星期标签", async () => {
    const w = mount(YdDatePicker, {
      props: { modelValue: "", locale: "zh_CN" },
      attachTo: document.body,
    });
    await w.find(".yd-date-picker__input").trigger("click");
    await nextTick();
    expect(spans("yd-date-picker__weekdays")).toBe(7);
    w.unmount();
  });

  test("YdDateRangePicker 传非法 locale 仍渲染 7 个星期标签", async () => {
    const w = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""], locale: "not a locale" },
      attachTo: document.body,
    });
    // namespace 是 `yd-date-range`（不是 `yd-date-range-picker`）
    await w.find(".yd-date-range__input").trigger("click");
    await nextTick();
    // 面板显示两个月，两侧各一套星期表
    const groups = document.querySelectorAll(".yd-date-range__weekdays");
    expect(groups.length).toBe(2);
    expect(groups[0]!.querySelectorAll("span").length).toBe(7);
    w.unmount();
  });

  test("正向对照：合法 locale 的星期文案确实是该语言", async () => {
    const en = mount(YdCalendar, { props: { locale: "en-US" }, attachTo: document.body });
    await nextTick();
    const enText = en.text();
    en.unmount();

    const zh = mount(YdCalendar, { props: { locale: "zh-CN" }, attachTo: document.body });
    await nextTick();
    const zhText = zh.text();
    zh.unmount();

    expect(enText).not.toBe(zhText);
    expect(enText).toMatch(/Sun|Mon|Tue|Wed|Thu|Fri|Sat/);
    expect(zhText).toMatch(/[日一二三四五六]/);
  });
});

describe("dt 的日期值守卫（与 locale 是两个独立抛点）", () => {
  // `formatter.format(new Date("坏字符串"))` 抛 `RangeError: Invalid time value`。
  // `value` 的类型是 `string`，后端占位串全部落进来；上一轮只堵了 locale 那一段。
  const INVALID_DATES = ["not-a-date", "", "2026-13-45", "abc123", "2026-02-30T99:99:99"];

  test.each(INVALID_DATES)("dt(%j) 返回空串而不是抛错", (value) => {
    expect(() => dt(value)).not.toThrow();
    expect(dt(value)).toBe("");
  });

  test("非法 Date 实例同样返回空串", () => {
    expect(dt(new Date("nope"))).toBe("");
    expect(dt(NaN)).toBe("");
  });

  test("正向对照：合法值仍然格式化，且不是空串", () => {
    const out = dt("2026-03-04T05:06:07Z", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: "UTC",
    });
    expect(out).not.toBe("");
    expect(out).toContain("2026");
    expect(out).toContain("03");
  });

  test("无效值不写入 formatter 缓存（两次调用行为一致）", () => {
    expect(dt("bad-one")).toBe("");
    expect(dt("bad-one")).toBe("");
    expect(dt(0)).not.toBe("");
  });
});
