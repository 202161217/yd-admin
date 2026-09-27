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
    maxWorkers: 3,
    environment: "happy-dom",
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
  lint: {
    options: {
      typeAware: true,
      typeCheck: false,
    },
  },
  fmt: {},
});
