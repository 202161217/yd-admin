# SourcePanel 引用来源面板

从屏幕右侧弹出的引用详情侧栏，用于展示 AI 回答引用的来源列表，并支持选中查看详情、跳转链接。

## 基本用法

通过 `visible` 控制显隐，`v-model:visible` 支持双向绑定。

::::demo

<div style="height: 320px;">
  <YdSourcePanel v-model:visible="showPanel" :sources="sources" />
  <YdButton variant="primary" @click="showPanel = true">打开来源面板</YdButton>
</div>
::::

## 属性

| 属性名               | 类型            | 默认值      | 说明             |
| -------------------- | --------------- | ----------- | ---------------- |
| visible              | `boolean`       | `false`     | 是否可见         |
| sources              | `SourceItem[]`  | `[]`        | 来源列表         |
| title                | `string`        | `''`        | 面板标题         |
| defaultSelectedIndex | `number`        | `0`         | 默认选中来源索引 |
| size                 | `ComponentSize` | config.size | 尺寸             |

`SourceItem` 结构与 `YdSources` 一致：`{ title, url?, snippet? }`。

## URL 安全

详情区链接的 `href` 与「是否渲染为链接」的判断来自**同一个表达式**（`safeLinkHref(source.url, true)`）—— 曾经只做布尔判断、却把原串绑到 `href`，两处输入不同源时任何一处正则疏忽都会变成可点击的载荷。白名单为 `http(s)` / `mailto` / `#锚点` / `/站内路径`，协议相对地址 `//evil.com` 被拒绝。与 `YdSources` / `YdInlineCitation` 共用同一实现。

## 事件

| 事件名         | 参数               | 说明         |
| -------------- | ------------------ | ------------ |
| update:visible | `(value: boolean)` | 可见性变化   |
| close          | `()`               | 关闭面板     |
| select         | `(source, index)`  | 选中某个来源 |

<script setup>
import { ref } from 'vue'
import YdSourcePanel from '../../src/components/base/source-panel/source-panel.vue'
import YdButton from '../../src/components/base/button/button.vue'

const showPanel = ref(false)
const sources = [
  { title: 'Vue 3 官方文档', url: 'https://vuejs.org', snippet: '渐进式 JavaScript 框架' },
  { title: 'Vite 官方文档', url: 'https://vitejs.dev', snippet: '下一代前端构建工具' },
]
</script>
