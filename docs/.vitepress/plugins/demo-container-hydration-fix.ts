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
 * @param {import('markdown-it')} md
 */
export function demoContainerHydrationFix(md) {
  const container = md.renderer.rules.container_demo_open;
  if (!container) return; // 插件未加载或改名 → 静默跳过，不破坏构建

  md.renderer.rules.container_demo_open = (tokens, idx, options, env, self) => {
    const rendered = container(tokens, idx, options, env, self);
    const token = tokens[idx];
    if (token.nesting !== 1) return rendered;

    // 有 Virtual-XXX 时保留原样（那条路径本来就是对的）
    const m = token.info.trim().match(/^demo\s*(src=.*\s)?(Virtual-([a-zA-Z0-9]+))?$/);
    const virtualId = m && m.length > 2 ? m[2] : "";
    if (virtualId) return rendered;

    // 去掉末尾那行 `<undefined />`（连同行首缩进与换行）
    return rendered.replace(/\s*<undefined\s*\/>\s*$/, "");
  };
}
