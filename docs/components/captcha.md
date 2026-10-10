<script setup>
import { ref } from 'vue'
import YdCaptcha from '../../src/components/base/captcha/captcha.vue'
function handleChange(code) {
  console.log('验证码:', code)
}
</script>

# Captcha 验证码

用于生成和验证验证码的组件。

## 基本用法

:::demo

<div style="width: 200px;">
  <YdCaptcha @change="handleChange" />
</div>
:::

## 属性

| 属性名 | 类型               | 默认值 | 说明 |
| ------ | ------------------ | ------ | ---- |
| width  | `number \| string` | `200`  | 宽度 |
| height | `number \| string` | `60`   | 高度 |

## 事件

| 事件名 | 回调参数         | 说明                                       |
| ------ | ---------------- | ------------------------------------------ |
| change | `(code: string)` | 验证码生成或刷新时触发，携带当前验证码文本 |

## 方法

| 方法名  | 说明           |
| ------- | -------------- |
| refresh | 手动刷新验证码 |
