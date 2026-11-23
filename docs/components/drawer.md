<script setup>
import { ref } from 'vue'
import YdDrawer from '../../src/components/feedback/drawer/drawer.vue'
import YdButton from '../../src/components/base/button/button.vue'
const visible = ref(false)
</script>

# Drawer 抽屉

抽屉组件。

:::demo
<YdButton @click="visible = true">打开抽屉</YdButton>
<YdDrawer v-model="visible" title="标题">内容区域</YdDrawer>
:::

## 属性

| 属性名         | 类型                                                 | 默认值       | 说明                                                              |
| -------------- | ---------------------------------------------------- | ------------ | ----------------------------------------------------------------- |
| modelValue     | `boolean`                                            | `false`      | 是否显示（`v-model`）                                             |
| title          | `string`                                             | `''`         | 抽屉标题                                                          |
| placement      | `'left' &#124; 'right' &#124; 'top' &#124; 'bottom'` | `'right'`    | 出现方向                                                          |
| width          | `string &#124; number`                               | `400`        | 宽度（左右方向）/ 高度（上下方向）；数字非有限值 / 负数回落 `400` |
| showHeader     | `boolean`                                            | `true`       | 是否显示头部                                                      |
| showFooter     | `boolean`                                            | `false`      | 是否显示底部按钮区                                                |
| closable       | `boolean`                                            | `true`       | 是否显示关闭按钮                                                  |
| maskClosable   | `boolean`                                            | `true`       | 点击遮罩是否关闭                                                  |
| teleport       | `boolean`                                            | `true`       | 是否 Teleport 到 body                                             |
| loading        | `boolean`                                            | `false`      | 内容区加载态                                                      |
| confirmLoading | `boolean`                                            | `false`      | 确认按钮加载态                                                    |
| cancelText     | `string`                                             | i18n「取消」 | 取消按钮文案                                                      |
| confirmText    | `string`                                             | i18n「确定」 | 确认按钮文案                                                      |

## 事件

| 事件              | 参数               | 说明                                  |
| ----------------- | ------------------ | ------------------------------------- |
| update:modelValue | `(value: boolean)` | 显隐变化（v-model 通道）              |
| open              | `()`               | 抽屉打开                              |
| close             | `()`               | 抽屉关闭（关闭按钮 / Esc / 遮罩点击） |
| confirm           | `()`               | 点击确认按钮（不自动关闭）            |
| cancel            | `()`               | 点击取消按钮（自动关闭）              |

## 插槽

| 插槽名  | 说明                                                      |
| ------- | --------------------------------------------------------- |
| default | 抽屉正文内容                                              |
| footer  | 底部按钮区；不传时按 `showFooter` 渲染默认的取消/确认按钮 |

## 方法（通过 ref 调用）

| 方法名     | 参数 | 说明                                    |
| ---------- | ---- | --------------------------------------- |
| focusFirst | `—`  | 聚焦抽屉内首个可聚焦元素（无障碍辅助）  |
| open       | `—`  | 打开抽屉（等价于 `v-model` 置 `true`）  |
| close      | `—`  | 关闭抽屉（等价于 `v-model` 置 `false`） |
