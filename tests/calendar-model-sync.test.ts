import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import type { VueWrapper } from "@vue/test-utils";
import YdCalendar from "../src/components/base/calendar/calendar.vue";

function viewOptions(wrapper: VueWrapper) {
  return wrapper.findAll('[role="listbox"]');
}

function selectedTexts(wrapper: VueWrapper) {
  const boxes = viewOptions(wrapper);
  const box = boxes[boxes.length - 1];
  if (!box) return [] as string[];
  return box
    .findAll('[role="option"]')
    .filter((o) => o.attributes("aria-selected") === "true")
    .map((o) => o.text());
}

async function openYearView(wrapper: VueWrapper) {
  await wrapper.find('[class*="__year"]').trigger("click");
  await wrapper.vm.$nextTick();
}

async function openMonthView(wrapper: VueWrapper) {
  await wrapper.find('[class*="__month"]').trigger("click");
  await wrapper.vm.$nextTick();
}

describe("calendar: external modelValue keeps year/month highlight in sync", () => {
  test("year view highlights the new year after external change", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2024-03-10" } });
    await wrapper.setProps({ modelValue: "2026-11-15" });
    await openYearView(wrapper);
    expect(selectedTexts(wrapper)).toEqual(["2026"]);
    wrapper.unmount();
  });

  test("month view highlights the new month after external change", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2024-03-10" } });
    await wrapper.setProps({ modelValue: "2026-11-15" });
    await openMonthView(wrapper);
    expect(selectedTexts(wrapper)).toHaveLength(1);
    expect(selectedTexts(wrapper)[0]).not.toBe("");
    wrapper.unmount();
  });

  test("year view keeps a selection when the new year is far outside the old list", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2010-03-10" } });
    await wrapper.setProps({ modelValue: "2026-11-15" });
    await openYearView(wrapper);
    expect(selectedTexts(wrapper)).toEqual(["2026"]);
    wrapper.unmount();
  });

  test("clearing modelValue resets highlight to the same state as mounting without a value", async () => {
    const cleared = mount(YdCalendar, { props: { modelValue: "2024-03-10" } });
    await cleared.setProps({ modelValue: "" });
    await openYearView(cleared);
    const clearedYear = selectedTexts(cleared);
    const clearedMonth = await (async () => {
      await openMonthView(cleared);
      return selectedTexts(cleared);
    })();
    cleared.unmount();

    const fresh = mount(YdCalendar, { props: { modelValue: "" } });
    await openYearView(fresh);
    const freshYear = selectedTexts(fresh);
    const freshMonth = await (async () => {
      await openMonthView(fresh);
      return selectedTexts(fresh);
    })();
    fresh.unmount();

    expect(clearedYear).toEqual(freshYear);
    expect(clearedMonth).toEqual(freshMonth);
  });

  test("initial modelValue still renders both views correctly", async () => {
    const wrapper = mount(YdCalendar, { props: { modelValue: "2026-11-15" } });
    await openYearView(wrapper);
    expect(selectedTexts(wrapper)).toEqual(["2026"]);
    await openMonthView(wrapper);
    expect(selectedTexts(wrapper)).toHaveLength(1);
    wrapper.unmount();
  });
});
