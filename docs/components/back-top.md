# BackTop 返回顶部

当用户滚动页面或指定容器到一定高度时，点击按钮可平滑滚动回顶部。

## 基本用法

滚动下方容器，当滚动高度超过 `height`（默认 400px）时出现返回顶部按钮。

:::demo

<div id="bt-demo" style="height: 200px; overflow-y: auto; border: 1px solid var(--yd-color-border, #eee); border-radius: 8px;">
  <div style="height: 800px; padding: 16px;">
    <p>向下滚动此区域，右下角会出现返回顶部按钮...</p>
  </div>
</div>
<YdBackTop target="#bt-demo" />
:::

<script setup>
import YdBackTop from '../../src/components/navigation/back-top/back-top.vue'
</script>

## 自定义位置与动画

通过 `bottom` / `right` 调整按钮位置，`duration` 调整滚动动画时长（设为 `0` 则立即跳转）。

:::demo

<YdBackTop :bottom="80" :right="40" :duration="600" />
:::

## 属性

| 属性名   | 类型     | 默认值 | 说明                                          |
| -------- | -------- | ------ | --------------------------------------------- |
| height   | `number` | `400`  | 滚动高度达到该值时才显示按钮                  |
| bottom   | `number` | `30`   | 距离底部的距离 (px)；非有限值 / 负数回落 `30` |
| right    | `number` | `30`   | 距离右侧的距离 (px)；非有限值 / 负数回落 `30` |
| duration | `number` | `1000` | 滚动动画时长 (ms)，设为 `0` 则立即跳转        |
| target   | `string` | `''`   | 触发滚动的容器选择器；为空时监听 window       |

## 事件

| 事件名 | 参数                | 说明           |
| ------ | ------------------- | -------------- |
| click  | `(evt: MouseEvent)` | 点击按钮时触发 |

## 方法（通过 ref 调用）

| 方法名      | 说明                                                        |
| ----------- | ----------------------------------------------------------- |
| back        | 滚动回顶部（view-ui-plus 同名方法）                         |
| scrollToTop | 滚动回顶部（语义化别名）                                    |
| visible     | 当前是否可见（`boolean`，**快照值**；0.4.11 起真正 expose） |

> ⚠️ `visible` 读到的是**快照值**，不是响应式引用 —— 组件实例代理解包 `ref`。
> 需要持续观察请监听滚动事件，而不是反复读它。
