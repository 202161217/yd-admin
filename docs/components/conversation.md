# Conversation 会话容器

用于包裹多条聊天消息的可滚动容器组件，支持滚动到底部按钮与滚动状态回调。

## 基本用法

:::demo

<div style="max-width: 500px; height: 240px;">
  <YdConversation>
    <YdChatBubble role="user">你好</YdChatBubble>
    <YdChatBubble role="assistant">你好，有什么可以帮助你的吗？</YdChatBubble>
    <YdChatBubble role="assistant">这是一个可滚动的消息列表，接近底部时会出现「回到底部」按钮。</YdChatBubble>
  </YdConversation>
</div>
:::

<script setup>
import YdConversation from '../../src/components/base/conversation/conversation.vue'
import YdChatBubble from '../../src/components/base/chat-bubble/chat-bubble.vue'
</script>

## 属性

| 属性名           | 类型                               | 默认值     | 说明                                  |
| ---------------- | ---------------------------------- | ---------- | ------------------------------------- |
| size             | `ComponentSize`                    | config     | 尺寸                                  |
| hideScrollButton | `boolean`                          | `false`    | 是否隐藏「回到底部」按钮              |
| scrollThreshold  | `number`                           | `100`      | 距底部多少 px 时显示按钮              |
| ariaLive         | `'off' \| 'polite' \| 'assertive'` | `'polite'` | 无障碍 aria-live 声明                 |
| ariaBusy         | `boolean`                          | `false`    | 流式输出期置 `true`，挂起播报直到结束 |

## 事件

| 事件名 | 参数             | 说明                       |
| ------ | ---------------- | -------------------------- |
| scroll | `(event: Event)` | 容器滚动时触发（rAF 节流） |

## 插槽

| 插槽名  | 说明         |
| ------- | ------------ |
| default | 消息内容列表 |

## 暴露方法（模板 ref）

| 方法                             | 说明                                                         |
| -------------------------------- | ------------------------------------------------------------ |
| `scrollToBottom()`               | 立即滚到底部                                                 |
| `followIfAtBottom()`             | 仅当用户已在底部附近时跟随滚动（流式输出用，不打断上滑阅读） |
| `getIsAtBottom(): boolean`       | 当前是否在底部附近                                           |
| `preserveScroll(anchor, mutate)` | 原地重排时保持视口锚点（R15），返回实际校正的位移量          |

### `preserveScroll(anchor, mutate)`

场景：**列表条数不变、但某条内容高度变化**的原地更新（切换回答版本、折叠展开等）。
浏览器只保证 `scrollTop` 不变，一旦锚点**上方**高度变化，整个视口就会被推移。

```ts
async function switchVersion(node: HTMLElement) {
  await conversationRef.value.preserveScroll(node, () => {
    // 同步改数据；DOM 更新会在内部 await nextTick() 之后被量到
    activeVersion.value = 1;
  });
}
```

- `anchor` 为视口锚点元素（通常是正在变化的那条消息根节点）；为 `null` 或
  **已不在容器内**时只执行 `mutate()`、不校正。
- 校正结果会按可滚动范围夹取，不会滚出边界；校正后同步一次「是否在底部」，
  避免回底浮钮状态与真实位置脱节。
- ⚠️ 判断锚点是否还在容器内用的是 `container.contains(anchor)`，**不是**
  `anchor.isConnected`——后者要求整棵树挂在 `document` 上，游离渲染场景恒为 `false`。

## 无障碍

容器是一个 live region：`role="log"` + `aria-relevant="additions"`，`aria-live` 默认 `polite`（可用 `ariaLive` 配置为 `off` / `assertive`）。

流式输出期应把 `ariaBusy` 置 `true`：

```vue
<YdConversation :aria-busy="streaming">
  <!-- 消息列表 -->
</YdConversation>
```

`aria-busy="true"` 会让辅助技术**挂起播报**，直到它翻回 `false` 才把这段时间内的更新**整体播报一次** —— 这正是「流式不刷屏、结束后念一遍」的正确做法。

⚠️ **不要用「流式中把 `ariaLive` 设成 `off`、结束时设回 `polite`」来替代**：切换 live region 的**取值不会播报已有内容**，播报只在该区域生效**之后**发生的变化上触发。那样写的结果是全程静音，结束时也不播。
