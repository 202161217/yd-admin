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
