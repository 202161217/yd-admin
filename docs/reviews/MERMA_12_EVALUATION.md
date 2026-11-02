# mermaid 11 → 12 升级评估（2026-11-02）

> **结论：暂不升级。** 不是「不能升」，而是**升了没法验证** —— 现有测试全部
> mock 了 mermaid，8 个真机验证脚本无一覆盖它。先补验证能力，再谈升级。

## 一、破坏性变更（官方 release notes）

| #   | 变更                                                  | 对本库影响                                         |
| --- | ----------------------------------------------------- | -------------------------------------------------- |
| 1   | **默认 layout 从 dagre 改为 ELK**                     | ⚠️ **有影响** —— 本库未设 `layout`，会静默改用 ELK |
| 2   | **默认 theme 改为 `redux-color`、look 改为 `neo`**    | ✅ 无影响 —— 本库始终显式传 `theme`                |
| 3   | 移除 `defaultRenderer` 配置项                         | ✅ 无影响 —— 本库未用                              |
| 4   | 未知 theme 名回落 `default`                           | ✅ 无影响 —— 本库 theme 值是白名单                 |
| 5   | **要求 Node 22.12+ / Safari 17.4+**                   | ⚠️ **需声明** —— 本库文档无浏览器下限              |
| 6   | ESM 打包变化（`es-module-lexer` 不兼容 `dist/*.mjs`） | ✅ 无影响 —— 本库只用 `import("mermaid")` 包名     |

## 二、本库对 mermaid 的依赖面（很窄）

`src/utils/mermaid-render.ts` 只调用两个 API：

```ts
api.initialize({ startOnLoad, securityLevel, htmlLabels, fontFamily, theme });
api.render(id, code);
```

**4 个配置项 + 1 个主题**，都是 mermaid 长期稳定的核心配置。

## 三、现有测试无法覆盖升级风险

| 测试                             | 是否 mock mermaid                | 能否验证 12 的实际渲染 |
| -------------------------------- | -------------------------------- | ---------------------- |
| `mermaid-render.test.ts`         | 是                               | ❌                     |
| `mermaid-viewbox-wiring.test.ts` | **是**（文件头明说 mock 假 api） | ❌                     |
| `mermaid-sanitize-*.test.ts`     | 是                               | ❌                     |
| `mermaid.test.ts`                | 是                               | ❌                     |
| `mermaid-takeover.test.ts`       | 是                               | ❌                     |

**关键缺口**：`scripts/browser-verify-*.mjs` 有 8 个真机脚本
（`auto-width` / `markdown-blocks` / `row-height` / `rtl` / `table-fixed` /
`tree-line` / `virtual-x` / `browser-verify`），**没有一个覆盖 mermaid**。

## 四、为什么 layout 变化是真实风险

本库的 `htmlLabels: false` + viewBox 修正逻辑是**针对 dagre 的布局特性**调出来的
（`mermaid-render.ts` 的注释记录了多轮实测：`htmlLabels: true` 会把节点文字放进
`foreignObject`，而 DOMPurify 会剥掉 `foreignObject` 导致文字消失；关掉后 mermaid
改走 `text.getBBox()`，但 SVG 被挂进没有 `width`/`height`/`viewBox` 的容器，
viewBox 恒为 2062×4281）。

ELK 的布局算法与 dagre 完全不同，**很可能需要重新调 viewBox 处理**。

## 五、推荐执行顺序

1. **先写 `scripts/browser-verify-mermaid.mjs`**（约半天）
   - 渲染一个 flowchart + 一个 sequence diagram
   - 断言：SVG 有 viewBox、无 `foreignObject`、节点文字可见、容器尺寸合理
   - 在 mermaid 11 下跑通作为基线

2. **然后升级并对比**
   - 同一脚本在 mermaid 12 下跑，对比 viewBox 与布局
   - 若 layout 差异大，显式设 `layout: "dagre"` 保持现有行为

3. **同时补文档**
   - 声明浏览器下限 Safari 17.4+
   - CHANGELOG 标注 peer `^11` → `^12` 是 breaking change

## 六、若必须立即升级：最小风险方案

```ts
export const LAYOUT_SAFE_CONFIG = {
  startOnLoad: false,
  securityLevel: "strict",
  htmlLabels: false,
  fontFamily: "inherit",
  layout: "dagre", // ← 新增：锁定 11 的布局引擎
  look: "classic", // ← 新增：锁定 11 的外观
} as const;
```

加上这两行后，mermaid 12 的渲染行为**理论上**与 11 一致，剩下的风险只有内部实现
差异。但**仍需真机验证才能确认**。

## 七、本次评估的环境限制

尝试实际安装 mermaid 12 验证时，两次 `pnpm install` 均因**网络超时失败**
（`TimeoutError: The operation was aborted due to timeout`）。已回滚到 mermaid 11，
工作区干净、lockfile 无变更。

**因此本文的结论基于官方 release notes 与静态代码分析，没有实测数据支撑。**
推进时第一步的真机验证脚本必须在网络可用时才能做。

## 八、附：依赖版本要求对比

| 包        | mermaid 11.17.2 | mermaid 12.2.0 | 本库 peer    |
| --------- | --------------- | -------------- | ------------ |
| katex     | `^0.16.47`      | **`^0.18.0`**  | `^0.16.0` ⚠️ |
| marked    | `^16.3.0`       | `^16.3.0`      | `^18.0.0`    |
| dompurify | `^3.3.3`        | `^3.4.12`      | `^3.4.12`    |

⚠️ **katex 冲突**：mermaid 12 需要 katex `^0.18.0`，而本库 peer 声明 `^0.16.0`。
两者作为**独立依赖**安装不会直接冲突（各自 `node_modules`），但如果消费者
只装了一份 katex 且版本是 0.16/0.17，mermaid 12 的数学渲染可能降级。
升级时需同步评估是否把 katex peer 提到 `^0.18.0`。

注：`marked` 的版本差异（mermaid 要 16.x，本库 peer 是 18.x）**当前已存在**，
两者各自独立安装，不冲突。
