/**
 * 静态属性取值必须落在 prop 声明的字面量 union 内
 *
 * `check-prop-drift` 只比对 prop **名字**；名字对而值错（`size="sm"` 而
 * `ComponentSize` 是 `small`）会通过全部旧门禁，运行时生成一个不存在的
 * BEM 修饰类（`yd-button-group--sm`），样式静默失效。
 *
 * 2026-11-22 第十二轮实测抓出 `docs/components/button-group.md` 的
 * `sm`/`md`/`lg` 三处 —— 同页 API 表格写的却是正确的 `mini/small/medium/large`。
 */
import { describe, expect, test } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");

const buttonGroup = readFileSync(
  resolve(ROOT, "src/components/base/button-group/button-group.vue"),
  "utf8",
);
const docs = readFileSync(resolve(ROOT, "docs/components/button-group.md"), "utf8");

/** 组件 props 的合法尺寸值 */
const VALID_SIZES = ["mini", "small", "medium", "large"];

describe("button-group 尺寸取值", () => {
  test("Props 声明的 size 是 ComponentSize 四值", () => {
    expect(buttonGroup).toContain("size?: ComponentSize");
    const base = readFileSync(resolve(ROOT, "src/types/base.ts"), "utf8");
    const m = base.match(/export type ComponentSize = ([^;]+);/);
    expect(m).not.toBeNull();
    for (const v of VALID_SIZES) expect(m![1]).toContain(`"${v}"`);
  });

  test("CSS 只提供 --mini / --small / --large 三个尺寸修饰类", () => {
    const css = readFileSync(
      resolve(ROOT, "src/components/base/button-group/button-group.css"),
      "utf8",
    );
    expect(css).toContain(".yd-button-group--mini");
    expect(css).toContain(".yd-button-group--small");
    expect(css).toContain(".yd-button-group--large");
    // 文档曾用 sm/md/lg —— 这些类在 CSS 里根本不存在
    expect(css).not.toContain(".yd-button-group--sm ");
    expect(css).not.toContain(".yd-button-group--lg ");
  });

  test("文档示例里的 size 取值全部合法", () => {
    const used = [...docs.matchAll(/<YdButtonGroup[^>]*\bsize="([^"]+)"/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(0);
    for (const v of used) {
      expect(VALID_SIZES, `size="${v}" 不在 ComponentSize 内`).toContain(v);
    }
  });

  test("文档 API 表格与示例不矛盾", () => {
    // 表格里的类型标注必须列出全部四个合法值（注意表格内竖线写作 \|）
    const line = docs.split("\n").find((l) => /^\|\s*size\s*\|/.test(l.trim()));
    expect(line, "未找到 size 属性表格行").toBeDefined();
    for (const v of VALID_SIZES) expect(line!).toContain(v);
  });
});
