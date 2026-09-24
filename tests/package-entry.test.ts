/**
 * 包入口护栏：文档承诺的符号必须真的能从 `yd-admin` 入口拿到。
 *
 * 类别入口（data-display/index.ts）曾是手工挑选的导出清单，flow-chart barrel 新增的
 * `registerNode` / `migrateFlowData` / `FlowNode` 等符号因此没进 `dist`，而文档照写不误。
 * 这里直接把 markdown 里的 `from "yd-admin"` 当成断言来源，漏导出或文档引用不存在的符号都会红。
 */
import { readFileSync, statSync } from "node:fs";
import { posix } from "node:path";
import { describe, expect, test } from "vite-plus/test";

import * as packageEntry from "../src/index.ts";
import * as flowChartBarrel from "../src/components/data-display/flow-chart/index.ts";

const ROOT = process.cwd().replace(/\\/g, "/");
const ENTRY = "src/index.ts";

const DOC_FILES = [
  "README.md",
  "docs/components/flow-chart.md",
  "src/components/data-display/flow-chart/README.md",
];

/** 去掉整行/行内注释，截断到换行前保留行结构（文档里有「说明符, // 注释」同行写法） */
function stripComments(text: string): string {
  return text.replace(/\/\/[^\n\r]*/g, "");
}

function readRepoFile(relPath: string): string {
  return stripComments(readFileSync(`${ROOT}/${relPath}`, "utf8"));
}

function isFile(absPath: string): boolean {
  return statSync(absPath, { throwIfNoEntry: false })?.isFile() ?? false;
}

/** 从 markdown 代码块里收集 `from "yd-admin"` 的说明符，按值/类型分开 */
function collectDocImports(): { values: Set<string>; types: Set<string> } {
  const values = new Set<string>();
  const types = new Set<string>();
  for (const file of DOC_FILES) {
    const text = readRepoFile(file);
    for (const m of text.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+["']yd-admin["']/gs)) {
      const bucket = m[1] ? types : values;
      for (const raw of m[2]!.split(",")) {
        const name = raw
          .trim()
          .split(/\s+as\s+/)[0]!
          .trim();
        if (name) bucket.add(name);
      }
    }
  }
  return { values, types };
}

/** 文档里是否写了默认导入形式（`import YdAdmin from "yd-admin"`） */
function docsUseDefaultImport(): boolean {
  return DOC_FILES.some((file) =>
    /(^|\n)\s*import\s+(?!type\b)\w+(?:\s*,\s*\{[^}]*\})?\s+from\s+["']yd-admin["']/.test(
      readRepoFile(file),
    ),
  );
}

/** 解析单个 `*.ts` 文件里对外导出的名字（含 `export type { A }` 与 `export { type A }`） */
function locallyExportedNames(text: string): Set<string> {
  const names = new Set<string>();
  for (const m of text.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}\s*(?:from[^;]*)?;/gs)) {
    for (const raw of m[1]!.split(",")) {
      const cleaned = raw
        .trim()
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .pop()!
        .trim();
      if (cleaned) names.add(cleaned);
    }
  }
  for (const m of text.matchAll(
    /export\s+(?:const|let|function|async function|class|type|interface|enum)\s+(\w+)/g,
  ))
    names.add(m[1]!);
  return names;
}

/** 把 `export ... from "./x"` 的说明符解析成仓库内相对路径（补 .ts / index.ts，.js 归一到 .ts） */
function resolveSpecifier(fromFile: string, spec: string): string | null {
  const base = posix.join(posix.dirname(fromFile), spec).replace(/\.js$/, ".ts");
  for (const candidate of [base, `${base}.ts`, `${base}/index.ts`]) {
    if (isFile(`${ROOT}/${candidate}`)) return candidate;
  }
  return null;
}

/** 沿 `export * from` / `export { } from` 递归收集入口链上声明导出的全部名字（含类型） */
function collectDeclaredNames(fromFile: string, seen = new Set<string>()): Set<string> {
  const names = new Set<string>();
  if (seen.has(fromFile) || !fromFile.endsWith(".ts")) return names;
  seen.add(fromFile);
  const text = readRepoFile(fromFile);
  for (const name of locallyExportedNames(text)) names.add(name);
  const specs = [
    ...text.matchAll(/export\s+\*\s+(?:as\s+\w+\s+)?from\s+["']([^"']+)["']/g),
    ...text.matchAll(/export\s+(?:type\s+)?\{[^}]*\}\s*from\s+["']([^"']+)["']/g),
  ].map((m) => m[1]!);
  for (const spec of specs) {
    if (!spec.startsWith(".")) continue;
    const target = resolveSpecifier(fromFile, spec);
    if (target) for (const name of collectDeclaredNames(target, seen)) names.add(name);
  }
  return names;
}

describe("package entry guards (B-3)", () => {
  test("文档里 import 的运行期符号都能在包入口拿到", () => {
    const { values } = collectDocImports();
    expect(values.size).toBeGreaterThan(40);
    const missing = [...values].filter((name) => !(name in packageEntry));
    expect(missing).toEqual([]);
  });

  test("文档里的默认导入形式对应入口 default 导出", () => {
    expect(docsUseDefaultImport()).toBe(true);
    expect("default" in packageEntry).toBe(true);
  });

  test("文档里 import type 的类型都能从包入口声明中找到", () => {
    const { types } = collectDocImports();
    expect(types.size).toBeGreaterThan(0);
    const declared = collectDeclaredNames(ENTRY);
    const missing = [...types].filter((name) => !declared.has(name));
    expect(missing).toEqual([]);
  });

  test("类别入口整体透传 flow-chart barrel，barrel 的每个运行期导出都能从包入口拿到", () => {
    expect(readRepoFile("src/components/data-display/index.ts")).toContain(
      `export * from "./flow-chart"`,
    );

    const barrelNames = Object.keys(flowChartBarrel);
    expect(barrelNames.length).toBeGreaterThan(50);
    const missing = barrelNames.filter((name) => !(name in packageEntry));
    expect(missing).toEqual([]);
  });
});
