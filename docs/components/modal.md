# Modal 对话框

对话框组件用于模态弹窗。

## 基本用法

:::demo

<div>
  <YdButton @click="visible = true">打开 Modal</YdButton>
  <YdModal v-model="visible" title="标题">内容区域</YdModal>
</div>
:::

<script setup>
import { ref } from 'vue'
import YdModal from '../../src/components/feedback/modal/modal.vue'
import YdButton from '../../src/components/base/button/button.vue'
const visible = ref(false)
</script>

## 属性

| 属性名         | 类型               | 默认值           | 说明                                    |
| -------------- | ------------------ | ---------------- | --------------------------------------- |
| v-model        | `boolean`          | -                | 显示状态                                |
| title          | `string`           | -                | 标题                                    |
| width          | `string \| number` | `520`            | 宽度                                    |
| showHeader     | `boolean`          | `true`           | 是否显示头部                            |
| showFooter     | `boolean`          | `true`           | 是否显示底部                            |
| closable       | `boolean`          | `true`           | 是否显示关闭按钮                        |
| maskClosable   | `boolean`          | `true`           | 点击遮罩关闭                            |
| teleport       | `boolean`          | `true`           | 是否 Teleport 到 body                   |
| cancelText     | `string`           | `'取消'`（i18n） | 取消按钮文案                            |
| confirmText    | `string`           | `'确认'`（i18n） | 确认按钮文案                            |
| confirmLoading | `boolean`          | `false`          | 确认按钮加载态                          |
| draggable      | `boolean`          | `false`          | 是否允许通过标题栏拖拽移动              |
| fullscreen     | `boolean`          | `false`          | 是否全屏显示（支持 v-model:fullscreen） |
| fullscreenable | `boolean`          | `false`          | 是否显示全屏切换按钮                    |

## 拖拽与全屏

```vue
<template>
  <YdButton @click="visible = true">打开可拖拽弹窗</YdButton>
  <YdModal v-model="visible" title="拖拽我" draggable fullscreenable>
    拖动标题栏可移动弹窗位置，点击右上角按钮可切换全屏。
  </YdModal>
</template>

<script setup>
import { ref } from "vue";
const visible = ref(false);
</script>
```

## 无障碍

`role="dialog"` + `aria-modal="true"`。弹窗始终有一个可访问名称：

- 传了 `title` 且 `showHeader` 为真时，`aria-labelledby` 指向渲染出的标题元素；
- 否则（无标题，或 `showHeader: false`）回落到 `aria-label`：有 `title` 用它，没有则用 i18n 的 `modal.title`（「提示」/「Prompt」）。

两者互斥 —— 同时存在时读屏只取 `aria-labelledby`，因此不会出现「改 label 不生效」。

## 事件

| 事件名            | 参数      | 说明         |
| ----------------- | --------- | ------------ |
| open              | -         | 弹窗打开     |
| close             | -         | 弹窗关闭     |
| confirm           | -         | 点击确认按钮 |
| cancel            | -         | 点击取消按钮 |
| update:modelValue | `boolean` | 显示状态变化 |
| update:fullscreen | `boolean` | 全屏状态变化 |

## 插槽

| 插槽名  | 说明                                                              |
| ------- | ----------------------------------------------------------------- |
| default | 弹窗正文内容                                                      |
| footer  | 底部按钮区；不传时按 `showFooter`（默认 `true`）渲染取消/确认按钮 |

## 暴露方法

| 方法名        | 返回值     | 说明                                |
| ------------- | ---------- | ----------------------------------- |
| open          | `void`     | 打开弹窗（同步 `v-model` 与滚动锁） |
| close         | `void`     | 关闭弹窗（同步 `v-model`）          |
| getDragOffset | `{ x, y }` | 获取当前拖拽偏移                    |
| getFullscreen | `boolean`  | 获取当前全屏状态                    |

## 说明

- Modal 使用工厂函数模式创建实例
- 支持自定义内容和底部按钮
- 使用 `defineComponent` 创建临时包装组件，确保正确的组件实例暴露
