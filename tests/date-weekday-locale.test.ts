/**
 * 五审 E：日期族组件星期标签的语言回落。
 *
 * 缺陷：date-picker / date-range-picker / calendar 此前把星期标签固定为
 * `props.locale || "zh-CN"`，月份标题却走 t() —— 切到 en-US 后出现中英混排。
 * 修复后未显式传 locale 时应跟随当前 i18n 语言。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import type { App } from "vue";
import { setupI18n, setLocale, getCurrentLocale } from "../src/locales";
import YdDatePicker from "../src/components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdCalendar from "../src/components/base/calendar/calendar.vue";

const mounted: { unmount: () => void }[] = [];

afterEach(async () => {
  for (const w of mounted.splice(0)) w.unmount();
  document.body.innerHTML = "";
  await setLocale("zh-CN");
});

function installI18n() {
  const app = { use: () => undefined } as unknown as App;
  void setupI18n(app, { defaultLocale: "zh-CN" });
}

const ENGLISH = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)/i;
const GERMAN = /^(So|Mo|Di|Mi|Do|Fr|Sa)/;

function assertWeekdays(labels: string[], matcher: RegExp, what: string) {
  expect(labels.length, `${what}: 应渲染 7 个星期标签，实际 ${JSON.stringify(labels)}`).toBe(7);
  expect(
    labels.some((l) => matcher.test(l)),
    `${what}: 标签应匹配目标语言，实际 ${JSON.stringify(labels)}`,
  ).toBe(true);
}

/** 取面板内专属的星期行（date-picker / date-range-picker 的 __weekdays 里是裸 span） */
function weekdayTexts(container: Element | null): string[] {
  if (!container) return [];
  return Array.from(container.querySelectorAll("span")).map((el) => (el.textContent ?? "").trim());
}

describe("weekday label follows i18n locale (五审 E)", () => {
  test("YdDatePicker: default locale follows en-US after setLocale", async () => {
    installI18n();
    await setLocale("en-US");
    expect(getCurrentLocale()).toBe("en-US");
    const wrapper = mount(YdDatePicker, {
      props: { modelValue: "" },
      attachTo: document.body,
    });
    mounted.push(wrapper);
    const input = wrapper.find("input[role='combobox']");
    expect(input.exists(), "触发器应渲染（否则本用例空转）").toBe(true);
    await input.trigger("click");
    await wrapper.vm.$nextTick();
    assertWeekdays(
      weekdayTexts(document.querySelector(".yd-date-picker__weekdays")),
      ENGLISH,
      "YdDatePicker en-US",
    );
  });

  test("YdDateRangePicker: default locale follows en-US after setLocale", async () => {
    installI18n();
    await setLocale("en-US");
    const wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["", ""] },
      attachTo: document.body,
    });
    mounted.push(wrapper);
    const input = wrapper.find("input[role='combobox']");
    expect(input.exists(), "触发器应渲染（否则本用例空转）").toBe(true);
    await input.trigger("click");
    await wrapper.vm.$nextTick();
    // 双面板渲染两行，取第一行
    const container = document.querySelector(".yd-date-range__weekdays");
    const labels = weekdayTexts(container).slice(0, 7);
    assertWeekdays(labels, ENGLISH, "YdDateRangePicker en-US");
  });

  test("YdCalendar: default locale follows en-US after setLocale (mini mode)", async () => {
    installI18n();
    await setLocale("en-US");
    const wrapper = mount(YdCalendar, { props: { modelValue: "2024-01-15" } });
    mounted.push(wrapper);
    await wrapper.vm.$nextTick();
    assertWeekdays(
      weekdayTexts(wrapper.find(".yd-calendar__weekdays").element as Element | null),
      ENGLISH,
      "YdCalendar mini en-US",
    );
  });

  test("YdCalendar: default locale follows en-US after setLocale (full mode)", async () => {
    installI18n();
    await setLocale("en-US");
    const wrapper = mount(YdCalendar, {
      props: { modelValue: "2024-01-15", fullPage: true },
    });
    mounted.push(wrapper);
    await wrapper.vm.$nextTick();
    const cells = wrapper.findAll(".yd-calendar__weekday-cell").map((el) => el.text().trim());
    // 首格是「周」表头（t("calendar.week")），其后才是 7 个星期缩写
    expect(cells.length, `全屏星期行应有 8 格，实际 ${JSON.stringify(cells)}`).toBe(8);
    assertWeekdays(cells.slice(1), ENGLISH, "YdCalendar full en-US");
  });

  test("explicit locale prop still wins over i18n locale", async () => {
    installI18n();
    await setLocale("zh-CN");
    const wrapper = mount(YdCalendar, { props: { modelValue: "2024-01-15", locale: "de-DE" } });
    mounted.push(wrapper);
    await wrapper.vm.$nextTick();
    const labels = weekdayTexts(wrapper.find(".yd-calendar__weekdays").element as Element | null);
    expect(labels.length, `应渲染 7 个星期标签，实际 ${JSON.stringify(labels)}`).toBe(7);
    expect(
      labels.some((label) => GERMAN.test(label)),
      `显式 de-DE 应压过 zh-CN，实际 ${JSON.stringify(labels)}`,
    ).toBe(true);
  });
});
