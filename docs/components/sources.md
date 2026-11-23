# Sources 引用来源展示

用于展示 AI 引用的来源信息。

## 基本用法

:::demo

<div style="max-width: 400px;">
  <YdSources :sources="sources" />
</div>
:::

<script setup>
import { ref } from 'vue'
import YdSources from '../../src/components/base/sources/sources.vue'

const sources = ref([
  { title: '文档标题 1', url: 'https://example.com/1', snippet: '这是来源 1 的摘要内容...' },
  { title: '文档标题 2', url: 'https://example.com/2', snippet: '这是来源 2 的摘要内容...' },
])
</script>

## 属性

| 属性名          | 类型            | 默认值      | 说明                     |
| --------------- | --------------- | ----------- | ------------------------ |
| sources         | `SourceItem[]`  | `[]`        | 来源列表                 |
| label           | `string`        | `''`        | 标签（默认取自 i18n）    |
| external        | `boolean`       | `true`      | 是否新窗口打开           |
| size            | `ComponentSize` | config.size | 尺寸                     |
| collapsible     | `boolean`       | `true`      | 是否可折叠               |
| defaultExpanded | `boolean`       | `true`      | 是否默认展开             |
| loading         | `boolean`       | `false`     | 是否显示加载状态         |
| showEmpty       | `boolean`       | `true`      | 是否显示空状态           |
| maxCount        | `number`        | `0`         | 最大显示数量（0 = 全部） |

## SourceItem 类型

| 属性    | 类型     | 说明     |
| ------- | -------- | -------- |
| title   | `string` | 标题     |
| url     | `string` | 链接地址 |
| snippet | `string` | 摘要内容 |

## 插槽

| 插槽名 | 说明       |
| ------ | ---------- |
| empty  | 空状态内容 |

## 事件

| 事件名 | 参数                                  | 说明       |
| ------ | ------------------------------------- | ---------- |
| select | `(source: SourceItem, index: number)` | 点击来源时 |

## 无障碍

折叠头部渲染为 `<button>`（含 `aria-expanded` / `aria-controls`）。

## URL 安全

`url` 经 `utils/safe-href` 的 `safeLinkHref` 校验（`allowRelative = true`）：先剥离空白 / 控制字符混淆并拦截 `javascript:` / `vbscript:` / `data:`，再以正向白名单限定 `http(s)` / `mailto` / `#锚点` / `/站内路径`。

⚠️ `//evil.com` 这类**协议相对地址**会被拒绝 —— 它等价于 `https://evil.com`，放行就等于给白名单开了通往任意外部主机的后门。与 `YdInlineCitation` / `YdSourcePanel` 共用同一实现，见 `tests/url-sanitize-consistency.test.ts`。
