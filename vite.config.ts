import { fileURLToPath, URL } from "node:url";
import { resolve } from "node:path";
import vue from "@vitejs/plugin-vue";
import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "vite-plus";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      "yd-admin": resolve(root, "src"),
    },
  },
  staged: {
    "*.{js,ts,tsx,vue}": "vp check --fix",
  },
  build: {
    cssMinify: "lightningcss",
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      checks: {
        pluginTimings: false,
      },
      output: {
        manualChunks(id: string) {
          // 将 Vue 生态依赖拆分为 vendor 块
          if (id.includes("node_modules/.pnpm/vue@") || id.includes("node_modules/.pnpm/@vue"))
            return "vendor/vue";
          if (id.includes("node_modules/.pnpm/vue-router")) return "vendor/vue-router";
          if (id.includes("node_modules/.pnpm/pinia")) return "vendor/pinia";
          if (id.includes("node_modules/.pnpm/vue-i18n")) return "vendor/i18n";
          if (
            id.includes("node_modules/.pnpm/highlight.js") ||
            id.includes("node_modules/.pnpm/marked")
          )
            return "vendor/markdown";
        },
      },
    },
  },
  pack: {
    entry: {
      index: resolve(root, "src/index.ts"),
      resolver: resolve(root, "src/resolver/index.ts"),
      style: resolve(root, "src/styles/tokens.css"),
      // 按分类的子路径入口 — 消费者可以按需导入
      "base/index": resolve(root, "src/components/base/index.ts"),
      "form/index": resolve(root, "src/components/form/index.ts"),
      "layout/index": resolve(root, "src/components/layout/index.ts"),
      "data-display/index": resolve(root, "src/components/data-display/index.ts"),
      // 重型展示组件拆分为独立子路径入口，使按需导入时不被打进 data-display 主包
      "data-display/flow-chart": resolve(root, "src/components/data-display/flow-chart/index.ts"),
      "data-display/chart": resolve(root, "src/components/data-display/chart/index.ts"),
      "data-display/knowledge-graph": resolve(
        root,
        "src/components/data-display/knowledge-graph/index.ts",
      ),
      // table 是 data-display 内体积最大的单体（含 23 个 use-table-* composable），
      // 拆出独立入口后，只用 YdCard / YdEmpty 等轻量组件的消费者不再连带整份 table 代码。
      "data-display/table": resolve(root, "src/components/data-display/table/index.ts"),
      // 外部布局引擎适配器 — 可插拔替换力导向算法
      "engines/kg-force": resolve(
        root,
        "src/components/data-display/knowledge-graph/engines/kg-force-index.ts",
      ),
      "navigation/index": resolve(root, "src/components/navigation/index.ts"),
      "feedback/index": resolve(root, "src/components/feedback/index.ts"),
      "config-provider/index": resolve(root, "src/components/config-provider/index.ts"),
      // 会话 store（R16）——走独立子路径而非主 barrel：
      // pinia 是 optional peer，主 barrel 目前对它只有 `import type`（产物无运行时依赖）。
      // `defineStore` 是运行时调用，挂进主 barrel 会让「不装 pinia 也能用组件」失效。
      "stores/chat": resolve(root, "src/stores/chat/index.ts"),
    },
    platform: "neutral",
    format: "esm",
    plugins: [Vue({ isProduction: true })],
    dts: {
      vue: true,
    },
    exports: true,
    sourcemap: false,
    treeshake: {
      moduleSideEffects: "no-external",
      propertyReadSideEffects: false,
    },
    checks: {
      pluginTimings: false,
    },
    deps: {
      resolveDepSubpath: true,
      neverBundle: ["vue", "vue-router", "vue-i18n", "pinia"],
      onlyBundle: false,
    },
  },
  test: {
    pool: "threads",
    // ⚠️ `isolate: false` 已实测不可用（2026-10-13，vite-plus 1.1.0 / vitest 5.0.3），
    //    不要再被 vitest 输出里「isolate: false 至少快 557.59s」的提示说服去翻覆：
    //    - 当时基线（isolate 保持默认 true）= 427 文件 / 8618 用例全绿 / 1018s，
    //      其中环境开销占 47% 墙钟（427 个文件各起 1 个 worker × ~3.95s）。
    //    - 翻覆后 **327/427 文件在收集阶段即崩**：vite-plus-core 1.1.0 的
    //      module-runner `posixPathToFileHref()` 里 `new URL("file://…")` 报
    //      `TypeError: URL is not a constructor` —— 该 runner 依赖 Node 原生 URL
    //      全局，isolate:false + happy-dom 复用 worker 时被环境全局覆盖。**工具链级**。
    //    - 另有 8 例**语义级**跨文件泄漏：`vi.fn()` 计 0 次、全局监听计数串台、
    //      markdown/shiki 冷启动预热超时 —— 本库测试本来就按「文件级隔离」写。
    //    ⇒ 想省这 558s，得先让工具链修掉 URL 全局问题、再把按隔离写的测试改成
    //      共享状态安全；两者都未做之前保持默认 `isolate: true`。
    // Vitest v5 起 `clearMocks` 默认 `true`（每个用例前清空所有 mock 的调用历史）。
    // 2026-10-13 实测：该默认值下全量 **427 文件 / 8618 用例全绿**（含依赖计数断言的
    // `tests/table-data-pipeline-hotpath.test.ts`）⇒ 无需任何兼容钉。
    // （v4→v5 迁移时曾按官方兼容清单钉过 `clearMocks: false`，翻覆验证后移除；
    //  不要重新加回来。）
    // 并发上限 = 物理核数一半（本机 6 核 → 3）。
    // 动机：不限并发时 387 个文件的首次 transform 会同时争抢 CPU，把每文件「首挂载」
    // 的一次性开销放大数倍（见下方 testTimeout 注释），表现为偶发超时 / 墙钟断言抖动。
    //
    // ⚠️ 历史教训（2026-09-27 修正）：本项曾写作 `poolOptions.threads.maxThreads`，
    // 但该配置在 vitest 4 已**被移除**（`poolOptions` 整体扁平化为顶层选项，
    // 见 https://v4.vitest.dev/guide/migration 「Pool Rework」）。旧写法在运行时只打一条
    // DEPRECATED 警告、**静默失效**，实际跑的是 vitest 内部默认
    // `Math.min(12, numCpus - 1)`（本机 6 核 → 5 线程），比这里想要的 3 还激进。
    // 也就是说：在此之前「限并发 vs 不限并发」的对比数据（1054s / 984s / 1040s）
    // 全部是同一套未限流配置下的轮间噪声，**不构成有效对照**，不能作为调参依据。
    // 现已改为顶层 `maxWorkers`（vitest 4 唯一生效的并发旋钮；
    // 旧的 minThreads 无对应项，已删除——它对实际调度无影响）。
    // 数值仍取 3：这是压平首挂载争用的**起始经验值**，生效后的真实收益待重新实测。
    // 【2026-10-13 已实测，维持 3】翻为 4 跑全量：427 文件 / 8618 全绿，但
    // **1055.10s vs 基线 1018s / 1085s**（两次 3-worker 运行的噪声带内），无收益；
    // 且每 worker 启动从 3.95s 涨到 5.16s —— worker 启动本身吃 CPU，并行度提高
    // 被启动争用抵消。历史证据（vitest 4 默认 5 线程时每轮偶发 2~3 例超时）+ 本次
    // 趋势 ⇒ 再往上（5/6）预期更差，未继续测。
    maxWorkers: 3,
    environment: "happy-dom",
    // 全局环境桩（ResizeObserver 等 happy-dom 缺失的 API）——T1.3-B 收口，
    // 替代各测试文件手抄的空桩；需要定制行为的用例可在文件内 vi.stubGlobal 覆盖。
    setupFiles: ["tests/setup.ts"],
    include: ["tests/**/*.test.ts"],
    // 全局超时 30s（vitest 默认 5s 对本库偏紧）。
    //
    // 原因：每个测试文件的**首个用例**要承担该组件 `.vue`（含 markdown / shiki /
    // 130 组件 barrel 等重依赖）的编译与 transform 开销——单跑就普遍要 1~3s，
    // `tests/non-vue-functions.test.ts` 的 plugin 导入更是单跑 20.6s。全量并发
    // （374 文件 / 7519 用例）下 CPU 争用会把这段开销放大数倍，5s 默认值必然被顶破，
    // 表现为「每轮偶发 2~3 例超时，且每轮失败的用例都不同、单跑全通过」。
    // 历史做法是逐个用例显式放宽（已有 20 处 10~60s），但每轮仍会冒出新的。
    // 这里把默认值一次提到 30s（对单跑 ~3s 的首挂载用例留约 10 倍余量），
    // 需要更长的用例仍可显式指定（如 plugin 注册 60s）。
    // 注意：显式值会**覆盖**此默认值，故任何低于 30s 的显式超时都应同步提高。
    testTimeout: 30000,
    // ⚠️⚠️ 下面的 `thresholds` **不是门禁** —— 本块没有 `enabled: true`，阈值只在显式传
    //    `--coverage` 时生效；`pnpm test`（= `vp test`）不采集覆盖率，仓库里也没有任何
    //    环节强制它（仓库已无任何 CI 流水线 —— `ci.yml` 于 2026-10-13 删除，见 agents.md）。
    //    2026-10-13 定案：**明确降级为「本地按需工具」**，不做 CI 门禁。别再把它当护栏。
    //    命令 = `pnpm test:coverage`。
    //    实测基线（2026-10-25 复测，452 文件 / 8910 用例全绿；2026-10-20 为
    //    88.40 / 81.40 / 86.29 / 90.00，2026-10-13 首测为 87.84 / 80.76 / 85.67 / 89.40）：
    //      statements 88.65% · branches 81.57% · functions 86.85% · lines 90.25%
    //      ⇒ 四项均过线，branches 余量 +2.57pp —— 加了分支密集的代码后要复测。
    //    ⚠️ 本机（Windows 沙箱）跑要绕 safe-delete：启动清 `coverage/`、收尾清 `.tmp`
    //      都会被拦。用
    //        ./node_modules/.bin/vp test --coverage --coverage.reportsDirectory=<新目录>
    //      **收尾那次拦截会让退出码变成 1，但报告已完整产出、不是测试失败。**
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,vue}"],
      exclude: ["src/**/*.d.ts", "src/**/*.test.ts"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 79,
        statements: 80,
      },
    },
  },
  // ⚠️⚠️ `vp lint` / `vp check` 的 lint 配置**只**来自这里 —— 它们**不读**根目录的
  //    `oxlintrc.json`。实测（2026-10-09）：一个含 `any`（本应 error）与 `console.log`
  //    （本应 warn）的 `.ts` 文件，在 `oxlintrc.json` 存在时报 **0 问题**。
  //    → 旧 `oxlintrc.json` 从未生效（整套 lint 空转），已删除、规则迁入此处。
  //    判据：任何 lint 配置都必须用「已知违例样本」实测过才算数。
  //
  // ⚠️ 设 `plugins` 会**覆盖**默认插件集，必须把默认的 4 个
  //    （eslint / typescript / unicorn / oxc）一并列出，否则会静默关闭它们。
  lint: {
    plugins: ["eslint", "typescript", "unicorn", "oxc", "import", "vue"],
    rules: {
      "no-unused-vars": "warn",
      // ⚠️ 库代码里的 `console.warn` / `console.error` 是**有意保留的诊断出口**
      //    （命名空间前缀 `[YdAdmin]` / `[yd-admin]` / `[YdTable Proxy]` …，
      //     且几乎都包在 `import.meta.env.DEV` 或显式 debug 开关里）。
      //    实测 26 处：15 warn / 9 error / 2 debug，全部是告警而非调试残留
      //    —— 因此按 ESLint 官方推荐只放行这三档，**`console.log` 仍然拦**。
      "no-console": ["warn", { allow: ["warn", "error", "debug"] }],
      "typescript/no-explicit-any": "error",
      "typescript/no-unnecessary-type-assertion": "warn",
      "typescript/no-floating-promises": "warn",
      "typescript/prefer-as-const": "error",
      // ⚠️ oxlint 1.85 的 vue 插件只有 46 条规则。下面两条是旧 `oxlintrc.json` 的
      //    8 条 vue 规则里**真实存在**的两条；其余 6 条
      //    （no-unused-emit-declarations / no-mutating-props / no-undef-components /
      //     no-useless-v-bind / require-toggle-inside-transition / no-multi-spaces /
      //     prefer-true-attribute-shorthand）在 1.85 里**不存在**，一旦写上 oxlint
      //    会直接 "Failed to parse oxlint configuration file" 整体失败，故不列。
      //    死事件由 `scripts/audit-emits.mjs --check`（已入 pnpm guard）兜底。
      "vue/define-emits-declaration": "error",
      "vue/define-props-declaration": "error",
      "import/no-duplicates": "warn",
    },
    // ⚠️ lint 只覆盖**出库的库源码**（`src/**`），与既有守卫的边界一致
    //    （`check-naming` 等只扫 `src/components` + `docs/components`）。
    //    `tests/**` / `apps/**` / `docs/**` / `scripts/**` 在配置生效前积累了
    //    大量 `no-explicit-any`（实测 1427 处，占全库 error 的 78%）——
    //    一次性清理会把「启用 lint」变成全库重构，风险与收益不匹配。
    //    如需纳入，应作为独立任务先清账再放开。
    ignorePatterns: [
      "node_modules/**",
      "dist/**",
      "demo-dist/**",
      "**/*.min.js",
      ".vitepress/**",
      ".sisyphus/**",
      "tests/**",
      "apps/**",
      "docs/**",
      "scripts/**",
      ".workbuddy-ai/**",
    ],
    options: {
      typeAware: true,
      typeCheck: false,
    },
  },
  fmt: {},
});
