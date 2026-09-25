# Copilot 快速接入

Copilot 形态比完整对话更轻：用户停在代码上、按快捷键，弹出一个输入框，把上下文（当前文件、选中片段、光标位置）连同问题一起发给模型，结果回填到编辑器。最小可用只需两样东西：**一个气泡承载答复**、**一个输入框收集意图**。

## 最小示例

:::demo

<CopilotDemo />
:::

## 三步接起来

**1. 承载答复**：用 `YdChatBubble`（或 `YdStreamingMarkdown` 做流式）渲染模型返回。

```vue
<template>
  <YdChatBubble role="assistant" name="Copilot" variant="compact">
    {{ reply }}
  </YdChatBubble>
</template>
```

**2. 收集意图**：用 `YdPromptInput` 承接用户输入，`auto-resize` 让多行问题不换行截断。

```vue
<script setup>
import { ref } from "vue";
import YdPromptInput from "yd-admin/base/prompt-input/prompt-input.vue";

const draft = ref("");
function onSubmit() {
  sendToModel({ context: currentContext(), question: draft.value });
  draft.value = "";
}
</script>

<template>
  <YdPromptInput
    v-model="draft"
    placeholder="向 Copilot 描述需求…"
    :auto-resize="true"
    @submit="onSubmit"
  />
</template>
```

**3. 接上下文**：把「当前文件 / 选中片段 / 光标位置」塞进请求体。`YdPromptInput` 只负责输入，上下文由你的编辑器侧逻辑提供。

## 与完整 ChatPage 的关系

- **Copilot**：轻量、局部、上下文来自编辑器，不维护会话历史。
- **YdChatPage**：完整对话页，自带消息列表、流式、工具调用、审批、持久化（`useChatStore`）。

两者复用同一套气泡视觉（`YdChatBubble` 的 `compact` 变体），切场景时 UI 不跳戏。

<script setup>
import CopilotDemo from "./demos/CopilotDemo.vue";
</script>
