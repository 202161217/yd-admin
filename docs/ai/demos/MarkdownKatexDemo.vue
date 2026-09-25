<script setup>
import { ref } from "vue";
import YdMarkdown from "../../../src/components/base/markdown/markdown.vue";

const content = ref(`启用 \`math\` 后支持行内公式 $E = mc^2$ 与块级公式：

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}
$$

KaTeX 在水合阶段懒加载，不进入默认打包 chunk。
`);
</script>

<template>
  <div class="ai-demo-box">
    <YdMarkdown :model-value="content" :math="true" />
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
</style>
