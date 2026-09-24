/**
 * diffLines / diffSummary 行级对比工具单测。
 */
import { describe, test, expect } from "vite-plus/test";
import { diffLines, diffSummary } from "../src/utils/text-diff";

describe("diffLines", () => {
  test("完全相同文本全部为 equal", () => {
    const lines = diffLines("a\nb", "a\nb");
    expect(lines.every((l) => l.type === "equal")).toBe(true);
    expect(diffSummary(lines)).toEqual({ added: 0, removed: 0 });
  });

  test("新增行标记为 add", () => {
    const lines = diffLines("a\nb", "a\nb\nc");
    const adds = lines.filter((l) => l.type === "add").map((l) => l.value);
    expect(adds).toEqual(["c"]);
    expect(diffSummary(lines)).toEqual({ added: 1, removed: 0 });
  });

  test("删除行标记为 remove", () => {
    const lines = diffLines("a\nb\nc", "a\nc");
    const removes = lines.filter((l) => l.type === "remove").map((l) => l.value);
    expect(removes).toEqual(["b"]);
    expect(diffSummary(lines)).toEqual({ added: 0, removed: 1 });
  });

  test("修改行同时产生 add 与 remove", () => {
    const lines = diffLines("hello", "world");
    expect(diffSummary(lines)).toEqual({ added: 1, removed: 1 });
  });

  test("行号随对比结果正确递增", () => {
    const lines = diffLines("a\nb", "a\nx\nb");
    const add = lines.find((l) => l.type === "add");
    expect(add?.newLine).toBe(2);
    const equals = lines.filter((l) => l.type === "equal");
    expect(equals[0]?.oldLine).toBe(1);
    expect(equals[1]?.oldLine).toBe(2);
    expect(equals[1]?.newLine).toBe(3);
  });

  test("CRLF 归一化后不产生差异", () => {
    const lines = diffLines("a\r\nb", "a\nb");
    expect(diffSummary(lines)).toEqual({ added: 0, removed: 0 });
  });

  test("空文本边界：空 → 有内容", () => {
    const lines = diffLines("", "x");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ type: "add", value: "x" });
  });

  test("空文本边界：两侧皆空", () => {
    expect(diffLines("", "")).toEqual([]);
    expect(diffSummary([])).toEqual({ added: 0, removed: 0 });
  });

  test("超长文本降级为整段替换", () => {
    const big = Array.from({ length: 2100 }, (_, i) => `line-${i}`).join("\n");
    const lines = diffLines(big, "short");
    expect(lines.filter((l) => l.type === "remove")).toHaveLength(2100);
    expect(lines.filter((l) => l.type === "add")).toHaveLength(1);
  });
});
