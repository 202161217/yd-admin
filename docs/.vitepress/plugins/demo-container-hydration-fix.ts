/**
 * 修 K2：`:::demo` 内联写法会在 SSR/CSR 之间产生 hydration mismatch。
 *
 * ## 问题
 *
 * `@vitepress-code-preview/plugin` 的 `demo` 容器渲染器无条件拼一个「虚拟模块组件」：
 *
 * ```js
 * return `<${componentName} ...><${virtualId?.replace('-', '')} />`;
 * ```
 *
 * `virtualId` 只在 `:::demo Virtual-Foo` 这种写法下才有值。**内联写法**
 * （`:::demo` 后跟 `<MyDemo />` 而不是代码围栏）拿不到 `virtualId`，
 * `undefined?.replace(...)` 是 `undefined`，模板里就多出一个 `<undefined />`：
 *
 * ```js
 * let n = S(`undefined`)   // resolveComponent("undefined")
 * ```
 *
 * 这个「组件」永远解析不到，于是**两端退化成不同的东西**：
 *
 * | 端 | `<undefined />` 的归宿 |
 * | --- | --- |
 * | 服务端 SSR | 解析失败 → 渲染成注释节点 `<!---->` |
 * | 客户端 hydration | 解析失败 → 渲染成未知元素 `<undefined></undefined>` |
 *
 * Vue 比对时看到「服务端是 #comment、客户端是 undefined」→ 每个 `:::demo` 报一次
 * `Hydration node mismatch`。**与组件库本身无关**，纯粹是插件多吐了一个节点。
 *
 * ## 修法
 *
 * 在 `demo` 容器的 render 外面包一层：`virtualId` 为空时**不拼**那个幽灵子节点。
 * 其余输出（`DemoPreview` 的属性、`<template #highlight>` 等）原样透传，所以
 * `src=` 写法完全不受影响（那条路径本来就有 virtualId）。
 *
 * ⚠️ 必须**调用原渲染器再改写它的返回值**，而不是自己拼一份：插件版本升级时
 * 属性名/顺序变了也能跟着走，不会因为我们硬编码模板而悄悄漂移。
 *
 * @param {MarkdownItLike} md
 */

/**
 * 只声明本文件**真正用到**的 markdown-it 结构（最小结构化类型）。
 *
 * ⚠️ 不能 `import type MarkdownIt from "markdown-it"`：markdown-it 只是 vitepress 的
 * 传递依赖（pnpm 严格隔离下 `node_modules/markdown-it` 不存在），直接 import 会
 * 变成 TS2307，而本仓库并未把它列为依赖。结构化类型既能拿到类型检查的好处，
 * 又不引入未声明的依赖。
 */
interface MdToken {
  nesting: number;
  info: string;
}

type MdRenderRule = (
  tokens: MdToken[],
  idx: number,
  options: unknown,
  env: unknown,
  self: unknown,
) => string;

/**
 * ⚠️ `rules` 的值**必须**是 `unknown` 而不是 `MdRenderRule`：函数参数是**逆变**的，
 *    这里要求真实的 `RenderRuleRecord` 能赋给 `Record<string, ?>`，于是 `?` 必须比
 *    `RenderRule` **更宽**。写成 `MdRenderRule` 会让 `MarkdownIt` 反过来
 *    不能赋给 `MarkdownItLike`（`Token` 缺 nesting/info 之外的 15 个字段），
 *    于是 `config.ts` 里 `md.use(demoContainerHydrationFix)` 报 TS2769 —— 实测踩过。
 *    真实形状在函数体内一次性收窄（`rules` 局部变量），代价只有一处断言。
 */
interface MarkdownItLike {
  renderer: {
    rules: Record<string, unknown>;
  };
}

export function demoContainerHydrationFix(md: MarkdownItLike) {
  const rules = md.renderer.rules as Record<string, MdRenderRule | undefined>;
  const container = rules.container_demo_open;
  if (!container) return; // 插件未加载或改名 → 静默跳过，不破坏构建

  rules.container_demo_open = (tokens, idx, options, env, self) => {
    const rendered = container(tokens, idx, options, env, self);
    const token = tokens[idx];
    // `noUncheckedIndexedAccess` 下索引访问可能是 undefined —— 这里必须显式守卫
    if (!token || token.nesting !== 1) return rendered;

    // 有 Virtual-XXX 时保留原样（那条路径本来就是对的）
    const m = token.info.trim().match(/^demo\s*(src=.*\s)?(Virtual-([a-zA-Z0-9]+))?$/);
    const virtualId = m && m.length > 2 ? m[2] : "";
    if (virtualId) return rendered;

    // 去掉末尾那行 `<undefined />`（连同行首缩进与换行）
    return rendered.replace(/\s*<undefined\s*\/>\s*$/, "");
  };
}
