<script setup>
import { ref } from 'vue'
import YdCaptcha from '../../src/components/base/captcha/captcha.vue'
function handleVerify(result) {
  console.log('验证结果:', result)
}
</script>

# Captcha 验证码

用于生成和验证验证码的组件。

## 基本用法

:::demo

<div style="width: 200px;">
  <YdCaptcha @verify="handleVerify" />
</div>
:::

## 属性

| 属性名 | 类型               | 默认值 | 说明 |
| ------ | ------------------ | ------ | ---- |
| width  | `number \| string` | `200`  | 宽度 |
| height | `number \| string` | `60`   | 高度 |
