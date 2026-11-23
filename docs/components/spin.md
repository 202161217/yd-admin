# Spin 加载

加载组件用于显示加载中状态。

## 基本用法

:::demo
<YdSpin :loading="true">

  <div style="width: 100px; height: 100px; border: 1px solid #ddd;">内容区域</div>
</YdSpin>
:::

<script setup>
import YdSpin from '../../src/components/feedback/spin/spin.vue'
</script>

## 属性

| 属性名    | 类型      | 默认值 | 说明                                                             |
| --------- | --------- | ------ | ---------------------------------------------------------------- |
| loading   | `boolean` | `true` | 加载状态                                                         |
| tip       | `string`  | -      | 提示文字                                                         |
| size      | `number`  | `24`   | 图标尺寸（px）；非有限值 / `<= 0` 回落 `24`                      |
| duration  | `number`  | `1.4`  | 动画周期时长（秒），值越大旋转越慢；非有限值 / `<= 0` 回落 `1.4` |
| ariaLabel | `string`  | -      | 加载状态的可访问名，缺省取 `tip` 或 i18n `spin.loading`          |

> `duration` 通过 CSS 变量 `--yd-spin-duration` 下发到图标的 `animation-duration`，
> 因此只影响旋转周期；`--yd-spin-duration` 未提供时回落到 token `--yd-duration-pulse`。

## 插槽

| 插槽名    | 说明                                        |
| --------- | ------------------------------------------- |
| default   | 图标下方的提示文案；不传时回落到 `tip` prop |
| indicator | 替换默认的旋转 SVG 图标                     |
