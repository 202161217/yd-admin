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
