/**
 * YdMarkdown 的动态依赖加载（模块级缓存）。
 *
 * ⚠️ 2026-09-27 修正：这段逻辑**原先写在 `markdown.vue` 的 `<script setup>` 内**
 * （注释还自称 "Module-level cache"），但 `<script setup>` 的顶层代码
 * **每个组件实例都会重新执行** —— 于是 `importCache` 每次都从 null 开始，
 * 缓存**实际从未命中**。后果：每个 `YdMarkdown` 实例都重新走一遍
 * `import("highlight.js")`（数 MB 的包）。测试实测单次首挂载要 ~8s，
 * 全量并发下直接顶破用例超时。
 *
 * 为什么单独放一个模块而不是加一个普通 `<script>` 块：`<script>` 与 `<script setup>`
 * 共存时，volar 会为普通块生成 `__VLS_export`，与 `defineProps<Props>()` 的私有类型
 * 冲突，报 `TS4025 ... private name 'Props'`。抽成外部模块可彻底避开。
 *
 * 只放**无 props 依赖**的 import 结果。`depsCache`（仍在 `markdown.vue` 的
 * `<script setup>` 内）是有 props 依赖的（renderer 按 `props.highlight` /
 * `props.highlighter` 定制），缓存它会让不同 props 的实例互相污染，故**特意保持实例级**。
 */

export interface ImportedModules {
  MarkedClass: typeof import("marked").Marked;
  hljs: typeof import("highlight.js").default;
}

let importCache: ImportedModules | null = null;

/**
 * 加载 markdown 渲染所需的动态依赖（marked + 完整 highlight.js）。
 * 失败意味着 markdown 完全无法渲染，故不做 catch。
 */
export async function getImportedModules(): Promise<ImportedModules> {
  if (importCache) return importCache;

  // Critical imports — failure here means markdown cannot render at all.
  // 使用完整 highlight.js（已含全部语言自动注册）；下方无需再手动注册语言。
  const [{ Marked }, { default: hljs }, _css] = await Promise.all([
    import("marked"),
    import("highlight.js"),
    import("highlight.js/styles/github-dark.css"),
  ]);

  importCache = { MarkedClass: Marked, hljs };
  return importCache;
}
