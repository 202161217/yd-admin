/**
 * flow-chart 文档 API 守卫
 *
 * 文档与源码曾双向漂移：属性表列出源码里根本不存在的 `showExportControls` / `zoomControls`
 * （5 处示例照写 `:zoomControls`），`gridSnap` / `showSnapline` / `connectable` / `copyable` /
 * `virtualized` 默认值文档写 `false` 而解析器实为 `true`，`animationConfig` 类型收窄到
 * `FlowParticleConfig` 后文档仍写旧名，Expose 示例把取值函数写成实例属性（`canUndo` /
 * `isVirtualRendering`）并虚构了 `validate()`。以 `flow-chart.vue` 的声明为唯一事实来源比对。
 */
import { describe, expect, test } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const SFC_PATH = "src/components/data-display/flow-chart/flow-chart.vue";
const DOC_PATHS = [
  "docs/components/flow-chart.md",
  "src/components/data-display/flow-chart/README.md",
] as const;

const sfc = readFileSync(resolve(ROOT, SFC_PATH), "utf8");

/** prop 名 -> 声明类型文本（跨行声明的 prop 记为 null，不参与类型比对） */
function declaredProps(): Map<string, string | null> {
  const start = sfc.indexOf("interface Props {");
  const body = sfc.slice(start, sfc.indexOf("\n}", start));
  const map = new Map<string, string | null>();
  for (const m of body.matchAll(/^ {2}(\w+)\?:\s*(.+?);$/gm)) map.set(m[1], m[2]);
  for (const m of body.matchAll(/^ {2}(\w+)\?:\s*(.+)$/gm)) if (!map.has(m[1])) map.set(m[1], null);
  return map;
}

/** 去掉 `() =>` 工厂与包裹圆括号，得到可比较的字面量文本 */
function normalizeLiteral(raw: string): string {
  let text = raw.trim();
  if (text.startsWith("() => ")) text = text.slice(6).trim();
  if (text.startsWith("(") && text.endsWith(")")) text = text.slice(1, -1).trim();
  return text;
}

/** withDefaults 字面量 + `const _x = computed(() => props.x ?? 默认)` 解析器末位 */
function effectiveDefaults(): Map<string, string> {
  const defaults = new Map<string, string>();
  const wdStart = sfc.indexOf("withDefaults(defineProps<Props>(), {");
  const wd = sfc.slice(wdStart, sfc.indexOf("\n});", wdStart));
  for (const m of wd.matchAll(/^ {2}(\w+):\s*(.+?),$/gm)) {
    const value = normalizeLiteral(m[2]);
    if (value !== "undefined") defaults.set(m[1], value);
  }
  for (const m of sfc.matchAll(/^const _\w+ = computed\(\(\) => props\.(\w+) \?\? (.+?)\);$/gm)) {
    defaults.set(m[1], m[2]);
  }
  return defaults;
}

function emittedEvents(): string[] {
  const head = sfc.indexOf("defineEmits<{");
  return [
    ...sfc
      .slice(head, sfc.indexOf("\n}>()", head))
      .matchAll(/^ {2}(?:"([\w:-]+)"|([\w-]+))\s*:\s*\[/gm),
  ].map((m) => m[1] ?? m[2]);
}

/** defineExpose 对象里的成员名（含 `key:` 与简写两种写法） */
function exposedMembers(): Set<string> {
  const head = sfc.indexOf("defineExpose({");
  const body = sfc.slice(head, sfc.indexOf("\n});", head));
  const names = new Set<string>();
  for (const m of body.matchAll(/^ {2}(?:([A-Za-z_$][\w$]*):|([A-Za-z_$][\w$]*),)/gm)) {
    names.add(m[1] ?? m[2]);
  }
  return names;
}

/** 按表头定位 markdown 表，返回行首列（去反引号） */
function firstColumn(md: string, header: RegExp): string[] {
  const lines = md.split(/\r?\n/);
  const head = lines.findIndex((l) => header.test(l));
  if (head < 0) throw new Error(`未找到表头 ${header}`);
  const names: string[] = [];
  for (let i = head + 1; i < lines.length && lines[i].startsWith("|"); i++) {
    const cells = lines[i].split("|").map((c) => c.trim());
    if (/^-+$/.test(cells[1].replace(/ /g, ""))) continue;
    names.push(cells[1].replace(/`/g, ""));
  }
  return names;
}

/** 属性表：prop 名 -> { type, def } */
function parsePropsTable(md: string): Map<string, { type: string; def: string }> {
  const lines = md.split(/\r?\n/);
  const head = lines.findIndex((l) => /^\| (属性名|Prop)\s+\|/.test(l));
  if (head < 0) throw new Error("未找到属性表表头");
  const rows = new Map<string, { type: string; def: string }>();
  for (let i = head + 1; i < lines.length && lines[i].startsWith("|"); i++) {
    if (/^\|[\s-|]+$/.test(lines[i])) continue;
    const cells = lines[i]
      .replace(/\\\|/g, "¦")
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim().replace(/¦/g, "|"));
    if (cells.length < 4) throw new Error(`属性表第 ${i + 1} 行列数不足`);
    rows.set(cells[0].replace(/`/g, ""), {
      type: cells[1].replace(/`/g, ""),
      def: cells[2].replace(/`/g, ""),
    });
  }
  return rows;
}

const normalizeType = (text: string) => text.replace(/\s*\|\s*/g, "|").trim();

const props = declaredProps();
const defaults = effectiveDefaults();
const events = emittedEvents();
const exposed = exposedMembers();

describe("flow-chart 文档 API 与源码一致", () => {
  test("源码声明可解析：props / events / expose 数量级符合预期", () => {
    expect(props.size).toBeGreaterThan(30);
    expect(events.length).toBeGreaterThan(15);
    expect(exposed.size).toBeGreaterThan(25);
    expect(props.has("virtualRenderConfig")).toBe(true);
  });

  for (const docPath of DOC_PATHS) {
    describe(docPath, () => {
      const md = readFileSync(resolve(ROOT, docPath), "utf8");
      const rows = parsePropsTable(md);

      test("属性表 prop 与 Props 声明逐一对应（无多余、无遗漏）", () => {
        expect([...rows.keys()].sort()).toEqual([...props.keys()].sort());
      });

      test("属性表默认值列与 withDefaults / 解析器一致", () => {
        expect(
          [...rows.entries()]
            .filter(([name, row]) => row.def !== (defaults.get(name) ?? "-"))
            .map(
              ([name, row]) =>
                `${name}: 文档 \`${row.def}\` / 源码 \`${defaults.get(name) ?? "-"}\``,
            ),
        ).toEqual([]);
      });

      test("属性表类型列与 Props 声明一致", () => {
        expect(
          [...rows.entries()]
            .filter(([name, row]) => {
              const declared = props.get(name);
              return declared != null && normalizeType(declared) !== normalizeType(row.type);
            })
            .map(([name, row]) => `${name}: 文档 \`${row.type}\` / 源码 \`${props.get(name)}\``),
        ).toEqual([]);
      });

      test("事件表事件名与 defineEmits 逐一对应", () => {
        expect(firstColumn(md, /^\| (事件名|Event)\s+\|/).sort()).toEqual([...events].sort());
      });

      test("Expose 示例引用的实例成员都在 defineExpose 中", () => {
        const claimed = [...md.matchAll(/chartRef\.value\?\.([A-Za-z_$][\w$]*)/g)].map((m) => m[1]);
        expect(claimed.length).toBeGreaterThan(20);
        expect([...new Set(claimed)].filter((name) => !exposed.has(name))).toEqual([]);
      });
    });
  }
});
