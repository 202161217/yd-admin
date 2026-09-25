<script setup>
import YdMermaid from "../../../src/components/base/mermaid/mermaid.vue";

const code = `flowchart TD
  A[完整 Markdown 文本] --> B[按空行切成稳定块]
  B --> C[已稳定块命中缓存直接复用]
  B --> D[新增 / 变化块重新 parse]
  C --> E[拼接渲染 DOM]
  D --> E
  E --> F[首屏 + 增量, 非全量重排]
`;
</script>

<template>
  <div class="ai-demo-box">
    <YdMermaid :code="code" />
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
</style>
