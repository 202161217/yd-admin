# LoadingBar 加载条

用于显示页面加载进度的组件。

## 基本用法

:::demo
<YdButton @click="startLoading">开始加载</YdButton>
<YdButton @click="finishLoading">完成加载</YdButton>
<YdButton @click="errorLoading">加载失败</YdButton>
:::

<script setup>
import { ref } from 'vue'
import YdButton from '../../src/components/base/button/button.vue'

function startLoading() {
  // 模拟开始加载
  console.log('开始加载')
}

function finishLoading() {
  console.log('完成加载')
}

function errorLoading() {
  console.log('加载失败')
}
</script>

## 方法（通过 ref 调用）

| 方法名     | 返回值                                     | 说明                    |
| ---------- | ------------------------------------------ | ----------------------- |
| start      | `void`                                     | 开始加载                |
| finish     | `void`                                     | 完成加载                |
| setPercent | `void`                                     | 设置进度百分比（0–100） |
| error      | `void`                                     | 进入失败状态            |
| getSize    | `'mini' \| 'small' \| 'medium' \| 'large'` | 读取当前尺寸            |
| getColor   | `string`                                   | 读取当前颜色            |
| setSize    | `void`                                     | 运行时覆盖尺寸          |
| setColor   | `void`                                     | 运行时覆盖颜色          |

> `getSize()` / `getColor()` 读的是**实例内部状态**，会跟随 `size` / `color` prop 变化。
>
> `error()` 会把当前实例切换到失败态（`--error` 类与 `--yd-color-error` 取色），
> 随后 `start()` / `finish()` 会将其恢复为 `status` prop 的值。
> 未调用 `error()` 时状态完全由 `status` prop 决定。
>
> ⚠️ **必须用 `setSize()` / `setColor()` 而不是给 `instance.size` 赋值**。组件由
> `createApp(YdLoadingBar)` 创建且不传 props，`defineExpose` 只导出函数时，
> `instance.size = "large"` 只会写进 Vue 的 exposeProxy 成为普通属性 —— getter 读得回来，
> 组件却收不到，渲染毫无变化（历史版本正是如此）。
>
> ⚠️ `dispose()` **不是**组件实例方法 —— 它由 composable `useLoadingBar` 返回，
> 用于销毁命令式创建的实例。

## 属性

| 属性名   | 类型                                       | 默认值     | 说明                                         |
| -------- | ------------------------------------------ | ---------- | -------------------------------------------- |
| percent  | `number`                                   | `0`        | 进度百分比（自动夹在 0~100；> 0 时自动显示） |
| status   | `'normal' \| 'success' \| 'error'`         | `'normal'` | 语义状态（决定默认取色）                     |
| size     | `'mini' \| 'small' \| 'medium' \| 'large'` | `'medium'` | 尺寸                                         |
| duration | `number`                                   | `200`      | 动画时长（ms）；同时用作收尾隐藏的延时       |
| color    | `string`                                   | -          | 自定义颜色；不传时按 `status` 取主题色       |

> ⚠️ `size` 的默认值是 **`medium`**（历史版本文档误记为 `small`）。

## 说明

- LoadingBar 使用单例模式，整个应用只有一个实例
- 支持通过 `size` 和 `color` 动态设置样式
- 调用 `dispose()` 方法可以销毁单例并清理 DOM 容器
