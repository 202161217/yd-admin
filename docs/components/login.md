# Login 登录框

用于用户登录的表单组件。

## 基本用法

<script setup>
import YdLogin from '../../src/components/base/login/login.vue'

function handleLogin(credentials) {
  console.log('登录信息:', credentials)
}

function handleLogin2(credentials) {
  console.log('登录信息:', credentials)
}
</script>

:::demo

<div style="width: 350px;">
  <YdLogin @login="handleLogin" />
</div>
:::

## 居中布局

:::demo

<div style="height: 400px; display: flex; align-items: center; justify-content: center; background: #f5f5f5;">
  <YdLoginCentered @login="handleLogin2" />
</div>
:::

## 属性

| 属性名 | 类型     | 默认值   | 说明 |
| ------ | -------- | -------- | ---- |
| title  | `string` | `'登录'` | 标题 |

## 事件

| 事件名 | 参数                                    | 说明 |
| ------ | --------------------------------------- | ---- |
| login  | `(credentials: { username, password })` | 登录 |
