<script setup>
import { ref } from 'vue'
import YdTabs from '../../src/components/navigation/tabs/tabs.vue'

const activeTab = ref('tab1')
const tabs = [
  { key: 'tab1', label: 'Tab 1' },
  { key: 'tab2', label: 'Tab 2' },
  { key: 'tab3', label: 'Tab 3' },
]
</script>

# Tabs 标签页

标签页组件。标签项通过 `items` prop 传入，元素结构为 `{ key, label }`。

## 基本用法

:::demo

<div style="width: 100%; max-width: 400px;">
  <YdTabs v-model="activeTab" :items="tabs" />
</div>
:::

## 属性

| 属性名             | 类型                                                                                                             | 默认值          | 说明                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------- |
| modelValue         | `string`                                                                                                         | `''`            | 当前激活标签（`v-model`）                                                                                     |
| items              | `TabItem[]`                                                                                                      | `[]`            | 标签配置列表                                                                                                  |
| modelTabs          | `TabItem[]`                                                                                                      | `[]`            | 标签列表双向绑定（`v-model:tabs`，支持拖拽排序）                                                              |
| editable           | `boolean`                                                                                                        | `false`         | 是否可编辑（显示新建 / 关闭）                                                                                 |
| theme              | `'light' &#124; 'dark' &#124; 'corporate'`                                                                       | 跟随全局        | 本地覆盖主题（不传则跟随 ConfigProvider）                                                                     |
| storageKey         | `string`                                                                                                         | `''`            | 传入后把标签顺序 / 激活项持久化到 localStorage                                                                |
| virtualScroll      | `boolean`                                                                                                        | `false`         | 标签过多时启用横向虚拟滚动                                                                                    |
| itemHeight         | `number`                                                                                                         | `32`            | 单个标签高度（虚拟滚动用）                                                                                    |
| maxHeight          | `number`                                                                                                         | 不限            | 标签栏最大高度（px）；不传则不限高                                                                            |
| keyboardNavigation | `boolean`                                                                                                        | `false`         | 是否启用键盘方向键切换                                                                                        |
| emptyState         | `'default' &#124; 'none' &#124; 'slot'`                                                                          | `'default'`     | 无标签时的表现：内置空态 / 不渲染 / 使用 `empty` 插槽                                                         |
| warnOnDuplicateKey | `boolean`                                                                                                        | `true`          | key 重复时是否在控制台告警                                                                                    |
| closeBehavior      | `'select-prev' &#124; 'select-next' &#124; 'none'`                                                               | `'select-prev'` | 关闭当前标签后激活哪个                                                                                        |
| sanitizeLabel      | `boolean`                                                                                                        | `true`          | 是否对标签文本做 HTML 清洗。⚠️ 关闭后 label 以 `v-html` 原样注入，仅供静态文案使用，含用户输入时是 XSS 注入点 |
| ariaLabel          | `string`                                                                                                         | `''`            | 标签栏的 `aria-label`                                                                                         |
| noContent          | `boolean`                                                                                                        | `false`         | 只渲染标签栏、不渲染内容区                                                                                    |
| tooltipRefresh     | `boolean`                                                                                                        | `true`          | 标签 tooltip 中是否显示刷新按钮                                                                               |
| tooltipClose       | `boolean`                                                                                                        | `true`          | 标签 tooltip 中是否显示关闭按钮（需 `tab.closable`）                                                          |
| contextMenuItems   | `Array<'refresh' &#124; 'close' &#124; 'closeRight' &#124; 'closeOthers' &#124; 'closeAll' &#124; 'fullscreen'>` | —               | 全局右键菜单项（`tab.contextMenu` 未设置时使用）                                                              |

### TabItem

| 字段  | 类型     | 说明     |
| ----- | -------- | -------- |
| key   | `string` | 唯一标识 |
| label | `string` | 显示标题 |

## 事件

下表为 `YdTabs` 自身的事件（内部 tab-bar 子组件的事件不直接对外）。

| 事件              | 参数                                 | 说明                                   |
| ----------------- | ------------------------------------ | -------------------------------------- |
| update:modelValue | `(value: string)`                    | 激活标签变化（v-model 通道）           |
| update:modelTabs  | `(value: TabItem[])`                 | 标签列表变化（v-model:modelTabs 通道） |
| edit              | `(action: "add"                      | "remove", item?: TabItem)`             | 可编辑标签的新增/移除意图 |
| context-menu      | `(action: string, item: TabItem)`    | 标签右键菜单指令                       |
| reorder           | `(payload: { from, to, tabs, tab })` | 标签拖拽排序                           |
| drag-start        | `(index: number, item: TabItem)`     | 开始拖拽                               |
| drag-end          | `(payload: { from, to, success })`   | 拖拽结束                               |
| refresh           | `(item: TabItem)`                    | 刷新标签                               |
