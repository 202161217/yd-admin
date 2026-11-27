# Tour 漫游引导

分步引导用户熟悉界面，对标 antd Tour：遮罩 + 高亮框 + 步骤面板。

## 基本用法

:::demo

<YdTour
  v-model="open"
  :steps="[
    { target: '#tour-step-1', title: '第一步', description: '这里展示目标元素' },
    { title: '第二步', description: '无目标的步骤居中显示' },
  ]"
/>
<YdButton id="tour-step-1" @click="open = true">开始引导</YdButton>

:::

## 属性

| 属性名       | 类型         | 默认值  | 说明                                     |
| ------------ | ------------ | ------- | ---------------------------------------- |
| modelValue   | `boolean`    | `false` | 是否打开（v-model 双向绑定）             |
| steps        | `TourStep[]` | `[]`    | 步骤：`{ target?, title, description? }` |
| startCurrent | `number`     | `0`     | 起始步骤索引                             |

## 事件

| 事件名            | 说明               | 参数      |
| ----------------- | ------------------ | --------- |
| update:modelValue | 打开状态变化       | `(open)`  |
| update:current    | 步骤索引变化       | `(index)` |
| finish            | 走到最后一步完成   | —         |
| close             | 关闭（含中途关闭） | —         |

## 说明

- 有 `target` 的步骤：高亮框罩住目标元素（视口尺寸变化/滚动自动跟随），面板贴目标下方，空间不足贴上方
- `target` 是 CSS 选择器：写错（非法语法）或找不到元素时**不画高亮、面板居中**，不会抛错
- 无 `target` 的步骤：面板居中显示
- 点击遮罩关闭；最后一步按钮显示「完成」
- 面板是模态对话框：打开时焦点移入，Tab / Shift+Tab 在面板内循环，Escape 关闭（多层叠加时只关最上层），关闭后焦点归还触发元素

<script setup>
import { ref } from "vue";

const open = ref(false);
</script>
