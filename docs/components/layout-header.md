# LayoutHeader 顶部布局

后台管理系统的顶部布局组件。

## 基本用法

:::demo

<div style="height: 60px; border: 1px solid #ddd;">
  <YdLayoutHeader>
    顶部导航栏
  </YdLayoutHeader>
</div>
:::

<script setup>
import YdLayoutHeader from '../../src/components/layout/layout/layout-header.vue'
</script>

## 属性

| 属性名            | 类型                                                                                                                                            | 默认值    | 说明                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------- |
| theme             | `LayoutTheme`                                                                                                                                   | `'light'` | 主题                                                    |
| headerHeight      | `number`                                                                                                                                        | `56`      | 头部高度（px）；非有限值 / 负数回落 `56`                |
| fixed             | `boolean`                                                                                                                                       | `false`   | 是否固定定位                                            |
| siderWidth        | `number`                                                                                                                                        | `240`     | 侧边栏宽度，用于计算头部左侧留白                        |
| tabs              | `TabItem[]`                                                                                                                                     | `[]`      | 标签页数据                                              |
| modelTabs         | `TabItem[]`                                                                                                                                     | `[]`      | 标签页双向绑定（支持拖拽排序）                          |
| activeTab         | `string`                                                                                                                                        | `''`      | 当前激活标签                                            |
| tabsEditable      | `boolean`                                                                                                                                       | `true`    | 标签页是否可编辑（显示新建按钮）                        |
| tabType           | `'line' &#124; 'glass' &#124; 'card' &#124; 'segment' &#124; 'border-card' &#124; 'chrome' &#124; 'rounded' &#124; 'minimal' &#124; 'envelope'` | —         | 标签页样式类型                                          |
| userInfo          | `UserInfo`                                                                                                                                      | —         | 用户信息                                                |
| userInfoMapping   | `UserInfoFieldMapping`                                                                                                                          | —         | 用户信息字段映射（后端字段名不是 name / avatar 时使用） |
| userMenuItems     | `Array<{ key: string; label: string; icon?: string; type?: 'item' &#124; 'divider' }>`                                                          | 内置菜单  | 自定义用户下拉菜单项                                    |
| notificationCount | `number`                                                                                                                                        | `0`       | 通知数量                                                |
| notificationMode  | `'count' &#124; 'dot'`                                                                                                                          | `'count'` | 通知模式：`count` 显示数字，`dot` 仅显示红点            |
| currentLanguage   | `string`                                                                                                                                        | `'zh'`    | 当前语言                                                |
| languageItems     | `Array<{ key: string; label: string }>`                                                                                                         | 内置语言  | 自定义语言选项                                          |
| showSettings      | `boolean`                                                                                                                                       | `true`    | 是否显示设置按钮                                        |
| showLanguage      | `boolean`                                                                                                                                       | `true`    | 是否显示语言切换                                        |
| showNotification  | `boolean`                                                                                                                                       | `true`    | 是否显示通知按钮                                        |
| contextMenuItems  | `Array<'refresh' &#124; 'close' &#124; 'closeRight' &#124; 'closeOthers' &#124; 'closeAll' &#124; 'fullscreen'>`                                | —         | 标签页右键菜单项（不传则显示全部默认项）                |

## 插槽

移动端（`isMobile`）下标签页与右侧工具栏整体隐藏，相关插槽不会渲染。

| 插槽名             | 说明                                                             |
| ------------------ | ---------------------------------------------------------------- |
| breadcrumb         | 标签页左侧的面包屑区                                             |
| prefix             | 标签页左侧的附加内容（位于 `breadcrumb` 之后）                   |
| tabs               | 替换整块标签页区域；不传时按 `tabs` / `modelTabs` 渲染 `YdTabs`  |
| tab-context-menu   | 标签页右键菜单内容；作用域 `{ tab, actions }`                    |
| actions            | 右侧工具栏的附加按钮（位于语言切换之前）                         |
| language           | 语言切换项；不传时按 `languageItems` 渲染下拉                    |
| notification       | 消息通知项；不传时渲染铃铛按钮                                   |
| notification-badge | 通知角标；不传时按 `notificationCount` / `notificationMode` 渲染 |
| user               | 用户区；不传时按 `userInfo` / `userMenuItems` 渲染头像与下拉     |
| settings           | 设置按钮；仅 `showSettings` 为 `true` 时渲染                     |

## 事件

| 事件名             | 回调参数                          | 说明                             |
| ------------------ | --------------------------------- | -------------------------------- |
| tab-change         | `(key: string)`                   | 切换激活标签                     |
| tab-close          | `(key: string)`                   | 关闭指定标签                     |
| tab-add            | `()`                              | 点击新建标签按钮                 |
| tab-reorder        | `({ from, to, tabs, tab })`       | 标签拖拽重排完成                 |
| update:modelTabs   | `(tabs: TabItem[])`               | `v-model:modelTabs` 双向绑定通道 |
| language-change    | `(lang: string)`                  | 切换语言                         |
| user-command       | `(command: string)`               | 选择用户下拉菜单项               |
| notification-click | `()`                              | 点击通知按钮                     |
| settings-click     | `()`                              | 点击设置按钮                     |
| toggle-sider       | `()`                              | 请求切换侧边栏折叠状态           |
| context-menu       | `(action: string, item: TabItem)` | 标签页右键菜单命令               |
| refresh            | `(item: TabItem)`                 | 刷新指定标签                     |
| drag-start         | `(index: number, item: TabItem)`  | 标签拖拽开始                     |
| drag-end           | `({ from, to, success })`         | 标签拖拽结束                     |
