# LoginCentered 居中登录框

用于在页面居中显示的登录框组件。

## 基本用法

:::demo

```vue
<template>
  <div
    style="height: 400px; display: flex; align-items: center; justify-content: center; background: #f5f5f5;"
  >
    <YdLoginCentered @login="handleLogin" />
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
    <YdLoginCentered title="系统登录" @login="handleLogin" />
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

| 属性名 | 类型     | 默认值   | 说明       |
| ------ | -------- | -------- | ---------- |
| title  | `string` | `'登录'` | 登录框标题 |

## 事件

| 事件名 | 参数                                    | 说明               |
| ------ | --------------------------------------- | ------------------ |
| login  | `(credentials: { username, password })` | 点击登录按钮时触发 |
