# YdModal 对话框

模态对话框组件，支持拖拽移动与全屏切换。

## Props

| Prop           | Type               | Default | Description                                 |
| -------------- | ------------------ | ------- | ------------------------------------------- |
| modelValue     | `boolean`          | `false` | 绑定值，控制对话框显示                      |
| title          | `string`           | `""`    | 对话框标题                                  |
| width          | `string \| number` | `520`   | 对话框宽度                                  |
| showHeader     | `boolean`          | `true`  | 是否显示头部                                |
| showFooter     | `boolean`          | `true`  | 是否显示底部按钮区                          |
| closable       | `boolean`          | `true`  | 是否显示关闭按钮                            |
| maskClosable   | `boolean`          | `true`  | 点击遮罩是否可关闭                          |
| teleport       | `boolean`          | `true`  | 是否使用 Teleport 渲染到 body               |
| cancelText     | `string`           | -       | 取消按钮文本                                |
| confirmText    | `string`           | -       | 确认按钮文本                                |
| confirmLoading | `boolean`          | `false` | 确认按钮加载状态                            |
| draggable      | `boolean`          | `false` | 是否可拖拽移动（通过标题栏；全屏时禁用）    |
| fullscreen     | `boolean`          | `false` | 是否全屏显示（v-model:fullscreen 双向绑定） |
| fullscreenable | `boolean`          | `false` | 是否显示全屏切换按钮                        |

## Events

| Event             | Payload   | Description  |
| ----------------- | --------- | ------------ |
| update:modelValue | `boolean` | 显示状态变化 |
| open              | -         | 弹窗打开     |
| close             | -         | 弹窗关闭     |
| confirm           | -         | 点击确认按钮 |
| cancel            | -         | 点击取消按钮 |
| update:fullscreen | `boolean` | 全屏状态变化 |

## Slots

| Slot    | Description        |
| ------- | ------------------ |
| default | 对话框内容         |
| footer  | 自定义底部按钮区域 |

## Expose

| Method        | Return Type | Description        |
| ------------- | ----------- | ------------------ |
| open          | `void`      | 打开弹窗           |
| close         | `void`      | 关闭弹窗           |
| getDragOffset | `{ x, y }`  | 获取当前拖拽偏移量 |
| getFullscreen | `boolean`   | 获取当前全屏状态   |

## Composables

组件内部使用：

- `useOverlay` — v-model 同步、body 滚动锁定、遮罩点击、Esc 关闭、焦点保存/恢复
- `useFocusTrap` — Tab/Shift+Tab 焦点循环
