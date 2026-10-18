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
| headerHeight      | `number`                                                                                                                                        | `56`      | 头部高度（px）                                          |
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
