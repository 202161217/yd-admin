# Inline Citation 内联引用

用于在 AI 回答正文中渲染 `[n]` 上标引用标记，悬停或键盘聚焦时弹出预览卡（标题 / 摘要 / 链接），点击可跳转来源或触发事件，常与 `YdSources` 搭配使用。

## 基本用法

:::demo

<div style="max-width: 520px; line-height: 1.8;">
  <p>
    根据 Vue 官方文档，组合式 API 是推荐用法<YdInlineCitation :index="1" title="Vue 官方文档" summary="渐进式 JavaScript 框架，组合式 API 自 3.0 起推荐" url="https://vuejs.org" />，
    更多细节可参考社区教程<YdInlineCitation :index="2" title="Vue 3 教程" summary="面向初学者的中文教程" url="https://vue3js.cn" />。
  </p>
  <YdSources style="margin-top: 12px;" :sources="sources" :collapsible="false" />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdInlineCitation from '../../src/components/base/inline-citation/inline-citation.vue'
import YdSources from '../../src/components/base/sources/sources.vue'

const sources = ref([
  { title: 'Vue 官方文档', url: 'https://vuejs.org' },
  { title: 'Vue 3 教程', url: 'https://vue3js.cn' },
])
</script>

## 预览卡

预览卡在 **hover 或键盘聚焦**时出现（两者等价，WAI-ARIA 的 tooltip 模式要求如此），离开或 `Escape` 关闭。

卡片内容只放文本，**不含任何可点击元素** —— `role="tooltip"` 的语义前提就是内容非交互，否则键盘用户会聚焦进 tooltip 内部却无法用 `Escape` 退出。真正的「打开来源」动作由引用标记自身承担。

`title` / `summary` / `url` 全为空时不弹卡（空 tooltip 对读屏用户是纯噪音）。

## 属性

| 属性名    | 类型                  | 默认值    | 说明                                  |
| --------- | --------------------- | --------- | ------------------------------------- |
| index     | `number`              | `0`       | 引用序号，渲染为 `[n]`                |
| title     | `string`              | `''`      | 来源标题（预览卡首行 / `aria-label`） |
| summary   | `string`              | `''`      | 来源摘要（预览卡第二行）              |
| url       | `string`              | `''`      | 来源 URL；通过白名单校验时渲染为链接  |
| external  | `boolean`             | `true`    | 是否新窗口打开                        |
| variant   | `'filled' \| 'ghost'` | `'ghost'` | 视觉变体                              |
| placement | `'top' \| 'bottom'`   | `'top'`   | 预览卡方位（视口空间不足时自动翻转）  |

## 事件

| 事件名 | 参数              | 说明     |
| ------ | ----------------- | -------- |
| select | `(index: number)` | 点击引用 |

## 无障碍

- 无 URL 时渲染为 `<button>`，带 URL 时渲染为 `<a>`；两者都有 `aria-label`
- 预览卡展开期间，触发元素带 `aria-describedby` 指向卡片 `id`（卡片只在展开时存在于 DOM，故不在关闭态指向不存在的 id）
- 键盘：`Tab` 聚焦即展开，`Escape` 关闭；鼠标点击引起的聚焦不会弹卡（鼠标用户已有 hover）

## URL 安全

`url` 经 `utils/safe-href` 的 `safeLinkHref` 校验：先剥离空白 / 控制字符混淆并拦截 `javascript:` / `vbscript:` / `data:`，再以正向白名单限定 `http(s)` / `mailto`。

⚠️ 与 `YdSources` / `YdSourcePanel` 的唯一差异是**不放行相对地址**（`#锚点` / `/站内路径`）——引用指向的是外部来源，相对地址在这里没有意义。三处共用同一实现与同一套「危险变体」表，见 `tests/url-sanitize-consistency.test.ts`。
