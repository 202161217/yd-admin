import { expect, test, describe } from "vite-plus/test";
import { tokens } from "../src/styles/tokens";
import { themes } from "../src/styles/themes";
import { COMPONENT_PREFIX, CSS_PREFIX, ANIMATION_DURATION, Z_INDEX } from "../src/constants";

describe("Design Tokens", () => {
  test("has color system", () => {
    expect(tokens.colors.primary).toBeDefined();
    expect(tokens.colors.primary[500]).toBe("#3b82f6");
    expect(tokens.colors.neutral).toBeDefined();
    expect(tokens.colors.success).toBeDefined();
    expect(tokens.colors.warning).toBeDefined();
    expect(tokens.colors.error).toBeDefined();
  });

  test("has spacing system", () => {
    expect(tokens.spacing.xs).toBe("2px");
    expect(tokens.spacing.sm).toBe("4px");
    expect(tokens.spacing.base).toBe("12px");
    expect(tokens.spacing.xl).toBe("20px");
  });

  test("has radius system", () => {
    // 2026-11-06 收敛：radius-sm 与 radius-base 合并为 4px（此断言曾固化旧值 3px）
    expect(tokens.radius.xs).toBe("2px");
    expect(tokens.radius.sm).toBe("4px");
    expect(tokens.radius.base).toBe("4px");
    expect(tokens.radius.md).toBe("6px");
    expect(tokens.radius.lg).toBe("8px");
    expect(tokens.radius.xl).toBe("12px");
  });

  test("has shadow system", () => {
    expect(tokens.shadows.sm).toBeDefined();
    expect(tokens.shadows.base).toBeDefined();
    expect(tokens.shadows.md).toBeDefined();
    expect(tokens.shadows.lg).toBeDefined();
  });

  test("has font system", () => {
    expect(tokens.fonts.sans).toBeDefined();
    expect(tokens.fonts.mono).toBeDefined();
  });

  test("has font sizes", () => {
    expect(tokens.fontSizes.xs).toBe("11px");
    expect(tokens.fontSizes.sm).toBe("12px");
    expect(tokens.fontSizes.base).toBe("14px");
  });

  test("has z-index layers", () => {
    expect(tokens.zIndex.dropdown).toBe(1000);
    expect(tokens.zIndex.modal).toBe(1050);
    expect(tokens.zIndex.tooltip).toBe(1070);
    expect(tokens.zIndex.dropdown < tokens.zIndex.modal).toBe(true);
    expect(tokens.zIndex.modal < tokens.zIndex.tooltip).toBe(true);
  });
});

describe("Themes", () => {
  test("has light theme", () => {
    expect(themes.light).toBeDefined();
    expect(themes.light.colors.background).toBe("#ffffff");
    expect(themes.light.colors.foreground).toBe("#111827");
  });

  test("has dark theme", () => {
    expect(themes.dark).toBeDefined();
    expect(themes.dark.colors.background).toBe("#111827");
    expect(themes.dark.colors.foreground).toBe("#f9fafb");
  });

  test("themes have same color keys", () => {
    const lightKeys = Object.keys(themes.light.colors);
    const darkKeys = Object.keys(themes.dark.colors);
    expect(lightKeys.sort()).toEqual(darkKeys.sort());
  });
});

describe("Constants", () => {
  test("has component prefix", () => {
    expect(COMPONENT_PREFIX).toBe("Yd");
  });

  test("has CSS prefix", () => {
    expect(CSS_PREFIX).toBe("yd");
  });

  test("has animation duration", () => {
    expect(ANIMATION_DURATION).toBe(200);
  });

  test("has z-index constants", () => {
    expect(Z_INDEX.DROPDOWN).toBe(1000);
    expect(Z_INDEX.MODAL).toBe(1050);
    expect(Z_INDEX.TOOLTIP).toBe(1070);
  });
});
