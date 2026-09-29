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

| 属性名  | 类型      | 默认值   | 说明                                                           |
| ------- | --------- | -------- | -------------------------------------------------------------- |
| title   | `string`  | `'登录'` | 标题                                                           |
| loading | `boolean` | `false`  | 提交中的加载态（受控）；为 `true` 时提交按钮禁用并显示 spinner |
| error   | `string`  | `''`     | 错误提示文案（受控）；置空字符串可清除错误                     |

> `loading` / `error` 是**受控 prop**：挂载时传入的初值会立即生效（同步带 `immediate`）。
> 组件内部的表单校验会临时占用这两个状态，因此外部赋值是**单向覆盖**语义。
> 在提交请求期间置忙、结束后清除错误，直接改这两个 prop 即可，无需调用组件方法。

## 事件

| 事件名 | 参数                                    | 说明 |
| ------ | --------------------------------------- | ---- |
| login  | `(credentials: { username, password })` | 登录 |
