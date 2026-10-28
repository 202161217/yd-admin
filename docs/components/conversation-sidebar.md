# ConversationSidebar 会话列表

独立的会话列表侧栏组件，支持新建对话、选中、删除、时间戳显示。可独立于 `YdChatPage` 使用。

## 基本用法

::::demo

<div style="height: 320px; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden;">
  <YdConversationSidebar
    :conversations="conversations"
    current-conversation-id="c2"
    show-timestamp
  />
</div>
::::

## 属性

| 属性名                | 类型                        | 默认值      | 说明                                              |
| --------------------- | --------------------------- | ----------- | ------------------------------------------------- |
| conversations         | `ConversationSidebarItem[]` | `[]`        | 会话列表                                          |
| currentConversationId | `string`                    | `''`        | 当前选中会话 id                                   |
| showNewChat           | `boolean`                   | `true`      | 是否显示新建按钮                                  |
| newChatLabel          | `string`                    | `''`        | 新建按钮文案                                      |
| deletable             | `boolean`                   | `true`      | 是否可删除                                        |
| showTimestamp         | `boolean`                   | `false`     | 是否显示时间戳                                    |
| maxCount              | `number`                    | `0`         | 最多渲染条数（0 = 不截断，与 YdSources 约定一致） |
| size                  | `ComponentSize`             | config.size | 尺寸                                              |

## 事件

| 事件名           | 参数   | 说明     |
| ---------------- | ------ | -------- |
| select           | `(id)` | 选中会话 |
| new-conversation | `()`   | 新建会话 |
| delete           | `(id)` | 删除会话 |

## 插槽

| 插槽名 | 作用域             | 说明     |
| ------ | ------------------ | -------- |
| icon   | `{ conversation }` | 会话图标 |
| title  | `{ conversation }` | 会话标题 |
| empty  | -                  | 空状态   |

<script setup>
import YdConversationSidebar from '../../src/components/base/conversation-sidebar/conversation-sidebar.vue'

const conversations = [
  { id: 'c1', title: '如何优化构建速度', updatedAt: Date.now() - 5 * 60 * 1000 },
  { id: 'c2', title: 'Vue 3 组合式 API 实践', updatedAt: Date.now() - 2 * 60 * 60 * 1000 },
  { id: 'c3', title: '组件库主题定制', updatedAt: Date.now() - 86400000 },
]
</script>
