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

## 方法

LoadingBar 提供以下方法调用：

| 方法名  | 说明     |
| ------- | -------- |
| start   | 开始加载 |
| finish  | 完成加载 |
| error   | 加载失败 |
| dispose | 销毁实例 |

## 属性

| 属性名 | 类型                                       | 默认值    | 说明       |
| ------ | ------------------------------------------ | --------- | ---------- |
| size   | `'mini' \| 'small' \| 'medium' \| 'large'` | `'small'` | 尺寸       |
| color  | `string`                                   | -         | 自定义颜色 |

## 说明

- LoadingBar 使用单例模式，整个应用只有一个实例
- 支持通过 `size` 和 `color` 动态设置样式
- 调用 `dispose()` 方法可以销毁单例并清理 DOM 容器
