# StreamingText 流式文本展示

用于包裹流式输出的文本，并显示闪烁光标提示正在生成。

## 基本用法

:::demo

<div style="max-width: 400px;">
  <YdStreamingText tag="p">
    这是一段流式文本内容，光标会在末尾闪烁。
  </YdStreamingText>
</div>
:::

## 关闭光标

:::demo

<div style="max-width: 400px;">
  <YdStreamingText tag="p" :show-cursor="false" cursor-color="#d946ef">
    显示完毕后可关闭光标，或自定义光标颜色。
  </YdStreamingText>
</div>
:::

<script setup>
import YdStreamingText from '../../src/components/base/streaming-text/streaming-text.vue'
</script>

## 属性

| 属性名      | 类型                                                                                         | 默认值     | 说明                           |
| ----------- | -------------------------------------------------------------------------------------------- | ---------- | ------------------------------ |
| tag         | `'span' \| 'p' \| 'div' \| 'h1' \| 'h2' \| 'h3' \| 'h4' \| 'h5' \| 'h6' \| 'strong' \| 'em'` | `'span'`   | 渲染的 HTML 标签               |
| size        | `ComponentSize`                                                                              | config     | 尺寸                           |
| streaming   | `boolean`                                                                                    | `true`     | 是否正在流式输出               |
| cursor      | `string`                                                                                     | `'\|'`     | 光标字符                       |
| cursorColor | `string`                                                                                     | `''`       | 光标颜色                       |
| showCursor  | `boolean`                                                                                    | `true`     | 是否显示光标                   |
| live        | `'polite' \| 'off'`                                                                          | `'polite'` | 读屏播报策略，`'off'` 不进读屏 |

## 事件

| 事件名 | 参数 | 说明                                                      |
| ------ | ---- | --------------------------------------------------------- |
| done   | -    | 流式输出完成（`streaming` 由 `true` 变为 `false` 时触发） |

## 插槽

| 插槽名  | 说明     |
| ------- | -------- |
| default | 文本内容 |

## 说明

- `streaming` 为 `true` 时添加 `--streaming` 样式类（光标闪烁动画），文本内容由插槽传入
- 不传 `size` 时跟随全局 config 尺寸

## 无障碍

输出区默认是一个 live region（`role="log"` + `aria-live="polite"` + `aria-relevant` 语义由 `aria-busy` 控制播报时机）：

| 场景               | 渲染结果                                          |
| ------------------ | ------------------------------------------------- |
| `streaming: true`  | `aria-busy="true"`，辅助技术挂起播报              |
| `streaming: false` | `aria-busy="false"`，把这段时间的更新整体播报一次 |
| `live: 'off'`      | 不挂 `role` / `aria-live` / `aria-busy`           |

**为什么用 `aria-busy` 而不是自己节流**：流式内容逐 token 播报会把读屏刷屏，但「什么时候该念」是辅助技术自己的判断，组件只需给对信号 —— 流式期 `aria-busy="true"`、结束后翻假，正好等价于「结束后播报一次」。

⚠️ **不要用「流式中把 `aria-live` 设成 `off`、结束时设回 `polite`」来替代**：切换 live region 的**取值不会播报已有内容**，播报只在该区域生效**之后**发生的变化上触发，那样做结果是全程静音、结束时也不播。

光标是纯装饰，已带 `aria-hidden="true"`，读屏不会念出「竖线 / 黑色方块」。若外层已经是 live region（例如 `YdChatPage` 的消息列表），应传 `live="off"` 避免嵌套播报。
