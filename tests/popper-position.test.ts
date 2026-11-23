/**
 * popper-position 测试 — popover 12 方位、tooltip 视口翻转、popconfirm 翻转与水平夹紧。
 */
import { describe, test, expect } from "vite-plus/test";
import { computePopperPosition } from "../src/composables/popper-position";
import type { ComputePopperPositionParams } from "../src/composables/popper-position";

const RECT = { top: 100, left: 200, right: 300, bottom: 130, width: 100, height: 30 };
const VIEWPORT = { width: 1000, height: 800 };

function base(overrides: Partial<ComputePopperPositionParams> = {}): ComputePopperPositionParams {
  return {
    rect: RECT,
    placement: "bottom",
    offset: 8,
    zIndex: 999,
    variant: "popover",
    viewport: VIEWPORT,
    ...overrides,
  };
}

describe("computePopperPosition — popover", () => {
  test("bottom placement centers horizontally", () => {
    const { style, arrowPlacement } = computePopperPosition(base({ placement: "bottom" }));
    expect(style.position).toBe("fixed");
    expect(style.top).toBe("138px");
    expect(style.left).toBe("250px");
    expect(style.transform).toBe("translate(-50%, 0)");
    expect(style.zIndex).toBe("999");
    expect(arrowPlacement).toBe("top");
  });

  test("top-start / top-end align to the trigger edges", () => {
    const start = computePopperPosition(base({ placement: "top-start" }));
    expect(start.style.top).toBe("92px");
    expect(start.style.left).toBe("200px");
    expect(start.style.transform).toBe("translate(0, -100%)");
    const end = computePopperPosition(base({ placement: "top-end" }));
    expect(end.style.left).toBe("300px");
    expect(end.style.transform).toBe("translate(-100%, -100%)");
    expect(end.arrowPlacement).toBe("bottom");
  });

  test("left/right placements use vertical centering", () => {
    const left = computePopperPosition(base({ placement: "left" }));
    expect(left.style.left).toBe("192px");
    expect(left.style.top).toBe("115px");
    expect(left.style.transform).toBe("translate(-100%, -50%)");
    const right = computePopperPosition(base({ placement: "right-start" }));
    expect(right.style.left).toBe("308px");
    expect(right.style.top).toBe("100px");
    expect(right.arrowPlacement).toBe("left");
  });

  test("applies width and maxHeight when provided", () => {
    const { style } = computePopperPosition(
      base({ placement: "bottom", width: 240, maxHeight: 300 }),
    );
    expect(style.width).toBe("240px");
    expect(style.maxHeight).toBe("300px");
  });

  test("auto width leaves width unset", () => {
    const { style } = computePopperPosition(base({ placement: "bottom", width: "auto" }));
    expect(style.width).toBeUndefined();
  });
});

describe("computePopperPosition — tooltip flip", () => {
  test("no flip when there is space", () => {
    const { style, arrowPlacement } = computePopperPosition(
      base({ variant: "tooltip", placement: "top" }),
    );
    expect(style.top).toBe("92px");
    expect(arrowPlacement).toBe("top");
  });

  test("flips top to bottom when there is no space above", () => {
    const { style, arrowPlacement } = computePopperPosition(
      base({ variant: "tooltip", placement: "top", rect: { ...RECT, top: 4, bottom: 34 } }),
    );
    expect(style.top).toBe("42px");
    expect(arrowPlacement).toBe("bottom");
  });

  test("flips bottom to top when past the viewport", () => {
    const { arrowPlacement } = computePopperPosition(
      base({ variant: "tooltip", placement: "bottom", rect: { ...RECT, top: 790, bottom: 820 } }),
    );
    expect(arrowPlacement).toBe("top");
  });

  test("flips left to right and right to left", () => {
    const left = computePopperPosition(
      base({ variant: "tooltip", placement: "left", rect: { ...RECT, left: 2, right: 102 } }),
    );
    expect(left.arrowPlacement).toBe("right");
    const right = computePopperPosition(
      base({ variant: "tooltip", placement: "right", rect: { ...RECT, left: 950, right: 1050 } }),
    );
    expect(right.arrowPlacement).toBe("left");
  });

  test("falls back to top for unsupported placements", () => {
    const { arrowPlacement } = computePopperPosition(
      base({ variant: "tooltip", placement: "bottom-start" }),
    );
    expect(arrowPlacement).toBe("top");
  });
});

describe("computePopperPosition — popconfirm", () => {
  test("places below when there is space", () => {
    const { style, arrowPlacement } = computePopperPosition(
      base({ variant: "popconfirm", placement: "top", popupHeight: 90 }),
    );
    expect(arrowPlacement).toBe("bottom");
    expect(style.top).toBe("138px");
    expect(style.minWidth).toBe("150px");
    expect(style.left).toBe("175px");
  });

  test("flips above when space below is insufficient", () => {
    const { style, arrowPlacement } = computePopperPosition(
      base({
        variant: "popconfirm",
        placement: "bottom",
        popupHeight: 90,
        rect: { ...RECT, top: 750, bottom: 780 },
        viewport: { width: 1000, height: 800 },
      }),
    );
    expect(arrowPlacement).toBe("top");
    expect(style.top).toBe("652px");
  });

  test("clamps horizontally within the viewport", () => {
    const nearLeft = computePopperPosition(
      base({ variant: "popconfirm", minWidth: 300, rect: { ...RECT, left: 0, right: 100 } }),
    );
    expect(nearLeft.style.left).toBe("8px");
    const nearRight = computePopperPosition(
      base({
        variant: "popconfirm",
        minWidth: 300,
        rect: { ...RECT, left: 900, right: 1000 },
        viewport: { width: 1000, height: 800 },
      }),
    );
    expect(nearRight.style.left).toBe("692px");
  });

  test("defaults popupHeight and minWidth", () => {
    const { style } = computePopperPosition(base({ variant: "popconfirm" }));
    expect(style.minWidth).toBe("150px");
    expect(style.top).toBe("138px");
  });
});

/**
 * 尺寸值的非有限数字（第九十一轮）。
 *
 * `Popover.width` / `Popover.maxHeight` / `Tooltip` 系列都是
 * `number | string`，数字分支经 `toPx` 拼成 CSS。`NaN` / `Infinity`
 * 会拼出 `"NaNpx"` —— Vue 走 `setAttribute("style", …)` 而非 CSSOM
 * 赋值（后者会拒绝非法值），非法声明原样进 DOM 再被浏览器丢弃，
 * 浮层没有宽度、按内容收缩。`vue-tsc`、`check-prop-values`、
 * `check-prop-drift` 三道门禁同时放行。
 *
 * 判据：`style.width` / `style.maxHeight` **整个键都不出现**（不是「等于某个兜底值」）——
 * 尺寸缺失时浏览器的 auto 语义才是正确行为，塞一个猜测值反而是新的错误。
 */
describe("computePopperPosition — 尺寸非有限值", () => {
  test("width: NaN 不产生 width 键（旧实现为 'NaNpx'）", () => {
    const { style } = computePopperPosition(base({ variant: "popover", width: Number.NaN }));
    expect(style).not.toHaveProperty("width");
    expect(JSON.stringify(style)).not.toContain("NaN");
  });

  test("width: Infinity 不产生 width 键", () => {
    const { style } = computePopperPosition(
      base({ variant: "popover", width: Number.POSITIVE_INFINITY }),
    );
    expect(style).not.toHaveProperty("width");
    expect(JSON.stringify(style)).not.toContain("Infinity");
  });

  test("maxHeight: NaN / Infinity 不产生 maxHeight 键", () => {
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const { style } = computePopperPosition(base({ variant: "popover", maxHeight: bad }));
      expect(style).not.toHaveProperty("maxHeight");
      expect(JSON.stringify(style)).not.toContain("Infinity");
    }
  });

  test("正向对照：合法数字与字符串原样生效", () => {
    const num = computePopperPosition(base({ variant: "popover", width: 320, maxHeight: 240 }));
    expect(num.style.width).toBe("320px");
    expect(num.style.maxHeight).toBe("240px");

    const str = computePopperPosition(
      base({ variant: "popover", width: "min(320px, 80vw)", maxHeight: "50vh" }),
    );
    expect(str.style.width).toBe("min(320px, 80vw)");
    expect(str.style.maxHeight).toBe("50vh");
  });

  test("width: 0 保留 0px（显式压零是合法配置）", () => {
    const { style } = computePopperPosition(base({ variant: "popover", width: 0 }));
    expect(style.width).toBe("0px");
  });

  test("width: 'auto' 仍按原语义跳过（原有行为不变）", () => {
    const { style } = computePopperPosition(base({ variant: "popover", width: "auto" }));
    expect(style).not.toHaveProperty("width");
  });
});
