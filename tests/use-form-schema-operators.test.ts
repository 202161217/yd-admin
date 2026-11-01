/**
 * final-function-push.test.ts
 * 25 tests covering 24 specific uncovered functions across 12 source files.
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { ref, nextTick, shallowRef, defineComponent, h } from "vue";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

vi.mock("../src/utils/secure-storage/crypto-helper.js", () => ({
  doEncrypt: async (s: string) => s,
  doDecrypt: async (s: string) => s,
  setAdapter: () => {},
  setDebug: () => {},
}));

vi.mock("../src/utils/compress.js", () => ({
  compressString: async (s: string) => s,
  decompressString: async (s: string) => s,
}));

afterEach(() => {
  document.body.innerHTML = "";
});

// ═══════════════════════════════════════════════════════════════════════════
// 1. src/components/feedback/message/index.ts
//    uncovered: recalculateOffsets (L30), anonymous forEach (L32),
//               onDestroy (L55), findIndex cb (L58)
// ═══════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════
// 17-18. src/components/navigation/menu/use-menu-renderer.ts
//        uncovered: L122 (onIconError method), L139 (string→component render)
// ═══════════════════════════════════════════════════════════════════════════
describe("useFormSchema.ts — < and <= operators", () => {
  // 条件字段的 defaultValue 只在 `if` 满足时写入（2026-11-02 修复）。
  // 此前 buildInitialValues 完全不看 `if`，条件不满足的字段也会拿到默认值；
  // 这两条用例曾包在 try/catch 里被吞掉，长期假绿。
  test("condition with < operator evaluates correctly (L66)", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const { modelValue, actions } = useFormSchema([
      { name: "a", label: "A", defaultValue: 5 },
      { name: "b", label: "B", defaultValue: 10, if: "a < 10" },
      { name: "c", label: "C", defaultValue: 3, if: "a < 3" },
    ]);
    await nextTick();
    expect(modelValue.a).toBe(5);
    expect(modelValue.b).toBe(10); // a=5 < 10 → 条件满足
    expect(modelValue.c).toBeUndefined(); // a=5 不 < 3 → 不写默认值
    actions.setFieldValue("a", 2);
    await nextTick();
    expect(modelValue.a).toBe(2);
  });

  test("condition with <= operator evaluates correctly (L68)", async () => {
    const { useFormSchema } = await import("../src/components/form/useFormSchema");
    const { modelValue } = useFormSchema([
      { name: "x", label: "X", defaultValue: 10 },
      { name: "y", label: "Y", defaultValue: 20, if: "x <= 10" },
      { name: "z", label: "Z", defaultValue: 30, if: "x <= 5" },
    ]);
    await nextTick();
    expect(modelValue.x).toBe(10);
    expect(modelValue.y).toBe(20); // x=10 <= 10 → 条件满足
    expect(modelValue.z).toBeUndefined(); // x=10 不 <= 5 → 不写默认值
  });
});
