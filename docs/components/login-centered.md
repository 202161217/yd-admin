# LoginCentered 居中登录框

用于在页面居中显示的登录框组件。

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

| 属性名    | 类型                                                         | 默认值      | 说明                                                     |
| --------- | ------------------------------------------------------------ | ----------- | -------------------------------------------------------- |
| title     | `string`                                                     | `'登录'`    | 登录框标题                                               |
| type      | `'default' &#124; 'gradient' &#124; 'minimal' &#124; 'dark'` | `'default'` | 视觉风格预设（对应根类名 `yd-login-centered__theme--*`） |
| minHeight | `string`                                                     | `'100vh'`   | 根容器最小高度                                           |

## 事件

| 事件名            | 回调参数                | 说明                         |
| ----------------- | ----------------------- | ---------------------------- |
| submit            | `(data: LoginFormData)` | 点击登录且表单校验通过时触发 |
| send-code         | `(phone: string)`       | 请求发送短信验证码           |
| send-captcha-code | -                       | 请求刷新图形验证码           |
| forgot-password   | -                       | 点击「忘记密码」             |
| social-login      | `(provider: string)`    | 点击第三方登录               |
