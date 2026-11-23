# LoginCentered 居中登录框

用于在页面居中显示的登录框组件。

<script setup lang="ts">
</script>

## 基本用法

:::demo

```vue
<template>
  <div
    style="height: 400px; display: flex; align-items: center; justify-content: center; background: #f5f5f5;"
  >
    <YdLoginCentered @submit="handleLogin" />
  </div>
</template>

<script setup>
function handleLogin(credentials) {
  console.log("登录信息:", credentials);
}
</script>
```

:::

## 自定义标题

:::demo

```vue
<template>
  <div
    style="height: 400px; display: flex; align-items: center; justify-content: center; background: #f5f5f5;"
  >
    <YdLoginCentered title="系统登录" @submit="handleLogin" />
  </div>
</template>

<script setup>
function handleLogin(credentials) {
  console.log("登录信息:", credentials);
}
</script>
```

:::

## 属性

### 组件专属

| 属性名           | 类型                                                         | 默认值      | 说明                                                     |
| ---------------- | ------------------------------------------------------------ | ----------- | -------------------------------------------------------- |
| type             | `'default' &#124; 'gradient' &#124; 'minimal' &#124; 'dark'` | `'default'` | 视觉风格预设（对应根类名 `yd-login-centered__theme--*`） |
| showOptions      | `boolean`                                                    | `true`      | 是否显示选项行（记住我 + 忘记密码）                      |
| showRemember     | `boolean`                                                    | `true`      | 是否显示「记住我」                                       |
| showForgot       | `boolean`                                                    | `true`      | 是否显示「忘记密码」                                     |
| showAccountLogin | `boolean`                                                    | `true`      | 是否显示账号登录                                         |
| showPhoneLogin   | `boolean`                                                    | `true`      | 是否显示手机登录                                         |
| captchaSrc       | `string`                                                     | `''`        | 后端提供的图片验证码地址                                 |
| captchaCode      | `string`                                                     | `''`        | 后端提供的图片验证码答案                                 |
| captchaMode      | `'client' &#124; 'server'`                                   | `'client'`  | 客户端生成校验 / 后端图片校验                            |
| captchaWidth     | `number`                                                     | `120`       | 验证码宽度                                               |
| captchaHeight    | `number`                                                     | `40`        | 验证码高度                                               |
| captchaFontSize  | `number`                                                     | `24`        | 验证码字号（`client` 模式有效）                          |
| captchaBgColor   | `string`                                                     | `'#f5f5f5'` | 验证码背景色（`client` 模式有效）                        |

### 通用属性（继承自 `LoginBaseProps`，与 `YdLogin` 共享）

| 属性名              | 类型                   | 默认值    | 说明                             |
| ------------------- | ---------------------- | --------- | -------------------------------- |
| title               | `string`               | `''`      | 主标题（i18n 兜底「登录」）      |
| subtitle            | `string`               | `''`      | 副标题                           |
| minHeight           | `string`               | `'100vh'` | 根容器最小高度                   |
| loading             | `boolean`              | `false`   | 提交中的加载态（受控）           |
| error               | `string`               | `''`      | 错误提示文案（受控），置空可清除 |
| showTabs            | `boolean`              | `true`    | 是否显示「账号 / 手机」切换标签  |
| showSocial          | `boolean`              | `true`    | 是否显示第三方登录区             |
| showCaptcha         | `boolean`              | `true`    | 是否显示验证码                   |
| captchaType         | `'image' &#124; 'sms'` | `'image'` | 验证码类型                       |
| socials             | `SocialOption[]`       | `[]`      | 第三方登录选项                   |
| tabs                | `TabOption[]`          | `[]`      | 自定义登录方式标签               |
| usernameLabel       | `string`               | `''`      | 账号输入框标签                   |
| passwordLabel       | `string`               | `''`      | 密码输入框标签                   |
| phoneLabel          | `string`               | `''`      | 手机号输入框标签                 |
| codeLabel           | `string`               | `''`      | 短信验证码输入框标签             |
| captchaLabel        | `string`               | `''`      | 图片验证码输入框标签             |
| usernamePlaceholder | `string`               | `''`      | 账号占位文案                     |
| passwordPlaceholder | `string`               | `''`      | 密码占位文案                     |
| phonePlaceholder    | `string`               | `''`      | 手机号占位文案                   |
| codePlaceholder     | `string`               | `''`      | 短信验证码占位文案               |
| captchaPlaceholder  | `string`               | `''`      | 图片验证码占位文案               |
| sendCodeText        | `string`               | `''`      | 「发送验证码」按钮文案           |
| rememberText        | `string`               | `''`      | 「记住我」文案                   |
| forgotText          | `string`               | `''`      | 「忘记密码」文案                 |
| submitText          | `string`               | `''`      | 提交按钮文案                     |
| loadingText         | `string`               | `''`      | 提交中按钮文案                   |
| socialText          | `string`               | `''`      | 第三方登录区标题                 |
| footerText          | `string`               | `''`      | 底部说明文案                     |

## 插槽

| 插槽名 | 说明                                                       |
| ------ | ---------------------------------------------------------- |
| logo   | 卡片顶部图标；不传时渲染内置 SVG 徽标                      |
| footer | 卡片底部的版权/链接区；不传时渲染 `footerText` prop 的文案 |

## 事件

| 事件名            | 回调参数                | 说明                                                       |
| ----------------- | ----------------------- | ---------------------------------------------------------- |
| submit            | `(data: LoginFormData)` | 点击登录且表单校验通过时触发                               |
| send-code         | `(phone: string)`       | 请求发送短信验证码                                         |
| send-captcha-code | -                       | 请求刷新图形验证码                                         |
| forgot-password   | -                       | 点击「忘记密码」                                           |
| social-login      | `(provider: string)`    | 点击第三方登录                                             |
| captcha-click     | -                       | 点击图形验证码（`captcha-mode="server"` 时由宿主刷新图片） |

## 方法

通过组件 `ref` 调用，例如 `loginRef.value.resetForm()`。

| 方法名         | 签名         | 说明                                    |
| -------------- | ------------ | --------------------------------------- |
| refreshCaptcha | `() => void` | 清空验证码输入并重新生成/请求验证码图片 |
| resetForm      | `() => void` | 重置表单所有字段                        |
