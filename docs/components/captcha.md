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

| 属性名   | 类型                       | 默认值      | 说明                                      |
| -------- | -------------------------- | ----------- | ----------------------------------------- |
| length   | `number`                   | `4`         | 验证码字符数（`client` 模式）             |
| width    | `number`                   | `120`       | 画布宽度                                  |
| height   | `number`                   | `40`        | 画布高度                                  |
| fontSize | `number`                   | `24`        | 字符字号（`client` 模式）                 |
| bgColor  | `string`                   | `'#f5f5f5'` | 背景色（`client` 模式）                   |
| mode     | `'client' &#124; 'server'` | `'client'`  | 客户端生成校验 / 后端图片校验             |
| src      | `string`                   | `''`        | 图片地址（`server` 模式）                 |
| code     | `string`                   | `''`        | 正确答案（`server` 模式由后端校验时传入） |
| ttl      | `number`                   | `0`         | 有效期（秒），`0` 表示不自动过期          |

## 事件

| 事件名 | 回调参数         | 说明                                       |
| ------ | ---------------- | ------------------------------------------ |
| change | `(code: string)` | 验证码生成或刷新时触发，携带当前验证码文本 |

## 方法

| 方法名  | 说明           |
| ------- | -------------- |
| refresh | 手动刷新验证码 |
