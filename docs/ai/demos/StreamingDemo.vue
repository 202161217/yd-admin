<script setup>
import { ref } from "vue";
import YdStreamingMarkdown from "../../../src/components/base/streaming-markdown/streaming-markdown.vue";

const streaming = ref(true);
const content = ref(`# 流式 Markdown

流式渲染时，**已稳定的块直接复用缓存**，只有新增或变化的块会重新解析。

## 代码块

\`\`\`ts
function fib(n: number): number {
  return n < 2 ? n : fib(n - 1) + fib(n - 2);
}
\`\`\`

> 注意光标：开启 \`streaming\` 时末尾会显示闪烁光标，结束后自动消失。
`);
</script>

<template>
  <div class="ai-demo-box">
    <YdStreamingMarkdown
      :content="content"
      :streaming="streaming"
      :final="!streaming"
      highlighter="shiki"
    />
    <button type="button" class="ai-demo-toggle" @click="streaming = !streaming">
      {{ streaming ? "结束流式" : "重新开始" }}
    </button>
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
.ai-demo-toggle {
  margin-top: 12px;
  padding: 6px 12px;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  cursor: pointer;
}
</style>
