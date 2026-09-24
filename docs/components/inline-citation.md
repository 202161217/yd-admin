# Inline Citation 内联引用

用于在 AI 回答正文中渲染 `[n]` 上标引用标记，点击可跳转来源或触发事件，常与 `YdSources` 搭配使用。

## 基本用法

:::demo

<div style="max-width: 520px; line-height: 1.8;">
  <p>
    根据 Vue 官方文档，组合式 API 是推荐用法<YdInlineCitation :index="1" title="Vue 官方文档" url="https://vuejs.org" />，
    更多细节可参考社区教程<YdInlineCitation :index="2" title="Vue 3 教程" url="https://vue3js.cn" />。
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

## 属性

| 属性名   | 类型                  | 默认值    | 说明                             |
| -------- | --------------------- | --------- | -------------------------------- |
| index    | `number`              | `0`       | 引用序号，渲染为 `[n]`           |
| title    | `string`              | `''`      | 来源标题（tooltip / aria-label） |
| url      | `string`              | `''`      | 来源 URL；提供时渲染为链接       |
| external | `boolean`             | `true`    | 是否新窗口打开                   |
| variant  | `'filled' \| 'ghost'` | `'ghost'` | 视觉变体                         |

## 事件

| 事件名 | 参数              | 说明     |
| ------ | ----------------- | -------- |
| select | `(index: number)` | 点击引用 |

## 无障碍

无 URL 时渲染为 `<button>`，提供 `aria-label`；带 URL 时渲染为 `<a>`。不安全协议（`javascript:`、`data:` 等）的 URL 不会渲染为链接。
