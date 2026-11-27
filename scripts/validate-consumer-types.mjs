#!/usr/bin/env node
/**
 * 消费方视角的类型门禁
 *
 * 现有两道类型检查都走**源码**：`validate:types`（tsconfig 的 `paths` 把
 * `yd-admin` 指到 `./src/index.ts`）与 `validate:types:docs`。**没有任何一道读过
 * `dist/*.d.ts`** —— 而后者才是 npm 用户真正拿到的类型面。
 *
 * 盲区实证：`data-display/table/index.ts` 曾显式列举消费者 API 类型，而
 * `data-display/index.ts` 绕开子 barrel 直接 `from "./x/x.vue"` 导入，导致
 * 子 barrel 新增的类型传不上去，`dist/index.d.ts` 里根本没有它们 —— 源码侧
 * 一切正常，消费者 `import type` 却编译失败。同类问题还有根入口同名类型冲突
 * （`export *` 撞名时该类型在根 barrel 上静默消失）。
 *
 * 做法：生成一个临时消费方工程（`node_modules/yd-admin` 软链到仓库根），
 * 只从包名导入，用 `tsc` 走真实的 `exports` → `types` 解析链。覆盖三件事：
 *   1. `exports` 中每条 JS 子路径都能被类型解析（存在性与 `types` 字段正确性）；
 *   2. 根入口常见公开类型可用（数组/对象字面量能通过赋值检查，不只是「导入成功」）；
 *   3. 组件能被 `h()` 正常调用（props 形状可从产物类型推导）。
 *
 * 必须在 `vp pack` 之后运行。用法：node scripts/validate-consumer-types.mjs
 */
import { mkdirSync, writeFileSync, rmSync, existsSync, symlinkSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");
const work = join(root, ".tmp-consumer-types");

if (!existsSync(join(dist, "index.d.ts"))) {
  console.error("✖ 未找到 dist/index.d.ts —— 本门禁必须在 `vp pack` 之后运行");
  process.exit(1);
}

rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, "node_modules"), { recursive: true });

// 软链仓库根为 yd-admin 包，让 tsc 走真实 exports/types 解析
try {
  symlinkSync(root, join(work, "node_modules", "yd-admin"), "junction");
} catch {
  symlinkSync(root, join(work, "node_modules", "yd-admin"), "dir");
}

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const subpaths = Object.keys(pkg.exports).filter(
  (k) => k !== "." && k !== "./package.json" && !k.includes("*") && !k.endsWith(".css"),
);

writeFileSync(
  join(work, "tsconfig.json"),
  JSON.stringify(
    {
      compilerOptions: {
        target: "esnext",
        lib: ["es2023", "DOM"],
        module: "ESNext",
        moduleDetection: "force",
        moduleResolution: "bundler",
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        types: [],
      },
      include: ["probe.ts"],
    },
    null,
    2,
  ),
);

const subImports = subpaths
  .map((p, i) => `import * as sub${i} from "yd-admin${p.slice(1)}";`)
  .join("\n");
const subRefs = subpaths.map((_, i) => `sub${i}`).join(", ");

writeFileSync(
  join(work, "probe.ts"),
  `import { h, defineComponent } from "vue";
import { YdButton, YdTable, SecureIndexedDB } from "yd-admin";
import type {
  Column, TableRow, KgEntity, KgSchema, FormSchema, ComponentSize, IndexedDBConfig,
} from "yd-admin";
${subImports}

// 1) 类型必须真能赋值，而不只是「导入成功」
const columns: Column[] = [{ key: "name", title: "Name" }];
const rows: TableRow[] = [{ name: "x" }];
const entities: KgEntity[] = [{ id: "a", label: "A", type: "t" }];
const schema: KgSchema = { entityTypes: { t: { label: "T" } }, relationTypes: {} };
const formSchema: FormSchema[] = [{ name: "n", component: "Input" }];
const size: ComponentSize = "medium";

// 1b) class 必须在值空间可用：import type 看不出这一层，正是
// 「子 barrel 导出 ≠ 根入口可达」的漏网形态 —— SecureIndexedDB 曾长期
// 只存在于 secure-storage/index.ts，根 barrel 与全部 exports 子路径都没有它。
const idbConfig: IndexedDBConfig = { dbName: "probe", storeName: "s" };
const idb: SecureIndexedDB = new SecureIndexedDB(idbConfig);

// 2) 组件必须能被 h() 调用（props 形状可推导）
const App = defineComponent({
  setup() {
    return () => h("div", [
      h(YdButton, { variant: "primary" }, () => "ok"),
      h(YdTable, { data: rows, columns }),
    ]);
  },
});

// 3) 每条子路径都必须可解析
export const probe = [App, columns, entities, schema, formSchema, size, idb, ${subRefs}];
`,
);

let failed = false;
try {
  execFileSync(
    process.execPath,
    [join(root, "node_modules", "typescript", "bin", "tsc"), "-p", join(work, "tsconfig.json")],
    { stdio: "pipe", encoding: "utf8" },
  );
} catch (e) {
  failed = true;
  const out = `${e.stdout ?? ""}${e.stderr ?? ""}`.trim();
  console.error("✖ 消费方视角类型检查失败（源码类型面 ≠ 产物类型面）：");
  console.error(out.split("\n").slice(0, 30).join("\n"));
}

rmSync(work, { recursive: true, force: true });

if (failed) {
  console.error(
    "\n常见原因：分类 barrel 没导出消费者类型、根入口同名类型冲突（export * 撞名会静默消失）、\n" +
      "或 exports 的 types 指向不存在的文件。修完重新 vp pack 后再跑本门禁。",
  );
  process.exit(1);
}

console.log(
  `✔ 消费方类型门禁通过（根入口 + ${subpaths.length} 条子路径，均以 dist/*.d.ts 为解析目标）`,
);
