/**
 * useNamespace 测试 — BEM 风格类名生成。
 */
import { describe, test, expect } from "vite-plus/test";
import { useNamespace } from "../src/composables/use-namespace";

describe("useNamespace", () => {
  test("b builds block with optional element suffix", () => {
    const ns = useNamespace("yd-btn");
    expect(ns.b()).toBe("yd-btn");
    expect(ns.b("icon")).toBe("yd-btn-icon");
  });

  test("e builds element", () => {
    const ns = useNamespace("yd-card");
    expect(ns.e("header")).toBe("yd-card__header");
  });

  test("m builds modifier", () => {
    const ns = useNamespace("yd-input");
    expect(ns.m("large")).toBe("yd-input--large");
  });

  test("is builds state class", () => {
    const ns = useNamespace("yd-btn");
    expect(ns.is("loading")).toBe("is-loading");
    expect(ns.is("disabled")).toBe("is-disabled");
  });

  test("em builds element-modifier", () => {
    const ns = useNamespace("yd-tabs");
    expect(ns.em("item", "active")).toBe("yd-tabs__item--active");
  });

  test("bem combines block and modifier", () => {
    const ns = useNamespace("yd-btn");
    expect(ns.bem()).toBe("yd-btn");
    expect(ns.bem("icon")).toBe("yd-btn-icon");
    expect(ns.bem("icon", "active")).toBe("yd-btn-icon yd-btn--active");
  });

  test("namespaces are independent instances", () => {
    const a = useNamespace("a");
    const b = useNamespace("b");
    expect(a.b()).toBe("a");
    expect(b.b()).toBe("b");
  });
});
