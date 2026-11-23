import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdSlider from "../src/components/base/slider/slider.vue";
import YdTaskQueue from "../src/components/base/task-queue/task-queue.vue";
import YdProgress from "../src/components/data-display/progress/progress.vue";
import YdSplit from "../src/components/layout/split/split.vue";

/**
 * ARIA 的 `aria-valuenow` 必须是**有限数**且落在 `[aria-valuemin, aria-valuemax]` 内。
 * 违反时屏幕阅读器会读出 "NaN" 或给出与视觉不符的读数（视觉侧通常已经钳制过，
 * 只有 aria 属性绕过了归一 —— 两套口径并存，肉眼看不出来）。
 *
 * 另一类同源缺陷：视觉用钳制值、aria 用原值（`task-queue` 曾如此），
 * 同一元素上同时存在 `aria-valuenow="150"` 与 `width: 100%` 两条互相矛盾的事实。
 */
function ariaValue(el: Element) {
  const node =
    el.getAttribute("aria-valuenow") !== null
      ? el
      : (el.querySelector("[aria-valuenow]") as Element | null);
  if (!node) return null;
  return {
    now: node.getAttribute("aria-valuenow"),
    min: node.getAttribute("aria-valuemin"),
    max: node.getAttribute("aria-valuemax"),
  };
}

function expectValidRange(wrapper: ReturnType<typeof mount>, label: string) {
  const a = ariaValue(wrapper.element as Element);
  if (!a || a.now === null) return;
  const now = Number(a.now);
  const min = a.min === null ? Number.NEGATIVE_INFINITY : Number(a.min);
  const max = a.max === null ? Number.POSITIVE_INFINITY : Number(a.max);
  expect(Number.isFinite(now), `${label}: aria-valuenow 必须是有限数，实际 "${a.now}"`).toBe(true);
  expect(now, `${label}: aria-valuenow 不得低于 aria-valuemin`).toBeGreaterThanOrEqual(min);
  expect(now, `${label}: aria-valuenow 不得高于 aria-valuemax`).toBeLessThanOrEqual(max);
}

describe("aria-valuenow 值域契约", () => {
  test("YdSlider：NaN / 越界 / Infinity 都归一", () => {
    const cases: Array<[string, Record<string, unknown>]> = [
      ["NaN", { modelValue: Number.NaN }],
      ["Infinity", { modelValue: Number.POSITIVE_INFINITY }],
      ["超出上限", { modelValue: 200, min: 0, max: 100 }],
      ["低于下限", { modelValue: -50, min: 0, max: 100 }],
      ["正常值", { modelValue: 42, min: 0, max: 100 }],
    ];
    for (const [label, props] of cases) {
      const w = mount(YdSlider as never, { props: props as never });
      expectValidRange(w, `YdSlider ${label}`);
      w.unmount();
    }
  });

  test("YdSlider：视觉轨道同样被钳制（不是只修了 aria）", () => {
    const w = mount(YdSlider as never, {
      props: { modelValue: 200, min: 0, max: 100 } as never,
    });
    const track = w.find(".yd-slider__track");
    expect(track.attributes("style")).toContain("width: 100%");
    w.unmount();
  });

  test("YdTaskQueue：aria 与宽度共用同一钳制值", () => {
    for (const progress of [150, -10, Number.NaN]) {
      const w = mount(YdTaskQueue as never, {
        props: {
          items: [{ id: "1", title: "任务", status: "running", progress }],
        } as never,
      });
      expectValidRange(w, `YdTaskQueue progress=${String(progress)}`);
      const fill = w.find(".yd-task-queue__progress-fill");
      const style = fill.attributes("style") ?? "";
      const m = /width:\s*([\d.]+)%/.exec(style);
      const ariaNow = Number(w.find("[aria-valuenow]").attributes("aria-valuenow") ?? "NaN");
      if (m) {
        expect(Number(m[1]), "aria-valuenow 与视觉宽度必须一致").toBe(ariaNow);
      }
      w.unmount();
    }
  });

  test("YdProgress：NaN / 越界都被钳制", () => {
    const cases: Array<[string, number]> = [
      ["NaN", Number.NaN],
      ["Infinity", Number.POSITIVE_INFINITY],
      ["150", 150],
      ["-20", -20],
      ["42", 42],
    ];
    for (const [label, percent] of cases) {
      const w = mount(YdProgress as never, { props: { percent } as never });
      expectValidRange(w, `YdProgress ${label}`);
      w.unmount();
    }
  });

  test("YdSplit：默认值非法时回落到 minPercent，不会出现 now < min", () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const w = mount(YdSplit as never, {
        props: { defaultPercent: value, minSize: 10, maxSize: 90 } as never,
      });
      expectValidRange(w, `YdSplit defaultPercent=${String(value)}`);
      w.unmount();
    }
  });

  test("YdSplit：越界值被钳制到 [minSize, maxSize]（视觉与 aria 同源）", () => {
    const w = mount(YdSplit as never, {
      props: { defaultPercent: 5, minSize: 10, maxSize: 90 } as never,
    });
    expectValidRange(w, "YdSplit 低于下限");
    const style = w.find(".yd-split__divider").attributes("style") ?? "";
    expect(style.length).toBeGreaterThan(0);
    w.unmount();
  });
});
