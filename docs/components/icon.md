<script setup>
import YdIcon from '../../src/components/base/icon/icon.vue'

// 原始 SVG 字符串必须经变量传入：直接写在属性值里，HTML 解析器会在 `<` 处截断
const customSvg =
  "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2'><circle cx='12' cy='12' r='9' /><path d='M12 7v5l3 2' /></svg>"
</script>

# Icon 图标

图标组件。根元素是 `<span class="yd-icon">`，内部渲染一个 `viewBox="0 0 24 24"` 的 `<svg>`。

## 基本用法

`name` 取自内置图标注册表（共 73 个）：

:::demo

<div style="display: flex; gap: 16px; align-items: center;">
  <YdIcon name="search" />
  <YdIcon name="user" />
  <YdIcon name="settings" />
  <YdIcon name="calendar" />
  <YdIcon name="check" />
</div>
:::

## 尺寸与颜色

`size` 传数字或纯数字字符串时按 `px` 处理，其余带单位的字符串原样透传；
`color` 默认 `currentColor`，即继承父级文字颜色。

:::demo

<div style="display: flex; gap: 16px; align-items: center;">
  <YdIcon name="star" :size="16" />
  <YdIcon name="star" :size="24" />
  <YdIcon name="star" size="32" />
  <YdIcon name="star" :size="24" color="#f59e0b" />
  <YdIcon name="star" :size="24" color="rgb(16, 185, 129)" />
</div>
:::

## 旋转与旋转动画

:::demo

<div style="display: flex; gap: 16px; align-items: center;">
  <YdIcon name="arrowRight" :size="24" :rotate="90" />
  <YdIcon name="refresh" :size="24" spin />
</div>
:::

## 自定义 SVG

`name` 里含 `<svg` 或 `<path` 时，按**原始 SVG 字符串**处理，先经 DOMPurify 清洗
（仅保留 SVG 白名单标签 / 属性，禁止 `script`、`onload` 等）再渲染，并做最多 200 条的清洗结果缓存。

:::demo
<YdIcon :name="customSvg" :size="32" />
:::

## 默认插槽

`name` 未命中注册表且不是 SVG 字符串时不渲染 `<svg>`，回退到默认插槽 ——
可用它塞任意内容（如图片或纯文本），此时尺寸样式仍作用在根 `<span>` 上。

## 属性

| 属性名 | 类型                   | 默认值           | 说明                                                  |
| ------ | ---------------------- | ---------------- | ----------------------------------------------------- |
| name   | `string`               | `''`             | 注册表图标名，或含 `<svg` / `<path` 的原始 SVG 字符串 |
| size   | `number &#124; string` | `16`             | 尺寸；数字与纯数字字符串按 `px`，带单位字符串原样透传 |
| color  | `string`               | `'currentColor'` | 颜色                                                  |
| rotate | `number`               | `0`              | 旋转角度（`deg`）                                     |
| spin   | `boolean`              | `false`          | 是否播放旋转动画                                      |

## 事件

| 事件名 | 参数                  | 说明             |
| ------ | --------------------- | ---------------- |
| click  | `(event: MouseEvent)` | 点击根元素时触发 |

## 插槽

| 插槽名  | 说明                      |
| ------- | ------------------------- |
| default | `name` 未命中时的回退内容 |

## 内置图标名

`check` / `close` / `stop` / `arrowLeft` / `arrowRight` / `arrowUp` / `chevronDown` / `chevronUp` /
`search` / `menu` / `user` / `settings` / `lock` / `eye` / `phone` / `shield` / `key` /
`plus` / `trash` / `copy` / `refresh` / `send` / `paperclip` / `logout` / `upload` /
`clipboard` / `minus` / `star` / `spinner` / `file` / `lightbulb` / `sparkles` / `tabs` /
`globe` / `bell` / `sort` / `filter` / `undo` / `redo` / `bold` / `italic` /
`strikethrough` / `code` / `quote` / `list` / `link` / `table` / `codeblock` / `emoji` /
`print` / `sun` / `moon` / `edit` / `columns` / `maximize` / `minimize` / `replace` /
`model` / `mic` / `grid` / `zap` / `pause` / `play` / `thumbsUp` / `thumbsDown` /
`share2` / `bookmark` / `refreshCw` / `loader` / `calendar` / `download` / `hash` /
`tool` / `clock`

> ⚠️ 名称是**复数 / 完整拼写**：是 `settings` 不是 `setting`，也没有 `home`。
> 名字写错不会报错，只会渲染成空（回退到默认插槽），属易漏的静默失败。

## 注册自定义图标

```ts
import { registerIcon, getIcon } from "yd-admin";

registerIcon("custom-star", '<path d="M12 2l3 7h7l-5.5 4.5 2 7.5L12 17l-6.5 4-2-7.5L-2 9h7z"/>');

getIcon("custom-star"); // => '<path d="M12 2l3 7h7l…"></path>'
```

`registerIcon(name, svg)` 把一段 SVG 片段写入全局注册表，之后 `<YdIcon name="custom-star" />` 即可使用。
`getIcon(name)` 返回片段原文，`getIconRegistry()` 返回冻结的副本。

| 规则        | 说明                                                                              |
| ----------- | --------------------------------------------------------------------------------- |
| 重名        | 已存在的名字不会被覆盖（内置图标不可替换），开发期打印警告                        |
| 容量        | 上限 500 个；超出后新增被拒绝并警告                                               |
| 内容形态    | 接受裸片段（`<path/>`），也接受整段 `<svg>…</svg>`                                |
| **净化**    | 入库前经 DOMPurify 按 SVG 白名单过滤：脚本类标签、`on*` 事件与危险 URL 属性被剥除 |
| 无 DOM 环境 | SSR / 纯 Node 下无法做 DOM 净化，注册内容在该环境渲染为空（客户端重新注册后正常） |

> ⚠️ **不要**把未经校验的用户输入直接拼进 `getIcon` 的返回值再交给 `v-html` ——
> 净化发生在**注册**时，`getIcon` 的输出按可信内容处理。
