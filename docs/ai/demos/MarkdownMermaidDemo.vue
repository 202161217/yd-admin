<script setup>
import { ref } from "vue";
import YdMarkdown from "../../../src/components/base/markdown/markdown.vue";

const content = ref(`在 YdMarkdown 中直接写 \`\`\`mermaid 围栏即可渲染图表：

\`\`\`mermaid
graph LR
  A[需求] --> B[拆解任务]
  B --> C[调用工具]
  C --> D[汇总答复]
\`\`\`

渲染失败时自动回退为代码块，不会让整页崩溃。
`);
</script>

<template>
  <div class="ai-demo-box">
    <YdMarkdown :model-value="content" />
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
</style>
