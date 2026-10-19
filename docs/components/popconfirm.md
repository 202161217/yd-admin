# PopConfirm 气泡确认框

气泡确认框组件。

## 基本用法

:::demo
<YdPopConfirm title="确定要删除吗？">
<YdButton>删除</YdButton>
</YdPopConfirm>
:::

<script setup>
import YdPopConfirm from '../../src/components/feedback/popconfirm/popconfirm.vue'
import YdButton from '../../src/components/base/button/button.vue'
</script>

## 属性

| 属性名      | 类型      | 默认值  | 说明                                        |
| ----------- | --------- | ------- | ------------------------------------------- |
| title       | `string`  | -       | 确认标题；不传时用 i18n `modal.content`     |
| confirmText | `string`  | -       | 确认按钮文案；不传时用 i18n `modal.confirm` |
| cancelText  | `string`  | -       | 取消按钮文案；不传时用 i18n `modal.cancel`  |
| offset      | `number`  | `8`     | 气泡与触发元素的间距（px）                  |
| hideIcon    | `boolean` | `false` | 是否隐藏标题前的 `?` 图标                   |

> ⚠️ 按钮文案是 **camelCase** 的 `confirmText` / `cancelText`，
> 不是 `confirm-button-text`（历史版本文档误记；kebab 写法同样不生效）。

## 事件

| 事件名  | 参数 | 说明         |
| ------- | ---- | ------------ |
| confirm | -    | 点击确认按钮 |
| cancel  | -    | 点击取消按钮 |
